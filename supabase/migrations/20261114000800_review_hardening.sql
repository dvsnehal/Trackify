-- Fixes from the independent security + medical-safety review (docs/SECURITY.md, "Review findings").
-- Integrity rules that used to live only in app code are now enforced by the database, so a
-- client calling PostgREST directly with a valid session cannot skip them.

-- S2: the app signs in with emailed codes only. The public auth API also accepts email+password
-- sign-up, which could let someone register an invited address before its owner does. Two guards:
--   1. supabase/config.toml sets enable_confirmations = true, so a sign-up gives no session until
--      the emailed code is used (set the same in the hosted project: docs/PRODUCTION.md).
--   2. Every stored password is blanked here, so a password can never be used to sign in, now or
--      after the real owner confirms the address. (The auth service sets a random password on
--      code-based sign-ups too, so passwords cannot simply be refused.)
create or replace function public.enforce_signup_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.encrypted_password := '';
  if (select open_signups from public.app_settings) then
    return new;
  end if;
  if exists (select 1 from public.signup_allowlist where email = lower(new.email))
     or exists (
       select 1 from public.caregiver_invites
       where email = lower(new.email) and accepted_at is null and revoked_at is null and expires_at > now()
     ) then
    return new;
  end if;
  raise exception 'signup_not_allowed' using errcode = 'P0001';
end $$;

create function public.forbid_passwords() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.encrypted_password := '';
  return new;
end $$;
create trigger forbid_passwords before update on auth.users
  for each row execute function public.forbid_passwords();

-- S14: the lookup helpers no longer tell a non-member which organisation an id belongs to.
create or replace function public.profile_org(p_profile uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = p_profile and public.is_org_member(org_id)
$$;
create or replace function public.report_org(p_report uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.reports where id = p_report and public.is_org_member(org_id)
$$;

-- S3 / S4 / S6: clients cannot confirm by hand, edit a confirmed report, or move rows between
-- people or organisations. Only confirm_report() may flip a status to 'confirmed'; it announces
-- itself with a transaction-local setting that PostgREST clients have no way to set.
create function public.is_client() returns boolean
language sql stable set search_path = '' as $$
  select current_user = 'authenticated' and coalesce(current_setting('app.confirming', true), '') <> 'on'
$$;

create function public.guard_test_results() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_client() then return new; end if;
  if (select status from public.reports where id = new.report_id) = 'confirmed' then
    raise exception 'report_is_confirmed' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then raise exception 'status_not_allowed' using errcode = 'P0001'; end if;
  elsif new.status is distinct from old.status or new.report_id <> old.report_id or new.profile_id <> old.profile_id then
    raise exception 'status_not_allowed' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_test_results before insert or update on public.test_results
  for each row execute function public.guard_test_results();

create function public.guard_reports() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_client() then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'uploaded' or new.confirmed_at is not null or new.confirmed_by is not null then
      raise exception 'status_not_allowed' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if new.org_id <> old.org_id or new.profile_id <> old.profile_id
     or new.confirmed_at is distinct from old.confirmed_at or new.confirmed_by is distinct from old.confirmed_by then
    raise exception 'column_not_updatable' using errcode = 'P0001';
  end if;
  if new.status = 'confirmed' and old.status <> 'confirmed' then
    raise exception 'status_not_allowed' using errcode = 'P0001';
  end if;
  if old.status = 'confirmed' and (new.status, new.report_date, new.file_path, new.file_sha256)
       is distinct from (old.status, old.report_date, old.file_path, old.file_sha256) then
    raise exception 'report_is_confirmed' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_reports before insert or update on public.reports
  for each row execute function public.guard_reports();

create function public.guard_profiles() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_client() and new.org_id <> old.org_id then
    raise exception 'column_not_updatable' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_profiles before update on public.profiles
  for each row execute function public.guard_profiles();

-- M4 (§8.3): every row that needs attention must be acted on (corrected, ticked as checked, or
-- deleted) before the report can be confirmed, not only rows that failed grounding.
create or replace function public.confirm_report(p_report uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.reports
    where id = p_report and status in ('needs_review', 'failed', 'unsupported') for update
  ) then
    raise exception 'report_not_confirmable';
  end if;
  if not exists (select 1 from public.test_results where report_id = p_report) then
    raise exception 'no_results';
  end if;
  if exists (
    select 1 from public.test_results
    where report_id = p_report and edited_by_user = false and (grounding_ok = false or attention <> '{}')
  ) then
    raise exception 'unresolved_rows';
  end if;
  if (select report_date from public.reports where id = p_report) is null then
    raise exception 'report_date_missing';
  end if;
  perform set_config('app.confirming', 'on', true);
  update public.test_results set status = 'confirmed' where report_id = p_report;
  update public.reports
    set status = 'confirmed', confirmed_at = now(), confirmed_by = auth.uid()
    where id = p_report;
  perform set_config('app.confirming', '', true);
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'report_confirmed', 'report', id from public.reports where id = p_report;
end $$;

-- S3: summary text is shown as "generated from your confirmed values", so clients must not be
-- able to write it. The server writes it after computing it (service role).
revoke insert, update, delete on public.report_summaries from authenticated;

-- S10: a consent record is evidence. A user may withdraw, never rewrite or un-withdraw.
revoke update on public.consents from authenticated;
grant update (withdrawn_at) on public.consents to authenticated;
create function public.guard_consents() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_client() and old.withdrawn_at is not null then
    raise exception 'consent_already_withdrawn' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_consents before update on public.consents
  for each row execute function public.guard_consents();

-- S5 / S12: invites last at most 7 days, at most 10 can be pending per organisation, and a
-- cancelled invite stays cancelled.
create function public.guard_invites() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_client() then return new; end if;
  if tg_op = 'INSERT' then
    if new.expires_at > now() + interval '7 days 1 hour' or new.accepted_at is not null or new.accepted_by is not null or new.revoked_at is not null then
      raise exception 'invite_not_allowed' using errcode = 'P0001';
    end if;
    if (select count(*) from public.caregiver_invites
        where org_id = new.org_id and accepted_at is null and revoked_at is null and expires_at > now()) >= 10 then
      raise exception 'too_many_invites' using errcode = 'P0001';
    end if;
  elsif old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'invite_already_cancelled' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_invites before insert or update on public.caregiver_invites
  for each row execute function public.guard_invites();

-- S11: a read-only viewer cannot add audit rows.
drop policy audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert to authenticated
  with check (public.can_write_org(org_id) and actor_user_id = auth.uid());

-- S13: TRUNCATE ignores RLS.
revoke truncate on all tables in schema public from authenticated, anon;

-- M5: aliases that are ambiguous across panels (urine vs blood, oxygen vs transferrin saturation,
-- thyroglobulin vs triglycerides). Bare short names for blood chemistry are also removed: the
-- same word under a urine heading is a different test. The app additionally refuses blood
-- mappings under urine/fluid headings (lib/reports/pipeline.ts).
delete from public.test_aliases
where alias_normalized in ('saturation', 'tg', 'na', 'urine albumin', 'protein', 'rbc', 'wbc');

-- New functions must not be callable by clients (they are trigger functions, but be explicit).
revoke execute on function
  public.forbid_passwords(), public.guard_test_results(), public.guard_reports(), public.guard_profiles(),
  public.guard_consents(), public.guard_invites()
  from anon, authenticated, public;
revoke execute on function public.is_client() from anon, public;
grant execute on function public.is_client() to authenticated;
revoke execute on function public.confirm_report(uuid) from anon, public;
grant execute on function public.confirm_report(uuid) to authenticated;
