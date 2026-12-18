import GymWall from '../GymWall.jsx';
import { splitFor, fewDaysNote, LEVELS } from '../coach.js';
import React, { useMemo, useState } from 'react';
import { db } from '../neon.js';
import { useApp } from '../store.jsx';
import { Logo, Viewer3D, Seg, Stepper, Icon, COPYRIGHT } from '../ui.jsx';
import { bmiOf, bmiCat } from '../progress.js';
import { hasAdjacent } from '../schedule.js';
import { num } from '../i18n.js';
import { HealthQuestions, HealthResult, LimitsPick, healthState, hqDone, hqSave } from '../health.jsx';
import { ftIn, toCm, mondayOf } from '../schedule.js';

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);

export function Login() {
  const { t, lang, setPrefs } = useApp();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const google = async () => { setBusy(true); setErr(''); try { await db.auth.signIn.social({ provider: 'google', callbackURL: location.origin + '/' }); } catch (e) { setErr(e?.message || t('error')); setBusy(false); } };
  return (
    <div className="login">
      <GymWall />
      <div className="login-top">
        <div className="brand"><Logo s={40} /><span>NeeAtGym</span></div>
        <button className="lang-btn" onClick={() => setPrefs({ lang: lang === 'bn' ? 'en' : 'bn' })} aria-label="Language"><Icon n="globe" s={12} />{lang === 'bn' ? 'EN' : 'বাং'}</button>
      </div>
      <div className="login-body">
        <div className="login-head">
          <h1>{t('loginTitle')}</h1>
          <p>{t('loginSub')}</p>
        </div>
        <button className="btn-google" onClick={google} disabled={busy}>{busy ? <span className="spin sm" /> : <GoogleG />}<span>{t('google')}</span></button>
        {err && <div className="err">{err}</div>}
      </div>
      {/* Google OAuth verification needs a privacy link on the home page, so it stays here as small footer text. */}
      <footer className="login-foot"><span>{COPYRIGHT}</span><i /><a href={'/privacy.html' + (lang === 'bn' ? '#bn' : '#en')}>{t('nav_privacy')}</a></footer>
    </div>
  );
}

export function BmiGauge({ bmi, h, w }) {
  const { t, lang } = useApp(); if (!bmi) return null;
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / (35 - 15)) * 100)); const cat = bmiCat(bmi);
  return (
    <div className="bmi">
      <div className="bmi-head"><div><span className="muted">{t('bmi')}</span><b>{num(bmi, lang)}</b></div><span className={'pill ' + cat}>{t(cat)}</span></div>
      <div className="bmi-bar"><i style={{ flex: 3.5 }} /><i style={{ flex: 6.5 }} /><i style={{ flex: 5 }} /><i style={{ flex: 5 }} /><b style={{ left: pos + '%' }} /></div>
      <div className="bmi-scale"><span>{num(15, lang)}</span><span>{num(18.5, lang)}</span><span>{num(25, lang)}</span><span>{num(30, lang)}</span><span>{num(35, lang)}</span></div>
      <p className="tiny muted">{t('bmiAsia')}</p>
      {h > 0 && w > 0 && <div className="bmi-how"><b>{t('bmiHow')}</b><span>{t('bmiFormula')}</span>
        <span>{t('bmiYours')}: {num(w, lang)} ÷ ({num((h / 100).toFixed(2), lang)} × {num((h / 100).toFixed(2), lang)}) = <b>{num(bmi, lang)}</b></span></div>}
    </div>
  );
}


