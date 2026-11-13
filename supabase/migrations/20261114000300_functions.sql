-- Sign-up gate, personal org creation, invites, atomic confirm, rate limiting.

-- HARD GATE (BUILD_PROMPT §6). The anon key is public, so an app-only check could be bypassed by
-- calling Supabase Auth directly. This trigger is the enforcement point.
create function public.enforce_signup_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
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

create trigger enforce_signup_gate before insert on auth.users
  for each row execute function public.enforce_signup_gate();

-- Every user gets a personal organisation at sign-up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  insert into public.organizations (type, name, created_by)
  values ('personal', 'My family', new.id)
  returning id into v_org;
  insert into public.organization_members (org_id, user_id, role) values (v_org, new.id, 'owner');
  return new;
end $$;

create trigger handle_new_user after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accept a caregiver invite. The caller passes the raw token; only its hash is stored.
-- The invite is bound to the invited email address.
create function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_invite public.caregiver_invites;
  v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_invite from public.caregiver_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;
  if not found
     or v_invite.accepted_at is not null
     or v_invite.revoked_at is not null
     or v_invite.expires_at <= now()
     or v_invite.email <> v_email then
    raise exception 'invite_invalid';  -- one message for every failure: do not reveal which check failed
  end if;
  insert into public.organization_members (org_id, user_id, role)
  values (v_invite.org_id, auth.uid(), v_invite.role)
  on conflict (org_id, user_id) do nothing;
  update public.caregiver_invites set accepted_at = now() where id = v_invite.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  values (v_invite.org_id, auth.uid(), 'invite_accepted', 'caregiver_invite', v_invite.id);
  return v_invite.org_id;
end $$;
grant execute on function public.accept_invite to authenticated;

-- Atomic confirm (§8.3). SECURITY INVOKER: RLS applies, so only an owner/caregiver can confirm.
-- A value that failed the grounding check can never be confirmed unless the user edited or
-- explicitly checked it (edited_by_user = true), or deleted the row.
create function public.confirm_report(p_report uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.reports where id = p_report and status in ('needs_review', 'failed') for update
  ) then
    raise exception 'report_not_confirmable';
  end if;
  if exists (
    select 1 from public.test_results
    where report_id = p_report and grounding_ok = false and edited_by_user = false
  ) then
    raise exception 'unresolved_rows';
  end if;
  if (select report_date from public.reports where id = p_report) is null then
    raise exception 'report_date_missing';
  end if;
  update public.test_results set status = 'confirmed' where report_id = p_report;
  update public.reports
    set status = 'confirmed', confirmed_at = now(), confirmed_by = auth.uid()
    where id = p_report;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'report_confirmed', 'report', id from public.reports where id = p_report;
end $$;
grant execute on function public.confirm_report to authenticated;

-- Fixed-window counter. Returns true while the caller is under the limit.
-- Service role only: a client must not be able to burn someone else's key.
create function public.rate_limit_hit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz :=
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  delete from public.rate_limits where window_start < now() - interval '1 day';
  insert into public.rate_limits (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into v_count;
  return v_count <= p_max;
end $$;
grant execute on function public.rate_limit_hit to service_role;
