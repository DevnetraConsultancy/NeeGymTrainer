// The "trainer" rules: who the user is (level, age, BMI) and how long they were away decide the split,
// sets, reps, rest and starting weights. Pure functions, so every combination can be tested in Node.
//
// Sources: ACSM 2009 position stand "Progression models in resistance training" (novice 2-3 days full body,
// 1-3 sets of 8-12; intermediate 3-4 days, split allowed; advanced 4-6 days, 3-6 sets, 1-12 reps, 2-3 min rest
// for big lifts); ACSM 2026 resistance training position stand; NSCA youth position statement (Faigenbaum 2009)
// and AAP 2020 (youth: 1-3 sets of 6-15 reps, light-moderate loads, 2-3 non-consecutive days, technique first);
// Bosquet 2013 meta-analysis (strength falls clearly after 3-4 weeks off and more the longer the break);
// ACSM 2009 obesity position stand (Donnelly: 150-250 min/week cardio, > 250 min/week for clear weight loss;
// start moderate, machine work is fine).

export const LEVELS = ['beg', 'int', 'adv'];
export const levelOf = (prefs) => (LEVELS.includes(prefs?.level) ? prefs.level : 'beg');
export const isYouth = (profile) => Number(profile?.age) > 0 && Number(profile.age) < 18;
// BMI 30+ (WHO obesity). The app already notes the lower Asian cut-offs for the BMI label.
export const isObese = (bmi) => Number(bmi) >= 30;

// Who the plan is for. A youth or a beginner is always trained as a beginner; a youth is never "advanced".
// caution = a "yes" on the health questions and no doctor's OK yet (health.jsx): the plan is kept light, as for a
// beginner (full body, 2 sets, >= 10 reps on big lifts, easier machine moves) until a doctor says it is fine
export function profileCtx(profile, prefs, bmi, caution = false) {
  const youth = isYouth(profile);
  let level = caution ? 'beg' : levelOf(prefs);
  if (youth && level === 'adv') level = 'int';
  return { level, youth, caution, obese: isObese(bmi), goal: profile?.goal || 'fit' };
}

// Split from level and days a week:
//  beginner / youth: full body only (2-3 hard days); extra days become light cardio days (no muscle on 2 days in a row)
//  intermediate: up to 3 days full body, 4-6 days upper/lower
//  advanced: up to 3 days full body, 4 days upper/lower, 5-6 days push/pull/legs
export function splitFor(ctx, days) {
  if (days <= 3 || ctx.youth || ctx.level === 'beg') return 'full';
  if (ctx.level === 'int' || days === 4) return 'ul';
  return 'ppl';
}
export const styleOf = (split) => (split === 'full' ? 'full' : 'focus');
export function rotationFor(split, days) {
  if (split === 'full') return ['A', 'B', 'C'];
  if (split === 'ul') return ['UP', 'LO'];
  return days >= 6 ? ['PU', 'PL', 'LG', 'PU2', 'PL2', 'LG2'] : ['PU', 'PL', 'LG', 'UP', 'LO'];
}

const isLoad = (e) => e && (e.type === 'weight' || e.type === 'assist') && e.group !== 'warmup';

// The exercise as this user should do it (rx = sets, rep range, rest). The catalog is the intermediate default.
export function adjustEx(e, ctx) {
  if (!isLoad(e) || !ctx) return e;
  let { sets, reps: [lo, hi], rest } = e.rx;
  if (ctx.level === 'beg') {
    if (e.compound) lo = Math.max(lo, 10);
    hi = Math.max(hi, lo + 2);
  } else if (ctx.level === 'adv' && e.compound) {
    sets = Math.min(4, sets + 1); lo = Math.max(6, lo - 2); hi = Math.max(lo + 4, hi - 2); rest = Math.max(rest, 120);
  }
  if (ctx.youth) {
    // Light-moderate loads: at least 10 reps (no near-max lifts), at most 2 sets as a beginner, 3 otherwise
    lo = Math.max(lo, 10); hi = Math.max(hi, 15); sets = Math.min(sets, ctx.level === 'beg' ? 2 : 3); rest = Math.max(rest, 60);
  }
  if (e.compound) rest = Math.max(rest, 90);
  if (sets === e.rx.sets && lo === e.rx.reps[0] && hi === e.rx.reps[1] && rest === e.rx.rest) return e;
  return { ...e, rx: { ...e.rx, sets, reps: [lo, hi], rest } };
}

