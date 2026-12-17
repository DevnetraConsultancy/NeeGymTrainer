import { createClient } from '@neon/neon-js';
export const DB_URL = 'https://ep-aged-forest-bilniuna.c-5.ap-southeast-1.aws.neon.tech/neondb';

// Local preview only (localhost + ?demo): a fake signed-in user with no database calls.
const demo = typeof location !== 'undefined' && location.hostname === 'localhost' && new URLSearchParams(location.search).has('demo');
function mockDb() {
  const q = new URLSearchParams(location.search);
  let profile = q.has('new') ? null : { user_id: 'demo', name: 'Niladri Das', sex: 'male', age: 29, height_cm: 170, weight_kg: 76, goal: 'fat', rest_sec: 90, next_plan: 'A', prefs: {}, days_per_week: Number(q.get('days') || 3), plan_start: '2026-12-07' };
  // Test knobs: &age= &w= (kg) &level=beg|int|adv &gap=<days since a finished workout A with 60 kg leg press>
  if (profile) { if (q.get('age')) profile.age = Number(q.get('age')); if (q.get('w')) profile.weight_kg = Number(q.get('w')); if (q.get('level')) profile.prefs = { level: q.get('level') }; }
  const g = Number(q.get('gap') || 0); const at = new Date(Date.now() - g * 86400000).toISOString();
  const seed = g ? { sessions: [{ id: 'g1', user_id: 'demo', plan_key: 'A', started_at: at, finished_at: at }], set_logs: [1, 2, 3].map((n) => ({ id: 'l' + n, user_id: 'demo', session_id: 'g1', exercise_id: 'leg_press', set_no: n, weight_kg: 60, reps: 15, created_at: at })) } : {};
  // &hist: test history for the Plan calendar's day history + delete. Leg press at the top of its range on 2 days
  // (so the next weight goes up), a test Full body A yesterday (blocks legs for 48 h) and a cardio-only On Focus today.
  if (q.has('hist')) {
    const d = (n, h = 9) => { const x = new Date(); x.setDate(x.getDate() - n); x.setHours(h, 0, 0, 0); return x.toISOString(); };
    const ses = (id, plan, n, fin = true) => ({ id, user_id: 'demo', plan_key: plan, started_at: d(n), finished_at: fin ? d(n, 10) : null });
    const set = (sid, ex, no, w, r, n) => ({ id: sid + ex + no, user_id: 'demo', session_id: sid, exercise_id: ex, set_no: no, weight_kg: w, reps: r, target_reps: r, created_at: d(n) });
    seed.sessions = [ses('h3', 'F_CA', 0), ses('h2', 'A', 1), ses('h1', 'A', 3)];
    seed.set_logs = [set('h3', 'treadmill_walk', 1, 0, 20, 0), set('h2', 'treadmill_walk', 1, 0, 10, 1), set('h2', 'leg_press', 1, 60, 15, 1), set('h2', 'leg_press', 2, 60, 15, 1), set('h2', 'lat_pulldown', 1, 30, 12, 1),
      set('h1', 'leg_press', 1, 60, 15, 3), set('h1', 'leg_press', 2, 60, 15, 3)];
  }
  // &streak=N: a finished split workout on each of the last N days (tests the 6-days-in-a-row rest); &flex = Flex days
  const sk = Number(q.get('streak') || 0);
  if (sk && profile) {
    const keys = ['PU', 'PL', 'LG', 'PU2', 'PL2', 'LG2']; const lift = { PU: 'db_bench_press', PL: 'lat_pulldown', LG: 'leg_press', PU2: 'shoulder_press', PL2: 'tbar_row', LG2: 'hip_thrust' };
    seed.sessions = []; seed.set_logs = [];
    for (let d = sk; d >= 1; d--) { const at2 = new Date(Date.now() - d * 86400000).toISOString(); const k = keys[(sk - d) % 6]; seed.sessions.push({ id: 's' + d, user_id: 'demo', plan_key: k, started_at: at2, finished_at: at2 }); seed.set_logs.push({ id: 'k' + d, user_id: 'demo', session_id: 's' + d, exercise_id: lift[k], set_no: 1, weight_kg: 20, reps: 10, created_at: at2 }); }
    seed.sessions.reverse(); seed.set_logs.reverse();
  }
  // &today=A: Full body A finished today (3 sets of each lift); &today=legs: 10 hard sets for every leg muscle today
  // (tests On Focus / My Own after another workout on the same day: sets left per muscle, day cap 10)
  const td = q.get('today');
  if (td && profile) {
    const now = new Date(); now.setMinutes(now.getMinutes() - 30); const at3 = now.toISOString();
    const lifts = td === 'legs' ? [['leg_press', 5], ['leg_extension', 5], ['hip_thrust', 5], ['leg_curl', 5], ['db_rdl', 5], ['calf_raise', 10]] : [['leg_press', 3], ['lat_pulldown', 3], ['shoulder_press', 3], ['pec_fly', 3], ['leg_curl', 3], ['rope_pushdown', 3]];
    seed.sessions = [...(seed.sessions || []), { id: 'td', user_id: 'demo', plan_key: td === 'legs' ? 'LG' : 'A', started_at: at3, finished_at: at3 }];
    seed.routines = [{ user_id: 'demo', plan_key: 'CU_demo', exercise_order: ['bike', 'leg_press', 'leg_extension', 'cable_curl', 'calf_raise'] }];
    profile.prefs = { ...profile.prefs, customLists: [{ id: 'CU_demo', name: 'My legs + arms' }] };
    seed.set_logs = [...(seed.set_logs || []), ...lifts.flatMap(([ex, n]) => Array.from({ length: n }, (_, k) => ({ id: 'td' + ex + k, user_id: 'demo', session_id: 'td', exercise_id: ex, set_no: k + 1, weight_kg: 20, reps: 12, target_reps: 12, created_at: at3 })))];
  }
  if (profile && q.has('flex')) profile.prefs = { ...profile.prefs, dayMode: 'flex' };
  // &keep: workouts saved in the demo stay after a reload (to test Continue unfinished workout)
  const keep = q.has('keep');
  if (keep) { try { const k = JSON.parse(localStorage.getItem('ng_demo_db') || '{}'); ['sessions', 'set_logs'].forEach((t) => { if (k[t]) seed[t] = [...(seed[t] || []), ...k[t]]; }); } catch {} }
  const save = () => { if (keep) localStorage.setItem('ng_demo_db', JSON.stringify({ sessions: seed.sessions || [], set_logs: seed.set_logs || [] })); };
  const chain = (table) => {
    const res = { data: table === 'profiles' ? profile : seed[table] || null, error: null };
    if (keep && (table === 'sessions' || table === 'set_logs')) {
      const eqs = []; let op = null, row = null;
      const run = () => { const rows = seed[table] || (seed[table] = []);
        if (op === 'ins') rows.push({ id: 'x' + Math.random(), ...row });
        if (op === 'upd') rows.forEach((r, i) => { if (eqs.every(([k, v]) => r[k] === v)) rows[i] = { ...r, ...row }; });
        if (op === 'del') seed[table] = rows.filter((r) => !eqs.every(([k, v]) => r[k] === v));
        save(); return { data: op ? null : [...(seed[table] || [])].sort((a, b) => String(b.started_at || b.created_at).localeCompare(String(a.started_at || a.created_at))), error: null }; };
      const k2 = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? (r) => r(run()) : k === 'insert' ? (x) => { op = 'ins'; row = x; return k2; } : k === 'update' ? (x) => { op = 'upd'; row = x; return k2; } : k === 'delete' ? () => { op = 'del'; return k2; } : k === 'eq' ? (a, v) => { eqs.push([a, v]); return k2; } : () => k2), apply: () => k2 });
      return k2;
    }
    // upsert(row) on profiles keeps the row, so the demo can finish onboarding
    const p = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? (r) => r(res) : k === 'upsert' && table === 'profiles' ? (row) => { profile = { ...profile, ...row }; res.data = profile; return p; } : () => p), apply: () => p });
    return p;
  };
  return { from: chain, auth: { getSession: async () => ({ data: { user: { id: 'demo', email: 'demo@neegym.app', name: 'Niladri Das' } } }), signOut: async () => {}, signIn: {}, signUp: {} } };
}
export const db = demo ? mockDb() : createClient(DB_URL);
