import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

function useHashRoute() {
  const read = () => (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => setR(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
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
  const [prefs, setPrefsState] = useState(() => LS.get('ng_prefs', { lang: 'bn', theme: 'dark', restMode: 'auto', sound: true, voice: true }));

  const lang = prefs.lang, theme = prefs.theme;
  const t = useMemo(() => tr(lang), [lang]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = theme === 'dark' ? '#0c0d10' : '#f5f6f8'; }, [theme, lang]);

  const setPrefs = useCallback(async (patch) => {
    setPrefsState((p) => { const n = { ...p, ...patch }; LS.set('ng_prefs', n); return n; });
    if (user) { const n = { ...prefs, ...patch }; await db.from('profiles').update({ prefs: n, lang: n.lang, theme: n.theme, updated_at: new Date().toISOString() }).eq('user_id', user.id); }
  }, [user, prefs]);

  // Session check
  useEffect(() => {
    (async () => {
      try { const { data } = await db.auth.getSession(); setUser(data?.user || null); } catch { setUser(null); }
    })();
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [p, m, e, pl, r, s, l] = await Promise.all([
      db.from('profiles').select('*').eq('user_id', user.id).maybeSingle(),
      db.from('machines').select('id,data,sort').eq('active', true).order('sort'),
      db.from('exercises').select('id,data,sort').eq('active', true).order('sort'),
      db.from('plans').select('id,data,sort').eq('active', true).order('sort'),
      db.from('routines').select('*'),
      db.from('sessions').select('*').order('started_at', { ascending: false }).limit(120),
      db.from('set_logs').select('*').order('created_at', { ascending: false }).limit(3000),
    ]);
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

  const saveRoutine = useCallback(async (pid, order) => {
    setRoutines((r) => ({ ...r, [pid]: order }));
    await db.from('routines').upsert({ user_id: user.id, plan_key: pid, exercise_order: order, updated_at: new Date().toISOString() }, { onConflict: 'user_id,plan_key' });
  }, [user]);
  const resetRoutine = useCallback(async (pid) => {
    setRoutines((r) => { const n = { ...r }; delete n[pid]; return n; });
    await db.from('routines').delete().eq('plan_key', pid).eq('user_id', user.id);
  }, [user]);

  const startSession = useCallback(async (pid) => {
    const { data, error } = await db.from('sessions').insert({ user_id: user.id, plan_key: pid }).select().single();
    if (error || !data) throw error || new Error('no session'); setSessions((s) => [data, ...s]); return data;
  }, [user]);
  const logSet = useCallback(async (row) => {
    const full = { user_id: user.id, ...row };
    const temp = { ...full, id: 'tmp' + Math.random(), created_at: new Date().toISOString() };
    setLogs((l) => [temp, ...l]);
    const { data, error } = await db.from('set_logs').insert(full).select().single();
    if (error) { const q = LS.get('ng_queue', []); q.push(full); LS.set('ng_queue', q); return temp; }
    setLogs((l) => l.map((x) => (x.id === temp.id ? data : x))); return data;
  }, [user]);
  const finishSession = useCallback(async (sid, pid) => {
    const order = ['A', 'B', 'C']; const now = new Date().toISOString();
    await db.from('sessions').update({ finished_at: now }).eq('id', sid);
    setSessions((s) => s.map((x) => (x.id === sid ? { ...x, finished_at: now } : x)));
    if (!order.includes(pid)) return; // focus plans follow the calendar, not next_plan
    const nextPlan = order[(order.indexOf(pid) + 1) % 3];
    await db.from('profiles').update({ next_plan: nextPlan, updated_at: now }).eq('user_id', user.id);
    setProfile((p) => ({ ...p, next_plan: nextPlan }));
  }, [user]);

  // Retry sets that failed to save while offline
  useEffect(() => { if (!user) return; const q = LS.get('ng_queue', []); if (!q.length) return; db.from('set_logs').insert(q).then(({ error }) => { if (!error) LS.set('ng_queue', []); }); }, [user]);

  const signOut = useCallback(async () => { try { await db.auth.signOut(); } catch {} setUser(null); setProfile(null); go('home'); }, [go]);

  const value = { route, go, user, setUser, profile, saveProfile, cat, exById, machineById, routines, planOrder, workoutItems, saveRoutine, resetRoutine,
    logs, sessions, finished, month, style, setsOf, todayPlan, startSession, logSet, finishSession, prefs, setPrefs, lang, theme, t, bmi, needsFinisher, signOut, reload: loadAll };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
