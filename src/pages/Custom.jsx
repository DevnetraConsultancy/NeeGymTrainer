import React, { useState } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Thumb, Sheet } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS } from '../catalog.js';
import { buzz } from '../order.js';

// The user's own workout, step 1: name it and pick the exercises. Step 2 is the same list page as
// Full body (src/pages/Plan.jsx PlanList): ⋮ drag to reorder, the order rules check each move, Start at the bottom.
export default function Custom() {
  const { t, lang, cat, exById, routines, saveRoutine, prefs, setPrefs, go } = useApp();
  const [ids, setIds] = useState(() => (routines.CUSTOM || []).filter((id) => exById[id]));
  const [name, setName] = useState(prefs.customName || '');
  const [adding, setAdding] = useState(false); const [grp, setGrp] = useState('all');
  const [busy, setBusy] = useState(false);
  const groups = ['all', ...Object.keys(GROUPS)];
  const pool = cat.exercises.filter((e) => !ids.includes(e.id) && (grp === 'all' || e.group === grp));
  const next = async () => {
    setBusy(true);
    try { await setPrefs({ customName: name.trim() }); await saveRoutine('CUSTOM', ids); go('list/CUSTOM'); } catch { alert(t('error')); }
    setBusy(false);
  };
  return (
    <div className="page custom">
      <label className="name-card">
        <span className="name-lbl">{t('workoutName')}</span>
        <span className="name-row"><input className="name-in" placeholder={t('myWorkout')} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><Icon n="pen" s={18} /></span>
      </label>
      {!ids.length && <div className="empty-card"><span className="empty-ic"><Icon n="dumbbell" s={28} /></span><h3>{t('customTile')}</h3><p className="muted small">{t('emptyCustom')}</p><button className="btn btn-primary" onClick={() => setAdding(true)}><Icon n="plus" s={16} />{t('addEx')}</button></div>}
      {ids.length > 0 && <p className="tiny muted pick-note">{t('pickNote')}</p>}
      <div className="clist">
        {ids.map((id, i) => { const e = exById[id]; return (
          <div key={id} className="crow">
            <span className="pnum">{num(i + 1, lang)}</span>
            <Thumb ex={e} size={36} />
            <div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div>
            <button className="iconbtn sm" onClick={() => setIds(ids.filter((x) => x !== id))} aria-label={t('remove')}><Icon n="close" s={16} /></button>
          </div>
        ); })}
      </div>
      {ids.length > 0 && <button className="add-ex" onClick={() => setAdding(true)}><Icon n="plus" s={18} />{t('addEx')}</button>}
      {ids.length > 0 && <div className="sticky-actions">
        <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={busy} onClick={next}>{t('nextOrder')}<Icon n="next" s={18} /></button>
      </div>}
      <Sheet open={adding} onClose={() => setAdding(false)}>
        <h3>{t('addEx')}</h3>
        <div className="chips scroll">{groups.map((g) => <button key={g} className={'chip sm' + (grp === g ? ' on' : '')} onClick={() => setGrp(g)}>{g === 'all' ? t('all') : pick(GROUPS[g], lang)}</button>)}</div>
        <div className="list add-list">
          {pool.map((e) => (
            <button key={e.id} className="li" onClick={() => { setIds([...ids, e.id]); buzz(15); }}>
              <Thumb ex={e} size={40} /><div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{pick(GROUPS[e.group], lang)}</span></div><Icon n="plus" s={18} />
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(false)}>{t('close')}</button>
      </Sheet>
    </div>
  );
}
