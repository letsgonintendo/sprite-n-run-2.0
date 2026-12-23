const CACHE = 'sprite-n-run-v20-2'; // V16: bump every release, old caches purged on activate
const ASSETS = ['./', 'index.html', 'styles.css', 'src/main.js', 'src/game.js',
  'src/render.js', 'src/model3d.js', 'src/controls.js', 'src/courses.js', 'src/config.js',
  'src/assets.js', 'src/pixelart.js', 'src/native.js', 'src/online.js',
  'src/lobby.js', 'src/profile.js', 'src/music.js', 'src/voice.js', 'src/platform.js', 'src/matchflow.js', 'src/settings-profile.js',
  'src/vendor/peerjs.min.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// Network-first so updates arrive immediately; cache is the offline fallback.
// V12.3: Nur eigene Dateien abfangen. Fremde Requests (PeerJS-Broker/CDN)
// dürfen nie durch den Service Worker laufen – das hat Online-Verbindungen
// verlangsamt bzw. ganz blockiert.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  let url;
  try { url = new URL(event.request.url); } catch { return; }
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        // V13.1: Nur erfolgreiche Antworten cachen – ein 404/500 darf
        // die gute Offline-Kopie nicht überschreiben.
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
