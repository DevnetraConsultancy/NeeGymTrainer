import React, { useMemo, useState } from 'react';
import { useApp, isCustom } from '../store.jsx';
import { Icon, Thumb, Stepper, Seg } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS } from '../catalog.js';
import { ymd } from '../schedule.js';
import { insertStd } from '../order.js';
import { planTitle } from './Plan.jsx';

// Plan calendar > a past day > "Add what I did" (#/logday/<YYYY-MM-DD>).
// Step 1: tick the exercises done that day in the Library list (or take a whole plan at once).
// Step 2: sets, weight and reps for each. Save stores them with that day's date, so the 48 h rest,
// Today's plan, next weights and cardio minutes count the workout (store logPast).
const BACK_DAYS = 30;
const kindOf = (e) => (e.type === 'cardio' ? 'min' : e.type === 'time' ? 'sec' : e.body ? 'reps' : 'kg');

export default function LogDay({ date }) {
  const { t, lang, cat, exById, logs, logPast, go } = useApp();
  const today = ymd(new Date());
  const minDay = ymd(new Date(Date.now() - BACK_DAYS * 86400000));
  const [day, setDay] = useState(date && date >= minDay && date <= today ? date : today);
  const [step, setStep] = useState('pick');
  const [mode, setMode] = useState('ex');
  const [pid, setPid] = useState('LOG');
  const [ids, setIds] = useState([]);
  const [grp, setGrp] = useState('all');
  const [q, setQ] = useState('');
  const [sets, setSets] = useState({});
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(false);

  const groups = ['all', ...Object.keys(GROUPS).filter((g) => g !== 'cooldown' && g !== 'warmup')];
  const pool = cat.exercises.filter((e) => !e.retired && e.group !== 'cooldown' && (grp === 'all' || e.group === grp)
    && (!q || pick(e.name, lang).toLowerCase().includes(q.toLowerCase())));
  const plans = cat.plans.filter((p) => p.items?.length);
  const lastOf = useMemo(() => {
    const m = {}; logs.forEach((l) => { if (l.set_no < 100 && !m[l.exercise_id]) m[l.exercise_id] = l; }); return m;
  }, [logs]);

  const toggle = (id) => { setPid('LOG'); setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : insertStd(x, id, exById))); };
  const takePlan = (p) => { setPid(p.id); setIds(p.items.filter((id) => exById[id] && !['warmup', 'cooldown'].includes(exById[id].group))); setMode('ex'); };
  const firstSets = (e) => {
    const k = kindOf(e); const last = lastOf[e.id]; const n = e.type === 'cardio' ? 1 : e.rx.sets;
    const one = k === 'min' ? { reps: Math.round((Number(last?.sec) || 0) / 60) || e.rx.reps[1] } : k === 'sec' ? { reps: Number(last?.reps) || e.rx.reps[0] }
      : { weight_kg: Number(last?.weight_kg) || 0, reps: Number(last?.reps) || e.rx.reps[1] };
    return Array.from({ length: n }, () => ({ ...one }));
  };
  const toEnter = () => { setSets((s) => Object.fromEntries(ids.map((id) => [id, s[id] || firstSets(exById[id])]))); setStep('enter'); window.scrollTo(0, 0); };
  const edit = (id, i, patch) => setSets((s) => ({ ...s, [id]: s[id].map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const addSet = (id) => setSets((s) => ({ ...s, [id]: [...s[id], { ...s[id][s[id].length - 1] }] }));
  const dropSet = (id, i) => setSets((s) => ({ ...s, [id]: s[id].filter((_, j) => j !== i) }));
  const dropEx = (id) => { setIds((x) => x.filter((y) => y !== id)); setPid('LOG'); };

  const noW = ids.filter((id) => exById[id]?.type === 'weight' && kindOf(exById[id]) === 'kg' && (sets[id] || []).some((x) => !x.weight_kg));
  const [tried, setTried] = useState(false);
  const save = async () => {
    if (noW.length) { setTried(true); return; }
    setBusy(true); setErr(false);
    try {
      const entries = ids.map((id) => {
        const e = exById[id]; const k = kindOf(e);
        return { id, sets: (sets[id] || []).map((x) => (k === 'min' ? { reps: x.reps, sec: x.reps * 60 } : k === 'sec' ? { reps: x.reps, sec: x.reps } : { weight_kg: k === 'reps' ? 0 : x.weight_kg, reps: x.reps })) };
      }).filter((en) => en.sets.length);
      await logPast(day, pid, entries);
      go('plan/' + day);
    } catch { setErr(true); }
    setBusy(false);
  };

  const loc = lang === 'bn' ? 'bn-IN' : 'en-IN';
  const [y, m, d] = day.split('-').map(Number);
  const dayTxt = new Date(y, m - 1, d).toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long' });

  if (step === 'enter') return (
    <div className="page logday">
      <header className="top"><div><h1>{t('ldTitle')}</h1><p className="muted small">{dayTxt}</p></div></header>
      {ids.map((id) => {
        const e = exById[id]; const k = kindOf(e); const rows = sets[id] || [];
        return (
          <section key={id} className={'card ld-ex' + (tried && noW.includes(id) ? ' need' : '')}>
            <div className="ld-head"><Thumb ex={e} size={40} /><b>{pick(e.name, lang)}</b>
              <button className="iconbtn sm" onClick={() => dropEx(id)} aria-label={t('remove')}><Icon n="close" s={16} /></button></div>
            {rows.map((x, i) => (
              <div key={i} className="ld-set">
                <span className="ld-no">{num(i + 1, lang)}</span>
                {k === 'kg' && <Stepper value={x.weight_kg} step={e.rx.inc || 2.5} min={0} max={400} unit={t('kg')} onChange={(v) => edit(id, i, { weight_kg: v })} />}
                <Stepper value={x.reps} step={k === 'sec' ? 5 : 1} min={1} max={k === 'sec' ? 600 : k === 'min' ? 180 : 100} unit={k === 'min' ? t('min') : k === 'sec' ? t('sec') : t('reps')} onChange={(v) => edit(id, i, { reps: v })} />
                {rows.length > 1 && <button className="iconbtn sm" onClick={() => dropSet(id, i)} aria-label={t('remove')}><Icon n="trash" s={15} /></button>}
              </div>
            ))}
            {e.type !== 'cardio' && <button className="add-ex sm" onClick={() => addSet(id)}><Icon n="plus" s={16} />{t('ldAddSet')}</button>}
          </section>
        );
      })}
      {tried && noW.length > 0 && <div className="banner bad"><Icon n="info" s={18} /><div>{t('ldNeedW')}</div></div>}
      {err && <div className="banner bad"><Icon n="info" s={18} /><div>{t('error')}</div></div>}
      <div className="sticky-actions ld-actions">
        <button className="btn btn-ghost" onClick={() => setStep('pick')}>{t('ldBack')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !ids.length} onClick={save}><Icon n="check" s={18} />{t('save')}</button>
      </div>
    </div>
  );

  return (
    <div className="page logday">
      <header className="top"><div><h1>{t('ldTitle')}</h1><p className="muted small">{t('ldSub')}</p></div></header>
      <label className="ld-date"><span>{t('ldDay')}</span>
        <input type="date" value={day} min={minDay} max={today} onChange={(e) => e.target.value && e.target.value >= minDay && e.target.value <= today && setDay(e.target.value)} />
      </label>
      <Seg options={[['ex', t('ldPickEx')], ['plan', t('ldWhole')]]} value={mode} onChange={setMode} />
      {mode === 'plan' ? (
        <div className="list ld-plans">
          {plans.map((p) => (
            <button key={p.id} className={'li' + (pid === p.id ? ' on' : '')} onClick={() => takePlan(p)}>
              <div className="li-main"><b>{planTitle(p, t, lang)}{p.kind === 'full' ? ` ${p.id}` : ''}</b><span className="muted tiny">{isCustom(p.id) ? t('hk_own') : ''} {num(p.items.length, lang)} {t('exShort')}</span></div>
              <Icon n="plus" s={18} />
            </button>
          ))}
        </div>
      ) : (
        <>
          <input className="ld-search" type="search" placeholder={t('ldSearch')} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips scroll">{groups.map((g) => <button key={g} className={'chip sm' + (grp === g ? ' on' : '')} onClick={() => setGrp(g)}>{g === 'all' ? t('all') : pick(GROUPS[g], lang)}</button>)}</div>
          <div className="list add-list ld-list">
            {pool.map((e) => {
              const on = ids.includes(e.id);
              return (
                <button key={e.id} className={'li' + (on ? ' on' : '')} onClick={() => toggle(e.id)} aria-pressed={on}>
                  <Thumb ex={e} size={40} /><div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div>
                  <span className={'ld-tick' + (on ? ' on' : '')}>{on && <Icon n="check" s={16} />}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <div className="sticky-actions">
        <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={!ids.length} onClick={toEnter}>
          {t('ldNext')}{ids.length ? ` · ${num(ids.length, lang)} ${t('exShort')}` : ''}</button>
      </div>
    </div>
  );
}
