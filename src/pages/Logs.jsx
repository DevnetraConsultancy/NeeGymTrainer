import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Seg, Toggle, Stepper } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { groupSessions } from '../progress.js';
import { BmiGauge, Onboarding } from './Auth.jsx';
import { ftIn, mondayOf } from '../schedule.js';
import { unlockAudio, chime, speak } from '../audio.js';

function Chart({ points, lang }) {
  if (points.length < 2) return null;
  const W = 320, H = 130, pad = 24; const ys = points.map((p) => p.y); const lo = Math.min(...ys), hi = Math.max(...ys); const span = hi - lo || 1;
  const xy = points.map((p, i) => [pad + (i * (W - pad * 2)) / (points.length - 1), H - pad - ((p.y - lo) / span) * (H - pad * 2)]);
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".28" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient></defs>
      <path d={d + ` L${xy.at(-1)[0]} ${H - pad} L${xy[0][0]} ${H - pad} Z`} fill="url(#cg)" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {xy.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="var(--card)" stroke="var(--accent)" strokeWidth="2" />)}
      <text x={pad} y={14} className="chart-t">{num(hi, lang)}</text><text x={pad} y={H - 6} className="chart-t">{num(lo, lang)}</text>
    </svg>
  );
}

export function Logs() {
  const { t, lang, finished, logs, exById, cat } = useApp();
  const [open, setOpen] = useState(null);
  const weighted = cat.exercises.filter((e) => e.type === 'weight' && logs.some((l) => l.exercise_id === e.id));
  const [exSel, setExSel] = useState(null); const sel = exSel || weighted[0]?.id;
  const points = useMemo(() => groupSessions(logs.filter((l) => l.exercise_id === sel)).reverse().map((s) => ({ y: Math.max(...s.sets.map((x) => Number(x.weight_kg) || 0)) })), [logs, sel]);
  const dateFmt = (d) => new Date(d).toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="page">
      <header className="top"><h1>{t('logsTitle')}</h1></header>
      {weighted.length > 0 && (
        <section className="card">
          <h3>{t('progress')}</h3><p className="muted tiny">{t('bestSet')}</p>
          <div className="chips scroll">{weighted.map((e) => <button key={e.id} className={'chip sm' + (sel === e.id ? ' on' : '')} onClick={() => setExSel(e.id)}>{pick(e.name, lang)}</button>)}</div>
          <Chart points={points} lang={lang} />
        </section>
      )}
      {!finished.length && <div className="empty"><Icon n="chart" s={36} /><p className="muted">{t('noLogs')}</p></div>}
      <div className="list">
        {finished.map((s) => {
          const sl = logs.filter((l) => l.session_id === s.id); const byEx = [...new Set(sl.map((l) => l.exercise_id))];
          const mins = Math.max(1, Math.round((new Date(s.finished_at) - new Date(s.started_at)) / 60000));
          return (
            <div key={s.id} className="card sess">
              <button className="sess-head" onClick={() => setOpen(open === s.id ? null : s.id)}>
                <div className="sess-badge">{s.plan_key}</div>
                <div className="li-main"><b>{dateFmt(s.started_at)}</b><span className="muted tiny">{num(mins, lang)} {t('min')} · {num(sl.length, lang)} {t('totalSets')}</span></div>
                <Icon n="back" s={18} style={{ transform: open === s.id ? 'rotate(90deg)' : 'rotate(-90deg)' }} />
              </button>
              {open === s.id && <div className="sess-body">{byEx.map((id) => (
                <div key={id} className="sess-ex"><b>{pick(exById[id]?.name, lang)}</b>
                  <span className="muted small">{sl.filter((l) => l.exercise_id === id).sort((a, b) => a.set_no - b.set_no).map((l) => exById[id]?.type === 'weight' || exById[id]?.type === 'assist' ? `${num(Number(l.weight_kg), lang)}×${num(l.reps, lang)}` : num(l.reps, lang)).join('  ·  ')}</span></div>
              ))}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Settings() {
  const { t, lang, prefs, setPrefs, profile, saveProfile, bmi, signOut, user } = useApp();
  const [editing, setEditing] = useState(false);
  // Show an error instead of failing silently
  const save = async (patch) => { try { await saveProfile(patch); } catch { alert(t('error')); } };
  // Rest time: change on screen at once, save once 0.7 s after the last tap
  const [restSec, setRestSec] = useState(profile?.rest_sec || 90); const restTimer = useRef(null);
  useEffect(() => () => clearTimeout(restTimer.current), []);
  const changeRest = (v) => { setRestSec(v); clearTimeout(restTimer.current); restTimer.current = setTimeout(() => save({ rest_sec: v }), 700); };
  if (editing) return <Onboarding edit onDone={() => setEditing(false)} />;
  const Row = ({ ic, label, children }) => <div className="srow"><span className="srow-ic"><Icon n={ic} s={18} /></span><span className="srow-l">{label}</span><div>{children}</div></div>;
  return (
    <div className="page">
      <header className="top"><h1>{t('nav_set')}</h1></header>
      <section className="card">
        <div className="row-between"><div className="prof"><div className="avatar lg"><Icon n="user" s={26} /></div><div><b>{profile?.name}</b><span className="muted tiny">{user?.email}</span></div></div>
          <button className="btn btn-ghost sm" onClick={() => setEditing(true)}>{t('edit')}</button></div>
        <div className="pstats"><div><b>{num(profile?.age || 0, lang)}</b><span>{t('age')}</span></div><div>{prefs.heightUnit === 'ft' ? <b>{num(ftIn(Number(profile?.height_cm) || 0)[0], lang)}′{num(ftIn(Number(profile?.height_cm) || 0)[1], lang)}″</b> : <b>{num(Number(profile?.height_cm) || 0, lang)}</b>}<span>{prefs.heightUnit === 'ft' ? t('ft') : 'cm'}</span></div><div><b>{num(Number(profile?.weight_kg) || 0, lang)}</b><span>{t('kg')}</span></div></div>
        <BmiGauge bmi={bmi} />
      </section>
      <section className="card">
        <Row ic="globe" label={t('language')}><Seg options={[['bn', 'বাংলা'], ['en', 'English']]} value={lang} onChange={(v) => setPrefs({ lang: v })} /></Row>
        <Row ic="moon" label={t('theme')}><Seg options={[['dark', t('dark')], ['light', t('light')]]} value={prefs.theme} onChange={(v) => setPrefs({ theme: v })} /></Row>
      </section>
      <section className="card">
        <h3>{t('daysQ')}</h3>
        <div className="srow"><span className="srow-l">{t('planStyle')}</span><Seg options={[['full', t('styleFull')], ['focus', t('focus')]]} value={prefs.planStyle === 'focus' ? 'focus' : 'full'} onChange={(v) => setPrefs({ planStyle: v })} /></div>
        <div className="days-pick">{[2, 3, 4, 5, 6].map((d) => <button key={d} className={profile?.days_per_week === d ? 'on' : ''} onClick={() => profile?.days_per_week !== d && save({ days_per_week: d, plan_start: mondayOf(new Date()) })}><b>{num(d, lang)}</b><span>{t('daysShort')}</span></button>)}</div>
        <p className="tiny muted" style={{ marginTop: 8 }}>{prefs.planStyle === 'focus' ? t('focusNote') : t('daysNote' + ((profile?.days_per_week || 3) >= 5 ? 'Hi' : ''))}</p>
        <div className="srow" style={{ marginTop: 6 }}><span className="srow-l">{t('height')}</span><Seg options={[['cm', 'cm'], ['ft', t('feet')]]} value={prefs.heightUnit || 'cm'} onChange={(v) => setPrefs({ heightUnit: v })} /></div>
      </section>
      <section className="card">
        <h3>{t('restTimer')}</h3>
        <div className="srow"><span className="srow-l">{t('restAuto')}</span><Toggle on={prefs.restMode === 'auto'} onChange={(v) => setPrefs({ restMode: v ? 'auto' : 'mine' })} /></div>
        {prefs.restMode === 'mine' && <div className="srow col"><span className="srow-l">{t('restMine')}</span><Stepper value={restSec} step={15} min={30} max={300} unit={t('sec')} onChange={changeRest} /></div>}
      </section>
      <section className="card">
        <h3>{t('audio')}</h3>
        <div className="srow"><span className="srow-l">{t('sound')}</span><Toggle on={prefs.sound} onChange={(v) => setPrefs({ sound: v })} /></div>
        <div className="srow"><span className="srow-l">{t('voice')}</span><Toggle on={prefs.voice} onChange={(v) => setPrefs({ voice: v })} /></div>
        <button className="btn btn-ghost sm" onClick={() => { unlockAudio(); chime(); if (prefs.voice) { const ok = speak(lang === 'bn' ? 'বিশ্রাম ষাট সেকেন্ড' : 'Rest sixty seconds', lang); if (ok === false) speak('Rest sixty seconds', 'en'); } }}><Icon n="sound" s={16} />{t('testSound')}</button>
      </section>
      <p className="tiny muted pad">{t('disclaimer')}</p>
      <button className="btn btn-ghost danger-text" onClick={signOut}><Icon n="logout" s={18} />{t('signOut')}</button>
    </div>
  );
}
