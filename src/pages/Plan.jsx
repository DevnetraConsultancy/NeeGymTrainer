import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useApp, isCustom, DAY_CAP } from '../store.jsx';
import { restOf, estMinutes } from '../progress.js';
import { Icon, Thumb, Seg } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { conflicts, newConflicts, safeSwaps, explain, buzz, stdOrder } from '../order.js';
import DayHistory, { dayOf } from './DayHistory.jsx';
import { dayLabel } from './Home.jsx';

function Row({ id, idx, flash, over, pid, easyOf, plain, off }) {
  const { exById, lang, t, go, setsOf, prefs, profile, avoided } = useApp(); const e = exById[id];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 'auto' };
  const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps');
  const rest = restOf(e, prefs, profile);
  const cls = 'prow' + (off ? ' prow-off' : '') + (isDragging ? ' dragging' : '') + (flash ? ' flash-' + flash : '') + (isDragging && over ? ' over-' + over : '');
  return (
    <div ref={setNodeRef} style={style} className={cls}>
      <span className="pnum">{num(idx + 1, lang)}</span>
      <button className="prow-main" onClick={() => go('ex/' + id)}>
        <Thumb ex={e} size={40} />
        <div><b>{pick(e.name, lang)}</b>
          {off ? <span className="off-tag">{t('dayFullEx')}</span> : <span className="muted tiny pmeta"><i>{num(setsOf(e, pid, plain), lang)} × {num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)} {unit}</i> · <i>{num(rest, lang)} {t('sec')} {t('restShort')}</i></span>}{easyOf && <span className="easy-tag">{t(avoided.has(easyOf) ? 'limitFor' : 'easyFor').replace('{x}', pick(exById[easyOf]?.name, lang))}</span>}</div>
      </button>
      <button className="grip" {...attributes} {...listeners} aria-label={t('dragLbl')}><Icon n="grip" /></button>
    </div>
  );
}

