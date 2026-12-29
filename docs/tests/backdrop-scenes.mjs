// Hintergrund-Szenen (Leon, 2026-12-29): Winter Wunderland
// ohne Hochhaeuser (Berge/Huetten/Maerkte/Crowd/Schneemaenner/
// Nordlichter/Riesenmond/Wolken-Dynamik), Cyberpunk High-Tech
// + Regen, Jungle Lianen/Sonnenstrahlen, Grasland-Tal mit
// Kuehen/Huehnern, fotorealistische Sonne/Mond/Wolken.
import assert from 'node:assert'; import fs from 'node:fs';
import { bgParallax, bgLayerY, decoKind, MAPS, BG_LAYER_H, BG_APRON_H } from '../src/basic.js';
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
// Cyberpunk: logischer Stadtaufbau + Regen + Crowd
for (const s of ['hiTechTower', 'skyBridge', 'Regen: schraege Streifen',
  'Schirme ueber den Reihen'])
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
  // Leon 16:56: Hintergrund fest in der Welt, laeuft auf
  // KEINER Map mit dem Spieler mit (alle Ebenen deutlich < 1,
  // naechste <= 0.24 der Kamerageschwindigkeit).
  ok(pars.every(par => par > 0 && par <= 0.24),
    'Hintergrund weltfest, kein Mitlaufen: ' + m.name);
  ok(pars[0] < pars[1] && pars[1] < pars[2] && pars[2] < pars[3],
    'Tiefen gestaffelt: ' + m.name);
}
for (const viewH of [430, 720, 932, 1280])
  for (const camY of [-80, 0, 600, 1100])
    for (let layer = 0; layer < 4; layer++)
      ok(bgLayerY(viewH, camY, 0.5, layer) + BG_LAYER_H >= viewH,
        `Bis unten viewH=${viewH} camY=${camY} L=${layer}`);
ok(art.includes('const objSeed') && art.includes('rng = seededRng(objSeed)'),
  'Wrap-Kopien identisch');
ok(BG_APRON_H > 0 && art.includes('Bodenabschluss (Leon)') &&
  !art.includes('Vordergrund-Silhouetten ganz unten'),
  'Bodenabschluss, keine abgeschnittenen Silhouetten');
ok(!art.includes('for (let y = yOff; y > -560'),
  'Keine vertikale Layer-Wiederholung (Streifen oben)');
// Leon 2026-12-29: keine transparenten Objekte, eigene PNGs
ok(!art.includes('[0.66, 0.84, 0.96, 0.52]'), 'Layer nicht transparent');
ok(art.includes('ctx.globalAlpha = 1; // alte Elemente deckend'),
  'Objekte normale Deckkraft');
ok(art.includes('nur Nebel darf leicht verdecken'), 'Nebel erlaubt');
for (const a of ['moon','sun','cloud-day','cloud-night','cloud-storm',
  'cloud-sunset','aurora']) {
  ok(art.includes(a) || a === 'moon' || a === 'sun', 'Asset genutzt: ' + a);
  const buf = fs.readFileSync(new URL('../assets/sky/' + a + '.png', import.meta.url));
  ok(buf.length > 20000 && buf[0] === 0x89 && buf[1] === 0x50,
    'PNG-Asset vorhanden: ' + a);
}
ok(art.includes("skyAsset('aurora')") && art.includes('CLOUD_ASSETS'),
  'PNG-Aurora/Wolken integriert');

// Photorealistische Foto-Hintergruende (Leon 2026-12-29)
ok(art.includes('PHOTO_BG_KINDS') && art.includes('assets/bg/'),
  'Foto-Assets integriert');
ok(art.includes('Spiegel-Kachel: nahtlos'), 'Nahtlose Spiegel-Kachelung');
for (const k of ['christmas','cyber','jungle','meadow','ice','desert',
  'beach','volcano','castle','ghost','fortress','crystal','portal',
  'sky','mushroom','night']) {
  const buf = fs.readFileSync(new URL('../assets/bg/' + k + '.webp',
    import.meta.url));
  ok(buf.length > 80000 && buf.length < 450000 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP',
    'Foto-Panorama vorhanden+lazy-freundlich: ' + k);
}

console.log(`backdrop-scenes: ${n} Checks gruen`);
