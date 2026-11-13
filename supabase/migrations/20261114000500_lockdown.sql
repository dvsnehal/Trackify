-- Supabase's default privileges hand EXECUTE and table rights to anon/authenticated for everything
-- created in public. Take them back and grant only what clients need. Keep this migration LAST in
-- spirit: any later migration that adds a function must set its own grants.

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, authenticated, public;

grant execute on function
  public.org_role(uuid), public.is_org_member(uuid), public.can_write_org(uuid), public.is_org_owner(uuid),
  public.profile_org(uuid), public.report_org(uuid), public.try_uuid(text),
  public.accept_invite(text), public.confirm_report(uuid), public.normalize_alias(text)
  to authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;

-- Clients never write reference data or the service-only tables, whatever RLS says.
revoke insert, update, delete, truncate on
  public.plans, public.test_definitions, public.test_aliases, public.unit_conversions,
  public.rate_limits, public.signup_allowlist, public.app_settings
  from authenticated;
revoke select on public.rate_limits, public.signup_allowlist, public.app_settings from authenticated;
-- audit_log is append-only; consents are never deleted by clients
revoke update, delete, truncate on public.audit_log from authenticated;
revoke delete, truncate on public.consents from authenticated;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;
