-- Profile photo (2026-12-11).
-- The photo is cropped to a circle and shrunk on the phone to 256x256 WebP/JPEG (about 10-30 KB),
-- then saved here as a data URL. Same RLS as the other user tables: each user can only read and
-- change their own row. No storage keys or secrets in the app.
create table if not exists public.avatars (
  user_id    text primary key default auth.user_id(),
  img        text not null check (img ~ '^data:image/(webp|jpeg|png);base64,' and length(img) <= 120000),
  updated_at timestamptz not null default now()
);
alter table public.avatars enable row level security;

drop policy if exists avatars_own_select on public.avatars;
drop policy if exists avatars_own_insert on public.avatars;
drop policy if exists avatars_own_update on public.avatars;
drop policy if exists avatars_own_delete on public.avatars;
create policy avatars_own_select on public.avatars for select to authenticated using (user_id = auth.user_id());
create policy avatars_own_insert on public.avatars for insert to authenticated with check (user_id = auth.user_id());
create policy avatars_own_update on public.avatars for update to authenticated using (user_id = auth.user_id()) with check (user_id = auth.user_id());
create policy avatars_own_delete on public.avatars for delete to authenticated using (user_id = auth.user_id());
grant select, insert, update, delete on public.avatars to authenticated;

-- Delete account: the login goes (as before) and the photo goes too.
-- Workout data still stays (owner's choice), but a face photo is personal and nobody can see it
-- after the login is gone, so there is no reason to keep it.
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
  delete from public.avatars where user_id = uid;
  delete from neon_auth."user" where id::text = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
