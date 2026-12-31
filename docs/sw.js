// Sprite N Run Service Worker.
// Strategie (Audit P1): HTML/Code immer frisch (network-first,
// no-store, Cache nur als Offline-Fallback), Bilder cache-first
// aus einem stabilen Asset-Cache, der Versionswechsel ueberlebt.
// Frueher lief JEDE Anfrage mit no-store am HTTP-Cache vorbei,
// der 4,9-MB-Atlas und alle Bilder wurden bei jedem Laden neu
// geladen, und ein Versionswechsel loeschte auch Runtime-Assets.
const CACHE = 'sprite-n-run-2-online-140';
// Stabil ueber Code-Versionen: nur bei Asset-Formatwechsel bumpen.
// Ersetzte Bilder gleichen Namens holt die Hintergrund-
// Revalidierung (stale-while-revalidate) beim naechsten Laden nach.
const ASSET_CACHE = 'sprite-n-run-2-assets-v4';
const ASSETS = ['./', 'index.html', 'styles.css?v=online-140', 'src/browser-guard.js?v=online-140', 'src/basic.js?v=online-140', 'src/menus.js?v=online-140', 'src/maps.js?v=online-140', 'src/art.js?v=online-140', 'src/music.js?v=online-140', 'src/online.js?v=online-140', 'src/autosave.js?v=online-140', 'src/device-tts.js?v=online-140', 'src/chat.js?v=online-140', 'src/direct-controller.js?v=online-140', 'src/vendor/peerjs.min.js', 'manifest.webmanifest'];
// Nur Kernbilder precachen (online-125): Atlanten/BG kommen
// per Runtime-Cache + preloadMatchAssets, sonst 26 MB Install.
// Liste muss zum Bestand in assets/ passen (docs = web).
const IMAGE_ASSETS = [
  'favicon-32.png', 'icon-192.png', 'icon-512.png',
  'apple-touch-icon.png', 'icon.svg',
  'assets/fx.webp?v=online-140', 'assets/blocks/fragile.webp',
  'assets/chars/leon.webp?v=online-140', 'assets/chars/mori.webp?v=online-140', 'assets/chars/can.webp?v=online-140',
  'assets/chars/marek.webp?v=online-140', 'assets/chars/bollec.webp?v=online-140',
  'assets/chars/eduard.webp?v=online-140', 'assets/chars/astronaut.webp?v=online-140',
  'assets/chars/ninja.webp?v=online-140', 'assets/chars/cowboy.webp?v=online-140',
  'assets/chars/waldlaeuferin.webp?v=online-140', 'assets/chars/piratin.webp?v=online-140',
  'assets/chars/ritter.webp?v=online-140', 'assets/chars/roboter.webp?v=online-140',
  'assets/chars/magierin.webp?v=online-140', 'assets/chars/samurai.webp?v=online-140',
  'assets/chars/wikingerin.webp?v=online-140', 'assets/chars/detektiv.webp?v=online-140',
  'assets/chars/rennfahrerin.webp?v=online-140', 'assets/chars/cyberpunk.webp?v=online-140',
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
      const hit = await cache.match(e.request);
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
    // ?v=online-NNN ist immutable: cache-first (online-125),
    // nur index/sw network-first no-store.
    if (url.search.includes('v=online-')) {
      e.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const r = await fetch(e.request);
        if (r.ok) { try { await cache.put(e.request, r.clone()); } catch {} }
        return r;
      })());
      return;
    }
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
