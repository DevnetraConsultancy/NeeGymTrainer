-- Full body plans A and C: research-based order (ACSM 2009/2026, NSCA, Nunes 2021 meta-analysis).
-- A: shoulder press (big lift) now comes before pec deck fly (small lift that tires the front shoulder).
-- C: adds a chest press and a hip hinge so every plan trains legs (front + back), push, pull and core.
-- Same data as src/catalog.js. Safe to re-run. Run only after the owner approves (it changes the live database).
update plans set data = jsonb_set(data, '{items}', '["treadmill_walk","leg_press","lat_pulldown","shoulder_press","pec_fly","leg_extension","rope_pushdown","plank"]'::jsonb) where id = 'A';
update plans set data = jsonb_set(data, '{items}', '["treadmill_walk","leg_press","db_rdl","assisted_pullup","db_bench_press","db_row","rear_delt_fly","plank"]'::jsonb) where id = 'C';
