# NeeGym — project guide for Claude Code

Mobile-first gym trainer web app **NeeAtGym**. Live at **https://neegym.vercel.app**. Owner: Devnetra Consultancy.

## Working with the owner
- Talk in **simple Bangla** (the owner may write Bangla or English). Give **one example**, no sugar coating.
- **Ask for approval before doing anything** that changes files, the database, deployments or accounts.
- After doing something, report in a **table** (what changed, where, file/path).
- Before giving any health or exercise information, **check research** (ACSM position stands, PubMed meta-analyses) and say where it comes from.
- The owner plans to do **realistic 3D / GPU work locally** (Blender + their GPU) in this repo.

## Stack
| Part | What | Notes |
|---|---|---|
| Frontend | React 18 + Vite, plain CSS (`src/styles.css`), fonts Geologica + Anek Bangla | Single page, hash routes (`#/home`, `#/plan`, `#/library`, `#/ex/<id>`, `#/workout/<planId>`, `#/logs`, `#/settings`, `#/profile`, `#/custom`). Top bar + ☰ side menu (`TopBar` in `src/ui.jsx`, 6 items), no bottom tab bar; also `#/week`, `#/logday/<date>` |
| 3D | three.js mannequin (`src/three/`) | `mannequin.js` body, `anims.js` per-exercise poses + flat vector machines, `viewer.js` scene/camera/loop |
| Auth + DB | Neon (`@neon/neon-js`) — Managed Better Auth + Data API (PostgREST) with RLS | Client in `src/neon.js` |
| Hosting | Vercel project **neegym** (team `devnetra-products`), auto-deploys `main` from GitHub `DevnetraConsultancy/NeeGymTrainer` | `vercel.json` has SPA rewrite |

