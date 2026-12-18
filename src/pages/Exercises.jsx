import React, { useMemo, useState } from 'react';
import { useApp, canGoBack } from '../store.jsx';
import { Icon, Thumb, Viewer3D, BodyMap, Seg } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES, fwSteps } from '../catalog.js';
import { recommend, restOf, setSecOf } from '../progress.js';
import { MachineArt, hasArt } from '../machines.jsx';

export function Library() {
  const { t, lang, cat, go, exById } = useApp();
  const [q, setQ] = useState(''); const [g, setG] = useState('all');
  const list = useMemo(() => cat.exercises.filter((e) => !e.retired && (g === 'all' || e.group === g) && (!q || (e.name.en + ' ' + e.name.bn).toLowerCase().includes(q.toLowerCase()))), [cat, q, g]);
  return (
    <div className="page">
      <button className="lib-anat" onClick={() => go('anatomy')}><span className="pg-ic"><Icon n="body" s={20} /></span><span><b>{t('nav_anatomy')}</b><small className="muted">{t('anatSub')}</small></span><Icon n="next" s={18} /></button>
      <label className="search"><Icon n="search" s={18} /><input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="chips scroll">
        <button className={'chip' + (g === 'all' ? ' on' : '')} onClick={() => setG('all')}>{t('all')}</button>
        {Object.entries(GROUPS).map(([k, v]) => <button key={k} className={'chip' + (g === k ? ' on' : '')} onClick={() => setG(k)}>{pick(v, lang)}</button>)}
      </div>
      <div className="lib-list">
        {list.map((e) => (
          <button key={e.id} className="lib-row" onClick={() => go('ex/' + e.id)}>
            <Thumb ex={e} size={44} />
            <div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{e.primary.map((m) => pick(MUSCLES[m], lang)).join(', ')} · {e.type === 'cardio' ? '' : num((exById[e.id] || e).rx.sets, lang) + '×'}{num((exById[e.id] || e).rx.reps[0], lang)}{(exById[e.id] || e).rx.reps[1] !== (exById[e.id] || e).rx.reps[0] ? '–' + num((exById[e.id] || e).rx.reps[1], lang) : ''}{e.type === 'cardio' ? ' ' + t('min') : e.type === 'time' ? ' ' + t('sec') : ''}</span></div>
            {e.level > 1 && <span className="lib-badge">{t('advanced')}</span>}
            <Icon n="back" s={16} className="chev" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ExerciseDetail({ id, onBack }) {
  const { t, lang, exById, machineById, go, logs, prefs, profile, setsOf } = useApp();
  const [media, setMedia] = useState('3d'); const [tab, setTab] = useState('steps');
  const e = exById[id];
  // Back: close the overlay (in a workout), go back inside the app, or open the library (never leave the app)
  const back = () => (onBack ? onBack() : canGoBack() ? history.back() : go('library'));
  if (!e) return <div className="page"><button className="back" onClick={back}><Icon n="back" />{t('back')}</button></div>;
  const m = machineById[e.machine];
  const r = recommend(e, logs.filter((l) => l.exercise_id === id), setsOf(e));
  const rest = restOf(e, prefs, profile);
  const cardio = e.type === 'cardio', hold = e.type === 'time';
  const unit = cardio ? t('min') : hold ? t('sec') : t('reps');
  // Same estimate as the Home page: countdown + time per set + rest for each set
  const mins = cardio ? e.rx.reps[0] : Math.max(1, Math.round((r.sets * (3 + setSecOf(e, hold ? e.rx.reps[0] : r.reps, prefs)) + (r.sets - 1) * rest + 30) / 60));
  const N = (x) => num(x, lang);
  const fw = fwSteps(e, lang);
  const List = ({ items, ordered }) => ordered
    ? <ol className="steps">{items.map((s, i) => <li key={i}><span>{N(i + 1)}</span><p>{s}</p></li>)}</ol>
    : <ul className="bul">{items.map((s, i) => <li key={i}>{s}</li>)}</ul>;
  const facts = [
    [t('startWith'), pick(e.rx.start, lang)],
    r.last && [t('last'), cardio || hold || e.body ? `${r.last.reps.map(N).join(' / ')} ${unit}` : `${N(r.last.weight)} ${e.type === 'assist' ? t('helpKg') : t('kg')} · ${r.last.reps.map(N).join(' / ')} ${t('reps')}`],
    !cardio && [t('speed'), e.group === 'cooldown' ? t('stretchSpeed') : hold ? t('holdVal') : t('speedVal')],
    [t('effort'), cardio ? t('effortCardio') : e.group === 'cooldown' ? t('stretchEffort') : hold ? t('effortHold') : e.body ? t('rirWarm') : t('effortVal')],
    e.compound && e.type === 'weight' && [t('warmSet'), t('warmSetVal')],
  ].filter(Boolean);
  return (
    <div className="page detail">
      <button className="back" onClick={back}><Icon n="back" s={18} />{pick(GROUPS[e.group], lang)}</button>
      <header className="ex-head">
        <h1>{pick(e.name, lang)}</h1>
        <div className="rxline">
          {!cardio && <span><b>{N(r.sets)}</b><small>{t('sets')}</small></span>}
          <span><b>{N(e.rx.reps[0])}{e.rx.reps[1] !== e.rx.reps[0] && <>–{N(e.rx.reps[1])}</>}</b><small>{unit}</small></span>
          {!cardio && <span><b>{N(rest)}</b><small>{t('sec')} {t('restShort')}</small></span>}
          <span><b>~{N(mins)}</b><small>{t('min')} {t('totalTime')}</small></span>
        </div>
      </header>
      <section className="card flush media">
        {media === '3d' && <Viewer3D anim={e.anim} group={e.group} height={250} muscles={{ primary: e.primary || [], secondary: e.secondary || [] }} />}
        {media === 'machine' && <div className="media-pane">{hasArt(e.machine) ? <MachineArt id={e.machine} size={190} /> : m?.photo ? <img className="eq-photo" src={m.photo} alt={pick(m.name, lang)} /> : <Icon n={e.group === 'cardio' ? 'flame' : 'dumbbell'} s={48} />}<span className="muted tiny">{pick(m?.name, lang)}{m?.jerai && <> · Jerai {m.jerai}</>}</span></div>}
        {media === 'muscles' && <div className="media-pane"><BodyMap primary={e.primary} secondary={e.secondary} h={196} /><div className="legend"><span><i className="lp" />{t('primary')}</span><span><i className="ls" />{t('secondary')}</span></div></div>}
        <div className="media-tabs"><Seg options={[['3d', t('tab3d')], ['machine', t('tabMachine')], ['muscles', t('tabMuscles')]]} value={media} onChange={setMedia} /></div>
      </section>
      <section className="card facts">
        <h3>{t('howTo')}</h3>
        <dl>{facts.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl>
      </section>
      {fw && <section className="card fw-card">
        <h3><Icon n="dumbbell" s={18} />{t('fwT')}</h3>
        <List items={fw} ordered />
        <p className="tiny muted">{t('fwSrc')}</p>
      </section>}
      <section className="card">
        <Seg options={[['setup', t('setup')], ['steps', t('steps')], ['mistakes', t('mistakesShort')]]} value={tab} onChange={setTab} />
        <div className="tab-body">
          {tab === 'setup' && <List items={pick(e.setup, lang)} ordered />}
          {tab === 'steps' && <>
            <List items={pick(e.steps, lang)} ordered />
            <div className="kv"><Icon n="bolt" s={15} /><p><b>{t('feel')}:</b> {pick(e.feel, lang)}</p></div>
            <div className="mchips">{e.primary.map((x) => <span key={x} className="chip sm on">{pick(MUSCLES[x], lang)}</span>)}{e.secondary.map((x) => <span key={x} className="chip sm">{pick(MUSCLES[x], lang)}</span>)}</div>
            <div className="kv"><Icon n="sound" s={15} /><p><b>{t('breathe')}:</b> {pick(e.breathe, lang)} {!cardio && t('noHold')}</p></div>
          </>}
          {tab === 'mistakes' && <><List items={pick(e.mistakes, lang)} /><div className="safety"><Icon n="info" s={16} /><span><b>{t('safety')}:</b> {pick(e.safety, lang)}</span></div></>}
        </div>
      </section>
      <p className="stopif"><Icon n="info" s={15} />{t('stopIf')}</p>
    </div>
  );
}
