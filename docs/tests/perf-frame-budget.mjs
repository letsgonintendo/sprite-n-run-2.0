// Runde2 C Debug/Performance: Frame-Budget 4P headless.
// Misst (a) Simulations-Step 4P bei 120 Hz, (b) Canvas-Ops
// des Backdrops je Split-Viewport (Stub-Ctx, kein Raster -
// echte GPU-/Rasterkosten sind headless nicht messbar, die
// Op-Zahl ist der vergleichbare Proxy), (c) Atlas-Speicher,
// (d) BG-Foto-Y-Kopplung + Mirror-Tiling-Periode,
// (e) Online-Checksum sieht Anim-Felder.
// Budgets sind Regressions-Waechter knapp ueber Ist-Wert.
// Perf-Runde nach PERF-RUNDE2-C: BgLife-Entitaeten als
// Anim-Frame-Sprites gebacken, Perioden-Culling,
// GroundPlane-Sprenkel als Perioden-Sprite, Gradienten
// gecacht, Wetter/Partikel/Sterne gebatcht bzw. Tile,
// Split-LOD, Atlas-Downscale-Cache, Foto-Y an lift
// gekoppelt. Zielwerte des Reports (<1500 Ops je
// 4P-Viertel, Cybercity <2500) sind damit erreicht.
// Zeit-Assertions bewusst grosszuegig
// (geteilte VM), Op-Zahlen sind deterministisch.
import assert from 'node:assert';
import { makeState, step, botInput, MAPS } from '../src/basic.js';
import { drawBackdrop, bgComposition, photoTileWidth,
  atlasFor, CHAR_IDS, bgLod, atlasDownscalePlan,
  downscaleAtlasCanvas, ATLAS_DOWNSCALE } from '../src/art.js';
import { stateChecksum } from '../src/online.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// ---------- Stub-Canvas: zaehlt Ops, rastert nichts ----------
const METHODS = ['save','restore','translate','scale','rotate',
  'setTransform','transform','beginPath','closePath','moveTo',
  'lineTo','quadraticCurveTo','bezierCurveTo','arc','ellipse',
  'rect','roundRect','fill','stroke','clip','fillRect',
  'strokeRect','clearRect','fillText','strokeText','drawImage',
  'setLineDash','arcTo'];
