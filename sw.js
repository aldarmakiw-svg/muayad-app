// offline cache for the PWA (iPhone / browser). Network-first for index, cache-first for assets.
const V = 'muayad-202612032005';
const CORE = ['./', 'index.html', 'manifest.webmanifest', "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable.png", "voice-1.bin", "voice-10.bin", "voice-11.bin", "voice-12.bin", "voice-2.bin", "voice-3.bin", "voice-4.bin", "voice-5.bin", "voice-6.bin", "voice-7.bin", "voice-8.bin", "voice-9.bin"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // external APIs go straight to network
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(r => { caches.open(V).then(c => c.put('index.html', r.clone())); return r; }).catch(() => caches.match('index.html'))); return; }
  e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok) caches.open(V).then(c => c.put(e.request, r.clone())); return r; })));
});
