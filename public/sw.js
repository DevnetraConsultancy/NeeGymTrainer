// NeeAtGym offline support: the app opens in a gym with no signal.
// Pages: network first, the saved copy when offline. Built files (/assets, hashed names): saved copy first.
// Icons, pictures and Google Fonts: saved copy, refreshed in the background. Login/database calls (Neon) are never cached.
const CACHE = 'ng-v1';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html']).catch(() => {}))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !fonts) return; // Neon auth and data: always the network
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => put('/index.html', r)).catch(() => caches.match('/index.html').then((r) => r || caches.match('/'))));
    return;
  }
  if (url.pathname.startsWith('/anim/')) return; // big login videos: not saved
  if (url.pathname.startsWith('/assets/')) { e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => put(req, r)))); return; }
  e.respondWith(caches.match(req).then((hit) => { const net = fetch(req).then((r) => put(req, r)).catch(() => hit); return hit || net; }));
});
