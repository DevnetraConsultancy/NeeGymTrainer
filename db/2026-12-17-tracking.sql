-- Workout tracking and resume (2026-12-17)
-- set_logs.sec      = seconds the set timer really ran (time per exercise, real cardio minutes)
-- sessions.status   = 'active' (running / left midway) | 'done' (every exercise done or skipped) | 'partial' (ended early)
-- sessions.active_sec = seconds spent on the workout screen (time away from the app not counted)
-- sessions.skipped  = exercise ids skipped in this workout
-- sessions.state    = where the workout is (list, current exercise, set), so it can be continued on any phone
alter table set_logs add column if not exists sec integer check (sec >= 0 and sec <= 86400);
alter table sessions add column if not exists status text check (status in ('active', 'done', 'partial'));
alter table sessions add column if not exists active_sec integer check (active_sec >= 0);
alter table sessions add column if not exists skipped jsonb not null default '[]'::jsonb;
alter table sessions add column if not exists state jsonb;
-- After this: refresh the Data API schema cache.
