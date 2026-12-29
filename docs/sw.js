const CACHE = 'sprite-n-run-2-online-27';
const ASSETS = ['./', 'index.html', 'styles.css?v=online-27', 'src/browser-guard.js?v=online-27', 'src/basic.js?v=online-27', 'src/menus.js?v=online-27', 'src/maps.js?v=online-27', 'src/art.js?v=online-27', 'src/music.js?v=online-27', 'src/online.js?v=online-27', 'src/autosave.js?v=online-27', 'src/ki-voice.js?v=online-27', 'src/live-tts.js?v=online-27', 'src/device-tts.js?v=online-27', 'src/chat.js?v=online-27', 'src/vendor/peerjs.min.js', 'manifest.webmanifest'];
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
