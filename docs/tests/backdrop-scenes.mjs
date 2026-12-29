// Hintergrund-Szenen (Leon, 2026-12-29): Winter Wunderland
// ohne Hochhaeuser (Berge/Huetten/Maerkte/Crowd/Schneemaenner/
// Nordlichter/Riesenmond/Wolken-Dynamik), Cyberpunk High-Tech
// + Regen, Jungle Lianen/Sonnenstrahlen, Grasland-Tal mit
// Kuehen/Huehnern, fotorealistische Sonne/Mond/Wolken.
import assert from 'node:assert'; import fs from 'node:fs';
import { bgParallax, bgLayerY, decoKind, MAPS } from '../src/basic.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');

const kinds = new Set(MAPS.map(m => decoKind(m.theme.deco)));
for (const k of ['christmas','cyber','jungle','meadow','ice','desert',
  'beach','volcano','castle','ghost','fortress','crystal','portal',
  'sky','mushroom','night'])
  ok(kinds.has(k), 'Kategorie vorhanden: ' + k);
ok(MAPS.length === 17, '17 Maps');

// Weihnachten: keine Hochhaeuser, Berge/Huetten/Markt/Crowd
const x0 = art.indexOf("if (kind === 'christmas') {");
const xmas = art.slice(x0, art.indexOf("} else if (kind === 'cyber')", x0));
ok(!/hiTechTower|tower\(/.test(xmas), 'Winter Wunderland ohne Hochhaeuser');
for (const s of ['mountain(', 'chalet(', 'stall(', 'garland('])
  ok(xmas.includes(s), 'Weihnachten: ' + s);
for (const s of ['drawCrowd', 'drawSnowman', 'Jiggle', 'Nordlichter',
  'moonSprite', 'cover', 'sehr dunkel'])
  ok(art.includes(s), 'Szene enthaelt: ' + s);
// Cyberpunk: High-Tech + Regen + Crowd
for (const s of ['hiTechTower', 'skyBridge', 'Regen: schraege Streifen',
  'Regenschirmen'])
  ok(art.includes(s), 'Cyberpunk: ' + s);
// Jungle/Grasland
for (const s of ['giantTree', 'lianas', 'Sonnenstrahlen zwischen den Baeumen',
  'drawCow', 'drawChicken', 'drawSheep', 'drawPig', 'barn('])
  ok(art.includes(s), 'Natur: ' + s);
// Fotorealistische Himmelskoerper/Wolken
for (const s of ['moonSprite', 'sunSprite', 'cloudSprite', 'Krater',
  'Korona', 'Granulation', 'Mond-/Sonnenstrahlen'])
  ok(art.includes(s), 'Himmel: ' + s);
// Nahtlos + bis unten
for (const m of MAPS) {
  const pars = bgParallax(m.width);
  ok(pars.every(par => Math.abs((m.width * 48 * par) % 480) < 1e-9),
    'Parallax nahtlos: ' + m.name);
}
for (const viewH of [430, 720, 932, 1280])
  for (const camY of [-80, 0, 600, 1100])
    for (let layer = 0; layer < 4; layer++)
      ok(bgLayerY(viewH, camY, 0.5, layer) + 560 >= viewH,
        `Bis unten viewH=${viewH} camY=${camY} L=${layer}`);
ok(art.includes('const objSeed') && art.includes('rng = seededRng(objSeed)'),
  'Wrap-Kopien identisch');
ok(!art.includes('for (let y = yOff; y > -560'),
  'Keine vertikale Layer-Wiederholung (Streifen oben)');
console.log(`backdrop-scenes: ${n} Checks gruen`);
