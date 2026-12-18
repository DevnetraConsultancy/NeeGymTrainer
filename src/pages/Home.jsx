import React, { useMemo } from 'react';
import { useApp, DAY_CAP, LSX, liveKey } from '../store.jsx';
import { estMinutes } from '../progress.js';
export { estMinutes };
import { Icon } from '../ui.jsx';
import { BodyIcon } from '../bodyIcons.jsx';
import { num, pick } from '../i18n.js';
import { HealthResult, healthState } from '../health.jsx';
import { ymd, isDeload } from '../schedule.js';
import { WeighCard, RestartCard } from '../extras.jsx';

// On Focus tiles: plan id, icon, the body areas it uses (for the "trained < 48 h" dot)
const FOCUS = [
  ['F_CA', 'cardio', []], ['F_CH', 'chest', ['chest']], ['F_BK', 'back', ['back']],
  ['LG', 'legs', ['legs']], ['F_AR', 'arms', ['arms']], ['F_SH', 'shoulders', ['shoulders']],
  ['F_CO', 'core', ['core']], ['UP', 'upper', ['chest', 'back', 'shoulders', 'arms']], ['LO', 'lower', ['legs']],
];

// Colored 3D body-part pictures (public/icons/body, cropped from the owner's icon sheet).
// An area without a picture falls back to the drawn icon on the same blue tile.
const planTitle = (p, t, lang) => (p?.kind === 'full' ? t('styleFull') : pick(p?.name, lang));
// Short day name under each day of the week strip and on My week: Push, Pull, Legs, Full body…
const DAY_KEY = { A: 'full', B: 'full', C: 'full', PU: 'push', PU2: 'push', PL: 'pull', PL2: 'pull', LG: 'legs', LG2: 'legs', UP: 'upper', LO: 'lower', F_CA: 'cardio' };
export const dayLabel = (pid, t, cat) => (DAY_KEY[pid] ? t('dl_' + DAY_KEY[pid]) : cat.plans.find((p) => p.id === pid)?.short || pid);
const PHOTO = { cardio: 'cardio', chest: 'chest', back: 'back', legs: 'quads', arms: 'biceps', shoulders: 'shoulders', core: 'abs', upper: 'upper', lower: 'lower' };

// A workout left midway today: continue it where it stopped, or end it here (what was done stays saved)
function ContinueCard({ s }) {
  const { t, lang, cat, logs, go, finishSession, workoutItems, user } = useApp();
  const plan = cat.plans.find((p) => p.id === s.plan_key);
  const mine = logs.filter((l) => l.session_id === s.id);
  const exDone = new Set(mine.filter((l) => !(l.set_no >= 100)).map((l) => l.exercise_id)).size;
  const total = s.state?.items?.length || workoutItems(s.plan_key).length;
  const mins = Math.max(1, Math.round((Number(s.active_sec) || mine.reduce((a, l) => a + (Number(l.sec) || 0), 0)) / 60));
  // End here: keep the newest time on the workout screen (the phone's copy can be ahead of the DB) and end at the last set
  const end = (e) => { e.stopPropagation(); const live = LSX.get(liveKey(user?.id), null);
    const act = Math.max(Number(s.active_sec) || 0, Number(s.state?.active) || 0, live?.sid === s.id ? Number(live.active) || 0 : 0);
    const last = mine.reduce((m, l) => (l.created_at && l.created_at > m ? l.created_at : m), '');
    finishSession(s.id, s.plan_key, { status: 'partial', ...(act ? { active_sec: act } : {}), ...(last ? { finished_at: last } : {}) }); };
  return (
    <section className="cont-card" onClick={() => go('workout/' + s.plan_key)} role="button">
      <span className="cc-k">{t('contT')}</span>
      <b>{planTitle(plan, t, lang) || s.plan_key}</b>
      <small>{t('contSub').replace('{n}', num(exDone, lang)).replace('{m}', num(total, lang)).replace('{t}', num(mins, lang))}</small>
      <div className="cc-btns">
        <button className="btn cc-go" onClick={(e) => { e.stopPropagation(); go('workout/' + s.plan_key); }}><Icon n="play" s={18} />{t('contBtn')}</button>
        <button className="btn cc-end" onClick={end}>{t('contEnd')}</button>
      </div>
    </section>
  );
}

