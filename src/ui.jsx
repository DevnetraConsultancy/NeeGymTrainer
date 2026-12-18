import React, { useEffect, useRef, useState } from 'react';
import { useApp } from './store.jsx';
import { num } from './i18n.js';
import { MachineArt, hasArt } from './machines.jsx';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' };
const paths = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h5v-6h4v6h5V9.5" /></>,
  plan: <><rect x="4" y="3.5" width="16" height="17" rx="3" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  dumbbell: <><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" /></>,
  chart: <><path d="M4 20V4" /><path d="M4 20h16" /><path d="m7 15 4-4 3 3 5-6" /></>,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  back: <path d="M15 5l-7 7 7 7" />, close: <path d="M6 6l12 12M18 6 6 18" />, play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" />, pause: <><path d="M8 5v14M16 5v14" /></>,
  plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />, check: <path d="m5 12.5 4.5 4.5L19 7.5" />, grip: <><circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none" /></>, next: <path d="m9 6 6 6-6 6" />, book: <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>, flame: <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2-4.6.3 1.6 1 2.6 2 3.1C11 9 11 6 12 3Z" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>, rotate: <><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v5h-5" /></>, skip: <path d="M6 5.5 15 12l-9 6.5zM18 5.5v13" />,
  sound: <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></>, globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" /></>,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />, logout: <><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M9 8l-4 4 4 4M5 12h10" /></>, user: <><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h10" />, shield: <path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />, heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />, down: <path d="M12 5v14M6 13l6 6 6-6" />, core: <><rect x="7" y="4" width="10" height="16" rx="4" /><path d="M7 10h10M7 14h10M12 4v16" /></>,
  arm: <path d="M5 18c2-1 3-3 3-6l2-5c.5-1.5 2.5-1.5 3 0l.5 2c2 0 4 1.5 4.5 4l.5 3c-3 1.5-9 2.5-13.5 2Z" />, leg: <path d="M10 3v7l-2 9h3l2-7 1 7h3l-1-9V3" />, chest: <path d="M4 9c2-3 6-3 8-1 2-2 6-2 8 1v4c-2 3-6 3-8 1-2 2-6 2-8-1z" />,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="12.5" r="3.4" /></>, trash: <><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></>,
  google: <><path d="M20 12.2c0-.6-.1-1.2-.2-1.7H12v3.3h4.5a3.9 3.9 0 0 1-1.7 2.5" /><path d="M12 20a8 8 0 1 1 5.3-14" /></>,
  body: <><circle cx="12" cy="4.6" r="2" /><path d="M6 8.5c4 1.2 8 1.2 12 0M12 9.3v5.2M9.6 21l1.2-6.5h2.4l1.2 6.5M8.4 8.9 7.2 14M15.6 8.9l1.2 5.1" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8h.01" /></>, bolt: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />, pen: <path d="M17.2 3.8a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4zM15 6l3 3" />, trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" /></>,
};
export const Icon = ({ n, s = 22, ...r }) => <svg width={s} height={s} viewBox="0 0 24 24" {...P} {...r}>{paths[n]}</svg>;

// Round profile photo: the uploaded photo, else the Google photo, else the first letter of the name.
export function Avatar({ className = '', onClick, label }) {
  const { profile, photo } = useApp(); const [bad, setBad] = useState(null);
  const letter = (profile?.name || '?').trim().charAt(0).toUpperCase();
  const inner = photo && bad !== photo ? <img src={photo} alt="" referrerPolicy="no-referrer" draggable="false" onError={() => setBad(photo)} /> : letter;
  const cls = 'avatar' + (photo && bad !== photo ? ' has-img' : '') + (className ? ' ' + className : '');
  return onClick ? <button className={cls} onClick={onClick} aria-label={label}>{inner}</button> : <span className={cls}>{inner}</span>;
}

