// V14: lebendige Kulisse (alle Maps), Plattformen Desktop/Android/iOS,
// Start-Screen-Musik. Leon: Detailverliebtheit, Fenster/Crêpes/Rauch/
// Girlanden, ganze Staedte; Desktop+Android optimieren; schoener
// Start Screen, Menue-Musik ab erstem Tap nahtlos weiter.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const { detectPlatform, renderSize, createAdaptiveScaler } = await import('../src/platform.js');
const { COURSES } = await import('../src/courses.js');
const render = await import('../src/render.js');
const { KULISSE, kulisseOf, paintTownRow, paintLayer, themeOf } = render.__v9Visual;

// --- Plattform-Erkennung ---
const ios = detectPlatform({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', maxTouchPoints: 5, pointerCoarse: true });
ok(ios.kind === 'ios' && !ios.canFullscreen && !ios.canInstallPrompt && ios.defaultInput === 'touch', 'iOS erkannt, ehrliche Limits');
const android = detectPlatform({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', maxTouchPoints: 5, pointerCoarse: true, hardwareConcurrency: 8, deviceMemory: 8 });
ok(android.kind === 'android' && android.canFullscreen && android.canOrientationLock && android.canInstallPrompt, 'Android: Vollbild/Drehen/Install');
const androidWeak = detectPlatform({ userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) Chrome/110 Mobile', maxTouchPoints: 5, pointerCoarse: true, hardwareConcurrency: 4, deviceMemory: 2 });
ok(androidWeak.quality === 'lite' && androidWeak.dprCap <= 1.25, 'schwaches Android = lite');
const desktop = detectPlatform({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36', maxTouchPoints: 0, pointerCoarse: false, hardwareConcurrency: 16 });
ok(desktop.kind === 'desktop' && desktop.defaultInput === 'keyboard' && desktop.quality === 'high', 'Desktop: Tastatur + high');
const ipad = detectPlatform({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', maxTouchPoints: 5, pointerCoarse: true });
ok(ipad.kind === 'ios', 'iPad mit Desktop-UA erkannt');
for (const p of [ios, android, desktop]) ok(p.hint.length > 40 && p.fullscreenFailHint.length > 20, 'Hinweise je Plattform');

// --- Render-Groessen je Plattform/Viewport ---
const dSize = renderSize(1920, 1080, desktop, 2, 1);
ok(dSize.vh > 720 && dSize.vw * dSize.vh <= desktop.pixelCap + 4000, `Desktop scharf ${dSize.vw}x${dSize.vh}`);
const aSize = renderSize(844, 390, android, 3, 1);
ok(aSize.vh >= 720 && aSize.vw * aSize.vh <= android.pixelCap + 4000, `Android gedeckelt ${aSize.vw}x${aSize.vh}`);
const liteSize = renderSize(800, 360, androidWeak, 2, 1);
ok(liteSize.vw * liteSize.vh <= androidWeak.pixelCap + 4000, 'Lite-Pixelcap');
const portrait = renderSize(390, 844, ios, 3, 1);
ok(portrait.vw >= 720 && portrait.vh > portrait.vw, 'Portrait bleibt hoch');
const stepped = renderSize(1920, 1080, desktop, 2, 0.55);
ok(stepped.vw < dSize.vw, 'adaptiver Step senkt Aufloesung');

// --- Adaptiver Scaler ---
{
  const sc = createAdaptiveScaler();
  let changed = false;
  for (let i = 0; i < 400 && !changed; i++) changed = sc.sample(34);
  ok(changed && sc.step < 1 && sc.quality !== 'high', 'Frame-Druck -> Step runter');
  const sc2 = createAdaptiveScaler();
  for (let i = 0; i < 400; i++) sc2.sample(8);
  ok(sc2.step === 1, 'schnell bleibt oben, kein Oszillieren');
  ok(sc2.sample(500) === false, 'Tab-Wechsel-Spike ignoriert');
}

// --- Kulisse: alle 17 Maps haben Stadt + Vignetten ---
ok(COURSES.length === 17, `17 Maps (${COURSES.length})`);
const allKinds = new Set();
for (const course of COURSES) {
  const theme = themeOf({ course });
  const K = kulisseOf(theme.deco);
  ok(K && K.town && K.walls.length >= 2 && K.roofs.length >= 2, `${course.id}: Stadt ${K.town}`);
  ok(K.vignettes.length >= 5, `${course.id}: ${K.vignettes.length} Vignetten`);
  K.vignettes.forEach(k => allKinds.add(k));
}
for (const need of ['crepe', 'windowLook', 'windowClean', 'chimney', 'garland', 'cat', 'walker', 'market', 'laundry', 'forge', 'fisher', 'choir', 'ramen', 'ghostWindow', 'portalKeeper', 'cloudPost', 'mushroomDoor', 'miner', 'musician', 'snowSweep', 'tea'])
  ok(allKinds.has(need), `Vignette ${need} existiert`);
ok(kulisseOf('christmas').vignettes.includes('crepe'), 'Weihnachtsmarkt hat Crêpes');
ok(kulisseOf('christmas').garland && kulisseOf('christmas').snowCap, 'Weihnachtsmarkt Girlanden+Schnee');

// --- Stadt-Reihe malt viele Details (Recording-Stub) ---
function recordingCtx(counter) {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop === 'measureText') return s => ({ width: String(s).length * 8 });
      if (prop in t) return t[prop];
      return () => { counter.ops++; };
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
{
  const counter = { ops: 0 };
  const g = recordingCtx(counter);
  for (const course of COURSES) {
    const theme = themeOf({ course });
    const before = counter.ops;
    paintTownRow(g, theme, theme.deco, 1, 708, 0.3);
    ok(counter.ops - before > 500, `${course.id}: Stadt-Details ${counter.ops - before} Ops`);
  }
  // paintLayer aller Maps/Layer laeuft fehlerfrei durch
  for (const course of COURSES) {
    const theme = themeOf({ course });
    for (let layer = 0; layer < 4; layer++) paintLayer(g, theme, theme.deco, layer);
  }
  ok(true, 'paintLayer 17 Maps x 4 Layer ohne Crash');
}

// --- Renderer-Smoke + Perf-Budget (Stub, Worst-Case Map) ---
{
  const counter = { ops: 0 };
  const makeCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => recordingCtx(counter) });
  globalThis.document = { createElement: makeCanvas };
  let fakeNow = 1000;
  globalThis.performance = { now: () => (fakeNow += 1000 / 60) };
  const { createMatch } = await import('../src/game.js');
  const renderer = render.createRenderer(makeCanvas(), null);
  ok(renderer.setQuality('lite') === 0.45 && renderer.setQuality('high') === 1, 'setQuality Budget');
  for (const id of ['christmas', 'cybercity', 'grassland', 'ghosthouse']) {
    const match = createMatch({ mode: 'local', course: id });
    match.elapsed = 12.34;
    renderer.setViewport(1560, 720);
    const before = counter.ops;
    const t0 = Date.now();
    for (let i = 0; i < 30; i++) { match.elapsed += 1 / 60; renderer.draw(match); }
    const ms = Date.now() - t0;
    const opsPerFrame = (counter.ops - before) / 30;
    ok(opsPerFrame < 9000, `${id}: ${Math.round(opsPerFrame)} Canvas-Ops/Frame im Budget`);
    console.log(`  ${id}: ${Math.round(opsPerFrame)} Ops/Frame, 30 Frames Stub ${ms}ms`);
  }
}

// --- Start-Screen + Musik + Plattform-Vertraege im Code ---
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
ok(index.includes('V23.1') && sw.includes('sprite-n-run-v23-1') && sw.includes('src/platform.js'), 'V16 + Cache + platform.js im SW');
ok(index.includes('titleHero3') && index.includes('installButton') && index.includes('platformHint'), 'Titel-Trio + Install + Plattform-Tipp');
ok(main.includes('titleMusicStarted') && main.includes("setMusic('menu')"), 'Titel-Musik ab erstem Tap');
ok(main.includes('beforeinstallprompt') && main.includes('adaptiveScaler') && main.includes('renderSize'), 'Install-Prompt + adaptiv');
ok(main.includes('voiceHintForPlatform(platform.kind)'), 'Voice-Hinweis plattformgerecht');
ok(css.includes('title-garland') && css.includes('@media (hover:hover)'), 'Start-Screen Girlande + Desktop-Hover');
const music = readFileSync(new URL('../src/music.js', import.meta.url), 'utf8');
ok(music.includes('gleiches Thema: kein Doppel-Start, kein Neustart'), 'Musik laeuft nahtlos weiter');


// --- Gewinner-Screen + Mods in Char/Map-Select (V14 Zusatz) ---
const mf = await import('../src/matchflow.js');
{
  const m = mf.sanitizeMods({ starsToWin: 500, lives: 'Infinity', enemyCount: -3, playerCount: 9, itemsOn: 'ja' });
  ok(m.starsToWin === 99 && m.lives === 'Infinity' && m.enemyCount === 0 && m.playerCount === 4 && m.itemsOn === true,
    'Mods sanieren (Clamps, Infinity-Leben)');
  const sel = { starsToWin: 5, roundsToWin: 2, lives: 5, playerCount: 2, enemyCount: 6, coinCount: 12, botLevel: 4, customMoves: false, itemRules: {} };
  mf.applyMods(sel, { ...mf.modsFromSelection(sel, ['can','coin']), starsToWin: 10, itemsOn: false, enemyCount: 0 }, ['can','coin']);
  ok(sel.starsToWin === 10 && sel.enemyCount === 0 && sel.itemRules.can === 'off' && sel.itemRules.coin === 'off',
    'Mods anwenden inkl. Items aus');
  mf.applyMods(sel, { ...mf.modsFromSelection(sel, ['can','coin']), itemsOn: true }, ['can','coin']);
  ok(Object.keys(sel.itemRules).length === 0, 'Items wieder an = Regeln leer');
  ok(mf.MOD_DEFS.map(d=>d.key).join() === 'starsToWin,roundsToWin,lives,playerCount,enemyCount,coinCount,botLevel,itemsOn,customMoves',
    'Alle Mods vorhanden (Sprites/Runden/Leben/Spieler/Gegner/Muenzen/CPU/Items/Custom)');
  ok(mf.modValueLabel('lives','Infinity') === '∞' && mf.modValueLabel('enemyCount',0) === 'Aus', 'Mod-Labels');
}
{
  ok(mf.requiredConfirmers({ mode: 'local', playerCount: 2 }).join() === '0,1', 'Lokal 2P: beide bestaetigen');
  ok(mf.requiredConfirmers({ mode: 'cpu' }).join() === '0', 'CPU: nur Mensch bestaetigt');
  ok(mf.requiredConfirmers({ mode: 'local', playerCount: 4, slotBots: [null, 4, null, 7] }).join() === '0,2',
    '3-4P: Bots bestaetigen automatisch');
  ok(mf.requiredConfirmers({ online: true }).join() === '0,1', 'Online: beide bestaetigen');
  const st = mf.createConfirmState([0, 1]);
  ok(!mf.allConfirmed(st) && mf.confirmPlayer(st, 0) && !mf.confirmPlayer(st, 0) &&
     !mf.allConfirmed(st) && mf.confirmPlayer(st, 1) && mf.allConfirmed(st),
    'Bestaetigung idempotent, erst beide = weiter');
  ok(!mf.confirmPlayer(st, 3), 'Fremder Slot kann nicht bestaetigen');
}
{
  const stats = mf.emptyMatchStats(2);
  for (const ev of [
    { type: 'starCollect', player: 0 }, { type: 'starCollect', player: 0 },
    { type: 'coin', player: 1 }, { type: 'stomp', player: 0, victim: 1 },
    { type: 'projectileHit', player: 1 }, { type: 'death', player: 1 },
    { type: 'powerup', player: 0 }, { type: 'roundWin', player: 0 },
    { type: 'jump', player: 0 }, { type: 'coin' }
  ]) mf.applyStatEvent(stats, ev);
  const rows = mf.resultRows(stats, [2, 1]);
  ok(rows[0].values.join() === '2,1' && rows[1].values.join() === '2,0' &&
     rows[3].values.join() === '1,1' && rows[5].values.join() === '0,1',
    'Ergebnis-Stats: Siege/Sprites/Treffer/K.O.s');
}
ok(index.includes('screenResult') && index.includes('resultConfirms') && index.includes('resultStats'),
  'Gewinner-Screen im HTML');
ok(index.includes('modsToggleChar') && index.includes('modsToggleMap'),
  'Mods-Panel in Charakter- UND Map-Select');
ok(main.includes('scheduleResultScreen') && main.includes('leaveResultToMapSelect') &&
   main.includes("showScreen('map')"), 'Siegesanimation -> Stats -> Map-Wahl');
ok(main.includes("type: 'resultConfirm'") && main.includes("case 'resultConfirm'") &&
   main.includes("type: 'mods'") && main.includes("case 'mods'"),
  'Online: Bestaetigung + Host-Mods synchron');
ok(main.includes('pendingAfterResult'), 'Gast wird nicht aus Ergebnis-Screen gerissen');
ok(main.includes('confirmResultKey') && main.includes('confirmResultPad'),
  'Bestaetigen per Tastatur + Controller pro Spieler');
ok(css.includes('result-hero') && css.includes('mods-panel'), 'Ergebnis/Mods CSS');
ok(sw.includes('src/matchflow.js'), 'matchflow.js im SW-Cache');

// V14.1 Regressionen: Kulisse-Fensterbreite nie negativ (arc-Radius),
// Hit-Confirm verkuerzt Punch-Erholung.
{
  const renderSrc = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8');
  const gameSrc = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8');
  ok(renderSrc.includes('Math.max(6, Math.min(22, (w - 24) / cols - 7))'), 'V14.1 Fensterbreite geclamped');
  ok(gameSrc.includes('attacker.punchCooldown = 0.26'), 'Hit-Confirm Punch-Refund (V17)');
}
console.log(`\nV14: ${n} ok`);
