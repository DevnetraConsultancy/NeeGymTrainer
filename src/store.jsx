import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { db } from './neon.js';
import { MACHINES, EXERCISES, PLANS } from './catalog.js';
import { tr } from './i18n.js';
import { bmiOf } from './progress.js';
import { buildMonth, setsFor } from './schedule.js';

const Ctx = createContext(null);
// DB plans win; built-in plans the DB does not have yet (e.g. new focus plans) are added after them.
const mergePlans = (db) => [...db, ...PLANS.filter((p) => !db.some((d) => d.id === p.id))];
export const useApp = () => useContext(Ctx);
const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const uuid = () => (crypto?.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
// A Postgres error (5-character SQLSTATE such as 23505) will never succeed on retry, so the queued write is dropped.
// Network and PostgREST/auth errors (PGRST…) are kept and retried later.
const permanent = (err) => !!err?.code && /^[0-9A-Z]{5}$/.test(err.code) && !err.code.startsWith('PGRST');
// Finisher sets are saved with set_no from 100 so they don't count as the warm-up's history.
export const FINISHER_SET = 100;

// Counts in-app page changes so Back can stay inside the app
let navCount = 0;
export const canGoBack = () => navCount > 0;

function useHashRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => { navCount++; setR(read()); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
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
  const [prefs, setPrefsState] = useState(() => LS.get('ng_prefs', { lang: 'bn', theme: 'dark', restMode: 'auto', sound: true, voice: true }));
  const prefsRef = useRef(prefs); prefsRef.current = prefs;

  const lang = prefs.lang, theme = prefs.theme;
  const t = useMemo(() => tr(lang), [lang]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = theme === 'dark' ? '#0c0d10' : '#f5f6f8'; }, [theme, lang]);

  const setPrefs = useCallback(async (patch) => {
    // Use the latest prefs (a ref), so two quick changes don't overwrite each other in the database
    const n = { ...prefsRef.current, ...patch }; prefsRef.current = n;
    setPrefsState(n); LS.set('ng_prefs', n);
    if (user) { try { await db.from('profiles').update({ prefs: n, lang: n.lang, theme: n.theme, updated_at: new Date().toISOString() }).eq('user_id', user.id); } catch {} }
  }, [user]);

  // Session check
  useEffect(() => {
    (async () => {
      try { const { data } = await db.auth.getSession(); setUser(data?.user || null); } catch { setUser(null); }
    })();
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoadError(false);
    let res;
    try {
      res = await Promise.all([
      db.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
      db.from('machines').select('id,data,sort').eq('active', true).order('sort'),
      db.from('exercises').select('id,data,sort').eq('active', true).order('sort'),
      db.from('plans').select('id,data,sort').eq('active', true).order('sort'),
      db.from('routines').select('*'),
      db.from('sessions').select('*').order('started_at', { ascending: false }).limit(120),
      db.from('set_logs').select('*').order('created_at', { ascending: false }).limit(3000),
      ]);
    } catch { setLoadError(true); return; }
    const [p, m, e, pl, r, s, l] = res;
    // A failed profile request must not look like a new user (that would show the setup screen and overwrite the profile)
    if (p.error) { setLoadError(true); return; }
    if (p.data) { setProfile(p.data); if (p.data.prefs && Object.keys(p.data.prefs).length) { setPrefsState((x) => { const n = { ...x, ...p.data.prefs }; LS.set('ng_prefs', n); return n; }); } }
    else setProfile(false);
    if (m.data?.length && e.data?.length) setCat({ machines: m.data.map((x) => x.data), exercises: e.data.map((x) => x.data), plans: mergePlans(pl.data?.length ? pl.data.map((x) => x.data) : []) });
    if (r.data) setRoutines(Object.fromEntries(r.data.map((x) => [x.plan_key, x.exercise_order])));
    if (s.data) setSessions(s.data);
    if (l.data) setLogs(l.data);
  }, [user]);
  useEffect(() => { loadAll(); }, [loadAll]);

  const exById = useMemo(() => Object.fromEntries(cat.exercises.map((e) => [e.id, e])), [cat]);
  const machineById = useMemo(() => Object.fromEntries(cat.machines.map((m) => [m.id, m])), [cat]);
  const finished = useMemo(() => sessions.filter((s) => s && s.finished_at), [sessions]);
  const style = prefs.planStyle === 'focus' ? 'focus' : 'full';
  const month = useMemo(() => buildMonth(profile, finished, new Date(), style), [profile, finished, style]);
  const setsOf = useCallback((ex) => setsFor(ex, month.week, month.days, style), [month, style]);
  const todayPlan = month.todaySlot?.train ? month.todaySlot.plan : month.next?.plan || (style === 'focus' ? 'PU' : 'A');
  const bmi = profile ? bmiOf(Number(profile.height_cm), Number(profile.weight_kg)) : null;

  const planOrder = useCallback((pid) => {
    const plan = cat.plans.find((p) => p.id === pid); if (!plan) return [];
    const saved = (routines[pid] || []).filter((id) => plan.items.includes(id) && exById[id]);
    return [...saved, ...plan.items.filter((id) => !saved.includes(id) && exById[id])];
  }, [cat, routines, exById]);
  const needsFinisher = profile && (profile.goal === 'fat' || (bmi && bmi >= 25));
  const workoutItems = useCallback((pid) => {
    const items = planOrder(pid).map((id) => ({ id }));
    if (needsFinisher && exById.treadmill_walk) items.push({ id: 'treadmill_walk', finisher: true });
    return items;
  }, [planOrder, needsFinisher, exById]);

  const saveProfile = useCallback(async (patch) => {
    const row = { user_id: user.id, ...patch, prefs, lang, theme, updated_at: new Date().toISOString() };
    const { data, error } = await db.from('profiles').upsert(row, { onConflict: 'user_id' }).select().single();
    if (error) throw error; setProfile(data); return data;
  }, [user, prefs, lang, theme]);

  // Offline-safe writes: each user has an ordered queue in localStorage. Writes run in order
  // (a session before its sets), and the queue is retried on load and when the phone comes back online.
  const qKey = user ? 'ng_queue_' + user.id : null;
  const runOp = (op) => (op.t === 'upd' ? db.from(op.table).update(op.row).eq(op.key, op.val) : db.from(op.table).insert(op.row));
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
    } finally { flushing.current = false; }
  }, [qKey]); // eslint-disable-line
  const send = useCallback(async (op) => {
    if (LS.get(qKey, []).length) { const q = LS.get(qKey, []); q.push(op); LS.set(qKey, q); flush(); return { queued: true }; }
    let r; try { r = await runOp(op); } catch (err) { r = { error: err }; }
    if (r?.error && !permanent(r.error)) { const q = LS.get(qKey, []); q.push(op); LS.set(qKey, q); return { queued: true }; }
    return r;
  }, [qKey, flush]); // eslint-disable-line
  useEffect(() => {
    if (!qKey) return;
    // Old single-account queue (before per-user keys): move it over once
    const old = LS.get('ng_queue', null); if (old?.length) { LS.set(qKey, [...old.map((row) => ({ t: 'ins', table: 'set_logs', row })), ...LS.get(qKey, [])]); localStorage.removeItem('ng_queue'); }
    flush(); window.addEventListener('online', flush); return () => window.removeEventListener('online', flush);
  }, [qKey, flush]);

  const saveRoutine = useCallback(async (pid, order) => {
    setRoutines((r) => ({ ...r, [pid]: order }));
    await db.from('routines').upsert({ user_id: user.id, plan_key: pid, exercise_order: order, updated_at: new Date().toISOString() }, { onConflict: 'user_id,plan_key' });
  }, [user]);
  const resetRoutine = useCallback(async (pid) => {
    setRoutines((r) => { const n = { ...r }; delete n[pid]; return n; });
    await db.from('routines').delete().eq('plan_key', pid).eq('user_id', user.id);
  }, [user]);

  // The session id is made on the phone, so a workout works offline and the id is known at once (no double sessions on a double tap)
  const startSession = useCallback((pid) => {
    const row = { id: uuid(), user_id: user.id, plan_key: pid, started_at: new Date().toISOString() };
    setSessions((s) => [{ ...row, finished_at: null }, ...s]);
    send({ t: 'ins', table: 'sessions', row });
    return row.id;
  }, [user, send]);
  const logSet = useCallback(async (row) => {
    const full = { user_id: user.id, ...row, created_at: new Date().toISOString() };
    const temp = { ...full, id: 'tmp' + Math.random() };
    setLogs((l) => [temp, ...l]);
    await send({ t: 'ins', table: 'set_logs', row: full });
    return temp;
  }, [user, send]);
  const finishSession = useCallback(async (sid, pid) => {
    const order = ['A', 'B', 'C']; const now = new Date().toISOString();
    setSessions((s) => s.map((x) => (x.id === sid ? { ...x, finished_at: now } : x)));
    await send({ t: 'upd', table: 'sessions', row: { finished_at: now }, key: 'id', val: sid });
    if (!order.includes(pid)) return; // focus and custom plans follow the calendar, not next_plan
    const nextPlan = order[(order.indexOf(pid) + 1) % 3];
    setProfile((p) => ({ ...p, next_plan: nextPlan }));
    await send({ t: 'upd', table: 'profiles', row: { next_plan: nextPlan, updated_at: now }, key: 'user_id', val: user.id });
  }, [user, send]);

  const signOut = useCallback(async () => { try { await db.auth.signOut(); } catch {} setUser(null); setProfile(null); setLogs([]); setSessions([]); setRoutines({}); go('home'); }, [go]);

  const value = { route, go, user, setUser, profile, saveProfile, cat, exById, machineById, routines, planOrder, workoutItems, saveRoutine, resetRoutine,
    logs, sessions, finished, month, setsOf, todayPlan, startSession, logSet, finishSession, prefs, setPrefs, lang, theme, t, bmi, needsFinisher, signOut, reload: loadAll, loadError, style };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
