import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useApp } from '../store.jsx';
import { Icon, Thumb, Seg } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { conflicts, newConflicts, safeSwaps, explain, buzz } from '../order.js';

function Row({ id, idx, flash, over }) {
  const { exById, lang, t, go, setsOf, prefs, profile } = useApp(); const e = exById[id];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 'auto' };
  const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps');
  const rest = prefs.restMode === 'mine' ? profile?.rest_sec || 90 : e.rx.rest;
  const cls = 'prow' + (isDragging ? ' dragging' : '') + (flash ? ' flash-' + flash : '') + (isDragging && over ? ' over-' + over : '');
  return (
    <div ref={setNodeRef} style={style} className={cls}>
      <span className="pnum">{num(idx + 1, lang)}</span>
      <button className="prow-main" onClick={() => go('ex/' + id)}>
        <Thumb ex={e} size={40} />
        <div><b>{pick(e.name, lang)}</b>
          <span className="muted tiny pmeta"><i>{num(setsOf(e), lang)} × {num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)} {unit}</i> · <i>{num(rest, lang)} {t('sec')} {t('restShort')}</i></span></div>
      </button>
      <button className="grip" {...attributes} {...listeners} aria-label="drag"><Icon n="grip" /></button>
    </div>
  );
}

function Calendar({ sel, onPick }) {
  const { month, lang, t, cat } = useApp();
  const short = (id) => cat.plans.find((p) => p.id === id)?.short || id;
  return (
    <div className="cal">
      <span />{t('days').map((d, i) => <span key={i} className="dh">{d}</span>)}
      {[1, 2, 3, 4].map((w) => (
        <React.Fragment key={w}>
          <span className="wk">{t('wkShort')}{num(w, lang)}</span>
          {month.slots.filter((s) => s.week === w).map((s) => (
            <button key={s.key} disabled={!s.train} onClick={() => onPick(s)}
              className={'cell' + (s.train ? ' train' : '') + (s.done ? ' done' : '') + (s.today ? ' today' : '') + (s.past ? ' past' : '') + (sel === s.key ? ' sel' : '')}>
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
export function PlanList({ pid, sub }) {
  const { t, lang, planOrder, saveRoutine, resetRoutine, routines, exById, go } = useApp();
  const [order, setOrder] = useState(() => planOrder(pid));
  const [flash, setFlash] = useState({}); const [over, setOver] = useState(null); const [msg, setMsg] = useState(null);
  const lastBad = useRef(null);
  useEffect(() => { setOrder(planOrder(pid)); setMsg(null); }, [pid, planOrder]);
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
  const reset = () => { resetRoutine(pid); setMsg(null); };

  return (
    <>
      <div className="row-between list-sub">
        <span className="muted tiny pmeta">{sub}{sub && ' · '}<i>{t('dragHint')}</i></span>
        {routines[pid] && pid !== 'CUSTOM' && <button className="link" onClick={reset}>{t('reset')}</button>}
      </div>
      {msg && (
        <div className={'banner ' + msg.kind}>
          <Icon n={msg.kind === 'bad' ? 'close' : 'check'} s={18} />
          <div>{msg.kind === 'bad' && <b>{t('badMove')}</b>}{msg.text}
            {msg.alts?.length > 0 && <><div style={{ marginTop: 8 }}>{t('tryInstead')}</div><div className="alt">{msg.alts.map((id) => <button key={id} className="chip sm" onClick={() => doAlt(id)}>{pick(exById[id].name, lang)}</button>)}</div></>}
          </div>
        </div>
      )}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragOver={onOver} onDragEnd={onEnd} onDragCancel={() => setOver(null)}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <div className="plist">{order.map((id, i) => {
            const c = bad.find((x) => x.a === id);
            return <React.Fragment key={id}><Row id={id} idx={i} flash={flash[id] || (badIds.has(id) ? 'stay-red' : undefined)} over={over} />{c && <p className="cwarn"><Icon n="info" s={14} />{explain(c, exById, t, lang, MUSCLES)}</p>}</React.Fragment>;
          })}</div>
        </SortableContext>
      </DndContext>
      {bad.length > 0 && <p className="tiny muted center">{t('fixOrder')}</p>}
      <button className="btn btn-primary btn-lg" disabled={!order.length || bad.length > 0} onClick={() => go('workout/' + pid)}><Icon n="play" s={18} />{t('start')}</button>
    </>
  );
}

// Opened from Home (Recommended, On Focus, Custom): the plan's full list, ready to start.
export function PlanDay({ pid }) {
  const { t, lang, cat, month, go } = useApp();
  const plan = cat.plans.find((p) => p.id === pid);
  if (!plan) return <div className="page"><div className="empty-card"><span className="empty-ic"><Icon n="plan" s={28} /></span><h3>{t('customTile')}</h3><p className="muted small">{t('emptyCustom')}</p><button className="btn btn-primary" onClick={() => go(pid === 'CUSTOM' ? 'custom' : 'home')}>{t(pid === 'CUSTOM' ? 'addEx' : 'nav_home')}</button></div></div>;
  return (
    <div className="page">
      <header className="day-head">
        <h1>{planTitle(plan, t, lang)}</h1>
        {pid === 'CUSTOM' && <button className="chip" onClick={() => go('custom')}><Icon n="pen" s={14} />{t('changeEx')}</button>}
      </header>
      <PlanList pid={pid} sub={<i>{t('week')} {num(month.week || 1, lang)}</i>} />
    </div>
  );
}

// Full body plans show as "Full body" (A/B/C is only the rotation, explained in the guide).
export const planTitle = (plan, t, lang) => (plan?.kind === 'full' ? t('styleFull') : pick(plan?.name, lang));

export default function Plan() {
  const { t, lang, cat, month, todayPlan, go, style, setPrefs } = useApp();
  const firstSlot = month.todaySlot?.train ? month.todaySlot : month.next;
  const [selKey, setSelKey] = useState(firstSlot?.key);
  const sel = month.slots.find((s) => s.key === selKey) || firstSlot;
  const tab = sel?.plan || todayPlan;
  const plan = cat.plans.find((p) => p.id === tab);
  const dateTxt = sel?.date?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page">
      <header className="top"><div><h1>{t('monthPlan')}</h1></div>
        <button className="chip" onClick={() => go('settings')}>{month.flex ? t('flex') : `${num(month.days, lang)} ${t('perWeek')}`} · {t('change')}</button></header>
      <Seg options={[['full', t('styleFull')], ['focus', t('focus')]]} value={style} onChange={(v) => setPrefs({ planStyle: v })} />
      {style === 'focus' && <p className="tiny muted" style={{ margin: '0 2px' }}>{t('focusNote')}</p>}
      <section className="card">
        <Calendar sel={sel?.key} onPick={(s) => setSelKey(s.key)} />
        <div className="cal-legend"><span><i style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent-line)' }} />{t('dayWorkout')} {style === 'focus' ? [...new Set(month.slots.filter((s) => s.train).map((s) => s.plan))].map((id) => cat.plans.find((p) => p.id === id)?.short || id).join('/') : 'A/B/C'}</span><span><i style={{ background: 'var(--card2)' }} />{t('restDayLbl')}</span><span><i style={{ background: 'var(--accent)' }} /><Icon n="check" s={12} /></span></div>
        <div className="week-note tiny muted"><span>{t('wk12')}</span><span>{t('wk34')}</span>{style === 'focus' && <span>{month.slots.filter((s) => s.train && s.week === 1).map((s) => pick(cat.plans.find((p) => p.id === s.plan)?.name, lang)).join(' · ')}</span>}</div>
      </section>
      <h3 className="day-h3">{planTitle(plan, t, lang)}</h3>
      <PlanList key={tab} pid={tab} sub={<><i>{dateTxt}</i> · <i>{t('week')} {num(sel?.week || 1, lang)}</i></>} />
    </div>
  );
}
