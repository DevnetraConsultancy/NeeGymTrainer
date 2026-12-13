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
  leg_press: <>{Base(8, 92)}{F('M38 86 L86 34')}{F('M86 34 V86')}{F('M22 72 V86')}{F('M10 62 V86')}{Pad(14, 66, 22, 6)}{Pad(10, 42, 7, 28, 3, [-58, 13, 56])}{Pad(56, 40, 6, 26, 2, [-45, 59, 53])}{M('M60 56 L72 44', 4)}{Plate(70, 46, 8)}{M('M22 66 H32', 2.6)}</>,
  leg_extension: <>{Base(8, 86)}{Stack(10, 46, 36)}{F('M24 86 V30')}{Pad(30, 28, 7, 32)}{Pad(34, 58, 30, 7)}{F('M48 65 V86')}{M('M62 60 L68 79', 3)}<circle className="ma-p" cx="69" cy="81" r="5" /></>,
  leg_curl: <>{Base(8, 90)}{F('M38 86 V16')}{F('M38 18 H60')}{F('M60 18 V50')}<circle className="ma-hole" cx="49" cy="19" r="2.6" />{Stack(44, 56, 28)}{F('M24 56 L20 86')}{F('M66 56 L70 86')}{Pad(16, 48, 32, 6, 2.5, [6, 32, 51])}{Pad(46, 48, 24, 6, 2.5, [-6, 58, 51])}{F('M18 56 L12 64')}{M('M12 64 H20', 3)}<circle className="ma-f" cx="74" cy="52" r="3" />{M('M74 52 L86 50', 3.2)}<circle className="ma-p" cx="87" cy="45" r="5" /></>,
  calf_raise: <>{Base(10, 90)}{F('M66 86 V12')}{F('M60 86 V12')}{F('M58 14 H68')}{Stack(72, 46, 36)}{F('M60 30 H40')}{Pad(30, 26, 14, 7)}{M('M50 30 V40', 3)}{Pad(30, 78, 24, 8)}</>,
  hack_squat: <>{Base(8, 92)}{F('M14 38 L78 74')}{F('M16 40 V86')}{F('M74 72 V86')}{Pad(22, 42, 44, 7, 3, [29, 44, 45])}{Pad(18, 30, 7, 11, 2, [29, 21, 35])}{M('M30 36 L34 28', 3)}{Plate(36, 54, 7)}{Pad(82, 56, 5, 24, 2, [24, 84, 68])}{F('M86 80 V86')}</>,
  dumbbells: <>{Base(12, 88)}{F('M16 86 L22 44')}{F('M84 86 L78 44')}{F('M20 52 H80')}{F('M18 68 H82')}
    {[28, 44, 60, 74].map((x) => <g key={'u' + x}><rect className="ma-p" x={x - 5} y={44} width={4} height={9} rx="1.4" /><rect className="ma-p" x={x + 2} y={44} width={4} height={9} rx="1.4" />{M(`M${x - 2} 48.5 H${x + 3}`, 1.6)}</g>)}
    {[26, 42, 58, 74].map((x) => <g key={'d' + x}><rect className="ma-a" x={x - 6} y={59} width={5} height={10} rx="1.6" /><rect className="ma-a" x={x + 2} y={59} width={5} height={10} rx="1.6" />{M(`M${x - 2} 64 H${x + 3}`, 1.6)}</g>)}</>,
  lat_pulldown: <>{Base(8, 90)}{Stack(10, 46, 36)}{F('M24 86 V12')}{F('M24 14 H70')}{C('M66 15 V38')}{M('M46 40 Q66 34 86 40', 3.6)}{Pad(50, 64, 24, 6)}{F('M62 70 V86')}<circle className="ma-p" cx="70" cy="56" r="5" />{M('M62 64 L68 58', 2)}</>,
  assisted_pullup: <>{Base(8, 90)}{Stack(10, 46, 36)}{F('M26 86 V10')}{F('M26 14 H66')}{M('M58 14 V22 M66 14 V22', 3.4)}{F('M26 64 L44 62')}{Pad(42, 58, 26, 6)}{Pad(34, 74, 16, 4, 1.5)}{F('M26 76 L36 76', 3)}</>,
  tbar_row: <>{Base(8, 92)}{F('M52 86 L44 56')}{Pad(30, 30, 10, 34, 3, [42, 35, 47])}{Pad(14, 79, 22, 5)}{M('M24 84 L80 62', 3.4)}{Plate(82, 61, 10)}{M('M58 70 V60 M64 68 V58', 3)}</>,
  pec_deck: <>{Base(14, 86)}{Pad(42, 24, 16, 36, 3)}{Pad(37, 62, 26, 6)}{F('M50 68 V86')}{F('M50 18 V24')}{M('M50 18 Q70 14 78 28', 3.6)}{M('M50 18 Q30 14 22 28', 3.6)}{M('M78 28 V44 M22 28 V44', 4)}<rect className="ma-a" x="45" y="76" width="10" height="7" rx="1.5" /></>,
  shoulder_press: <>{Base(10, 90)}{Pad(36, 62, 24, 6)}{F('M48 68 V86')}{Pad(28, 24, 8, 40, 3, [-8, 32, 44])}{F('M14 86 L16 60')}{F('M16 60 L40 60')}{M('M16 60 L58 22', 3.6)}{M('M58 16 V28', 4)}{Plate(38, 40, 8)}</>,
  cable_station: <>{Base(14, 86)}<rect className="ma-s" x="40" y="12" width="20" height="74" rx="2" />{F('M38 86 V10')}{F('M62 86 V10')}{F('M36 10 H64')}{M('M40 20 L22 56 M60 20 L78 56', 3.4)}<circle className="ma-a" cx="22" cy="58" r="4" /><circle className="ma-a" cx="78" cy="58" r="4" />{C('M22 62 L30 78')}</>,
  smith: <>{Base(8, 92)}{F('M20 86 V10')}{F('M80 86 V10')}{F('M18 12 H82')}{M('M12 40 H88', 3.4)}{Plate(14, 40, 7)}{Plate(86, 40, 7)}{Pad(40, 78, 20, 6, 1.5)}</>,
  pendulum: <>{Base(8, 92)}{F('M14 86 L22 14')}{F('M22 16 H52')}<circle className="ma-hole" cx="48" cy="17" r="2.6" />{M('M48 17 L62 54', 3.4)}{Pad(54, 36, 8, 30, 3, [-20, 58, 51])}{Pad(52, 30, 14, 5, 2, [-20, 59, 32])}{Plate(40, 34, 8)}{Pad(58, 78, 28, 5, 2, [-14, 72, 80])}</>,
  incline_press: <>{Base(10, 90)}{F('M16 86 V12')}{F('M16 14 H34')}<circle className="ma-hole" cx="30" cy="14" r="2.6" />{M('M30 14 L66 40', 3.4)}{M('M66 34 V46', 4)}{Plate(40, 22, 8)}{Pad(30, 28, 8, 36, 3, [-28, 34, 46])}{Pad(36, 62, 26, 6)}{F('M48 68 V86')}</>,
  hip_adductor: <>{Base(10, 90)}{Stack(12, 46, 36)}{F('M26 86 V30')}{Pad(32, 24, 8, 34, 3, [-10, 36, 41])}{Pad(36, 58, 30, 7)}{F('M50 65 V86')}{M('M66 62 L80 44 M66 62 L84 56', 3)}<circle className="ma-p" cx="81" cy="42" r="5" /><circle className="ma-p" cx="85" cy="56" r="5" /></>,
  back_ext: <>{Base(10, 90)}{F('M16 86 L66 40')}{F('M62 86 V46')}{Pad(54, 30, 10, 24, 3, [-48, 59, 42])}<circle className="ma-p" cx="28" cy="72" r="5" />{Pad(18, 80, 18, 4, 1.5)}</>,
  preacher: <>{Base(10, 90)}{Pad(14, 60, 26, 6)}{F('M27 66 V86')}{Pad(44, 34, 9, 28, 3, [-40, 48, 48])}{F('M56 86 V50')}{M('M54 46 L70 34', 3)}<circle className="ma-f" cx="54" cy="46" r="3" />{M('M68 30 V38', 4)}{F('M78 86 V20')}{Stack(80, 46, 36)}</>,
  floor: <>{Base(10, 90)}{Pad(14, 74, 66, 9, 4.5)}<circle className="ma-p" cx="82" cy="72" r="8" /><circle className="ma-hole" cx="82" cy="72" r="3" />{M('M30 66 H44', 2.6)}<rect className="ma-a" x="26" y="61" width="5" height="10" rx="1.5" /><rect className="ma-a" x="43" y="61" width="5" height="10" rx="1.5" /></>,
  flat_bench: <>{Base(8, 92)}{Pad(20, 60, 56, 7)}{F('M28 67 V86')}{F('M68 67 V86')}{F('M18 86 V30')}{M('M18 34 H24', 3)}{M('M4 34 H34', 2.4)}{Plate(8, 34, 8)}</>,
  decline_bench: <>{Base(8, 92)}{Pad(16, 54, 50, 7, 3, [14, 40, 58])}{Pad(62, 46, 18, 6, 2.5, [-34, 70, 50])}<circle className="ma-p" cx="84" cy="56" r="5" />{F('M36 62 V86')}{F('M70 56 V86')}{F('M12 86 V20')}{F('M12 22 H30')}{M('M28 22 L44 50', 3.4)}{Plate(30, 30, 8)}</>,
  // Barbell / EZ rack (Jerai sticker 432): an A-frame stand holding a straight barbell on top and an EZ bar below.
  barbell: <>{Base(10, 90)}{F('M30 86 L40 30')}{F('M70 86 L60 30')}{F('M34 60 H66')}{M('M10 30 H90', 2.6)}{Plate(16, 30, 9)}{Plate(84, 30, 9)}{M('M18 52 L26 52 L32 48 L38 52 L62 52 L68 48 L74 52 L82 52', 2.4)}<rect className="ma-a" x="12" y="47" width="5" height="10" rx="1.6" /><rect className="ma-a" x="83" y="47" width="5" height="10" rx="1.6" /></>,
  half_rack: <>{Base(8, 92)}{F('M30 86 V8')}{F('M70 86 V8')}{F('M28 10 H72')}{F('M44 86 V20')}{F('M84 86 V20')}{M('M26 60 H88', 2.6)}{M('M12 36 H88', 2.6)}{Plate(14, 36, 9)}{Plate(86, 36, 9)}</>,
  hip_thrust: <>{Base(8, 92)}{Pad(12, 48, 16, 8)}{F('M20 56 V86')}{F('M10 86 V40')}{M('M10 40 L56 52', 3.4)}<circle className="ma-p" cx="56" cy="54" r="6" />{Plate(28, 45, 8)}{Pad(62, 80, 24, 5, 1.5)}</>,
  belt_squat: <>{Base(8, 92)}{Pad(34, 70, 30, 8)}{F('M12 86 V72')}{M('M12 74 L52 80', 3.4)}{C('M52 80 V48')}{Plate(30, 80, 7)}{F('M86 86 L76 40')}{M('M72 40 H82', 3.6)}</>,
  low_row: <>{Base(8, 92)}{Pad(16, 58, 26, 6)}{F('M29 64 V86')}{Pad(46, 30, 8, 26, 3, [10, 50, 43])}{F('M84 86 V14')}{F('M84 16 H66')}<circle className="ma-hole" cx="68" cy="16" r="2.6" />{M('M68 16 L58 62', 3.4)}{M('M54 62 H62', 4)}{Plate(64, 36, 8)}{Pad(48, 78, 14, 5, 1.5, [-20, 55, 80])}</>,
  ab_machine: <>{Base(8, 92)}{F('M14 86 V14')}{Stack(18, 46, 36)}{Pad(34, 22, 8, 36, 3, [-8, 38, 40])}{Pad(38, 58, 26, 6)}{F('M50 64 V86')}{M('M44 34 H62', 3.4)}{Pad(56, 30, 14, 5, 2)}<circle className="ma-p" cx="70" cy="80" r="4.5" /></>,
};

export const hasArt = (id) => !!ART[id];
export function MachineArt({ id, size = 56, className = '' }) {
  const art = ART[id]; if (!art) return null;
  return <svg className={'ma ' + className} viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={id}>{art}</svg>;
}
