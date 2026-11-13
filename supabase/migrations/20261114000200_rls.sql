-- Row Level Security: access flows auth.uid() -> organization_members -> organizations -> profiles -> data.

-- Helpers are SECURITY DEFINER so policies on organization_members do not recurse.
create function public.org_role(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.organization_members where org_id = p_org and user_id = auth.uid()
$$;

create function public.is_org_member(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.org_role(p_org) is not null
$$;

create function public.can_write_org(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role(p_org) in ('owner', 'caregiver'), false)
$$;

create function public.is_org_owner(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role(p_org) = 'owner', false)
$$;

create function public.profile_org(p_profile uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = p_profile
$$;

create function public.report_org(p_report uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.reports where id = p_report
$$;

-- Storage paths are {org_id}/{profile_id}/{report_id}.pdf; a malformed prefix must deny, not error.
create function public.try_uuid(p text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Table privileges: RLS narrows these further. anon gets nothing.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant execute on function
  public.org_role, public.is_org_member, public.can_write_org, public.is_org_owner,
  public.profile_org, public.report_org, public.try_uuid
  to authenticated;

-- plans / dictionary: read-only reference data for signed-in users. Writes go through migrations
-- or (for AI alias caching) the service role.
create policy plans_select on public.plans for select to authenticated using (true);
create policy test_definitions_select on public.test_definitions for select to authenticated using (true);
create policy test_aliases_select on public.test_aliases for select to authenticated using (true);
create policy unit_conversions_select on public.unit_conversions for select to authenticated using (true);

-- organizations: created by the sign-up trigger, so no insert policy.
create policy organizations_select on public.organizations for select to authenticated
  using (public.is_org_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (public.is_org_owner(id)) with check (public.is_org_owner(id));
create policy organizations_delete on public.organizations for delete to authenticated
  using (public.is_org_owner(id));
-- name is the only column a client may change (not plan, type or created_by)
revoke update on public.organizations from authenticated;
grant update (name) on public.organizations to authenticated;

-- organization_members: members see each other; only owners manage; a non-owner may leave.
-- Joining happens only through accept_invite().
create policy members_select on public.organization_members for select to authenticated
  using (public.is_org_member(org_id));
create policy members_delete on public.organization_members for delete to authenticated
  using (
    (public.is_org_owner(org_id) and user_id <> auth.uid())
    or (user_id = auth.uid() and role <> 'owner')
  );

create policy invites_select on public.caregiver_invites for select to authenticated
  using (public.is_org_owner(org_id));
create policy invites_insert on public.caregiver_invites for insert to authenticated
  with check (public.is_org_owner(org_id) and invited_by = auth.uid());
create policy invites_update on public.caregiver_invites for update to authenticated
  using (public.is_org_owner(org_id)) with check (public.is_org_owner(org_id));
revoke update on public.caregiver_invites from authenticated;
grant update (revoked_at) on public.caregiver_invites to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using (public.is_org_member(org_id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.can_write_org(org_id));
create policy profiles_update on public.profiles for update to authenticated
  using (public.can_write_org(org_id)) with check (public.can_write_org(org_id));
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_org_owner(org_id));

-- consents: strictly personal. No delete: withdrawal is recorded, not erased (account deletion cascades).
create policy consents_select on public.consents for select to authenticated using (user_id = auth.uid());
create policy consents_insert on public.consents for insert to authenticated with check (user_id = auth.uid());
create policy consents_update on public.consents for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reports_select on public.reports for select to authenticated
  using (public.is_org_member(org_id));
create policy reports_insert on public.reports for insert to authenticated
  with check (public.can_write_org(org_id));
create policy reports_update on public.reports for update to authenticated
  using (public.can_write_org(org_id)) with check (public.can_write_org(org_id));
create policy reports_delete on public.reports for delete to authenticated
  using (public.can_write_org(org_id));

-- Tables hanging off a report
do $$
declare t text;
begin
  foreach t in array array['report_texts', 'extraction_runs', 'report_summaries'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.is_org_member(public.report_org(report_id)))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (public.can_write_org(public.report_org(report_id)))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (public.can_write_org(public.report_org(report_id))) with check (public.can_write_org(public.report_org(report_id)))', t);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (public.can_write_org(public.report_org(report_id)))', t);
  end loop;
  -- Tables hanging off a profile
  foreach t in array array['test_results', 'treatment_events'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (public.is_org_member(public.profile_org(profile_id)))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (public.can_write_org(public.profile_org(profile_id)))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (public.can_write_org(public.profile_org(profile_id))) with check (public.can_write_org(public.profile_org(profile_id)))', t);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (public.can_write_org(public.profile_org(profile_id)))', t);
  end loop;
end $$;

-- audit_log: append-only for members; readable by the org owner.
create policy audit_select on public.audit_log for select to authenticated
  using (public.is_org_owner(org_id));
create policy audit_insert on public.audit_log for insert to authenticated
  with check (public.is_org_member(org_id) and actor_user_id = auth.uid());

-- rate_limits, signup_allowlist, app_settings: RLS on, no policies => service role only.

-- Storage: one private bucket, policies mirror table RLS via the {org_id}/ path prefix.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760, array['application/pdf']);

create policy reports_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'reports' and public.is_org_member(public.try_uuid((storage.foldername(name))[1])));
create policy reports_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and public.can_write_org(public.try_uuid((storage.foldername(name))[1])));
create policy reports_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'reports' and public.can_write_org(public.try_uuid((storage.foldername(name))[1])));
