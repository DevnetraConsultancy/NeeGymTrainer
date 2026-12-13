import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, FINISHER_SET } from '../store.jsx';
import { ExerciseDetail } from './Exercises.jsx';
import { Icon, Viewer3D, Stepper, Sheet } from '../ui.jsx';
import { recommend, restOf, workModeOf } from '../progress.js';
import { num, pick } from '../i18n.js';
import { beep, chime, speak, buzz, unlockAudio } from '../audio.js';
import { newConflicts } from '../order.js';
import { MUSCLES } from '../catalog.js';
import { explain } from '../order.js';

const fmt = (s, lang) => num(`${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`, lang);

export default function Workout({ pid }) {
  const { t, lang, exById, workoutItems, logs, startSession, logSet, finishSession, go, prefs, profile, setsOf, cat, month } = useApp();
  const planOk = cat.plans.some((p) => p.id === pid);
  const [items, setItems] = useState(() => (planOk ? workoutItems(pid) : []));
  const [info, setInfo] = useState(null); // exercise page shown on top, so the workout is not lost
  const [busyOpen, setBusyOpen] = useState(false);
  const [i, setI] = useState(0);
  const [setNo, setSetNo] = useState(1);
  const [phase, setPhase] = useState('work'); // work | rest | summary
  const [sid, setSid] = useState(null); const sidRef = useRef(null); const lockRef = useRef(false);
  const [done, setDone] = useState([]); // {exercise_id, weight, reps}
  const [quit, setQuit] = useState(false);
  const [feel, setFeel] = useState(null); const [painOpen, setPainOpen] = useState(false); // post-set check: easy | ok | hard | pain
  const t0 = useRef(Date.now());
  const item = items[i]; const ex = item && exById[item.id];
  const rec = useMemo(() => {
    if (!ex) return null;
    const r = recommend(ex, logs.filter((l) => l.exercise_id === ex.id), setsOf(ex, pid));
    if (item.finisher) return { ...r, sets: 1, reps: 10, reason: 'finisher' };
    return r;
  }, [ex, i, items]); // eslint-disable-line
  const [w, setW] = useState(0); const [reps, setReps] = useState(10);
  useEffect(() => { if (!rec) return; setW(rec.weight ?? (ex.type === 'assist' ? 40 : 0)); setReps(rec.reps); }, [rec]); // eslint-disable-line

  // Keep the screen awake during the workout
  // The phone drops the lock when the app is hidden, so ask again when it is visible
  useEffect(() => {
    let lock = null, alive = true;
    const get = async () => { if (document.visibilityState !== 'visible') return; try { const l = await navigator.wakeLock?.request('screen'); if (alive) lock = l; else l?.release(); } catch {} };
    get(); document.addEventListener('visibilitychange', get);
    return () => { alive = false; document.removeEventListener('visibilitychange', get); try { lock && lock.release(); } catch {} };
  }, []);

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
  const durOf = () => (!ex ? 45 : ex.type === 'cardio' ? Math.max(1, reps) * 60 : ex.type === 'time' ? Math.max(5, reps) : prefs.setSec || 45);
  const beginCount = () => { warned.current = new Set(); setCntEnd(Date.now() + 3000); setStage('count'); setNow(Date.now()); };
  const startSet = () => { unlockAudio(); setArmed(true); beginCount(); };
  const ensureSession = () => { let session = sidRef.current; if (!session) { session = startSession(pid); sidRef.current = session; setSid(session); } return session; };

  const commit = (over) => {
    const r = pendRef.current; if (!r) return null; const row = { ...r, ...(over || {}) };
    if (!row.feel) delete row.feel;
    pendRef.current = null; setPending(null); logSet(row); setDone((d) => [...d, row]); return row;
  };
  // End of a set (timer reached 0 in Auto, or Next tapped). elapsed = seconds the timer ran.
  const endSet = (elapsed) => {
    if (lockRef.current) return; lockRef.current = true; setTimeout(() => { lockRef.current = false; }, 600);
    const session = ensureSession();
    const goal = durOf();
    const value = ex.type === 'cardio' ? Math.max(1, Math.round(Math.min(elapsed, goal) / 60)) : ex.type === 'time' ? Math.max(1, Math.round(Math.min(elapsed, goal))) : reps;
    const row = { session_id: session, exercise_id: ex.id, set_no: item.finisher ? FINISHER_SET + setNo - 1 : setNo, weight_kg: isTimed0 || ex.body ? 0 : w, reps: value, target_reps: isTimed0 ? reps : rec.reps };
    setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set();
    const lastSet = setNo >= totalSets; const lastEx = i >= items.length - 1;
    setPend(row);
    if (lastSet && lastEx) { setStage('done'); setFinalAsk(true); return; }
    const secs = restFor(ex);
    if (lastSet) { setI(i + 1); setSetNo(1); } else setSetNo(setNo + 1);
    setStage('ready'); setRestEnd(Date.now() + secs * 1000); setNow(Date.now()); setPhase('rest');
    prefs.sound && beep(520, 0.15); buzz(60);
    const nx = lastSet ? exById[items[i + 1].id] : ex;
    say(`Rest ${secs} seconds. Next: ${nx.name.en}.`, `বিশ্রাম ${secs} সেকেন্ড। এরপর ${nx.name.bn}।`);
  };
  const endRef = useRef(null); endRef.current = endSet;
  const restOver = () => { commit(); setPhase('work'); prefs.sound && chime(); buzz([120, 60, 120]); beginCount(); };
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
          if (auto) endRef.current((n - go0.start) / 1000); else { setGo0((g) => ({ ...g, paused: 0 })); setStage('done'); }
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
  const totalSets = rec?.sets || 1;
  const finishAll = async (session) => { commit(); const s = session || sidRef.current; if (s) await finishSession(s, pid); setFinalAsk(false); setPhase('summary'); prefs.sound && chime(); say('Workout complete. Great job.', 'ওয়ার্কআউট শেষ। খুব ভালো।'); };
  // Pain: save the set as painful, drop this exercise for today, and offer a safe swap (or just go on)
  const painStop = (swap) => {
    const r = pendRef.current;
    if (r) commit({ feel: 'pain' });
    else { const session = ensureSession(); const row = { session_id: session, exercise_id: ex.id, set_no: setNo, weight_kg: ex.body ? 0 : w, reps, target_reps: rec.reps, feel: 'pain' }; logSet(row); setDone((d) => [...d, row]); }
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
  // Machine busy: which later exercises can safely be done now
  const ids = items.map((x) => x.id);
  const swapOptions = items.slice(i + 1).filter((x) => !x.finisher).map((x) => {
    const n = [...ids]; const from = items.indexOf(x); n.splice(from, 1); n.splice(i, 0, x.id);
    const bad = newConflicts(ids, n, exById); return { item: x, bad };
  });
  const resetSet = () => { setGo0({ start: 0, end: 0, paused: null }); warned.current = new Set(); if (armed) beginCount(); else setStage('ready'); };
  const swapTo = (x) => { const n = [...items]; n.splice(n.indexOf(x), 1); n.splice(i, 0, x); setItems(n); setSetNo(1); setBusyOpen(false); buzz(30); resetSet(); };
  const skipEx = () => { if (i >= items.length - 1) { done.length ? finishAll() : go('home'); return; } setI(i + 1); setSetNo(1); setPhase('work'); resetSet(); };

  if (phase === 'summary') {
    const vol = done.reduce((s, d) => s + (Number(d.weight_kg) || 0) * d.reps, 0); const mins = Math.max(1, Math.round((Date.now() - t0.current) / 60000));
    return (
      <div className="page summary">
        <div className="trophy"><Icon n="trophy" s={40} /></div>
        <h1>{t('greatWork')}</h1>
        <div className="stats">
          <div><b>{num(mins, lang)}</b><span>{t('duration')} ({t('min')})</span></div>
          <div><b>{num(done.length, lang)}</b><span>{t('totalSets')}</span></div>
          <div><b>{num(Math.round(vol), lang)}</b><span>{t('volume')} ({t('kg')})</span></div>
        </div>
        <p className="muted small center">{t('nextTime')}: {t('upNext')} — {pick(cat.plans.find((p) => p.id === month.next?.plan)?.name, lang) || month.next?.plan}{month.next?.date && ' · ' + month.next.date.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</p>
        <button className="btn btn-primary btn-lg" onClick={() => go('home')}>{t('toHome')}</button>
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
  const lastLabel = setNo >= totalSets ? (i >= items.length - 1 ? t('finishW') : t('nextEx')) : t('nextSet');
  const pause = () => setGo0((g) => (g.paused !== null ? { ...g, start: Date.now() - (dur - g.paused) * 1000, end: Date.now() + g.paused * 1000, paused: null } : { ...g, paused: Math.max(0, (g.end - Date.now()) / 1000) }));

  if (info) return <div className="workout-info"><ExerciseDetail id={info} onBack={() => setInfo(null)} /></div>;

  return (
    <div className="workout">
      <div className="wk-top">
        <button className="iconbtn" onClick={() => setQuit(true)} aria-label={t('quit')}><Icon n="close" /></button>
        <div className="wk-bar"><i style={{ width: progress * 100 + '%' }} /></div>
        <span className="muted tiny">{num(i + 1, lang)}/{num(items.length, lang)}</span>
      </div>
      <div className="wk-3d"><Viewer3D anim={ex.anim} group={ex.group} height={300} muscles={{ primary: ex.primary || [], secondary: ex.secondary || [] }} /></div>
      <div className="wk-body">
        {item.finisher && <span className="tag">{t('finisher')}</span>}
        <h2 onClick={() => setInfo(ex.id)} className="wk-name">{pick(ex.name, lang)} <Icon n="info" s={16} /></h2>
        <div className="wk-set">{t('set')} {num(setNo, lang)} {t('of')} {num(totalSets, lang)} · <span className="mode-tag">{t(auto ? 'mAuto' : 'mManual')}</span></div>
        <div className="reason"><Icon n="bolt" s={14} />{reasonTxt}{rec.reason === 'r_first' && <> · {pick(ex.rx.start, lang)}</>}</div>
        {!isTimed && !item.finisher && <div className="rir-line">{t(ex.body ? 'rirWarm' : 'rirCue')}</div>}
        {firstBig && setNo === 1 && <div className="warm-set"><Icon n="flame" s={14} />{t('warmSet')}</div>}

        {!(isTimed && stage === 'ready') && <div className={'tring' + (stage === 'done' ? ' is-done' : '') + (stage === 'count' ? ' is-count' : '')}>
          <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="ring-bg" /><circle cx="60" cy="60" r="52" className="ring-fg" style={{ strokeDasharray: 327, strokeDashoffset: stage === 'count' ? 327 * (1 - (cntEnd - now) / 3000) : stage === 'done' ? 0 : 327 * (1 - goLeft / Math.max(1, dur)) }} /></svg>
          <div>
            {stage === 'count' ? <><b className="cnt">{num(cnt, lang)}</b><span>{t('getReady')}</span></>
              : stage === 'done' ? <><Icon n="check" s={34} /><b className="done-t">{t('complete')}</b></>
              : <><b>{fmt(Math.ceil(goLeft), lang)}</b><span>{stage === 'go' ? (go0.paused !== null ? t('pause') : isTimed ? t('work') : t('tempo')) : t(isTimed ? 'target' : 'perSet')}</span></>}
          </div>
        </div>}
        {!isTimed && (
          <div className="inputs">
            {ex.body ? <div className="bodyw"><label className="lbl">{t('bodyW')}</label><b>{t('bodyW')}</b></div> : <div><label className="lbl">{unitW}</label><Stepper value={w} onChange={setW} step={ex.rx.inc || 1} max={400} /></div>}
            <div><label className="lbl">{t('reps')} <span className="muted">({num(rec.min, lang)}–{num(rec.max, lang)})</span></label><Stepper value={reps} onChange={setReps} min={0} max={50} /></div>
          </div>
        )}
        {isTimed && stage === 'ready' && (
          <div className="timer-box">
            <div className="lbl">{t('target')}</div>
            <div className="big-time">{fmt(ex.type === 'cardio' ? reps * 60 : reps, lang)}</div>
            <Stepper value={reps} onChange={setReps} step={ex.type === 'cardio' ? 1 : 5} min={ex.type === 'cardio' ? 1 : 10} max={ex.type === 'cardio' ? 60 : 180} unit={ex.type === 'cardio' ? t('min') : t('sec')} />
          </div>
        )}
      </div>
      <div className="wk-actions">
        {stage === 'ready' || stage === 'count'
          ? <button className="btn btn-ghost" onClick={() => (setNo === 1 && swapOptions.length ? setBusyOpen(true) : skipEx())}><Icon n="skip" s={16} />{setNo === 1 && swapOptions.length ? t('busy') : t('skipEx')}</button>
          : stage === 'go' ? <button className="btn btn-ghost" onClick={pause}><Icon n={go0.paused !== null ? 'play' : 'pause'} s={16} />{t(go0.paused !== null ? 'resume' : 'pause')}</button> : null}
        {stage === 'ready' && <button className="btn btn-primary btn-lg" onClick={startSet}><Icon n="play" s={18} />{t('start')}</button>}
        {stage !== 'ready' && <button className={'btn btn-primary btn-lg' + (stage === 'done' ? ' wide' : '')} onClick={() => endSet(stage === 'count' ? 0 : elapsed)}><Icon n="skip" s={18} />{lastLabel}</button>}
      </div>

      {phase === 'rest' && (
        <div className="rest">
          <div className="rest-label">{t('resting')}</div>
          <div className="ring">
            <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="ring-bg" /><circle cx="60" cy="60" r="52" className="ring-fg" style={{ strokeDasharray: 327, strokeDashoffset: 327 * (1 - left / Math.max(1, restTotal)) }} /></svg>
            <b>{fmt(left, lang)}</b>
          </div>
          <div className="rest-ctrl">
            <button className="btn btn-ghost" onClick={() => setRestEnd(restEnd - 15000)}>−{num(15, lang)}</button>
            <button className="btn btn-ghost" onClick={() => setRestEnd(restEnd + 15000)}>+{num(15, lang)}</button>
          </div>
          {doneBox}
          {feelBox}
          <div className="rest-next"><span className="muted tiny">{t('nextUp')} · {t('autoStart')}</span><b>{pick(ex.name, lang)} · {t('set')} {num(setNo, lang)}</b></div>
          <button className="btn btn-primary" onClick={restOver}><Icon n="skip" s={16} />{t('startNow')}</button>
        </div>
      )}

      <Sheet open={busyOpen} onClose={() => setBusyOpen(false)}>
        <h3>{t('busyTitle')}</h3><p className="muted small">{t('busySub')}</p>
        {swapOptions.map(({ item: x, bad }) => { const e2 = exById[x.id]; return (
          <div key={x.id} className={'swap-row ' + (bad.length ? 'no' : 'ok')}>
            <i className={bad.length ? 'dot-no' : 'dot-ok'} />
            <div className="li-main"><b>{pick(e2.name, lang)}</b>{bad.length > 0 && <span className="muted">{explain(bad[0], exById, t, lang, MUSCLES)}</span>}</div>
            {bad.length ? <button className="btn btn-ghost" onClick={() => buzz([120, 60, 120])}><Icon n="close" s={16} /></button> : <button className="btn btn-primary" onClick={() => swapTo(x)}>{t('doNow')}</button>}
          </div>); })}
        {!swapOptions.some((o) => !o.bad.length) && <p className="muted small" style={{ marginTop: 12 }}>{t('noSafe')}</p>}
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
        <h3>{t('quit')}</h3><p className="muted small">{t('quitSub')}</p>
        <div className="row-gap"><button className="btn btn-ghost" onClick={() => setQuit(false)}>{t('keepGoing')}</button>
          <button className="btn btn-danger" onClick={() => { setQuit(false); done.length || pendRef.current ? finishAll() : go('home'); }}>{t('endNow')}</button></div>
      </Sheet>
    </div>
  );
}
