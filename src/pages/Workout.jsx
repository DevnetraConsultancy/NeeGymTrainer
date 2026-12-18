import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, FINISHER_SET, liveKey, LSX } from '../store.jsx';
import { ymd } from '../schedule.js';
import { ExerciseDetail } from './Exercises.jsx';
import { Icon, Viewer3D, Stepper, Sheet, Seg, Toggle } from '../ui.jsx';
import { recommend, restOf, workModeOf, setSecOf, warmWeight, WARM_REPS } from '../progress.js';
import { num, pick } from '../i18n.js';
import { beep, chime, speak, buzz, unlockAudio } from '../audio.js';
import { newConflicts, altsFor } from '../order.js';
import { MUSCLES } from '../catalog.js';
import { explain } from '../order.js';

const fmt = (s, lang) => num(`${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`, lang);

export default function Workout({ pid }) {
  const { t, lang, exById, workoutItems, logs: logs0, sessions, user, startSession, logSet, updSet, updSession, finishSession, go, prefs, setPrefs, profile, saveProfile, setsOf, cat, month, ctx, avoided } = useApp();
  const planOk = cat.plans.some((p) => p.id === pid);
  // Continue a workout of this plan left midway today: the phone's own copy first, else the state saved in the DB
  // (another phone / cleared browser), else an older unfinished session that only has its saved sets.
  const resume = useMemo(() => {
    if (!planOk) return null;
    const k = ymd(new Date()); const live = LSX.get(liveKey(user?.id), null);
    const open = sessions.filter((s) => s && s.plan_key === pid && !s.finished_at && s.started_at && ymd(new Date(s.started_at)) === k);
    const s = (live && open.find((x) => x.id === live.sid)) || open.find((x) => x.state || logs0.some((l) => l.session_id === x.id));
    if (!s) return null;
    const st = live?.sid === s.id ? live : s.state || {};
    const its = Array.isArray(st.items) && st.items.every((x) => exById[x.id]) ? st.items : workoutItems(pid);
    return { sid: s.id, items: its, i: st.i, skipped: st.skipped || s.skipped || [], active: Number(st.active || s.active_sec) || 0, done: logs0.filter((l) => l.session_id === s.id) };
  }, []); // eslint-disable-line
  const logs = logs0;
  const [items, setItems] = useState(() => (resume ? resume.items : planOk ? workoutItems(pid) : []));
  const [info, setInfo] = useState(null); const infoRef = useRef(null); infoRef.current = info; // exercise page shown on top, so the workout is not lost
  const [busyOpen, setBusyOpen] = useState(false);
  const [setOpen, setSetOpen] = useState(false); const [editOpen, setEditOpen] = useState(false); const [restEdit, setRestEdit] = useState(false);
  const [i, setI] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [resumed, setResumed] = useState(!!resume);
  const [phase, setPhase] = useState('work'); // work | rest | summary
  const [sid, setSid] = useState(resume?.sid || null); const sidRef = useRef(resume?.sid || null); const lockRef = useRef(false);
  const [done, setDone] = useState(() => resume?.done || []); // every set saved in this workout
  const [quit, setQuit] = useState(false);
  const [skipped, setSkipped] = useState(() => resume?.skipped || []); // exercise ids passed over with Skip (not done, still in the list)
  // Time on the workout screen (seconds). Time with the app hidden is not counted.
  const activeRef = useRef(resume?.active || 0); const markRef = useRef(Date.now());
  const activeNow = () => { const n = Date.now(); if (document.visibilityState === 'visible') activeRef.current += (n - markRef.current) / 1000; markRef.current = n; return Math.round(activeRef.current); };
  const listRef = useRef(null);
  const [feel, setFeel] = useState(null); const [painOpen, setPainOpen] = useState(false); // post-set check: easy | ok | hard | pain
  const t0 = useRef(Date.now());
  const item = items[i]; const ex = item && exById[item.id];
  // Past sessions only: today's own sets must not change today's target (10 reps stays 10 when you come back)
  const pastOf = (id) => logs.filter((l) => l.exercise_id === id && l.session_id !== sidRef.current);
  const rec = useMemo(() => {
    if (!ex) return null;
    const r = recommend(ex, pastOf(ex.id), setsOf(ex, pid));
    if (item.finisher) return { ...r, sets: 1, reps: item.min || 10, reason: 'finisher' };
    return r;
  }, [ex, i, items, sid]); // eslint-disable-line
  // Sets planned for each item of the list (same rule as the current exercise's rec.sets)
  const setsAll = useMemo(() => items.map((x) => { const e = exById[x.id]; if (!e) return 1; if (x.finisher) return 1;
    return recommend(e, pastOf(e.id), setsOf(e, pid)).sets || 1; }), [items, sid]); // eslint-disable-line
  const keyOf = (x) => x.id + (x.finisher ? '#fin' : '');
  // First time on a weighted machine there is no recommendation: the user picks the weight first (askW)
  const needPick = (e, r) => e && r && r.weight == null && !e.body && (e.type === 'weight' || e.type === 'assist');
  const [picked, setPicked] = useState([]); // exercise ids whose first weight the user set
  const [warmDone, setWarmDone] = useState([]); // exercise ids whose warm-up set is done or skipped
  const [w, setW] = useState(0); const [reps, setReps] = useState(10);
  // Weight for the set: the weight already used today for this exercise, else the recommendation
  useEffect(() => {
    if (!rec) return;
    const today = [...done].reverse().find((d) => d.exercise_id === ex.id && !(d.set_no >= FINISHER_SET));
    setW(today ? Number(today.weight_kg) || 0 : rec.weight ?? (ex.type === 'assist' ? 40 : 0)); setReps(rec.reps);
  }, [rec]); // eslint-disable-line

  // Keep the screen awake during the workout
  // The phone drops the lock when the app is hidden, so ask again when it is visible
  useEffect(() => {
    let lock = null, alive = true;
    const get = async () => { if (document.visibilityState !== 'visible') return; try { const l = await navigator.wakeLock?.request('screen'); if (alive) lock = l; else l?.release(); } catch {} };
    get(); document.addEventListener('visibilitychange', get);
    return () => { alive = false; document.removeEventListener('visibilitychange', get); try { lock && lock.release(); } catch {} };
  }, []);

  // ---- Save and continue ----
  // Where the workout is, saved on the phone after every step and in the DB (sessions.state) after every set,
  // skip or move, so leaving (Back, Home, closing the app, a phone call) never loses it.
  const endedRef = useRef(false); const leavingRef = useRef(false);
  const liveState = () => ({ sid: sidRef.current, pid, items: items.map((x) => (x.finisher ? { id: x.id, finisher: true, min: x.min } : { id: x.id })), i, setNo, skipped, active: activeNow(), at: Date.now() });
  useEffect(() => {
    if (!sidRef.current || endedRef.current || phase === 'summary') return;
    const st = liveState(); LSX.set(liveKey(user?.id), st);
    updSession(sidRef.current, { state: st, active_sec: st.active, skipped });
  }, [items, i, skipped, done.length, sid]); // eslint-disable-line
  // Phone copy also on every set number / rest change (cheap, no network)
  useEffect(() => { if (sidRef.current && !endedRef.current && phase !== 'summary') LSX.set(liveKey(user?.id), liveState()); }, [setNo, phase]); // eslint-disable-line
  const leaveRef = useRef(null);
  leaveRef.current = () => {
    if (endedRef.current || !sidRef.current) return;
    commit(); const st = liveState(); LSX.set(liveKey(user?.id), st);
    updSession(sidRef.current, { state: st, active_sec: st.active, skipped });
  };
  useEffect(() => {
    // App hidden (home key, lock, call): save now and stop counting time
    const vis = () => { if (document.visibilityState === 'hidden') { activeNow(); if (sidRef.current && !endedRef.current) LSX.set(liveKey(user?.id), liveState()); } else markRef.current = Date.now(); };
    document.addEventListener('visibilitychange', vis);
    // Phone Back button: ask first (keep going / save and leave / end) instead of dropping the workout
    history.pushState({ wk: 1 }, '', location.href);
    const pop = () => {
      if (leavingRef.current) return;
      if (endedRef.current) { leavingRef.current = true; location.replace('#/home'); return; }
      history.pushState({ wk: 1 }, '', location.href);
      if (infoRef.current) setInfo(null); else setQuit(true);
    };
    window.addEventListener('popstate', pop);
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('popstate', pop); leaveRef.current?.(); };
  }, []); // eslint-disable-line
  const leave = (to = 'home') => { leavingRef.current = true; leaveRef.current?.(); location.replace('#/' + to); };
  // Resumed: open the first exercise that still has sets (the one you were on, if it is still open)
  useEffect(() => {
    if (!resume) return;
    const open = (k) => k >= 0 && k < items.length && !skipped.includes(keyOf(items[k])) && !isDoneAt(k);
    let k = open(resume.i) ? resume.i : items.findIndex((_, j) => open(j));
    if (k < 0) k = Math.max(0, Math.min(items.length - 1, resume.i || 0));
    setI(k); setSetNo(setsDone(items[k]) + 1);
    if (items.every((x, j) => isDoneAt(j) || skipped.includes(keyOf(x)))) setFinalAsk(true);
    const tm = setTimeout(() => setResumed(false), 5000); return () => clearTimeout(tm);
  }, []); // eslint-disable-line

  const restFor = (e) => restOf(e, prefs, profile);
  const say = (en, bn) => { if (prefs.voice) { const ok = speak(lang === 'bn' ? bn : en, lang); if (ok === false) speak(en, 'en'); } };

  // Set flow (like a home-workout timer app): Start → 3-2-1 countdown with beeps → the set timer (lifts: the
  // time per set from Settings; holds: target seconds; cardio: target minutes) with beeps in the last 3 s →
  // "Complete". Auto mode then goes to rest by itself; Manual mode waits for Next (Next works any time).
  // Rest ends → the next set or exercise starts by itself with the countdown. The reps and feel of the set
  // just done can be changed on the rest screen; the set is saved when the rest ends (only real reps count).
  const auto = workModeOf(prefs) === 'auto';
  const [stage, setStage] = useState('ready'); // ready | count | go | done
  const [armed, setArmed] = useState(false); // phones play sound only after one tap
  const [cntEnd, setCntEnd] = useState(0);
  const [go0, setGo0] = useState({ start: 0, end: 0, paused: null }); // paused = seconds left while paused
  const [pending, setPending] = useState(null); const pendRef = useRef(null); // set done, not saved yet
  const [finalAsk, setFinalAsk] = useState(false);
  const [restEnd, setRestEnd] = useState(0); const [now, setNow] = useState(Date.now()); const warned = useRef(new Set());
  const setPend = (r) => { pendRef.current = r; setPending(r); };
  const isTimed0 = ex && (ex.type === 'time' || ex.type === 'cardio');
  const durOf = () => (!ex ? 45 : setSecOf(ex, warmNow ? WARM_REPS : reps, prefs));
  const beginCount = () => { warned.current = new Set(); setCntEnd(Date.now() + 3000); setStage('count'); setNow(Date.now()); };
  const startSet = () => { unlockAudio(); setArmed(true); if (askW) { setEditOpen(true); return; } beginCount(); };
  const ensureSession = () => { let session = sidRef.current; if (!session) { session = startSession(pid); sidRef.current = session; setSid(session); } return session; };

  // The set is saved the moment Done is tapped (savedRef). Changes on the rest screen (reps, weight, feel) are sent
  // as one update when the rest ends, or when the workout is left.
  const savedRef = useRef(null);
  const commit = (over) => {
    const r = pendRef.current; if (!r) return null; const row = { ...r, ...(over || {}) };
    pendRef.current = null; setPending(null);
    const s0 = savedRef.current || {}; savedRef.current = null; const patch = {};
    ['reps', 'weight_kg', 'feel'].forEach((k) => { if ((row[k] ?? null) !== (s0[k] ?? null)) patch[k] = row[k] ?? null; });
    if (Object.keys(patch).length) { updSet(row, patch); setDone((d) => d.map((x) => (x.session_id === row.session_id && x.exercise_id === row.exercise_id && x.set_no === row.set_no ? { ...x, ...patch } : x))); }
    return row;
  };
  // Sets done for one item of the list. The finisher walk (set_no 100+) counts apart from the warm-up walk.
  const setsDone = (x) => { const f = !!x.finisher; return done.filter((r) => r.exercise_id === x.id && (r.set_no >= FINISHER_SET) === f).length; };
  const isDoneAt = (k) => setsDone(items[k]) >= (setsAll[k] || 1);
  // Next item that still has sets to do (after k, then from the top), not skipped. -1 = all done.
  const nextOpen = (k, sk = skipped) => {
    const n = items.length; for (let s = 1; s < n; s++) { const j = (k + s) % n;
      if (!sk.includes(keyOf(items[j])) && !isDoneAt(j)) return j; } return -1;
  };
  const askW = ex && needPick(ex, rec) && !item?.finisher && !picked.includes(ex.id) && !done.some((d) => d.exercise_id === ex.id);
  // End of a set: only when the user taps Done. elapsed = seconds the timer ran.
  const endSet = (elapsed) => {
    if (lockRef.current) return; lockRef.current = true; setTimeout(() => { lockRef.current = false; }, 600);
    if (warmNow) { // warm-up set: not saved, a short rest, then the first work set
      commit(); setWarmDone((x) => [...x, ex.id]); setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set();
      setStage('ready'); setRestEnd(Date.now() + 60000); setNow(Date.now()); setPhase('rest'); prefs.sound && beep(520, 0.15); buzz(60);
      say('Warm-up done. Rest 60 seconds.', 'ওয়ার্ম-আপ শেষ। বিশ্রাম ৬০ সেকেন্ড।'); return;
    }
    const session = ensureSession();
    const goal = durOf();
    // Real time: cardio minutes and hold seconds are what the timer really ran (6 s on the treadmill is 0 min, not 1)
    const sec = Math.max(0, Math.round(elapsed));
    const value = ex.type === 'cardio' ? Math.round(Math.min(sec, goal) / 60) : ex.type === 'time' ? Math.round(Math.min(sec, goal)) : reps;
    const row = { session_id: session, exercise_id: ex.id, set_no: item.finisher ? FINISHER_SET + setNo - 1 : setNo, weight_kg: isTimed0 || ex.body ? 0 : w, reps: value, target_reps: isTimed0 ? reps : rec.reps, sec };
    setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set();
    const lastSet = setsDone(item) + 1 >= totalSets;
    commit(); // an earlier set still open for edits
    logSet(row); savedRef.current = row; setDone((d) => [...d, row]); setPend(row); setRestEdit(false);
    const nxI = lastSet ? nextOpen(i) : i;
    if (nxI < 0) { setStage('done'); setFinalAsk(true); return; }
    const secs = restFor(ex);
    if (lastSet) { setI(nxI); setSetNo(setsDone(items[nxI]) + 1); } else setSetNo(setNo + 1);
    setStage('ready'); setRestEnd(Date.now() + secs * 1000); setNow(Date.now()); setPhase('rest');
    prefs.sound && beep(520, 0.15); buzz(60);
    const nx = lastSet ? exById[items[nxI].id] : ex;
    say(`Rest ${secs} seconds. Next: ${nx.name.en}.`, `বিশ্রাম ${secs} সেকেন্ড। এরপর ${nx.name.bn}।`);
  };
  const endRef = useRef(null); endRef.current = endSet;
  const restOver = () => { commit(); setPhase('work'); prefs.sound && chime(); buzz([120, 60, 120]); if (auto && !askW) beginCount(); else { warned.current = new Set(); setStage('ready'); } };
  const restRef = useRef(null); restRef.current = restOver;

  // One ticker for the countdown, the set timer and the rest timer
  useEffect(() => {
    const active = phase === 'rest' || (phase === 'work' && (stage === 'count' || (stage === 'go' && go0.paused === null)));
    if (!active) return;
    const id = setInterval(() => {
      const n = Date.now(); setNow(n);
      if (phase === 'rest') {
        const left = Math.ceil((restEnd - n) / 1000);
        if (left <= 3 && left > 0 && !warned.current.has('r' + left)) { warned.current.add('r' + left); prefs.sound && beep(740, 0.1); }
        if (left <= 0) { clearInterval(id); restRef.current(); }
      } else if (stage === 'count') {
        const left = Math.ceil((cntEnd - n) / 1000);
        if (left > 0 && !warned.current.has('c' + left)) { warned.current.add('c' + left); prefs.sound && beep(700, 0.1); left === 3 && say('Get ready.', 'তৈরি হন।'); }
        if (left <= 0) { clearInterval(id); warned.current = new Set(); const d = durOf(); setGo0({ start: n, end: n + d * 1000, paused: null }); setStage('go'); prefs.sound && beep(990, 0.25); buzz(80); say('Go.', 'শুরু।'); }
      } else {
        const left = Math.ceil((go0.end - n) / 1000);
        if (left <= 3 && left > 0 && !warned.current.has('g' + left)) { warned.current.add('g' + left); prefs.sound && beep(660, 0.08); }
        if (left <= 0) {
          clearInterval(id); prefs.sound && chime(); buzz([200, 80, 200]); say('Complete.', 'শেষ।');
          setGo0((g) => ({ ...g, paused: 0 })); setStage('done'); // only the Done button saves the set
        }
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase, stage, cntEnd, go0, restEnd, auto]); // eslint-disable-line

  if (!planOk || !items.length) return (
    <div className="page summary"><p className="muted center">{t('notFound')}</p><button className="btn btn-primary btn-lg" onClick={() => go('home')}>{t('toHome')}</button></div>
  );
  if (!ex) return null;
  const isTimed = isTimed0;
  // NSCA: one light warm-up set (about half the weight, 8-10 easy reps) before the first big lift of the day
  const firstBig = ex.compound && items.findIndex((x) => exById[x.id]?.compound) === i;
  // M10: that warm-up is its own step (timer and all), shown as "Warm-up set", not saved and not counted
  const warmNow = firstBig && setNo === 1 && ex.type === 'weight' && !ex.body && !item.finisher && !askW && Number(w) > 0 && !warmDone.includes(ex.id) && !done.some((d) => d.exercise_id === ex.id);
  const warmW = warmNow ? warmWeight(w, ex.rx.inc) : 0;
  const totalSets = rec?.sets || 1;
  // Whole list reached (every exercise done or skipped) = complete; ended early = partial. Both keep every saved set.
  const allDone = () => items.every((x, k) => skipped.includes(keyOf(x)) || isDoneAt(k));
  const finishAll = async (session) => { commit(); const s = session || sidRef.current;
    if (s) await finishSession(s, pid, { status: allDone() ? 'done' : 'partial', active_sec: activeNow(), skipped, state: liveState() });
    endedRef.current = true; LSX.del(liveKey(user?.id)); setFinalAsk(false); setPhase('summary'); prefs.sound && chime(); say('Workout complete. Great job.', 'ওয়ার্কআউট শেষ। খুব ভালো।'); };
  // Pain: save the set as painful, drop this exercise for today, and offer a safe swap (or just go on)
  const painStop = (swap) => {
    const r = pendRef.current;
    if (r) commit({ feel: 'pain' });
    else { const session = ensureSession(); const row = { session_id: session, exercise_id: ex.id, set_no: setNo, weight_kg: ex.body ? 0 : w, reps, target_reps: rec.reps, feel: 'pain', sec: 0 }; logSet(row); setDone((d) => [...d, row]); }
    setFeel(null); setPainOpen(false); buzz(60);
    const painId = r ? r.exercise_id : ex.id;
    if (finalAsk) { finishAll(); return; }
    if (ex.id !== painId) return; // the next one is already another exercise: the rest goes on
    const n = items.filter((_, k) => k !== i); if (!n.length || i >= n.length) { finishAll(); return; }
    setItems(n); setSetNo(1); setPhase('work'); setStage('ready'); setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set();
    if (swap) setTimeout(() => setBusyOpen(true), 50);
  };
  const pickFeel = (f) => { setFeel(f); if (pendRef.current) setPend({ ...pendRef.current, feel: f }); if (f === 'pain') setPainOpen(true); };
  const pendEx = pending && exById[pending.exercise_id];
  const feelBox = pendEx && pendEx.type !== 'time' && pendEx.type !== 'cardio' && !pendEx.body && !item.finisher && (
    <div className="feel"><span className="tiny muted">{t('feelQ')}</span>
      <div className="chips">{['easy', 'ok', 'hard', 'pain'].map((f) => <button key={f} className={(f === 'pain' ? 'pain ' : '') + (pending.feel === f ? 'on' : '')} onClick={() => pickFeel(f)}>{t('f_' + f)}</button>)}</div>
    </div>);
  // Reps of the set just done, changeable while resting
  const doneBox = pendEx && !(pendEx.type === 'time' || pendEx.type === 'cardio') && (
    <div className="done-box"><span className="tiny muted">{t('howMany')} · {pick(pendEx.name, lang)}</span>
      <Stepper value={pending.reps} onChange={(v) => setPend({ ...pendRef.current, reps: v })} min={0} max={60} unit={t('reps')} />
      {!pendEx.body && !item.finisher && <Stepper value={Number(pending.weight_kg) || 0} onChange={(v) => { setPend({ ...pendRef.current, weight_kg: v }); if (pendEx.id === ex.id) setW(v); }} step={pendEx.rx.inc || 1} max={400} unit={pendEx.type === 'assist' ? t('helpKg') : t('kg')} />}
    </div>);
  // "How many reps?" right after Done (audit H2): one tap fixes the saved reps, so the next target uses the real
  // number, not the planned one (double progression needs true reps; ACSM 2009, Helms 2016 RIR)
  const repsBox = pendEx && !(pendEx.type === 'time' || pendEx.type === 'cardio') && (() => {
    const tg = Number(pending.target_reps) || Number(pending.reps) || 10;
    const opts = [tg - 3, tg - 2, tg - 1, tg, tg + 1, tg + 2].filter((n) => n >= 0);
    return (
      <div className="feel reps-q"><span className="tiny muted">{t('howMany')}</span>
        <div className="chips reps">{opts.map((n) => <button key={n} className={pending.reps === n ? 'on' : ''} aria-pressed={pending.reps === n} onClick={() => setPend({ ...pendRef.current, reps: n })}>{num(n, lang)}</button>)}</div>
      </div>);
  })();
  // Machine busy: which later exercises can safely be done now
  const ids = items.map((x) => x.id);
  const swapOptions = items.slice(i + 1).filter((x) => !x.finisher).map((x) => {
    const n = [...ids]; const from = items.indexOf(x); n.splice(from, 1); n.splice(i, 0, x.id);
    const bad = newConflicts(ids, n, exById); return { item: x, bad };
  });
  // Or the same muscles on another machine (beginners and under-18s only get level-1 moves)
  const alts = ex && !item.finisher ? altsFor(ex, exById, [...ids, ...avoided], ctx && (ctx.level === 'beg' || ctx.youth) ? 1 : 2) : [];
  const altTo = (e2) => { const n = [...items]; n[i] = { ...items[i], id: e2.id }; setItems(n); setSetNo(1); setBusyOpen(false); buzz(30); resetSet(); };
  const resetSet = () => { setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set(); if (armed) beginCount(); else setStage('ready'); };
  const swapTo = (x) => { const n = [...items]; n.splice(n.indexOf(x), 1); n.splice(i, 0, x); setItems(n); setSetNo(1); setBusyOpen(false); buzz(30); resetSet(); };
  const skipEx = () => {
    const sk = skipped.includes(keyOf(item)) ? skipped : [...skipped, keyOf(item)]; setSkipped(sk);
    const k = nextOpen(i, sk);
    if (k < 0) { setFinalAsk(true); return; } // every exercise done or skipped: finish the workout
    setI(k); setSetNo(setsDone(items[k]) + 1); setPhase('work'); setStage('ready'); setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set();
  };

  if (phase === 'summary') {
    const vol = done.reduce((s, d) => s + (Number(d.weight_kg) || 0) * d.reps, 0); const mins = Math.max(1, Math.round(activeRef.current / 60));
    const full = allDone(); const exDone = items.filter((_, k) => isDoneAt(k)).length;
    return (
      <div className="page summary">
        <div className="trophy"><Icon n="trophy" s={40} /></div>
        <h1>{t('greatWork')}</h1>
        <span className={'wk-status ' + (full ? 'st-done' : 'st-part')}>{full ? t('stDone') : t('stPart').replace('{n}', num(exDone, lang)).replace('{m}', num(items.length, lang))}</span>
        <div className="stats">
          <div><b>{num(mins, lang)}</b><span>{t('duration')} ({t('min')})</span></div>
          <div><b>{num(done.length, lang)}</b><span>{t('totalSets')}</span></div>
          <div><b>{num(Math.round(vol), lang)}</b><span>{t('volume')} ({t('kg')})</span></div>
        </div>
        <p className="muted small center">{t('nextTime')}: {t('upNext')} — {pick(cat.plans.find((p) => p.id === month.next?.plan)?.name, lang) || month.next?.plan}{month.next?.date && ' · ' + month.next.date.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
        <button className="btn btn-primary btn-lg" onClick={() => leave('home')}>{t('toHome')}</button>
      </div>
    );
  }

  const progress = (i + (setNo - 1) / totalSets) / items.length;
  const left = Math.max(0, Math.ceil((restEnd - now) / 1000)); const restTotal = restFor(pendEx || ex);
  const dur = go0.end ? (go0.end - go0.start) / 1000 : durOf();
  const goLeft = stage === 'go' ? (go0.paused ?? Math.max(0, (go0.end - now) / 1000)) : stage === 'done' ? 0 : dur;
  const elapsed = stage === 'go' || stage === 'done' ? dur - goLeft : 0;
  const cnt = Math.max(1, Math.ceil((cntEnd - now) / 1000));
  const reasonTxt = item.finisher ? t('finisherWhy') : t(rec.reason);
  const unitW = ex.type === 'assist' ? t('helpKg') : t('kg');
  const pause = () => setGo0((g) => (g.paused !== null ? { ...g, start: Date.now() - (dur - g.paused) * 1000, end: Date.now() + g.paused * 1000, paused: null } : { ...g, paused: Math.max(0, (g.end - Date.now()) / 1000) }));

  if (info) return <div className="workout-info"><ExerciseDetail id={info} onBack={() => setInfo(null)} /></div>;

  // Minimal screen (like a home-workout timer app): big demo, name, one line of what to do, a huge timer and
  // three buttons (previous, start/pause, next). Everything else (weight/reps, machine busy, settings) is one tap away.
  const meta = (e, wt, rp) => (e.type === 'cardio' ? `${num(rp, lang)} ${t('min')}` : e.type === 'time' ? `${num(rp, lang)} ${t('sec')}`
    : e.body ? `${num(rp, lang)} ${t('reps')}` : `${num(wt, lang)} ${e.type === 'assist' ? t('helpKg') : t('kg')} × ${num(rp, lang)}`);
  // Previous exercise: continue its set numbers, so no set is saved twice with the same number
  // Previous: the nearest earlier exercise that still has sets to do (a finished one is not opened again)
  let prevK = -1; for (let k = i - 1; k >= 0; k--) if (!isDoneAt(k)) { prevK = k; break; }
  const prevEx = () => { if (prevK < 0) return; setI(prevK); setSetNo(setsDone(items[prevK]) + 1); setSkipped((s) => s.filter((x) => x !== keyOf(items[prevK]))); setPhase('work'); resetSet(); buzz(30); };
  // Tap a row in the list: open that exercise. Nothing is saved for the one you leave.
  const jumpTo = (k) => { if (k === i) return; if (isDoneAt(k)) { buzz([60, 40, 60]); return; } const key = keyOf(items[k]); setI(k); setSetNo(setsDone(items[k]) + 1); setSkipped((s) => s.filter((x) => x !== key));
    setPhase('work'); setStage('ready'); setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set(); buzz(30); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const cancelCount = () => { warned.current = new Set(); setStage('ready'); };
  const center = stage === 'ready' ? { ic: 'play', lb: t('start'), fn: startSet }
    : stage === 'count' ? { ic: 'pause', lb: t('pause'), fn: cancelCount }
    : stage === 'go' ? { ic: go0.paused !== null ? 'play' : 'pause', lb: t(go0.paused !== null ? 'resume' : 'pause'), fn: pause }
    : { ic: 'check', lb: t('setDone'), fn: () => endSet(elapsed) };
  // Right button: Skip only before the set starts (saves nothing). While the set runs and after the timer ends it is
  // Done (saves it): before, a tap here after "Complete" skipped the exercise and lost the set.
  const nextBtn = stage === 'go' || stage === 'done' ? { ic: 'check', lb: t('setDone'), fn: () => endSet(elapsed) } : warmNow ? { ic: 'skip', lb: t('skipWarm'), fn: () => setWarmDone((x) => [...x, ex.id]) } : { ic: 'skip', lb: t('skip'), fn: skipEx };
  const tip = ex.group === 'cooldown' ? pick(ex.rx.start, lang) : warmNow ? t('warmTip') : !isTimed && !item.finisher ? t(ex.body ? 'rirWarm' : 'rirCue') : null;
  const doneN = items.filter((_, k) => isDoneAt(k)).length;
  const list = (onRest) => (
    <div className={'wk-list' + (onRest ? ' on-rest' : '')} ref={onRest ? null : listRef}>
      <div className="wk-lh"><h3>{t('todayList')}</h3><span>{num(doneN, lang)}/{num(items.length, lang)} {t('doneOf')}</span></div>
      {items.map((x, k) => { const e = exById[x.id]; if (!e) return null; const dc = setsDone(x); const tot = setsAll[k] || 1;
        const st = dc >= tot ? 'done' : k === i ? 'now' : skipped.includes(keyOf(x)) ? 'skip' : dc > 0 ? 'part' : 'todo';
        return (
          <button key={x.id + k} className={'wl-row ' + st} onClick={() => { if (onRest) return; jumpTo(k); }} disabled={onRest || st === 'done'} aria-current={k === i}>
            <span className="wl-n">{st === 'done' ? <Icon n="check" s={14} /> : num(k + 1, lang)}</span>
            <span className="wl-name">{pick(e.name, lang)}{st === 'skip' && <small>{t('skipped')}</small>}{st === 'now' && <small>{t(onRest ? 'nextUp' : 'nowDoing')}</small>}</span>
            <span className="wl-sets">{num(Math.min(dc, tot), lang)}/{num(tot, lang)}</span>
          </button>); })}
    </div>);
  const vh = Math.min(340, Math.max(230, Math.round((window.innerHeight || 780) * 0.38)));
  const restMine = prefs.restMode === 'mine';
  const restSecNow = Math.max(60, Number(profile?.rest_sec) || 90);

  return (
    <div className="workout wk2">
      <div className="wk-top">
        <button className="iconbtn" onClick={() => setQuit(true)} aria-label={t('quit')}><Icon n="close" /></button>
        <div className="wk-bar"><i style={{ width: progress * 100 + '%' }} /></div>
        <button className="wk-count" onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth' })} aria-label={t('todayList')}>{num(i + 1, lang)}/{num(items.length, lang)}<Icon n="plan" s={14} /></button>
        <button className="iconbtn" onClick={() => setSetOpen(true)} aria-label={t('wkSettings')}><Icon n="gear" /></button>
      </div>
      {resumed && <button className="wk-resume" onClick={() => setResumed(false)}><Icon n="play" s={14} />{t('resumedT').replace('{n}', num(items.filter((_, k) => isDoneAt(k)).length, lang)).replace('{m}', num(items.length, lang))}</button>}
      <div className="wk-3d"><Viewer3D anim={ex.anim} group={ex.group} height={vh} muscles={{ primary: ex.primary || [], secondary: ex.secondary || [] }} /></div>
      <div className="wk-main">
        {item.finisher && <span className="tag">{t('finisher')}</span>}
        <h2 onClick={() => setInfo(ex.id)} className="wk-name">{pick(ex.name, lang)} <Icon n="info" s={16} /></h2>
        <button className="wk-meta" onClick={() => setEditOpen(true)} aria-label={t('editSet')}>
          <span>{warmNow ? t('warmStep') : <>{t('set')} {num(setNo, lang)}/{num(totalSets, lang)}</>}</span><i />
          <b>{askW ? t('pickW') : warmNow ? meta(ex, warmW, WARM_REPS) : meta(ex, w, reps)}</b><Icon n="pen" s={14} />
        </button>
        {tip && <p className="wk-tip">{tip}</p>}
        <div className="wk-timer">
          {stage === 'count' ? (
            <div className="tring is-count">
              <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="ring-bg" /><circle cx="60" cy="60" r="52" className="ring-fg" style={{ strokeDasharray: 327, strokeDashoffset: 327 * (1 - (cntEnd - now) / 3000) }} /></svg>
              <div><b className="cnt">{num(cnt, lang)}</b><span>{t('getReady')}</span></div>
            </div>
          ) : stage === 'done' ? (
            <div className="wk-done"><Icon n="check" s={40} /><b>{t('complete')}</b></div>
          ) : (
            <>
              <span className="wk-tlabel">{stage === 'ready' ? t('readyQ') : go0.paused !== null ? t('pause') : isTimed ? t('work') : t('tempo')}</span>
              <b className="wk-time">{fmt(Math.ceil(goLeft), lang)}</b>
              <div className="wk-tbar"><i style={{ width: (stage === 'go' ? (1 - goLeft / Math.max(1, dur)) * 100 : 0) + '%' }} /></div>
            </>
          )}
        </div>
      </div>
      <div className="wk-ctrl">
        <button className="wk-side" onClick={prevEx} disabled={prevK < 0} aria-label={t('prevEx')}><Icon n="back" s={22} /><span>{t('prevEx')}</span></button>
        <button className="wk-play" onClick={center.fn} aria-label={center.lb}><Icon n={center.ic} s={30} /><span>{center.lb}</span></button>
        <button className="wk-side" onClick={nextBtn.fn} aria-label={nextBtn.lb}><Icon n={nextBtn.ic} s={22} /><span>{nextBtn.lb}</span></button>
      </div>
      {stage === 'ready' && setNo === 1 && (swapOptions.length > 0 || alts.length > 0) && <button className="wk-busy" onClick={() => setBusyOpen(true)}>{t('busy')}?</button>}
      {list(false)}

      {phase === 'rest' && (
        <div className="rest2">
          <div className="r2-top"><span>{t('resting')}</span></div>
          <b className="r2-time">{fmt(left, lang)}</b>
          <div className="r2-bar"><i style={{ width: (1 - left / Math.max(1, restTotal)) * 100 + '%' }} /></div>
          <div className="r2-btns">
            <button className="r2-ghost" onClick={() => setRestEnd(restEnd + 20000)}>+{num(20, lang)} {t('secS')}</button>
            <button className="r2-solid" onClick={restOver}>{t('skip')}</button>
          </div>
          <div className="r2-next">
            <span>{t('nextOf')} {num(i + 1, lang)}/{num(items.length, lang)}{auto && <> · {t('autoStart')}</>}</span>
            <b>{pick(ex.name, lang)}</b>
            <small>{t('set')} {num(setNo, lang)}/{num(totalSets, lang)} · {askW ? t('pickW') : meta(ex, w, reps)}</small>
          </div>
          {pendEx && (doneBox || feelBox) && (
            <div className="r2-last">
              {!(pendEx.type === 'time' || pendEx.type === 'cardio') && (restEdit ? doneBox : (
                <button className="r2-sum" onClick={() => setRestEdit(true)}>
                  <span>{t('lastSet')}</span><b>{meta(pendEx, pending.weight_kg, pending.reps)}</b><Icon n="pen" s={14} />
                </button>))}
              {!restEdit && repsBox}
              {feelBox}
            </div>
          )}
          {list(true)}
        </div>
      )}

      <Sheet open={editOpen} onClose={() => setEditOpen(false)}>
        <h3>{pick(ex.name, lang)}</h3>
        <div className="reason"><Icon n="bolt" s={14} />{reasonTxt}{rec.reason === 'r_first' && <> · {pick(ex.rx.start, lang)}</>}</div>
        {isTimed ? (
          <div className="edit-row"><label className="lbl">{t('target')}</label>
            <Stepper value={reps} onChange={setReps} step={ex.type === 'cardio' ? 1 : 5} min={ex.type === 'cardio' ? 1 : 10} max={ex.type === 'cardio' ? 60 : 180} unit={ex.type === 'cardio' ? t('min') : t('sec')} /></div>
        ) : (
          <>
            {!ex.body && <div className="edit-row"><label className="lbl">{unitW}</label><Stepper value={w} onChange={setW} step={ex.rx.inc || 1} max={400} /></div>}
            <div className="edit-row"><label className="lbl">{t('reps')} <span className="muted">({num(rec.min, lang)}–{num(rec.max, lang)})</span></label><Stepper value={reps} onChange={setReps} min={0} max={50} /></div>
          </>
        )}
        <button className="btn btn-primary btn-lg" onClick={() => { setEditOpen(false); if (askW) setPicked((p) => [...p, ex.id]); }}><Icon n="check" s={18} />{t('doneBtn')}</button>
      </Sheet>
      <Sheet open={setOpen} onClose={() => setSetOpen(false)}>
        <h3>{t('wkSettings')}</h3>
        <div className="srow"><span className="srow-l">{t('sound')}</span><Toggle label={t('sound')} on={prefs.sound} onChange={(v) => setPrefs({ sound: v })} /></div>
        <div className="srow"><span className="srow-l">{t('voice')}</span><Toggle label={t('voice')} on={prefs.voice} onChange={(v) => setPrefs({ voice: v })} /></div>
        <div className="ws-block"><span className="srow-l">{t('workMode')}</span>
          <Seg options={[['auto', t('mAuto')], ['manual', t('mManual')]]} value={workModeOf(prefs)} onChange={(v) => setPrefs({ workMode: v, modeV2: true })} />
          <p className="tiny muted">{t(auto ? 'autoSub' : 'manualSub2')}</p></div>
        <div className="ws-block"><span className="srow-l">{t('setTime')} ({t('sec')})</span>
          <Seg options={[['auto', t('mAutoT')], ...[30, 45, 60, 90, 120].map((x) => [x, num(x, lang)])]} value={typeof prefs.setTime === 'number' ? prefs.setTime : 'auto'} onChange={(v) => setPrefs({ setTime: v === 'auto' ? 'auto' : Number(v) })} /></div>
        <div className="ws-block"><span className="srow-l">{t('restTimer')}</span>
          <Seg options={[['auto', t('recommended')], ['mine', t('custom')]]} value={restMine ? 'mine' : 'auto'} onChange={(v) => setPrefs({ restMode: v })} />
          {restMine && <Stepper value={restSecNow} step={15} min={60} max={180} unit={t('sec')} onChange={(v) => saveProfile({ rest_sec: v })} />}</div>
        <button className="btn btn-primary btn-lg" onClick={() => setSetOpen(false)}>{t('doneBtn')}</button>
      </Sheet>
      <Sheet open={busyOpen} onClose={() => setBusyOpen(false)}>
        <h3>{t('busyTitle')}</h3><p className="muted small">{t('busySub')}</p>
        {(() => { const row = ({ item: x, bad }) => { const e2 = exById[x.id]; return (
          <div key={x.id} className={'swap-row ' + (bad.length ? 'no' : 'ok')}>
            <i className={bad.length ? 'dot-no' : 'dot-ok'} />
            <div className="li-main"><b>{pick(e2.name, lang)}</b>{bad.length > 0 && <span className="muted">{explain(bad[0], exById, t, lang, MUSCLES)}</span>}</div>
            {bad.length ? <button className="btn btn-ghost" onClick={() => buzz([120, 60, 120])}><Icon n="close" s={16} /></button> : <button className="btn btn-primary" onClick={() => swapTo(x)}>{t('doNow')}</button>}
          </div>); };
          return <>
            {swapOptions.filter((o) => !o.bad.length).map(row)}
            {!swapOptions.some((o) => !o.bad.length) && !alts.length && <p className="muted small" style={{ marginTop: 12 }}>{t('noSafe')}</p>}
            {alts.length > 0 && <><h3 className="alt-h">{t('altTitle')}</h3><p className="muted small">{t('altSub')}</p>
              {alts.map((e2) => (
                <div key={e2.id} className="swap-row ok"><i className="dot-ok" />
                  <div className="li-main"><b>{pick(e2.name, lang)}</b><span className="muted">{pick(cat.machines.find((m) => m.id === e2.machine)?.name, lang)}</span></div>
                  <button className="btn btn-primary" onClick={() => altTo(e2)}>{t('doThis')}</button>
                </div>))}</>}
            {swapOptions.some((o) => o.bad.length) && <h3 className="alt-h">{t('notNow')}</h3>}
            {swapOptions.filter((o) => o.bad.length).map(row)}
          </>; })()}
        <div className="row-gap"><button className="btn btn-ghost" onClick={() => { setBusyOpen(false); skipEx(); }}>{t('skipEx')}</button><button className="btn btn-ghost" onClick={() => setBusyOpen(false)}>{t('close')}</button></div>
      </Sheet>
      <Sheet open={finalAsk && !painOpen} onClose={() => {}}>
        <h3>{t('lastSetT')}</h3>
        {doneBox}
        {feelBox}
        <button className="btn btn-primary btn-lg" onClick={() => finishAll()}><Icon n="check" s={18} />{t('finishW')}</button>
      </Sheet>
      <Sheet open={painOpen} onClose={() => { setPainOpen(false); setFeel(null); if (pendRef.current) setPend({ ...pendRef.current, feel: undefined }); }}>
        <h3>{t('painT')}</h3><p className="muted small">{t('painSub')}</p>
        <div className="row-gap"><button className="btn btn-ghost" onClick={() => painStop(false)}>{t('painSkip')}</button>
          <button className="btn btn-primary" onClick={() => painStop(true)}>{t('painSwap')}</button></div>
      </Sheet>
      <Sheet open={quit} onClose={() => setQuit(false)}>
        <h3>{t('quit')}</h3><p className="muted small">{t(done.length ? 'quitSub2' : 'quitSub0')}</p>
        <div className="quit-col">
          <button className="btn btn-primary btn-lg" onClick={() => setQuit(false)}>{t('keepGoing')}</button>
          {done.length > 0 && <button className="btn btn-ghost btn-lg" onClick={() => { setQuit(false); leave('home'); }}>{t('saveLeave')}</button>}
          <button className="btn btn-danger btn-lg" onClick={() => { setQuit(false); if (done.length) finishAll(); else { endedRef.current = true; leave('home'); } }}>{t(done.length ? 'endSave' : 'endNow')}</button>
        </div>
      </Sheet>
    </div>
  );
}
