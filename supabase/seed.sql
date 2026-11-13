-- Local development only. Emails allowed to sign up on the local stack.
insert into public.signup_allowlist (email) values
  ('owner@example.test'), ('caregiver@example.test'), ('other@example.test'), ('e2e@example.test')
on conflict do nothing;
