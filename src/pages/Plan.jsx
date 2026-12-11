import React, { useEffect, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useApp } from '../store.jsx';
import { Icon, Thumb } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS } from '../catalog.js';

function Row({ id, idx }) {
  const { exById, lang, t, go } = useApp(); const e = exById[id];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 'auto' };
  const unit = e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps');
  return (
    <div ref={setNodeRef} style={style} className={'prow' + (isDragging ? ' dragging' : '')}>
      <span className="pnum">{num(idx + 1, lang)}</span>
      <button className="prow-main" onClick={() => go('ex/' + id)}>
        <Thumb ex={e} size={48} />
        <div><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)} · {num(e.rx.sets, lang)} × {num(e.rx.reps[0], lang)}–{num(e.rx.reps[1], lang)} {unit}</span></div>
      </button>
      <button className="grip" {...attributes} {...listeners} aria-label="drag"><Icon n="grip" /></button>
    </div>
  );
}

export default function Plan() {
  const { t, lang, cat, planOrder, saveRoutine, resetRoutine, profile, routines } = useApp();
  const [tab, setTab] = useState(profile?.next_plan || 'A');
  const [order, setOrder] = useState(() => planOrder(tab));
  const [toast, setToast] = useState(false);
  useEffect(() => { setOrder(planOrder(tab)); }, [tab, planOrder]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const n = arrayMove(order, order.indexOf(active.id), order.indexOf(over.id));
    setOrder(n); saveRoutine(tab, n).then(() => { setToast(true); setTimeout(() => setToast(false), 1400); });
  };
  const full = cat.plans.filter((p) => p.kind === 'full'); const focus = cat.plans.filter((p) => p.kind === 'focus');
  return (
    <div className="page">
      <header className="top"><div><h1>{t('planTitle')}</h1><p className="muted small">{t('planSub')}</p></div></header>
      <div className="tabs">
        {full.map((p) => <button key={p.id} className={tab === p.id ? 'on' : ''} onClick={() => setTab(p.id)}>{p.id}{profile?.next_plan === p.id && <i className="dot" />}</button>)}
        {focus.length ? focus.map((p) => <button key={p.id} className={tab === p.id ? 'on' : ''} onClick={() => setTab(p.id)}>{pick(p.name, lang)}</button>)
          : <button className="disabled" disabled>{t('focus')} <small>{t('soon')}</small></button>}
      </div>
      <div className="row-between" style={{ margin: '4px 2px 12px' }}>
        <h3>{pick(cat.plans.find((p) => p.id === tab)?.name, lang)} {profile?.next_plan === tab && <span className="pill bmi_normal">{t('upNext')}</span>}</h3>
        {routines[tab] && <button className="link" onClick={() => resetRoutine(tab)}>{t('reset')}</button>}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <div className="plist">{order.map((id, i) => <Row key={id} id={id} idx={i} />)}</div>
        </SortableContext>
      </DndContext>
      {toast && <div className="toast"><Icon n="check" s={16} />{t('saved')}</div>}
    </div>
  );
}
