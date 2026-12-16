// Exercise order safety, based on ACSM guidance: warm up first, large multi-joint exercises before
// small single-joint ones that tire the same muscles (a small lift's helper muscle counts when it is the big lift's main muscle), and core work after heavy compound lifts.
const isIso = (e) => e && !e.compound && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'core' && e.group !== 'cooldown';
const isCore = (e) => e && e.group === 'core';
const isCardio = (e) => e && (e.group === 'cardio' || e.group === 'warmup'); // warm-ups (walk, bike, arm warm-up) go first
const overlap = (a, b) => a.filter((m) => b.includes(m));

// All rule breaks in an order. Each: { kind, a (too early), b (should come first), muscle }
export function conflicts(ids, exById) {
  const out = [];
  ids.forEach((id, i) => {
    const e = exById[id];
    if (isCardio(e) && i > 0 && ids.slice(0, i).some((x) => !isCardio(exById[x]))) out.push({ kind: e.body ? 'free' : 'warmup', a: ids[0], b: id });
  });
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = exById[ids[i]], b = exById[ids[j]]; if (!a || !b || !b.compound) continue;
    if (isCore(a)) { out.push({ kind: 'core', a: a.id, b: b.id }); continue; }
    if (isIso(a)) { const m = [...overlap(a.primary, [...b.primary, ...b.secondary]), ...overlap(a.secondary, b.primary)]; if (m.length) out.push({ kind: 'fatigue', a: a.id, b: b.id, muscle: m[0] }); }
  }
  return out;
}
const key = (c) => `${c.kind}:${c.a}:${c.b}`;
// Breaks that the new order adds compared with the old one
export function newConflicts(oldIds, newIds, exById) {
  const before = new Set(conflicts(oldIds, exById).map(key));
  return conflicts(newIds, exById).filter((c) => !before.has(key(c)));
}
// Exercises after `pos` that could be moved up to `pos` without breaking a rule
export function safeSwaps(ids, pos, exById) {
  return ids.slice(pos + 1).filter((id) => {
    const n = [...ids]; n.splice(n.indexOf(id), 1); n.splice(pos, 0, id);
    return newConflicts(ids, n, exById).length === 0;
  });
}
export function explain(c, exById, t, lang, MUSCLES) {
  const nm = (id) => exById[id]?.name?.[lang] || id;
  const m = c.muscle ? (MUSCLES[c.muscle]?.[lang] || c.muscle) : '';
  return t('c_' + c.kind).replaceAll('{a}', nm(c.a)).replaceAll('{b}', nm(c.b)).replaceAll('{m}', m);
}
export function buzz(pattern) { try { navigator.vibrate && navigator.vibrate(pattern); } catch {} }

// Standard order (NSCA / ACSM 2026): cardio warm-up first, then warm-up drills, big multi-joint lifts
// (legs, back, chest, shoulders) before single-joint ones (large muscles before small), core last.
const GRANK = { legs: 0, back: 1, chest: 2, shoulders: 3, arms: 4 };
// Free-hand warm-up moves (push-up, body-weight squat) come after the cardio and arm warm-up, before every machine.
// Cool-down stretches always come last.
const rankOf = (e) => (!e ? 99 : e.group === 'cooldown' ? 60 : isCardio(e) ? (e.group === 'warmup' ? (e.body ? 2 : 1) : 0) : isCore(e) ? 40 : (e.compound ? 10 : 20) + (GRANK[e.group] ?? 5));
export function stdOrder(ids, exById) {
  return ids.map((id, i) => [id, i]).sort((a, b) => rankOf(exById[a[0]]) - rankOf(exById[b[0]]) || a[1] - b[1]).map(([id]) => id);
}
// Where a newly added exercise goes: its standard place in the current list (after others of the same rank)
export function insertStd(ids, id, exById) {
  const r = rankOf(exById[id]); const at = ids.findIndex((x) => rankOf(exById[x]) > r);
  return at < 0 ? [...ids, id] : [...ids.slice(0, at), id, ...ids.slice(at)];
}

// One rule for every list (As per Standard, On Focus, My Own): a cardio warm-up first (NSCA: 5-10 min general
// warm-up), then free-hand moves like the session's big lifts (specific warm-up), then the machines.
// Body-weight squat before leg lifts, push-up before chest or shoulder presses. Added only when missing.
export function warmFirst(ids, exById) {
  const ex = ids.map((id) => exById[id]).filter(Boolean);
  const lifts = ex.filter((e) => !isCardio(e) && !isCore(e) && e.type !== 'cardio' && e.group !== 'cooldown');
  if (!lifts.length) return ids;
  let out = [...ids];
  const add = (id) => { if (exById[id] && !out.includes(id)) out = insertStd(out, id, exById); };
  if (!ex.some((e) => e.group === 'cardio')) add('treadmill_walk');
  // Free-hand moves that match the day's lifts. Glute bridge before hip lifts (hip thrust, RDL, leg curl), Y-T-W before
  // rows and pulldowns, calf raise before calf work, reverse lunge before single-leg lifts. At most 3 are added (the
  // ones for the earliest lifts), so the warm-up stays about 5-10 minutes (NSCA).
  const pm = (e, m) => (e.primary || []).includes(m);
  const RULES = [
    ['bw_squat', (e) => e.compound && e.group === 'legs'],
    ['glute_bridge', (e) => e.group === 'legs' && (pm(e, 'hamstrings') || pm(e, 'glutes')) && !pm(e, 'quads')],
    ['reverse_lunge', (e) => /split_squat|bulgarian|lunge/.test(e.id)],
    ['push_up', (e) => e.compound && (e.group === 'chest' || e.group === 'shoulders')],
    ['prone_ytw', (e) => e.group === 'back' && e.compound],
    ['bw_calf_raise', (e) => pm(e, 'calves')],
  ];
  const have = new Set(ex.filter((e) => e.body && e.group === 'warmup').map((e) => e.id));
  RULES.map(([id, f], k) => [id, lifts.findIndex(f), k]).filter(([id, at]) => at >= 0 && !have.has(id))
    .sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, Math.max(0, 3 - have.size)).forEach(([id]) => add(id));
  return out;
}

// "Machine busy": the same muscles on another machine. Same group and the same kind of lift (compound or not),
// at least one main muscle shared, a different machine, not already in today's list. Best match first.
export function altsFor(ex, exById, exclude = [], maxLevel = 2, n = 3) {
  if (!ex || ['cardio', 'warmup', 'cooldown'].includes(ex.group) || ex.body) return [];
  const pm = new Set(ex.primary || []); const skip = new Set(exclude);
  return Object.values(exById)
    .filter((e) => e && !e.retired && !e.body && e.id !== ex.id && !skip.has(e.id) && e.group === ex.group && !!e.compound === !!ex.compound
      && e.machine !== ex.machine && (e.level || 1) <= maxLevel && (e.primary || []).some((m) => pm.has(m)))
    .map((e) => ({ e, s: (e.primary || []).filter((m) => pm.has(m)).length * 2 - (e.level || 1) - (e.side ? 1 : 0) }))
    .sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.e);
}
