import React, { useMemo, useState } from 'react';
import { useApp } from '../store.jsx';
import { restOf } from '../progress.js';
import { Icon, Sheet } from '../ui.jsx';
import { BodyIcon } from '../bodyIcons.jsx';
import { num, pick, QUOTES } from '../i18n.js';

export function estMinutes(items, exById, prefs, profile, setsOf) {
  let s = 0;
  items.forEach(({ id, finisher }) => {
    const e = exById[id]; if (!e) return;
    if (e.type === 'cardio') { s += (finisher ? 10 : e.rx.reps[0]) * 60; return; }
    if (e.group === 'warmup') { s += e.rx.reps[0]; return; }
    const sets = setsOf ? setsOf(e) : Math.min(2, e.rx.sets); const rest = restOf(e, prefs, profile);
    const work = prefs.workMode === 'timed' && e.type !== 'time' ? prefs.setSec || 45 : 45;
    s += sets * (work + rest) + 60;
  });
  return Math.round(s / 60);
}

// On Focus tiles: plan id, icon, the body areas it uses (for the "trained < 48 h" dot)
const FOCUS = [
  ['F_CA', 'cardio', []], ['F_CH', 'chest', ['chest']], ['F_BK', 'back', ['back']],
  ['LG', 'legs', ['legs']], ['F_AR', 'arms', ['arms']], ['F_SH', 'shoulders', ['shoulders']],
  ['F_CO', 'core', ['core']], ['UP', 'upper', ['chest', 'back', 'shoulders', 'arms']], ['LO', 'lower', ['legs']],
];

// Colored 3D body-part pictures (public/icons/body, cropped from the owner's icon sheet).
// An area without a picture falls back to the drawn icon on the same blue tile.
const planTitle = (p, t, lang) => (p?.kind === 'full' ? t('styleFull') : pick(p?.name, lang));
const PHOTO = { cardio: 'cardio', chest: 'chest', back: 'back', legs: 'quads', arms: 'biceps', shoulders: 'shoulders', core: 'abs', upper: 'upper', lower: 'lower' };

