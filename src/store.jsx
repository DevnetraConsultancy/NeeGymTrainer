import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { db } from './neon.js';
import { MACHINES, EXERCISES, PLANS } from './catalog.js';
import { tr, titleCase } from './i18n.js';
const tcName = (x) => (x && x.name ? { ...x, name: { ...x.name, en: titleCase(x.name.en) } } : x);
import { bmiOf } from './progress.js';
import { buildMonth, setsFor, hasAdjacent, ymd } from './schedule.js';
import { profileCtx, splitFor, styleOf, rotationFor, adjustEx, learnCap, easyOn, cardioGoal, comebackOf, YOUTH_SWAP, healthCaution, limitsOf, limitSwap } from './coach.js';
import { warmFirst, conflicts } from './order.js';
import { applyAccent, accentFor } from './theme.js';

const Ctx = createContext(null);
// Settings a new person starts with (language and theme stay from the phone's last use)
const PREF0 = { lang: 'bn', theme: 'dark', restMode: 'auto', sound: true, voice: true, workMode: 'manual', setSec: 45, warmup: true };
// DB plans win; built-in plans the DB does not have yet (e.g. new focus plans) are added after them.
const mergeById = (db, local) => [...db, ...local.filter((p) => !db.some((d) => d.id === p.id))];
const mergePlans = (db) => mergeById(db, PLANS);

