-- Panel M6: a person's reports reach other caregivers only after that person allows it.
-- The account owner and whoever added the person (the "steward") keep working meanwhile.
-- Fallback when the person has no phone or cannot decide: the steward attests, and it is logged.
-- Sensitive tests (dictionary flag, empty until a clinician sets it) hide the whole report from
-- non-stewards, because the PDF and the summary would show the value anyway.

alter table public.profiles
  add column created_by uuid default auth.uid() references auth.users (id) on delete set null,
  add column consent_state text not null default 'pending' check (consent_state in ('pending', 'patient', 'attested')),
  add column consent_at timestamptz,
  add column consent_token_hash text unique,       -- sha256 hex; the token itself is never stored
  add column consent_token_expires_at timestamptz;

-- Existing people: the owner themself consents by being the account holder; a guardian already
-- attested for minors. Everyone else waits for consent (other caregivers lose sight until then).
update public.profiles set consent_state = 'patient', consent_at = created_at where lower(relation_to_owner) = 'self';
update public.profiles set consent_state = 'attested', consent_at = guardian_attested_at
  where consent_state = 'pending' and guardian_attested_at is not null;

alter table public.test_definitions add column sensitive boolean not null default false;

alter table public.audit_log drop constraint audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'report_uploaded', 'report_confirmed', 'report_deleted', 'value_edited', 'data_exported',
  'profile_created', 'profile_deleted', 'account_deleted', 'consent_accepted', 'consent_withdrawn',
  'invite_created', 'invite_revoked', 'invite_accepted', 'member_removed',
  'patient_consent_requested', 'patient_consent_given', 'patient_consent_attested', 'patient_consent_paused'));

-- Clients cannot write the consent columns: they are set on insert and changed only by the
-- functions below (SECURITY DEFINER, so is_client() is false inside them).
create function public.guard_profile_consent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_client() then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.consent_state := case
      when lower(new.relation_to_owner) = 'self' then 'patient'
      when new.guardian_attested_at is not null then 'attested'
      else 'pending' end;
    new.consent_at := case when new.consent_state = 'pending' then null else now() end;
    new.consent_token_hash := null;
    new.consent_token_expires_at := null;
  else
    new.created_by := old.created_by;
    new.consent_state := old.consent_state;
    new.consent_at := old.consent_at;
    new.consent_token_hash := old.consent_token_hash;
    new.consent_token_expires_at := old.consent_token_expires_at;
  end if;
  return new;
end $$;
create trigger guard_profile_consent before insert or update on public.profiles
  for each row execute function public.guard_profile_consent();

create function public.is_profile_steward(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile and public.is_org_member(p.org_id)
      and (public.is_org_owner(p.org_id) or p.created_by = auth.uid()))
$$;

create function public.can_see_profile(p_profile uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile and public.is_org_member(p.org_id)
      and (p.consent_state <> 'pending' or public.is_org_owner(p.org_id) or p.created_by = auth.uid()))
$$;

create function public.can_see_report(p_report uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.reports r
    where r.id = p_report and public.can_see_profile(r.profile_id)
      and (public.is_profile_steward(r.profile_id) or not exists (
        select 1 from public.test_results t join public.test_definitions d on d.id = t.test_id
        where t.report_id = r.id and d.sensitive)))
$$;