export default function Home() {
  const { t, lang, profile, cat, exById, workoutItems, go, prefs, month, todayPlan, guide, setsOf, planBlock, dayLeft, cardioWeek, cardioGoal: cg, ctx, comeback, levelUp, setPrefs, openSession, logs, finishSession, queued } = useApp();
  const plan = cat.plans.find((p) => p.id === todayPlan) || cat.plans[0];
  const items = workoutItems(plan.id, !guide.trainDay); // a coming day's plan: as written, without today's limits
  const mins = estMinutes(items, exById, prefs, profile, setsOf, plan.id);
  const restDay = !month.todaySlot?.train;
  const fmtDate = (d) => d?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const week = useMemo(() => month.slots.filter((x) => x.week === month.week), [month]);
  const h = new Date().getHours(); const greet = t(h < 12 ? 'gm' : h < 17 ? 'ga' : 'ge');
  // Start on Home goes straight into the workout when today is a training day and nothing blocks it
  const canStart = guide.trainDay && !guide.doneToday && !guide.recovery && !restDay && !planBlock(plan.id) && !guide.rest7;
  const lifts = items.filter((i) => { const e = exById[i.id]; return e && e.group !== 'cardio' && e.group !== 'warmup' && e.group !== 'cooldown' && !i.finisher; });
  const sets = lifts[0] ? setsOf(exById[lifts[0].id]) : 2;
  const mine = cat.plans.filter((p) => p.kind === 'custom');
  // Extra workout on a day that already had one: the most-worked muscle of this list today, e.g. "today 3/10 sets"
  const todayLoad = (pid) => { const d = dayLeft(pid); if (!d) return 0; return Math.max(0, ...Object.keys(d.left).flatMap((id) => (exById[id].primary || []).map((m) => d.done.get(m) || 0))); };
  const todayTxt = (n, k = 'todaySets') => t(k).replace('{n}', num(Math.min(Math.ceil(n), DAY_CAP), lang)).replace('{c}', num(DAY_CAP, lang));
  const ownSub = (p) => { const b = planBlock(p.id); if (b) return t(b.cap ? 'dayFull' : 'trained1d'); const n = todayLoad(p.id); return `${num(p.items.length, lang)} ${t('exShort')}` + (n ? ' · ' + todayTxt(n) : ''); };

  return (
    <div className="page home">
      <header className="greet">
        <h1>{greet}, {profile?.name?.split(' ')[0] || ''}</h1>
      </header>
      <HealthCard />


      {openSession && <ContinueCard s={openSession} />}
      {queued > 0 && <p className="sync-note"><Icon n="clock" s={14} />{t('syncWait').replace('{n}', num(queued, lang))}</p>}

      <section className="hero-tile" onClick={() => go('list/' + plan.id)} role="button">
        <h3 className="home-h">{t('secStd')}</h3>
        <h2>{t(guide.recovery ? 'recoveryDay' : guide.doneToday ? 'todayDone' : restDay ? 'restTitle' : 'todayPlan')}<Icon n="next" s={22} className="ht-chev" /></h2>
        <p>{guide.recovery ? t('recoverySub') : <>{restDay || guide.doneToday ? t('nextPlan') + ' ' : ''}{planTitle(plan, t, lang)} · {num(items.length, lang)}{lang === 'bn' ? '' : ' '}{t('exercises')}{plan.kind === 'full' ? ' · ' + t('allMuscles') : ''}</>}</p>
        {!guide.recovery && <div className="ht-chips">
          <span><Icon n="clock" s={13} />~{num(mins, lang)} {t('min')}</span>
          <span>{t('week1sets').replace('{n}', num(sets, lang))}</span>
          {isDeload(month.cycle, month.week) && <span>{t('deloadChip')}</span>}
          {items.some((i) => i.id === 'arm_warmup') && <span><Icon n="check" s={13} />{t('armWarm')}</span>}
          {items.some((i) => exById[i.id]?.group === 'cooldown') && <span><Icon n="check" s={13} />{t('coolChip')}</span>}
        </div>}
        {(restDay || guide.doneToday) && !guide.recovery && <p className="ht-rest">{t(month.flex ? 'flexWait' : 'nextOn')} {fmtDate(month.next?.date)}</p>}
        {guide.rest7 && <p className="ht-note"><Icon n="info" s={14} />{t('rest7Note')}</p>}
        {comeback && <p className="ht-note"><Icon n="info" s={14} />{t(comeback.setsLess ? 'backLong' : 'backShort').replace('{n}', num(comeback.gap, lang))}</p>}
        {ctx.youth ? <p className="ht-note"><Icon n="info" s={14} />{t('youthNote')}</p> : ctx.obese && <p className="ht-note"><Icon n="info" s={14} />{t('obeseNote')}</p>}
        <div className="ht-btns">
          {canStart && <button className="btn ht-start" onClick={(e) => { e.stopPropagation(); go('workout/' + plan.id); }}><Icon n="play" s={18} />{t(openSession?.plan_key === plan.id ? 'contBtn' : 'start')}</button>}
          <span className="ht-cta">{t(restDay || guide.doneToday ? 'seeNext' : 'seeList')}</span>
        </div>
      </section>

      <section className="wk-card">
        <div className="wkstrip">{week.map((d, i) => <button key={i} onClick={() => go('week')} className={(d.done ? 'done' : '') + (d.today ? ' today' : '') + (d.train ? ' train' : '')}><span>{t('days')[i]}</span><b>{num(d.date.getDate(), lang)}</b><i>{d.done && <Icon n="check" s={10} />}</i><em>{d.train ? dayLabel(d.plan, t, cat) : t('dl_rest')}</em></button>)}</div>
        <button className="wk-cardio" onClick={() => go('list/F_CA')}>
          <span className="cm-top"><b>{t('cardioWeek')}</b><span>{num(Math.round(cardioWeek), lang)} / {num(cg, lang)} {t('min')}</span></span>
          <span className="cm-bar"><i style={{ width: Math.min(100, (cardioWeek / cg) * 100) + '%' }} /></span>
        </button>
      </section>

      <RestartCard />
      <WeighCard />
      {levelUp && <section className="card lvl-up"><h3>{t('levelUpT')}</h3><p className="tiny muted">{t('levelUpSub')}</p><button className="btn btn-primary" onClick={() => setPrefs({ level: 'int' })}>{t('levelUpBtn')}</button></section>}

      <section className="sec-tile">
      <div className="sec-h"><h3 className="home-h">{t('onFocus')}</h3><span className="tiny">{t('pickArea')}</span></div>
      <div className="focus-row">
        {FOCUS.map(([id, ic, areas]) => {
          const p = cat.plans.find((x) => x.id === id); if (!p) return null;
          const n = workoutItems(id).length;
          const blk = planBlock(id); const tired = !!blk; const today = todayLoad(id);
          const label = id === 'UP' ? t('area_upper') : id === 'LO' ? t('area_lower') : id === 'LG' ? pick({ en: 'Legs', bn: 'পা' }, lang) : pick(p.name, lang);
          return (
            <button key={id} className="fcirc" onClick={() => go('list/' + id)}>
              <span className="fc-pic">{tired && <i className="fdot" title={t('trained1d')} />}
              {PHOTO[ic] ? <img src={`/icons/body/${PHOTO[ic]}.webp`} alt="" decoding="async" loading="lazy" /> : <BodyIcon n={ic} s={26} />}</span>
              <span className="ft-txt"><b>{label}</b>
              <small>{id === 'F_CA' ? `~${num(estMinutes(workoutItems(id), exById, prefs, profile, setsOf, id), lang)} ${t('min')}` : tired ? t(blk.cap ? 'dayFull' : 'trained1d') : today ? todayTxt(today, 'todaySetsT') : `${num(n, lang)} ${t('exShort')}`}</small></span>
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
              <b>{pick(p.name, lang)}</b><small>{ownSub(p)}</small>
            </button>
            <button className="own-ic" onClick={() => go('custom/' + p.id)} aria-label={t('edit')}><Icon n="pen" s={18} /></button>
          </div>
        ))}
        <button className="custom-tile" onClick={() => go('custom')}>
          <span className="plus"><Icon n="plus" s={22} /></span>
          <span><b>{mine.length ? t('newList') : t('customTile')}</b><small>{t('customSub')}</small></span>
        </button>
      </div>
      </section>

    </div>
  );
}

// Health check on Home: asks until answered (and again after 12 months); after a "yes" keeps the doctor
// warning on top until the user says a doctor gave the OK. Nothing is shown when all is fine.
function HealthCard() {
  const { t, prefs, setPrefs, go } = useApp();
  const st = healthState(prefs);
  if (st === 'ok') return null;
  if (st === 'ask') return (
    <div className="banner warn home-health" role="button" onClick={() => go('health')}>
      <Icon n="heart" s={18} /><div><b>{t('hqAskT')}</b>{t('hqAskSub')}<button className="btn btn-primary sm hq-ok">{t('hqOpen')}</button></div>
    </div>
  );
  return <div className="home-health"><HealthResult state={st} onCleared={() => setPrefs({ health: { ...prefs.health, cleared: ymd(new Date()) } })} /></div>;
}
