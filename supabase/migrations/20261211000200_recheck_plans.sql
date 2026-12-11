-- Panel ruling M4: recheck dates come ONLY from the doctor or the person. The app never suggests
-- an interval. One row per planned recheck; RLS mirrors treatment_events (profile-scoped).
create table public.recheck_plans (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  due_date date not null,
  set_by text not null check (set_by in ('doctor', 'me')),
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.recheck_plans (profile_id, due_date);
create trigger set_updated_at before update on public.recheck_plans for each row execute function public.set_updated_at();

alter table public.recheck_plans enable row level security;
create policy recheck_plans_select on public.recheck_plans for select to authenticated using (public.is_org_member(public.profile_org(profile_id)));
create policy recheck_plans_insert on public.recheck_plans for insert to authenticated with check (public.can_write_org(public.profile_org(profile_id)));
create policy recheck_plans_update on public.recheck_plans for update to authenticated using (public.can_write_org(public.profile_org(profile_id))) with check (public.can_write_org(public.profile_org(profile_id)));
create policy recheck_plans_delete on public.recheck_plans for delete to authenticated using (public.can_write_org(public.profile_org(profile_id)));

revoke all on public.recheck_plans from anon;
revoke truncate on public.recheck_plans from authenticated;