function Calendar({ sel, onPick }) {
  const { month, lang, t, cat, sessions, logs } = useApp();
  const short = (id) => cat.plans.find((p) => p.id === id)?.short || id;
  // Days with any saved workout (also unfinished ones or ones on a rest day) get a small dot
  const logged = new Set(sessions.filter((s) => s && (s.finished_at || logs.some((l) => l.session_id === s.id))).map(dayOf));
  return (
    <div className="cal">
      <span />{t('days').map((d, i) => <span key={i} className="dh">{d}</span>)}
      {[1, 2, 3, 4].map((w) => (
        <React.Fragment key={w}>
          <span className="wk">{t('wkShort')}{num(w, lang)}</span>
          {month.slots.filter((s) => s.week === w).map((s) => (
            <button key={s.key} data-day={s.key} disabled={!s.train && !s.past && !s.today} onClick={() => onPick(s)}
              className={'cell' + (s.train ? ' train' : '') + (s.done ? ' done' : '') + (s.today ? ' today' : '') + (s.past ? ' past' : '') + (logged.has(s.key) ? ' logged' : '') + (sel === s.key ? ' sel' : '')}>
              <span>{num(s.date.getDate(), lang)}</span>{s.train && <b>{s.done ? <Icon n="check" s={12} /> : short(s.plan)}</b>}
            </button>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
}

// One list page for every workout (Full body, On Focus, Custom): ⋮ drag to reorder, the order rules
// in src/order.js (ACSM: warm-up first, big lifts before small ones for the same muscle, core last) check
// each move (green ok / red with the reason, then it snaps back), sets × reps under each exercise, Start at the bottom.
export function PlanList({ pid, sub, plain, sticky }) {
  const { t, lang, planOrder, saveRoutine, resetRoutine, routines, exById, go, planBlock, dayLeft, easyFor, cat, setsOf, prefs, profile, guide, openSession, workoutItems } = useApp();
  const block = planBlock(pid, plain);
  const cont = !plain && openSession?.plan_key === pid; // a workout of this list left midway today: Start continues it
  // On Focus / My Own after another workout today: sets already done per muscle; lifts with none left are greyed
  const dl = plain ? null : dayLeft(pid); const isOff = (id) => !!dl && dl.off.has(id); const easy = easyFor(pid); const rest7 = guide.rest7 && pid !== 'F_CA';
  const plan = cat.plans.find((p) => p.id === pid);
  const [order, setOrder] = useState(() => planOrder(pid));
  const [flash, setFlash] = useState({}); const [over, setOver] = useState(null); const [msg, setMsg] = useState(null);
  const lastBad = useRef(null);
  useEffect(() => { setOrder(planOrder(pid)); }, [pid, planOrder]);
  useEffect(() => { setMsg(null); }, [pid]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const bad = useMemo(() => conflicts(order, exById), [order, exById]);
  const badIds = new Set(bad.map((c) => c.a));

  const tryMove = (from, to) => { const n = arrayMove(order, from, to); return { n, bad: newConflicts(order, n, exById) }; };
  const onOver = ({ active, over: o }) => {
    if (!o || active.id === o.id) { setOver(null); return; }
    const { bad: b } = tryMove(order.indexOf(active.id), order.indexOf(o.id));
    if (b.length) { setOver('bad'); if (lastBad.current !== o.id) { lastBad.current = o.id; buzz([90, 50, 90]); } }
    else { setOver('ok'); lastBad.current = null; }
  };
  const onEnd = ({ active, over: o }) => {
    setOver(null); lastBad.current = null;
    if (!o || active.id === o.id) return;
    const from = order.indexOf(active.id), to = order.indexOf(o.id);
    const { n, bad: b } = tryMove(from, to);
    if (b.length) {
      buzz([120, 60, 120, 60, 120]);
      setFlash({ [active.id]: 'red' }); setTimeout(() => setFlash({}), 950);
      const pos = Math.min(from, to);
      setMsg({ kind: 'bad', text: explain(b[0], exById, t, lang, MUSCLES), alts: from < to ? safeSwaps(order, from, exById).filter((x) => x !== active.id) : [], pos });
      return; // snaps back: order not changed
    }
    buzz(30); setOrder(n); setFlash({ [active.id]: 'green' }); setTimeout(() => setFlash({}), 950);
    setMsg({ kind: 'ok', text: t('okMove') }); setTimeout(() => setMsg((m) => (m?.kind === 'ok' ? null : m)), 2200);
    saveRoutine(pid, n);
  };
  const doAlt = (id) => { const n = [...order]; n.splice(n.indexOf(id), 1); n.splice(msg.pos, 0, id); setOrder(n); saveRoutine(pid, n); setMsg({ kind: 'ok', text: t('okMove') }); buzz(30); setFlash({ [id]: 'green' }); setTimeout(() => setFlash({}), 950); };
  // Day summary like a timer app: about how long it takes, how many exercises, one big Start
  // Same count and minutes as Home and the workout screen: the list plus the warm-up, finisher walk and stretches it adds
  const full = workoutItems(pid, plain);
  const extras = full.filter((x) => x.finisher || !order.includes(x.id));
  const mins = estMinutes([...order.filter((id) => !isOff(id)).map((id) => ({ id })), ...extras], exById, prefs, profile, (e) => setsOf(e, pid, plain), pid);
  const own = isCustom(pid);
  // Cardio and free-hand warm-up moves at the top become one folded "Warm-up" row; stretches one "Cool-down" row.
  // Only the lifts stay in the drag list (warm-ups always come first anyway: warmFirst in order.js).
  let wEnd = 0; while (wEnd < order.length && ['cardio', 'warmup'].includes(exById[order[wEnd]]?.group || (exById[order[wEnd]]?.type === 'cardio' ? 'cardio' : ''))) wEnd++;
  if (wEnd === order.length) wEnd = 0; // a cardio-only list: show it as normal rows
  const warmIds = order.slice(0, wEnd), liftIds = order.slice(wEnd);
  const [openW, setOpenW] = useState(false); const [openC, setOpenC] = useState(false);
  const minOf = (items) => estMinutes(items, exById, prefs, profile, (e) => setsOf(e, pid, plain), pid);
  const nameOf = (x) => (x.finisher ? t('finWalk').replace('{n}', num(x.min || 10, lang)) : pick(exById[x.id]?.name, lang));
  const warmItems = [...extras.filter((x) => !x.finisher && exById[x.id]?.group !== 'cooldown'), ...warmIds.filter((id) => !isOff(id)).map((id) => ({ id }))]; // warm-ups for lifts left out today are left out too
  const coolItems = extras.filter((x) => x.finisher || exById[x.id]?.group === 'cooldown');
  // My Own and On Focus: one tap sorts the list into the standard order (order.js stdOrder, ACSM 2009/NSCA).
  // Full body plans: back to the plan's own order.
  const sortable = own || plan?.kind === 'single' || plan?.kind === 'focus';
  const reset = () => {
    if (!sortable) { resetRoutine(pid); setMsg(null); return; }
    const n = stdOrder(order, exById); setOrder(n); saveRoutine(pid, n); buzz(30); setMsg({ kind: 'ok', text: t('stdDone') });
  };

  return (
    <>
      <div className="day-head">
        <div className="day-stats"><span><Icon n="clock" s={16} />{num(mins, lang)} {t('totalMin')}</span><span><Icon n="dumbbell" s={16} />{num(order.filter((id) => !isOff(id)).length + extras.length, lang)} {t('exN')}</span></div>
        {!sticky && <button className="btn btn-primary btn-lg" disabled={!order.length || bad.length > 0 || !!block} onClick={() => go('workout/' + pid)}><Icon n="play" s={18} />{t(cont ? 'contBtn' : 'start')}</button>}
      {rest7 && !block && <div className="banner warn"><Icon n="info" s={18} /><div><b>{t('rest7T')}</b>{t('rest7Sub')}</div></div>}
      {block && <div className="banner bad"><Icon n="clock" s={18} /><div><b>{t(block.cap ? 'dayFullT' : 'restBlock')}</b>{t(block.cap ? 'dayFullSub' : 'restBlockSub').replace('{m}', block.muscles.map((m) => pick(MUSCLES[m], lang)).join(', ')).replace('{d}', block.free.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'short' }))}</div></div>}
        {!block && dl && <TodayDone dl={dl} order={order} />}
        {bad.length > 0 && <p className="tiny muted center">{t('fixOrder')}</p>}
      </div>
      <div className="row-between list-sub">
        <span className="muted tiny pmeta">{sub}{sub && ' · '}<i>{t('dragHint')}</i></span>
        {sortable ? <button className="chip sm std-btn" onClick={reset}><Icon n="rotate" s={14} />{t('stdBtn')}</button> : routines[pid] && <button className="link" onClick={reset}>{t('reset')}</button>}
      </div>
      {msg && (
        <div className={'banner ' + msg.kind}>
          <Icon n={msg.kind === 'bad' ? 'close' : 'check'} s={18} />
          <div>{msg.kind === 'bad' && <b>{t('badMove')}</b>}{msg.text}
            {msg.alts?.length > 0 && <><div style={{ marginTop: 8 }}>{t('tryInstead')}</div><div className="alt">{msg.alts.map((id) => <button key={id} className="chip sm" onClick={() => doAlt(id)}>{pick(exById[id].name, lang)}</button>)}</div></>}
          </div>
        </div>
      )}
      {warmItems.length > 0 && <Group ic="flame" title={t('warmRow')} items={warmItems} mins={minOf(warmItems)} open={openW} setOpen={setOpenW} nameOf={nameOf} />}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => setOver(null)}>
        <SortableContext items={liftIds} strategy={verticalListSortingStrategy}>
          <div className="plist">{liftIds.map((id, i) => {
            const c = bad.find((x) => x.a === id);
            return <React.Fragment key={id}><Row id={id} idx={i} pid={pid} plain={plain} off={isOff(id)} easyOf={easy[id]} flash={flash[id] || (badIds.has(id) ? 'stay-red' : undefined)} over={over} />{c && <p className="cwarn"><Icon n="info" s={14} />{explain(c, exById, t, lang, MUSCLES)}</p>}</React.Fragment>;
          })}</div>
        </SortableContext>
      </DndContext>
      {coolItems.length > 0 && <Group ic="heart" title={t('coolRow')} items={coolItems} mins={minOf(coolItems)} open={openC} setOpen={setOpenC} nameOf={nameOf} />}
      {own && <Balance ids={order} />}
      {plan?.kind !== 'single' || plan?.area !== 'cardio' ? <p className="rir-note"><Icon n="info" s={15} />{t('rirCue')}</p> : null}
      {sticky && <div className="sticky-actions"><button className="btn btn-primary btn-lg" disabled={!order.length || bad.length > 0 || !!block} onClick={() => go('workout/' + pid)}><Icon n="play" s={18} />{t(cont ? 'contBtn' : 'startNow')}</button></div>}
    </>
  );
}

// One folded row for the warm-up (or the cool-down): "Warm-up · ~8 min · Bike, Push-up". Tap opens the moves.
function Group({ ic, title, items, mins, open, setOpen, nameOf }) {
  const { t, lang, exById, go } = useApp();
  return (
    <div className={'plist pgroup' + (open ? ' on' : '')}>
      <button className="prow pg-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="pg-ic"><Icon n={ic} s={20} /></span>
        <div><b>{title}</b><span className="muted tiny pmeta">~{num(mins, lang)} {t('min')} · {items.map(nameOf).join(', ')}</span></div>
        <Icon n="down" s={18} className="pg-chev" />
      </button>
      {open && items.map((x, k) => { const e = exById[x.id]; return (
        <button key={x.id + k} className="pg-item" onClick={() => go('ex/' + x.id)}>
          {e && <Thumb ex={e} size={32} />}<span>{nameOf(x)}</span>
        </button>); })}
    </div>
  );
}

// Muscles of this list already worked today, with their sets: "Front thigh 3/10 sets"
function TodayDone({ dl, order }) {
  const { t, lang, exById } = useApp();
  const ms = [...new Set(order.flatMap((id) => { const e = exById[id]; return id in dl.left ? e.primary || [] : []; }))].filter((m) => dl.done.get(m));
  if (!ms.length) return null;
  return <div className="banner info"><Icon n="info" s={18} /><div><b>{t('todayDoneT')}</b>
    <span className="td-list">{ms.map((m) => <span key={m}>{pick(MUSCLES[m], lang)} <i>{num(Math.min(Math.ceil(dl.done.get(m)), DAY_CAP), lang)}/{num(DAY_CAP, lang)}</i></span>)}</span>
    {t('todayDoneSub').replace('{n}', num(DAY_CAP, lang))}</div></div>;
}

// Custom workout: a whole-body program needs legs, a push and a pull (ACSM 2026: train all major muscles).
// Only a warning; the user may still do it.
function Balance({ ids }) {
  const { t, exById } = useApp(); const es = ids.map((id) => exById[id]).filter(Boolean);
  const has = (f) => es.some(f);
  const miss = [['legs', (e) => e.group === 'legs'], ['push', (e) => e.group === 'chest' || (e.group === 'shoulders' && e.compound)], ['pull', (e) => e.group === 'back']].filter(([, f]) => !has(f)).map(([k]) => t('bal_' + k));
  if (!miss.length) return null;
  return <div className="banner warn"><Icon n="info" s={18} /><div><b>{t('balTitle')}</b>{t('balSub').replace('{x}', miss.join(', '))}</div></div>;
}

// Opened from Home (Recommended, On Focus, Custom): the plan's full list, ready to start.
export function PlanDay({ pid }) {
  const { t, lang, cat, month, go } = useApp();
  const plan = cat.plans.find((p) => p.id === pid);
  if (!plan) return <div className="page"><div className="empty-card"><span className="empty-ic"><Icon n="plan" s={28} /></span><h3>{t('customTile')}</h3><p className="muted small">{t('emptyCustom')}</p><button className="btn btn-primary" onClick={() => go(isCustom(pid) ? 'custom' : 'home')}>{t(isCustom(pid) ? 'addEx' : 'nav_home')}</button></div></div>;
  return (
    <div className="page">
      <header className="day-head">
        <h1>{planTitle(plan, t, lang)}</h1>
        {isCustom(pid) && <button className="chip" onClick={() => go('custom/' + pid)}><Icon n="pen" s={14} />{t('edit')}</button>}
      </header>
      <PlanList pid={pid} sticky sub={<i>{t('week')} {num(month.week || 1, lang)}</i>} />
    </div>
  );
}

// Full body plans show as "Full body" (A/B/C is only the rotation, explained in the guide).
export const planTitle = (plan, t, lang) => (plan?.kind === 'full' ? t('styleFull') : pick(plan?.name, lang));

export default function Plan() {
  const { t, lang, cat, month, todayPlan, go, style, split, route } = useApp();
  const firstSlot = month.todaySlot?.train ? month.todaySlot : month.next;
  const [selKey, setSelKey] = useState(/^\d{4}-\d\d-\d\d$/.test(route[1] || '') && month.slots.some((s) => s.key === route[1]) ? route[1] : firstSlot?.key);
  const sel = month.slots.find((s) => s.key === selKey) || firstSlot;
  const tab = sel?.plan || todayPlan;
  const plan = cat.plans.find((p) => p.id === tab);
  const dateTxt = sel?.date?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page">
      <header className="top"><div><h1>{t('monthPlan')}</h1></div>
        <button className="chip" onClick={() => go('settings')}>{month.flex ? t('flex') : `${num(month.days, lang)} ${t('perWeek')}`} · {t('change')}</button></header>
      <p className="split-note"><Icon n="info" s={15} />{t('split_' + split)}{split === 'full' && month.days > 3 ? ' ' + t('split_full_more') : ''}</p>
      <section className="card">
        <Calendar sel={sel?.key} onPick={(s) => setSelKey(s.key)} />
        <div className="cal-legend"><span><i style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent-line)' }} />{t('dayWorkout')} {style === 'focus' ? [...new Set(month.slots.filter((s) => s.train).map((s) => s.plan))].map((id) => cat.plans.find((p) => p.id === id)?.short || id).join('/') : 'A/B/C'}</span><span><i style={{ background: 'var(--card2)' }} />{t('restDayLbl')}</span><span><i style={{ background: 'var(--accent)' }} /><Icon n="check" s={12} /></span></div>
        <div className="week-note tiny muted"><span>{t('wk12')}</span><span>{t('wk34')}</span>{style === 'focus' && <span>{month.slots.filter((s) => s.train && s.week === 1).map((s) => pick(cat.plans.find((p) => p.id === s.plan)?.name, lang)).join(' · ')}</span>}</div>
      </section>
      {sel && (sel.past || sel.today) && <DayHistory date={sel.date} />}
      {sel?.train && <><h3 className="day-h3">{planTitle(plan, t, lang)}</h3>
      <PlanList key={tab} pid={tab} plain={!sel.today} sub={<><i>{dateTxt}</i> · <i>{t('week')} {num(sel?.week || 1, lang)}</i></>} /></>}
    </div>
  );
}

// My week (#/week): the 7 days of this week as cards. Tap a day = its exercises with sets × reps.
// The same plans as the calendar and Today's plan (month.slots), shown as written (plain).
export function Week() {
  const { t, lang, month, cat, exById, workoutItems, setsOf, prefs, profile, go } = useApp();
  const week = month.slots.filter((x) => x.week === month.week);
  const [open, setOpen] = useState(() => week.find((d) => d.today)?.key || null);
  const fmt = (d) => d.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  const back30 = Date.now() - 30 * 86400000;
  return (
    <div className="page">
      <header className="top"><div><h1>{t('nav_week')}</h1><p className="muted small">{t('wkSub')}</p></div></header>
      <div className="wk-days">
        {week.map((d, i) => {
          const plan = d.train && cat.plans.find((p) => p.id === d.plan);
          const items = plan ? workoutItems(plan.id, true) : [];
          const lifts = items.filter((x) => !x.finisher && exById[x.id] && !['cardio', 'warmup', 'cooldown'].includes(exById[x.id].group));
          const mins = plan ? estMinutes(items, exById, prefs, profile, (e) => setsOf(e, plan.id, true), plan.id) : 0;
          const on = open === d.key;
          return (
            <section key={d.key} className={'wkd' + (d.today ? ' today' : '') + (plan ? '' : ' wkd-rest') + (on ? ' on' : '')}>
              <button className="wkd-head" onClick={() => setOpen(on ? null : d.key)} aria-expanded={on}>
                <span className="wkd-date"><b>{t('days')[i]}</b><small>{fmt(d.date)}</small></span>
                <span className="wkd-main"><b>{plan ? planTitle(plan, t, lang) : t('dl_rest')}</b>
                  <small>{plan ? `~${num(mins, lang)} ${t('min')} · ${num(items.length, lang)} ${t('exShort')}` : t('wkRestSub')}</small></span>
                {d.done ? <span className="wkd-done"><Icon n="check" s={14} /></span> : d.today ? <span className="wkd-tag">{t('wkToday')}</span> : null}
                {plan && <Icon n="down" s={18} className="pg-chev" />}
              </button>
              {on && plan && <div className="wkd-body">
                {lifts.map((x, k) => { const e = exById[x.id]; const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps'); return (
                  <button key={x.id + k} className="pg-item" onClick={() => go('ex/' + x.id)}><Thumb ex={e} size={32} />
                    <span>{pick(e.name, lang)}<small className="muted"> · {num(setsOf(e, plan.id, true), lang)} × {num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)} {unit}</small></span></button>); })}
                <div className="wkd-btns">
                  {d.today && <button className="btn btn-primary" onClick={() => go('list/' + plan.id)}>{t('wkOpen')}</button>}
                  {d.past && !d.today && !d.done && d.date.getTime() >= back30 && <button className="btn btn-ghost" onClick={() => go('logday/' + d.key)}>{t('ldOpen')}</button>}
                </div>
              </div>}
            </section>
          );
        })}
      </div>
      <button className="btn btn-ghost wk-month" onClick={() => go('plan')}><Icon n="plan" s={18} />{t('wkMonth')}</button>
    </div>
  );
}
