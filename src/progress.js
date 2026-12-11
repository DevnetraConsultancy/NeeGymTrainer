// Double progression. Works out today's target for one exercise from its past sets.
const round = (w, step) => (step ? Math.max(0, Math.round(w / step) * step) : w);

export function groupSessions(logs) {
  // logs newest first -> [{session_id, sets:[...]}] newest first
  const map = new Map();
  for (const l of logs) { if (!map.has(l.session_id)) map.set(l.session_id, []); map.get(l.session_id).push(l); }
  return [...map.entries()].map(([id, sets]) => ({ id, sets: sets.sort((a, b) => a.set_no - b.set_no) }));
}

export function recommend(ex, logs = [], setsCount) {
  const rx = ex.rx; const [min, max] = rx.reps;
  const sets = setsCount || (ex.type === 'cardio' ? 1 : rx.sets);
  // Finisher sets (set_no >= 100) are a separate 10-minute block, not this exercise's own history
  const hist = groupSessions(logs.filter((l) => !(l.set_no >= 100)));
  const base = { sets, min, max };
  if (!hist.length) {
    if (ex.type === 'time') return { ...base, weight: 0, reps: min, reason: 'r_first' };
    if (ex.type === 'cardio') return { ...base, weight: 0, reps: min, reason: 'r_first' };
    return { ...base, weight: null, reps: min, reason: 'r_first' };
  }
  const last = hist[0].sets, prev = hist[1]?.sets;
  const lastW = Math.max(...last.map((s) => Number(s.weight_kg) || 0));
  const lastReps = last.map((s) => s.reps);
  const lastInfo = { weight: lastW, reps: lastReps };
  if (ex.type === 'cardio') {
    const done = Math.max(...lastReps);
    return { ...base, weight: lastW, reps: Math.min(done + 1, max), reason: done < max ? 'r_cardio_up' : 'r_repeat', last: lastInfo };
  }
  if (ex.type === 'time') {
    const tgt = last[0].target_reps || min; const held = last.every((s) => s.reps >= tgt);
    return { ...base, weight: 0, reps: held ? Math.min(tgt + 5, 120) : tgt, reason: held ? 'r_time_up' : 'r_repeat', last: lastInfo };
  }
  // Weight goes up only after 2 sessions in a row with every set at the top of the range, at the same weight,
  // and by at most about 10% (ACSM 2009: +2-10% when 1-2 extra reps are done in 2 sessions in a row; NSCA "2-for-2").
  // When the machine's step is bigger than 10% of the weight (e.g. 15 kg -> 20 kg), use 2.5 kg if that fits,
  // else add reps first: the top of the range moves up by 2 before the bigger step.
  const dir = ex.type === 'assist' ? -1 : 1;
  let step = rx.inc || 0, top = max;
  if (dir === 1 && lastW > 0 && step > lastW * 0.1) { if (2.5 <= lastW * 0.1 && step > 2.5) step = 2.5; else top = max + 2; }
  const fullAt = (ss, k) => ss && ss.length >= Math.min(sets, 2) && ss.every((s) => s.reps >= k);
  const prevW = prev ? Math.max(...prev.map((s) => Number(s.weight_kg) || 0)) : null;
  const allTop = fullAt(last, top);
  const allMin = lastReps.every((r) => r >= min);
  const stepW = (w) => Math.max(0, Math.round(w / 0.5) * 0.5);
  if (allTop && prevW === lastW && fullAt(prev, top)) return { ...base, weight: stepW(lastW + dir * step), reps: min, reason: ex.type === 'assist' ? 'r_assist_up' : 'r_up', last: lastInfo };
  if (allTop) return { ...base, max: top, weight: lastW, reps: top, reason: 'r_up_next', last: lastInfo };
  if (allMin) return { ...base, max: top, weight: lastW, reps: Math.min(top, Math.min(...lastReps) + 1), reason: top > max ? 'r_reps_more' : 'r_reps', last: lastInfo };
  const prevFailed = prev && Math.max(...prev.map((s) => Number(s.weight_kg) || 0)) === lastW && prev.some((s) => s.reps < min);
  if (prevFailed) {
    const w = ex.type === 'assist' ? round(lastW * 1.1, rx.inc) : round(lastW * 0.9, rx.inc);
    return { ...base, weight: w, reps: min, reason: 'r_down', last: lastInfo };
  }
  return { ...base, weight: lastW, reps: min, reason: 'r_repeat', last: lastInfo };
}

export function bmiOf(h, w) { if (!h || !w) return null; const m = h / 100; return Math.round((w / (m * m)) * 10) / 10; }
export function bmiCat(b) { if (b == null) return null; return b < 18.5 ? 'bmi_under' : b < 25 ? 'bmi_normal' : b < 30 ? 'bmi_over' : 'bmi_obese'; }

// Rest between sets. The user's own rest ("My rest" in Settings) never goes below 60 s, or 90 s for big
// multi-joint lifts (ACSM 2009: 1-2 min for beginners; Singer 2024: over 60 s is a little better for growth).
export function restOf(e, prefs, profile) {
  if (!e) return 60;
  if (prefs?.restMode !== 'mine' || e.type === 'cardio' || e.group === 'warmup') return e.rx.rest;
  return Math.max(e.compound ? 90 : 60, Number(profile?.rest_sec) || 90);
}
