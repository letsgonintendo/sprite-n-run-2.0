// Landschaften logisch statt vollgeklatscht (Leon 17:05):
// Berge/Huetten oben, Markt im Tal, Zonen/Wege/Freiraeume.
import assert from 'node:assert'; import fs from 'node:fs';
import { LANDSCAPE_PLANS, landscapePlan, BG_PERIOD, bgComposition,
  CYBER_CITY }
  from '../src/art.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');

ok(BG_PERIOD >= 1800, 'Vista-Periode breit, keine 480er-Reihe');
const comp = bgComposition({ w: 852, h: 393 }, 900);
ok(comp.period > 700, 'Vista fuellt fast Bildschirmbreite: ' + comp.period);
for (const k of ['christmas','cyber','night','jungle','meadow','ice',
  'desert','beach','volcano','castle','fortress','ghost','crystal',
  'portal','sky','mushroom']) {
  const p = landscapePlan(k);
  ok(p.high && p.low && p.route && p.open, 'Geografie-Plan: ' + k);
}
ok(Object.keys(LANDSCAPE_PLANS).length >= 16, 'Plaene fuer alle Kategorien');
// Weihnachten: Huetten Hang, Markt Tal, Wege dazwischen
for (const s of ['Holzhuetten an den Haengen', 'Markt im Tal',
  'Serpentinenwege', 'Waldguertel', 'Crowd nur auf dem Markt'])
  ok(art.includes(s), 'Weihnachten Geografie: ' + s);
// Zonen statt Zufallsreihe in den anderen Kategorien
for (const s of ['Logischer Stadtaufbau (Leon 17:06)',
  'Wohnviertel links/rechts, Park + Avenue',
  'Flusslichtung in der Mitte', 'Weide rechts, Hof links',
  'Kiefern nur an den Bergfuessen', 'Palmen NUR an der Oase',
  'Palmenhain links, offene Bucht rechts', 'EIN Vulkan',
  'Burg nur fern/mitte', 'ein Platz, ein Ring',
  'Inseln in Hoehenstufen', 'Hain links, Dorf rechts'])
  ok(art.includes(s), 'Zone: ' + s);
// Alte vollgeklatschte Dichten sind raus
for (const s of ['const nH = [16, 13, 10, 6]', 'const nT = [13, 11, 8, 5]',
  'const nP = [18, 15, 12, 8]', 'drawCrowd(ctx, ox + 150'])
  ok(!art.includes(s), 'alte Dichte entfernt: ' + s);
// Cyberpunk-Stadtplan: Querstrassen frei, Bruecken an Fassaden,
// jede Ebene eigene Strassenhoehe, vorne niedrige Daecher
for (let L = 0; L < 4; L++) {
  for (const [fx, w] of CYBER_CITY.blocks[L])
    for (const av of CYBER_CITY.avenues)
      ok(Math.abs(fx - av) * BG_PERIOD > w / 2 + 26,
        `Querstrasse frei L${L} Block ${fx}`);
  if (L) ok(CYBER_CITY.streetY[L] > CYBER_CITY.streetY[L - 1],
    'Strassenhoehe steigt nach vorne L' + L);
}
for (const [L, list] of Object.entries(CYBER_CITY.bridges))
  for (const [f1, f2, y] of list) {
    const blocks = CYBER_CITY.blocks[L];
    ok(blocks.some(([fx, w, h]) =>
      Math.abs((fx + w / 2 / BG_PERIOD) - f1) < 0.004 &&
      CYBER_CITY.streetY[L] - h < y), 'Bruecke startet an Fassade L' + L);
    ok(blocks.some(([fx, w, h]) =>
      Math.abs((fx - w / 2 / BG_PERIOD) - f2) < 0.004 &&
      CYBER_CITY.streetY[L] - h < y), 'Bruecke endet an Fassade L' + L);
  }
ok(Math.max(...CYBER_CITY.blocks[3].map(b => b[2])) <= 180,
  'Vorne nur niedrige Daecher, keine Turmwand');
ok(Math.max(...CYBER_CITY.blocks[0].map(b => b[2])) >= 400,
  'Skyline hinten am hoechsten');
for (const s of ['Hochbahn (mittlere Ebene)', 'Station: Bahnsteig',
  'Laden-Podien mit Schaufenstern', 'Zebrastreifen',
  'Flugverkehr in zwei Korridoren', 'Drohnen patrouillieren'])
  ok(art.includes(s), 'Cyberpunk Stadtlogik: ' + s);
console.log('landscape-logic:', n, 'checks ok');
