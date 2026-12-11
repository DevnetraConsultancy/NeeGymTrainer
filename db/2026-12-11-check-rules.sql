-- Safety rules so bad values can't be saved. NULL is still allowed where the column allows it.
-- Applied to Neon project gymguide (main branch) on 2026-12-11.
alter table profiles
  add constraint profiles_days_per_week_chk check (days_per_week between 2 and 6),
  add constraint profiles_goal_chk check (goal in ('fat', 'muscle', 'fit')),
  add constraint profiles_sex_chk check (sex in ('male', 'female')),
  add constraint profiles_age_chk check (age between 10 and 100),
  add constraint profiles_height_chk check (height_cm between 100 and 250),
  add constraint profiles_weight_chk check (weight_kg between 25 and 300),
  add constraint profiles_rest_chk check (rest_sec between 15 and 600),
  add constraint profiles_lang_chk check (lang in ('en', 'bn')),
  add constraint profiles_theme_chk check (theme in ('dark', 'light'));
alter table set_logs
  add constraint set_logs_set_no_chk check (set_no >= 1),
  add constraint set_logs_reps_chk check (reps >= 0),
  add constraint set_logs_weight_chk check (weight_kg >= 0 and weight_kg <= 1000);
-- Undo: alter table profiles drop constraint <name>; (same for set_logs)
