import React, { useMemo, useState } from 'react';
import { db } from '../neon.js';
import { useApp } from '../store.jsx';
import { Logo, Viewer3D, Seg, Stepper, Icon } from '../ui.jsx';
import { bmiOf, bmiCat } from '../progress.js';
import { num } from '../i18n.js';

const GoogleG = () => (
  <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
);

export function Login() {
  const { t, lang, setPrefs, setUser } = useApp();
  const [mode, setMode] = useState(null); // null | 'in' | 'up'
  const [f, setF] = useState({ email: '', password: '', name: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const google = async () => { setBusy(true); setErr(''); try { await db.auth.signIn.social({ provider: 'google', callbackURL: location.origin + '/' }); } catch (e) { setErr(e?.message || t('error')); setBusy(false); } };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (mode === 'up') await db.auth.signUp.email({ email: f.email, password: f.password, name: f.name || f.email.split('@')[0] });
      else await db.auth.signIn.email({ email: f.email, password: f.password });
      const { data } = await db.auth.getSession(); setUser(data?.user || null);
    } catch (e2) { setErr(e2?.message || t('error')); }
    setBusy(false);
  };
  return (
    <div className="login">
      <div className="login-top">
        <div className="brand"><Logo /><span>NeeGym</span></div>
        <button className="chip" onClick={() => setPrefs({ lang: lang === 'bn' ? 'en' : 'bn' })}><Icon n="globe" s={16} />{lang === 'bn' ? 'English' : 'বাংলা'}</button>
      </div>
      <div className="login-hero"><Viewer3D anim="goblet_squat" height={330} interactive={false} /></div>
      <div className="login-body">
        <h1>{t('loginTitle')}</h1>
        <p className="muted">{t('loginSub')}</p>
        {!mode && <>
          <button className="btn btn-google" onClick={google} disabled={busy}><GoogleG />{t('google')}</button>
          <button className="btn btn-ghost" onClick={() => setMode('in')}>{t('useEmail')}</button>
        </>}
        {mode && <form onSubmit={submit} className="form">
          {mode === 'up' && <input className="input" placeholder={t('yourName')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
          <input className="input" type="email" required placeholder={t('email')} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
          <input className="input" type="password" required minLength={8} placeholder={t('password')} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} />
          <button className="btn btn-primary" disabled={busy}>{mode === 'up' ? t('signUp') : t('signIn')}</button>
          <button type="button" className="link" onClick={() => setMode(mode === 'up' ? 'in' : 'up')}>{mode === 'up' ? t('haveAcc') : t('noAcc')}</button>
        </form>}
        {err && <div className="err">{err}</div>}
      </div>
    </div>
  );
}

export function BmiGauge({ bmi }) {
  const { t, lang } = useApp(); if (!bmi) return null;
  const pos = Math.min(100, Math.max(0, ((bmi - 15) / (35 - 15)) * 100)); const cat = bmiCat(bmi);
  return (
    <div className="bmi">
      <div className="bmi-head"><div><span className="muted">{t('bmi')}</span><b>{num(bmi, lang)}</b></div><span className={'pill ' + cat}>{t(cat)}</span></div>
      <div className="bmi-bar"><i style={{ flex: 3.5 }} /><i style={{ flex: 6.5 }} /><i style={{ flex: 5 }} /><i style={{ flex: 5 }} /><b style={{ left: pos + '%' }} /></div>
      <div className="bmi-scale"><span>{num(15, lang)}</span><span>{num(18.5, lang)}</span><span>{num(25, lang)}</span><span>{num(30, lang)}</span><span>{num(35, lang)}</span></div>
      <p className="tiny muted">{t('bmiAsia')}</p>
    </div>
  );
}

export function Onboarding({ edit = false, onDone }) {
  const { t, user, profile, saveProfile, setPrefs, prefs, lang } = useApp();
  const p0 = profile || {};
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: p0.name || user?.name || '', sex: p0.sex || 'male', age: p0.age || 25, height_cm: Number(p0.height_cm) || 168, weight_kg: Number(p0.weight_kg) || 65, goal: p0.goal || 'fit', rest_sec: p0.rest_sec || 90 });
  const [busy, setBusy] = useState(false);
  const bmi = useMemo(() => bmiOf(f.height_cm, f.weight_kg), [f]);
  const save = async () => { setBusy(true); try { await saveProfile(f); onDone && onDone(); } catch { alert(t('error')); } setBusy(false); };
  const steps = [
    <div key="0" className="ob-step">
      <label className="lbl">{t('yourName')}</label>
      <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <label className="lbl">{t('sex')}</label>
      <Seg options={[['male', t('male')], ['female', t('female')]]} value={f.sex} onChange={(v) => setF({ ...f, sex: v })} />
      <label className="lbl">{t('age')}</label>
      <Stepper value={f.age} onChange={(v) => setF({ ...f, age: v })} min={14} max={90} unit={t('years')} big />
    </div>,
    <div key="1" className="ob-step">
      <label className="lbl">{t('height')}</label>
      <Stepper value={f.height_cm} onChange={(v) => setF({ ...f, height_cm: v })} min={120} max={220} unit="cm" big />
      <label className="lbl">{t('weight')}</label>
      <Stepper value={f.weight_kg} onChange={(v) => setF({ ...f, weight_kg: v })} step={0.5} min={30} max={200} unit={t('kg')} big />
      <BmiGauge bmi={bmi} />
    </div>,
    <div key="2" className="ob-step">
      <label className="lbl">{t('goal')}</label>
      <div className="goal-grid">
        {[['fat', 'flame', 'g_fat'], ['muscle', 'dumbbell', 'g_muscle'], ['fit', 'bolt', 'g_fit']].map(([g, ic, l]) => (
          <button key={g} className={'goal' + (f.goal === g ? ' on' : '')} onClick={() => setF({ ...f, goal: g })}><Icon n={ic} s={26} /><span>{t(l)}</span></button>
        ))}
      </div>
      <label className="lbl">{t('restPick')}</label>
      <Seg options={[['auto', t('recommended')], ['mine', t('custom')]]} value={prefs.restMode} onChange={(v) => setPrefs({ restMode: v })} />
      {prefs.restMode === 'mine' && <div style={{ marginTop: 12 }}><Stepper value={f.rest_sec} onChange={(v) => setF({ ...f, rest_sec: v })} step={15} min={30} max={300} unit={t('sec')} big /></div>}
      <p className="tiny muted" style={{ marginTop: 16 }}>{t('disclaimer')}</p>
    </div>,
  ];
  return (
    <div className="ob">
      <div className="ob-top">
        {edit ? <button className="iconbtn" onClick={onDone}><Icon n="back" /></button> : <div className="brand"><Logo s={28} /><span>NeeGym</span></div>}
        <div className="dots">{[0, 1, 2].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>
      <h1>{t('obTitle')}</h1>
      <p className="muted">{t('obSub')}</p>
      {steps[step]}
      <div className="ob-actions">
        {step > 0 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>{t('back')}</button>}
        {step < 2 ? <button className="btn btn-primary" onClick={() => setStep(step + 1)} disabled={step === 0 && !f.name.trim()}>{t('next')}</button>
          : <button className="btn btn-primary" onClick={save} disabled={busy}>{edit ? t('save') : t('finishSetup')}</button>}
      </div>
      <span hidden>{num(1, lang)}</span>
    </div>
  );
}
