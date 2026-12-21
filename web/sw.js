const CACHE = 'star-battle-v1';
const ASSETS = ['./', 'index.html', 'styles.css', 'src/main.js', 'src/game.js', 'src/render.js', 'src/courses.js', 'src/config.js', 'src/assets.js', 'src/native.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
