-- Panel: an expiring link to the doctor sheet. The sheet is a SNAPSHOT built by the signed-in user
-- under their own RLS (confirmed values only), so the doctor never reads live data and no service
-- role is involved. 24 hours, then the link returns nothing. Deleting the person deletes the links.
create table public.doctor_links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  token_hash text not null unique,  -- sha256 hex; the token itself is never stored
  snapshot jsonb not null,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now()
);
create index on public.doctor_links (profile_id);
alter table public.doctor_links enable row level security;
create policy doctor_links_select on public.doctor_links for select to authenticated
  using (public.is_org_member(public.profile_org(profile_id)));
create policy doctor_links_insert on public.doctor_links for insert to authenticated
  with check (public.can_write_org(public.profile_org(profile_id)));
create policy doctor_links_delete on public.doctor_links for delete to authenticated
  using (public.can_write_org(public.profile_org(profile_id)));
revoke all on public.doctor_links from anon;
revoke update, truncate on public.doctor_links from authenticated;

-- Clients cannot choose the lifetime or the author.
create function public.guard_doctor_links() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_by := auth.uid();
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  return new;
end $$;
create trigger guard_doctor_links before insert on public.doctor_links
  for each row execute function public.guard_doctor_links();

create function public.doctor_link_sheet(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select snapshot from public.doctor_links
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and expires_at > now()
$$;

alter table public.audit_log drop constraint audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'report_uploaded', 'report_confirmed', 'report_deleted', 'value_edited', 'data_exported',
  'profile_created', 'profile_deleted', 'account_deleted', 'consent_accepted', 'consent_withdrawn',
  'invite_created', 'invite_revoked', 'invite_accepted', 'member_removed',
  'patient_consent_requested', 'patient_consent_given', 'patient_consent_attested', 'patient_consent_paused',
  'doctor_link_created', 'doctor_link_revoked'));

revoke execute on function public.guard_doctor_links(), public.doctor_link_sheet(text) from anon, authenticated, public;
grant execute on function public.doctor_link_sheet(text) to anon, authenticated;
