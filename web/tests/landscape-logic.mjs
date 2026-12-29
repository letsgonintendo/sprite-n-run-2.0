// Landschaften logisch statt vollgeklatscht (Leon 17:05):
// Berge/Huetten oben, Markt im Tal, Zonen/Wege/Freiraeume.
import assert from 'node:assert'; import fs from 'node:fs';
import { LANDSCAPE_PLANS, landscapePlan, BG_PERIOD, bgComposition }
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
for (const s of ['Stadtviertel mit Avenuen-Luecken',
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
console.log('landscape-logic:', n, 'checks ok');