-- Every profile- and report-scoped policy goes through these two, so consent gates them all
-- (results, treatment events, recheck plans, texts, runs, summaries).
create or replace function public.profile_org(p_profile uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = p_profile and public.can_see_profile(id)
$$;
create or replace function public.report_org(p_report uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select r.org_id from public.reports r where r.id = p_report and public.can_see_profile(r.profile_id)
$$;

drop policy reports_select on public.reports;
drop policy reports_insert on public.reports;
drop policy reports_update on public.reports;
drop policy reports_delete on public.reports;
create policy reports_select on public.reports for select to authenticated
  using (public.can_see_report(id));
create policy reports_insert on public.reports for insert to authenticated
  with check (public.can_write_org(org_id) and public.profile_org(profile_id) = org_id);
create policy reports_update on public.reports for update to authenticated
  using (public.can_write_org(public.report_org(id))) with check (public.can_write_org(org_id));
create policy reports_delete on public.reports for delete to authenticated
  using (public.can_write_org(public.report_org(id)));

-- Reading is also gated on sensitive tests; writing only on consent, so extraction never fails.
do $$
declare t text;
begin
  foreach t in array array['report_texts', 'extraction_runs', 'report_summaries', 'test_results'] loop
    execute format('drop policy %1$s_select on public.%1$I', t);
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.can_see_report(report_id))', t);
  end loop;
end $$;

-- Storage paths are {org_id}/{profile_id}/{report_id}.pdf; the report row exists before upload.
-- {org_id}/_inbox/ holds PDFs shared into the app before a person is chosen (unchanged rule).
create function public.object_allowed(p_name text, p_write boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when (storage.foldername(p_name))[2] = '_inbox' then public.can_write_org(public.try_uuid((storage.foldername(p_name))[1]))
    when p_write then public.can_write_org(public.try_uuid((storage.foldername(p_name))[1]))
      and public.profile_org(public.try_uuid((storage.foldername(p_name))[2])) = public.try_uuid((storage.foldername(p_name))[1])
    else public.can_see_report(public.try_uuid(split_part(storage.filename(p_name), '.', 1)))
  end
$$;
drop policy reports_objects_select on storage.objects;
drop policy reports_objects_insert on storage.objects;
drop policy reports_objects_delete on storage.objects;
create policy reports_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'reports' and public.object_allowed(name, false));
create policy reports_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and public.object_allowed(name, true));
create policy reports_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'reports' and public.object_allowed(name, true));

-- Steward actions -----------------------------------------------------------------------------

-- Returns a one-time token for a link the steward sends to the person. 14 days, one live link.
create function public.request_patient_consent(p_profile uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.is_profile_steward(p_profile) then raise exception 'not_allowed'; end if;
  update public.profiles
    set consent_token_hash = encode(extensions.digest(v_token, 'sha256'), 'hex'),
        consent_token_expires_at = now() + interval '14 days'
    where id = p_profile and consent_state = 'pending';
  if not found then raise exception 'already_allowed'; end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'patient_consent_requested', 'profile', id from public.profiles where id = p_profile;
  return v_token;
end $$;

create function public.attest_patient_consent(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_profile_steward(p_profile) then raise exception 'not_allowed'; end if;
  update public.profiles
    set consent_state = 'attested', consent_at = now(), consent_token_hash = null, consent_token_expires_at = null
    where id = p_profile and consent_state = 'pending';
  if not found then raise exception 'already_allowed'; end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'patient_consent_attested', 'profile', id from public.profiles where id = p_profile;
end $$;

-- Withdrawal: other caregivers lose sight at once. Nothing is deleted.
create function public.pause_patient_consent(p_profile uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_profile_steward(p_profile) then raise exception 'not_allowed'; end if;
  update public.profiles
    set consent_state = 'pending', consent_at = null, consent_token_hash = null, consent_token_expires_at = null
    where id = p_profile;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'patient_consent_paused', 'profile', id from public.profiles where id = p_profile;
end $$;

-- The person's side: no account needed, the token is the secret ------------------------------

create function public.patient_consent_request(p_token text) returns table (person text, family text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, o.name from public.profiles p join public.organizations o on o.id = p.org_id
  where p.consent_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and p.consent_token_expires_at > now() and p.consent_state = 'pending'
$$;

create function public.give_patient_consent(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_profile public.profiles;
begin
  update public.profiles
    set consent_state = 'patient', consent_at = now(), consent_token_hash = null, consent_token_expires_at = null
    where consent_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
      and consent_token_expires_at > now() and consent_state = 'pending'
    returning * into v_profile;
  if not found then raise exception 'consent_link_invalid'; end if;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  values (v_profile.org_id, auth.uid(), 'patient_consent_given', 'profile', v_profile.id);
end $$;

revoke execute on function
  public.guard_profile_consent(), public.object_allowed(text, boolean), public.is_profile_steward(uuid), public.can_see_profile(uuid), public.can_see_report(uuid),
  public.request_patient_consent(uuid), public.attest_patient_consent(uuid), public.pause_patient_consent(uuid),
  public.patient_consent_request(text), public.give_patient_consent(text)
  from anon, authenticated, public;
grant execute on function
  public.object_allowed(text, boolean), public.is_profile_steward(uuid), public.can_see_profile(uuid), public.can_see_report(uuid),
  public.request_patient_consent(uuid), public.attest_patient_consent(uuid), public.pause_patient_consent(uuid)
  to authenticated;
grant execute on function public.patient_consent_request(text), public.give_patient_consent(text) to anon, authenticated;