// Beginner safety (ACSM 2009: start with machines and simple moves): in weeks 1-2 of the first 4-week cycle
// the harder level-2 moves are swapped for an easier one that trains the same area. The first choice the plan
// does not already have is used. From week 3 the real exercise comes back.
export const EASY_SWAP = { hack_squat: ['leg_press', 'goblet_squat'], pendulum_squat: ['leg_press', 'goblet_squat'], bb_back_squat: ['smith_squat', 'leg_press'], bb_bench_press: ['db_bench_press', 'decline_press'], db_rdl: ['leg_curl'], tbar_row: ['seated_row', 'db_row', 'lat_pulldown'], cable_crunch: ['dead_bug', 'pallof_press'], bb_deadlift: ['hip_thrust', 'db_rdl'], bb_ohp: ['shoulder_press', 'db_shoulder_press'], bb_row: ['low_row', 'seated_row'], bb_rdl: ['db_rdl', 'leg_curl'], db_bulgarian: ['db_split_squat', 'leg_press'] };
// One On Focus session stops at about 10 hard sets for its area; more sets in one session add little (Pelland 2024).
const SINGLE_CAP = 10;
// Extra work on the same day (On Focus / My Own after another workout today): each muscle gets at most DAY_CAP hard
// sets in one day, counted from every workout saved today. Gains level off at ~11 sets per muscle per session
// (Remmert, Pelland et al. 2025 meta-regression, SportRxiv 537). The next day the 48 h rule applies as before (ACSM 2009).
export const DAY_CAP = 10;
const isExtra = (plan) => !!plan && (plan.kind === 'single' || plan.kind === 'focus' || plan.kind === 'custom');
// Adds n sets for an exercise: its main muscles get n, its helper muscles n/2 (Pelland 2024 fractional counting)
const addSets = (map, e, n) => {
  (e.primary || []).forEach((m) => map.set(m, (map.get(m) || 0) + n));
  (e.secondary || []).forEach((m) => { if (!(e.primary || []).includes(m)) map.set(m, (map.get(m) || 0) + n / 2); });
};
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const COOL = ['calf_stretch', 'quad_stretch', 'chest_stretch', 'hip_flexor_stretch', 'childs_pose', 'hamstring_stretch'];
// Which trained muscles call for each stretch
const COOL_FOR = { calf_stretch: ['calves'], quad_stretch: ['quads'], chest_stretch: ['chest', 'front_delts'], hip_flexor_stretch: ['quads', 'glutes'], childs_pose: ['lats', 'traps', 'lower_back', 'rear_delts'], hamstring_stretch: ['hamstrings', 'glutes'] };
const isLift = (e) => e && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'cooldown';
export const useApp = () => useContext(Ctx);
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const uuid = () => (crypto?.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
// A Postgres error (5-character SQLSTATE such as 23505) will never succeed on retry, so the queued write is dropped.
// Network and PostgREST/auth errors (PGRST…) are kept and retried later.
const permanent = (err) => !!err?.code && /^[0-9A-Z]{5}$/.test(err.code) && !err.code.startsWith('PGRST');
// Columns added on 2026-12-17 (tracking). If the Data API does not know one yet (PGRST204 = column not in the
// schema cache), the write is sent again without them, so the set itself is never stuck or lost.
const NEW_COLS = ['sec', 'status', 'active_sec', 'skipped', 'state', 'client_id'];
const stripNew = (row) => Object.fromEntries(Object.entries(row || {}).filter(([k]) => !NEW_COLS.includes(k)));
// The workout in progress (list, current exercise, set, time), kept on the phone so it can be continued
export const liveKey = (uid) => 'ng_live_' + uid;
export const LSX = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
// Finisher sets are saved with set_no from 100 so they don't count as the warm-up's history.
export const FINISHER_SET = 100;
export const isCustom = (pid) => pid === 'CUSTOM' || String(pid || '').startsWith('CU_');

// Counts in-app page changes so Back can stay inside the app
let navCount = 0;
export const canGoBack = () => navCount > 0;

function useHashRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => { navCount++; setR(read()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const go = useCallback((p) => { location.hash = '/' + p; }, []);
  return [r, go];
}

export function AppProvider({ children }) {
  const [route, go] = useHashRoute();
  const [user, setUser] = useState(undefined); // undefined = checking
  const [profile, setProfile] = useState(null);
  const [cat, setCat] = useState({ machines: MACHINES, exercises: EXERCISES, plans: PLANS });
  const [routines, setRoutines] = useState({});
  const [logs, setLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [ownPhoto, setOwnPhoto] = useState(null); // the user's uploaded photo (data URL) from the avatars table
  const [prefs, setPrefsState] = useState(() => ({ ...PREF0, ...LS.get('ng_prefs', {}) }));
  const prefsRef = useRef(prefs); prefsRef.current = prefs;

  const lang = prefs.lang, theme = prefs.theme;
  const t = useMemo(() => tr(lang), [lang]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = theme === 'dark' ? '#000000' : '#f4f5f8'; }, [theme, lang]);
  useEffect(() => { applyAccent(accentFor(prefs, profile)); }, [prefs.accent, prefs.accentPicked, profile?.sex]);

  const setPrefs = useCallback(async (patch) => {
    // Use the latest prefs (a ref), so two quick changes don't overwrite each other in the database
    const n = { ...prefsRef.current, ...patch }; prefsRef.current = n;
    setPrefsState(n); LS.set('ng_prefs', n);
    // Through the offline queue (audit H6): a failed save is retried later instead of being lost
    if (user) await sendRef.current?.({ t: 'upd', table: 'profiles', row: { prefs: n, lang: n.lang, theme: n.theme, updated_at: new Date().toISOString() }, key: 'user_id', val: user.id });
  }, [user]);

  // Session check
  useEffect(() => {
    (async () => {
      // No signal in the gym (audit H4): keep the last signed-in user on this phone, so the app opens with its saved copy
      const cached = LS.get('ng_user', null);
      try {
        const { data, error } = await db.auth.getSession();
        if (data?.user) { const u = data.user; LS.set('ng_user', { id: u.id, name: u.name, email: u.email, image: u.image }); setUser(u); }
        else setUser(error && cached ? cached : null);
      } catch { setUser(cached || null); }
    })();
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoadError(false);
    // Whole history, page by page (audit M8: before, only the last 120 workouts / 3000 sets, so old charts and records
    // were lost after ~9 months). 1000 rows a page, up to 100 pages.
    const allRows = async (mk) => { const out = []; for (let pg = 0; pg < 100; pg++) { const r = await mk().range(pg * 1000, pg * 1000 + 999); if (r.error) return pg ? { data: out } : r; out.push(...(r.data || [])); if ((r.data || []).length < 1000) break; } return { data: out }; };
    let res;
    try {
      res = await Promise.all([
      db.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
      db.from('machines').select('id,data,sort').eq('active', true).order('sort'),
      db.from('exercises').select('id,data,sort').eq('active', true).order('sort'),
      db.from('plans').select('id,data,sort').eq('active', true).order('sort'),
      db.from('routines').select('*'),
      allRows(() => db.from('sessions').select('*').order('started_at', { ascending: false })),
      allRows(() => db.from('set_logs').select('*').order('created_at', { ascending: false })),
      db.from('avatars').select('img').eq('user_id', user.id).maybeSingle(),
      ]);
    } catch { res = null; }
    // Offline: the copy saved after the last good load (per user), then the queued writes on top, as online
    const snapKey = 'ng_snap_' + user.id;
    if (!res || res[0].error) {
      const snap = LS.get(snapKey, null);
      if (!snap?.profile) { setLoadError(true); return; }
      res = [{ data: snap.profile }, {}, {}, {}, { data: snap.routines || [] }, { data: snap.sessions || [] }, { data: snap.logs || [] }, { data: null }];
    } else {
      const [p1, , , , r1, s1, l1] = res;
      if (p1.data) LS.set(snapKey, { profile: p1.data, routines: r1.data || [], sessions: (s1.data || []).slice(0, 60), logs: (l1.data || []).slice(0, 1500) });
    }
    const [p, m, e, pl, r, s, l, av] = res;
    // Another person used this phone before (audit H5): start from clean settings (language and theme stay), not theirs
    if (LS.get('ng_prefs_uid', null) !== user.id) {
      setPrefsState((x) => { const n = { ...PREF0, lang: x.lang, theme: x.theme }; prefsRef.current = n; LS.set('ng_prefs', n); return n; });
      LS.set('ng_prefs_uid', user.id);
    }
    // Settings and list orders still waiting in the queue win over the DB copy, so an offline change is not undone on reload
    const q0 = LS.get('ng_queue_' + user.id, []);
    const qPrefs = q0.filter((op) => op.t === 'upd' && op.table === 'profiles' && op.row?.prefs).pop();
    if (qPrefs && p.data) p.data = { ...p.data, prefs: qPrefs.row.prefs };
    setOwnPhoto(av?.data?.img || null);
    // A failed profile request must not look like a new user (that would show the setup screen and overwrite the profile)
    if (p.error) { setLoadError(true); return; }
    if (p.data) { setProfile(p.data); if (p.data.prefs && Object.keys(p.data.prefs).length) { setPrefsState((x) => { const n = { ...x, ...p.data.prefs }; prefsRef.current = n; LS.set('ng_prefs', n); return n; }); } }
    else setProfile(false);
    // Built-in exercises the DB does not have yet (new ones) are added too, so new plans work before the DB insert
    if (m.data?.length && e.data?.length) setCat({ machines: m.data.map((x) => tcName(x.data)), exercises: mergeById(e.data.map((x) => tcName(x.data)), EXERCISES), plans: mergePlans(pl.data?.length ? pl.data.map((x) => x.data) : []) });
    if (r.data) {
      const rt = Object.fromEntries(r.data.map((x) => [x.plan_key, x.exercise_order]));
      q0.forEach((op) => { if (op.table !== 'routines') return; if (op.t === 'ups') rt[op.row.plan_key] = op.row.exercise_order; if (op.t === 'del') delete rt[op.match.plan_key]; });
      setRoutines(rt);
    }
    // Deletes still waiting in the offline queue: hide those rows now, so a deleted workout never comes back on reload
    const dq = LS.get('ng_queue_' + user.id, []).filter((op) => op.t === 'del');
    const goneS = new Set(dq.filter((op) => op.table === 'sessions').map((op) => op.match.id));
    const goneL = (x) => goneS.has(x.session_id) || dq.some((op) => op.table === 'set_logs' && Object.entries(op.match).every(([k, v]) => x[k] === v));
    // Writes still waiting on this phone (no signal in the gym): show them now, so a workout done offline is
    // in the history, the calendar and the stats at once, before it reaches the DB.
    const q = LS.get('ng_queue_' + user.id, []);
    let ss = (s.data || []).filter((x) => !goneS.has(x.id)); let ll = (l.data || []).filter((x) => !goneL(x));
    q.forEach((op) => {
      if (op.t === 'ins' && op.table === 'sessions' && !ss.some((x) => x.id === op.row.id)) ss = [{ finished_at: null, ...op.row }, ...ss];
      if (op.t === 'ins' && op.table === 'set_logs' && !ll.some((x) => x.session_id === op.row.session_id && x.exercise_id === op.row.exercise_id && x.set_no === op.row.set_no)) ll = [{ ...op.row, id: 'tmp' + Math.random() }, ...ll];
      if (op.t === 'upd' && op.table === 'sessions' && op.key === 'id') ss = ss.map((x) => (x.id === op.val ? { ...x, ...op.row } : x));
      if (op.t === 'upd' && op.table === 'set_logs' && op.match) ll = ll.map((x) => (Object.entries(op.match).every(([k, v]) => x[k] === v) ? { ...x, ...op.row } : x));
    });
    // A workout left unfinished on an earlier day is closed as "partial": what was done stays recorded on that
    // day (finished at its last saved set). Empty ones are left alone (they count nowhere).
    const today0 = new Date(); today0.setHours(0, 0, 0, 0);
    const close = [];
    ss = ss.map((x) => {
      if (x.finished_at || !x.started_at || new Date(x.started_at) >= today0) return x;
      const mine = ll.filter((r) => r.session_id === x.id); if (!mine.length) return x;
      const last = mine.reduce((m, r) => (new Date(r.created_at) > new Date(m) ? r.created_at : m), x.started_at);
      const row = { finished_at: last, status: 'partial' }; close.push([x.id, row]); return { ...x, ...row };
    });
    setSessions(ss); setLogs(ll);
    close.forEach(([id, row]) => sendRef.current?.({ t: 'upd', table: 'sessions', row, key: 'id', val: id }));
    const live = LS.get(liveKey(user.id), null); if (live && close.some(([id]) => id === live.sid)) localStorage.removeItem(liveKey(user.id));
  }, [user]);
  const sendRef = useRef(null);
  useEffect(() => { loadAll(); }, [loadAll]);

  const bmi = profile ? bmiOf(Number(profile.height_cm), Number(profile.weight_kg)) : null;
  // Who the plan is for (level from setup/Settings, age, BMI): sets, reps and rest of every exercise follow it (coach.js)
  const ctx = useMemo(() => profileCtx(profile, prefs, bmi, healthCaution(prefs)), [profile, prefs, bmi]);
  const exById0 = useMemo(() => Object.fromEntries(cat.exercises.map((e) => [e.id, adjustEx(e, ctx)])), [cat, ctx]);
  // The user's own workouts ("My Own"): many named lists. Names live in prefs.customLists [{id, name}];
  // each list's exercises + order is the routine with the same id ('CUSTOM' for the first, older one, then 'CU_xxxx').
  const customLists = useMemo(() => {
    const l = Array.isArray(prefs.customLists) ? prefs.customLists.filter((x) => x && isCustom(x.id)) : [];
    if (!prefs.customLists && routines.CUSTOM?.length) return [{ id: 'CUSTOM', name: prefs.customName || '' }];
    return l;
  }, [prefs.customLists, prefs.customName, routines.CUSTOM]);
  const catX = useMemo(() => {
    const mine = customLists.map((l) => ({ id: l.id, short: 'Cu', kind: 'custom', name: { en: l.name || 'My workout', bn: l.name || 'আমার ওয়ার্কআউট' }, items: (routines[l.id] || []).filter((id) => exById0[id]) })).filter((p) => p.items.length);
    return { ...cat, plans: [...cat.plans.filter((p) => !isCustom(p.id)), ...mine] };
  }, [cat, routines, exById0, customLists]);
  const exById = exById0;
  const machineById = useMemo(() => Object.fromEntries(cat.machines.map((m) => [m.id, m])), [cat]);
  const finished = useMemo(() => sessions.filter((s) => s && s.finished_at), [sessions]);
  // Level + days a week decide the split (splitFor): the user only picks days.
  const customOk = prefs.dayMode === 'custom' && Array.isArray(prefs.customDays) && prefs.customDays.length >= 2 && !(prefs.customDays.length <= 3 && hasAdjacent(prefs.customDays));
  const daysN = customOk ? prefs.customDays.length : profile?.days_per_week || 3;
  const split = splitFor(ctx, daysN); const style = styleOf(split);
  const month = useMemo(() => buildMonth(profile, finished, new Date(), style, { mode: prefs.dayMode, customDays: prefs.customDays, rotation: rotationFor(split, daysN) }), [profile, finished, style, split, daysN, prefs.dayMode, prefs.customDays]);
  // Back after a break: one set less in the return week after 3+ weeks off (coach.js comebackOf)
  const comeback = useMemo(() => comebackOf(finished.map((s) => new Date(s.finished_at).getTime())), [finished]);
  // Full body never runs on 2 days in a row, so at 4-6 days it still happens ~3 times a week: sets as for 3 days
  const setsOf0 = useCallback((ex) => {
    let n = setsFor(ex, month.week, split === 'full' ? Math.min(3, month.setsDays) : month.setsDays, style, month.cycle);
    if (ex.type === 'cardio') return n;
    if (ex.group === 'cooldown') return ex.rx.sets; // one hold per side, never cut
    if (learnCap(ctx, month.cycle)) n = Math.min(n, 2);
    if (comeback?.setsLess) n = Math.max(1, n - 1);
    return n;
  }, [month, style, split, ctx, comeback]);
  const easyWeeks = easyOn(ctx, month.cycle, month.week);

  const planOrder0 = useCallback((pid) => {
    const plan = catX.plans.find((p) => p.id === pid); if (!plan) return [];
    const saved = (routines[pid] || []).filter((id) => plan.items.includes(id) && exById[id]);
    return [...saved, ...plan.items.filter((id) => !saved.includes(id) && exById[id])];
  }, [catX, routines, exById]);
  // easy[pid] = { swappedInId: originalId } for the plans that get easier moves this week
  // Problem areas (prefs.limits, coach.js LIMIT_SWAP): moves to swap out, and their gentler choices
  const limits = useMemo(() => limitsOf(prefs), [prefs.limits]); // eslint-disable-line
  const LSW = useMemo(() => limitSwap(limits), [limits]);
  const avoided = useMemo(() => new Set(Object.keys(LSW)), [LSW]);
  const easyMap = useCallback((pid, ids) => {
    const map = {};
    // Problem areas first (every plan, My Own too), then the easy weeks' swaps for what is left
    ids.forEach((id) => { const alt = (LSW[id] || []).find((a) => exById[a] && !ids.includes(a) && !Object.keys(map).includes(a)); if (alt) map[alt] = id; });
    if (!easyWeeks || isCustom(pid)) return map;
    const SW = ctx.youth ? { ...EASY_SWAP, ...YOUTH_SWAP } : EASY_SWAP;
    ids.forEach((id) => { if (Object.values(map).includes(id) || LSW[id]) return; const alt = (SW[id] || []).find((a) => exById[a] && !ids.includes(a) && !Object.keys(map).includes(a) && !LSW[a]); if (alt) map[alt] = id; });
    return map;
  }, [easyWeeks, exById, ctx, LSW]);
  const planOrder = useCallback((pid) => {
    // A limited move with no gentler choice left in the list is left out; warm-ups added later get the same check
    const fit = (list) => { const out2 = []; list.forEach((id) => { if (!LSW[id]) { out2.push(id); return; } const alt = LSW[id].find((a) => exById[a] && !list.includes(a) && !out2.includes(a)); if (alt) out2.push(alt); }); return out2; };
    const ids = planOrder0(pid); const map = easyMap(pid, ids); if (!Object.keys(map).length) return fit(warmFirst(ids, exById));
    const back = Object.fromEntries(Object.entries(map).map(([a, o]) => [o, a]));
    let out = ids.map((id) => back[id] || id);
    // A swapped-in small exercise that now sits before a big lift for the same muscle moves to after it
    for (let k = 0; k < 4 && conflicts(out, exById).length; k++) {
      const c = conflicts(out, exById).find((x) => map[x.a]); if (!c) break;
      out = out.filter((x) => x !== c.a); out.splice(out.indexOf(c.b) + 1, 0, c.a);
    }
    return fit(warmFirst(out, exById));
  }, [planOrder0, easyMap, exById, LSW]);
  const easyFor = useCallback((pid) => easyMap(pid, planOrder0(pid)), [easyMap, planOrder0]);
  // Sets for one exercise; an On Focus (single area) session is capped at SINGLE_CAP hard sets
  const setsOfPlan = useCallback((ex, pid) => {
    const n = setsOf0(ex); const plan = pid && catX.plans.find((p) => p.id === pid);
    if (!plan || plan.kind !== 'single' || !isLift(ex)) return n;
    const lifts = planOrder(pid).map((id) => exById[id]).filter(isLift);
    const per = lifts.map((e) => setsOf0(e)); let total = per.reduce((a, b) => a + b, 0);
    for (let k = per.length - 1; total > SINGLE_CAP && k >= 0; k = k === 0 ? per.length - 1 : k - 1) { if (per[k] > 1) { per[k]--; total--; } else if (per.every((x) => x <= 1)) break; }
    const at = lifts.findIndex((e) => e.id === ex.id); return at < 0 ? n : per[at];
  }, [setsOf0, catX, planOrder, exById]);
  // The workout left midway today (newest): Home shows "Continue unfinished workout" for it
  const openSession = useMemo(() => {
    const k = ymd(new Date());
    return sessions.find((s) => s && !s.finished_at && s.started_at && ymd(new Date(s.started_at)) === k && logs.some((l) => l.session_id === s.id)) || null;
  }, [sessions, logs]);
  // Today's workouts started but not finished, by plan: their own sets must not block the same plan, so a
  // half-done workout can be continued with its full list (it is the same session, not a new one on tired muscles)
  const openToday = useMemo(() => {
    const k = ymd(new Date()); const m = new Map();
    sessions.forEach((s) => { if (s && !s.finished_at && s.started_at && ymd(new Date(s.started_at)) === k) { if (!m.has(s.plan_key)) m.set(s.plan_key, new Set()); m.get(s.plan_key).add(s.id); } });
    return m;
  }, [sessions]);
  // Hard sets per muscle saved today: a main muscle gets 1 per set, a helper (secondary) muscle 1/2 (fractional
  // counting, Pelland et al. 2024 dose-response meta-regression). E.g. 3 sets of lat pulldown = back 3, biceps 1.5.
  // Lifts only (core, cardio, warm-up and stretches don't count). Deleted
  // workouts are gone from `logs`, so they never count. `skip` = this plan's own unfinished session today, so a
  // workout in progress keeps its list.
  const setsToday = useCallback((skip) => {
    const since = dayStart(); const out = new Map();
    logs.forEach((l) => { if (new Date(l.created_at).getTime() < since || l.set_no >= FINISHER_SET || (skip && skip.has(l.session_id))) return; const e = exById[l.exercise_id]; if (!isLift(e) || e.group === 'core') return; addSets(out, e, 1); });
    return out;
  }, [logs, exById]);
  // On Focus / My Own after another workout today: sets left for each lift so no main muscle passes DAY_CAP today.
  // Earlier lifts in the list get their sets first. null = nothing trained today (no change).
  const dayLeft = useCallback((pid) => {
    const plan = catX.plans.find((p) => p.id === pid); if (!isExtra(plan)) return null;
    const done = setsToday(openToday.get(pid)); if (!done.size) return null;
    const used = new Map(done); const left = {};
    planOrder(pid).forEach((id) => {
      const e = exById[id]; if (!isLift(e) || e.group === 'core' || id in left) return;
      const room = Math.floor(Math.min(...(e.primary || []).map((m) => DAY_CAP - (used.get(m) || 0))));
      const n = Math.max(0, Math.min(setsOfPlan(e, pid), room)); left[id] = n;
      addSets(used, e, n);
    });
    // Free-hand warm-up moves (bw_squat, glute_bridge...) are only there to prepare a lift: when no lift left in the
    // list still has sets for the same muscles, the warm-up is left out too (NSCA: warm up the muscles about to work)
    const live = new Set(Object.keys(left).filter((id) => left[id] > 0).flatMap((id) => exById[id].primary || []));
    const off = new Set(Object.keys(left).filter((id) => left[id] === 0));
    planOrder(pid).forEach((id) => { const e = exById[id]; if (e && e.body && e.group === 'warmup' && !(e.primary || []).some((m) => live.has(m))) off.add(id); });
    return { left, done, used, off };
  }, [catX, setsToday, openToday, planOrder, exById, setsOfPlan]);
  // plain = the plan as written (calendar days other than today), without today's limits
  const setsOf = useCallback((ex, pid, plain) => {
    const n = setsOfPlan(ex, pid); if (plain || !pid || !isLift(ex) || ex.group === 'core') return n;
    const d = dayLeft(pid); if (!d) return n;
    if (ex.id in d.left) return d.left[ex.id];
    // A swap from outside the list ("Machine busy"): whatever room its muscles still have today
    return Math.max(0, Math.min(n, ...(ex.primary || []).map((m) => Math.floor(DAY_CAP - (d.used.get(m) || 0)))));
  }, [setsOfPlan, dayLeft]);
  const needsFinisher = profile && (profile.goal === 'fat' || (bmi && bmi >= 25));
  const workoutItems = useCallback((pid, plain) => {
    const dl = plain ? null : dayLeft(pid); // lifts with no sets left today are left out
    const items = planOrder(pid).filter((id) => !(dl && dl.off.has(id))).map((id) => ({ id }));
    // Arm warm-up before full body: after the cardio warm-up, before the first lift (McCrary 2015 review)
    // Redesign 2026-12-18: off unless turned on in Settings (bike + free-hand moves + a light set already warm up, NSCA)
    if (['A', 'B', 'C'].includes(pid) && prefs.armWarm === true && exById.arm_warmup && !items.some((x) => x.id === 'arm_warmup')) {
      let at = 0; while (at < items.length && exById[items[at].id]?.group === 'cardio') at++;
      items.splice(at, 0, { id: 'arm_warmup' });
    }
    // Easy spin bike at the end of every lifting day: 15 min (25 min for fat loss / BMI 25+). With the 5 min bike warm-up
    // that is ~120-180 min a week at 6 days, plus a rest-day walk = WHO 2020's 150-300 min (redesign 2026-12-18)
    const lifting = items.some((x) => isLift(exById[x.id]) && exById[x.id].group !== 'warmup');
    if (lifting && exById.bike) items.push({ id: 'bike', finisher: true, min: needsFinisher ? 25 : 15 });
    // Cool-down stretches after every lifting workout: standing ones first, then kneeling, then seated
    // (ACSM, Garber 2011: static stretches held 10-30 s, best when the muscles are warm). Settings can turn it off.
    // Only stretches for muscles the day's lifts worked, at most 4 (about 5 min): the most-worked first.
    if (prefs.cooldown !== false) {
      const lifts = items.map((x) => exById[x.id]).filter((e) => isLift(e) && e.group !== 'core');
      // Greedy: each pick covers the most trained muscles not covered yet, so a full-body day gets legs, chest and back
      const left = new Set(lifts.flatMap((e) => e.primary || [])); const pickd = [];
      while (pickd.length < 4) {
        const gain = (id) => COOL_FOR[id].filter((m) => left.has(m)).length;
        const id = COOL.filter((c) => exById[c] && !pickd.includes(c) && !items.some((x) => x.id === c)).sort((a, b) => gain(b) - gain(a))[0];
        if (!id || !gain(id)) break; pickd.push(id); COOL_FOR[id].forEach((m) => left.delete(m));
      }
      COOL.filter((id) => pickd.includes(id)).forEach((id) => items.push({ id }));
    }
    return items;
  }, [planOrder, dayLeft, needsFinisher, exById, prefs.armWarm, prefs.cooldown]);

  // Muscles trained today or yesterday (main muscles of lifts; core and cardio not counted). ACSM 2009: rest a
  // muscle about 48 h before its next hard session, so a muscle trained Monday is free again on Wednesday.
  const musclesSince = useCallback((skip, until) => {
    const y = new Date(); y.setHours(0, 0, 0, 0); y.setDate(y.getDate() - 1); const since = y.getTime(); const out = new Map();
    logs.forEach((l) => { const at = new Date(l.created_at).getTime(); if (at < since || (until && at >= until) || l.set_no >= 100 || (skip && skip.has(l.session_id))) return; const e = exById[l.exercise_id]; if (!isLift(e) || e.group === 'core') return; (e.primary || []).forEach((m) => out.set(m, Math.max(out.get(m) || 0, at))); });
    return out;
  }, [logs, exById]);
  const recentMuscles = useMemo(() => musclesSince(null), [musclesSince]);
  const recentAreas = useMemo(() => new Set([...recentMuscles.keys()]), [recentMuscles]);
  // Why a plan can't start now: the muscles it shares with the last 2 days, and the first day it is free again.
  // The 48 h rule on its own (today + yesterday): used for the Today's plan rotation and Full body plans
  const planBlock48 = useCallback((pid) => {
    const rm = openToday.has(pid) ? musclesSince(openToday.get(pid)) : recentMuscles;
    const ms = new Set(); planOrder(pid).forEach((id) => { const e = exById[id]; if (isLift(e) && e.group !== 'core') (e.primary || []).forEach((m) => rm.has(m) && ms.add(m)); });
    if (!ms.size) return null;
    const last = Math.max(...[...ms].map((m) => rm.get(m))); const free = new Date(last); free.setHours(0, 0, 0, 0); free.setDate(free.getDate() + 2);
    return { muscles: [...ms], free };
  }, [planOrder, exById, recentMuscles, musclesSince, openToday]);
  // On Focus / My Own: only muscles trained before today block (48 h); muscles trained today may get more sets the
  // same day up to DAY_CAP, and the list is locked only when none of its lifts has a set left today.
  const planBlock = useCallback((pid, plain) => {
    const plan = catX.plans.find((p) => p.id === pid);
    if (isExtra(plan) && !plain) {
      const t0 = dayStart(); const rm = musclesSince(openToday.get(pid), t0);
      const ms = new Set(); planOrder(pid).forEach((id) => { const e = exById[id]; if (isLift(e) && e.group !== 'core') (e.primary || []).forEach((m) => rm.has(m) && ms.add(m)); });
      if (ms.size) { const last = Math.max(...[...ms].map((m) => rm.get(m))); const free = new Date(last); free.setHours(0, 0, 0, 0); free.setDate(free.getDate() + 2); return { muscles: [...ms], free }; }
      const d = dayLeft(pid); const ids = d ? Object.keys(d.left) : [];
      if (!ids.length || ids.some((id) => d.left[id] > 0)) return null;
      const full = new Set(); ids.forEach((id) => (exById[id].primary || []).forEach((m) => DAY_CAP - (d.done.get(m) || 0) < 1 && full.add(m)));
      const free = new Date(t0); free.setDate(free.getDate() + 2);
      return { muscles: [...full], free, cap: true };
    }
    return planBlock48(pid);
  }, [catX, planOrder, exById, musclesSince, openToday, dayLeft, planBlock48]);
  // Today's plan, fully guided: the rotation for the user's split (full body A→B→C, upper/lower, push/pull/legs)
  // continues from the last workout really finished (not from the calendar), and a session whose main muscles
  // worked in the last 2 days is skipped for the next one in the rotation (ACSM: ~48 h per muscle). If every
  // session is blocked, today is a recovery day: light cardio only. The calendar's coming days follow the same order.
  const rotation = useMemo(() => rotationFor(split, daysN), [split, daysN]);
  // At most 6 training days in any 7: after 6 days in a row with a lifting workout (cardio-only days don't
  // count), today is a full rest day. ACSM 2009: even advanced lifters train 4-6 days a week; recovery has to be
  // planned (Meeusen 2013 ECSS/ACSM overtraining consensus). Covers Flex mode and extra On Focus / My Own days.
  const sixInRow = useMemo(() => {
    const days = new Set(finished.filter((s) => s.plan_key !== 'F_CA').map((s) => ymd(new Date(s.finished_at))));
    const d = new Date(); d.setHours(0, 0, 0, 0);
    for (let k = 0; k < 6; k++) { d.setDate(d.getDate() - 1); if (!days.has(ymd(d))) return false; }
    return true;
  }, [finished]);
  const guide = useMemo(() => {
    const todayKey = ymd(new Date());
    const fin = [...finished].sort((a, b) => new Date(b.finished_at) - new Date(a.finished_at));
    const last = fin.find((s) => rotation.includes(s.plan_key));
    const from = last ? (rotation.indexOf(last.plan_key) + 1) % rotation.length : 0;
    const doneToday = fin.some((s) => ymd(new Date(s.finished_at)) === todayKey && s.plan_key !== 'F_CA');
    const rest7 = sixInRow && !doneToday;
    const trainDay = !!month.todaySlot?.train && !doneToday && !rest7;
    let plan = rotation[from], recovery = false;
    if (trainDay) {
      // A workout of the rotation started today and not finished comes first: continue it with its full list
      const open = rotation.find((id) => openToday.has(id) && !planBlock48(id));
      const ok = open || rotation.map((_, k) => rotation[(from + k) % rotation.length]).find((id) => !planBlock48(id));
      if (ok) plan = ok; else { plan = 'F_CA'; recovery = true; }
    }
    return { plan, trainDay, doneToday, recovery, rest7, from: recovery || !trainDay ? from : (rotation.indexOf(plan) + 1) % rotation.length };
  }, [finished, rotation, month, planBlock48, openToday, sixInRow]);
  const todayPlan = guide.plan;
  // Calendar labels: done days show what was done; today and later training days continue the guided rotation
  const monthX = useMemo(() => {
    const byDay = new Map(finished.map((s) => [ymd(new Date(s.finished_at)), s.plan_key]));
    let k = guide.from; let prev = null;
    // Full body at 4-6 days: a training day right after a full-body day is a light cardio day (48 h per muscle)
    const lbl = (s) => {
      if (!s.train) return s;
      if (s.done && byDay.has(s.key)) return { ...s, plan: byDay.get(s.key) };
      if (s.today) return guide.trainDay ? { ...s, plan: guide.plan } : guide.rest7 ? { ...s, train: false, plan: null } : s;
      if (s.past) return s;
      if (split === 'full' && ['A', 'B', 'C'].includes(prev?.plan) && prev?.train) return { ...s, plan: 'F_CA' };
      const plan = rotation[k % rotation.length]; k++; return { ...s, plan };
    };
    const slots = month.slots.map((s) => (prev = lbl(s)));
    const todaySlot = slots.find((x) => x.today);
    const nx = slots.find((x) => x.train && !x.past && !x.done && !x.today && x.plan !== 'F_CA');
    let next = nx || (month.next && { ...month.next, plan: rotation[k % rotation.length] });
    // 7th day in a row: the next workout is tomorrow at the earliest
    if (guide.rest7 && next?.today) { const d = new Date(next.date); d.setDate(d.getDate() + 1); next = { ...next, date: d, key: ymd(d), today: false, plan: guide.plan }; }
    return { ...month, slots, todaySlot, next };
  }, [month, finished, guide, rotation, split]);
  // Level-up hint: a beginner who trained ~2+ times a week for 12 weeks (ACSM 2009: novice -> intermediate)
  const levelUp = useMemo(() => {
    if (ctx.level !== 'beg' || ctx.youth) return false;
    const t = finished.map((s) => new Date(s.finished_at).getTime()); const from = Date.now() - 84 * 86400000;
    return t.length > 0 && Math.min(...t) <= from && t.filter((x) => x >= from).length >= 24;
  }, [ctx, finished]);

  // Cardio minutes this week (Monday to today); WHO 2020: 150-300 min of moderate cardio a week
  const cardioWeek = useMemo(() => {
    const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    return logs.reduce((s, l) => { const e = exById[l.exercise_id]; return e && e.type === 'cardio' && new Date(l.created_at) >= mon ? s + (l.sec != null ? Number(l.sec) / 60 : Number(l.reps) || 0) : s; }, 0);
  }, [logs, exById]);

  const saveProfile = useCallback(async (patch) => {
    const pr = prefsRef.current; // latest prefs, even if setPrefs ran in the same click
    const row = { user_id: user.id, ...patch, prefs: pr, lang: pr.lang, theme: pr.theme, updated_at: new Date().toISOString() };
    const { data, error } = await db.from('profiles').upsert(row, { onConflict: 'user_id' }).select().single();
    if (error) throw error; setProfile(data); return data;
  }, [user]);

  // Offline-safe writes: each user has an ordered queue in localStorage. Writes run in order
  // (a session before its sets), and the queue is retried on load and when the phone comes back online.
  const qKey = user ? 'ng_queue_' + user.id : null;
  const [queued, setQueued] = useState(0); // writes still waiting on this phone (badge in the side menu / Home)
  const countQ = () => setQueued(qKey ? LS.get(qKey, []).length : 0);
  const runOp0 = (op) => {
    if (op.t === 'upd' && op.match) return Object.entries(op.match).reduce((q, [k, v]) => q.eq(k, v), db.from(op.table).update(op.row));
    if (op.t === 'upd') return db.from(op.table).update(op.row).eq(op.key, op.val);
    // 'del': delete the rows that match every field in op.match (RLS keeps it to the user's own rows)
    if (op.t === 'del') return Object.entries(op.match).reduce((q, [k, v]) => q.eq(k, v), db.from(op.table).delete());
    // 'ups': insert or update on op.on (e.g. a list order: one row per user + plan)
    if (op.t === 'ups') return db.from(op.table).upsert(op.row, { onConflict: op.on });
    return db.from(op.table).insert(op.row);
  };
  const runOp = async (op) => {
    const r = await runOp0(op);
    // Unknown new column: send it again without the new fields (an update with only new fields is just dropped)
    if (r?.error?.code === 'PGRST204' && op.row) { const row = stripNew(op.row); if (!Object.keys(row).length) return {}; return runOp0({ ...op, row }); }
    return r;
  };
  const flushing = useRef(false);
  const flush = useCallback(async () => {
    if (!qKey || flushing.current) return; flushing.current = true;
    try {
      let q = LS.get(qKey, []);
      while (q.length) {
        let r; try { r = await runOp(q[0]); } catch (err) { r = { error: err }; }
        if (r?.error && !permanent(r.error)) break;
        q = LS.get(qKey, []); q.shift(); LS.set(qKey, q);
      }
    } finally { flushing.current = false; countQ(); }
  }, [qKey]); // eslint-disable-line
  const send = useCallback(async (op) => {
    if (LS.get(qKey, []).length) { const q = LS.get(qKey, []); q.push(op); LS.set(qKey, q); countQ(); flush(); return { queued: true }; }
    let r; try { r = await runOp(op); } catch (err) { r = { error: err }; }
    if (r?.error && !permanent(r.error)) { const q = LS.get(qKey, []); q.push(op); LS.set(qKey, q); countQ(); return { queued: true }; }
    return r;
  }, [qKey, flush]); // eslint-disable-line
  sendRef.current = send;
  useEffect(() => {
    if (!qKey) return;
    // Old single-account queue (before per-user keys): move it over once
    const old = LS.get('ng_queue', null); if (old?.length) { LS.set(qKey, [...old.map((row) => ({ t: 'ins', table: 'set_logs', row })), ...LS.get(qKey, [])]); localStorage.removeItem('ng_queue'); }
    flush(); window.addEventListener('online', flush);
    // Try again every 30 s while something is waiting (a gym with weak signal does not always fire 'online')
    const iv = setInterval(() => { if (LS.get(qKey, []).length) flush(); }, 30000);
    return () => { window.removeEventListener('online', flush); clearInterval(iv); };
  }, [qKey, flush]);

  const saveRoutine = useCallback(async (pid, order0) => {
    // Easy-swap weeks: save the real exercise ids, so the order still fits when the swap ends
    // Problem-area swaps too: the list keeps the real moves, and one left out for a problem area stays in it (at the end)
    const map = easyFor(pid); const order1 = order0.map((id) => map[id] || id);
    const order = [...order1, ...planOrder0(pid).filter((id) => avoided.has(id) && !order1.includes(id))];
    setRoutines((r) => ({ ...r, [pid]: order }));
    await send({ t: 'ups', table: 'routines', row: { user_id: user.id, plan_key: pid, exercise_order: order, updated_at: new Date().toISOString() }, on: 'user_id,plan_key' });
  }, [user, easyFor, send, planOrder0, avoided]);
  const resetRoutine = useCallback(async (pid) => {
    setRoutines((r) => { const n = { ...r }; delete n[pid]; return n; });
    await send({ t: 'del', table: 'routines', match: { plan_key: pid, user_id: user.id } });
  }, [user, send]);

  // My Own: save a list (name + exercises in order) in one step; a new list gets a new id
  const saveList = useCallback(async (id0, name, ids) => {
    const id = id0 || 'CU_' + uuid().slice(0, 8);
    const lists = customLists.some((l) => l.id === id) ? customLists.map((l) => (l.id === id ? { id, name } : l)) : [...customLists, { id, name }];
    await setPrefs({ customLists: lists });
    await saveRoutine(id, ids);
    return id;
  }, [customLists, setPrefs, saveRoutine]);
  const deleteList = useCallback(async (id) => {
    await setPrefs({ customLists: customLists.filter((l) => l.id !== id), ...(id === 'CUSTOM' ? { customName: '' } : {}) });
    await resetRoutine(id);
  }, [customLists, setPrefs, resetRoutine]);

  // The session id is made on the phone, so a workout works offline and the id is known at once (no double sessions on a double tap)
  const startSession = useCallback((pid) => {
    const row = { id: uuid(), user_id: user.id, plan_key: pid, started_at: new Date().toISOString(), status: 'active' };
    setSessions((s) => [{ ...row, finished_at: null, skipped: [], state: null, active_sec: 0 }, ...s]);
    send({ t: 'ins', table: 'sessions', row });
    return row.id;
  }, [user, send]);
  const logSet = useCallback(async (row) => {
    // client_id: made on the phone, unique in the DB (audit H8), so a set sent twice on a weak signal is saved once
    const full = { user_id: user.id, client_id: uuid(), ...row, created_at: new Date().toISOString() };
    const temp = { ...full, id: 'tmp' + Math.random() };
    setLogs((l) => [temp, ...l]);
    await send({ t: 'ins', table: 'set_logs', row: full });
    return temp;
  }, [user, send]);
  // Change a set already saved (reps / weight / feel edited on the rest screen). A set is found by session + exercise + set number.
  const updSet = useCallback(async (key, patch) => {
    const match = { session_id: key.session_id, exercise_id: key.exercise_id, set_no: key.set_no };
    setLogs((l) => l.map((x) => (x.session_id === match.session_id && x.exercise_id === match.exercise_id && x.set_no === match.set_no ? { ...x, ...patch } : x)));
    await send({ t: 'upd', table: 'set_logs', row: patch, match });
  }, [send]);
  // Undo a set just saved (workout screen, 5 s after Done)
  const delSet = useCallback(async (key) => {
    const match = { session_id: key.session_id, exercise_id: key.exercise_id, set_no: key.set_no };
    setLogs((l) => l.filter((x) => !(x.session_id === match.session_id && x.exercise_id === match.exercise_id && x.set_no === match.set_no)));
    await send({ t: 'del', table: 'set_logs', match });
  }, [send]);
  // Save where a running workout is (state, time, skipped), so it can be continued later or on another phone
  const updSession = useCallback(async (sid, patch) => {
    setSessions((s) => s.map((x) => (x.id === sid ? { ...x, ...patch } : x)));
    await send({ t: 'upd', table: 'sessions', row: patch, key: 'id', val: sid });
  }, [send]);
  // extra = { status: 'done' | 'partial', active_sec, skipped, state }
  const finishSession = useCallback(async (sid, pid, extra = {}) => {
    const order = ['A', 'B', 'C']; const now = new Date().toISOString();
    const row = { finished_at: now, status: 'done', ...extra };
    setSessions((s) => s.map((x) => (x.id === sid ? { ...x, ...row } : x)));
    if (user) { const live = LS.get(liveKey(user.id), null); if (live?.sid === sid) localStorage.removeItem(liveKey(user.id)); }
    await send({ t: 'upd', table: 'sessions', row, key: 'id', val: sid });
    if (!order.includes(pid)) return; // focus and custom plans follow the calendar, not next_plan
    const nextPlan = order[(order.indexOf(pid) + 1) % 3];
    setProfile((p) => ({ ...p, next_plan: nextPlan }));
    await send({ t: 'upd', table: 'profiles', row: { next_plan: nextPlan, updated_at: now }, key: 'user_id', val: user.id });
  }, [user, send]);

  // Delete a workout from history (Plan calendar > day > Delete). Every number in the app is worked out from
  // `sessions` + `logs` (calendar ticks, Today's plan rotation, 48 h muscle rest, weekly cardio, next weights,
  // progress chart), so removing the rows here and in the DB removes the workout from all of them at once.
  // The DB deletes go through the same ordered offline queue, after any insert of the same rows still waiting.
  const fixNextPlan = useCallback((left) => {
    const abc = ['A', 'B', 'C'];
    const last = left.filter((x) => x.finished_at && abc.includes(x.plan_key)).sort((a, b) => new Date(b.finished_at) - new Date(a.finished_at))[0];
    const nextPlan = last ? abc[(abc.indexOf(last.plan_key) + 1) % 3] : 'A';
    if (profile && profile.next_plan === nextPlan) return;
    setProfile((p) => (p ? { ...p, next_plan: nextPlan } : p));
    send({ t: 'upd', table: 'profiles', row: { next_plan: nextPlan, updated_at: new Date().toISOString() }, key: 'user_id', val: user.id });
  }, [profile, user, send]);
  const deleteSession = useCallback(async (sid) => {
    const left = sessions.filter((x) => x.id !== sid);
    setSessions(left); setLogs((l) => l.filter((x) => x.session_id !== sid));
    const a = await send({ t: 'del', table: 'set_logs', match: { session_id: sid } });
    const b = await send({ t: 'del', table: 'sessions', match: { id: sid } });
    fixNextPlan(left);
    if (a?.error || b?.error) throw a?.error || b?.error;
  }, [sessions, send, fixNextPlan]);
  // One exercise of a workout. If it was the workout's last exercise, the whole workout goes (an empty
  // finished workout would still tick the calendar and move the rotation).
  const deleteExercise = useCallback(async (sid, exId) => {
    if (!logs.some((x) => x.session_id === sid && x.exercise_id !== exId)) return deleteSession(sid);
    setLogs((l) => l.filter((x) => !(x.session_id === sid && x.exercise_id === exId)));
    const r = await send({ t: 'del', table: 'set_logs', match: { session_id: sid, exercise_id: exId } });
    if (r?.error) throw r.error;
  }, [logs, send, deleteSession]);

  // Add a workout done on an earlier day (Plan calendar > past day > Add what I did). The session and its sets get
  // that day's time, so the calendar tick, 48 h muscle rest, Today's plan rotation, next weights and cardio minutes
  // all count it like a workout done in the app. entries = [{ id, sets: [{ weight_kg, reps, sec }] }].
  // state.logged marks it as added later (no new DB column needed).
  const logPast = useCallback(async (dateKey, pid, entries) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const isToday = dateKey === ymd(new Date());
    const at0 = isToday ? new Date(Date.now() - 60000 * Math.max(10, entries.length * 6)) : new Date(y, m - 1, d, 18, 0, 0);
    const sid = uuid(); let k = 0;
    const rows = entries.flatMap((en) => en.sets.map((st, i) => ({ user_id: user.id, client_id: uuid(), session_id: sid, exercise_id: en.id, set_no: i + 1,
      weight_kg: Number(st.weight_kg) || 0, reps: Number(st.reps) || 0, target_reps: Number(st.reps) || 0, ...(st.sec != null ? { sec: st.sec } : {}),
      created_at: new Date(at0.getTime() + 60000 * (++k)).toISOString() })));
    const fin = new Date(at0.getTime() + 60000 * (k + 1)).toISOString();
    const sess = { id: sid, user_id: user.id, plan_key: pid, started_at: at0.toISOString(), finished_at: fin, status: 'done', state: { logged: true }, skipped: [] };
    setSessions((x) => [{ ...sess, active_sec: 0 }, ...x]);
    setLogs((l) => [...rows.map((r) => ({ ...r, id: 'tmp' + Math.random() })), ...l]);
    await send({ t: 'ins', table: 'sessions', row: sess });
    for (const r of rows) await send({ t: 'ins', table: 'set_logs', row: r }); // eslint-disable-line no-await-in-loop
    if (['A', 'B', 'C'].includes(pid)) fixNextPlan([sess, ...sessions]);
    return sid;
  }, [user, send, sessions, fixNextPlan]);

  // Profile photo: prefs.photo = 'own' (uploaded) | 'none' (initial letter) | unset = Google photo
  const photo = prefs.photo === 'none' ? null : prefs.photo === 'own' ? ownPhoto : user?.image || null;
  const googlePhoto = user?.image || null;
  const savePhoto = useCallback(async (img) => {
    const { error } = await db.from('avatars').upsert({ user_id: user.id, img, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) throw error;
    setOwnPhoto(img); await setPrefs({ photo: 'own' });
  }, [user, setPrefs]);
  // to = 'google' (back to the Google photo) or 'none' (no photo). The uploaded photo is deleted either way.
  const removePhoto = useCallback(async (to) => {
    if (ownPhoto) { const { error } = await db.from('avatars').delete().eq('user_id', user.id); if (error) throw error; }
    setOwnPhoto(null); await setPrefs({ photo: to });
  }, [user, ownPhoto, setPrefs]);

  // Sign out: this person's settings and the saved offline copy leave the phone (language and theme stay)
  const signOut = useCallback(async () => { try { await db.auth.signOut(); } catch {}
    try { const k = prefsRef.current; LS.set('ng_prefs', { lang: k.lang, theme: k.theme }); localStorage.removeItem('ng_prefs_uid'); localStorage.removeItem('ng_user'); if (user) localStorage.removeItem('ng_snap_' + user.id); } catch {} setUser(null); setProfile(null); setLogs([]); setSessions([]); setRoutines({}); setOwnPhoto(null); go('home'); }, [go, user]);
  // Delete account: send any offline sets first, then the DB function erases the login and all the person's data
  // (profile, workouts, sets, lists, photo; db/2026-12-17-erase-and-age.sql, DPDP Act 2023 s.12). Throws if it fails.
  // The copies on this phone go too.
  const deleteAccount = useCallback(async () => {
    await flush();
    if (qKey && LS.get(qKey, []).length) throw new Error('offline');
    const { error } = await db.rpc('delete_my_account');
    if (error) throw error;
    if (qKey) localStorage.removeItem(qKey);
    try { Object.keys(localStorage).filter((k) => k.startsWith('ng_') && (k === 'ng_prefs' || k.includes(user.id))).forEach((k) => localStorage.removeItem(k)); } catch {}
    await signOut();
  }, [flush, qKey, signOut, user]);

  const value = { avoided, limits, route, go, user, setUser, profile, saveProfile, cat: catX, exById, recentAreas, planBlock, dayLeft, cardioWeek, easyFor, machineById, routines, planOrder, workoutItems, saveRoutine, resetRoutine, customLists, saveList, deleteList,
    logs, sessions, finished, month: monthX, guide, ctx, split, comeback, levelUp, cardioGoal: cardioGoal(ctx, bmi), setsOf, todayPlan, startSession, logSet, updSet, delSet, updSession, finishSession, openSession, queued, deleteSession, deleteExercise, logPast, prefs, setPrefs, lang, theme, t, bmi, needsFinisher, signOut, deleteAccount, reload: loadAll, loadError, style, photo, googlePhoto, savePhoto, removePhoto };
  if (import.meta.env.DEV) window.__ng = value; // local dev only: lets the test script read the live numbers
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
