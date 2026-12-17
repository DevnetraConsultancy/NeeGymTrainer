import React, { useState } from 'react';
import { useApp } from './store.jsx';
import { Icon, Seg } from './ui.jsx';
import { pick } from './i18n.js';
import { ymd } from './schedule.js';
import { healthState, healthCaution, LIMITS } from './coach.js';

// Health check before training (pre-participation screening).
// ACSM 2015 (Riebe et al., MSSE 47:2473): screen by current activity, known heart / metabolic / kidney disease and
// signs or symptoms; anyone with symptoms needs a doctor's OK before exercise. The questions follow the 7 general
// questions of the PAR-Q+ (Warburton et al. 2011, Health Fit J Can; 2023 version), plus pregnancy (ACOG 2020:
// exercise is good in an uncomplicated pregnancy, but a doctor should OK it first). Answers are valid for 12 months.
// prefs.health = { at: 'YYYY-MM-DD', yes: [ids], cleared: 'YYYY-MM-DD' | null }
export const HQ = [
  ['heart', { en: 'A doctor has said you have a heart problem or high blood pressure', bn: 'ডাক্তার বলেছেন আপনার হার্টের সমস্যা বা উচ্চ রক্তচাপ আছে' }],
  ['chest', { en: 'You get chest pain at rest, in daily life or when you exercise', bn: 'বিশ্রামে, রোজকার কাজে বা ব্যায়ামের সময় বুকে ব্যথা হয়' }],
  ['dizzy', { en: 'In the last 12 months you lost your balance from dizziness, or fainted', bn: 'গত ১২ মাসে মাথা ঘুরে টাল সামলাতে পারেননি, বা অজ্ঞান হয়েছেন' }],
  ['illness', { en: 'You have another long-term illness (for example diabetes, kidney or lung disease)', bn: 'আর কোনো দীর্ঘদিনের রোগ আছে (যেমন ডায়াবেটিস, কিডনি বা ফুসফুসের রোগ)' }],
  ['meds', { en: 'You take medicine for a long-term illness', bn: 'দীর্ঘদিনের কোনো রোগের জন্য ওষুধ খান' }],
  ['joint', { en: 'A bone, joint or muscle problem (now or in the last 12 months) that more exercise could make worse', bn: 'হাড়, জোড়া বা পেশির সমস্যা আছে (এখন বা গত ১২ মাসে), যা ব্যায়ামে বাড়তে পারে' }],
  ['supervised', { en: 'A doctor has said you should exercise only with medical supervision', bn: 'ডাক্তার বলেছেন শুধু চিকিৎসকের তত্ত্বাবধানে ব্যায়াম করতে' }],
  ['pregnant', { en: 'You are pregnant, or had a baby in the last 6 months', bn: 'আপনি গর্ভবতী, বা গত ৬ মাসের মধ্যে সন্তান হয়েছে' }, 'female'],
];
export { healthState, healthCaution };

// The questions, yes / no each. value = { [id]: true | false }
export function HealthQuestions({ value, onChange, sex }) {
  const { t, lang } = useApp();
  const qs = HQ.filter(([, , only]) => !only || only === sex);
  return (
    <div className="hq">
      <p className="tiny muted">{t('hqSub')}</p>
      {qs.map(([id, q]) => (
        <div key={id} className="hq-row">
          <span className="hq-q">{pick(q, lang)}</span>
          <Seg options={[['no', t('no')], ['yes', t('yes')]]} value={value[id] === true ? 'yes' : value[id] === false ? 'no' : null} onChange={(v) => onChange({ ...value, [id]: v === 'yes' })} />
        </div>
      ))}
    </div>
  );
}
export const hqDone = (value, sex) => HQ.filter(([, , only]) => !only || only === sex).every(([id]) => typeof value[id] === 'boolean');
export const hqSave = (value) => ({ at: ymd(new Date()), yes: Object.keys(value).filter((k) => value[k]), cleared: null });

// Problem areas (audit H7): tap to mark; the plans then swap the moves that load that joint the most (coach.js)
export function LimitsPick({ value, onChange }) {
  const { t } = useApp();
  const on = new Set(value || []);
  return (
    <div className="lim">
      <span className="hq-q">{t('limQ')}</span>
      <div className="chips lim-chips">{LIMITS.map((a) => (
        <button key={a} className={on.has(a) ? 'on' : ''} aria-pressed={on.has(a)} onClick={() => { const n = new Set(on); n.has(a) ? n.delete(a) : n.add(a); onChange(LIMITS.filter((x) => n.has(x))); }}>{t('lim_' + a)}</button>
      ))}</div>
      <p className="tiny muted">{t('limSub')}</p>
    </div>
  );
}

// What the answers mean, under the questions and on Home
export function HealthResult({ state, onCleared }) {
  const { t } = useApp();
  if (state === 'ok') return <div className="banner ok"><Icon n="check" s={18} /><div><b>{t('hqOkT')}</b>{t('hqOkSub')}</div></div>;
  if (state !== 'stop' && state !== 'doctor') return null;
  return (
    <div className={'banner ' + (state === 'stop' ? 'bad' : 'warn')} role="alert">
      <Icon n="heart" s={18} />
      <div><b>{t(state === 'stop' ? 'hqStopT' : 'hqDocT')}</b>{t(state === 'stop' ? 'hqStopSub' : 'hqDocSub')}
        {onCleared && <button className="btn btn-ghost sm hq-ok" onClick={onCleared}>{t('hqCleared')}</button>}</div>
    </div>
  );
}

// Page #/health (from Home and Settings): answer again, or say a doctor has given the OK
export function HealthPage() {
  const { t, prefs, setPrefs, profile, go } = useApp();
  const [v, setV] = useState(() => Object.fromEntries((prefs.health?.yes || []).map((k) => [k, true]).concat(prefs.health?.at ? HQ.filter(([k]) => !(prefs.health.yes || []).includes(k)).map(([k]) => [k, false]) : [])));
  const [busy, setBusy] = useState(false);
  const state = healthState(prefs);
  const save = async () => { setBusy(true); await setPrefs({ health: hqSave(v) }); setBusy(false); };
  return (
    <div className="page">
      {state !== 'ask' && <HealthResult state={state} onCleared={state !== 'ok' ? () => setPrefs({ health: { ...prefs.health, cleared: ymd(new Date()) } }) : null} />}
      <section className="card" style={{ marginTop: state !== 'ask' ? 'var(--gap-sec)' : 0 }}>
        <HealthQuestions value={v} onChange={setV} sex={profile?.sex} />
        <button className="btn btn-primary" style={{ marginTop: 14, width: '100%' }} disabled={busy || !hqDone(v, profile?.sex)} onClick={save}>{t('save')}</button>
      </section>
      <section className="card" style={{ marginTop: 'var(--gap-sec)' }}>
        <LimitsPick value={prefs.limits} onChange={(l) => setPrefs({ limits: l })} />
      </section>
      <button className="btn btn-ghost" style={{ marginTop: 12, width: '100%' }} onClick={() => go('home')}>{t('toHome')}</button>
      <p className="tiny muted" style={{ marginTop: 12 }}>{t('hqSrc')}</p>
    </div>
  );
}
