// Nur ein Mond / eine Sonne pro Map (Leon 2026-12-29 15:45):
// Foto-Hintergruende ohne eingebackene Scheibe (Loop darf
// keinen zweiten Koerper wiederholen), genau ein
// dynamisches Objekt je Ansicht.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto';
import { celestialState, CELESTIAL_PER_MAP,
  BAKED_CELESTIAL_REMOVED, MAPS } from '../src/basic.js';
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
ok(CELESTIAL_PER_MAP === 1, 'genau ein Himmelskoerper pro Map');
for (const map of MAPS) {
  const c = celestialState(map, { w: 852, h: 393 }, 0, 0, 30);
  if (map.id === 'underground' || map.id === 'cave') {
    // Unter der Erde: KEIN Himmelskoerper (online-126)
    ok(c.count === 0 && c.body === null,
      'kein Himmelskoerper ' + map.name);
    ok(c.clouds.length === 0, 'keine Wolken ' + map.name);
  } else {
    ok(c.count === 1, 'count=1 ' + map.name);
    ok(c.body === 'sun' || c.body === 'moon',
      'entweder Sonne oder Mond, nie beides ' + map.name);
  }
}
// drawBackdrop: Foto-Pfad und prozeduraler Pfad zeichnen je
// genau einmal (zwei Zweige, nie beide im selben Frame)
{
  const calls = art.match(/drawCelestialBody\(ctx, map, view, camX, camY, t, sky\);/g) || [];
  ok(calls.length === 1, 'ein gemeinsamer Aufruf fuer Foto+Fallback');
  ok(art.includes('Nur EIN Mond bzw. EINE Sonne pro'),
    'Regel im Code dokumentiert');
}
// Bereinigte Fotos vorhanden, docs/web identisch
for (const kind of BAKED_CELESTIAL_REMOVED) {
  const a = fs.readFileSync(new URL(`../assets/bg/${kind}.webp`, import.meta.url));
  const other = fs.existsSync(new URL(`../../web/assets/bg/${kind}.webp`, import.meta.url))
    ? `../../web/assets/bg/${kind}.webp` : `../../docs/assets/bg/${kind}.webp`;
  const b = fs.readFileSync(new URL(other, import.meta.url));
  const ha = crypto.createHash('sha256').update(a).digest('hex');
  const hb = crypto.createHash('sha256').update(b).digest('hex');
  ok(a.length > 50000, kind + ' Foto vorhanden');
  ok(ha === hb, kind + ' docs/web identisch');
}
ok(BAKED_CELESTIAL_REMOVED.length === 8, '8 Fotos bereinigt');
console.log('single-celestial ok', n, 'checks');
