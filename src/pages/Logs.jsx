import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Seg, Toggle, Stepper, Sheet } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { groupSessions, workModeOf, TEMPO } from '../progress.js';
import { BmiGauge, Onboarding, DaysPicker, daysOk, LevelPick } from './Auth.jsx';
import { ACCENTS, accentFor } from '../theme.js';
import { ftIn, mondayOf } from '../schedule.js';
import { ProfilePhoto } from '../photo.jsx';
import { FoodCard, CalendarCard, weightsOf } from '../extras.jsx';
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
  const { t, lang, sessions, logs, exById, cat, go, todayPlan } = useApp();
  // Finished workouts, and unfinished ones that have saved sets (app closed or ended early): their sets count too
  const shown = useMemo(() => { const has = new Set(logs.map((l) => l.session_id)); return sessions.filter((s) => s && (s.finished_at || has.has(s.id))); }, [sessions, logs]);
  const [open, setOpen] = useState(null);
  const weighted = cat.exercises.filter((e) => e.type === 'weight' && logs.some((l) => l.exercise_id === e.id));
  const [exSel, setExSel] = useState(null); const sel = exSel || weighted[0]?.id;
  const points = useMemo(() => groupSessions(logs.filter((l) => l.exercise_id === sel)).reverse().map((s) => ({ y: Math.max(...s.sets.map((x) => Number(x.weight_kg) || 0)) })), [logs, sel]);
  const dateFmt = (d) => new Date(d).toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="page">
            {weighted.length > 0 && (
        <section className="card">
          <h3>{t('progress')}</h3><p className="muted tiny">{t('bestSet')}</p>
          <div className="chips scroll">{weighted.map((e) => <button key={e.id} className={'chip sm' + (sel === e.id ? ' on' : '')} onClick={() => setExSel(e.id)}>{pick(e.name, lang)}</button>)}</div>
          <Chart points={points} lang={lang} />
        </section>
      )}
      {!shown.length && <div className="empty-card"><span className="empty-ic"><Icon n="chart" s={30} /></span><h3>{t('noLogs')}</h3><p className="muted small">{t('noLogsSub')}</p><button className="btn btn-primary" onClick={() => go(todayPlan ? 'workout/' + todayPlan : 'home')}><Icon n="play" s={16} />{t('startFirst')}</button></div>}
      <div className="list">
        {shown.map((s) => {
          const sl = logs.filter((l) => l.session_id === s.id); const byEx = [...new Set(sl.map((l) => l.exercise_id))];
          const end = s.finished_at || sl.reduce((m, l) => (l.created_at > m ? l.created_at : m), s.started_at);
          const mins = s.active_sec ? Math.max(1, Math.round(s.active_sec / 60)) : Math.max(1, Math.round((new Date(end) - new Date(s.started_at)) / 60000));
          return (
            <div key={s.id} className="card sess">
              <button className="sess-head" onClick={() => setOpen(open === s.id ? null : s.id)}>
                <div className="sess-badge">{/^CU/.test(s.plan_key) ? "Cu" : s.plan_key}</div>
                <div className="li-main"><b>{dateFmt(s.started_at)}</b><span className="muted tiny">{num(mins, lang)} {t('min')} · {num(sl.length, lang)} {t('totalSets')}{!s.finished_at ? <> · {t('notFinished')}</> : s.status === 'partial' ? <> · {t('stPart').split(' ·')[0]}</> : null}</span></div>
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

export function Profile() {
  const { t, lang, prefs, profile, bmi, user } = useApp();
  const [editing, setEditing] = useState(false);
  if (editing) return <Onboarding edit onDone={() => setEditing(false)} />;
  return (
    <div className="page">
      {prefs.setupSkipped && <button className="nudge" onClick={() => setEditing(true)}><span className="empty-ic sm"><Icon n="user" s={18} /></span><span><b>{t('finishProfile')}</b><small className="muted">{t('finishProfileSub')}</small></span><span className="chev"><Icon n="back" s={16} /></span></button>}
      <section className="card">
        <div className="row-between"><div className="prof"><ProfilePhoto /><div><b>{profile?.name}</b><span className="muted tiny">{user?.email}</span></div></div>
          <button className="btn btn-ghost sm" onClick={() => setEditing(true)}>{t('edit')}</button></div>
        <div className="pstats"><div><b>{num(profile?.age || 0, lang)}</b><span>{t('age')}</span></div><div>{prefs.heightUnit === 'ft' ? <b>{num(ftIn(Number(profile?.height_cm) || 0)[0], lang)}′{num(ftIn(Number(profile?.height_cm) || 0)[1], lang)}″</b> : <b>{num(Number(profile?.height_cm) || 0, lang)}</b>}<span>{prefs.heightUnit === 'ft' ? t('ft') : t('cmU')}</span></div><div><b>{num(Number(profile?.weight_kg) || 0, lang)}</b><span>{t('kg')}</span></div></div>
        {!prefs.setupSkipped && <BmiGauge bmi={bmi} h={Number(profile?.height_cm)} w={Number(profile?.weight_kg)} />}
      </section>
      {weightsOf(prefs).length > 1 && <section className="card"><h3>{t('weightChart')}</h3><p className="muted tiny">{t('kg')}</p><Chart points={weightsOf(prefs).map((w) => ({ y: Number(w.kg) }))} lang={lang} /></section>}
      {!prefs.setupSkipped && <FoodCard />}
      <p className="tiny muted pad">{t('disclaimer')}</p>
    </div>
  );
}

export function Settings() {
  const { t, lang, prefs, setPrefs, profile, saveProfile, deleteAccount, go } = useApp();
  const [delOpen, setDelOpen] = useState(false); const [delBusy, setDelBusy] = useState(false); const [delErr, setDelErr] = useState(false);
  const doDelete = async () => { setDelBusy(true); setDelErr(false); try { await deleteAccount(); } catch { setDelErr(true); setDelBusy(false); } };
  // Show an error instead of failing silently
  const save = async (patch) => { try { await saveProfile(patch); } catch { alert(t('error')); } };
  // Rest time: change on screen at once, save once 0.7 s after the last tap
  const [restSec, setRestSec] = useState(profile?.rest_sec || 90); const restTimer = useRef(null);
  useEffect(() => () => clearTimeout(restTimer.current), []);
  const changeRest = (v) => { setRestSec(v); clearTimeout(restTimer.current); restTimer.current = setTimeout(() => save({ rest_sec: v }), 700); };
  const dv = { mode: prefs.dayMode || ((profile?.days_per_week || 3) === 3 ? 'rec' : 'n'), days: profile?.days_per_week || 3, customDays: prefs.customDays };
  const changeDays = async (x) => {
    if (!daysOk(x)) { setPrefs({ dayMode: x.mode, customDays: x.customDays }); return; }
    // A new day choice keeps the 4-week plan where it is (week 3 stays week 3); only a profile without a start date gets one
    await setPrefs({ dayMode: x.mode, customDays: x.customDays });
    if (x.days !== profile?.days_per_week || !profile?.plan_start) await save({ days_per_week: x.days, ...(profile?.plan_start ? {} : { plan_start: mondayOf(new Date()) }) });
  };
  return (
    <div className="page settings">
      <section className="card">
        <h3>{t('language')}</h3>
        <Seg options={[['bn', 'বাংলা'], ['en', 'English']]} value={lang} onChange={(v) => setPrefs({ lang: v })} />
      </section>
      <section className="card">
        <h3>{t('theme')} · {t('appColor')}</h3>
        <Seg options={[['dark', t('amoled')], ['light', t('white')]]} value={prefs.theme} onChange={(v) => setPrefs({ theme: v })} />
        <div className="swatches" role="radiogroup" aria-label={t('appColor')}>
          {ACCENTS.map((a) => <button key={a.id} role="radio" aria-checked={accentFor(prefs, profile) === a.id} aria-label={a.id} className={'sw' + (accentFor(prefs, profile) === a.id ? ' on' : '')} style={{ background: a.grad }} onClick={() => setPrefs({ accent: a.id, accentPicked: true })} />)}
        </div>
      </section>
      <section className="card">
        <h3>{t('restTimer')}</h3>
        <Seg options={[['auto', t('recommended')], ['mine', t('custom')]]} value={prefs.restMode === 'mine' ? 'mine' : 'auto'} onChange={(v) => setPrefs({ restMode: v })} />
        {prefs.restMode === 'mine' ? <div style={{ marginTop: 10 }}><Stepper value={Math.max(60, restSec)} step={15} min={60} max={180} unit={t('sec')} onChange={changeRest} /></div> : <p className="tiny muted" style={{ marginTop: 8 }}>{t('restRecSub')}</p>}
      </section>
      <section className="card">
        <h3>{t('workMode')}</h3>
        <Seg options={[['auto', t('mAuto')], ['manual', t('mManual')]]} value={workModeOf(prefs)} onChange={(v) => setPrefs({ workMode: v, modeV2: true })} />
        <p className="tiny muted" style={{ marginTop: 8 }}>{t(workModeOf(prefs) === 'auto' ? 'autoSub' : 'manualSub2')}</p>
        <div className="srow"><span className="srow-l">{t('setTime')} ({t('sec')})</span></div>
        <Seg options={[['auto', t('mAutoT')], ...[30, 45, 60, 90, 120].map((x) => [x, num(x, lang)])]} value={typeof prefs.setTime === 'number' ? prefs.setTime : 'auto'} onChange={(v) => setPrefs({ setTime: v === 'auto' ? 'auto' : Number(v) })} />
        <p className="tiny muted" style={{ marginTop: 8 }}>{t('setTimeRec2')} {t('perEx').replace('{n}', num(Math.round((3 * (typeof prefs.setTime === 'number' ? prefs.setTime : 12 * TEMPO + 3) + 2 * (prefs.restMode === 'mine' ? Math.max(60, restSec) : 90) + 9) / 60), lang))}</p>
      </section>
      <section className="card">
        <LevelPick value={prefs.level || 'beg'} onChange={(v) => setPrefs({ level: v })} age={profile?.age} head />
      </section>
      <section className="card">
        <h3>{t('daysQ')}</h3>
        <DaysPicker value={dv} onChange={changeDays} level={prefs.level || 'beg'} youth={Number(profile?.age) > 0 && Number(profile.age) < 18} />
      </section>
      <section className="card">
        <div className="srow"><span className="srow-l">{t('warmToggle')}</span><Toggle label={t('warmToggle')} on={prefs.armWarm === true} onChange={(v) => setPrefs({ armWarm: v })} /></div>
        <div className="srow"><span className="srow-l">{t('coolToggle')}</span><Toggle label={t('coolToggle')} on={prefs.cooldown !== false} onChange={(v) => setPrefs({ cooldown: v })} /></div>
        <div className="srow"><span className="srow-l">{t('sound')}</span><Toggle label={t('sound')} on={prefs.sound} onChange={(v) => setPrefs({ sound: v })} /></div>
        <div className="srow"><span className="srow-l">{t('voice')}</span><Toggle label={t('voice')} on={prefs.voice} onChange={(v) => setPrefs({ voice: v })} /></div>
        <div className="srow"><span className="srow-l">{t('height')}</span><Seg options={[['cm', t('cmU')], ['ft', t('feet')]]} value={prefs.heightUnit || 'cm'} onChange={(v) => setPrefs({ heightUnit: v })} /></div>
        <button className="btn btn-ghost sm" onClick={() => { unlockAudio(); chime(); if (prefs.voice) { const ok = speak(lang === 'bn' ? 'বিশ্রাম ষাট সেকেন্ড' : 'Rest sixty seconds', lang); if (ok === false) speak('Rest sixty seconds', 'en'); } }}><Icon n="sound" s={16} />{t('testSound')}</button>
      </section>
      <CalendarCard />
      <section className="card">
        <h3>{t('hqTitle')}</h3>
        <p className="tiny muted">{t('hqAskSub')}</p>
        <button className="btn btn-ghost sm" style={{ marginTop: 10 }} onClick={() => go('health')}><Icon n="heart" s={16} />{t('hqOpen')}</button>
      </section>
      <section className="card">
        <h3>{t('delAcc')}</h3>
        <p className="tiny muted">{t('delAccSub')}</p>
        <button className="btn btn-danger sm" style={{ marginTop: 10 }} onClick={() => { setDelErr(false); setDelOpen(true); }}>{t('delAcc')}</button>
      </section>
      <Sheet open={delOpen} onClose={() => !delBusy && setDelOpen(false)}>
        <h3>{t('delAccQ')}</h3>
        <p className="muted">{t('delAccBody')}</p>
        {delErr && <p className="danger-text" role="alert">{t('delAccFail')}</p>}
        <div className="row-gap">
          <button className="btn btn-ghost" disabled={delBusy} onClick={() => setDelOpen(false)}>{t('cancel')}</button>
          <button className="btn btn-danger" disabled={delBusy} onClick={doDelete}>{delBusy ? '…' : t('delAccYes')}</button>
        </div>
      </Sheet>
    </div>
  );
}