export const COPYRIGHT = `© ${new Date().getFullYear()} Devnetra Consultancy`;
export function Logo({ s = 34 }) {
  return <img className="logo" src="/logo.svg" width={s} height={s} alt="NeeAtGym" draggable="false" />;
}

export function Viewer3D({ anim, group, height = 300, interactive = true, className = '', muscles = null }) {
  const ref = useRef(null); const { theme, t, lang } = useApp(); const [paused, setPaused] = useState(() => !!interactive && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches); const v = useRef(null); const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false); const [tip, setTip] = useState(false);
  useEffect(() => { if (!tip) return; const id = setTimeout(() => setTip(false), 4000); return () => clearTimeout(id); }, [tip]);
  useEffect(() => {
    let alive = true; setFailed(false);
    import('./three/viewer.js').then(({ createViewer }) => {
      if (!alive || !ref.current) return;
      v.current = createViewer(ref.current, anim, { theme, interactive, group, muscles, lang, paused }); setReady(true);
    }).catch(() => { if (alive) setFailed(true); }); // no WebGL, or the 3D file could not download
    return () => { alive = false; v.current && v.current.dispose(); v.current = null; setReady(false); };
  }, [anim, group, theme, interactive, lang, muscles && muscles.primary.join(), muscles && muscles.secondary.join()]);
  useEffect(() => { v.current && v.current.setPaused(paused); }, [paused]);
  if (failed) return <div className={'viewer ' + className} style={{ height }}><div className="viewer-skel"><Icon n="info" s={20} /><span className="muted tiny">{t('no3d')}</span></div></div>;
  return (
    <div className={'viewer ' + className} style={{ height }}>
      <div ref={ref} className="viewer-canvas" />
      {!ready && <div className="viewer-skel"><div className="spin" /></div>}
      {muscles && <div className="viewer-legend"><span><i className="dot big" />{t('loadMain')}</span><span><i className="dot" />{t('loadHelp')}</span></div>}
      {interactive && <button className={'viewer-info' + (tip ? ' on' : '')} onClick={() => setTip((x) => !x)} aria-label={t('help3d')} aria-expanded={tip}><Icon n="info" s={16} /></button>}
      {interactive && tip && <div className="viewer-tip" role="status" onClick={() => setTip(false)}>{t('drag')}</div>}
      {interactive && <button className="viewer-play" onClick={() => setPaused((p) => !p)} aria-label={t(paused ? 'play' : 'pause')} aria-pressed={paused}><Icon n={paused ? 'play' : 'pause'} s={16} /></button>}
    </div>
  );
}

