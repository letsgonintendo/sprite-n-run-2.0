// Sprite N Run Service Worker.
// Strategie (Audit P1): HTML/Code immer frisch (network-first,
// no-store, Cache nur als Offline-Fallback), Bilder cache-first
// aus einem stabilen Asset-Cache, der Versionswechsel ueberlebt.
// Frueher lief JEDE Anfrage mit no-store am HTTP-Cache vorbei,
// der 4,9-MB-Atlas und alle Bilder wurden bei jedem Laden neu
// geladen, und ein Versionswechsel loeschte auch Runtime-Assets.
const CACHE = 'sprite-n-run-2-online-201';
// Stabil ueber Code-Versionen: nur bei Asset-Formatwechsel bumpen.
// Ersetzte Bilder gleichen Namens holt die Hintergrund-
// Revalidierung (stale-while-revalidate) beim naechsten Laden nach.
const ASSET_CACHE = 'sprite-n-run-2-assets-v6';
const ASSETS = ['./', 'index.html', 'styles.css?v=online-201', 'src/browser-guard.js?v=online-201', 'src/basic.js?v=online-201', 'src/menus.js?v=online-201', 'src/editor.js?v=online-201', 'src/maps.js?v=online-201', 'src/art.js?v=online-201', 'src/music.js?v=online-201', 'src/online.js?v=online-201', 'src/autosave.js?v=online-201', 'src/device-tts.js?v=online-201', 'src/chat.js?v=online-201', 'src/direct-controller.js?v=online-201', 'src/vendor/peerjs.min.js', 'manifest.webmanifest'];
// Nur Kernbilder precachen (online-125): Atlanten/BG kommen
// per Runtime-Cache + preloadMatchAssets, sonst 26 MB Install.
// Liste muss zum Bestand in assets/ passen (docs = web).
const IMAGE_ASSETS = [
  'favicon-32.png', 'icon-192.png', 'icon-512.png',
  'apple-touch-icon.png', 'icon.svg',
  'assets/blocks/fragile.webp?v=online-201',
  'assets/sky/sun.png?v=online-201', 'assets/sky/moon.png?v=online-201',
  'assets/sky/cloud-day.png?v=online-201', 'assets/sky/cloud-night.png?v=online-201',
  'assets/sky/cloud-sunset.png?v=online-201', 'assets/sky/cloud-storm.png?v=online-201',
  'assets/sky/aurora.png?v=online-201',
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

self.addEventListener('activate', e => e.waitUntil((async () => {
  const ks = await caches.keys();
  await Promise.all(ks
    .filter(k => k !== CACHE && k !== ASSET_CACHE)
    .map(k => caches.delete(k)));
  // online-165 Cache-Prune: veraltete Asset-Versionen und
  // unversionierte BG/Sky/FX-Eintraege aus dem stabilen
  // Asset-Cache werfen (sonst waechst er je Version weiter
  // und alte Sprites/BGs bleiben als Leichen liegen).
  const assets = await caches.open(ASSET_CACHE);
  const version = CACHE.replace('sprite-n-run-2-', '');
  for (const req of await assets.keys()) {
    const url = new URL(req.url);
    const v = url.searchParams.get('v');
    const stale = (v && v.startsWith('online-') && v !== version) ||
      (!v && /\/assets\/(bg|sky|chars)\//.test(url.pathname)) ||
      url.pathname.endsWith('/assets/fx.webp');
    if (stale) await assets.delete(req);
  }
  await self.clients.claim();
})()));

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
