import React, { useMemo, useState } from 'react';
import { useApp, canGoBack } from '../store.jsx';
import { Icon, Thumb, Viewer3D, BodyMap } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { recommend } from '../progress.js';
import { MachineArt, hasArt } from '../machines.jsx';

export function Library() {
  const { t, lang, cat, go } = useApp();
  const [q, setQ] = useState(''); const [g, setG] = useState('all');
  const list = useMemo(() => cat.exercises.filter((e) => (g === 'all' || e.group === g) && (!q || (e.name.en + ' ' + e.name.bn).toLowerCase().includes(q.toLowerCase()))), [cat, q, g]);
  return (
    <div className="page">
      <header className="top"><h1>{t('nav_ex')}</h1></header>
      <label className="search"><Icon n="search" s={18} /><input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="chips scroll">
        <button className={'chip' + (g === 'all' ? ' on' : '')} onClick={() => setG('all')}>{t('all')}</button>
        {Object.entries(GROUPS).map(([k, v]) => <button key={k} className={'chip' + (g === k ? ' on' : '')} onClick={() => setG(k)}>{pick(v, lang)}</button>)}
      </div>
      <div className="grid">
        {list.map((e) => (
          <button key={e.id} className="tile" onClick={() => go('ex/' + e.id)}>
            <Thumb ex={e} size="100%" />
            <div className="tile-body"><b>{pick(e.name, lang)}</b><span className="muted tiny">{e.primary.map((m) => pick(MUSCLES[m], lang)).join(', ')}</span></div>
            {e.level > 1 && <span className="tile-badge">{t('advanced')}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExerciseDetail({ id, onBack }) {
  const { t, lang, exById, machineById, go, logs, prefs, profile, setsOf } = useApp();
  const e = exById[id];
  // Back: close the overlay (in a workout), go back inside the app, or open the library (never leave the app)
  const back = () => (onBack ? onBack() : canGoBack() ? history.back() : go('library'));
  if (!e) return <div className="page"><button className="back" onClick={back}><Icon n="back" />{t('back')}</button></div>;
  const m = machineById[e.machine];
  const r = recommend(e, logs.filter((l) => l.exercise_id === id), setsOf(e));
  const rest = prefs.restMode === 'mine' ? profile?.rest_sec || 90 : e.rx.rest;
  const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps');
  const List = ({ items, ordered }) => ordered
    ? <ol className="steps">{items.map((s, i) => <li key={i}><span>{num(i + 1, lang)}</span><p>{s}</p></li>)}</ol>
    : <ul className="bul">{items.map((s, i) => <li key={i}>{s}</li>)}</ul>;
  return (
    <div className="page detail">
      <button className="back" onClick={back}><Icon n="back" />{pick(GROUPS[e.group], lang)}</button>
      <section className="card head-card">
        <span className="tag">{pick(GROUPS[e.group], lang)} · {e.compound ? t('compound') : t('isolation')}</span>
        <h1>{pick(e.name, lang)}</h1>
        <div className="rx">
          <div><b>{num(r.sets, lang)}</b><span>{t('sets')}</span></div>
          <div><b>{num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)}</b><span>{unit}</span></div>
          <div><b>{num(rest, lang)}</b><span>{t('rest')} ({t('sec')})</span></div>
        </div>
      </section>
      <div className="two">
        <section className="card mini"><h4>{t('equipment')}</h4>{hasArt(e.machine) ? <div className="eq-art"><MachineArt id={e.machine} size={124} /></div> : m?.photo ? <img className="eq-photo" src={m.photo} alt={pick(m.name, lang)} /> : <div className="eq-ph"><Icon n={e.group === 'cardio' ? 'flame' : 'dumbbell'} s={40} /></div>}<span className="muted tiny center">{pick(m?.name, lang)}</span></section>
        <section className="card mini"><h4>{t('muscles')}</h4><BodyMap primary={e.primary} secondary={e.secondary} h={128} />
          <div className="legend"><span><i className="lp" />{t('primary')}</span><span><i className="ls" />{t('secondary')}</span></div></section>
      </div>
      <section className="card flush"><Viewer3D anim={e.anim} group={e.group} height={340} /></section>
      <section className="card">
        <h3>{t('startWith')}</h3><p className="lead">{pick(e.rx.start, lang)}</p>
        {r.last && <p className="small muted">{t('last')}: {e.type === 'cardio' || e.type === 'time'
          ? `${r.last.reps.map((x) => num(x, lang)).join(' / ')} ${unit}`
          : `${num(r.last.weight, lang)} ${e.type === 'assist' ? t('helpKg') : t('kg')} · ${r.last.reps.map((x) => num(x, lang)).join(' / ')} ${t('reps')}`}</p>}
      </section>
      <section className="card"><h3>{t('setup')}</h3><List items={pick(e.setup, lang)} /></section>
      <section className="card"><h3>{t('movement')}</h3><List items={pick(e.steps, lang)} ordered /></section>
      <section className="card two-col">
        <div><h4><Icon n="bolt" s={16} />{t('feel')}</h4><p>{pick(e.feel, lang)}</p><div className="mchips">{e.primary.map((x) => <span key={x} className="chip sm on">{pick(MUSCLES[x], lang)}</span>)}{e.secondary.map((x) => <span key={x} className="chip sm">{pick(MUSCLES[x], lang)}</span>)}</div></div>
        <div><h4><Icon n="sound" s={16} />{t('breathe')}</h4><p>{pick(e.breathe, lang)}</p></div>
      </section>
      <section className="card warn"><h3>{t('mistakes')}</h3><List items={pick(e.mistakes, lang)} /><div className="safety"><Icon n="info" s={16} /><span><b>{t('safety')}:</b> {pick(e.safety, lang)}</span></div></section>
    </div>
  );
}
