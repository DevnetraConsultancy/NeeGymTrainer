import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store.jsx';
import { Icon, Seg, Sheet } from '../ui.jsx';
import { pick } from '../i18n.js';
import { MUSCLES, BONES, BONE_FOOD, NUTRIENTS, GROW_ALL, REFS, REGIONS } from '../anatomy/data.js';

// ☰ "Body map": realistic 3D muscles + skeleton (BodyParts3D, CC BY 4.0). Turn, pinch-zoom, tap a pin,
// then (i) for what the muscle does, how to grow it, the app's exercises for it and the food it needs.
const other = (l) => (l === 'bn' ? 'en' : 'bn');
const DIR = { delt_side: 'x' };

export default function Anatomy() {
  const { lang, theme, exById, cat, go, t } = useApp();
  const box = useRef(null); const v = useRef(null);
  const [mode, setMode] = useState('muscle');
  const [sel, setSel] = useState(null);
  const [info, setInfo] = useState(false);
  const [names, setNames] = useState(false);
  const [state, setState] = useState('load'); // load | ok | fail

  const items = useMemo(() => [
    ...MUSCLES.map((m) => ({ ...m, layer: 'muscle', dir: DIR[m.id], label: pick(m.name, lang), short: pick(m.common, lang).split(/[,(:]/)[0].trim() })),
    ...BONES.map((b) => ({ ...b, layer: 'bone', label: pick(b.name, lang), short: pick(b.name, lang).split(' (')[0] })),
  ], [lang]);
  const byId = useMemo(() => Object.fromEntries(items.map((x) => [x.id, x])), [items]);

  useEffect(() => {
    let alive = true; setState('load');
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff5a36';
    import('../anatomy/viewer.js').then(({ createAnatomy }) => createAnatomy(box.current, {
      theme, accent, items, onPick: (id) => { setSel(id); },
    })).then((viewer) => {
      if (!alive) { viewer.dispose(); return; }
      v.current = viewer; setState('ok');
    }).catch(() => alive && setState('fail'));
    return () => { alive = false; v.current && v.current.dispose(); v.current = null; };
  }, [theme, items]);

  useEffect(() => { v.current && v.current.setMode(mode); }, [mode, state]);
  useEffect(() => { v.current && v.current.select(sel); }, [sel, state]);
  useEffect(() => { v.current && v.current.setNames(names); }, [names, state]);

  const cur = sel && byId[sel];
  const list = mode === 'muscle' ? MUSCLES : BONES;
  const groups = mode === 'muscle' ? Object.keys(REGIONS).map((r) => [r, list.filter((m) => m.region === r)]) : [[null, list]];
  const pickId = (id) => { setSel(id); box.current && box.current.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  return (
    <div className="page anat">
      <h1>{lang === 'bn' ? 'শরীরের পেশি ও হাড়' : 'Body map'}</h1>
      <p className="muted anat-sub">{lang === 'bn' ? 'ঘোরান, দুই আঙুলে জুম করুন। কোনো বিন্দুতে চাপুন, তারপর (i)।' : 'Turn it, pinch to zoom. Tap a dot, then (i).'}</p>
      <Seg value={mode} onChange={(m) => { setMode(m); setSel(null); }} options={[['muscle', lang === 'bn' ? 'পেশি' : 'Muscles'], ['bone', lang === 'bn' ? 'হাড়' : 'Skeleton']]} />

      <div className="viewer anat-stage" ref={box}>
        {state === 'load' && <div className="viewer-skel"><div className="spin" /></div>}
        {state === 'fail' && <div className="viewer-skel"><Icon n="info" s={20} /><span className="muted tiny">{lang === 'bn' ? '3D মডেল খোলা গেল না। নেট চেক করে আবার চেষ্টা করুন।' : 'Could not open the 3D model. Check the network and try again.'}</span></div>}
        <div className="anat-tools">
          <button onClick={() => v.current && v.current.view('f')}>{lang === 'bn' ? 'সামনে' : 'Front'}</button>
          <button onClick={() => v.current && v.current.view('b')}>{lang === 'bn' ? 'পেছনে' : 'Back'}</button>
          <button className={names ? 'on' : ''} onClick={() => setNames((x) => !x)} aria-pressed={names}>{lang === 'bn' ? 'নাম' : 'Names'}</button>
          <button onClick={() => { setSel(null); v.current && v.current.view('reset'); }} aria-label={t('resetView')}><Icon n="rotate" s={16} /></button>
        </div>
        {cur && (
          <div className="anat-card" role="status">
            <div>
              <b>{pick(cur.name, lang)}</b>
              <small>{pick(cur.name, other(lang))}{cur.common ? ` · ${pick(cur.common, lang)}` : ''}</small>
              {cur.missing && <small className="anat-miss">{lang === 'bn' ? 'এই 3D মডেলে এই পেশিটা নেই, বিন্দুটা শুধু জায়গা দেখায়।' : 'This 3D model has no mesh for it; the dot shows where it is.'}</small>}
            </div>
            <button className="anat-i" onClick={() => setInfo(true)} aria-label={lang === 'bn' ? 'বিস্তারিত' : 'Details'}><Icon n="info" s={22} /></button>
          </div>
        )}
      </div>

      {groups.map(([r, ms]) => (
        <section key={r || 'b'} className="anat-group">
          {r && <h3>{pick(REGIONS[r], lang)}</h3>}
          <div className="chips">{ms.map((m) => (
            <button key={m.id} className={'chip sm' + (sel === m.id ? ' on' : '')} onClick={() => pickId(m.id)}>{pick(m.common || m.name, lang).split(/[(:]/)[0].trim()}</button>
          ))}</div>
        </section>
      ))}

      <p className="tiny muted anat-credit">
        {lang === 'bn' ? '3D মডেল: ' : '3D model: '}<a href={REFS.bp3d.url} target="_blank" rel="noreferrer">BodyParts3D</a>, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>{lang === 'bn' ? ' (অ্যাপের জন্য ছোট ও রং করা)।' : ' (reduced and colored for the app).'}
      </p>

      <Sheet open={info && !!cur} onClose={() => setInfo(false)}>
        {cur && <Details it={cur} lang={lang} exById={exById} cat={cat} go={go} onClose={() => setInfo(false)} />}
      </Sheet>
    </div>
  );
}

function Refs({ ids, lang }) {
  return (
    <ul className="anat-refs">{[...new Set(ids)].map((k) => { const r = REFS[k]; if (!r) return null; const href = r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : r.url; return (
      <li key={k}><a href={href} target="_blank" rel="noreferrer">{r.t}{r.pmid ? ` · PMID ${r.pmid}` : ''}</a></li>
    ); })}</ul>
  );
}

function Details({ it, lang, exById, cat, go, onClose }) {
  const isBone = it.layer === 'bone';
  const exs = useMemo(() => {
    if (isBone) return [];
    const first = (it.best || []).map((id) => exById[id]).filter(Boolean);
    const have = new Set(first.map((e) => e.id));
    const more = it.app ? cat.exercises.filter((e) => e.primary && e.primary.includes(it.app) && !have.has(e.id)) : [];
    return [...first, ...more].slice(0, 8);
  }, [it, exById, cat, isBone]);
  const h = (en, bn) => (lang === 'bn' ? bn : en);
  return (
    <div className="anat-sheet">
      <div className="anat-sh-head">
        <div>
          <h2>{pick(it.name, lang)}</h2>
          <p className="muted">{pick(it.name, other(lang))}{it.common ? ` · ${pick(it.common, lang)}` : ''}</p>
        </div>
        <button className="iconbtn" onClick={onClose} aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}><Icon n="close" /></button>
      </div>

      <section><h3>{h('What it does', 'কী কাজ করে')}</h3><p>{pick(it.does, lang)}</p></section>

      {isBone ? (
        <section><h3>{h('Keep it strong', 'শক্ত রাখতে')}</h3><p>{pick(BONE_FOOD, lang)}</p></section>
      ) : (
        <>
          <section>
            <h3>{h('How to grow it', 'কীভাবে বাড়াবেন')}</h3>
            <ul>{it.tips.map((l) => <li key={l.en}><b>{pick(l, lang)}</b></li>)}
              {GROW_ALL.lines.map((l) => <li key={l.en}>{pick(l, lang)}</li>)}</ul>
          </section>
          {exs.length > 0 && (
            <section>
              <h3>{h('Exercises in this app', 'অ্যাপের এক্সারসাইজ')}</h3>
              <div className="chips">{exs.map((e) => (
                <button key={e.id} className="chip sm" onClick={() => { onClose(); go('ex/' + e.id); }}>{pick(e.name, lang)}<Icon n="next" s={14} /></button>
              ))}</div>
            </section>
          )}
        </>
      )}

      <section>
        <h3>{h('Food for muscles and bones', 'পেশি ও হাড়ের খাবার')}</h3>
        <p className="muted tiny">{h('The same for every muscle: no food grows one muscle only.', 'সব পেশির জন্য একই: কোনো খাবার শুধু একটা পেশি বাড়ায় না।')}</p>
        {NUTRIENTS.map((n) => (
          <details key={n.id} className="anat-nut">
            <summary>{pick(n.name, lang)}</summary>
            <dl>
              <dt>{h('Why', 'কেন')}</dt><dd>{pick(n.does, lang)}</dd>
              <dt>{h('How much', 'কতটা')}</dt><dd>{pick(n.amount, lang)}</dd>
              <dt>{h('Foods', 'খাবার')}</dt><dd>{pick(n.foods, lang)}</dd>
              <dt>{h('If too low', 'কম হলে')}</dt><dd>{pick(n.low, lang)}</dd>
            </dl>
          </details>
        ))}
        <p className="tiny muted">{h('Take supplements only after a blood test or a doctor\'s advice. Pain that stays: see a doctor.', 'সাপ্লিমেন্ট শুধু রক্ত পরীক্ষা বা ডাক্তারের পরামর্শে নিন। ব্যথা না সারলে ডাক্তার দেখান।')}</p>
      </section>

      <section>
        <h3>{h('Sources', 'সূত্র')}</h3>
        <Refs lang={lang} ids={[...(it.refs || []), ...(isBone ? [] : GROW_ALL.refs), ...NUTRIENTS.flatMap((n) => n.refs), 'bp3d']} />
      </section>
    </div>
  );
}
