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
  // &streak=N: a finished split workout on each of the last N days (tests the 6-days-in-a-row rest); &flex = Flex days
  const sk = Number(q.get('streak') || 0);
  if (sk && profile) {
    const keys = ['PU', 'PL', 'LG', 'PU2', 'PL2', 'LG2']; const lift = { PU: 'db_bench_press', PL: 'lat_pulldown', LG: 'leg_press', PU2: 'shoulder_press', PL2: 'tbar_row', LG2: 'hip_thrust' };
    seed.sessions = []; seed.set_logs = [];
    for (let d = sk; d >= 1; d--) { const at2 = new Date(Date.now() - d * 86400000).toISOString(); const k = keys[(sk - d) % 6]; seed.sessions.push({ id: 's' + d, user_id: 'demo', plan_key: k, started_at: at2, finished_at: at2 }); seed.set_logs.push({ id: 'k' + d, user_id: 'demo', session_id: 's' + d, exercise_id: lift[k], set_no: 1, weight_kg: 20, reps: 10, created_at: at2 }); }
    seed.sessions.reverse(); seed.set_logs.reverse();
  }
  if (profile && q.has('flex')) profile.prefs = { ...profile.prefs, dayMode: 'flex' };
  const chain = (table) => {
    const res = { data: table === 'profiles' ? profile : seed[table] || null, error: null };
    // upsert(row) on profiles keeps the row, so the demo can finish onboarding
    const p = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? (r) => r(res) : k === 'upsert' && table === 'profiles' ? (row) => { profile = { ...profile, ...row }; res.data = profile; return p; } : () => p), apply: () => p });
    return p;
  };
  return { from: chain, auth: { getSession: async () => ({ data: { user: { id: 'demo', email: 'demo@neegym.app', name: 'Niladri Das' } } }), signOut: async () => {}, signIn: {}, signUp: {} } };
}
export const db = demo ? mockDb() : createClient(DB_URL);
