import { createClient } from '@neon/neon-js';
export const DB_URL = 'https://ep-aged-forest-bilniuna.c-5.ap-southeast-1.aws.neon.tech/neondb';

// Local preview only (localhost + ?demo): a fake signed-in user with no database calls.
const demo = typeof location !== 'undefined' && location.hostname === 'localhost' && new URLSearchParams(location.search).has('demo');
function mockDb() {
  const q = new URLSearchParams(location.search);
  let profile = q.has('new') ? null : { user_id: 'demo', name: 'Niladri Das', sex: 'male', age: 29, height_cm: 170, weight_kg: 76, goal: 'fat', rest_sec: 90, next_plan: 'A', prefs: {}, days_per_week: Number(q.get('days') || 3), plan_start: '2026-12-07' };
  const chain = (table) => {
    const res = { data: table === 'profiles' ? profile : null, error: null };
    // upsert(row) on profiles keeps the row, so the demo can finish onboarding
    const p = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? (r) => r(res) : k === 'upsert' && table === 'profiles' ? (row) => { profile = { ...profile, ...row }; res.data = profile; return p; } : () => p), apply: () => p });
    return p;
  };
  return { from: chain, auth: { getSession: async () => ({ data: { user: { id: 'demo', email: 'demo@neegym.app', name: 'Niladri Das' } } }), signOut: async () => {}, signIn: {}, signUp: {} } };
}
export const db = demo ? mockDb() : createClient(DB_URL);
