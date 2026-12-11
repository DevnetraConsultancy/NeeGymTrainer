import React, { useState } from 'react';

// Login hero: a cartoon muscle man doing dumbbell curls. His biceps pumps up at the top of each rep.
// Pure SVG + CSS (about 4 KB, no three.js, no WebGL), so it shows at once on a first visit and cannot fail.
// The motion lives in styles.css (.mm-*). One rep = 2.4 s. prefers-reduced-motion shows a still flex pose.
const LINES = {
  en: ['One more rep!', 'Biceps loading… 87%', 'Is this even heavy? 😏', 'Gains incoming 📈', 'Leg day? …next week 😅', 'Sweat now, shine later ✨'],
  bn: ['আরেকটা রেপ!', 'বাইসেপ লোড হচ্ছে… ৮৭%', 'এটা কি ভারী নাকি? 😏', 'গেইন আসছে 📈', 'লেগ ডে? …পরের সপ্তাহে 😅', 'আজকের ঘাম, কালকের গর্ব ✨'],
};
const BN = '০১২৩৪৫৬৭৮৯';
const n = (x, lang) => (lang === 'bn' ? String(x).replace(/\d/g, (d) => BN[d]) : String(x));

export default function MuscleMan({ lang = 'en' }) {
  const [rep, setRep] = useState(1);
  const [boost, setBoost] = useState(false);
  const lines = LINES[lang] || LINES.en;
  const onRep = (e) => { if (e.animationName === 'mm-curl') setRep((r) => (r >= 99 ? 1 : r + 1)); };
  const tap = () => { setBoost(true); setTimeout(() => setBoost(false), 1300); };
  return (
    <div className={'mm' + (boost ? ' boost' : '')} onClick={tap} onAnimationIteration={onRep} role="img" aria-label={lang === 'bn' ? 'একজন মাসলম্যান ডাম্বেল কার্ল করছে' : 'A muscle man doing dumbbell curls'}>
      <div className="mm-bubble" key={Math.floor((rep - 1) / 2)}>{boost ? (lang === 'bn' ? 'দেখলেন? 💪' : 'See that? 💪') : lines[Math.floor((rep - 1) / 2) % lines.length]}</div>
      <div className="mm-rep">{lang === 'bn' ? 'রেপ' : 'REP'} <b>{n(rep, lang)}</b></div>
      <svg viewBox="-14 0 254 262" className="mm-svg" aria-hidden="true">
        <defs>
          <radialGradient id="mmSkin" cx="40%" cy="30%" r="75%"><stop offset="0" stopColor="#ffd3ad" /><stop offset=".55" stopColor="#e9a373" /><stop offset="1" stopColor="#b8703f" /></radialGradient>
          <radialGradient id="mmMuscle" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#ffdcbc" /><stop offset=".6" stopColor="#eaa06c" /><stop offset="1" stopColor="#b5683a" /></radialGradient>
          <linearGradient id="mmAcc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--accent2)" /><stop offset="1" stopColor="var(--accent)" /></linearGradient>
          <linearGradient id="mmIron" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b7280" /><stop offset=".45" stopColor="#2b2f36" /><stop offset="1" stopColor="#111318" /></linearGradient>
        </defs>
        <ellipse className="mm-shadow" cx="120" cy="252" rx="62" ry="7" />

        {/* legs + shorts */}
        <path d="M97 196 L92 240 Q92 246 98 246 L112 246 L116 200 Z M143 196 L148 240 Q148 246 142 246 L128 246 L124 200 Z" fill="url(#mmSkin)" />
        <path d="M88 243 h28 q4 0 4 6 v3 h-34 q-2-9 2-9 Z M152 243 h-28 q-4 0-4 6 v3 h34 q2-9-2-9 Z" fill="#1d2027" />
        <path d="M92 172 L148 172 L154 212 L124 214 L120 200 L116 214 L86 212 Z" fill="url(#mmAcc)" />
        <path d="M92 178 h56" stroke="rgba(0,0,0,.25)" strokeWidth="3" />

        {/* left arm (his left, our right): hand on hip */}
        <path d="M164 104 Q186 118 184 142 Q182 160 160 170 L152 162 Q166 154 168 140 Q168 124 156 116 Z" fill="url(#mmSkin)" />
        <ellipse cx="174" cy="128" rx="10" ry="15" fill="url(#mmMuscle)" transform="rotate(-18 174 128)" />
        <circle cx="168" cy="102" r="17" fill="url(#mmMuscle)" />

        {/* torso */}
        <path d="M70 100 Q120 84 170 100 Q166 140 148 176 L92 176 Q74 140 70 100 Z" fill="url(#mmSkin)" />
        <path d="M84 104 Q102 98 118 104 Q120 124 104 128 Q86 128 84 104 Z M122 104 Q138 98 156 104 Q154 128 136 128 Q120 124 122 104 Z" fill="url(#mmMuscle)" className="mm-pecs" />
        <g fill="rgba(120,60,25,.28)">
          <rect x="106" y="134" width="12" height="10" rx="4" /><rect x="122" y="134" width="12" height="10" rx="4" />
          <rect x="106" y="148" width="12" height="10" rx="4" /><rect x="122" y="148" width="12" height="10" rx="4" />
          <rect x="107" y="162" width="11" height="9" rx="4" /><rect x="122" y="162" width="11" height="9" rx="4" />
        </g>

        {/* neck + head */}
        <path d="M104 74 L136 74 L142 96 Q120 102 98 96 Z" fill="url(#mmSkin)" />
        <g className="mm-head">
          <ellipse cx="120" cy="56" rx="25" ry="27" fill="url(#mmSkin)" />
          <path d="M95 46 Q96 26 120 26 Q144 26 145 46 Q140 36 120 36 Q100 36 95 46 Z" fill="#23180f" />
          <path d="M95 44 Q120 36 145 44 L145 51 Q120 43 95 51 Z" fill="url(#mmAcc)" />
          <path d="M146 46 l10 -6 l-2 10 Z" fill="var(--accent)" />
          <g className="mm-brows" stroke="#23180f" strokeWidth="3.2" strokeLinecap="round"><path d="M104 55 l9 -2" /><path d="M127 53 l9 2" /></g>
          <g className="mm-eyes" fill="#1a1410"><circle cx="109" cy="61" r="2.8" /><circle cx="131" cy="61" r="2.8" /></g>
          <ellipse className="mm-cheek" cx="102" cy="70" rx="5" ry="3" fill="#ff7b6b" />
          <ellipse className="mm-cheek" cx="138" cy="70" rx="5" ry="3" fill="#ff7b6b" />
          <path d="M108 70 Q120 82 132 70 Z" fill="#fff" stroke="#5a2a16" strokeWidth="2" strokeLinejoin="round" />
          <path className="mm-sweat" d="M146 58 q3 6 0 8 q-3 -2 0 -8 Z" fill="#7cc9ff" />
        </g>

        {/* right arm (his right, our left): curling the dumbbell. Forearm is drawn first so the pumped biceps stays in front. */}
        <g className="mm-forearm">
          <path d="M55 148 Q52 170 56 190 L70 190 Q74 170 72 148 Z" fill="url(#mmSkin)" />
          <circle cx="63" cy="193" r="8" fill="url(#mmSkin)" />
          <g className="mm-bell">
            <rect x="34" y="189" width="58" height="7" rx="3" fill="#8b93a1" />
            <rect x="26" y="178" width="12" height="29" rx="3" fill="url(#mmIron)" />
            <rect x="88" y="178" width="12" height="29" rx="3" fill="url(#mmIron)" />
            <rect x="20" y="182" width="7" height="21" rx="2" fill="url(#mmIron)" />
            <rect x="99" y="182" width="7" height="21" rx="2" fill="url(#mmIron)" />
            <text x="63" y="186" textAnchor="middle" className="mm-kg">20kg</text>
          </g>
          <circle cx="63" cy="193" r="7" fill="url(#mmSkin)" />
        </g>
        <path d="M74 100 Q58 108 56 128 L54 150 L72 152 L80 126 Z" fill="url(#mmSkin)" />
        <g className="mm-bicep">
          <ellipse cx="62" cy="128" rx="11" ry="16" fill="url(#mmMuscle)" />
          <path className="mm-vein" d="M58 118 q4 6 0 11 q-3 5 2 10" fill="none" stroke="#9c4f28" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <circle cx="72" cy="102" r="17" fill="url(#mmMuscle)" />
        <g className="mm-pop" fill="var(--accent)"><path d="M32 112 l-8 -4 M30 124 l-10 0 M33 136 l-8 4" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" /></g>
      </svg>
    </div>
  );
}