## Neon
- Project **gymguide** `orange-tree-78198206`, branch `main` `br-twilight-base-bih5xzzz`, region aws-ap-southeast-1, db `neondb`.
- Auth: **Google only** (owner's own Google OAuth client; email/password disabled). Trusted domain: `https://neegym.vercel.app`.
  Google redirect URI: `https://ep-aged-forest-bilniuna.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/callback/google`.
  Secrets are NOT in this repo. Never commit them.
- Tables (all RLS on):
  - `profiles` (user_id = auth.user_id(), name, sex, age, height_cm, weight_kg, goal fat|muscle|fit, rest_sec, days_per_week 2–6, plan_start date (Monday), next_plan, lang, theme, prefs jsonb)
  - `routines` (user_id, plan_key, exercise_order jsonb) — the user's own drag-drop order
  - `sessions` (id, user_id, plan_key, started_at, finished_at)
  - `set_logs` (user_id, session_id, exercise_id, set_no, weight_kg, reps, target_reps)
  - Catalog, read-only for users: `machines(id, data)`, `exercises(id, machine_id, data)`, `plans(id, kind 'full'|'focus', data)`.
    The app reads the catalog from the DB and falls back to `src/catalog.js`.
- **Adding a machine/exercise later:** insert rows into `machines` / `exercises` (data = same JSON shape as `src/catalog.js`), add a matching drawing in `src/machines.jsx` (`ART[machineId]`) and an animation in `src/three/anims.js` (`ANIMS[animId]`; `PATTERN_FALLBACK` covers missing ones). Keep `src/catalog.js` in sync.
- On Focus plans (`kind: 'single'` in data, `'focus'` in the `plans.kind` column): one area per session, picked from Home, not in the calendar. `db/on_focus.sql` adds them and the 9 new exercises (not run yet). The store merges built-in exercises and plans the DB lacks.
- Focus plans: 8 split plans (`PU` Push, `PL` Pull, `LG` Legs, `UP` Upper, `LO` Lower, `PU2`/`PL2`/`LG2` B days) live in `src/catalog.js` with `kind: 'focus'` and a `short` calendar label. Which days get which plan is `FOCUS_WEEK` in `src/schedule.js`. **The split follows days/week automatically** (`styleFor`): 2–3 days = Full body A/B/C (never on two days in a row; a custom pick with adjacent days is refused), 4 = Upper/Lower, 5–6 = Push/Pull/Legs (Settings warns that 5–6 is for people who already train). `prefs.planStyle` is no longer used. The app merges built-in plans the DB lacks, so they work before the DB insert; `db/focus_plans.sql` copies them into `plans` when the owner approves.
- **Jerai Fitness machines**: the owner's gym uses Jerai (older white-frame versions). The source of truth is the owner's **24 sticker photos** in `/mnt/project-files/jerai/stickers/` (start/finish pictures + instructions on each machine; the QR codes only link to Jerai's catalogue page). Every 3D animation and 2D drawing must match its sticker's Start and Finish. Machines in the gym (2026-12-13): Prone Leg Curl (lying, not seated), Leg Extension, 45° Leg Press (sled on a 45° rail), Hack Squat (lying-back sled), Standing Calf, Isolateral Shoulder Press, Incline Chest (plate, seated), Olympic Flat Bench, Dual Axis Decline Bench, Pec Fly/Rear Delt, Lat Pulldown with Row, Low Row (plate), Incline T-Bar, Assisted Dip/Chin, 45° Back Extension, Bicep Curl machine (`preacher` id), Abdominal machine, Hip Thrust, Belt Squat, Smith, Half Rack, Functional Trainer (24-move chart; inner/outer thigh are cable moves there), dumbbell rack, barbell/EZ rack. **No pendulum squat and no inner/outer thigh machine** (`pendulum_squat` retired; `hip_adduction`/`hip_abduction` are cable moves on `cable_station`). `MACHINES[].jerai` model codes are kept only where matched to a photo; guessed codes were removed. Full catalog sync SQL: `db/2026-12-13-stickers.sql` (applied). New exercises: `smith_squat`, `bb_back_squat` (level 2), `belt_squat`, `hip_thrust`, `bb_bench_press` (level 2), `decline_press`, `low_row`, `ab_crunch`. Joint cues (`El`, `Knee`, `Hip`, `Sh`, `Gap` = angle between the two thighs) draw dotted guide lines along both bones plus an arc (`overlay.js`, Line2 dashed, app accent color).
- **More moves per machine (2026-12-13)**: Functional Trainer 17 more (`ft_*`: kneeling pulldown, crossovers high/low, chest press, rear-delt fly, shoulder press, lateral raise, upright row, shrug, kickback, bent row, wood chop / reverse chop, torso rotation, calf raise, squat, glute kick), Smith (`smith_bench/row/split_squat/rdl/ohp`), half rack `bb_ohp`, new machine `barbell` (Barbell and EZ bar: `bb_row`, `bb_rdl`, `bb_deadlift`, `ez_curl`, `ez_skull`), dumbbells (`db_curl`, `db_split_squat`, `db_bulgarian`, `db_fly`, `db_front_raise`, `db_rear_fly`, `db_shrug`, `db_overhead_ext`, `db_kickback`). Standard A/B/C and On Focus plans were NOT changed (they already hit weekly set targets); the new moves are for Library, My Own lists and the workout "Machine busy" sheet, which now also offers "same muscles, another machine" (`altsFor` in `src/order.js`, beginners/youth get level 1 only). Level-2 ones have `EASY_SWAP` / `YOUTH_SWAP` entries. FT scene helpers: `ftPair`/`ftRig` in `anims.js`.
- **Every new animation must match standard technique** (ACE exercise library / NSCA / ACSM): check the key joint angles at start and end (e.g. bench elbows ~45° from body, leg press knees ~90° at the bottom, bike knee 25–35° bent at the bottom of the stroke, knees/elbows soft not locked), make sure no hand/foot goes through the floor or a machine, and add `cues` (joints that show a live angle label). The glowing pressure points come from the exercise's `primary`/`secondary` muscles automatically.

## Redesign 2026-12-18 (owner approved; plan doc + `flow/v3/redesign-flow.mmd` in project files)
| Change | Where |
|---|---|
| Add a past workout: My plan calendar > a day > "Add what I did" > Library tick list or Whole plan > sets/weight/reps > Save (30 days back, 0 kg machine lifts refused). Saved with that day's time; `sessions.state.logged` = true, `plan_key` 'LOG' for a picked list | `src/pages/LogDay.jsx`, `logPast` in store, `DayHistory.jsx` |
| Split plans rebuilt: bike first every day, ab machine on PU / LG / PL2 (48 h apart), easy core on the others, 10 dumbbell moves; Full body C: RDL before hip thrust + leg extension; Upper/Lower got plank / side plank | `PLANS` in `src/catalog.js` (run `node scripts/catalog-sql.mjs <date>` and apply, or DB plans win) |
| BMI box shows the formula with the person's numbers | `BmiGauge` in `Auth.jsx` |
| Workout screen: no Auto/Manual and no set-time setting. Lifts: Start → 3-2-1 → clock counts up → Done (big, middle; Previous/Next dimmed while it runs). Holds/cardio: count down and save themselves at 0 (left = Pause). Rest never starts the next set by itself. After Done: no reps/feel questions; "Saved · Undo" for 5 s (`delSet` in store) and a small "Pain? Stop" link. Reps/weight are changed on the set line before Done. This replaces the older Set flow / repsBox rows below | `Workout.jsx`, Settings in `Logs.jsx`, `Guide.jsx` |
| Easy spin bike at the end of every lifting day (15 min, 25 for fat loss / BMI 25+; finisher item `{id:'bike', finisher, min}`); arm warm-up only if `prefs.armWarm` | `workoutItems` in store |
| Day list: warm-up moves (cardio + free-hand) and cool-down (finisher bike + stretches) each fold into one row (`Group` in `Plan.jsx`); only lifts are dragged. `PlanDay` has a sticky "Start now" button | `PlanList` in `src/pages/Plan.jsx` |
| Home: no quote; Today card has a 1-tap Start (`canStart`) next to "See list"; week card under it (strip with day names `dayLabel`, cardio bar); On Focus = one swipe row of round pictures (`.fcirc`). New page My week `#/week` (`Week` in `Plan.jsx`): 7 day cards, tap = exercises with sets × reps, Open list (today) / Add what I did (past, 30 days) | `src/pages/Home.jsx`, `src/pages/Plan.jsx` |
| Menu 6 items: Home, My week, Library (Body map entry on top), Progress, Profile, Settings. Settings in 3 groups: Training / App / Account and help (reminders, Health check, How the app works, Privacy, delete); long help behind (i) (`Help` in `Logs.jsx`) | `Drawer` in `src/ui.jsx`, `Settings` in `Logs.jsx`, `Library` in `Exercises.jsx` |

## Training standards (ACSM 2009/2026, NSCA, WHO 2020) — keep these when changing plans
| Rule | Where |
|---|---|
| 48 h rest per muscle: a plan whose main muscles (lifts, not core/cardio) were trained today or yesterday can't start; the list shows which muscles and the free date; Home tiles get the amber dot | `planBlock` in `src/store.jsx`, `PlanList` |
| Weight up only after 2 sessions in a row with all sets at the top reps at the same weight, at most ~10% (2.5 kg if the machine step is too big, else +2 reps first) | `recommend` in `src/progress.js` |
| Set flow: Start → 3-2-1 countdown → set timer (`setSec` for lifts, target for holds/cardio) with beeps in the last 3 s → stops and shows "Done". **A set is saved only when the user taps Done** (timer end, Skip, Previous or a list tap save nothing). Auto (`workModeOf` = auto, default): rest end auto-starts the next set; Manual: rest end waits for Start. Rest screen edits the pending set (reps, weight + feel); it is saved when the rest ends. The day's full list (`.wk-list`) is always under the controls and on the rest page; tap a row to open that exercise; Skip marks it skipped and goes to the next open one | `src/pages/Workout.jsx`, `workModeOf` in `src/progress.js` |
| Own rest never under 60 s (90 s for compound lifts) | `restOf` in `src/progress.js` |
| At most 6 training days in any 7: after 6 days in a row with a lifting workout (F_CA cardio days don't count), today is a full rest day on Home (also Flex); On Focus / My Own lists show an amber "6 days in a row" warning (not blocked). ACSM 2009 (advanced 4–6 d/wk), Meeusen 2013 | `sixInRow` / `guide.rest7` in `src/store.jsx`, Home, `PlanList` |
| Same-day extra work (On Focus / My Own after another workout today): muscles trained **today** don't block; each main muscle gets at most `DAY_CAP` = 10 hard sets a day, counted from today's `set_logs` (main muscles 1 per set, helper/secondary muscles ½ per set = Pelland 2024 fractional counting; deleted workouts gone, finisher sets and the plan's own open session not counted); earlier lifts in the list get sets first, a lift with 0 left is greyed ("today's limit reached") and left out of the workout, and so is a free-hand warm-up whose muscles no remaining lift trains (`dayLeft().off`); the list locks only when no lift has a set left. Muscles trained **yesterday** still block (48 h). Home tiles show "today 3/10", list page shows per-muscle chips. Full body plans and the Today's plan rotation keep the plain 48 h rule (`planBlock48`). Calendar days other than today show the plan as written (`plain`). Remmert/Pelland 2025 meta-regression (~11 sets/muscle/session plateau), ACSM 2009. Demo: `?demo&today=A` / `&today=legs` | `setsToday`, `dayLeft`, `planBlock` in `src/store.jsx`, `TodayDone` in `Plan.jsx`, Home |
| Weekly sets per muscle ~10 (ACSM 2026): Upper day has `pec_fly` + `rear_delt_fly`, Legs and Lower days have `leg_curl` (`db/2026-12-16-weekly-sets.sql`) | `PLANS` in `src/catalog.js` |
| Weekly cardio meter, goal 150 min (WHO) | Home, `cardioWeek` in store |
| Weekly sets (3-day full body, weeks 3–4): ~6–12 per muscle; back thigh via `leg_curl` (A) + `db_rdl` (C), calves B + C | `PLANS` in `src/catalog.js` |
| "Stop with 2 good reps left" (RIR 2) on lists and every set; 1 light warm-up set before the first big lift | `PlanList`, Workout |
| Weeks 1–2 of the first cycle: level-2 moves swapped for easier ones (`EASY_SWAP`), saved orders keep the real ids | `src/store.jsx` |
| On Focus session capped at 10 hard sets for its area; Custom warns if legs/push/pull is missing | store `setsOf(ex, pid)`, `Balance` in Plan.jsx |
| One order rule for every list (Standard, On Focus, My Own): cardio first, then free-hand warm-up moves (`bw_squat` before leg compounds, `glute_bridge` before hip lifts, `reverse_lunge` before single-leg lifts, `push_up` before chest/shoulder presses, `prone_ytw` before back compounds, `bw_calf_raise` before calf work; `body: true`, group `warmup`, rank 2, easy, +1 rep progression; at most 3 added, for the earliest lifts), then machines. Missing ones are added automatically (`warmFirst`); a free-hand move after a machine is red (`c_free`). NSCA warm-up; Calatayud 2015 (push-up ≈ bench press) | `warmFirst` in `src/order.js`, `planOrder` in store |
| Cool-down stretches (group `cooldown`, `type: 'time'`, 30 s holds, 2 sets = left/right for one-sided ones, 5 s rest, no progression `r_stretch`): `workoutItems` appends up to 4 for the day's trained muscles (greedy cover, `COOL` / `COOL_FOR` in store), standing → kneeling → seated. Not counted for 48 h, sets or On Focus cap; not offered in My Own. `prefs.cooldown` (Settings) turns it off. ACSM Garber 2011: 10–30 s, mild tightness, 2–3 d/wk. SQL `db/2026-12-16-freehand-stretch.sql` | `src/store.jsx`, `src/catalog.js`, `anims.js` |
| Health check before training (PAR-Q+ 2023 general questions + pregnancy for women; ACSM 2015 Riebe screening; ACOG 2020): setup step 3, Home card until answered, re-asked after 12 months, `#/health` + Settings. Any "yes" = `ctx.caution` (plan as a beginner: full body, 2 sets, easy swaps) and a doctor banner on Home until "My doctor said OK"; chest pain / fainting / doctor's order = red "see a doctor before you train". Stored in `prefs.health` {at, yes, cleared} | `src/health.jsx`, `healthState` in `src/coach.js` |
| Adults only (18+, owner 2026-12-17; DPDP Act 2023 treats under 18 as a child). Youth rules stay in the code but no new under-18 profile can be made. Delete account erases all the person's rows (`db/2026-12-17-erase-and-age.sql`) | `Auth.jsx`, `store.jsx` `deleteAccount`, `public/privacy.html` |
| Problem areas `prefs.limits` (knee, back, shoulder, wrist; Health check page + setup when the joint question is yes): `LIMIT_SWAP` in `coach.js` swaps the moves that load that joint most in every plan (My Own too; saved lists keep the real ids), a move with no gentler choice left is left out, "Machine busy" never offers them; list tag "Gentler on your joint". Song 2023, Pereira 2022, Bonilla 2022 | `coach.js`, `easyMap`/`planOrder` in `store.jsx`, `LimitsPick` in `health.jsx` |
| "How many reps?" chips (target −3 … +2) on the rest page right after Done; one tap fixes the saved set, so progression uses real reps | `repsBox` in `Workout.jsx` |

## Adaptive Today's plan (`src/coach.js`) — only the Home "Today's plan" is history-based; On Focus / Custom stay user-picked
| Input | Effect |
|---|---|
| Level `prefs.level` beg/int/adv, asked as "How long have you trained regularly?" (under 6 months / 6–24 months / 2+ years, ACSM 2009 definitions; setup step 3 + Settings, skip = beg) | split `splitFor`: beg/youth = full body always (4–6 days: the calendar puts an active day `F_CA` after each full body day, `buildMonth`); int and adv: 2–3 = full body, 4 = UL, 5 = PU PL LG UP LO, 6 = PU PL LG PU2 PL2 LG2 (redesign 2026-12-18). The calendar uses the same `rotationFor` as Today's plan (`opts.rotation` in `buildMonth`). `adjustEx`: beg compounds ≥10 reps and 2 sets in cycle 1; adv compounds +1 set (max 4), 6–12 reps, 120 s |
| Age < 18 | full body, ≥10 reps, ≤2–3 sets, machines (`YOUTH_SWAP`), supervision note (AAP 2020, NSCA 2009) |
| BMI ≥ 30 | easy swaps whole first cycle, cardio goal 250 min (ACSM 2009 obesity) |
| Gaps (`comebackOf`, `recommend`) | <8 days nothing; 8–20 days −10%; 21+ days ~55% and −1 set for the return week; ramp back +15%/session to the old weight (Bosquet 2013) |
| Feel per set (`set_logs.feel`, `db/2026-12-11-feel.sql`, applied) | pain → stop + swap/skip, next time −20%; hard → no increase; easy at top → increase now |
| Level-up | beginner with 24+ workouts in 12 weeks gets a "Move up" card |
Demo knobs: `?demo&age=15&w=110&level=adv&gap=30&days=5` (`&streak=6` = a workout on each of the last 6 days, `&flex` = Flex days). Unit tests: every level × age × BMI × days × gap (see PR).

## Design rules (keep the whole app uniform)
The owner checks on **mobile only** (360–430px). Every page must follow the same system:
| Thing | Rule |
|---|---|
| Type scale | page title 24 (`h1`) > section heading 16 bold (`h3`, `--fs-h`) > option title 15 (`--fs-opt`) > body 14 > sub-label 12.5 muted (`--fs-sub`). Same level = same size everywhere |
| Spacing | 12px under a section heading (`--gap-h`), 24px between sections (`--gap-sec`), page side padding 14px (12px under 370px) |
| Home sections | 3 accent-gradient sections with the same heading `.home-h` (20px/800, the biggest text in each): "As per Standard" (`.hero-tile`, Today's plan), "On Focus", "My Own" (`.own-sec`, Custom). Inner tiles are dark glass with white text |
| On Focus pictures | Colored 3D body-part pictures in `public/icons/body/*.webp` (~300–360px, cut from the owner's Gemini sheets) fill the whole tile (`.fphoto`, object-fit cover) with a bottom dark fade under the label. Map is `PHOTO` in `src/pages/Home.jsx`. All 9 tiles have a picture (cardio/upper/lower from a second sheet); a missing one falls back to the drawn icon. New pictures: same style, 300px+ WebP |
| Icons | **No emoji anywhere** (also no ✓ ★ text symbols). Line icons only: `Icon` in `src/ui.jsx` (1.6–2px round stroke) and body-part icons in `src/bodyIcons.jsx` (outline + gradient-shaded area). New icons follow the same style |
| Buttons | Primary = `--grad` fill, ghost = `--card2`; touch targets at least 40px tall (44px for icon buttons) |
| Empty states | `.empty-card`: icon chip, title, one short line, one primary button |
| Colors | Only theme vars (`--accent`, `--grad`, `--card`, `--card2`, `--line`, `--muted`); no hard-coded colors except white/black overlays on accent sections |
| Text | Short. Bangla text has no stray English words; units in Bangla (সেমি, কেজি) |
| Header | ☰ menu left, title/logo center, nothing on the right (profile only from the menu) |
| Free weights | Every dumbbell exercise page shows "Using dumbbells safely" (`FREE_WEIGHT` / `fwSteps` in `catalog.js`, NSCA free-weight technique): pick up/put down, grip, bench get-in/out, seated press kick-up, wrist spot, row floor pick-up |
| Login video | Only the login page ("Train right from Day 1") has a full-page looping gym video (`GymWall.jsx`, files `public/anim/login-{720,1080}.{webm,mp4}` + `login-poster.webp`; Gemini mark removed with ffmpeg delogo). Title on top, Google button + footer on the dark bottom. Reduced motion = poster only |
| Machine pictures | `Thumb` drawings have no frame/box around them |
| 3D poses | New floor/stretch poses are solved numerically so feet, knees and hands rest on the mat and nothing goes under the floor; `anchor: 'lfoot'` keeps one planted foot still (reverse lunge) |
| 3D stage | `.viewer` = deep gradient from `--accent` to near black in both themes; 3D / Machine / Muscles switch sits under the picture; pinch zoom + 2-finger pan, double-tap reset |
| Workout screen | Minimal (like a home-workout timer app): top = close, progress, count, gear (workout settings sheet: sound, voice, Auto/Manual, set time, rest). Big 3D demo, name (tap = exercise page), one pill "Set 1/3 · 20 kg × 12" (tap = weight/reps sheet with the reason line), one tip line, a huge timer, then only 3 buttons: Previous, Start/Pause, Next ("Skip" before the set). "Machine busy?" is a small link under them before set 1. Rest = full-screen `--grad` page: big countdown, +20 s, Skip, next exercise card, the last set (tap to edit reps/weight) and feel chips. Day page (`PlanList`) starts with minutes + exercise count + one big Start |
| Reorder | Always the ⋮ handle (`grip` icon) with the `order.js` check; no up/down arrows |
Check every change at 360 and 430px, dark and white theme, before merging.

## Key logic
| File | What |
|---|---|
| `src/pages/Home.jsx` | Greeting + daily quote (`QUOTES` in i18n), week strip, "Today's plan" tile (`guide` in store: continues the split rotation from the last finished workout, skips plans whose muscles worked < 48 h, recovery cardio if all are blocked; shows done/rest states), On Focus grid (`FOCUS`: F_CA, F_CH, F_BK, LG, F_AR, F_SH, F_CO, UP, LO; amber dot = area trained < 48 h, `recentAreas` in store), Custom tile |
| `src/pages/Plan.jsx` | `PlanList` = the one list page pattern for every workout: ⋮ drag (dnd-kit), each move checked by `order.js` (green / red + reason, snaps back), sets × reps · rest under each exercise, existing bad orders shown red with Start disabled, Start at the bottom. Used by the Plan page and `PlanDay` (route `#/list/<planId>`, opened from Recommended, On Focus and Custom tiles). Full body plans are titled "Full body" without the A/B/C letter (`planTitle`) |
| `src/pages/DayHistory.jsx` | Plan calendar: tap a past day or today → workouts saved that day (grouped per session, tag As per standard / On focus / My own, unfinished ones with sets too), delete a whole workout or one exercise (confirm sheet). `deleteSession` / `deleteExercise` in store remove the rows locally and in the DB (queued `del` ops, after any queued insert); every stat (calendar ticks, Today's plan rotation, 48 h block, cardio week, next weights, chart, `next_plan`) is derived from `sessions` + `logs`, so all update at once. Deleting the last exercise deletes the session. Demo: `?demo&hist` |
| `src/pages/Custom.jsx` | My Own list editor: `#/custom` = new list, `#/custom/<id>` = edit (name + add/remove + ⋮ drag order on one screen, Save). New exercises go to their standard place (`insertStd` in `order.js`). Lists: `prefs.customLists` [{id,name}] + routine rows with the same id (`CUSTOM` = old first list, new ones `CU_xxxxxxxx`); `isCustom(pid)` in store. Home "My Own" shows each list with pen (edit); the red "Delete workout" button (one confirm) is at the bottom of the Edit screen. "Standard order" button (My Own list page + editor, On Focus list page) = `stdOrder` (cardio, warm-up, big lifts legs>back>chest>shoulders, small lifts, core last; NSCA/ACSM) |
| `src/pages/Guide.jsx` | ☰ "How the app works": daily steps, Full body A/B/C (exercise names read from the catalog), 4-week sets, order rules, progression, Manual/Timed mode, On Focus/Custom, glossary of gym words (Rep, Set, RIR, 1RM, PPL…). Keep it in sync when rules change |
| `src/pages/Anatomy.jsx` | ☰ "Body map" (`#/anatomy`): realistic 3D muscles + skeleton from **BodyParts3D 4.0** (© DBCLS, CC BY 4.0, credit line on the page). Turn / pinch-zoom, Muscles / Skeleton switch, Front / Back / Names buttons, a dot (pin) on each gym muscle and main bone; tap = highlight + name card in both languages, (i) = sheet: what it does, how to grow it, the app's exercises for it (`app` key → `exercise.primary`, `best` first), food (protein, vit D, calcium, iron, B12, magnesium, potassium, zinc, creatine) and PubMed sources. Data + sources: `src/anatomy/data.js`; viewer: `src/anatomy/viewer.js`; model `public/anatomy/body.glb` (~1 MB, meshopt) built by `scripts/anatomy-build.mjs` from the npm package `@dagno/anatomy-model` (same BodyParts3D data). BodyParts3D has no latissimus dorsi or rectus abdominis mesh: those pins sit at `at` with a note. Every claim in data.js needs a source in `REFS` |
| `src/theme.js` | App color presets (4 solid + 4 gradient, no custom picker) → CSS vars `--accent`, `--accent2`, `--grad`. Themes: AMOLED black (`dark`) and White (`light`) |
| Prefs (profiles.prefs) | `accent`, `workMode` auto/manual (+ `modeV2`; older values start on Auto), `setSec` 30/45/60/90/120, `restMode`, `warmup` (arm warm-up before A/B/C), `dayMode` rec/n/custom/flex, `customDays` (0 = Mon), `customLists` (My Own lists), `customName` (old single list name) (`planStyle` is old, ignored) |
| `src/schedule.js` | Days/week → weekdays (or `customDays`; `flex` = no fixed days, next workout 48 h after the last full-body one), 4-week calendar from `plan_start`, A→B→C rotation, `setsFor` (weeks 1–2: 2 sets, weeks 3–4: full sets; full body at 4–6 days: sets × 3/days, .5 down, min 1, so weekly sets per muscle stay ~8–12, ACSM 2026) |
| `src/progress.js` | Double progression: all sets at top of rep range → add `rx.inc`; all at minimum → +1 rep; failed twice → −10%; assist machines go the other way; plank +5 s; cardio +1 min. BMI + category (WHO; note for South Asians from 23) |
| `src/store.jsx` | Data + offline-safe writes: per-user queue `ng_queue_<userId>` in localStorage, run in order, retried on load and on `online`. Settings (`profiles` upd) and list orders (`ups`/`del` on routines) go through the queue too. Offline open: `public/sw.js` (app shell, assets, fonts) + last user `ng_user` + per-user copy `ng_snap_<id>`; another person on the same phone starts from clean settings (`ng_prefs_uid`). Each set has a phone-made `client_id` (unique in DB, `db/2026-12-17-set-client-id.sql`) so a resend is saved once. Session ids are made on the phone (uuid). Finisher sets use `set_no` ≥ 100 (`FINISHER_SET`) so they don't count as warm-up history. |
| `src/order.js` | Exercise-order safety rules (ACSM: warm-up first; compound before isolation that tires the same muscles; core after heavy compounds). Used by Plan drag-drop (red pulse + vibrate + snap back, or green) and the workout "Machine busy" swap sheet |
| `src/i18n.js` | All UI text in `en` and `bn`; Bangla digits via `num()` |
| `src/machines.jsx` | Uniform flat vector drawings of the 14 machines (theme-aware via CSS vars) |

## Workout tracking and resume (2026-12-17)
| Rule | Where |
|---|---|
| A set is saved the moment Done is tapped (also on the right button after the timer says "Complete"; Skip shows only before a set starts). Rest-screen edits (reps, weight, feel) go as one update (`updSet`, matched by session + exercise + set_no) | `endSet`/`commit` in `Workout.jsx`, `updSet` in store |
| Where the workout is (`items`, `i`, `setNo`, `skipped`, active time) is kept in `ng_live_<user>` and in `sessions.state`; opening the same plan today continues it (`resume` in Workout). Home shows "Unfinished workout" (`ContinueCard`, `openSession`) with Continue / End here; the list page Start says Continue; Day history shows "In progress" + Continue | `Workout.jsx`, `Home.jsx`, `Plan.jsx`, `DayHistory.jsx` |
| Phone Back inside a workout opens the sheet: Keep going / Save and leave / End workout here | `popstate` in `Workout.jsx` |
| Time: `set_logs.sec` = seconds the set timer ran (cardio minutes = real minutes, no more 6 s = 1 min), `sessions.active_sec` = time on the workout screen (hidden app not counted). Cardio week meter uses `sec` | `Workout.jsx`, `cardioWeek` |
| `sessions.status`: active / done (every item done or skipped) / partial (ended early); `sessions.skipped` = item keys (`id` or `id#fin`). Unfinished sessions with sets from an earlier day are closed as partial on load (finished at their last set) | `finishSession`, `loadAll` in store |
| Offline queue: retried every 30 s, waiting writes shown on Home (`queued`) and merged into history on reload; a PGRST204 (new column not in the schema cache) is retried without the new columns so sets never get stuck | store |
| Also from audit PR #51: finisher walk counted per list item (`setsDone`, `keyOf`), Previous / list tap skip finished items, targets from past sessions only, first weight picked by the user (`askW`), unfinished workouts in Logs | `Workout.jsx`, `Logs.jsx` |
SQL `db/2026-12-17-tracking.sql` (applied 2026-12-17, schema cache refreshed). Demo: `?demo&keep` keeps demo workouts after a reload.

## Audit fixes before public release (2026-12-17, PR 60–64)
| Rule | Where |
|---|---|
| Set timer: `prefs.setTime` = 'auto' (reps × 3 s + 3, cardio = minutes, holds = target) or 30–120 s; `estMinutes` in `progress.js` is the one time estimate for Home, list page and Library | `setSecOf`, `estMinutes` in `src/progress.js` |
| One light warm-up set (about 50%, 8 reps, not saved, 60 s rest) before the first compound weight lift | `warmNow` in `Workout.jsx`, `warmWeight` |
| Light week: from cycle 2, week 4 = sets × 0.6 (min 1), Home chip "Light week" (Bell 2023) | `isDeload`/`setsFor` in `src/schedule.js` |
| "End here" keeps the real active time; history loads all rows in pages of 1000 (no 120-workout limit) | `ContinueCard` in Home, `allRows` in store |
| Security headers (CSP: self + `*.neon.tech`, frame deny, HSTS…) | `vercel.json` — add any new outside host to the CSP |
| Fonts are self-hosted (`@fontsource-variable/geologica`, `anek-bangla`), no Google Fonts | `src/main.jsx` |
| Accessibility: no text under 12px, `:focus-visible` ring, `Sheet` = dialog (focus, Escape), reduced motion = CSS motion off and 3D starts paused, translated `aria-label` on icon buttons | `styles.css`, `ui.jsx` |
| Weekly weigh-in card on Home (`prefs.weights` [{d,kg}], also sets `profiles.weight_kg`), weight chart on Profile | `src/extras.jsx` |
| Food card on Profile: protein 1.6 g/kg (1.2 for "fit"; BMI 30+ uses weight at BMI 25), ~0.4 g/kg per meal, energy hint per goal (Morton 2018, ISSN 2017, ACSM 2009, Iraki 2019) | `FoodCard` in `src/extras.jsx` |
| After 12+ weeks off: "Start again as a beginner?" card (`prefs.restartAsked`) | `RestartCard` |
| Reminders: Settings downloads a weekly .ics with a 30-min alarm for the training days (`prefs.remindAt`) | `CalendarCard` |

## Database changes
Full schema: `db/schema.sql` (from the live DB, 2026-12-17). Catalog sync from code: `node scripts/catalog-sql.mjs <date>` → `db/<date>-catalog-sync.sql`. `db/2026-12-17-set-client-id.sql` and `db/2026-12-17-catalog-sync.sql` were applied on 2026-12-17 (schema cache refreshed).
SQL changes live in `db/` (date-named files). `db/2026-12-11-check-rules.sql` was applied to Neon on 2026-12-11.
`db/2026-12-11-avatars.sql` (profile photos, `avatars` table) was applied on 2026-12-11.
`db/2026-12-11-standards.sql` (new `leg_curl` machine + exercise, plans A and C) was applied on 2026-12-11.
**After any new table or column, refresh the Data API schema cache** (Neon Console → Data API → Refresh schema cache, or MCP `update_data_api`). Without it the app gets "table not found" and saves fail.

## Local dev
```bash
npm install
npm run dev            # http://localhost:5173
# Preview without login (fake user, no DB): http://localhost:5173/?demo   (add &new for the onboarding, &days=5 to test days/week)
npm run build
```
Neon Auth allows localhost.

## Done
Google-only login · onboarding (name, sex, age, height cm or ft+in, weight, live BMI, goal, days/week, rest mode) · 4-week calendar plan · Full Body A/B/C · drag-drop with safety check · exercise pages (vector machine, muscle map, 3D animation, setup, steps, where to feel it, breathing, mistakes, safety) · workout mode (weight/reps steppers, rest timer with beeps, voice coach, vibration, wake lock, machine-busy swap, plank/cardio timers) · logs + progress chart · fixed mannequin poses (DB bench press, T-bar row, DB row, pec fly machine arms) · settings (language, theme, days/week, height unit, rest, sound, voice) · Bangla/English · dark/light.

## Realistic human (pilot, 2026-12-16)
Spin bike (`bike` anim, `human: true` in `anims.js`) shows a realistic body: `public/models/human.glb` (~200 KB, meshopt) built by `scripts/build_human.py` from MakeHuman CC0 data (male, 1.74 m, shirt/shorts/shoes/hair painted as material regions, 36 bones). `src/three/human.js` copies the hidden mannequin's pose every frame (rotation retarget + 2-bone IK so hands/feet land on the mannequin's), so poses, angle guides and pressure dots keep working. To roll out to another exercise: add `human: true` to its `ANIMS` entry and check hands/feet against the machine. Mannequin stays as fallback while loading. Pedals now turn forward (clockwise in side view).

## Still to do
- **Realistic 3D humans** (owner will do locally): Blender + rigged human (MakeHuman/Mixamo — check licenses), render short looping webm/mp4 per exercise into `public/anim/<animId>.webm`, then show it in `Viewer3D` (`src/ui.jsx`) with the three.js mannequin as fallback. Keep files small for phones.
- iPhone Safari cannot vibrate; only the red flash shows there.
