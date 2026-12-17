// Cards added in audit stage 5: weekly weigh-in (M7), food guide (M6), restart as beginner (L10),
// calendar reminders (L6). Plain helpers so Home, Profile, Logs and Settings stay short.
import React, { useEffect, useState } from 'react';
import { useApp } from './store.jsx';
import { Icon, Stepper } from './ui.jsx';
import { num } from './i18n.js';
import { ymd, WEEKDAYS } from './schedule.js';

const DAY = 86400000;
const daysSince = (d) => (d ? Math.floor((Date.now() - new Date(d + 'T12:00:00').getTime()) / DAY) : Infinity);

// prefs.weights = [{ d: 'YYYY-MM-DD', kg }] (last 104 kept). One entry per day; the latest also goes to profiles.weight_kg.
export const weightsOf = (prefs) => (Array.isArray(prefs.weights) ? prefs.weights : []);
export function useLogWeight() {
  const { prefs, setPrefs, saveProfile } = useApp();
  return async (kg) => {
    const d = ymd(new Date());
    const list = [...weightsOf(prefs).filter((w) => w.d !== d), { d, kg }].sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-104);
    await setPrefs({ weights: list, weighSkip: null });
    try { await saveProfile({ weight_kg: kg }); } catch { /* prefs copy is kept; profile weight updates next time */ }
  };
}

// Home: once a week, same day each week is enough (weekly weighing helps keep track, Zheng 2015 review)
export function WeighCard() {
  const { t, prefs, setPrefs, profile } = useApp();
  const log = useLogWeight();
  const list = weightsOf(prefs);
  const last = list.at(-1)?.d || prefs.weighStart;
  const [kg, setKg] = useState(() => Number(list.at(-1)?.kg || profile?.weight_kg) || 60);
  const [busy, setBusy] = useState(false);
  // first week: the setup weight is fresh, so the first ask comes 7 days after this card is first seen
  useEffect(() => { if (profile && !last) setPrefs({ weighStart: ymd(new Date()) }); }, [profile, last]);
  if (!profile || prefs.setupSkipped || !last) return null;
  if (daysSince(last) < 7 || daysSince(prefs.weighSkip) < 3) return null;
  return (
    <section className="card weigh-card">
      <h3>{t('weighT')}</h3>
      <p className="tiny muted">{t('weighSub')}</p>
      <div style={{ marginTop: 10 }}><Stepper value={kg} onChange={setKg} step={0.5} min={30} max={250} unit={t('kg')} big /></div>
      <div className="row-gap" style={{ marginTop: 10 }}>
        <button className="btn btn-ghost" onClick={() => setPrefs({ weighSkip: ymd(new Date()) })}>{t('notNow')}</button>
        <button className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); await log(kg); setBusy(false); }}>{t('save')}</button>
      </div>
    </section>
  );
}

// Profile: daily protein and an energy hint for the goal. General guidance for healthy adults, not a diet plan.
//  Protein 1.6 g/kg/day for muscle gain (Morton 2018 meta-analysis, BJSM) and while losing fat (keeps muscle, ISSN 2017);
//  1.2 g/kg for general fitness (ACSM/AND/DC 2016: 1.2-2.0). With BMI 30+ use the weight at BMI 25 (ISSN 2017 note).
//  Spread over 3-4 meals, ~0.4 g/kg each (Schoenfeld & Aragon 2018).
//  Fat loss: about 500 kcal a day under what you burn, ~0.5-1 kg a week (ACSM 2009 weight-loss position stand).
//  Muscle: a small surplus, about 250-500 kcal a day (Iraki 2019).
export function FoodCard() {
  const { t, lang, profile, bmi } = useApp();
  const w = Number(profile?.weight_kg); const h = Number(profile?.height_cm) / 100;
  if (!w || !h) return null;
  const goal = profile.goal || 'fit';
  const base = bmi >= 30 ? 25 * h * h : w;
  const g = Math.round(base * (goal === 'fit' ? 1.2 : 1.6) / 5) * 5;
  const meal = Math.round(base * 0.4 / 5) * 5;
  return (
    <section className="card">
      <h3>{t('foodT')}</h3>
      <div className="pstats"><div><b>{num(g, lang)}</b><span>{t('foodProtein')}</span></div><div><b>{num(meal, lang)}</b><span>{t('foodMeal')}</span></div></div>
      <p className="small" style={{ marginTop: 10 }}>{t('food_' + goal)}</p>
      <p className="tiny muted" style={{ marginTop: 6 }}>{t('foodEg')}</p>
      <p className="tiny muted" style={{ marginTop: 6 }}>{t('foodNote')}</p>
    </section>
  );
}

