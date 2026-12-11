-- Focus (split) plans. Same data as src/catalog.js. Safe to re-run.
-- Run only after the owner approves (it changes the live database).
insert into plans (id, kind, data, sort, active) values
  ('PU', 'focus', '{"id":"PU","short":"Pu","kind":"focus","name":{"en":"Push (chest, shoulders, triceps)","bn":"পুশ (বুক, কাঁধ, ট্রাইসেপস)"},"items":["treadmill_walk","db_bench_press","shoulder_press","pec_fly","lateral_raise","rope_pushdown"]}'::jsonb, 10, true),
  ('PL', 'focus', '{"id":"PL","short":"Pl","kind":"focus","name":{"en":"Pull (back, biceps)","bn":"পুল (পিঠ, বাইসেপস)"},"items":["bike","lat_pulldown","seated_row","db_row","rear_delt_fly","cable_curl","plank"]}'::jsonb, 11, true),
  ('LG', 'focus', '{"id":"LG","short":"L","kind":"focus","name":{"en":"Legs","bn":"পা"},"items":["treadmill_walk","leg_press","db_rdl","goblet_squat","leg_extension","calf_raise","plank"]}'::jsonb, 12, true),
  ('UP', 'focus', '{"id":"UP","short":"U","kind":"focus","name":{"en":"Upper body","bn":"শরীরের উপরের অংশ"},"items":["bike","db_bench_press","lat_pulldown","shoulder_press","seated_row","cable_curl","rope_pushdown"]}'::jsonb, 13, true),
  ('LO', 'focus', '{"id":"LO","short":"Lo","kind":"focus","name":{"en":"Lower body","bn":"শরীরের নিচের অংশ"},"items":["treadmill_walk","hack_squat","db_rdl","leg_extension","calf_raise","plank"]}'::jsonb, 14, true),
  ('PU2', 'focus', '{"id":"PU2","short":"Pu²","kind":"focus","name":{"en":"Push B","bn":"পুশ B"},"items":["bike","shoulder_press","db_bench_press","pec_fly","lateral_raise","rope_pushdown","plank"]}'::jsonb, 15, true),
  ('PL2', 'focus', '{"id":"PL2","short":"Pl²","kind":"focus","name":{"en":"Pull B","bn":"পুল B"},"items":["treadmill_walk","assisted_pullup","tbar_row","lat_pulldown","rear_delt_fly","cable_curl"]}'::jsonb, 16, true),
  ('LG2', 'focus', '{"id":"LG2","short":"L²","kind":"focus","name":{"en":"Legs B","bn":"পা B"},"items":["bike","hack_squat","db_rdl","leg_press","leg_extension","calf_raise","plank"]}'::jsonb, 17, true)
on conflict (id) do update set kind = excluded.kind, data = excluded.data, sort = excluded.sort, active = true, updated_at = now();
