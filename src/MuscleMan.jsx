import React, { useRef, useState } from 'react';

// NeeAtGym mascot on the login page: one strong arm curling a dumbbell (side view).
// The biceps shortens and peaks at the top of each rep. Press and hold = the arm curls up and flexes harder.
// Pure SVG + CSS (a few KB, no three.js, no WebGL), so it shows at once on a first visit and cannot fail.
// Motion lives in styles.css (.arm-*). prefers-reduced-motion shows a still flexed pose.
export default function MuscleMan({ lang = 'en' }) {
  const [hold, setHold] = useState(false);
  const t0 = useRef(0);
  const down = () => { t0.current = Date.now(); setHold(true); try { navigator.vibrate && navigator.vibrate(12); } catch { /* not supported */ } };
  const up = () => { const left = Math.max(0, 450 - (Date.now() - t0.current)); setTimeout(() => setHold(false), left); };
  return (
    <div className={'arm' + (hold ? ' hold' : '')} onPointerDown={down} onPointerUp={up} onPointerLeave={() => hold && up()} onPointerCancel={up}
      role="img" aria-label={lang === 'bn' ? 'ডাম্বেল কার্ল করা একটি পেশিবহুল হাত' : 'A strong arm curling a dumbbell'}>
      <div className="arm-glow" />
      <svg viewBox="0 14 350 228" className="arm-svg" aria-hidden="true">
        <defs>
          <linearGradient id="armSkin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e2a97c" /><stop offset=".45" stopColor="#b87a4d" /><stop offset="1" stopColor="#5e341b" />
          </linearGradient>
          <linearGradient id="armFore" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d79d70" /><stop offset=".5" stopColor="#a86b40" /><stop offset="1" stopColor="#5a321a" />
          </linearGradient>
          <radialGradient id="armBi" cx="45%" cy="25%" r="75%">
            <stop offset="0" stopColor="#f6cba3" /><stop offset=".4" stopColor="#d89b6b" /><stop offset=".85" stopColor="#9a5d34" /><stop offset="1" stopColor="#6e3f22" />
          </radialGradient>
          <radialGradient id="armPlate" cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#626875" /><stop offset=".45" stopColor="#2a2e35" /><stop offset="1" stopColor="#0c0e11" />
          </radialGradient>
          <linearGradient id="armFade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".2" stopColor="#fff" stopOpacity="1" /></linearGradient>
          <mask id="armMask" maskUnits="userSpaceOnUse" x="-40" y="-40" width="430" height="350"><rect x="-40" y="-40" width="430" height="350" fill="url(#armFade)" /></mask>
        </defs>
        <g mask="url(#armMask)">
          {/* forearm + dumbbell: curls up around the elbow */}
          <g className="arm-fore">
            <path d="M192 132 C238 128 278 140 292 150 L292 192 C268 200 228 206 196 204 Z" fill="url(#armFore)" />
            <path d="M206 148 C236 144 262 148 282 156" fill="none" stroke="rgba(255,225,195,.45)" strokeWidth="5" strokeLinecap="round" />
            <path d="M214 176 C240 178 262 176 284 172" fill="none" stroke="rgba(60,30,12,.35)" strokeWidth="1.6" strokeLinecap="round" />
            <g className="arm-bell">
              <circle cx="303" cy="170" r="40" fill="url(#armPlate)" />
              <circle cx="303" cy="170" r="40" fill="none" stroke="rgba(255,255,255,.16)" strokeWidth="1.5" />
              <circle cx="303" cy="170" r="28" fill="none" stroke="rgba(0,0,0,.5)" strokeWidth="3" />
              <circle cx="303" cy="170" r="27" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="1" />
            </g>
            <rect x="284" y="146" width="36" height="48" rx="15" fill="url(#armFore)" />
            <path d="M290 158 h24 M290 170 h24 M290 182 h24" stroke="rgba(50,25,10,.45)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          {/* upper arm, shoulder fades out to the left */}
          <path d="M-30 126 C40 118 120 126 200 138 C224 144 228 188 204 198 C140 208 60 212 -30 206 Z" fill="url(#armSkin)" />
          <path d="M40 198 C80 232 150 226 192 198 Z" fill="#5a321a" opacity=".85" />
          <ellipse cx="206" cy="168" rx="16" ry="26" fill="#8a5430" opacity=".6" />
          {/* biceps: grows on each rep */}
          <g className="arm-bi">
            <path d="M56 136 C78 76 172 82 198 144 C150 134 100 132 56 136 Z" fill="url(#armBi)" />
            <path className="arm-rim" d="M60 132 C82 80 168 84 194 140" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M92 108 C112 96 140 96 160 106" fill="none" stroke="rgba(255,236,215,.6)" strokeWidth="6" strokeLinecap="round" />
            <path className="arm-vein" d="M78 126 C96 116 112 122 130 112 C148 102 166 112 182 126" fill="none" stroke="#7a4425" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
      <div className="arm-hint">{lang === 'bn' ? 'চেপে ধরুন 💪' : 'Press & hold 💪'}</div>
    </div>
  );
}
