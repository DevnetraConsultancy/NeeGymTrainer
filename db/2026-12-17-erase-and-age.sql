-- 2026-12-17 audit C4 + C5. NOT APPLIED YET: run only after the owner's OK (Neon SQL editor or MCP run_sql).
--
-- C4: "Delete account" now erases the person's data too, not only the login.
-- India DPDP Act 2023 s.12 (right to erasure) and Google's user-data policy: data goes when the user asks.
-- Order: set_logs before sessions; then routines, avatars, profiles; the login last (its sessions and
-- Google link cascade). Everything runs in one transaction, so a failure leaves nothing half-deleted.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid text := auth.user_id();
begin
  if uid is null or uid = '' then
    raise exception 'not signed in';
  end if;
  delete from public.set_logs where user_id = uid;
  delete from public.sessions where user_id = uid;
  delete from public.routines where user_id = uid;
  delete from public.avatars where user_id = uid;
  delete from public.profiles where user_id = uid;
  delete from neon_auth."user" where id::text = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- C5: NeeAtGym is for adults (18+). Owner's choice 2026-12-17. No profile under 18 exists (checked 2026-12-17).
alter table profiles drop constraint if exists profiles_age_chk;
alter table profiles add constraint profiles_age_chk check (age between 18 and 100);

-- Undo C5: alter table profiles drop constraint profiles_age_chk;
--          alter table profiles add constraint profiles_age_chk check (age between 10 and 100);
-- Undo C4: run db/2026-12-11-delete-account.sql again (login-only delete).