// Days per week: Recommended (3 full-body days: every muscle 2-3x a week, ACSM 2026 / WHO 2020),
// a quick 2-6 pick, the user's own weekdays, or Flexible (no fixed days; 48 h rest per muscle).
// value = { mode: 'rec'|'n'|'custom'|'flex', days, customDays: [0..6] (0 = Monday) }
export function DaysPicker({ value, onChange, level = 'beg', youth = false }) {
  const { t, lang } = useApp(); const v = value;
  const lc = { level: youth && level === 'adv' ? 'int' : level, youth }; const sp = splitFor(lc, v.days);
  const note = v.days <= 3 ? 'daysNote' : sp === 'full' ? 'daysNoteBeg' : sp === 'ul' ? (v.days === 4 ? 'daysNote4' : 'daysNoteUL') : 'daysNote56';
  const cd = v.customDays || [0, 2, 4];
  const toggleDay = (i) => { const n = cd.includes(i) ? cd.filter((x) => x !== i) : [...cd, i].sort((a, b) => a - b); if (n.length > 6) return; onChange({ mode: 'custom', days: Math.max(2, n.length), customDays: n }); };
  return (
    <div className="dpick">
      <button className={'dcard rec' + (v.mode === 'rec' ? ' on' : '')} onClick={() => onChange({ mode: 'rec', days: 3, customDays: v.customDays })}>
        <span className="row-between"><b className="rec-t"><Icon n="trophy" s={15} />{t('recDays')}</b><span className="tag">{t('bestStart')}</span></span>
        <small>{t('recDaysSub')}</small>
      </button>
      <span className="lbl">{t('orPick')}</span>
      <div className="days-pick">{[2, 3, 4, 5, 6].map((d) => <button key={d} className={v.mode === 'n' && v.days === d ? 'on' : ''} onClick={() => onChange({ mode: 'n', days: d, customDays: v.customDays })}><b>{num(d, lang)}</b><span>{t('daysShort')}</span></button>)}</div>
      {v.mode === 'n' && <p className={'tiny ' + (note === 'daysNote56' ? 'warn-text' : 'muted')}>{t(note)}</p>}
      {fewDaysNote(lc, v.days) && <p className="tiny warn-text">{t('advFewDays')}</p>}
      <div className={'dcard' + (v.mode === 'custom' ? ' on' : '')} onClick={() => v.mode !== 'custom' && onChange({ mode: 'custom', days: Math.max(2, cd.length), customDays: cd })} role="button">
        <b>{t('customDays')}</b>
        <div className="wdays">{t('days').map((d, i) => <button key={i} className={v.mode === 'custom' && cd.includes(i) ? 'on' : ''} onClick={(e) => { e.stopPropagation(); toggleDay(i); }}>{d}</button>)}</div>
        {v.mode === 'custom' && cd.length <= 3 && hasAdjacent(cd) ? <small className="bad-text">{t('noAdjacent')}</small> : <small>{t('customDaysSub')}</small>}
      </div>
      <button className={'dcard' + (v.mode === 'flex' ? ' on' : '')} onClick={() => onChange({ mode: 'flex', days: v.days || 3, customDays: v.customDays })}>
        <b>{t('flex')}</b><small>{t('flexSub')}</small>
      </button>
    </div>
  );
}
// Gym experience (ACSM 2009 training status): New (< 6 months) / Some (6 months - 2 years) / A lot (> 2 years).
// Optional: left on New when the user is not sure. Under 18 shows the youth note (AAP 2020 / NSCA 2009).
export function LevelPick({ value, onChange, age, head }) {
  const { t } = useApp();
  return (
    <div className="lvl-pick">
      {head ? <h3>{t('levelQ')}</h3> : <label className="lbl">{t('levelQ')}</label>}
      <Seg options={LEVELS.map((l) => [l, t('lvl_' + l)])} value={value} onChange={onChange} />
      <p className="tiny muted" style={{ marginTop: 8 }}>{t('lvlSub_' + value)}</p>
      {value === 'beg' && <p className="tiny muted">{t('lvlSkip')}</p>}
      {Number(age) < 18 && <p className="tiny warn-text">{t('youthNote')}</p>}
    </div>
  );
}
// Valid to save: custom needs 2-6 days
// Full body (2-3 days) needs a rest day between sessions (ACSM 2009: about 48 h), so no two days next to each other.
export const daysOk = (v) => v && (v.mode !== 'custom' || ((v.customDays || []).length >= 2 && v.customDays.length <= 6 && !(v.customDays.length <= 3 && hasAdjacent(v.customDays))));

