-- Panel M6: patient consent before other caregivers see a person; sensitive tests hidden from them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into public.signup_allowlist (email) values ('co@t.test'), ('cc@t.test');
insert into auth.users (id, email, instance_id, aud, role) values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'co@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('cccccccc-2222-0000-0000-000000000001', 'cc@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
create temp table ids as select
  (select id from public.organizations where created_by = 'aaaaaaaa-2222-0000-0000-000000000001') as org,
  'a0000000-2222-0000-0000-00000000000a'::uuid as prof, 'a0000000-2222-0000-0000-0000000000ae'::uuid as rep,
  (select id from public.test_definitions order by slug limit 1) as test;
grant select on ids to authenticated, anon;
create temp table tok (t text);
grant select, insert on tok to authenticated, anon;
insert into public.organization_members (org_id, user_id, role) select org, 'cccccccc-2222-0000-0000-000000000001'::uuid, 'caregiver' from ids;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-2222-0000-0000-000000000001","email":"co@t.test","role":"authenticated"}', true);
insert into public.profiles (id, org_id, display_name, relation_to_owner, consent_state) select prof, org, 'Mother', 'mother', 'patient' from ids;
select is((select consent_state from public.profiles where id = (select prof from ids)), 'pending', 'a client cannot create a person as already consented');
insert into public.profiles (org_id, display_name, relation_to_owner) select org, 'Me', 'Self' from ids;
select is((select consent_state from public.profiles where display_name = 'Me' and org_id = (select org from ids)), 'patient', 'the account holder consents for themself');
insert into public.reports (id, org_id, profile_id, file_path, file_sha256, status, report_date)
  select rep, org, prof, 'x/y/z.pdf', 'sha-consent', 'uploaded', date '2026-01-01' from ids;
insert into public.test_results (report_id, profile_id, test_id, original_name, value_raw) select rep, prof, test, 'X', '1' from ids;
select is((select count(*)::int from public.reports where profile_id = (select prof from ids)), 1, 'the owner keeps working while consent is pending');

select set_config('request.jwt.claims', '{"sub":"cccccccc-2222-0000-0000-000000000001","email":"cc@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles where id = (select prof from ids)), 1, 'caregiver sees that the person exists');
select is((select count(*)::int from public.reports where profile_id = (select prof from ids)), 0, 'caregiver sees no reports before consent');
select is((select count(*)::int from public.test_results where profile_id = (select prof from ids)), 0, 'caregiver sees no results before consent');
select throws_ok($$insert into public.treatment_events (profile_id, event_date, type, label) select prof, date '2026-01-01', 'other', 'x' from ids$$, '42501', null, 'caregiver cannot write before consent');
select throws_ok($$select public.attest_patient_consent(prof) from ids$$, 'P0001', 'not_allowed', 'a caregiver who did not add the person cannot attest');
update public.profiles set consent_state = 'patient' where id = (select prof from ids);
reset role;
select is((select consent_state from public.profiles where id = (select prof from ids)), 'pending', 'consent columns cannot be updated directly');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-2222-0000-0000-000000000001","email":"co@t.test","role":"authenticated"}', true);
insert into tok select public.request_patient_consent(prof) from ids;
reset role;

set local role anon;
select is((select person from public.patient_consent_request((select t from tok))), 'Mother', 'the link shows whose reports it is about');
select throws_ok($$select public.give_patient_consent('wrong')$$, 'P0001', 'consent_link_invalid', 'a wrong link is refused');
select lives_ok($$select public.give_patient_consent((select t from tok))$$, 'the person allows without an account');
select throws_ok($$select public.give_patient_consent((select t from tok))$$, 'P0001', 'consent_link_invalid', 'a link works once');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-2222-0000-0000-000000000001","email":"cc@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.reports where profile_id = (select prof from ids)), 1, 'caregiver sees reports after consent');
reset role;
update public.test_definitions set sensitive = true where id = (select test from ids);
set local role authenticated;
select is((select count(*)::int from public.reports where profile_id = (select prof from ids)), 0, 'a report with a sensitive test is hidden from the caregiver');
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-2222-0000-0000-000000000001","email":"co@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.test_results where profile_id = (select prof from ids)), 1, 'the owner still sees the sensitive test');
select public.pause_patient_consent(prof) from ids;
reset role;
select is((select count(*)::int from public.audit_log where entity_id = (select prof from ids)), 3, 'request, consent and pause are logged');

select * from finish();
rollback;
