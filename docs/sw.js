const CACHE = 'sprite-n-run-2-online-29';
const ASSETS = ['./', 'index.html', 'styles.css?v=online-29', 'src/browser-guard.js?v=online-29', 'src/basic.js?v=online-29', 'src/menus.js?v=online-29', 'src/maps.js?v=online-29', 'src/art.js?v=online-29', 'src/music.js?v=online-29', 'src/online.js?v=online-29', 'src/autosave.js?v=online-29', 'src/ki-voice.js?v=online-29', 'src/live-tts.js?v=online-29', 'src/device-tts.js?v=online-29', 'src/chat.js?v=online-29', 'src/vendor/peerjs.min.js', 'manifest.webmanifest'];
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
