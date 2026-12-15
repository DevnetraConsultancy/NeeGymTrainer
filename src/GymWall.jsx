import React, { useEffect, useRef, useState } from 'react';

// Login background: the owner's gym video (Hanuman wall, couple doing curls), full page, muted, looping.
// 720p for small screens, 1080p for the rest; VP9 WebM first, H.264 MP4 for Safari. object-fit: cover keeps it
// sharp and undistorted at any size. Reduced motion (or no autoplay) = the still poster only.
// Width decides (the video is cropped to cover a tall phone anyway): phones get the small file, tablets and computers 1080p
const pickRes = () => (Math.min(window.innerWidth, window.innerHeight) * Math.min(2, window.devicePixelRatio || 1) > 1000 ? 1080 : 720);

export default function GymWall() {
  const v = useRef(null);
  const [still] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [res] = useState(pickRes);
  useEffect(() => { const el = v.current; if (el) { el.muted = true; el.play?.().catch(() => {}); } }, []);
  return (
    <div className="gymwall" aria-hidden="true">
      {still ? <img className="gw-video" src="/anim/login-poster.webp" alt="" />
        : <video ref={v} className="gw-video" poster="/anim/login-poster.webp" autoPlay muted loop playsInline preload="metadata" disablePictureInPicture>
          <source src={`/anim/login-${res}.webm`} type="video/webm" />
          <source src={`/anim/login-${res}.mp4`} type="video/mp4" />
        </video>}
      <div className="gw-scrim" />
    </div>
  );
}
