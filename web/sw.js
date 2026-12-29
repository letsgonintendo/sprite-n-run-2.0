const CACHE = 'sprite-n-run-2-nacht-anim-3';
const ASSETS = ['./', 'index.html', 'styles.css?v=nacht-anim-3', 'src/browser-guard.js?v=nacht-anim-3', 'src/basic.js?v=nacht-anim-3', 'src/menus.js?v=nacht-anim-3', 'src/maps.js?v=nacht-anim-3', 'src/art.js?v=nacht-anim-3', 'src/music.js?v=nacht-anim-3', 'manifest.webmanifest'];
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