// Front and back body map. Primary muscles solid accent, helpers lighter.
const FRONT = {
  front_delts: [['e', 30, 45, 7, 7.5], ['e', 70, 45, 7, 7.5]], side_delts: [['e', 27.5, 47, 4.5, 7], ['e', 72.5, 47, 4.5, 7]],
  chest: [['p', 'M50 41 C44 40 37 41 35.5 46 C34.5 51 37 57 43 58 C47 58.5 50 56.5 50 54 Z'], ['p', 'M50 41 C56 40 63 41 64.5 46 C65.5 51 63 57 57 58 C53 58.5 50 56.5 50 54 Z']],
  biceps: [['e', 26, 62, 4.6, 9.5], ['e', 74, 62, 4.6, 9.5]], forearms: [['e', 22.5, 82, 4, 10.5], ['e', 77.5, 82, 4, 10.5]],
  abs: [['r', 43.5, 60, 13, 30, 4]], obliques: [['e', 38.5, 74, 3.6, 11], ['e', 61.5, 74, 3.6, 11]],
  quads: [['e', 42, 120, 7.2, 19], ['e', 58, 120, 7.2, 19]], adductors: [['e', 47.2, 114, 2.6, 11], ['e', 52.8, 114, 2.6, 11]], calves: [['e', 41.5, 160, 4.3, 13], ['e', 58.5, 160, 4.3, 13]],
};
const BACK = {
  traps: [['p', 'M50 33 L40 40 L44 52 L50 56 L56 52 L60 40 Z']], rear_delts: [['e', 30, 45, 7, 7.5], ['e', 70, 45, 7, 7.5]],
  lats: [['p', 'M43 50 C37 52 35 60 37 70 C40 77 45 80 49 81 L49 58 Z'], ['p', 'M57 50 C63 52 65 60 63 70 C60 77 55 80 51 81 L51 58 Z']],
  triceps: [['e', 26, 62, 4.6, 9.5], ['e', 74, 62, 4.6, 9.5]], forearms: [['e', 22.5, 82, 4, 10.5], ['e', 77.5, 82, 4, 10.5]],
  lower_back: [['r', 44.5, 79, 11, 13, 3]], glutes: [['e', 43.2, 100, 7.6, 7.8], ['e', 56.8, 100, 7.6, 7.8]],
  hamstrings: [['e', 42.5, 124, 6.8, 16.5], ['e', 57.5, 124, 6.8, 16.5]], calves: [['e', 42, 157, 5.5, 12], ['e', 58, 157, 5.5, 12]],
};
function Silhouette() {
  return (
    <g className="bm-base">
      <circle cx="50" cy="15" r="9" /><rect x="46" y="22" width="8" height="8" rx="3" />
      <path d="M33 34 Q50 28 67 34 L70 52 Q68 70 63 92 L37 92 Q32 70 30 52 Z" />
      <path d="M33 36 Q25 40 24 50 L20 92 Q20 97 23 97 Q26 97 26 92 L31 55 Z" /><path d="M67 36 Q75 40 76 50 L80 92 Q80 97 77 97 Q74 97 74 92 L69 55 Z" />
      <path d="M37 90 L49 92 L48 140 L46 176 Q45 182 40 181 Q37 180 38 174 L36 140 Z" /><path d="M63 90 L51 92 L52 140 L54 176 Q55 182 60 181 Q63 180 62 174 L64 140 Z" />
    </g>
  );
}
function Muscles({ set, primary, secondary }) {
  return Object.entries(set).map(([m, shapes]) => {
    const cls = primary.includes(m) ? 'bm-p' : secondary.includes(m) ? 'bm-s' : 'bm-n';
    return shapes.map((s, i) => {
      const k = m + i;
      if (s[0] === 'e') return <ellipse key={k} className={cls} cx={s[1]} cy={s[2]} rx={s[3]} ry={s[4]} />;
      if (s[0] === 'r') return <rect key={k} className={cls} x={s[1]} y={s[2]} width={s[3]} height={s[4]} rx={s[5]} />;
      return <path key={k} className={cls} d={s[1]} />;
    });
  });
}
export function BodyMap({ primary = [], secondary = [], h = 150 }) {
  return (
    <div className="bodymap">
      <svg viewBox="0 0 100 186" height={h}><Silhouette /><Muscles set={FRONT} primary={primary} secondary={secondary} /><path className="bm-line" d="M50 60v30M43.5 70h13M43.5 80h13" /></svg>
      <svg viewBox="0 0 100 186" height={h}><Silhouette /><Muscles set={BACK} primary={primary} secondary={secondary} /></svg>
    </div>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 999, unit, big }) {
  const { lang, t } = useApp();
  const fmt = (v) => num(Number.isInteger(v) ? v : v.toFixed(1), lang);
  return (
    <div className={'stepper' + (big ? ' big' : '')}>
      <button onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))} aria-label={t('less')}><Icon n="minus" /></button>
      <div className="stepper-val"><b>{fmt(value)}</b>{unit && <span>{unit}</span>}</div>
      <button onClick={() => onChange(Math.min(max, +(value + step).toFixed(2)))} aria-label={t('more')}><Icon n="plus" /></button>
    </div>
  );
}

