import React, { useEffect, useRef, useState } from 'react';
import { useApp } from './store.jsx';
import { Avatar, Icon, Sheet } from './ui.jsx';

// Profile photo: pick a file, crop it to a circle on the phone, shrink it to 256x256 and save it.
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IN = 15 * 1024 * 1024; // the picked file (before shrinking)
const MAX_OUT = 90000; // characters of the saved data URL (about 65 KB); the DB allows up to 120000
const V = 260; // crop window size on screen, px
const OUT = 256; // saved photo size, px

function toDataUrl(img, z, x, y) {
  const c = document.createElement('canvas'); c.width = c.height = OUT;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, OUT, OUT);
  g.imageSmoothingQuality = 'high';
  const base = V / Math.min(img.naturalWidth, img.naturalHeight), dw = img.naturalWidth * base * z, dh = img.naturalHeight * base * z, k = OUT / V;
  g.drawImage(img, (V / 2 + x - dw / 2) * k, (V / 2 + y - dh / 2) * k, dw * k, dh * k);
  // WebP where the browser can make it, else JPEG. Lower the quality until it is small enough.
  for (const type of ['image/webp', 'image/jpeg']) {
    for (let q = 0.86; q >= 0.4; q -= 0.12) {
      const u = c.toDataURL(type, q);
      if (!u.startsWith('data:' + type)) break; // this browser cannot make this type
      if (u.length <= MAX_OUT) return u;
    }
  }
  return null;
}

function Cropper({ src, onCancel, onSave, busy, t }) {
  const imgRef = useRef(null); const [nat, setNat] = useState(null);
  const [z, setZ] = useState(1); const [pos, setPos] = useState({ x: 0, y: 0 });
  const ptrs = useRef(new Map()); const pinch = useRef(null);
  const size = nat ? { w: nat.w * (V / Math.min(nat.w, nat.h)) * z, h: nat.h * (V / Math.min(nat.w, nat.h)) * z } : { w: V, h: V };
  // Keep the photo covering the whole circle
  const clamp = (p, zz = z) => { if (!nat) return p; const b = V / Math.min(nat.w, nat.h), mx = (nat.w * b * zz - V) / 2, my = (nat.h * b * zz - V) / 2; return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) }; };
  const zoomTo = (nz) => { nz = Math.max(1, Math.min(4, nz)); setZ(nz); setPos((p) => clamp(p, nz)); };
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z }; } };
  const move = (e) => {
    const prev = ptrs.current.get(e.pointerId); if (!prev) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 2 && pinch.current) { const [a, b] = [...ptrs.current.values()]; zoomTo(pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y) / (pinch.current.d || 1)); return; }
    setPos((p) => clamp({ x: p.x + e.clientX - prev.x, y: p.y + e.clientY - prev.y }));
  };
  const up = (e) => { ptrs.current.delete(e.pointerId); if (ptrs.current.size < 2) pinch.current = null; };
  return (
    <div className="crop-wrap">
      <h3>{t('photoCrop')}</h3>
      <div className="crop" style={{ width: V, height: V }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onWheel={(e) => zoomTo(z * (e.deltaY < 0 ? 1.08 : 0.93))}>
        <img ref={imgRef} src={src} alt="" draggable="false" onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          style={{ width: size.w, height: size.h, transform: `translate(-50%, -50%) translate(${pos.x}px, ${pos.y}px)` }} />
        <i className="crop-ring" />
      </div>
      <div className="crop-zoom"><Icon n="minus" s={16} /><input type="range" min="1" max="4" step="0.01" value={z} onChange={(e) => zoomTo(Number(e.target.value))} aria-label={t('photoZoom')} /><Icon n="plus" s={16} /></div>
      <p className="tiny muted center">{t('photoDrag')}</p>
      <div className="row-gap">
        <button className="btn btn-ghost" disabled={busy} onClick={onCancel}>{t('cancel')}</button>
        <button className="btn btn-primary" disabled={busy || !nat} onClick={() => onSave(toDataUrl(imgRef.current, z, pos.x, pos.y))}>{busy ? '…' : t('save')}</button>
      </div>
    </div>
  );
}

export function ProfilePhoto() {
  const { t, prefs, photo, googlePhoto, savePhoto, removePhoto } = useApp();
  const [open, setOpen] = useState(false); const [src, setSrc] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const fileRef = useRef(null);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const close = () => { if (busy) return; setOpen(false); setSrc(null); setErr(''); };
  const pick = (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; setErr('');
    if (!f) return;
    if (!TYPES.includes(f.type)) { setErr(t('photoType')); return; }
    if (f.size > MAX_IN) { setErr(t('photoBig')); return; }
    setSrc(URL.createObjectURL(f));
  };
  const run = async (fn) => { setBusy(true); setErr(''); try { await fn(); setBusy(false); setOpen(false); setSrc(null); } catch { setBusy(false); setErr(t('photoFail')); } };
  const onSave = (url) => { if (!url) { setErr(t('photoFail')); return; } run(() => savePhoto(url)); };
  const usingGoogle = !!googlePhoto && prefs.photo !== 'own' && prefs.photo !== 'none';
  return (
    <>
      <button className="avatar-edit" onClick={() => setOpen(true)} aria-label={t('photoChange')}>
        <Avatar className="lg" /><span className="avatar-cam"><Icon n="camera" s={13} /></span>
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
      <Sheet open={open} onClose={close}>
        {src ? <Cropper src={src} busy={busy} t={t} onCancel={() => { setSrc(null); setErr(''); }} onSave={onSave} /> : (
          <div className="photo-sheet">
            <div className="photo-big"><Avatar /></div>
            <h3 className="center">{t('photo')}</h3>
            <p className="tiny muted center">{t('photoHint')}</p>
            <div className="photo-acts">
              <button className="mi" onClick={() => fileRef.current?.click()}><Icon n="camera" s={20} />{t(photo && !usingGoogle ? 'photoReplace' : 'photoUpload')}</button>
              {googlePhoto && !usingGoogle && <button className="mi" disabled={busy} onClick={() => run(() => removePhoto('google'))}><Icon n="google" s={20} />{t('photoGoogle')}</button>}
              {photo && <button className="mi danger-text" disabled={busy} onClick={() => run(() => removePhoto('none'))}><Icon n="trash" s={20} />{t('photoRemove')}</button>}
            </div>
          </div>
        )}
        {err && <p className="danger-text small center" role="alert">{err}</p>}
      </Sheet>
    </>
  );
}
