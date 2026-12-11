-- Delete my account (called from Settings with db.rpc('delete_my_account')).
-- Erases the login and personal data; keeps workout history only as anonymous rows.
--   profiles  (name, sex, age, height, weight, goal, prefs) -> deleted
--   routines  (own exercise order)                           -> deleted
--   sessions, set_logs                                       -> kept, user_id replaced by a random 'deleted-<uuid>'
--                                                               (no table maps it back to the person)
--   neon_auth.user                                           -> deleted (its sessions and Google link cascade)
-- Why: India DPDP Act 2023 s.8(7) and GDPR Art. 17 require erasing personal data;
-- anonymous data is not personal data (GDPR Recital 26).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid  text := auth.user_id();
  anon text := 'deleted-' || gen_random_uuid()::text;
begin
  if uid is null or uid = '' then
    raise exception 'not signed in';
  end if;
  update set_logs set user_id = anon where user_id = uid;
  update sessions set user_id = anon where user_id = uid;
  delete from routines where user_id = uid;
  delete from profiles where user_id = uid;
  delete from neon_auth."user" where id::text = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