export function Seg({ options, value, onChange }) {
  return <div className="seg">{options.map(([v, label]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>)}</div>;
}
export function Toggle({ on, onChange, label }) { return <button className={'toggle' + (on ? ' on' : '')} onClick={() => onChange(!on)} role="switch" aria-checked={on} aria-label={label}><i /></button>; }

export function Thumb({ ex, size = 56 }) {
  const { machineById } = useApp(); const m = machineById[ex.machine];
  if (hasArt(ex.machine)) { const px = typeof size === 'number' ? size : 128; return <div className="thumb thumb-art" style={{ width: size, height: size }}><MachineArt id={ex.machine} size={px * 0.92} /></div>; }
  if (m?.photo) return <img className="thumb" src={m.photo} alt="" style={{ width: size, height: size }} loading="lazy" />;
  return <div className="thumb thumb-ic" style={{ width: size, height: size }}><Icon n={ex.group === 'cardio' ? 'flame' : 'dumbbell'} s={size * 0.45} /></div>;
}

// Top bar: menu button, logo, profile. Everything else lives in the side menu (no bottom tab bar).
export function TopBar({ title }) {
  const { go, t, profile } = useApp(); const [open, setOpen] = useState(false);
  return (
    <>
      <header className="topbar">
        <button className="iconbtn" aria-label={t('menu')} onClick={() => setOpen(true)}><Icon n="menu" /></button>
        {title ? <span className="tb-title">{t(title)}</span> : <button className="wordmark" onClick={() => go('home')}><Logo s={28} /><span>Nee<i>At</i><b>Gym</b></span></button>}
        <span className="tb-spacer" aria-hidden="true" />
      </header>
      <Drawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Drawer({ open, onClose }) {
  const { route, go, t, profile, bmi, lang, signOut } = useApp(); const cur = route[0];
  useEffect(() => { if (!open) return; const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, onClose]);
  // 6 items (redesign 2026-12-18): Body map sits inside Library, Help and Privacy inside Settings, the month calendar inside My week
  const items = [['home', 'home', 'nav_home'], ['week', 'plan', 'nav_week'], ['library', 'dumbbell', 'nav_lib'], ['logs', 'chart', 'nav_progress'], ['profile', 'user', 'nav_profile'], ['settings', 'gear', 'nav_set']];
  const onOf = (r) => cur === r || (r === 'library' && (cur === 'ex' || cur === 'anatomy')) || (r === 'week' && (cur === 'plan' || cur === 'logday')) || (r === 'settings' && (cur === 'guide' || cur === 'health'));
  const to = (r) => { onClose(); go(r); };
  return (
    <div className={'drawer-wrap' + (open ? ' open' : '')} aria-hidden={!open}>
      <div className="drawer-dim" onClick={onClose} />
      <nav className="drawer">
        <button className="drawer-prof" onClick={() => to('profile')}>
          <Avatar />
          <span><b>{profile?.name}</b><small className="muted">{bmi ? `BMI ${num(bmi, lang)}` : ''}{profile?.goal ? ` · ${t('g_' + profile.goal)}` : ''}</small></span>
        </button>
        {items.map(([r, ic, l]) => (
          <button key={r} className={'mi' + (onOf(r) ? ' on' : '')} onClick={() => to(r)}><Icon n={ic} s={20} />{t(l)}</button>
        ))}
        <button className="mi danger-text" onClick={() => { onClose(); signOut(); }}><Icon n="logout" s={20} />{t('signOut')}</button>
        <span className="drawer-ver muted tiny">NeeAtGym · {COPYRIGHT}</span>
      </nav>
    </div>
  );
}

export function Sheet({ open, onClose, children, label }) {
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement; // focus moves into the sheet and returns when it closes
    box.current && box.current.focus();
    const key = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); back && back.focus && back.focus(); };
  }, [open]);
  if (!open) return null;
  return <div className="sheet-bg" onClick={onClose}><div className="sheet" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>{children}</div></div>;
}
