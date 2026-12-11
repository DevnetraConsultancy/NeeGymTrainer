import React from 'react';

// Login background: a gym wall with a Lord Hanuman banner, faint wall text and two warm lights that
// flicker now and then. Pure SVG/CSS (no image download). To swap in a filmed loop later, pass
// `video="/anim/login-bg.mp4"` (muted, looping, plays inline); the wall stays as the poster/fallback.
const WALL_TXT = { en: ['NO EXCUSES', 'PUSH LIMITS', 'STAY STRONG'], bn: ['কোনো অজুহাত নয়', 'সীমা ছাড়িয়ে যাও', 'শক্ত থাকো'] };
const CAPTION = { en: 'STRENGTH · DEVOTION', bn: 'শক্তি · ভক্তি' };

function Hanuman() {
  // Stylised, respectful silhouette: crown, halo, broad shoulders, gada (mace) on the right shoulder, tail curling up
  const c = '#4a1204';
  return (
    <svg viewBox="0 0 200 260" className="gw-hanu" aria-hidden="true">
      <defs><radialGradient id="gwHalo"><stop offset="0" stopColor="#ffe08a" /><stop offset=".6" stopColor="#ffb02e" stopOpacity=".9" /><stop offset="1" stopColor="#ff8a00" stopOpacity="0" /></radialGradient></defs>
      <circle cx="100" cy="56" r="44" fill="url(#gwHalo)" />
      <g fill={c} stroke={c} strokeLinecap="round" strokeLinejoin="round">
        {/* tail */}
        <path d="M86 176 C40 196 14 150 30 112 C38 92 56 90 58 104" fill="none" strokeWidth="7" />
        {/* crown + head */}
        <path d="M86 50 L90 30 L96 40 L100 22 L104 40 L110 30 L114 50 Z" strokeWidth="2" />
        <ellipse cx="100" cy="62" rx="14" ry="16" stroke="none" />
        <path d="M94 76 h12 v10 h-12z" stroke="none" />
        {/* torso: wide chest, narrow waist */}
        <path d="M56 92 Q100 80 144 92 Q146 118 128 132 Q120 150 118 162 L82 162 Q80 150 72 132 Q54 118 56 92 Z" stroke="none" />
        {/* left arm: fist on the hip */}
        <path d="M60 98 L42 134" strokeWidth="17" fill="none" /><path d="M42 134 L72 156" strokeWidth="13" fill="none" />
        {/* right arm raised, holding the gada */}
        <path d="M140 98 L162 130" strokeWidth="17" fill="none" /><path d="M162 130 L150 94" strokeWidth="13" fill="none" />
        <path d="M146 112 L178 40" strokeWidth="6" fill="none" />
        <ellipse cx="181" cy="32" rx="15" ry="17" stroke="none" />
        <path d="M181 14 v-8" strokeWidth="4" fill="none" />
        {/* dhoti + legs in a strong stance */}
        <path d="M80 160 L120 160 L134 208 L66 208 Z" stroke="none" />
        <path d="M78 204 L70 248" strokeWidth="16" fill="none" /><path d="M122 204 L130 248" strokeWidth="16" fill="none" />
        <path d="M62 250 h16 M122 250 h16" strokeWidth="6" fill="none" />
      </g>
      {/* muscle lines in a lighter tone */}
      <g stroke="#e8701a" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".75">
        <path d="M100 96 v52" /><path d="M78 104 Q90 112 100 106 Q110 112 122 104" /><path d="M90 124 h20 M91 136 h18 M92 148 h16" />
        <path d="M46 124 q6 -6 10 2" /><path d="M156 122 q-6 -6 -10 2" />
      </g>
    </svg>
  );
}

export default function GymWall({ lang = 'en', video = null }) {
  const L = lang === 'bn' ? 'bn' : 'en';
  return (
    <div className="gymwall" aria-hidden="true">
      {video ? <video className="gw-video" src={video} autoPlay muted loop playsInline /> : <>
        <div className="gw-panels" />
        <div className="gw-noise" />
        <span className="gw-txt t1">{WALL_TXT[L][0]}</span>
        <span className="gw-txt t2">{WALL_TXT[L][1]}</span>
        <span className="gw-txt t3">{WALL_TXT[L][2]}</span>
        <div className="gw-banner"><i className="gw-rod" /><b>{CAPTION[L]}</b><Hanuman /></div>
        <i className="gw-lamp l1" /><i className="gw-lamp l2" />
        <i className="gw-light l1" /><i className="gw-light l2" />
        <div className="gw-floor" /><div className="gw-vig" />
      </>}
      <div className="gw-scrim" />
    </div>
  );
}
