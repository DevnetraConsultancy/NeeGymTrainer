import React, { useMemo } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Viewer3D, Thumb } from '../ui.jsx';
import { BmiGauge } from './Auth.jsx';
import { recommend } from '../progress.js';
import { num, pick } from '../i18n.js';
import { GROUPS } from '../catalog.js';

export function estMinutes(items, exById, prefs, profile) {
  let s = 0;
  items.forEach(({ id, finisher }) => {
    const e = exById[id]; if (!e) return;
    if (e.type === 'cardio') { s += (finisher ? 10 : e.rx.reps[0]) * 60; return; }
    const sets = Math.min(2, e.rx.sets); const rest = prefs.restMode === 'mine' ? profile?.rest_sec || 90 : e.rx.rest;
    s += sets * (45 + rest) + 60;
  });
  return Math.round(s / 60);
}

export default function Home() {
  const { t, lang, profile, cat, exById, workoutItems, logs, finished, go, bmi, prefs, needsFinisher, month, todayPlan, setsOf } = useApp();
  const pid = todayPlan;
  const plan = cat.plans.find((p) => p.id === pid) || cat.plans[0];
  const items = workoutItems(plan.id);
  const mins = estMinutes(items, exById, prefs, profile);
  const groups = [...new Set(items.map((i) => exById[i.id]?.group).filter((g) => g && g !== 'cardio'))];
  const restDay = !month.todaySlot?.train;
  const nextDate = month.next?.date?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

  const week = useMemo(() => { const w = month.week; return month.slots.filter((x) => x.week === w); }, [month]);

  const changes = useMemo(() => items.filter((i) => !i.finisher).map(({ id }) => {
    const e = exById[id]; if (!e) return null;
    const r = recommend(e, logs.filter((l) => l.exercise_id === id), setsOf(e));
    if (!r.last) return null;
    const d = (r.weight ?? 0) - (r.last.weight ?? 0);
    const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('kg');
    let txt;
    if (e.type === 'cardio' || e.type === 'time') txt = `${num(r.reps, lang)} ${unit}`;
    else if (d !== 0) txt = `${d > 0 ? '+' : '−'}${num(Math.abs(d), lang)} ${unit}`;
    else txt = `${num(r.weight, lang)} ${unit} × ${num(r.reps, lang)}`;
    return { e, txt, up: d > 0 || r.reason.endsWith('_up'), down: r.reason === 'r_down' };
  }).filter(Boolean), [items, logs, finished, exById, lang, t]);

  const first = items.find((i) => exById[i.id]?.group !== 'cardio') || items[0];
  return (
    <div className="page">
      <header className="top">
        <div><p className="muted">{t('hello')},</p><h1 className="h-name">{profile?.name?.split(' ')[0] || ''}</h1></div>
        <button className="avatar" onClick={() => go('settings')}><Icon n="user" /></button>
      </header>

      <section className="card hero-card">
        <div className="hero-3d"><Viewer3D anim={exById[first?.id]?.anim || 'leg_press'} group={exById[first?.id]?.group} height={220} interactive={false} /></div>
        <div className="hero-info">
          <span className="tag">{t('today')}</span>
          <h2>{pick(plan.name, lang)}</h2>
          <div className="meta"><span><Icon n="dumbbell" s={16} />{num(items.length, lang)}{lang === 'bn' ? '' : ' '}{t('exercises')}</span><span><Icon n="clock" s={16} />~{num(mins, lang)} {t('min')}</span></div>
          <div className="chips">{groups.map((g) => <span key={g} className="chip sm">{pick(GROUPS[g], lang)}</span>)}</div>
          {restDay && <div className="note"><Icon n="info" s={16} />{t('restToday')} {nextDate}</div>}
          <button className="btn btn-primary btn-lg" onClick={() => go('workout/' + plan.id)}><Icon n="play" s={18} />{restDay ? t('startAnyway') : t('start')}</button>
        </div>
      </section>

      <section className="card">
        <div className="row-between"><h3>{t('thisWeek')} · {t('week')} {num(month.week, lang)}/{num(4, lang)}</h3><span className="muted tiny">{num(week.filter((d) => d.done).length, lang)}/{num(month.days, lang)}</span></div>
        <div className="week">{week.map((d, i) => <button key={i} onClick={() => go('plan')} className={'wd' + (d.done ? ' done' : '') + (d.today ? ' today' : '') + (d.train ? ' train' : '')}><span>{t('days')[i]}</span><i>{d.done ? <Icon n="check" s={14} /> : (cat.plans.find((p) => p.id === d.plan)?.short || d.plan || '')}</i></button>)}</div>
      </section>

      <section className="card">
        <h3>{t('changes')}</h3>
        {!changes.length && <p className="muted small">{t('firstTime')}</p>}
        <div className="list">
          {changes.map(({ e, txt, up, down }) => (
            <button key={e.id} className="li" onClick={() => go('ex/' + e.id)}>
              <Thumb ex={e} size={44} /><div className="li-main"><b>{pick(e.name, lang)}</b></div>
              <span className={'delta' + (up ? ' up' : '') + (down ? ' down' : '')}>{txt}</span>
            </button>
          ))}
        </div>
        {needsFinisher && <p className="tiny muted" style={{ marginTop: 10 }}>{t('finisherWhy')}</p>}
      </section>

      {bmi && <section className="card"><BmiGauge bmi={bmi} /></section>}
    </div>
  );
}
