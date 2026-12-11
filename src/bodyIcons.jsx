import React, { useId } from 'react';

// Body-part icons for On Focus tiles. One style: 1.6px round outline + the trained area filled with a
// top-left-to-bottom-right gradient (light to dark), so each part reads as shaded / 3D. Color = currentColor.
// Heart-pulse and biceps outlines are from Lucide (ISC license, lucide.dev); the rest are drawn for NeeAtGym.
const TORSO = 'M8.5 7.5h7l3.2 1.2c.8.3 1.3 1 1.3 1.9l-.5 6.4-1.6-.1-.4-5.4-.5 9.5H7l-.5-9.5-.4 5.4-1.6.1-.5-6.4c0-.9.5-1.6 1.3-1.9z';
const HEAD = <circle cx="12" cy="4.2" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.6" />;
const PECS = 'M7.4 9.5c1.5-.6 3.3-.5 4.2.4v2.6c-1.3.7-3 .7-4.2-.1zM16.6 9.5c-1.5-.6-3.3-.5-4.2.4v2.6c1.3.7 3 .7 4.2-.1z';
const ABS = 'M9.8 13.4h1.8v1.6H9.8zM12.4 13.4h1.8v1.6h-1.8zM9.8 15.5h1.8v1.6H9.8zM12.4 15.5h1.8v1.6h-1.8zM9.9 17.6h1.7v1.8H9.9zM12.4 17.6h1.7v1.8h-1.7z';
const DELTS = 'M5.5 8.9 8.6 7.6v3.6l-2.5 1.1-1.1-.1.1-2.5zM18.5 8.9 15.4 7.6v3.6l2.5 1.1 1.1-.1-.1-2.5z';
const LATS = 'M7.6 9 12 10.3 16.4 9l-1.3 7.8L12 19.6l-3.1-2.8z';
const UPPER = 'M8.5 7.5h7l3.2 1.2c.8.3 1.3 1 1.3 1.9l-.5 6.4-1.6-.1-.4-5.4-.2 3.8H7.7l-.2-3.8-.4 5.4-1.6.1-.5-6.4c0-.9.5-1.6 1.3-1.9z';
const LOWER = 'M7 3h10l.7 6.2-1.5 11.8h-3.1l-.7-9.4h-.8l-.7 9.4H7.8L6.3 9.2z';
const LEG = 'M8.6 2h6.2l-.5 7.3c-.1 1.4.2 2.4.7 3.5l1 4.4c.3 1.2.2 2.2-.2 3.1l2 .8c.7.3 1 .9 1 .9h-7.5l.4-2.4c.2-1 0-2-.4-3.3l-1.1-4.5C9.7 10.9 9 9.9 9 8.5z';

export function BodyIcon({ n, s = 22 }) {
  const id = 'bi' + useId().replace(/[^a-z0-9]/gi, '');
  const fill = `url(#${id})`;
  const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const area = (d) => <path d={d} fill={fill} />;
  const body = {
    cardio: <><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.1 3 5.5l7 7z" fill={fill} {...{ stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }} /><path d="M3.2 12h6.3l.5-1 2 4.5 2-7 1.5 3.5h5.3" {...line} stroke="var(--pulse, currentColor)" /></>,
    chest: <>{HEAD}<path d={TORSO} {...line} />{area(PECS)}</>,
    back: <>{HEAD}<path d={TORSO} {...line} />{area(LATS)}<path d="M12 10.4v9" {...line} strokeWidth={1.2} opacity={0.7} /></>,
    shoulders: <>{HEAD}<path d={TORSO} {...line} />{area(DELTS)}</>,
    core: <>{HEAD}<path d={TORSO} {...line} />{area(ABS)}</>,
    upper: <>{HEAD}{area(UPPER)}<path d={TORSO} {...line} /></>,
    lower: <>{area(LOWER)}<path d={LOWER} {...line} /></>,
    legs: <>{area(LEG)}<path d={LEG} {...line} /><path d="M10.4 12.4c.9.5 2 .6 3 .2" {...line} strokeWidth={1.2} opacity={0.75} /></>,
    arms: <><path d="M12.4 13A5 5 0 0 1 22 15c0 3.9-4 7-9 7-4.1 0-8.2-.8-10.4-2.5-.4-.3-.6-.8-.6-1.3C2.1 12.7 2.6 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.1 0-1.6-.4-2-1z" fill={fill} {...{ stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }} /><path d="M15 14a5 5 0 0 0-7.6 2M10 6.8C8 8 9.5 13 8 15" {...line} /></>,
  }[n];
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.95" /><stop offset="1" stopColor="currentColor" stopOpacity="0.35" /></linearGradient></defs>
      {body}
    </svg>
  );
}
