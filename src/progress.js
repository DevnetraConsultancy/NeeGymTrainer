import { weightFactor } from './coach.js';
// Double progression. Works out today's target for one exercise from its past sets.
const round = (w, step) => (step ? Math.max(0, Math.round(w / step) * step) : w);

export function groupSessions(logs) {
  // logs newest first -> [{session_id, sets:[...]}] newest first
  const map = new Map();
  for (const l of logs) { if (!map.has(l.session_id)) map.set(l.session_id, []); map.get(l.session_id).push(l); }
  return [...map.entries()].map(([id, sets]) => ({ id, sets: sets.sort((a, b) => a.set_no - b.set_no) }));
}

export function recommend(ex, logs = [], setsCount, now = Date.now()) {
  const rx = ex.rx; const [min, max] = rx.reps;
  const sets = setsCount || (ex.type === 'cardio' ? 1 : rx.sets);
  // Finisher sets (set_no >= 100) are a separate 10-minute block, not this exercise's own history
  const hist = groupSessions(logs.filter((l) => !(l.set_no >= 100)));
  const base = { sets, min, max };
  // Cool-down stretches: always the same 30 s hold, no progression (ACSM: 10-30 s at mild tightness)
  if (ex.group === 'cooldown') return { ...base, weight: 0, reps: min, reason: 'r_stretch' };
  if (!hist.length) {
    if (ex.type === 'time') return { ...base, weight: 0, reps: min, reason: 'r_first' };
    if (ex.type === 'cardio') return { ...base, weight: 0, reps: min, reason: 'r_first' };
    if (ex.body) return { ...base, weight: 0, reps: min, reason: 'r_first' };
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
  // Free-hand warm-up moves (no weight): +1 rep when every set reached the target, up to the top of the range.
  // They stay easy (a specific warm-up, NSCA), so there is no weight step and no push to failure.
  if (ex.body) {
    const tgt = last[0].target_reps || min; const ok = lastReps.every((r) => r >= tgt);
    return { ...base, weight: 0, reps: ok ? Math.min(tgt + 1, max) : tgt, reason: ok && tgt < max ? 'r_body_up' : 'r_body_same', last: lastInfo };
  }
  if (ex.type === 'time') {
    const tgt = last[0].target_reps || min; const held = last.every((s) => s.reps >= tgt);
    return { ...base, weight: 0, reps: held ? Math.min(tgt + 5, 120) : tgt, reason: held ? 'r_time_up' : 'r_repeat', last: lastInfo };
  }
  // How the last session felt (post-set check). Pain: about 20% lighter, and the workout offers a swap.
  // Hard: no weight increase yet. Easy on every set at the top of the range: the increase comes now (RPE-based
  // autoregulation, Helms 2016; ACSM 2009 allows +2-10% when the load feels easy).
  const feels = last.map((s) => s.feel).filter(Boolean);
  if (feels.includes('pain')) {
    const w = ex.type === 'assist' ? round(lastW * 1.2, rx.inc) : round(lastW * 0.8, rx.inc);
    return { ...base, weight: w, reps: min, reason: 'r_pain', last: lastInfo, pain: true };
  }
  // Back after a break (Bosquet 2013): this exercise not done for 8-20 days -> -10%; 21+ days -> about 55%
  // (assist machines: more help). Then the weight climbs back to the old level in ~3 good sessions.
  const at = (ss) => Math.max(...ss.map((s) => new Date(s.created_at).getTime() || 0));
  const away = Math.floor((now - at(last)) / 86400000); const f = weightFactor(away);
  if (f < 1 && lastW > 0) {
    const w = ex.type === 'assist' ? round(lastW * (2 - f), rx.inc) : Math.max(round(lastW * f, rx.inc), 0);
    return { ...base, weight: w, reps: min, reason: f < 0.6 ? 'r_back_long' : 'r_back', last: lastInfo };
  }
  if (ex.type !== 'assist') {
    const k = hist.findIndex((h, i) => hist[i + 1] && at(h.sets) - at(hist[i + 1].sets) >= 8 * 86400000);
    const peak = k >= 0 && k < 3 ? Math.max(...hist[k + 1].sets.map((s) => Number(s.weight_kg) || 0)) : 0;
    if (peak > lastW && lastReps.every((r) => r >= min)) {
      const up = Math.max(rx.inc || 0, Math.round(peak * 0.15 / 0.5) * 0.5);
      return { ...base, weight: Math.min(peak, round(lastW + up, 0.5)), reps: min, reason: 'r_ramp', last: lastInfo };
    }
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
  const easyAll = feels.length && feels.length === last.length && feels.every((f) => f === 'easy');
  if (allTop && feels.includes('hard')) return { ...base, max: top, weight: lastW, reps: top, reason: 'r_hard', last: lastInfo };
  if (allTop && easyAll) return { ...base, weight: stepW(lastW + dir * step), reps: min, reason: 'r_up_easy', last: lastInfo };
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
  if (prefs?.restMode !== 'mine' || e.type === 'cardio' || e.group === 'warmup' || e.group === 'cooldown') return e.rx.rest;
  return Math.max(e.compound ? 90 : 60, Number(profile?.rest_sec) || 90);
}

// Workout mode: 'auto' (timer ends -> rest by itself) or 'manual' (timer ends -> Complete, then Next).
// Old settings ('timed' / 'manual' from before the timer flow) start on Auto until the user picks again (modeV2).
export const workModeOf = (prefs) => (prefs?.modeV2 && prefs.workMode === 'manual' ? 'manual' : 'auto');

// Set timer for one set (seconds). Cardio: minutes; holds: their target. Lifts: "Auto" (default) = reps at a
// controlled tempo, about 2 s down and 1 s up (ACSM 2009 progression models: slow-to-moderate speed for novices),
// plus a few seconds to get set; one-side-at-a-time moves (ex.side) do both sides. A fixed time from Settings
// (prefs.setTime 30-120) wins when the user picked one.
export const TEMPO = 3;
export function setSecOf(e, reps, prefs) {
  if (!e) return 45;
  if (e.type === 'cardio') return Math.max(1, reps) * 60;
  if (e.type === 'time') return Math.max(5, reps);
  if (typeof prefs?.setTime === 'number') return prefs.setTime;
  const one = Math.max(1, Number(reps) || e.rx?.reps?.[1] || 10) * TEMPO;
  return Math.min(150, Math.max(20, Math.round(e.side ? one * 2 + 8 : one + 3)));
}

// About how long a workout takes: the same number on Home, the list page and the tiles.
// items = the full workout (warm-ups, finisher walk and stretches included), as the workout screen runs it.
export function estMinutes(items, exById, prefs, profile, setsOf, pid) {
  let s = 0;
  items.forEach(({ id, finisher, min }) => {
    const e = exById[id]; if (!e) return;
    if (e.type === 'cardio') { s += (finisher ? min || 10 : e.rx.reps[0]) * 60; return; }
    if (e.group === 'warmup' && e.type === 'time') { s += e.rx.reps[0]; return; }
    const sets = setsOf ? setsOf(e, pid) || 0 : Math.min(2, e.rx.sets); if (!sets) return;
    // Each set: 3 s countdown + the set timer + rest between sets
    const work = setSecOf(e, e.type === 'time' ? e.rx.reps[0] : e.rx.reps[1], prefs);
    s += sets * (3 + work) + (sets - 1) * restOf(e, prefs, profile) + 30;
  });
  return Math.max(1, Math.round(s / 60));
}

// Warm-up set before the first big lift of the day (NSCA: a light set at about 50% of the work weight for
// 6-10 easy reps). Not saved, so it never counts as a work set or as history.
export const WARM_REPS = 8;
export const warmWeight = (w, inc) => { const s = inc || 2.5; return Math.max(0, Math.round((Number(w) || 0) * 0.5 / s) * s); };
