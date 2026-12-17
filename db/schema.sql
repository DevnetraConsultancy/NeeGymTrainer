-- NeeAtGym database schema (Neon project gymguide, db neondb), written down from the live DB on 2026-12-17 (audit H8)
-- so the database can be rebuilt from this repo. Dated files in db/ are the changes made since; this file already
-- includes them up to 2026-12-17 (tracking, 18+ age check). Needs Neon Auth (schema neon_auth, function auth.user_id()).
-- Catalog rows (machines, exercises, plans) come from db/<date>-catalog-sync.sql (scripts/catalog-sql.mjs).

create table public.profiles (
  user_id text primary key default auth.user_id(),
  name text, sex text, age integer, height_cm numeric, weight_kg numeric, goal text,
  rest_sec integer not null default 90,
  lang text default 'bn', theme text default 'dark', next_plan text default 'A',
  created_at timestamptz default now(), updated_at timestamptz default now(),
  prefs jsonb not null default '{}'::jsonb,
  days_per_week integer, plan_start date,
  constraint profiles_days_per_week_chk check (days_per_week between 2 and 6),
  constraint profiles_goal_chk check (goal in ('fat', 'muscle', 'fit')),
  constraint profiles_sex_chk check (sex in ('male', 'female')),
  constraint profiles_age_chk check (age between 18 and 100),
  constraint profiles_height_chk check (height_cm between 100 and 250),
  constraint profiles_weight_chk check (weight_kg between 25 and 300),
  constraint profiles_rest_chk check (rest_sec between 15 and 600),
  constraint profiles_lang_chk check (lang in ('en', 'bn')),
  constraint profiles_theme_chk check (theme in ('dark', 'light'))
);

create table public.routines (
  user_id text not null default auth.user_id(),
  plan_key text not null,
  exercise_order jsonb not null,
  updated_at timestamptz default now(),
  primary key (user_id, plan_key)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default auth.user_id(),
  plan_key text not null,
  started_at timestamptz default now(),
  finished_at timestamptz,
  status text check (status in ('active', 'done', 'partial')),
  active_sec integer check (active_sec >= 0),
  skipped jsonb not null default '[]'::jsonb,
  state jsonb
);
create index sessions_user_id_started_at_idx on public.sessions (user_id, started_at desc);

create table public.set_logs (
  id bigint generated always as identity primary key,
  user_id text not null default auth.user_id(),
  session_id uuid references public.sessions(id) on delete cascade,
  exercise_id text not null,
  set_no integer not null check (set_no >= 1),
  weight_kg numeric not null default 0 check (weight_kg between 0 and 1000),
  reps integer not null check (reps >= 0),
  target_reps integer,
  created_at timestamptz default now(),
  feel text check (feel in ('easy', 'ok', 'hard', 'pain')),
  sec integer check (sec between 0 and 86400)
  -- client_id uuid unique: db/2026-12-17-set-client-id.sql
);
create index set_logs_user_id_exercise_id_created_at_idx on public.set_logs (user_id, exercise_id, created_at desc);

create table public.avatars (
  user_id text primary key default auth.user_id(),
  img text not null check (img ~ '^data:image/(webp|jpeg|png);base64,' and length(img) <= 120000),
  updated_at timestamptz not null default now()
);

-- Catalog: read-only for users
create table public.machines (id text primary key, data jsonb not null, sort integer default 0, active boolean default true, updated_at timestamptz default now());
create table public.exercises (id text primary key, machine_id text references public.machines(id), data jsonb not null, sort integer default 0, active boolean default true, updated_at timestamptz default now());
create table public.plans (id text primary key, kind text not null default 'full', data jsonb not null, sort integer default 0, active boolean default true, updated_at timestamptz default now());

-- Row level security: every user sees and changes only their own rows; the catalog is read-only
alter table public.profiles enable row level security;
alter table public.routines enable row level security;
alter table public.sessions enable row level security;
alter table public.set_logs enable row level security;
alter table public.avatars enable row level security;
alter table public.machines enable row level security;
alter table public.exercises enable row level security;
alter table public.plans enable row level security;
create policy own on public.profiles for all to authenticated using (auth.user_id() = user_id) with check (auth.user_id() = user_id);
create policy own on public.routines for all to authenticated using (auth.user_id() = user_id) with check (auth.user_id() = user_id);
create policy own on public.sessions for all to authenticated using (auth.user_id() = user_id) with check (auth.user_id() = user_id);
create policy own on public.set_logs for all to authenticated using (auth.user_id() = user_id) with check (auth.user_id() = user_id);
create policy avatars_own_select on public.avatars for select to authenticated using (user_id = auth.user_id());
create policy avatars_own_insert on public.avatars for insert to authenticated with check (user_id = auth.user_id());
create policy avatars_own_update on public.avatars for update to authenticated using (user_id = auth.user_id()) with check (user_id = auth.user_id());
create policy avatars_own_delete on public.avatars for delete to authenticated using (user_id = auth.user_id());
create policy read_all on public.machines for select to authenticated using (true);
create policy read_all on public.exercises for select to authenticated using (true);
create policy read_all on public.plans for select to authenticated using (true);
grant select, insert, update, delete on public.profiles, public.routines, public.sessions, public.set_logs, public.avatars to authenticated;
grant select on public.machines, public.exercises, public.plans to authenticated;

-- delete_my_account(): db/2026-12-17-erase-and-age.sql