function stubCtx(counts) {
  const grad = { addColorStop() {
    counts.addColorStop = (counts.addColorStop || 0) + 1; } };
  const ctx = { canvas: { width: 1280, height: 720 },
    createLinearGradient() {
      counts.createLinearGradient =
        (counts.createLinearGradient || 0) + 1; return grad; },
    createRadialGradient() {
      counts.createRadialGradient =
        (counts.createRadialGradient || 0) + 1; return grad; },
    createPattern() {
      counts.createPattern = (counts.createPattern || 0) + 1;
      return {}; },
    measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  for (const m of METHODS)
    ctx[m] = () => { counts[m] = (counts[m] || 0) + 1; };
  return ctx;
}
const shared = {};
globalThis.document = { createElement: () => ({
  width: 0, height: 0, style: {},
  getContext: () => stubCtx(shared) }) };
globalThis.Image = class {
  constructor() { this.complete = false; this.naturalWidth = 0; } };

// ---------- (a) Sim-Step 4P, 120 Hz, Bots + Skript ----------
const script = (f, i) => ({
  left: (f + i * 37) % 240 >= 120, right: (f + i * 37) % 240 < 120,
  jump: f % 90 < 20, jumpPressed: f % 90 === 0,
  quickPressed: f % 150 === i * 10, quick: f % 150 < 10,
  specialPressed: f % 400 === i * 50, special: f % 400 === i * 50,
  shield: f % 600 > 500 && f % 600 < 560, down: f % 600 > 560,
  sprintPressed: f === 10 + i, sprint: f === 10 + i,
  grabPressed: f % 300 === i * 70 });
{
  const s = makeState('4p', { map: 'Grasland' });
  s.countdownT = 0;
  for (let f = 0; f < 960; f++)
    step(s, [0,1,2,3].map(i => script(f, i)), 1 / 120);
  const times = [];
  for (let f = 0; f < 7200; f++) {
    const inp = [0,1,2,3].map(i =>
      i ? botInput(s, 1 / 120, i) : script(f, i));
    const t0 = performance.now();
    step(s, inp, 1 / 120);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const p50 = times[times.length >> 1];
  const p95 = times[Math.floor(times.length * 0.95)];
  console.log(`sim 4P step@120Hz avg=${avg.toFixed(3)}ms ` +
    `p50=${p50.toFixed(3)} p95=${p95.toFixed(3)} ` +
    `=> je 60fps-Frame (2 Steps) avg=${(avg * 2).toFixed(3)}ms ` +
    `von 16.7ms Budget`);
  ok(p50 < 0.5, 'sim p50 < 0.5ms: ' + p50);
  ok(avg < 1.0, 'sim avg < 1ms: ' + avg);
  ok(p95 < 2.5, 'sim p95 < 2.5ms: ' + p95);
  ok(s.players.every(p => Number.isFinite(p.x)), 'sim endlich');
}

// ---------- (b) Backdrop-Ops je Viewport, x4 = 4P-Frame ----
// Ist nach Perf-Runde (640x360): Grasland ~540,
// Cybercity ~1300, Underground ~550 Ops je Viertel
// (vorher 4279 / 11233 / 1120).
const OP_BUDGET = { grassland: 800, cybercity: 1600,
  underground: 800 };
for (const [mapId, budget] of Object.entries(OP_BUDGET)) {
  const map = MAPS.find(m => m.id === mapId);
  ok(map, 'map ' + mapId);
  for (const [label, view] of [['1P 852x393', { w: 852, h: 393 }],
      ['4P-Viertel 640x360', { w: 640, h: 360 }]]) {
    const counts = {}; const ctx = stubCtx(counts);
    drawBackdrop(ctx, map, 0, 600, view, 0); // Caches waermen
    for (const k of Object.keys(counts)) delete counts[k];
    for (const k of Object.keys(shared)) delete shared[k];
    const N = 400, t0 = performance.now();
    for (let i = 0; i < N; i++)
      drawBackdrop(ctx, map, i * 7,
        600 + Math.sin(i / 50) * 300, view, i / 60);
    const ms = (performance.now() - t0) / N;
    const ops = Object.values(counts)
      .reduce((a, b) => a + b, 0) / N;
    console.log(`backdrop ${mapId} ${label}: ` +
      `${Math.round(ops)} ops, drawImage=` +
      `${((counts.drawImage || 0) / N).toFixed(1)}, ` +
      `fill+stroke=${(((counts.fill || 0) +
        (counts.stroke || 0)) / N).toFixed(0)}, ` +
      `Gradienten=${(((counts.createLinearGradient || 0) +
        (counts.createRadialGradient || 0)) / N).toFixed(0)}, ` +
      `JS=${ms.toFixed(2)}ms` +
      (label.startsWith('4P')
        ? ` => x4 Viewports ${Math.round(ops * 4)} ops, ` +
          `JS ${(ms * 4).toFixed(2)}ms (ohne Raster/GPU)` : ''));
    if (label.startsWith('4P')) {
      ok(ops < budget,
        `backdrop ops ${mapId} ${Math.round(ops)} < ${budget}`);
      // Gradienten gecacht: fast keine Erzeugung je Frame
      // (vorher Grasland 155, Cybercity 29 je Viertel).
      const grads = ((counts.createLinearGradient || 0) +
        (counts.createRadialGradient || 0)) / N;
      ok(grads < 2,
        `gradienten ${mapId} ${grads.toFixed(2)}/frame < 2`);
    }
    ok(ms < 2, 'backdrop JS < 2ms ' + mapId + ' ' + label);
  }
}

// Split-LOD: Handy-4P-Viertel (426x196) deutlich weniger
// Ops als Desktop-Viertel, LOD-Faktor monoton in Flaeche.
{
  ok(bgLod({ w: 852, h: 393 }) === 1, 'lod 1P = 1');
  ok(bgLod({ w: 426, h: 196 }) < 0.55, 'lod handy-4P < 0.55');
  ok(bgLod({ w: 852, h: 131 }) < bgLod({ w: 640, h: 360 }),
    'lod 3P-streifen < desktop-4P');
  ok(bgLod({ w: 100, h: 60 }) >= 0.45, 'lod boden 0.45');
  const map = MAPS.find(m => m.id === 'cybercity');
  const measure = view => {
    const counts = {}; const ctx = stubCtx(counts);
    drawBackdrop(ctx, map, 0, 600, view, 0);
    for (const k of Object.keys(counts)) delete counts[k];
    for (let i = 0; i < 200; i++)
      drawBackdrop(ctx, map, i * 7, 600, view, i / 60);
    return Object.values(counts).reduce((a, b) => a + b, 0) / 200;
  };
  const quarter = measure({ w: 640, h: 360 });
  const handy = measure({ w: 426, h: 196 });
  console.log(`split-lod cybercity: 640x360=${Math.round(quarter)} ` +
    `ops, handy-4P 426x196=${Math.round(handy)} ops ` +
    `(lod ${bgLod({ w: 426, h: 196 }).toFixed(2)})`);
  ok(handy < quarter * 0.85, 'handy-4P ops < 85% desktop-viertel');
}

// ---------- (c) Atlas-Speicher / Downscale-Cache ----------
{
  let worst = 0, total = 0;
  for (const id of CHAR_IDS) {
    const cell = atlasFor(id).cell;
    const mb = cell * 8 * cell * 12 * 4 / 1048576;
    total += mb; worst = Math.max(worst, mb);
    if (id === 'leon')
      console.log(`atlas leon: Zelle ${cell}px, ` +
        `${cell * 8}x${cell * 12}, dekodiert ~${mb.toFixed(0)}MB, ` +
        `gezeichnet 116px hoch = ${(cell / 116).toFixed(1)}x ` +
        `Downscale je drawImage`);
  }
  console.log(`atlas alle ${CHAR_IDS.length}: dekodiert ` +
    `zusammen ~${total.toFixed(0)}MB wenn alle geladen ` +
    `(groesster ${worst.toFixed(0)}MB)`);
  ok(atlasFor('leon').cell === 640, 'leon atlas zelle bekannt');
  ok(worst > 100, 'downscale-cache bedarf dokumentiert');
  // Downscale-Plan: Leon 640 -> 320 -> 256, ~150 -> ~25 MB;
  // 192er-Atlanten bleiben unveraendert (kein Qualitaets-
  // verlust, wo kein Speicherproblem ist).
  const plan = atlasDownscalePlan(640);
  ok(plan.effectiveCell === ATLAS_DOWNSCALE.maxCell &&
    plan.steps.join(',') === '320,256', 'leon downscale 640->320->256');
  ok(plan.effectiveMB < plan.decodedMB / 5,
    'leon dekodiert >5x weniger: ' +
    plan.decodedMB.toFixed(0) + '->' + plan.effectiveMB.toFixed(0) + 'MB');
  ok(atlasDownscalePlan(192).steps.length === 0,
    '192er atlas kein downscale');
  const down = downscaleAtlasCanvas(
    { width: 5120, height: 7680 }, 640);
  ok(down.cell === 256 && down.img.width === 2048 &&
    down.img.height === 3072,
    'downscale-canvas 2048x3072 zelle 256');
  const same = downscaleAtlasCanvas({ width: 1536, height: 2304 }, 192);
  ok(same.cell === 192 && same.img.width === 1536,
    '192er atlas unveraendert durchgereicht');
}

// ---------- (d) BG-Foto-Y + Mirror-Tiling ----------
{
  const view = { w: 640, h: 360 };
  const g0 = bgComposition(view, 0).groundY;
  const g900 = bgComposition(view, 900).groundY;
  const g2000 = bgComposition(view, 2000).groundY;
  // Foto-Y kommt jetzt aus demselben lift wie groundY
  // (bgComposition.photoY/photoOffset): beide saettigen
  // ab camY 900, Foto bewegt sich proportional zur Szene,
  // Drift = 0 (vorher 5,6 px zwischen camY 900 und 1250).
  const photoOff = camY =>
    bgComposition(view, camY).photoOffset;
  console.log(`bg groundY camY 0/900/2000 = ${g0.toFixed(1)}/` +
    `${g900.toFixed(1)}/${g2000.toFixed(1)} (saettigt ab 900), ` +
    `Foto-Y-Offset = ${photoOff(0)}/${photoOff(900).toFixed(1)}/` +
    `${photoOff(2000)} (saettigt ebenfalls ab 900) => Drift 0`);
  ok(g900 === g2000, 'groundY saettigt ab camY 900');
  ok(g0 > g900, 'horizont sinkt bei hoher kamera');
  ok(photoOff(900) === photoOff(1250) &&
    photoOff(1250) === photoOff(2000),
    'foto-y saettigt mit szene ab camY 900 (kein drift)');
  ok(photoOff(0) === 0 && photoOff(900) === -14,
    'foto-y amplitude 0..-14 wie bisher bei camY 900');
  // Proportionalitaet: Foto-Offset / groundY-Versatz konstant
  const ratio = camY => photoOff(camY) /
    (bgComposition(view, camY).groundY - g0);
  ok(Math.abs(ratio(225) - ratio(450)) < 1e-9 &&
    Math.abs(ratio(450) - ratio(900)) < 1e-9,
    'foto-y proportional zu groundY (eine quelle: lift)');
  const tileW = photoTileWidth(
    { naturalWidth: 1600, naturalHeight: 900 }, view.h * 1.14);
  console.log(`mirror-tiling 4P-Viertel: tileW=${tileW.toFixed(0)}px ` +
    `bei ${view.w}px Breite => Spiegelachse alle ` +
    `${tileW.toFixed(0)}px, Motiv wiederholt sich ` +
    `${(view.w / tileW).toFixed(2)}x je Viewport sichtbar`);
  ok(tileW > view.w / 2, 'tile breiter als halber viewport');
}

// ---------- (e) Checksum sieht Anim-Felder ----------
{
  const mk = () => {
    const s = makeState('4p', { map: 'Grasland' });
    s.countdownT = 0;
    for (let f = 0; f < 600; f++)
      step(s, [0,1,2,3].map(i => script(f, i)), 1 / 120);
    return s;
  };
  const a = mk(), b = mk();
  ok(stateChecksum(a) === stateChecksum(b),
    'identische sim => identische checksum');
  const base = stateChecksum(a), p = a.players[0];
  const animFields = [['dodgeT', 0.2], ['dodgeKind', 'roll'],
    ['poundPhase', 'fall'], ['poundT', 0.3], ['slideT', 0.3],
    ['slideDir', -1], ['drinkT', 0.4], ['eatT', 0.2],
    ['hitPose', 'gut'], ['hitAnimT', 0.1], ['charging', true],
    ['chargeT', 0.7], ['shielding', true], ['shieldBreakT', 1],
    ['ducking', true], ['sprinting', true], ['grounded', !p.grounded],
    ['wallSliding', true], ['runPhase', 0.5], ['ballSpin', 1.2],
    ['attackSeq', 99], ['comboStage', 2], ['grabKind', 'dash'],
    ['pummelCount', 2], ['airThrowDir', 'down'],
    ['coffinT', 0.5], ['victoryT', 0.5], ['clashStunT', 0.1],
    ['landingLag', 0.2], ['invuln', 0.5], ['portalInside', 'a']];
  for (const [k, v] of animFields) {
    const old = p[k];
    p[k] = typeof old === 'boolean' ? !old : v;
    ok(stateChecksum(a) !== base, 'checksum sieht ' + k);
    p[k] = old;
  }
  ok(stateChecksum(a) === base, 'checksum nach restore gleich');
  // Lokale Felder duerfen KEINEN Desync ausloesen:
  p._visT = 3.3; p._sndPrev = 'x'; p.away = true;
  ok(stateChecksum(a) === base,
    'lokale _vis/_snd/away felder unsichtbar');
  delete p._visT; delete p._sndPrev; p.away = false;
  // Projektile einzeln statt nur Anzahl:
  a.projectiles.push({ kind: 'charge', owner: 0, x: 100, y: 100,
    vx: 500, vy: 0, r: 20, life: 1, ratio: 0.5 });
  const h1 = stateChecksum(a);
  ok(h1 !== base, 'checksum sieht projektil');
  a.projectiles[0].x += 40;
  ok(stateChecksum(a) !== h1, 'checksum sieht projektil-x');
  const t0 = performance.now();
  for (let i = 0; i < 5000; i++) stateChecksum(a);
  console.log('checksum 4P ms/call=' +
    ((performance.now() - t0) / 5000).toFixed(3));
}
console.log('perf-frame-budget ok', n, 'checks');
