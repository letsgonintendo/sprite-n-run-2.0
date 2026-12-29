const CACHE = 'sprite-n-run-2-bot-train-marek-bg-1';
const ASSETS = ['./', 'index.html', 'styles.css?v=bot-train-marek-bg-1', 'src/browser-guard.js?v=bot-train-marek-bg-1', 'src/basic.js?v=bot-train-marek-bg-1', 'src/menus.js?v=bot-train-marek-bg-1', 'src/maps.js?v=bot-train-marek-bg-1', 'src/art.js?v=bot-train-marek-bg-1', 'src/music.js?v=bot-train-marek-bg-1', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request,{cache:'no-store'}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
