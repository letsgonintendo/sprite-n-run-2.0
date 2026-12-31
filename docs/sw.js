// Sprite N Run Service Worker.
// Strategie (Audit P1): HTML/Code immer frisch (network-first,
// no-store, Cache nur als Offline-Fallback), Bilder cache-first
// aus einem stabilen Asset-Cache, der Versionswechsel ueberlebt.
// Frueher lief JEDE Anfrage mit no-store am HTTP-Cache vorbei,
// der 4,9-MB-Atlas und alle Bilder wurden bei jedem Laden neu
// geladen, und ein Versionswechsel loeschte auch Runtime-Assets.
const CACHE = 'sprite-n-run-2-online-122';
// Stabil ueber Code-Versionen: nur bei Asset-Formatwechsel bumpen.
// Ersetzte Bilder gleichen Namens holt die Hintergrund-
// Revalidierung (stale-while-revalidate) beim naechsten Laden nach.
const ASSET_CACHE = 'sprite-n-run-2-assets-v1';
const ASSETS = ['./', 'index.html', 'styles.css?v=online-122', 'src/browser-guard.js?v=online-122', 'src/basic.js?v=online-122', 'src/menus.js?v=online-122', 'src/maps.js?v=online-122', 'src/art.js?v=online-122', 'src/music.js?v=online-122', 'src/online.js?v=online-122', 'src/autosave.js?v=online-122', 'src/device-tts.js?v=online-122', 'src/chat.js?v=online-122', 'src/direct-controller.js?v=online-122', 'src/vendor/peerjs.min.js', 'manifest.webmanifest'];
// Alle Bilder precachen, damit Charaktere/Hintergruende/Sky auch
// offline und ohne Stilwechsel-Pop da sind (Audit 1.3/2/4.1).
// Liste muss zum Bestand in assets/ passen (docs = web).
const IMAGE_ASSETS = [
  'favicon-32.png', 'icon-192.png', 'icon-512.png',
  'apple-touch-icon.png', 'icon.svg',
  'assets/fx.webp', 'assets/blocks/fragile.webp',
  'assets/chars/leon.webp', 'assets/chars/leon-atlas.webp',
  'assets/chars/mori.webp', 'assets/chars/can.webp',
  'assets/chars/marek.webp', 'assets/chars/bollec.webp',
  'assets/chars/eduard.webp', 'assets/chars/astronaut.webp',
  'assets/chars/ninja.webp', 'assets/chars/cowboy.webp',
  'assets/chars/waldlaeuferin.webp', 'assets/chars/piratin.webp',
  'assets/chars/ritter.webp', 'assets/chars/roboter.webp',
  'assets/chars/magierin.webp', 'assets/chars/samurai.webp',
  'assets/chars/wikingerin.webp', 'assets/chars/detektiv.webp',
  'assets/chars/rennfahrerin.webp', 'assets/chars/cyberpunk.webp',
  'assets/chars/mori-atlas.webp',
  'assets/chars/can-atlas.webp',
  'assets/chars/marek-atlas.webp',
  'assets/chars/bollec-atlas.webp',
  'assets/chars/eduard-atlas.webp',
  'assets/chars/astronaut-atlas.webp',
  'assets/chars/ninja-atlas.webp',
  'assets/chars/cowboy-atlas.webp',
  'assets/chars/waldlaeuferin-atlas.webp',
  'assets/chars/piratin-atlas.webp',
  'assets/chars/ritter-atlas.webp',
  'assets/chars/roboter-atlas.webp',
  'assets/chars/magierin-atlas.webp',
  'assets/chars/samurai-atlas.webp',
  'assets/chars/wikingerin-atlas.webp',
  'assets/chars/detektiv-atlas.webp',
  'assets/chars/rennfahrerin-atlas.webp',
  'assets/chars/cyberpunk-atlas.webp',
  'assets/bg/meadow.webp', 'assets/bg/crystal.webp',
  'assets/bg/ice.webp', 'assets/bg/portal.webp',
  'assets/bg/castle.webp', 'assets/bg/ghost.webp',
  'assets/bg/fortress.webp', 'assets/bg/sky.webp',
  'assets/bg/desert.webp', 'assets/bg/jungle.webp',
  'assets/bg/beach.webp', 'assets/bg/volcano.webp',
  'assets/bg/mushroom.webp', 'assets/bg/night.webp',
  'assets/bg/cyber.webp', 'assets/bg/christmas.webp',
  'assets/bg/underground.webp',
  'assets/sky/sun.png', 'assets/sky/moon.png',
  'assets/sky/cloud-day.png', 'assets/sky/cloud-night.png',
  'assets/sky/cloud-sunset.png', 'assets/sky/cloud-storm.png',
  'assets/sky/aurora.png',
];
const IMAGE_RE = /\.(?:webp|png|jpe?g|gif|svg|ico|avif)$/i;
const CODE_RE = /\.(?:html?|js|mjs|css|webmanifest|json)$/i;

self.addEventListener('install', e => e.waitUntil((async () => {
  const code = await caches.open(CACHE);
  await code.addAll(ASSETS);
  // Bilder einzeln und fehlertolerant: ein 404 darf die
  // Installation nicht kippen (addAll waere atomar). Bereits
  // gecachte Bilder werden nicht erneut geladen, ein reiner
  // Code-Versionswechsel kostet also keine 11 MB neu.
  const images = await caches.open(ASSET_CACHE);
  await Promise.allSettled(IMAGE_ASSETS.map(async path => {
    if (await images.match(path)) return;
    const r = await fetch(path);
    if (r.ok) await images.put(path, r);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks
      .filter(k => k !== CACHE && k !== ASSET_CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // Range-Anfragen (Media) nie aus dem Cache beantworten/ablegen.
  if (e.request.headers.has('range')) return;

  const isImage = IMAGE_RE.test(url.pathname) ||
    url.pathname.includes('/assets/');
  if (isImage) {
    // Cache-first: sofort aus dem Asset-Cache, im Hintergrund
    // revalidieren (normaler HTTP-Cache, KEIN no-store), damit
    // ersetzte Bilder gleichen Namens nachziehen. Miss: laden,
    // ablegen, liefern. Offline ohne Cache-Eintrag: Fehler
    // durchreichen, das Spiel hat Vektor-/Fallback-Szenen.
    e.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const refresh = fetch(e.request).then(async r => {
        if (r.ok) { try { await cache.put(e.request, r.clone()); } catch {} }
        return r;
      });
      if (hit) {
        e.waitUntil(refresh.catch(() => {}));
        return hit;
      }
      return refresh;
    })());
    return;
  }

  const isCode = e.request.mode === 'navigate' ||
    CODE_RE.test(url.pathname) || url.pathname.endsWith('/');
  if (isCode) {
    // Nur HTML/Code: network-first mit no-store, damit nie eine
    // alte Version haengen bleibt; Cache ist Offline-Fallback.
    e.respondWith(fetch(e.request,{cache:'no-store'}).then(r => {
      if (r.ok) {
        const copy = r.clone();
        caches.open(CACHE)
          .then(c => c.put(e.request, copy)).catch(() => {});
      }
      return r;
    }).catch(async () =>
      (await caches.match(e.request, { ignoreSearch: true })) ||
      (e.request.mode === 'navigate'
        ? caches.match('index.html') : Response.error())));
    return;
  }

  // Alles Uebrige same-origin: Netz zuerst (ohne no-store),
  // Cache als Fallback, Treffer ablegen.
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) {
      const copy = r.clone();
      caches.open(CACHE)
        .then(c => c.put(e.request, copy)).catch(() => {});
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
