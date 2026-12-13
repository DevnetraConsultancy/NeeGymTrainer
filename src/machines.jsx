import React from 'react';

// One consistent flat vector style for every machine: light frame, dark pads, orange weight parts.
// f = frame line, p = pad, a = accent (weights), m = metal line, c = cable
const F = (d, w = 4.2) => <path className="ma-f" d={d} strokeWidth={w} />;
const M = (d, w = 2.2) => <path className="ma-m" d={d} strokeWidth={w} />;
const C = (d) => <path className="ma-c" d={d} />;
const Pad = (x, y, w, h, r = 2.5, rot) => <rect className="ma-p" x={x} y={y} width={w} height={h} rx={r} transform={rot ? `rotate(${rot[0]} ${rot[1]} ${rot[2]})` : undefined} />;
const Stack = (x, y, h = 34, w = 9) => (
  <g>{Array.from({ length: 6 }, (_, i) => <rect key={i} className={i === 0 ? 'ma-a' : 'ma-s'} x={x} y={y + (i * h) / 6} width={w} height={h / 6 - 1.2} rx="1" />)}</g>
);
const Plate = (cx, cy, r = 8) => <g><circle className="ma-a" cx={cx} cy={cy} r={r} /><circle className="ma-hole" cx={cx} cy={cy} r={r * 0.28} /></g>;
const Base = (x1 = 12, x2 = 88) => <><ellipse className="ma-sh" cx="50" cy="90" rx="42" ry="3" />{F(`M${x1} 86 H${x2}`, 4.6)}</>;