export default function Home() {
  const { t, lang, profile, cat, exById, workoutItems, go, prefs, month, todayPlan, guide, setsOf, planBlock, cardioWeek, cardioGoal: cg, ctx, comeback, levelUp, setPrefs, deleteList } = useApp();
  const plan = cat.plans.find((p) => p.id === todayPlan) || cat.plans[0];
  const items = workoutItems(plan.id);
  const mins = estMinutes(items, exById, prefs, profile, setsOf);
  const restDay = !month.todaySlot?.train;
  const fmtDate = (d) => d?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const week = useMemo(() => month.slots.filter((x) => x.week === month.week), [month]);
  const h = new Date().getHours(); const greet = t(h < 12 ? 'gm' : h < 17 ? 'ga' : 'ge');
  const day = Math.floor(Date.now() / 86400000); const q = QUOTES[day % QUOTES.length][lang === 'bn' ? 1 : 0];
  const lifts = items.filter((i) => { const e = exById[i.id]; return e && e.group !== 'cardio' && e.group !== 'warmup' && !i.finisher; });
  const sets = lifts[0] ? setsOf(exById[lifts[0].id]) : 2;
  const mine = cat.plans.filter((p) => p.kind === 'custom');
  const [del, setDel] = useState(null);

  return (
    <div className="page home">
      <header className="greet">
        <h1>{greet}, {profile?.name?.split(' ')[0] || ''}</h1>
        <p className="quote">“{q}”</p>
      </header>

      <div className="wkstrip">{week.map((d, i) => <button key={i} onClick={() => go('plan')} className={(d.done ? 'done' : '') + (d.today ? ' today' : '') + (d.train ? ' train' : '')}><span>{t('days')[i]}</span><b>{num(d.date.getDate(), lang)}</b><i>{d.done && <Icon n="check" s={10} />}</i></button>)}</div>

      <section className="hero-tile" onClick={() => go('list/' + plan.id)} role="button">
        <h3 className="home-h">{t('secStd')}</h3>
        <h2>{t(guide.recovery ? 'recoveryDay' : guide.doneToday ? 'todayDone' : restDay ? 'restTitle' : 'todayPlan')}<Icon n="next" s={22} className="ht-chev" /></h2>
        <p>{guide.recovery ? t('recoverySub') : <>{restDay || guide.doneToday ? t('nextPlan') + ' ' : ''}{planTitle(plan, t, lang)} · {num(lifts.length, lang)}{lang === 'bn' ? '' : ' '}{t('exercises')}{plan.kind === 'full' ? ' · ' + t('allMuscles') : ''}</>}</p>
        {!guide.recovery && <div className="ht-chips">
          <span><Icon n="clock" s={13} />~{num(mins, lang)} {t('min')}</span>
          <span>{t('week1sets').replace('{n}', num(sets, lang))}</span>
          {items.some((i) => i.id === 'arm_warmup') && <span><Icon n="check" s={13} />{t('armWarm')}</span>}
        </div>}
        {(restDay || guide.doneToday) && !guide.recovery && <p className="ht-rest">{t(month.flex ? 'flexWait' : 'nextOn')} {fmtDate(month.next?.date)}</p>}
        {comeback && <p className="ht-note"><Icon n="info" s={14} />{t(comeback.setsLess ? 'backLong' : 'backShort').replace('{n}', num(comeback.gap, lang))}</p>}
        {ctx.youth ? <p className="ht-note"><Icon n="info" s={14} />{t('youthNote')}</p> : ctx.obese && <p className="ht-note"><Icon n="info" s={14} />{t('obeseNote')}</p>}
        <span className="ht-cta">{t(restDay || guide.doneToday ? 'seeNext' : 'seeList')}</span>
      </section>

      {levelUp && <section className="card lvl-up"><h3>{t('levelUpT')}</h3><p className="tiny muted">{t('levelUpSub')}</p><button className="btn btn-primary" onClick={() => setPrefs({ level: 'int' })}>{t('levelUpBtn')}</button></section>}

      <section className="sec-tile">
      <div className="sec-h"><h3 className="home-h">{t('onFocus')}</h3><span className="tiny">{t('pickArea')}</span></div>
      <div className="focus-grid">
        {FOCUS.map(([id, ic, areas]) => {
          const p = cat.plans.find((x) => x.id === id); if (!p) return null;
          const n = workoutItems(id).filter((i) => { const e = exById[i.id]; return e && e.group !== 'cardio' && e.group !== 'warmup' && !i.finisher; }).length;
          const tired = !!planBlock(id);
          const label = id === 'UP' ? t('area_upper') : id === 'LO' ? t('area_lower') : id === 'LG' ? pick({ en: 'Legs', bn: 'পা' }, lang) : pick(p.name, lang);
          return (
            <button key={id} className={'ftile' + (PHOTO[ic] ? ' fphoto' : '')} onClick={() => go('list/' + id)}>
              {tired && <i className="fdot" title={t('trained1d')} />}
              {PHOTO[ic] ? <img className="ft-bg" src={`/icons/body/${PHOTO[ic]}.webp`} alt="" decoding="async" /> : <span className="fic fheart"><BodyIcon n={ic} s={26} /></span>}
              <span className="ft-txt"><b>{label}</b>
              <small>{id === 'F_CA' ? `~${num(estMinutes(workoutItems(id), exById, prefs, profile, setsOf), lang)} ${t('min')}` : tired ? t('trained1d') : `${num(n, lang)} ${t('exShort')}`}</small></span>
            </button>
          );
        })}
      </div>
      </section>
      
      <section className="sec-tile own-sec">
      <div className="sec-h"><h3 className="home-h">{t('secOwn')}</h3>{!mine.length && <span className="tiny">{t('ownSub')}</span>}</div>
      <div className="own-list">
        {mine.map((p) => (
          <div key={p.id} className="own-row">
            <button className="own-main" onClick={() => go('list/' + p.id)}>
              <b>{pick(p.name, lang)}</b><small>{num(p.items.length, lang)} {t('exShort')}</small>
            </button>
            <button className="own-ic" onClick={() => go('custom/' + p.id)} aria-label={t('edit')}><Icon n="pen" s={18} /></button>
            <button className="own-ic" onClick={() => setDel(p)} aria-label={t('delYes')}><Icon n="trash" s={18} /></button>
          </div>
        ))}
        <button className="custom-tile" onClick={() => go('custom')}>
          <span className="plus"><Icon n="plus" s={22} /></span>
          <span><b>{mine.length ? t('newList') : t('customTile')}</b><small>{t('customSub')}</small></span>
        </button>
      </div>
      </section>
      <Sheet open={!!del} onClose={() => setDel(null)}>
        <h3>{t('delQ').replace('{x}', pick(del?.name, lang))}</h3>
        <p className="muted small">{t('delSub')}</p>
        <div className="del-row"><button className="btn btn-ghost" onClick={() => setDel(null)}>{t('cancel')}</button><button className="btn btn-danger" onClick={() => { deleteList(del.id); setDel(null); }}><Icon n="trash" s={16} />{t('delYes')}</button></div>
      </Sheet>

      <button className="cardio-meter" onClick={() => go('list/F_CA')}>
        <span className="cm-top"><b>{t('cardioWeek')}</b><span>{num(Math.round(cardioWeek), lang)} / {num(cg, lang)} {t('min')}</span></span>
        <span className="cm-bar"><i style={{ width: Math.min(100, (cardioWeek / cg) * 100) + '%' }} /></span>
        <small className="muted">{cardioWeek >= cg ? t('cardioDone') : t('cardioTip').replace('{n}', num(cg, lang))}</small>
      </button>
    </div>
  );
}