export function Onboarding({ edit = false, onDone }) {
  const { t, user, profile, saveProfile, setPrefs, prefs, lang } = useApp();
  const p0 = profile || {};
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: p0.name || user?.name || '', sex: p0.sex || 'male', age: Math.max(18, p0.age || 25), height_cm: Number(p0.height_cm) || 168, weight_kg: Number(p0.weight_kg) || 65, goal: p0.goal || 'fit', rest_sec: p0.rest_sec || 90, days_per_week: p0.days_per_week || null });
  const [busy, setBusy] = useState(false); const [lvl, setLvl] = useState(prefs.level || 'beg');
  const [dv, setDv] = useState({ mode: prefs.dayMode || (!p0.days_per_week || p0.days_per_week === 3 ? 'rec' : 'n'), days: p0.days_per_week || 3, customDays: prefs.customDays });
  const bmi = useMemo(() => bmiOf(f.height_cm, f.weight_kg), [f]);
  // Health questions (PAR-Q+ / ACSM 2015): asked in setup; already answered = skipped when editing the profile
  const askHealth = !edit || healthState(prefs) === 'ask';
  const [hv, setHv] = useState({});
  const hu = prefs.heightUnit || 'cm';
  const save = async () => {
    setBusy(true);
    try {
      const restart = !p0.days_per_week || p0.days_per_week !== dv.days || (prefs.dayMode || 'n') !== dv.mode;
      await setPrefs({ dayMode: dv.mode, customDays: dv.customDays, level: lvl, setupSkipped: false, ...(askHealth ? { health: hqSave(hv) } : {}) });
      await saveProfile({ ...f, days_per_week: dv.days, ...(restart ? { plan_start: mondayOf(new Date()) } : {}) }); onDone && onDone();
    } catch { alert(t('error')); }
    setBusy(false);
  };
  // Skip: start with the recommended plan (3 days, full body) and default body values; the profile can be filled later
  const skip = async () => {
    setBusy(true);
    try {
      await setPrefs({ dayMode: 'rec', setupSkipped: true });
      await saveProfile({ ...f, name: f.name.trim() || user?.name || '', days_per_week: 3, plan_start: mondayOf(new Date()) });
    } catch { alert(t('error')); }
    setBusy(false);
  };
  const steps = [
    <div key="0" className="ob-step">
      <label className="lbl">{t('yourName')}</label>
      <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <label className="lbl">{t('sex')}</label>
      <Seg options={[['male', t('male')], ['female', t('female')]]} value={f.sex} onChange={(v) => setF({ ...f, sex: v })} />
      <label className="lbl">{t('age')}</label>
      <Stepper value={f.age} onChange={(v) => setF({ ...f, age: v })} min={18} max={90} unit={t('years')} big />
      <p className="tiny muted" style={{ marginTop: 8 }}>{t('age18')}</p>
    </div>,
    <div key="1" className="ob-step">
      <div className="lbl-row"><label className="lbl">{t('height')}</label>
        <Seg options={[['cm', t('cmU')], ['ft', t('feet')]]} value={hu} onChange={(v) => setPrefs({ heightUnit: v })} /></div>
      {hu === 'cm' ? <Stepper value={f.height_cm} onChange={(v) => setF({ ...f, height_cm: v })} min={120} max={220} unit={t('cmU')} big />
        : <div className="inputs">
            <Stepper value={ftIn(f.height_cm)[0]} onChange={(v) => setF({ ...f, height_cm: toCm(v, ftIn(f.height_cm)[1]) })} min={4} max={7} unit={t('ft')} big />
            <Stepper value={ftIn(f.height_cm)[1]} onChange={(v) => setF({ ...f, height_cm: toCm(ftIn(f.height_cm)[0], v) })} min={0} max={11} unit={t('inch')} big />
          </div>}
      <p className="tiny muted" style={{ marginTop: 8 }}>{hu === 'cm' ? `= ${num(ftIn(f.height_cm)[0], lang)} ${t('ft')} ${num(ftIn(f.height_cm)[1], lang)} ${t('inch')}` : `= ${num(f.height_cm, lang)} ${t('cmU')}`}</p>
      <label className="lbl">{t('weight')}</label>
      <Stepper value={f.weight_kg} onChange={(v) => setF({ ...f, weight_kg: v })} step={0.5} min={30} max={200} unit={t('kg')} big />
      <BmiGauge bmi={bmi} h={f.height_cm} w={f.weight_kg} />
    </div>,
    ...(askHealth ? [<div key="h" className="ob-step">
      <label className="lbl">{t('hqTitle')}</label>
      <HealthQuestions value={hv} onChange={setHv} sex={f.sex} />
      {hv.joint && <div style={{ marginTop: 8 }}><LimitsPick value={prefs.limits} onChange={(l) => setPrefs({ limits: l })} /></div>}
      {hqDone(hv, f.sex) && <div style={{ marginTop: 12 }}><HealthResult state={healthState({ health: hqSave(hv) })} /></div>}
    </div>] : []),
    <div key="2" className="ob-step">
      <LevelPick value={lvl} onChange={setLvl} age={f.age} />
      <label className="lbl">{t('goal')}</label>
      <div className="goal-grid">
        {[['fat', 'flame', 'g_fat'], ['muscle', 'dumbbell', 'g_muscle'], ['fit', 'bolt', 'g_fit']].map(([g, ic, l]) => (
          <button key={g} className={'goal' + (f.goal === g ? ' on' : '')} onClick={() => setF({ ...f, goal: g })}><Icon n={ic} s={26} /><span>{t(l)}</span></button>
        ))}
      </div>
      <label className="lbl">{t('daysQ')}</label>
      <DaysPicker value={dv} onChange={(x) => { setDv(x); setF({ ...f, days_per_week: x.days }); }} level={lvl} youth={f.age < 18} />
      <label className="lbl">{t('restPick')}</label>
      <Seg options={[['auto', t('recommended')], ['mine', t('custom')]]} value={prefs.restMode} onChange={(v) => setPrefs({ restMode: v })} />
      {prefs.restMode === 'mine' && <div style={{ marginTop: 12 }}><Stepper value={Math.max(60, f.rest_sec)} onChange={(v) => setF({ ...f, rest_sec: v })} step={15} min={60} max={300} unit={t('sec')} big /></div>}
      <p className="tiny muted" style={{ marginTop: 16 }}>{t('disclaimer')}</p>
    </div>,
  ];
  return (
    <div className="ob">
      <div className="ob-top">
        {edit ? <button className="iconbtn" onClick={onDone} aria-label={t('back')}><Icon n="back" /></button> : <div className="brand"><Logo s={28} /><span>NeeAtGym</span></div>}
        <div className="dots">{steps.map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>
      <h1>{t('obTitle')}</h1>
      <p className="muted">{t('obSub')}</p>
      {steps[step]}
      <div className="ob-actions">
        {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>{t('back')}</button>}
        {step < steps.length - 1 ? <button className="btn btn-primary" onClick={() => setStep(step + 1)} disabled={(step === 0 && !f.name.trim()) || (steps[step].key === 'h' && !hqDone(hv, f.sex))}>{t('next')}</button>
          : <button className="btn btn-primary" onClick={save} disabled={busy || !daysOk(dv)}>{edit ? t('save') : t('finishSetup')}</button>}
      </div>
      {!edit && <button className="ob-skip" onClick={skip} disabled={busy}>{t('skipSetup')}<Icon n="skip" s={14} /></button>}
      <span hidden>{num(1, lang)}</span>
    </div>
  );
}

// Shown once to people who signed up before the days-per-week question existed
export function DaysPrompt() {
  const { t, saveProfile, setPrefs } = useApp(); const [d, setD] = useState({ mode: 'rec', days: 3 }); const [busy, setBusy] = useState(false);
  return (
    <div className="ob">
      <div className="ob-top"><div className="brand"><Logo s={28} /><span>NeeAtGym</span></div></div>
      <h1>{t('daysQ')}</h1>
      <DaysPicker value={d} onChange={setD} />
      <div className="ob-actions"><button className="btn btn-primary" disabled={!daysOk(d) || busy} onClick={async () => { setBusy(true); try { await setPrefs({ dayMode: d.mode, customDays: d.customDays }); await saveProfile({ days_per_week: d.days, plan_start: mondayOf(new Date()) }); } catch { alert(t('error')); } setBusy(false); }}>{t('finishSetup')}</button></div>
    </div>
  );
}
