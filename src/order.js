// Exercise order safety, based on ACSM guidance: warm up first, large multi-joint exercises before
// small single-joint ones that tire the same muscles (a small lift's helper muscle counts when it is the big lift's main muscle), and core work after heavy compound lifts.
const isIso = (e) => e && !e.compound && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'core';
const isCore = (e) => e && e.group === 'core';
const isCardio = (e) => e && (e.group === 'cardio' || e.group === 'warmup'); // warm-ups (walk, bike, arm warm-up) go first
const overlap = (a, b) => a.filter((m) => b.includes(m));

// All rule breaks in an order. Each: { kind, a (too early), b (should come first), muscle }
export function conflicts(ids, exById) {
  const out = [];
  ids.forEach((id, i) => {
    const e = exById[id];
    if (isCardio(e) && i > 0 && ids.slice(0, i).some((x) => !isCardio(exById[x]))) out.push({ kind: 'warmup', a: ids[0], b: id });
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
