// Opens Ground offline. Files are fetched fresh when the network answers within 1.5 seconds, so a push
// shows up right away; otherwise the saved copy is used. Only the app's own files are kept here:
// your week and your answers live in the phone's storage, never in this cache.
const CACHE = 'ground-shell';
const SHELL = ['./', './index.html', './ground.css', './ground.js', './engine.js', './manifest.json', './icon-192.png', './icon-512.png', './fonts/gabarito-latin-wght-normal.woff2', './fonts/figtree-latin-wght-normal.woff2'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; });
    net.catch(() => {});
    try { const fast = await Promise.race([net, new Promise(r => setTimeout(r, 1500, null))]); if (fast) return fast; } catch {}
    return await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('./index.html')) || net;
  })());
});
