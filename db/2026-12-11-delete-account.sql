-- Delete my account (called from Settings with db.rpc('delete_my_account')).
-- Owner's choice (2026-12-11): remove only the login. Profile and workout data stay in the DB,
-- still under the old user_id, but nobody can sign in to them any more.
--   neon_auth.user -> deleted (its sessions and Google link cascade)
--   avatars (profile photo) -> deleted
--   profiles, routines, sessions, set_logs -> kept as they are
-- If the same Google account signs up again it gets a NEW user id, so the old data is not shown again.
-- Note: India DPDP Act 2023 s.8(7) / GDPR Art. 17 expect erasure on request; email requests are
-- still handled by hand within 30 days (see public/privacy.html section 6).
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
  delete from public.avatars where user_id = uid; -- the profile photo goes too (as in the live database)
  delete from neon_auth."user" where id::text = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
