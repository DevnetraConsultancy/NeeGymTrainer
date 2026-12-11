-- How a set felt (post-set check in the workout): easy | ok | hard | pain. Feeds progression (pain -> lighter + swap).
-- Applied to Neon on 2026-12-11; Data API schema cache refreshed after.
alter table set_logs add column if not exists feel text check (feel in ('easy','ok','hard','pain'));
