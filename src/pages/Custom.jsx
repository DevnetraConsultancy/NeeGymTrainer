import React, { useMemo, useState } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Thumb, Sheet } from '../ui.jsx';
import { num, pick } from '../i18n.js';
import { GROUPS, MUSCLES } from '../catalog.js';
import { conflicts, explain, buzz } from '../order.js';

// The user's own workout: pick exercises and order them. The same safety rules as the Plan page
// (src/order.js: warm-up first, big lifts before small ones for the same muscle, core last) mark a bad order in red.
export default function Custom() {
  const { t, lang, cat, exById, routines, saveRoutine, prefs, setPrefs, go, setsOf } = useApp();
  const [ids, setIds] = useState(() => (routines.CUSTOM || []).filter((id) => exById[id]));
  const [name, setName] = useState(prefs.customName || '');
  const [adding, setAdding] = useState(false); const [grp, setGrp] = useState('all');
  const [busy, setBusy] = useState(false);
  const bad = useMemo(() => conflicts(ids, exById), [ids, exById]);
  const badIds = new Set(bad.map((c) => c.a));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= ids.length) return; const n = [...ids]; [n[i], n[j]] = [n[j], n[i]]; setIds(n); buzz(15); };
  const groups = ['all', ...Object.keys(GROUPS)];
  const pool = cat.exercises.filter((e) => !ids.includes(e.id) && (grp === 'all' || e.group === grp));
  const save = async (start) => {
    if (bad.length) { buzz([120, 60, 120]); return; }
    setBusy(true);
    try { await setPrefs({ customName: name.trim() }); await saveRoutine('CUSTOM', ids); start ? go('workout/CUSTOM') : go('home'); } catch { alert(t('error')); }
    setBusy(false);
  };
  const unit = (e) => (e.type === 'cardio' ? t('min') : e.type === 'time' ? t('sec') : t('reps'));
  return (
    <div className="page custom">
      <label className="name-card">
        <span className="name-lbl">{t('workoutName')}</span>
        <span className="name-row"><input className="name-in" placeholder={t('myWorkout')} value={name} onChange={(e) => setName(e.target.value)} maxLength={30} enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /><Icon n="pen" s={18} /></span>
      </label>
      {!ids.length && <div className="empty-card"><span className="empty-ic"><Icon n="dumbbell" s={28} /></span><h3>{t('customTile')}</h3><p className="muted small">{t('emptyCustom')}</p><button className="btn btn-primary" onClick={() => setAdding(true)}><Icon n="plus" s={16} />{t('addEx')}</button></div>}
      <div className="clist">
        {ids.map((id, i) => { const e = exById[id]; const c = bad.find((x) => x.a === id); return (
          <React.Fragment key={id}>
            <div className={'crow' + (badIds.has(id) ? ' bad' : '')}>
              <span className="pnum">{num(i + 1, lang)}</span>
              <Thumb ex={e} size={36} />
              <div className="li-main"><b>{pick(e.name, lang)}</b><span className="muted tiny">{e.group === 'cardio' || e.group === 'warmup' ? pick(GROUPS[e.group], lang) : `${num(setsOf(e), lang)} × ${num(e.rx.reps[0], lang)}–${num(e.rx.reps[1], lang)} ${unit(e)}`}</span></div>
              <button className="iconbtn sm" onClick={() => move(i, -1)} disabled={!i} aria-label="up"><Icon n="up" s={16} /></button>
              <button className="iconbtn sm" onClick={() => move(i, 1)} disabled={i === ids.length - 1} aria-label="down"><Icon n="down" s={16} /></button>
              <button className="iconbtn sm" onClick={() => setIds(ids.filter((x) => x !== id))} aria-label={t('remove')}><Icon n="close" s={16} /></button>
            </div>
            {c && <p className="cwarn"><Icon n="info" s={14} />{explain(c, exById, t, lang, MUSCLES)}</p>}
          </React.Fragment>
        ); })}
      </div>
      {ids.length > 0 && <button className="add-ex" onClick={() => setAdding(true)}><Icon n="plus" s={18} />{t('addEx')}</button>}
      {ids.length > 0 && <div className="row-gap sticky-actions">
        <button className="btn btn-ghost" disabled={busy || !ids.length} onClick={() => save(false)}>{t('savedOnly')}</button>
        <button className="btn btn-primary btn-lg" disabled={busy || !ids.length || bad.length > 0} onClick={() => save(true)}><Icon n="play" s={16} />{t('saveStart')}</button>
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
