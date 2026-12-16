-- 2026-12-16: more weekly sets for muscles that got too few (ACSM 2026: ~10 sets per muscle per week).
-- Upper body: + pec fly and rear-delt fly (intermediate 4 days: chest 6 -> 12, rear delts 0 -> 6).
-- Legs (PPL) and Lower body: + leg curl (back thigh: advanced 6 days 7 -> 10, intermediate 4 days 6 -> 12).
-- Same lists as src/catalog.js. Safe to run again.
update plans set data = jsonb_set(data, '{items}', '["bike","db_bench_press","lat_pulldown","shoulder_press","low_row","pec_fly","rear_delt_fly","cable_curl","rope_pushdown"]'::jsonb) where id = 'UP';
update plans set data = jsonb_set(data, '{items}', '["treadmill_walk","leg_press","hip_thrust","db_rdl","leg_extension","leg_curl","calf_raise","plank"]'::jsonb) where id = 'LG';
update plans set data = jsonb_set(data, '{items}', '["treadmill_walk","hack_squat","db_rdl","leg_extension","leg_curl","hip_adduction","calf_raise","back_extension"]'::jsonb) where id = 'LO';
