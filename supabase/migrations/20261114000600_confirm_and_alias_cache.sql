-- 1. A scanned ("unsupported") report can still be confirmed after the user types its values in.
-- 2. test_aliases.test_id may be null: "the AI was asked and did not recognise this name".
--    That is a negative cache, so the AI is never asked twice about the same name (§8.4).

alter table public.test_aliases alter column test_id drop not null;

create or replace function public.confirm_report(p_report uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (
    select 1 from public.reports
    where id = p_report and status in ('needs_review', 'failed', 'unsupported') for update
  ) then
    raise exception 'report_not_confirmable';
  end if;
  if not exists (select 1 from public.test_results where report_id = p_report) then
    raise exception 'no_results';
  end if;
  if exists (
    select 1 from public.test_results
    where report_id = p_report and grounding_ok = false and edited_by_user = false
  ) then
    raise exception 'unresolved_rows';
  end if;
  if (select report_date from public.reports where id = p_report) is null then
    raise exception 'report_date_missing';
  end if;
  update public.test_results set status = 'confirmed' where report_id = p_report;
  update public.reports
    set status = 'confirmed', confirmed_at = now(), confirmed_by = auth.uid()
    where id = p_report;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  select org_id, auth.uid(), 'report_confirmed', 'report', id from public.reports where id = p_report;
end $$;
revoke execute on function public.confirm_report(uuid) from anon, public;
grant execute on function public.confirm_report(uuid) to authenticated;
