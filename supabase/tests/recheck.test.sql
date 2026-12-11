-- recheck_plans (panel M4): cross-tenant isolation and role checks, like treatment_events.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into public.signup_allowlist (email) values ('ra@t.test'), ('rb@t.test'), ('rv@t.test');
insert into auth.users (id, email, instance_id, aud, role) values
  ('aaaaaaaa-1111-0000-0000-000000000001', 'ra@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('bbbbbbbb-1111-0000-0000-000000000001', 'rb@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('cccccccc-1111-0000-0000-000000000001', 'rv@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
create temp table ids as select
  (select id from public.organizations where created_by = 'aaaaaaaa-1111-0000-0000-000000000001') as org_a,
  (select id from public.organizations where created_by = 'bbbbbbbb-1111-0000-0000-000000000001') as org_b,
  'a0000000-1111-0000-0000-00000000000a'::uuid as prof_a, 'b0000000-1111-0000-0000-00000000000b'::uuid as prof_b;
grant select on ids to authenticated, anon;
insert into public.organization_members (org_id, user_id, role) select org_a, 'cccccccc-1111-0000-0000-000000000001'::uuid, 'viewer' from ids;
insert into public.profiles (id, org_id, display_name) select prof_a, org_a, 'A' from ids union all select prof_b, org_b, 'B' from ids;
update public.profiles set consent_state = 'attested' where id in (select prof_a from ids union all select prof_b from ids); -- consent is tested in consent.test.sql
insert into public.recheck_plans (profile_id, due_date, set_by) select prof_b, date '2027-01-01', 'doctor' from ids;

set local role anon;
select throws_ok('select count(*) from public.recheck_plans', '42501', null, 'anon cannot read recheck plans');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-1111-0000-0000-000000000001","email":"ra@t.test","role":"authenticated"}', true);
select lives_ok($$insert into public.recheck_plans (profile_id, due_date, set_by) select prof_a, date '2027-01-01', 'me' from ids$$, 'A can plan a recheck for A');
select is((select count(*)::int from public.recheck_plans where profile_id = (select prof_b from ids)), 0, 'A cannot read B plans');
select throws_ok($$insert into public.recheck_plans (profile_id, due_date, set_by) select prof_b, date '2027-01-01', 'me' from ids$$, '42501', null, 'A cannot add a plan to B');
update public.recheck_plans set due_date = date '2030-01-01' where profile_id = (select prof_b from ids);
delete from public.recheck_plans where profile_id = (select prof_b from ids);
select throws_ok($$insert into public.recheck_plans (profile_id, due_date, set_by) select prof_a, date '2027-01-01', 'app' from ids$$, '23514', null, 'only the doctor or the person can set a recheck');

select set_config('request.jwt.claims', '{"sub":"cccccccc-1111-0000-0000-000000000001","email":"rv@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.recheck_plans), 1, 'viewer can read the plans of their organisation');
select throws_ok($$insert into public.recheck_plans (profile_id, due_date, set_by) select prof_a, date '2027-01-01', 'me' from ids$$, '42501', null, 'viewer cannot add a plan');
reset role;
select is((select due_date from public.recheck_plans where profile_id = (select prof_b from ids)), date '2027-01-01', 'B plan unchanged and not deleted');

select * from finish();
rollback;
