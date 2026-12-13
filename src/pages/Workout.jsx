import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, FINISHER_SET } from '../store.jsx';
import { ExerciseDetail } from './Exercises.jsx';
import { Icon, Viewer3D, Stepper, Sheet } from '../ui.jsx';
import { recommend, restOf } from '../progress.js';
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

  // Rest timer
  const [restEnd, setRestEnd] = useState(0); const [now, setNow] = useState(Date.now()); const warned = useRef(new Set());
  useEffect(() => {
    if (phase !== 'rest') return;
    const id = setInterval(() => {
      const n = Date.now(); setNow(n); const left = Math.ceil((restEnd - n) / 1000);
      if (left <= 3 && left > 0 && !warned.current.has(left)) { warned.current.add(left); prefs.sound && beep(740, 0.1); }
      if (left <= 0) { clearInterval(id); prefs.sound && chime(); buzz([120, 60, 120]); say('Go. Next set.', 'শুরু করুন। পরের সেট।'); setPhase('work'); }
    }, 200);
    return () => clearInterval(id);
  }, [phase, restEnd]); // eslint-disable-line

  // Hold / cardio timer
  const [run, setRun] = useState(null); const [, force] = useState(0);
  useEffect(() => { if (!run) return; const id = setInterval(() => {
    force((x) => x + 1);
    const el = (Date.now() - run) / 1000; const goal = ex.type === 'cardio' ? reps * 60 : reps;
    if (el >= goal && !warned.current.has('goal')) { warned.current.add('goal'); prefs.sound && chime(); buzz(200); say('Target reached.', 'লক্ষ্য পূরণ হয়েছে।'); if (prefs.workMode === 'timed') completeRef.current && completeRef.current(ex.type === 'cardio' ? reps : goal); }
  }, 250); return () => clearInterval(id); }, [run]); // eslint-disable-line

  // Timed mode (Settings): each set runs for prefs.setSec seconds, a bell rings at 0, the set is saved
  // with the reps shown, then the rest timer runs and the next set starts by itself.
  // Default 45 s: about 12 reps at 2 s down + 1 s up (ACSM 2009: slow-moderate speed for beginners), plus setup.
  const timedMode = prefs.workMode === 'timed';
  const [ask, setAsk] = useState(false); // timed mode: after the bell, ask how many reps were really done
  const [armed, setArmed] = useState(false); // first set needs one tap (phones only play sound after a tap)
  const [tt, setTt] = useState({ end: 0, paused: null });
  const completeRef = useRef(null); const setKey = `${i}-${setNo}`;
  const liftTimed = timedMode && ex && ex.type !== 'time' && ex.type !== 'cardio';
  const setLen = prefs.setSec || 45;
  useEffect(() => { // start the set timer when a set begins
    if (!timedMode || !armed || phase !== 'work' || !ex) return;
    warned.current = new Set();
    if (liftTimed) setTt({ end: Date.now() + setLen * 1000, paused: null });
    else setRun(Date.now());
  }, [setKey, phase, armed]); // eslint-disable-line
  useEffect(() => {
    if (!liftTimed || !armed || phase !== 'work' || tt.paused !== null || !tt.end) return;
    const id = setInterval(() => {
      const left = Math.ceil((tt.end - Date.now()) / 1000); force((x) => x + 1);
      if (left <= 3 && left > 0 && !warned.current.has('t' + left)) { warned.current.add('t' + left); prefs.sound && beep(660, 0.08); }
      if (left <= 0) { clearInterval(id); setTt({ end: 0, paused: null }); prefs.sound && chime(); buzz([200, 80, 200]); setAsk(true); say('How many reps?', 'কত রেপ হলো?'); }
    }, 200);
    return () => clearInterval(id);
  }, [tt, phase, armed, liftTimed]); // eslint-disable-line

  if (!planOk || !items.length) return (
    <div className="page summary"><p className="muted center">{t('notFound')}</p><button className="btn btn-primary btn-lg" onClick={() => go('home')}>{t('toHome')}</button></div>
  );
  if (!ex) return null;
  const isTimed = ex.type === 'time' || ex.type === 'cardio';
  // NSCA: one light warm-up set (about half the weight, 8-10 easy reps) before the first big lift of the day
  const firstBig = ex.compound && items.findIndex((x) => exById[x.id]?.compound) === i;
  const totalSets = rec?.sets || 1;

  const completeSet = (value) => {
    // Ignore a second tap that arrives before the screen updates (stops duplicate sets)
    if (lockRef.current) return; lockRef.current = true; setTimeout(() => { lockRef.current = false; }, 600);
    unlockAudio();
    let session = sidRef.current; if (!session) { session = startSession(pid); sidRef.current = session; setSid(session); }
    const repsDone = value ?? reps;
    const row = { session_id: session, exercise_id: ex.id, set_no: item.finisher ? FINISHER_SET + setNo - 1 : setNo, weight_kg: isTimed || ex.body ? 0 : w, reps: repsDone, target_reps: isTimed ? reps : rec.reps, ...(feel && !isTimed ? { feel } : {}) };
    setFeel(null);
    logSet(row);
    setDone((d) => [...d, row]); warned.current = new Set(); setRun(null); setTt({ end: 0, paused: null });
    const lastSet = setNo >= totalSets; const lastEx = i >= items.length - 1;
    if (lastSet && lastEx) { finishAll(session); return; }
    const secs = restFor(ex);
    if (lastSet) { setI(i + 1); setSetNo(1); } else setSetNo(setNo + 1);
    setRestEnd(Date.now() + secs * 1000); setNow(Date.now()); setPhase('rest');
    prefs.sound && beep(520, 0.15); buzz(60);
    const nx = lastSet ? exById[items[i + 1].id] : ex;
    say(`Rest ${secs} seconds. Next: ${nx.name.en}.`, `বিশ্রাম ${secs} সেকেন্ড। এরপর ${nx.name.bn}।`);
  };
  completeRef.current = completeSet;
  // Pain: save the set as painful, drop this exercise for today, and offer a safe swap (or just go on)
  const painStop = (swap) => {
    let session = sidRef.current; if (!session) { session = startSession(pid); sidRef.current = session; setSid(session); }
    const row = { session_id: session, exercise_id: ex.id, set_no: setNo, weight_kg: w, reps, target_reps: rec.reps, feel: 'pain' };
    logSet(row); setDone((d) => [...d, row]); setFeel(null); setPainOpen(false); buzz(60);
    const n = items.filter((_, k) => k !== i); if (!n.length || i >= n.length) { finishAll(session); return; }
    setItems(n); setSetNo(1); setPhase('work'); setRun(null); warned.current = new Set();
    if (swap) setTimeout(() => setBusyOpen(true), 50);
  };
  const feelBox = !isTimed && !item.finisher && (
    <div className="feel"><span className="tiny muted">{t('feelQ')}</span>
      <div className="chips">{['easy', 'ok', 'hard', 'pain'].map((f) => <button key={f} className={(f === 'pain' ? 'pain ' : '') + (feel === f ? 'on' : '')} onClick={() => { setFeel(f); if (f === 'pain') { setAsk(false); setPainOpen(true); } }}>{t('f_' + f)}</button>)}</div>
    </div>);
  const finishAll = async (session) => { const s = session || sidRef.current; if (s) await finishSession(s, pid); setPhase('summary'); prefs.sound && chime(); say('Workout complete. Great job.', 'ওয়ার্কআউট শেষ। খুব ভালো।'); };
  // Machine busy: which later exercises can safely be done now
  const ids = items.map((x) => x.id);
  const swapOptions = items.slice(i + 1).filter((x) => !x.finisher).map((x) => {
    const n = [...ids]; const from = items.indexOf(x); n.splice(from, 1); n.splice(i, 0, x.id);
    const bad = newConflicts(ids, n, exById); return { item: x, bad };
  });
  const swapTo = (x) => { const n = [...items]; n.splice(n.indexOf(x), 1); n.splice(i, 0, x); setItems(n); setSetNo(1); setRun(null); setBusyOpen(false); buzz(30); };
  const skipEx = () => { if (i >= items.length - 1) { done.length ? finishAll() : go('home'); return; } setI(i + 1); setSetNo(1); setPhase('work'); setRun(null); warned.current = new Set(); };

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
  const left = Math.max(0, Math.ceil((restEnd - now) / 1000)); const restTotal = restFor(phase === 'rest' && setNo === 1 && i > 0 ? exById[items[i - 1].id] : ex);
  const el = run ? (Date.now() - run) / 1000 : 0;
  const reasonTxt = item.finisher ? t('finisherWhy') : t(rec.reason);
  const unitW = ex.type === 'assist' ? t('helpKg') : t('kg');
  // Manual mode: Next set → Next exercise → Complete
  const lastLabel = setNo >= totalSets ? (i >= items.length - 1 ? t('complete') : t('nextEx')) : t('done');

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
        <div className="wk-set">{t('set')} {num(setNo, lang)} {t('of')} {num(totalSets, lang)}</div>
        <div className="reason"><Icon n="bolt" s={14} />{reasonTxt}{rec.reason === 'r_first' && <> · {pick(ex.rx.start, lang)}</>}</div>
        {!isTimed && !item.finisher && <div className="rir-line">{t(ex.body ? 'rirWarm' : 'rirCue')}</div>}
        {firstBig && setNo === 1 && <div className="warm-set"><Icon n="flame" s={14} />{t('warmSet')}</div>}

        {liftTimed && armed && (
          <div className="tring">
            <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="ring-bg" /><circle cx="60" cy="60" r="52" className="ring-fg" style={{ strokeDasharray: 327, strokeDashoffset: 327 * (1 - (tt.paused ?? Math.max(0, (tt.end - Date.now()) / 1000)) / setLen) }} /></svg>
            <div><b>{fmt(Math.ceil(tt.paused ?? Math.max(0, (tt.end - Date.now()) / 1000)), lang)}</b><span>{t('work')} · {t('bellAt0')}</span></div>
          </div>
        )}
        {liftTimed && armed && <div className="tempo"><i /><span>{t('tempo')}</span></div>}
        {!isTimed && (
          <div className="inputs">
            {ex.body ? <div className="bodyw"><label className="lbl">{t('bodyW')}</label><b>{t('bodyW')}</b></div> : <div><label className="lbl">{unitW}</label><Stepper value={w} onChange={setW} step={ex.rx.inc || 1} max={400} /></div>}
            <div><label className="lbl">{t('reps')} <span className="muted">({num(rec.min, lang)}–{num(rec.max, lang)})</span></label><Stepper value={reps} onChange={setReps} min={0} max={50} /></div>
          </div>
        )}
        {isTimed && (
          <div className="timer-box">
            <div className="lbl">{t('target')}: {num(reps, lang)} {ex.type === 'cardio' ? t('minutes') : t('seconds')}</div>
            <div className="big-time">{fmt(el, lang)}</div>
            {!run && <Stepper value={reps} onChange={setReps} step={ex.type === 'cardio' ? 1 : 5} min={ex.type === 'cardio' ? 1 : 10} max={ex.type === 'cardio' ? 60 : 180} unit={ex.type === 'cardio' ? t('min') : t('sec')} />}
          </div>
        )}
        {!timedMode && feelBox}
      </div>
      <div className="wk-actions">
        <button className="btn btn-ghost" onClick={() => (setNo === 1 && swapOptions.length ? setBusyOpen(true) : skipEx())}><Icon n="skip" s={16} />{setNo === 1 && swapOptions.length ? t('busy') : t('skipEx')}</button>
        {timedMode && !armed && <button className="btn btn-primary btn-lg" onClick={() => { unlockAudio(); say('Go.', 'শুরু।'); setArmed(true); }}><Icon n="play" s={18} />{t('start')}</button>}
        {liftTimed && armed && <button className="btn btn-ghost" onClick={() => setTt(tt.paused !== null ? { end: Date.now() + tt.paused * 1000, paused: null } : { end: tt.end, paused: Math.max(0, (tt.end - Date.now()) / 1000) })}><Icon n={tt.paused !== null ? 'play' : 'pause'} s={16} />{t(tt.paused !== null ? 'resume' : 'pause')}</button>}
        {liftTimed && armed && <button className="btn btn-primary btn-lg" onClick={() => { setTt({ end: 0, paused: null }); setAsk(true); }}><Icon n="skip" s={18} />{lastLabel}</button>}
        {!timedMode && !isTimed && <button className="btn btn-primary btn-lg" onClick={() => completeSet()}><Icon n="check" s={18} />{lastLabel}</button>}
        {!timedMode && isTimed && !run && <button className="btn btn-primary btn-lg" onClick={() => { unlockAudio(); warned.current = new Set(); setRun(Date.now()); say('Go.', 'শুরু।'); }}><Icon n="play" s={18} />{t('startTimer')}</button>}
        {isTimed && run && (!timedMode || armed) && <button className="btn btn-primary btn-lg" onClick={() => completeSet(ex.type === 'cardio' ? Math.max(1, Math.round(el / 60)) : Math.round(el))}><Icon n="check" s={18} />{t('stop')}</button>}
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
          <div className="rest-next"><span className="muted tiny">{t('nextUp')}</span><b>{pick(ex.name, lang)} · {t('set')} {num(setNo, lang)}</b></div>
          <button className="btn btn-primary" onClick={() => setPhase('work')}><Icon n="skip" s={16} />{t('skip')}</button>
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
      <Sheet open={ask} onClose={() => {}}>
        <h3>{t('howMany')}</h3><p className="muted small">{t('howManySub')}</p>
        <div style={{ margin: '14px 0' }}><Stepper value={reps} onChange={setReps} min={0} max={50} unit={t('reps')} big /></div>
        {feelBox}
        <button className="btn btn-primary btn-lg" onClick={() => { setAsk(false); completeSet(reps); }}><Icon n="check" s={18} />{t('saveSet')}</button>
      </Sheet>
      <Sheet open={painOpen} onClose={() => { setPainOpen(false); setFeel(null); }}>
        <h3>{t('painT')}</h3><p className="muted small">{t('painSub')}</p>
        <div className="row-gap"><button className="btn btn-ghost" onClick={() => painStop(false)}>{t('painSkip')}</button>
          <button className="btn btn-primary" onClick={() => painStop(true)}>{t('painSwap')}</button></div>
      </Sheet>
      <Sheet open={quit} onClose={() => setQuit(false)}>
        <h3>{t('quit')}</h3><p className="muted small">{t('quitSub')}</p>
        <div className="row-gap"><button className="btn btn-ghost" onClick={() => setQuit(false)}>{t('keepGoing')}</button>
          <button className="btn btn-danger" onClick={() => { setQuit(false); done.length ? finishAll() : go('home'); }}>{t('endNow')}</button></div>
      </Sheet>
    </div>
  );
}
