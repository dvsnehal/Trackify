-- Record who accepted an invite, so the owner can see and remove that caregiver in Settings.
alter table public.caregiver_invites add column accepted_by uuid references auth.users (id) on delete set null;

create or replace function public.accept_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_invite public.caregiver_invites;
  v_email text := lower(auth.jwt() ->> 'email');
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_invite from public.caregiver_invites
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  for update;
  if not found
     or v_invite.accepted_at is not null
     or v_invite.revoked_at is not null
     or v_invite.expires_at <= now()
     or v_invite.email <> v_email then
    raise exception 'invite_invalid';  -- one message for every failure: do not reveal which check failed
  end if;
  insert into public.organization_members (org_id, user_id, role)
  values (v_invite.org_id, auth.uid(), v_invite.role)
  on conflict (org_id, user_id) do nothing;
  update public.caregiver_invites set accepted_at = now(), accepted_by = auth.uid() where id = v_invite.id;
  insert into public.audit_log (org_id, actor_user_id, action, entity_type, entity_id)
  values (v_invite.org_id, auth.uid(), 'invite_accepted', 'caregiver_invite', v_invite.id);
  return v_invite.org_id;
end $$;
revoke execute on function public.accept_invite(text) from anon, public;
grant execute on function public.accept_invite(text) to authenticated;
