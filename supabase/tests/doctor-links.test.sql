-- Expiring doctor links: anon reads only through a live token; other families see nothing.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into public.signup_allowlist (email) values ('da@t.test'), ('db@t.test');
insert into auth.users (id, email, instance_id, aud, role) values
  ('aaaaaaaa-3333-0000-0000-000000000001', 'da@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('bbbbbbbb-3333-0000-0000-000000000001', 'db@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
create temp table ids as select
  (select id from public.organizations where created_by = 'aaaaaaaa-3333-0000-0000-000000000001') as org_a,
  'a0000000-3333-0000-0000-00000000000a'::uuid as prof_a;
grant select on ids to authenticated, anon;
insert into public.profiles (id, org_id, display_name, relation_to_owner) select prof_a, org_a, 'A', 'Self' from ids;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-3333-0000-0000-000000000001","email":"da@t.test","role":"authenticated"}', true);
insert into public.doctor_links (profile_id, token_hash, snapshot, expires_at)
  select prof_a, encode(extensions.digest('tok-live', 'sha256'), 'hex'), '{"name":"A"}', now() + interval '1 year' from ids;
select ok((select expires_at <= now() + interval '24 hours' from public.doctor_links), 'a client cannot choose a longer lifetime');
select throws_ok($$update public.doctor_links set expires_at = now() + interval '1 year'$$, '42501', null, 'links cannot be extended');

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-3333-0000-0000-000000000001","email":"db@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.doctor_links), 0, 'another family cannot see the link');
select throws_ok($$insert into public.doctor_links (profile_id, token_hash, snapshot) select prof_a, 'x', '{}' from ids$$, '42501', null, 'another family cannot create a link');
reset role;

set local role anon;
select throws_ok('select count(*) from public.doctor_links', '42501', null, 'anon cannot read the table');
select is(public.doctor_link_sheet('tok-live') ->> 'name', 'A', 'the live token opens the snapshot');
reset role;
update public.doctor_links set expires_at = now() - interval '1 minute';
set local role anon;
select is(public.doctor_link_sheet('tok-live'), null, 'an expired link opens nothing');
reset role;

select * from finish();
rollback;
