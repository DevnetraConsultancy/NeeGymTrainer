let ctx;
const ac = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());
export function unlockAudio() { try { const c = ac(); if (c.state === 'suspended') c.resume(); } catch {} }
export function beep(freq = 880, dur = 0.12, vol = 0.25) {
  try {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq; o.connect(g); g.connect(c.destination);
    const t = c.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  } catch {}
}
export function chime() { beep(660, 0.14); setTimeout(() => beep(990, 0.22), 150); }
export function speak(text, lang) {
  try {
    const s = window.speechSynthesis; if (!s) return;
    const voices = s.getVoices(); const want = lang === 'bn' ? 'bn' : 'en';
    const v = voices.find((x) => x.lang?.toLowerCase().startsWith(want)) || null;
    if (lang === 'bn' && !v) return false; // no Bangla voice on this phone
    s.cancel(); const u = new SpeechSynthesisUtterance(text); if (v) u.voice = v; u.lang = v?.lang || (want === 'bn' ? 'bn-IN' : 'en-US'); u.rate = 1; s.speak(u);
    return true;
  } catch { return false; }
}
export function buzz(p = 80) { try { navigator.vibrate && navigator.vibrate(p); } catch {} }
