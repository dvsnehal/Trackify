-- Cross-tenant isolation (BUILD_PROMPT §6). User A must not read, change or delete anything of B's.
begin;
create extension if not exists pgtap with schema extensions;
select plan(91);

-- ---------- fixtures (as postgres) ----------
select throws_ok(
  $$insert into auth.users (id, email, instance_id, aud, role)
    values (gen_random_uuid(), 'stranger@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated')$$,
  'P0001', 'signup_not_allowed', 'sign-up gate rejects an email that is not on the allow-list');

insert into public.signup_allowlist (email) values ('a@t.test'), ('b@t.test'), ('viewer@t.test'), ('carer@t.test'), ('invitee@t.test');
insert into auth.users (id, email, instance_id, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('cccccccc-0000-0000-0000-000000000001', 'viewer@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('dddddddd-0000-0000-0000-000000000001', 'carer@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('eeeeeeee-0000-0000-0000-000000000001', 'invitee@t.test', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

select is((select count(*)::int from public.organizations where created_by = 'aaaaaaaa-0000-0000-0000-000000000001'), 1,
  'sign-up creates a personal organisation');

create temp table ids as
select
  (select id from public.organizations where created_by = 'aaaaaaaa-0000-0000-0000-000000000001') as org_a,
  (select id from public.organizations where created_by = 'bbbbbbbb-0000-0000-0000-000000000001') as org_b,
  'a0000000-0000-0000-0000-00000000000a'::uuid as prof_a, 'b0000000-0000-0000-0000-00000000000b'::uuid as prof_b,
  'a1000000-0000-0000-0000-00000000000a'::uuid as rep_a,  'b1000000-0000-0000-0000-00000000000b'::uuid as rep_b,
  'a2000000-0000-0000-0000-00000000000a'::uuid as rep_a_draft;
grant select on ids to authenticated, anon;

insert into public.organization_members (org_id, user_id, role)
select org_a, 'cccccccc-0000-0000-0000-000000000001'::uuid, 'viewer' from ids
union all select org_a, 'dddddddd-0000-0000-0000-000000000001'::uuid, 'caregiver' from ids;

insert into public.profiles (id, org_id, display_name) select prof_a, org_a, 'A person' from ids union all select prof_b, org_b, 'B person' from ids;
-- These people already allowed caregivers (panel M6); consent itself is tested in consent.test.sql.
update public.profiles set consent_state = 'attested' where id in (select prof_a from ids union all select prof_b from ids);
insert into public.reports (id, org_id, profile_id, file_path, file_sha256, status, report_date)
select rep_a, org_a, prof_a, org_a || '/' || prof_a || '/' || rep_a || '.pdf', 'sha-a', 'confirmed', date '2026-01-01' from ids
union all select rep_b, org_b, prof_b, org_b || '/' || prof_b || '/' || rep_b || '.pdf', 'sha-b', 'confirmed', date '2026-01-01' from ids
union all select rep_a_draft, org_a, prof_a, 'x', 'sha-a2', 'needs_review', date '2026-02-01' from ids;
insert into public.report_texts (report_id, raw_text, extractor_version) select rep_a, 't', 'v' from ids union all select rep_b, 't', 'v' from ids;
insert into public.extraction_runs (report_id, provider, model, prompt_version, status) select rep_a, 'mock', 'm', 'v1', 'ok' from ids union all select rep_b, 'mock', 'm', 'v1', 'ok' from ids;
insert into public.test_results (report_id, profile_id, original_name, value_raw, status, grounding_ok)
select rep_a, prof_a, 'Hb', '13', 'confirmed', true from ids
union all select rep_b, prof_b, 'Hb', '14', 'confirmed', true from ids
union all select rep_a_draft, prof_a, 'Hb', '15', 'draft', false from ids      -- draft, ungrounded
union all select rep_a_draft, prof_a, 'TSH', '2', 'confirmed', true from ids;  -- confirmed row on an unconfirmed report
insert into public.treatment_events (profile_id, event_date, type, label) select prof_a, date '2026-01-01', 'other', 'a' from ids union all select prof_b, date '2026-01-01', 'other', 'b' from ids;
insert into public.report_summaries (report_id, text, facts, generator) select rep_a, 's', '{}'::jsonb, 'template' from ids union all select rep_b, 's', '{}'::jsonb, 'template' from ids;
insert into public.audit_log (org_id, action, entity_type) select org_a, 'report_uploaded', 'report' from ids union all select org_b, 'report_uploaded', 'report' from ids;
insert into public.consents (user_id, consent_version) values ('aaaaaaaa-0000-0000-0000-000000000001', 'v1'), ('bbbbbbbb-0000-0000-0000-000000000001', 'v1');
insert into public.caregiver_invites (org_id, email, token_hash, expires_at)
select org_b, 'x@t.test', 'hash-b', now() + interval '1 day' from ids
union all select org_a, 'invitee@t.test', encode(extensions.digest('good-token', 'sha256'), 'hex'), now() + interval '1 day' from ids
union all select org_a, 'invitee@t.test', encode(extensions.digest('old-token', 'sha256'), 'hex'), now() - interval '1 day' from ids;
insert into storage.objects (bucket_id, name) select 'reports', org_a || '/' || prof_a || '/' || rep_a || '.pdf' from ids union all select 'reports', org_b || '/' || prof_b || '/' || rep_b || '.pdf' from ids;

select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'RLS is enabled on every public table');

-- ---------- anon ----------
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.test_results', '42501', null, 'anon cannot read results');
select throws_ok('select * from public.test_definitions', '42501', null, 'anon cannot read the dictionary');
select is((select count(*)::int from storage.objects), 0, 'anon sees no stored files');
reset role;

-- ---------- user A ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"a@t.test","role":"authenticated"}', true);

-- A sees own data (sanity: the zero counts below are not just a broken session)
select is((select count(*)::int from public.profiles), 1, 'A sees exactly their own profile');
select is((select count(*)::int from public.reports), 2, 'A sees their own reports');
select is((select count(*)::int from storage.objects), 1, 'A sees their own file');

-- A cannot READ anything of B's
select is((select count(*)::int from public.organizations where id = (select org_b from ids)), 0, 'A cannot read B organisation');
select is((select count(*)::int from public.organization_members where org_id = (select org_b from ids)), 0, 'A cannot read B members');
select is((select count(*)::int from public.profiles where id = (select prof_b from ids)), 0, 'A cannot read B profile');
select is((select count(*)::int from public.reports where id = (select rep_b from ids)), 0, 'A cannot read B report');
select is((select count(*)::int from public.report_texts where report_id = (select rep_b from ids)), 0, 'A cannot read B report text');
select is((select count(*)::int from public.extraction_runs where report_id = (select rep_b from ids)), 0, 'A cannot read B extraction runs');
select is((select count(*)::int from public.test_results where profile_id = (select prof_b from ids)), 0, 'A cannot read B results');
select is((select count(*)::int from public.confirmed_results where profile_id = (select prof_b from ids)), 0, 'A cannot read B results through the view');
select is((select count(*)::int from public.treatment_events where profile_id = (select prof_b from ids)), 0, 'A cannot read B events');
select is((select count(*)::int from public.report_summaries where report_id = (select rep_b from ids)), 0, 'A cannot read B summary');
select is((select count(*)::int from public.audit_log where org_id = (select org_b from ids)), 0, 'A cannot read B audit log');
select is((select count(*)::int from public.caregiver_invites where org_id = (select org_b from ids)), 0, 'A cannot read B invites');
select is((select count(*)::int from public.consents where user_id = 'bbbbbbbb-0000-0000-0000-000000000001'), 0, 'A cannot read B consent');
select is((select count(*)::int from storage.objects where name like (select org_b from ids) || '/%'), 0, 'A cannot read B file');

-- A cannot INSERT into B's tenant
select throws_ok($$insert into public.profiles (org_id, display_name) select org_b, 'x' from ids$$, '42501', null, 'A cannot add a profile to B');
select throws_ok($$insert into public.reports (org_id, profile_id, file_path, file_sha256) select org_b, prof_b, 'x', 'y' from ids$$, '42501', null, 'A cannot add a report to B');
select throws_ok($$insert into public.test_results (report_id, profile_id, original_name, value_raw) select rep_b, prof_b, 'x', '1' from ids$$, '42501', null, 'A cannot add a result to B');
select throws_ok($$insert into public.treatment_events (profile_id, event_date, type, label) select prof_b, date '2026-01-01', 'other', 'x' from ids$$, '42501', null, 'A cannot add an event to B');
select throws_ok($$insert into public.report_summaries (report_id, text, facts, generator) select rep_b, 'x', '{}'::jsonb, 'template' from ids$$, '42501', null, 'A cannot add a summary to B');
select throws_ok($$insert into public.audit_log (org_id, actor_user_id, action, entity_type) select org_b, 'aaaaaaaa-0000-0000-0000-000000000001', 'report_uploaded', 'report' from ids$$, '42501', null, 'A cannot write to B audit log');
select throws_ok($$insert into public.organization_members (org_id, user_id, role) select org_b, 'aaaaaaaa-0000-0000-0000-000000000001', 'owner' from ids$$, '42501', null, 'A cannot add themselves to B organisation');
select throws_ok($$insert into storage.objects (bucket_id, name) select 'reports', org_b || '/x/y.pdf' from ids$$, '42501', null, 'A cannot upload into B folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('reports', 'not-a-uuid/x/y.pdf')$$, '42501', null, 'a malformed storage path is denied, not an error');
select throws_ok($$insert into public.consents (user_id, consent_version) values ('bbbbbbbb-0000-0000-0000-000000000001', 'v1')$$, '42501', null, 'A cannot record consent for B');

-- A cannot escalate or touch service tables
select throws_ok($$update public.organizations set plan = 'free' where id = (select org_a from ids)$$, '42501', null, 'A cannot change their own plan');
select throws_ok('select * from public.signup_allowlist', '42501', null, 'A cannot read the allow-list');
select throws_ok('select * from public.rate_limits', '42501', null, 'A cannot read rate limits');
select throws_ok($$select public.rate_limit_hit('k', 1, 60)$$, '42501', null, 'A cannot call the rate limiter');
select throws_ok($$insert into public.test_aliases (alias_normalized, test_id, source) select 'evil', id, 'user' from public.test_definitions limit 1$$, '42501', null, 'A cannot write to the shared dictionary');
select throws_ok($$update public.audit_log set action = 'report_deleted'$$, '42501', null, 'audit log cannot be edited');

-- A tries to UPDATE / DELETE B's rows: silently matches nothing. Verified as postgres below.
update public.profiles set display_name = 'hacked' where id = (select prof_b from ids);
update public.reports set lab_name = 'hacked' where id = (select rep_b from ids);
update public.test_results set value_raw = '999' where profile_id = (select prof_b from ids);
update public.treatment_events set label = 'hacked' where profile_id = (select prof_b from ids);
update public.report_texts set raw_text = 'hacked' where report_id = (select rep_b from ids);
update public.organizations set name = 'hacked' where id = (select org_b from ids);
update public.consents set withdrawn_at = now() where user_id = 'bbbbbbbb-0000-0000-0000-000000000001';
delete from public.test_results where profile_id = (select prof_b from ids);
delete from public.treatment_events where profile_id = (select prof_b from ids);
delete from public.report_texts where report_id = (select rep_b from ids);
delete from public.extraction_runs where report_id = (select rep_b from ids);
delete from public.reports where id = (select rep_b from ids);
delete from public.profiles where id = (select prof_b from ids);
delete from public.organization_members where org_id = (select org_b from ids);
delete from public.organizations where id = (select org_b from ids);
delete from public.caregiver_invites where org_id = (select org_b from ids);
-- storage deletes go through the Storage API only (storage.protect_delete blocks SQL deletes); covered by the app tests

-- Review hardening: integrity rules a client cannot skip by calling the database directly
select throws_ok($$update public.report_summaries set text = 'take iron' where report_id = (select rep_a from ids)$$, '42501', null, 'summary text cannot be written by a client');
select throws_ok($$delete from public.report_summaries where report_id = (select rep_a from ids)$$, '42501', null, 'summaries cannot be deleted by a client');
select throws_ok($$update public.test_results set status = 'confirmed' where report_id = (select rep_a_draft from ids) and status = 'draft'$$, 'P0001', 'status_not_allowed', 'a client cannot mark a result confirmed by hand');
select throws_ok($$update public.reports set status = 'confirmed' where id = (select rep_a_draft from ids)$$, 'P0001', 'status_not_allowed', 'a client cannot mark a report confirmed by hand');
select throws_ok($$insert into public.test_results (report_id, profile_id, original_name, value_raw, status) select rep_a_draft, prof_a, 'x', '1', 'confirmed' from ids$$, 'P0001', 'status_not_allowed', 'a client cannot insert a confirmed result');
select throws_ok($$update public.test_results set value_raw = '99' where report_id = (select rep_a from ids)$$, 'P0001', 'report_is_confirmed', 'values on a confirmed report cannot be edited');
select throws_ok($$insert into public.test_results (report_id, profile_id, original_name, value_raw) select rep_a, prof_a, 'x', '1' from ids$$, 'P0001', 'report_is_confirmed', 'rows cannot be added to a confirmed report');
select throws_ok($$update public.reports set report_date = date '2020-01-01' where id = (select rep_a from ids)$$, 'P0001', 'report_is_confirmed', 'the date of a confirmed report cannot be changed');
select throws_ok($$insert into public.reports (org_id, profile_id, file_path, file_sha256, status) select org_a, prof_a, 'x', 'z', 'confirmed' from ids$$, 'P0001', 'status_not_allowed', 'a client cannot insert a confirmed report');
select throws_ok($$update public.consents set accepted_at = now() where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, '42501', null, 'a consent record cannot be rewritten');
select lives_ok($$update public.consents set withdrawn_at = now() where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'consent can be withdrawn');
select throws_ok($$update public.consents set withdrawn_at = null where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'P0001', 'consent_already_withdrawn', 'a withdrawal cannot be undone');
select throws_ok($$insert into public.caregiver_invites (org_id, email, token_hash, expires_at, invited_by) select org_a, 'long@t.test', 'h-long', now() + interval '90 days', 'aaaaaaaa-0000-0000-0000-000000000001' from ids$$, 'P0001', 'invite_not_allowed', 'an invite cannot last longer than 7 days');
select is(public.profile_org((select prof_b from ids)), null, 'the helper does not reveal another organisation''s id');
select throws_ok('truncate public.treatment_events', '42501', null, 'a client cannot truncate');

-- Drafts never reach the confirmed view (§5.8)
select is((select count(*)::int from public.confirmed_results), 1, 'only confirmed results on confirmed reports are visible in confirmed_results');

-- confirm_report refuses ungrounded, unchecked rows
select throws_ok($$select public.confirm_report((select rep_a_draft from ids))$$, 'P0001', 'unresolved_rows', 'a value that failed grounding cannot be confirmed');
update public.test_results set edited_by_user = true where report_id = (select rep_a_draft from ids) and grounding_ok = false;
select lives_ok($$select public.confirm_report((select rep_a_draft from ids))$$, 'confirm works once the row is checked');
select is((select count(*)::int from public.confirmed_results), 3, 'confirmed values now appear');
select throws_ok($$select public.confirm_report((select rep_b from ids))$$, 'P0001', 'report_not_confirmable', 'A cannot confirm B report');
reset role;

select is((select display_name from public.profiles where id = (select prof_b from ids)), 'B person', 'B profile unchanged');
select is((select lab_name from public.reports where id = (select rep_b from ids)), null, 'B report unchanged');
select is((select value_raw from public.test_results where profile_id = (select prof_b from ids)), '14', 'B result unchanged');
select is((select label from public.treatment_events where profile_id = (select prof_b from ids)), 'b', 'B event unchanged');
select is((select text from public.report_summaries where report_id = (select rep_b from ids)), 's', 'B summary unchanged');
select is((select raw_text from public.report_texts where report_id = (select rep_b from ids)), 't', 'B report text unchanged');
select is((select count(*)::int from public.extraction_runs where report_id = (select rep_b from ids)), 1, 'B extraction run still exists');
select is((select name from public.organizations where id = (select org_b from ids)), 'My family', 'B organisation unchanged');
select is((select count(*)::int from public.organization_members where org_id = (select org_b from ids)), 1, 'B membership still exists');
select is((select withdrawn_at from public.consents where user_id = 'bbbbbbbb-0000-0000-0000-000000000001'), null, 'B consent unchanged');
select is((select count(*)::int from public.caregiver_invites where org_id = (select org_b from ids)), 1, 'B invite still exists');
select is((select count(*)::int from storage.objects where name like (select org_b from ids) || '/%'), 1, 'B file still exists');

-- an attention row (not only an ungrounded one) blocks confirm until someone acts on it (§8.3)
insert into public.reports (id, org_id, profile_id, file_path, file_sha256, status, report_date)
select 'a3000000-0000-0000-0000-00000000000a', org_a, prof_a, 'y', 'sha-a3', 'needs_review', date '2026-03-01' from ids;
insert into public.test_results (report_id, profile_id, original_name, value_raw, grounding_ok, attention)
select 'a3000000-0000-0000-0000-00000000000a', prof_a, 'Odd', '5', true, '{low_confidence}' from ids;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","email":"a@t.test","role":"authenticated"}', true);
select throws_ok($$select public.confirm_report('a3000000-0000-0000-0000-00000000000a')$$, 'P0001', 'unresolved_rows', 'a low-confidence row cannot be confirmed untouched');
reset role;

-- passwords are blanked, so one can never be used to sign in (the app signs in by emailed code only)
insert into public.signup_allowlist (email) values ('pw@t.test');
insert into auth.users (id, email, encrypted_password, instance_id, aud, role) values ('ffffffff-0000-0000-0000-000000000001', 'pw@t.test', 'secret-hash', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
select is((select encrypted_password from auth.users where id = 'ffffffff-0000-0000-0000-000000000001'), '', 'a password given at sign-up is not stored');
update auth.users set encrypted_password = 'secret-hash' where id = 'ffffffff-0000-0000-0000-000000000001';
select is((select encrypted_password from auth.users where id = 'ffffffff-0000-0000-0000-000000000001'), '', 'a password set later is not stored');

-- ---------- roles inside A's organisation ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","email":"carer@t.test","role":"authenticated"}', true);
select throws_ok($$update public.profiles set org_id = (select id from public.organizations where created_by = 'dddddddd-0000-0000-0000-000000000001') where id = (select prof_a from ids)$$, 'P0001', 'column_not_updatable', 'a caregiver cannot move a person into their own organisation');
select is((select count(*)::int from public.organization_members where org_id = (select org_a from ids) and role = 'owner'), 1, 'the owner membership is intact');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","email":"viewer@t.test","role":"authenticated"}', true);
select throws_ok($$insert into public.audit_log (org_id, actor_user_id, action, entity_type) select org_a, 'cccccccc-0000-0000-0000-000000000001', 'report_deleted', 'report' from ids$$, '42501', null, 'a viewer cannot add audit rows');
select throws_ok($$select public.confirm_report((select 'a3000000-0000-0000-0000-00000000000a'::uuid))$$, 'P0001', 'report_not_confirmable', 'a viewer cannot confirm a report');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"cccccccc-0000-0000-0000-000000000001","email":"viewer@t.test","role":"authenticated"}', true);
select is((select count(*)::int from public.profiles where id = (select prof_a from ids)), 1, 'viewer can read the profile');
select throws_ok($$insert into public.profiles (org_id, display_name) select org_a, 'x' from ids$$, '42501', null, 'viewer cannot add a profile');
select throws_ok($$insert into public.treatment_events (profile_id, event_date, type, label) select prof_a, date '2026-01-01', 'other', 'x' from ids$$, '42501', null, 'viewer cannot add an event');
select is((select count(*)::int from public.caregiver_invites), 0, 'viewer cannot see invites');

select set_config('request.jwt.claims', '{"sub":"dddddddd-0000-0000-0000-000000000001","email":"carer@t.test","role":"authenticated"}', true);
select lives_ok($$insert into public.treatment_events (profile_id, event_date, type, label) select prof_a, date '2026-01-01', 'other', 'x' from ids$$, 'caregiver can add an event');
select throws_ok($$insert into public.caregiver_invites (org_id, email, token_hash, expires_at, invited_by) select org_a, 'z@t.test', 'h', now() + interval '1 day', 'dddddddd-0000-0000-0000-000000000001' from ids$$, '42501', null, 'caregiver cannot invite others');
delete from public.profiles where id = (select prof_a from ids);
select is((select count(*)::int from public.profiles where id = (select prof_a from ids)), 1, 'caregiver cannot delete a profile');

-- ---------- invites ----------
select throws_ok($$select public.accept_invite('good-token')$$, 'P0001', 'invite_invalid', 'an invite cannot be used by a different email');
select set_config('request.jwt.claims', '{"sub":"eeeeeeee-0000-0000-0000-000000000001","email":"invitee@t.test","role":"authenticated"}', true);
select throws_ok($$select public.accept_invite('old-token')$$, 'P0001', 'invite_invalid', 'an expired invite is rejected');
select lives_ok($$select public.accept_invite('good-token')$$, 'the invited email can accept');
select is(public.org_role((select org_a from ids)), 'caregiver', 'accepting grants the invited role');
select throws_ok($$select public.accept_invite('good-token')$$, 'P0001', 'invite_invalid', 'an invite works once');

select * from finish();
rollback;