// Home: after 12+ weeks off, offer to restart as a beginner (most strength and muscle gains fade after
// ~3 months without training; Bosquet 2013, Mujika & Padilla 2000)
export function RestartCard() {
  const { t, lang, comeback, prefs, setPrefs } = useApp();
  if (!comeback || comeback.gap < 84 || (prefs.level || 'beg') === 'beg' || prefs.restartAsked === comeback.from) return null;
  return (
    <section className="card lvl-up">
      <h3>{t('restartT')}</h3>
      <p className="tiny muted">{t('restartSub').replace('{n}', num(Math.floor(comeback.gap / 7), lang))}</p>
      <div className="row-gap" style={{ marginTop: 10 }}>
        <button className="btn btn-ghost" onClick={() => setPrefs({ restartAsked: comeback.from })}>{t('notNow')}</button>
        <button className="btn btn-primary" onClick={() => setPrefs({ level: 'beg', restartAsked: comeback.from })}>{t('restartYes')}</button>
      </div>
    </section>
  );
}

// Settings: training days as a repeating calendar event with a 30-minute alarm (.ics works with Google,
// Apple and Samsung calendars). No server push needed.
const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
export function trainDays(prefs, profile) {
  if (prefs.dayMode === 'flex') return [];
  if (prefs.dayMode === 'custom' && Array.isArray(prefs.customDays) && prefs.customDays.length) return [...prefs.customDays].sort();
  return WEEKDAYS[profile?.days_per_week || 3] || WEEKDAYS[3];
}
export function icsText(days, time, title) {
  const [hh, mm] = time.split(':').map(Number);
  const start = new Date(); start.setHours(hh, mm, 0, 0);
  while (!days.includes((start.getDay() + 6) % 7)) start.setDate(start.getDate() + 1);
  const p = (n) => String(n).padStart(2, '0');
  const loc = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const end = new Date(start.getTime() + 60 * 60000);
  const now = new Date(); const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NeeAtGym//Reminders//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:neegym-${stamp}@neegym.vercel.app`, `DTSTAMP:${stamp}`, `DTSTART:${loc(start)}`, `DTEND:${loc(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`, `SUMMARY:${title}`, 'URL:https://neegym.vercel.app',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
export function CalendarCard() {
  const { t, prefs, setPrefs, profile } = useApp();
  const [time, setTime] = useState(prefs.remindAt || '18:00');
  const days = trainDays(prefs, profile);
  const save = () => {
    const blob = new Blob([icsText(days, time, t('calTitle'))], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'neeatgym-training.ics';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  return (
    <section className="card">
      <h3>{t('calT')}</h3>
      {days.length ? <>
        <p className="tiny muted">{t('calSub')}</p>
        <div className="srow"><label className="srow-l" htmlFor="remind-at">{t('calTime')}</label><input id="remind-at" className="input time-in" type="time" value={time} onChange={(e) => setTime(e.target.value || '18:00')} onBlur={() => setPrefs({ remindAt: time })} /></div>
        <button className="btn btn-ghost sm" style={{ marginTop: 10 }} onClick={save}><Icon n="clock" s={16} />{t('calBtn')}</button>
      </> : <p className="tiny muted">{t('calFlex')}</p>}
    </section>
  );
}
