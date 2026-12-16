import React, { useRef, useState } from 'react';
import { DndContext, closestCenter, PointerSensor, TouchSensor, KeyboardSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useApp } from '../store.jsx';
import { Icon, Thumb, Sheet } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { conflicts, newConflicts, explain, buzz, insertStd, stdOrder } from '../order.js';

// My Own list editor (#/custom = new list, #/custom/<id> = edit one): name, add/remove exercises and
// ⋮ drag order on one screen. A new exercise goes to its standard place (order.js insertStd); every drag
// is checked by the same order rules as the list page (red + snap back when a move breaks one).
function ERow({ id, idx, flash, onRemove }) {
  const { exById, lang, t } = useApp(); const e = exById[id];
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : 'auto' };
  return (
    <div ref={setNodeRef} style={style} className={'prow' + (isDragging ? ' dragging' : '') + (flash ? ' flash-' + flash : '')}>
      <span className="pnum">{num(idx + 1, lang)}</span>
      <Thumb ex={e} size={36} />
      <div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div>
      <button className="iconbtn sm" onClick={() => onRemove(id)} aria-label={t('remove')}><Icon n="close" s={16} /></button>
      <button className="grip" {...attributes} {...listeners} aria-label={t('dragHint')}><Icon n="grip" /></button>
    </div>
  );
}

export default function Custom() {
  const { t, lang, cat, exById, routines, customLists, saveList, deleteList, go, route } = useApp();
  const lid = route[1] && customLists.some((l) => l.id === route[1]) ? route[1] : null;
  const [ids, setIds] = useState(() => (lid ? routines[lid] || [] : []).filter((id) => exById[id]));
  const [name, setName] = useState(() => (lid ? customLists.find((l) => l.id === lid)?.name : '') || '');
  const [adding, setAdding] = useState(!lid); const [grp, setGrp] = useState('all');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(null); const [flash, setFlash] = useState({}); const [ok, setOk] = useState(false);
  const nameRef = useRef(null); const [askDel, setAskDel] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const groups = ['all', ...Object.keys(GROUPS).filter((g) => g !== 'cooldown')];
  // Stretches are added at the end of every workout by themselves, so they are not offered here
  const pool = cat.exercises.filter((e) => !e.retired && e.group !== 'cooldown' && !ids.includes(e.id) && (grp === 'all' || e.group === grp));
  const bad = conflicts(ids, exById);
  const onEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const n = arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)); const b = newConflicts(ids, n, exById);
    if (b.length) { buzz([120, 60, 120]); setFlash({ [active.id]: 'red' }); setTimeout(() => setFlash({}), 950); setMsg(explain(b[0], exById, t, lang, MUSCLES)); return; }
    buzz(30); setIds(n); setMsg(null); setOk(false); setFlash({ [active.id]: 'green' }); setTimeout(() => setFlash({}), 950);
  };
  const save = async () => {
    if (!name.trim()) { nameRef.current?.focus(); setMsg(t('needName')); return; }
    setBusy(true);
    try { const id = await saveList(lid, name.trim(), ids); go('list/' + id); } catch { setMsg(t('error')); }
    setBusy(false);
  };
  return (
    <div className="page custom">
      <label className="name-card">
        <span className="name-lbl">{t('workoutName')}</span>
        <span className="name-row"><input ref={nameRef} className="name-in" placeholder={t('myWorkout')} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><Icon n="pen" s={18} /></span>
      </label>
      {!ids.length && <div className="empty-card"><span className="empty-ic"><Icon n="dumbbell" s={28} /></span><h3>{t('customTile')}</h3><p className="muted small">{t('emptyCustom')}</p><button className="btn btn-primary" onClick={() => setAdding(true)}><Icon n="plus" s={16} />{t('addEx')}</button></div>}
      {ids.length > 0 && <div className="row-between list-sub"><p className="tiny muted pick-note">{t('editNote')}</p>
        <button className="chip sm std-btn" onClick={() => { setIds(stdOrder(ids, exById)); setMsg(null); setOk(true); buzz(30); }}><Icon n="rotate" s={14} />{t('stdBtn')}</button></div>}
      {msg && <div className="banner bad"><Icon n="info" s={18} /><div>{msg}</div></div>}
      {ok && !msg && <div className="banner ok"><Icon n="check" s={18} /><div>{t('stdDone')}</div></div>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="plist">{ids.map((id, i) => <ERow key={id} id={id} idx={i} flash={flash[id] || (bad.some((c) => c.a === id) ? 'stay-red' : undefined)} onRemove={(x) => setIds(ids.filter((y) => y !== x))} />)}</div>
        </SortableContext>
      </DndContext>
      {ids.length > 0 && <button className="add-ex" onClick={() => setAdding(true)}><Icon n="plus" s={18} />{t('addEx')}</button>}
      {ids.length > 0 && <div className="sticky-actions">
        <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={busy} onClick={save}><Icon n="check" s={18} />{t('save')}</button>
      </div>}
      {lid && <button className="del-list" onClick={() => setAskDel(true)}><Icon n="trash" s={16} />{t('delList')}</button>}
      <Sheet open={askDel} onClose={() => setAskDel(false)}>
        <h3>{t('delQ').replace('{x}', name || t('myWorkout'))}</h3>
        <p className="muted small">{t('delSub')}</p>
        <div className="del-row"><button className="btn btn-ghost" onClick={() => setAskDel(false)}>{t('cancel')}</button><button className="btn btn-danger" onClick={async () => { setAskDel(false); await deleteList(lid); go('home'); }}><Icon n="trash" s={16} />{t('delYes')}</button></div>
      </Sheet>
      <Sheet open={adding} onClose={() => setAdding(false)}>
        <h3>{t('addEx')}</h3>
        <div className="chips scroll">{groups.map((g) => <button key={g} className={'chip sm' + (grp === g ? ' on' : '')} onClick={() => setGrp(g)}>{g === 'all' ? t('all') : pick(GROUPS[g], lang)}</button>)}</div>
        <div className="list add-list">
          {pool.map((e) => (
            <button key={e.id} className="li" onClick={() => { setIds(insertStd(ids, e.id, exById)); buzz(15); }}>
              <Thumb ex={e} size={40} /><div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div><Icon n="plus" s={18} />
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(false)}>{ids.length ? `${t('close')} · ${num(ids.length, lang)} ${t('exShort')}` : t('close')}</button>
      </Sheet>
    </div>
  );
}
