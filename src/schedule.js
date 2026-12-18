// Height helpers and the 4-week training calendar.
export const ftIn = (cm) => { const totalIn = Math.round(cm / 2.54); return [Math.floor(totalIn / 12), totalIn % 12]; };
export const toCm = (ft, inch) => Math.round((ft * 12 + inch) * 2.54);
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mondayOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); };
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// Training weekdays (0 = Monday) for each choice, spread so rest days fall between sessions where possible
export const WEEKDAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const LETTERS = ['A', 'B', 'C'];
// The split follows the days a week (ACSM 2009 progression models; NSCA): up to 3 days = full body
// (2-3 non-touching days), 4 days = upper/lower, 5-6 days = push/pull/legs. Each muscle gets 2 sessions a week
// (Schoenfeld 2016 meta-analysis) and about 48 h rest before its next hard session. The user does not pick this.
export const styleFor = (days) => (days >= 4 ? 'focus' : 'full');
// Two picked weekdays next to each other (Sunday and Monday count too)
export const hasAdjacent = (wd) => wd.some((d) => wd.includes((d + 1) % 7));
// Focus (split) week: the day types in order for each days/week choice. 4-6 days hit each area twice a week.
export const FOCUS_WEEK = { 2: ['UP', 'LO'], 3: ['PU', 'PL', 'LG'], 4: ['UP', 'LO', 'UP', 'LO'], 5: ['PU', 'PL', 'LG', 'UP', 'LO'], 6: ['PU', 'PL', 'LG', 'PU2', 'PL2', 'LG2'] };

// Sets per exercise: weeks 1-2 learn the movement (2 sets), weeks 3-4 full sets (at 3 days a week).
// Full body at 4-6 days a week trains the same muscles more often, so sets per session are scaled by 3/days
// (rounded, .5 down, at least 1). The weekly total per muscle then stays close to the 3-day plan, about 8-12 hard
// sets a week in weeks 3-4 (ACSM 2026 position stand: ~10 sets per muscle per week for growth; ACSM 2009: beginners
// 2-3 days a week). Equal weekly volume gives similar results at 3 or 6 days (Saric 2019; Schoenfeld 2019 meta-analysis).
// Focus plans train each area only ~2x a week, so they keep full sets in weeks 3-4.
// Audit M5: the 2-set learning weeks are only for the first cycle. From cycle 2: weeks 1-3 full sets, week 4 a
// light week (deload: about 40% fewer sets, same weights, 2-3 reps in reserve; Bell 2023 Delphi consensus,
// deload every 4-8 weeks for 5-7 days by cutting volume).
export const isDeload = (cycle, week) => cycle > 1 && week === 4;
export function setsFor(ex, week, days, style = 'full', cycle = 1) {
  if (ex.type === 'cardio') return 1;
  const base = cycle <= 1 ? (week <= 2 ? Math.min(2, ex.rx.sets) : ex.rx.sets) : isDeload(cycle, week) ? Math.max(1, Math.round(ex.rx.sets * 0.6)) : ex.rx.sets;
  if (style === 'focus' || days <= 3) return base;
  return Math.max(1, Math.ceil((base * 3) / days - 0.5));
}

// Days mode (prefs.dayMode): 'rec' / 'n' = fixed weekdays from WEEKDAYS; 'custom' = the weekdays the user picked (2-6 of them);
// 'flex' = no fixed days: the app offers a workout once the last one is far enough back
// (full body: 48 h, so the same muscles rest about 2 days - ACSM 2009; focus splits: next day).
export function buildMonth(profile, finished = [], now = new Date(), style = 'full', opts = {}) {
  const flex = opts.mode === 'flex';
  let custom = opts.mode === 'custom' && Array.isArray(opts.customDays) && opts.customDays.length >= 2 ? [...opts.customDays].sort((a, b) => a - b) : null;
  // Full body (2-3 days) never on two days in a row: such a pick falls back to the standard weekdays
  if (custom && custom.length <= 3 && hasAdjacent(custom)) custom = null;
  const days = custom ? custom.length : profile?.days_per_week || 3;
  const start0 = parse(profile?.plan_start || mondayOf(now));
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  // Both dates are local midnight; round (not floor) so a 23-hour daylight-saving day still counts as one day
  const diff = Math.round((today - start0) / 86400000);
  const cycle = diff >= 0 ? Math.floor(diff / 28) : 0;
  const start = new Date(start0); start.setDate(start.getDate() + cycle * 28);
  const doneDates = new Set(finished.map((s) => ymd(new Date(s.finished_at))));
  const wd = custom || WEEKDAYS[days] || WEEKDAYS[3];
  // The split days come from the same rotation as Today's plan (coach.js rotationFor), so calendar and Home always agree
  const fw = opts.rotation?.length ? opts.rotation : FOCUS_WEEK[days] || FOCUS_WEEK[3];
  // Flex: is today far enough from the last finished workout?
  const lastAt = finished.reduce((m, s) => Math.max(m, new Date(s.finished_at).getTime()), 0);
  const gapDays = style === 'focus' ? 1 : 2;
  const readyAt = lastAt ? new Date(lastAt) : null; if (readyAt) { readyAt.setHours(0, 0, 0, 0); readyAt.setDate(readyAt.getDate() + gapDays); }
  const flexToday = !readyAt || readyAt <= today;
  let n = 0; const out = [];
  for (let i = 0; i < 28; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = ymd(d);
    const train = flex ? doneDates.has(key) || (key === ymd(today) && flexToday) : wd.includes(i % 7);
    // Full body at 4-6 days (beginners): never on two days in a row; the day after a full body day is an active day (F_CA: bike/walk + easy core)
    const prevFull = out.length && LETTERS.includes(out[out.length - 1].plan);
    const plan = !train ? null : style === 'focus' ? (flex ? fw[n++ % fw.length] : fw[wd.indexOf(i % 7) % fw.length]) : !flex && prevFull ? 'F_CA' : LETTERS[n++ % 3];
    out.push({ date: d, key, week: Math.floor(i / 7) + 1, train, plan, done: doneDates.has(key), today: key === ymd(today), past: d < today });
  }
  const todaySlot = out.find((x) => x.today);
  let next = out.find((x) => x.train && !x.past && !x.done);
  if (!next && flex && readyAt) {
    next = { date: readyAt, key: ymd(readyAt), week: todaySlot?.week || 1, train: true, plan: style === 'focus' ? fw[n % fw.length] : LETTERS[n % 3], done: false, today: false, past: false };
  }
  if (!next) {
    // Nothing left in this 4-week cycle: the next workout is the first training day of the next cycle
    const d = new Date(start); d.setDate(start.getDate() + 28 + wd[0]);
    next = { date: d, key: ymd(d), week: 1, train: true, plan: style === 'focus' ? fw[0] : LETTERS[0], done: false, today: false, past: false, nextCycle: true };
  }
  // Flex full body can't run more than every 2nd day, so sets are worked out as for 3 days a week
  const setsDays = flex && style !== 'focus' ? Math.min(days, 3) : days;
  return { days, setsDays, flex, start, cycle: cycle + 1, slots: out, todaySlot, next, week: todaySlot?.week || 1 };
}
