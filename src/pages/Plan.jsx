import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useApp } from '../store.jsx';
import { Icon, Thumb, Seg } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { newConflicts, safeSwaps, explain, buzz } from '../order.js';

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
        <Thumb ex={e} size={48} />
        <div><b>{pick(e.name, lang)}</b>
          <span className="muted tiny">{num(setsOf(e), lang)} {t('setsWord')} × {num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)} {unit} · {t('rest')} {num(rest, lang)} {t('sec')}</span>
          <span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div>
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
          <span className="wk">{t('week').slice(0, lang === 'bn' ? 3 : 2)}{num(w, lang)}</span>
          {month.slots.filter((s) => s.week === w).map((s) => (
            <button key={s.key} disabled={!s.train} onClick={() => onPick(s)}
              className={'cell' + (s.train ? ' train' : '') + (s.done ? ' done' : '') + (s.today ? ' today' : '') + (s.past ? ' past' : '') + (sel === s.key ? ' sel' : '')}>
              <span>{num(s.date.getDate(), lang)}</span>{s.train && <b>{s.done ? '✓' : short(s.plan)}</b>}
            </button>
          ))}
        </React.Fragment>
      ))}
    </div>
  );
}

export default function Plan() {
  const { t, lang, cat, planOrder, saveRoutine, resetRoutine, routines, exById, month, todayPlan, go, style, prefs, setPrefs } = useApp();
  const firstSlot = month.todaySlot?.train ? month.todaySlot : month.next;
  const [selKey, setSelKey] = useState(firstSlot?.key);
  const sel = month.slots.find((s) => s.key === selKey) || firstSlot;
  const tab = sel?.plan || todayPlan;
  const [order, setOrder] = useState(() => planOrder(tab));
  const [flash, setFlash] = useState({}); const [over, setOver] = useState(null); const [msg, setMsg] = useState(null);
  const lastBad = useRef(null);
  useEffect(() => { setOrder(planOrder(tab)); setMsg(null); }, [tab, planOrder]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const tryMove = (from, to) => { const n = arrayMove(order, from, to); return { n, bad: newConflicts(order, n, exById) }; };
  const onOver = ({ active, over: o }) => {
    if (!o || active.id === o.id) { setOver(null); return; }
    const { bad } = tryMove(order.indexOf(active.id), order.indexOf(o.id));
    if (bad.length) { setOver('bad'); if (lastBad.current !== o.id) { lastBad.current = o.id; buzz([90, 50, 90]); } }
    else { setOver('ok'); lastBad.current = null; }
  };
  const onEnd = ({ active, over: o }) => {
    setOver(null); lastBad.current = null;
    if (!o || active.id === o.id) return;
    const from = order.indexOf(active.id), to = order.indexOf(o.id);
    const { n, bad } = tryMove(from, to);
    if (bad.length) {
      buzz([120, 60, 120, 60, 120]);
      setFlash({ [active.id]: 'red' }); setTimeout(() => setFlash({}), 950);
      const pos = Math.min(from, to);
      setMsg({ kind: 'bad', text: explain(bad[0], exById, t, lang, MUSCLES), alts: from < to ? safeSwaps(order, from, exById).filter((x) => x !== active.id) : [] , pos });
      return; // snaps back: order not changed
    }
    buzz(30); setOrder(n); setFlash({ [active.id]: 'green' }); setTimeout(() => setFlash({}), 950);
    setMsg({ kind: 'ok', text: t('okMove') }); setTimeout(() => setMsg((m) => (m?.kind === 'ok' ? null : m)), 2200);
    saveRoutine(tab, n);
  };
  const doAlt = (id) => { const n = [...order]; n.splice(n.indexOf(id), 1); n.splice(msg.pos, 0, id); setOrder(n); saveRoutine(tab, n); setMsg({ kind: 'ok', text: t('okMove') }); buzz(30); setFlash({ [id]: 'green' }); setTimeout(() => setFlash({}), 950); };
  const plan = cat.plans.find((p) => p.id === tab);
  const dateTxt = sel?.date?.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page">
      <header className="top"><div><h1>{t('monthPlan')}</h1></div>
        <button className="chip" onClick={() => go('settings')}>{num(month.days, lang)} {t('perWeek')} · {t('change')}</button></header>
      <Seg options={[['full', t('styleFull')], ['focus', t('focus')]]} value={style} onChange={(v) => setPrefs({ planStyle: v })} />
      {style === 'focus' && <p className="tiny muted" style={{ margin: '0 2px' }}>{t('focusNote')}</p>}
      <section className="card">
        <Calendar sel={sel?.key} onPick={(s) => setSelKey(s.key)} />
        <div className="cal-legend"><span><i style={{ background: 'var(--accent-soft)', border: '1px solid var(--accent-line)' }} />{t('dayWorkout')} {style === 'focus' ? [...new Set(month.slots.filter((s) => s.train).map((s) => s.plan))].map((id) => cat.plans.find((p) => p.id === id)?.short || id).join('/') : 'A/B/C'}</span><span><i style={{ background: 'var(--card2)' }} />{t('restDayLbl')}</span><span><i style={{ background: 'var(--accent)' }} />✓</span></div>
        <div className="week-note tiny muted"><span>{t('wk12')}</span><span>{t('wk34')}</span>{style === 'focus' && <span>{month.slots.filter((s) => s.train && s.week === 1).map((s) => pick(cat.plans.find((p) => p.id === s.plan)?.name, lang)).join(' · ')}</span>}</div>
      </section>
      <div className="row-between" style={{ margin: '4px 2px 0' }}>
        <div><h3 style={{ margin: 0 }}>{pick(plan?.name, lang)}</h3><span className="muted tiny">{dateTxt} · {t('week')} {num(sel?.week || 1, lang)}</span></div>
        {routines[tab] && <button className="link" onClick={() => resetRoutine(tab)}>{t('reset')}</button>}
      </div>
      <p className="tiny muted" style={{ margin: '0 2px' }}>{t('dragHint')}</p>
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
          <div className="plist">{order.map((id, i) => <Row key={id} id={id} idx={i} flash={flash[id]} over={over} />)}</div>
        </SortableContext>
      </DndContext>
      <button className="btn btn-primary btn-lg" onClick={() => go('workout/' + tab)}><Icon n="play" s={18} />{t('start')}</button>
    </div>
  );
}