const ART = {
  treadmill: <>{Base(14, 84)}{Pad(16, 76, 62, 6, 3)}{F('M16 82 H80')}{F('M78 80 L86 36')}{Pad(74, 26, 22, 9, 2.5, [-18, 85, 30])}{M('M70 46 L86 41', 3)}</>,
  spin_bike: <>{Base(18, 82)}{F('M30 86 L44 50')}{F('M44 52 L70 58')}{F('M72 86 L64 38')}<circle className="ma-p" cx="66" cy="70" r="13" /><circle className="ma-a" cx="66" cy="70" r="4" />{Pad(32, 45, 18, 5)}{M('M56 37 L76 34', 3.4)}{M('M46 68 L52 76', 2.4)}</>,
  leg_press: <>{Base(10, 90)}{F('M78 86 L72 18')}{F('M84 86 L76 16')}{M('M73 20 L66 62', 3.4)}{Pad(60, 52, 7, 28, 2, [-10, 63, 66])}{Plate(70, 42, 8)}{Pad(16, 60, 30, 7)}{F('M30 67 L30 86')}{Pad(8, 26, 8, 36, 3, [-30, 12, 44])}{F('M14 62 L12 86')}</>,
  leg_extension: <>{Base(8, 86)}{Stack(10, 46, 36)}{F('M24 86 V30')}{Pad(30, 28, 7, 32)}{Pad(34, 58, 30, 7)}{F('M48 65 V86')}{M('M62 60 L68 79', 3)}<circle className="ma-p" cx="69" cy="81" r="5" /></>,
  leg_curl: <>{Base(8, 86)}{Stack(10, 46, 36)}{F('M24 86 V30')}{Pad(30, 28, 7, 32)}{Pad(34, 58, 30, 7)}{F('M48 65 V86')}<rect className="ma-p" x="40" y="50" width="24" height="6" rx="3" />{M('M62 60 L58 80', 3)}<circle className="ma-p" cx="57" cy="82" r="5" /></>,
  calf_raise: <>{Base(10, 88)}{Stack(12, 40, 42)}{F('M28 86 V16')}{F('M28 20 H62')}{Pad(40, 32, 26, 7)}{M('M44 24 V32', 3)}{Pad(42, 77, 26, 8)}</>,
  hack_squat: <>{Base(10, 90)}{F('M20 86 L52 18')}{F('M28 86 L60 18')}{Pad(30, 30, 8, 38, 3, [25, 34, 49])}{Pad(44, 26, 12, 6, 2, [25, 50, 29])}{Pad(56, 78, 30, 5, 2, [-12, 71, 80])}{Plate(66, 30, 7)}</>,
  dumbbells: <>{Base(12, 88)}{F('M16 86 L22 44')}{F('M84 86 L78 44')}{F('M20 52 H80')}{F('M18 68 H82')}
    {[28, 44, 60, 74].map((x) => <g key={'u' + x}><rect className="ma-p" x={x - 5} y={44} width={4} height={9} rx="1.4" /><rect className="ma-p" x={x + 2} y={44} width={4} height={9} rx="1.4" />{M(`M${x - 2} 48.5 H${x + 3}`, 1.6)}</g>)}
    {[26, 42, 58, 74].map((x) => <g key={'d' + x}><rect className="ma-a" x={x - 6} y={59} width={5} height={10} rx="1.6" /><rect className="ma-a" x={x + 2} y={59} width={5} height={10} rx="1.6" />{M(`M${x - 2} 64 H${x + 3}`, 1.6)}</g>)}</>,
  lat_pulldown: <>{Base(8, 90)}{Stack(10, 46, 36)}{F('M24 86 V12')}{F('M24 14 H70')}{C('M66 15 V38')}{M('M46 40 Q66 34 86 40', 3.6)}{Pad(50, 64, 24, 6)}{F('M62 70 V86')}<circle className="ma-p" cx="70" cy="56" r="5" />{M('M62 64 L68 58', 2)}</>,
  assisted_pullup: <>{Base(8, 90)}{Stack(10, 46, 36)}{F('M26 86 V10')}{F('M26 14 H66')}{M('M58 14 V22 M66 14 V22', 3.4)}{F('M26 64 L44 62')}{Pad(42, 58, 26, 6)}{Pad(34, 74, 16, 4, 1.5)}{F('M26 76 L36 76', 3)}</>,
  tbar_row: <>{Base(8, 92)}{F('M52 86 L44 56')}{Pad(30, 30, 10, 34, 3, [42, 35, 47])}{Pad(14, 79, 22, 5)}{M('M24 84 L80 62', 3.4)}{Plate(82, 61, 10)}{M('M58 70 V60 M64 68 V58', 3)}</>,
  pec_deck: <>{Base(14, 86)}{Pad(42, 24, 16, 36, 3)}{Pad(37, 62, 26, 6)}{F('M50 68 V86')}{F('M50 18 V24')}{M('M50 18 Q70 14 78 28', 3.6)}{M('M50 18 Q30 14 22 28', 3.6)}{M('M78 28 V44 M22 28 V44', 4)}<rect className="ma-a" x="45" y="76" width="10" height="7" rx="1.5" /></>,
  shoulder_press: <>{Base(12, 88)}{Pad(28, 26, 8, 40, 3)}{Pad(32, 62, 26, 6)}{F('M44 68 V86')}{F('M26 86 V22')}{M('M26 22 L66 30', 3.6)}{M('M64 24 V38', 4)}{Plate(24, 22, 7)}</>,
  cable_station: <>{Base(10, 90)}{F('M18 86 V12')}{F('M82 86 V12')}{F('M18 14 H82')}<circle className="ma-a" cx="23" cy="34" r="4" /><circle className="ma-a" cx="77" cy="34" r="4" />{C('M24 37 L46 58 M76 37 L54 58')}{M('M44 58 H56', 3.6)}{Stack(14, 50, 32, 8)}{Stack(78, 50, 32, 8)}</>,
  smith: <>{Base(8, 92)}{F('M20 86 V10')}{F('M80 86 V10')}{F('M18 12 H82')}{M('M12 40 H88', 3.4)}{Plate(14, 40, 7)}{Plate(86, 40, 7)}{Pad(40, 78, 20, 6, 1.5)}</>,
  pendulum: <>{Base(8, 92)}{F('M14 86 L22 14')}{F('M22 16 H52')}<circle className="ma-hole" cx="48" cy="17" r="2.6" />{M('M48 17 L62 54', 3.4)}{Pad(54, 36, 8, 30, 3, [-20, 58, 51])}{Pad(52, 30, 14, 5, 2, [-20, 59, 32])}{Plate(40, 34, 8)}{Pad(58, 78, 28, 5, 2, [-14, 72, 80])}</>,
  incline_press: <>{Base(10, 90)}{F('M18 86 V18')}<circle className="ma-hole" cx="18" cy="20" r="2.6" />{M('M18 20 L62 32', 3.4)}{M('M62 26 V38', 4)}{Plate(13, 32, 8)}{Pad(28, 28, 9, 40, 3, [-40, 32, 48])}{Pad(38, 64, 26, 6)}{F('M50 70 V86')}</>,
  hip_adductor: <>{Base(10, 90)}{Stack(12, 46, 36)}{F('M26 86 V30')}{Pad(32, 24, 8, 34, 3, [-10, 36, 41])}{Pad(36, 58, 30, 7)}{F('M50 65 V86')}{M('M66 62 L80 44 M66 62 L84 56', 3)}<circle className="ma-p" cx="81" cy="42" r="5" /><circle className="ma-p" cx="85" cy="56" r="5" /></>,
  back_ext: <>{Base(10, 90)}{F('M16 86 L66 40')}{F('M62 86 V46')}{Pad(54, 30, 10, 24, 3, [-48, 59, 42])}<circle className="ma-p" cx="28" cy="72" r="5" />{Pad(18, 80, 18, 4, 1.5)}</>,
  preacher: <>{Base(10, 90)}{Pad(16, 58, 26, 6)}{F('M29 64 V86')}{F('M66 86 V54')}{Pad(56, 32, 10, 28, 3, [-45, 61, 46])}{M('M64 66 H86', 3.4)}<rect className="ma-a" x="62" y="61" width="5" height="10" rx="1.5" /><rect className="ma-a" x="83" y="61" width="5" height="10" rx="1.5" /></>,
  floor: <>{Base(10, 90)}{Pad(14, 74, 66, 9, 4.5)}<circle className="ma-p" cx="82" cy="72" r="8" /><circle className="ma-hole" cx="82" cy="72" r="3" />{M('M30 66 H44', 2.6)}<rect className="ma-a" x="26" y="61" width="5" height="10" rx="1.5" /><rect className="ma-a" x="43" y="61" width="5" height="10" rx="1.5" /></>,
};

export const hasArt = (id) => !!ART[id];
export function MachineArt({ id, size = 56, className = '' }) {
  const art = ART[id]; if (!art) return null;
  return <svg className={'ma ' + className} viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={id}>{art}</svg>;
}
