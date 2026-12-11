import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { db } from './neon.js';
import { MACHINES, EXERCISES, PLANS } from './catalog.js';
import { tr } from './i18n.js';
import { bmiOf } from './progress.js';
import { buildMonth, setsFor } from './schedule.js';
import { applyAccent, accentFor } from './theme.js';

const Ctx = createContext(null);
// DB plans win; built-in plans the DB does not have yet (e.g. new focus plans) are added after them.
const mergeById = (db, local) => [...db, ...local.filter((p) => !db.some((d) => d.id === p.id))];
const mergePlans = (db) => mergeById(db, PLANS);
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
  const [prefs, setPrefsState] = useState(() => ({ lang: 'bn', theme: 'dark', restMode: 'auto', sound: true, voice: true, workMode: 'manual', setSec: 45, warmup: true, ...LS.get('ng_prefs', {}) }));
  const prefsRef = useRef(prefs); prefsRef.current = prefs;

  const lang = prefs.lang, theme = prefs.theme;
  const t = useMemo(() => tr(lang), [lang]);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = theme === 'dark' ? '#000000' : '#f4f5f8'; }, [theme, lang]);
  useEffect(() => { applyAccent(accentFor(prefs, profile)); }, [prefs.accent, prefs.accentPicked, profile?.sex]);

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
      db.from('avatars').select('img').eq('user_id', user.id).maybeSingle(),
      ]);
    } catch { setLoadError(true); return; }
    const [p, m, e, pl, r, s, l, av] = res;
    setOwnPhoto(av?.data?.img || null);
    // A failed profile request must not look like a new user (that would show the setup screen and overwrite the profile)
    if (p.error) { setLoadError(true); return; }
    if (p.data) { setProfile(p.data); if (p.data.prefs && Object.keys(p.data.prefs).length) { setPrefsState((x) => { const n = { ...x, ...p.data.prefs }; LS.set('ng_prefs', n); return n; }); } }
    else setProfile(false);
    // Built-in exercises the DB does not have yet (new ones) are added too, so new plans work before the DB insert
    if (m.data?.length && e.data?.length) setCat({ machines: m.data.map((x) => x.data), exercises: mergeById(e.data.map((x) => x.data), EXERCISES), plans: mergePlans(pl.data?.length ? pl.data.map((x) => x.data) : []) });
    if (r.data) setRoutines(Object.fromEntries(r.data.map((x) => [x.plan_key, x.exercise_order])));
    if (s.data) setSessions(s.data);
    if (l.data) setLogs(l.data);
  }, [user]);
  useEffect(() => { loadAll(); }, [loadAll]);

  const exById0 = useMemo(() => Object.fromEntries(cat.exercises.map((e) => [e.id, e])), [cat]);
  // The user's own workout (Custom tile) is saved as the routine 'CUSTOM' and shown as one more plan
  const catX = useMemo(() => {
    const ids = (routines.CUSTOM || []).filter((id) => exById0[id]);
    if (!ids.length) return cat;
    return { ...cat, plans: [...cat.plans.filter((p) => p.id !== 'CUSTOM'), { id: 'CUSTOM', short: 'Cu', kind: 'custom', name: { en: prefs.customName || 'My workout', bn: prefs.customName || 'আমার ওয়ার্কআউট' }, items: ids }] };
  }, [cat, routines, exById0, prefs.customName]);
  const exById = exById0;
  const machineById = useMemo(() => Object.fromEntries(cat.machines.map((m) => [m.id, m])), [cat]);
  const finished = useMemo(() => sessions.filter((s) => s && s.finished_at), [sessions]);
  const style = prefs.planStyle === 'focus' ? 'focus' : 'full';
  const month = useMemo(() => buildMonth(profile, finished, new Date(), style, { mode: prefs.dayMode, customDays: prefs.customDays }), [profile, finished, style, prefs.dayMode, prefs.customDays]);
  const setsOf = useCallback((ex) => setsFor(ex, month.week, month.setsDays, style), [month, style]);
  const todayPlan = month.todaySlot?.train ? month.todaySlot.plan : month.next?.plan || (style === 'focus' ? 'PU' : 'A');
  const bmi = profile ? bmiOf(Number(profile.height_cm), Number(profile.weight_kg)) : null;

  const planOrder = useCallback((pid) => {
    const plan = catX.plans.find((p) => p.id === pid); if (!plan) return [];
    const saved = (routines[pid] || []).filter((id) => plan.items.includes(id) && exById[id]);
    return [...saved, ...plan.items.filter((id) => !saved.includes(id) && exById[id])];
  }, [catX, routines, exById]);
  const needsFinisher = profile && (profile.goal === 'fat' || (bmi && bmi >= 25));
  const workoutItems = useCallback((pid) => {
    const items = planOrder(pid).map((id) => ({ id }));
    // Arm warm-up before full body: after the cardio warm-up, before the first lift (McCrary 2015 review)
    if (['A', 'B', 'C'].includes(pid) && prefs.warmup !== false && exById.arm_warmup && !items.some((x) => x.id === 'arm_warmup')) {
      let at = 0; while (at < items.length && exById[items[at].id]?.group === 'cardio') at++;
      items.splice(at, 0, { id: 'arm_warmup' });
    }
    if (needsFinisher && exById.treadmill_walk) items.push({ id: 'treadmill_walk', finisher: true });
    return items;
  }, [planOrder, needsFinisher, exById, prefs.warmup]);

  // Body areas trained in the last 48 h (ACSM: rest a muscle group about 48 h between hard sessions)
  const recentAreas = useMemo(() => {
    const since = Date.now() - 48 * 3600 * 1000, out = new Set();
    logs.forEach((l) => { if (new Date(l.created_at).getTime() < since) return; const e = exById[l.exercise_id]; if (e && e.group !== 'cardio' && e.group !== 'warmup') out.add(e.group); });
    return out;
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

  const signOut = useCallback(async () => { try { await db.auth.signOut(); } catch {} setUser(null); setProfile(null); setLogs([]); setSessions([]); setRoutines({}); setOwnPhoto(null); go('home'); }, [go]);
  // Delete account: send any offline sets first, then the DB function removes the login only;
  // profile and workout data stay in the DB (owner's choice, db/2026-12-11-delete-account.sql). Throws if it fails.
  const deleteAccount = useCallback(async () => {
    await flush();
    if (qKey && LS.get(qKey, []).length) throw new Error('offline');
    const { error } = await db.rpc('delete_my_account');
    if (error) throw error;
    if (qKey) localStorage.removeItem(qKey);
    await signOut();
  }, [flush, qKey, signOut]);

  const value = { route, go, user, setUser, profile, saveProfile, cat: catX, exById, recentAreas, machineById, routines, planOrder, workoutItems, saveRoutine, resetRoutine,
    logs, sessions, finished, month, setsOf, todayPlan, startSession, logSet, finishSession, prefs, setPrefs, lang, theme, t, bmi, needsFinisher, signOut, deleteAccount, reload: loadAll, loadError, style, photo, googlePhoto, savePhoto, removePhoto };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