// Sets in the first 4 weeks for a beginner (or a youth): 2 per exercise while learning (ACSM: novices 1-3 sets)
export const learnCap = (ctx, cycle) => ctx.caution || ((ctx.level === 'beg' || ctx.youth) && cycle === 1);

// Easier swaps (machines in place of free-weight or hard moves): every beginner and youth in weeks 1-2,
// and the whole first cycle for BMI 30+ (machines carry the body weight and are easier on the joints)
export const easyOn = (ctx, cycle, week) => ctx.caution || (cycle === 1 && week <= 2) || (ctx.obese && cycle === 1) || ctx.youth;
// Under 18: machines in place of free-weight moves wherever the gym has a machine for it (safer path, light loads).
// Light dumbbell bench press and lateral raise stay: there is no chest-press or lateral-raise machine in the catalog.
export const YOUTH_SWAP = { goblet_squat: ['leg_press'], db_rdl: ['leg_curl'], hack_squat: ['leg_press'], pendulum_squat: ['leg_press'], bb_back_squat: ['leg_press'], bb_bench_press: ['db_bench_press'], smith_squat: ['leg_press'], tbar_row: ['seated_row'], db_row: ['seated_row', 'lat_pulldown'], incline_db_press: ['pec_fly'], hammer_curl: ['cable_curl'], bb_deadlift: ['leg_press'], bb_rdl: ['leg_curl'], bb_row: ['seated_row'], bb_ohp: ['shoulder_press'], smith_rdl: ['leg_curl'], db_bulgarian: ['leg_press'], ez_skull: ['ft_kickback'] };
// Advanced lifter on 2-3 days: fine to keep fit, but 4-5 days (more weekly sets) gives better progress (ACSM 2009/2026)
export const fewDaysNote = (ctx, days) => ctx.level === 'adv' && !ctx.youth && days <= 3;

// Weekly cardio goal: WHO 2020 150 min; BMI 30+ or a fat-loss goal with BMI 25+: 250 min (ACSM 2009 obesity stand)
export const cardioGoal = (ctx, bmi) => (ctx.obese || (ctx.goal === 'fat' && Number(bmi) >= 25) ? 250 : 150);

const DAY = 86400000;
// Coming back after a break. gap = days between the last workout before the break and the return (or today).
// The return week lasts 7 days from the first workout back.
//  < 8 days: nothing changes (1-2 missed days just keep the order)
//  8-20 days: weights -10% (strength barely drops in 2-3 weeks; this is for joints and soreness)
//  21+ days: weights about 55% and one set less in the return week, then back up over ~3 sessions
export function comebackOf(finishedTimes, now = Date.now()) {
  const t = [...finishedTimes].map(Number).filter(Boolean).sort((a, b) => b - a);
  if (!t.length) return null;
  if (now - t[0] >= 8 * DAY) return mk(Math.floor((now - t[0]) / DAY), now);
  for (let i = 0; i < t.length - 1 && now - t[i] <= 7 * DAY; i++) {
    if (t[i] - t[i + 1] >= 8 * DAY) return mk(Math.floor((t[i] - t[i + 1]) / DAY), t[i]);
  }
  return null;
}
function mk(gap, from) { return { gap, from, factor: weightFactor(gap), setsLess: gap >= 21 ? 1 : 0 }; }
export const weightFactor = (days) => (days >= 21 ? 0.55 : days >= 8 ? 0.9 : 1);

// Health questions (health.jsx, PAR-Q+ / ACSM 2015). prefs.health = { at: 'YYYY-MM-DD', yes: [ids], cleared }
// Symptoms or a doctor's order: the strongest warning (ACSM 2015: medical clearance before exercise)
const STOP = ['chest', 'dizzy', 'supervised'];
const YEAR = 365 * 86400000;

// 'ask' = never answered or older than 12 months; 'stop' = symptoms, see a doctor first; 'doctor' = see a doctor
// (other yes answers); 'ok' = all no, or a doctor said OK. 'stop' and 'doctor' keep the plan light (coach.js).
export function healthState(prefs, now = Date.now()) {
  const h = prefs?.health;
  if (!h || !h.at) return 'ask';
  const at = new Date(h.at + 'T00:00:00').getTime();
  if (!(now - at < YEAR)) return 'ask';
  const yes = Array.isArray(h.yes) ? h.yes : [];
  if (!yes.length || h.cleared) return 'ok';
  return yes.some((k) => STOP.includes(k)) ? 'stop' : 'doctor';
}
export const healthCaution = (prefs) => ['stop', 'doctor'].includes(healthState(prefs));

