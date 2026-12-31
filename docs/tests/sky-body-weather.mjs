// Sonne/Mond eigene Objekte (Leon 2026-12-29 15:43):
// Layer vor Foto, Wolken davor, Wetter daempft Glow/
// Sichtbarkeit, Verdunkelung + Schatten folgen Bedeckung.
import assert from 'node:assert'; import fs from 'node:fs';
import { celestialState, weatherState, WEATHER_BY_KIND,
  lightState, shadowBandPose, MAPS } from '../src/basic.js';
const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const view = { w: 852, h: 393 };
const byDeco = d => MAPS.find(m => (m.theme?.deco || '') === d) || MAPS[0];
// Wetter je Kategorie
ok(weatherState('cyber', 10).type === 'rain', 'Cyber Regen');
ok(weatherState('christmas', 10).type === 'snow', 'Weihnachten Schnee');
ok(weatherState('ghost', 10).type === 'fog', 'Geisterhaus Nebel');
ok(weatherState('volcano', 10).type === 'embers', 'Vulkan Glut');
ok(Object.keys(WEATHER_BY_KIND).length >= 16, 'Wetter alle Kategorien');
// Wetter-Intensitaet lebt mit der Zeit
{
  const vals = Array.from({length: 60}, (_, i) =>
    weatherState('cyber', i * 7).intensity);
  ok(Math.max(...vals) - Math.min(...vals) > 0.15, 'Regen schwillt an/ab');
  ok(vals.every(v => v >= 0 && v <= 1), 'Intensitaet 0..1');
}
// Jede Map: eigenes Objekt Sonne oder Mond mit Wolken
for (const map of MAPS) {
  const c = celestialState(map, view, 0, 0, 30);
  if (map.id === 'underground' || map.id === 'cave')
    ok(c.body === null && c.count === 0, 'kein Himmelskoerper ' + map.name);
  else ok(c.body === 'sun' || c.body === 'moon', 'Objekt ' + map.name);
  ok(c.visibility >= 0 && c.visibility <= 1 && c.glow <= c.visibility + 1e-9,
    'Sichtbarkeit/Glow ' + map.name);
  ok(c.bx > 0 && c.bx < view.w && c.by > 0, 'Position im Bild ' + map.name);
}
// Wolken ziehen ueber den Koerper: Bedeckung schwankt,
// Sichtbarkeit/Glow/Dunkelheit folgen gegenlaeufig
for (const deco of ['christmas', 'cybercity', 'flowers']) {
  const map = byDeco(deco);
  const rows = Array.from({length: 240}, (_, i) =>
    celestialState(map, view, 0, 0, i * 2));
  const covers = rows.map(r => r.cover);
  ok(Math.max(...covers) > 0.25, deco + ' Wolke verdeckt Koerper');
  ok(Math.min(...covers) < Math.max(...covers) - 0.2,
    deco + ' Bedeckung veraendert sich');
  const clear = rows.reduce((a, b) => a.cover < b.cover ? a : b);
  const covered = rows.reduce((a, b) => a.cover > b.cover ? a : b);
  ok(covered.visibility < clear.visibility, deco + ' bedeckt = weniger sichtbar');
  ok(covered.glow < clear.glow, deco + ' bedeckt = weniger Glow');
  ok(covered.darkness > clear.darkness, deco + ' bedeckt = dunkler');
  ok(covered.clouds.some(c => c.front), deco + ' Front-Wolken vorhanden');
}
// Schattenlogik gekoppelt: bedeckt = blasserer Schatten,
// Lichtquelle ist das Sonne/Mond-Objekt selbst
{
  const map = byDeco('christmas');
  let clearT = 0, covT = 0, lo = 9, hi = -1;
  for (let t = 0; t < 480; t += 2) {
    const c = celestialState(map, view, 0, 0, t).cover;
    if (c < lo) { lo = c; clearT = t; }
    if (c > hi) { hi = c; covT = t; }
  }
  const lc = lightState(map, view, 0, 0, clearT);
  const lv = lightState(map, view, 0, 0, covT);
  ok(lv.intensity < lc.intensity, 'bedeckt: Licht/Schatten schwaecher');
  ok(shadowBandPose(100, 100, 96, 300, lv).alpha
     < shadowBandPose(100, 100, 96, 300, lc).alpha,
     'bedeckt: Schattenband blasser');
  const cel = celestialState(map, view, 0, 0, clearT);
  ok(Math.abs(lc.bx - cel.bx) < 0.01 && Math.abs(lc.by - cel.by) < 0.01,
    'Strahlenquelle = Mond-Objekt');
  ok(lc.body === 'moon' && lc.weather.type === 'snow',
    'Mond + Schnee gekoppelt');
}
// Position passt zur Schattenrichtung (Quelle entgegen Schatten)
for (const map of MAPS) {
  const l = lightState(map, view, 0, 0, 30);
  if (Math.abs(l.slope) > 0.3)
    ok(Math.sign(view.w / 2 - l.bx) === Math.sign(l.slope)
       || Math.abs(l.bx - view.w / 2) < 40,
       'Quelle entgegen Schatten ' + map.name);
}
// Verdrahtung: eigenes Objekt vor Foto, Front-Wolken danach
for (const marker of ['drawCelestialBody', 'celestialState',
  'WEATHER_BY_KIND', 'weatherState', 'Front-Wolken',
  'VOR dem Foto', 'sky.darkness', 'sky.glow'])
  ok(art.includes(marker), 'Marker ' + marker);
{
  const photoAt = art.indexOf('drawPhotoTiles(ctx, farPhoto');
  const celAt = art.indexOf('drawSky(ctx, map, camX, camY, view, t, sky, !!photo);');
  ok(photoAt > 0 && celAt > photoAt, 'Himmelskoerper-Layer vor Foto');
  const bodyAt = art.indexOf("ctx.globalAlpha = 0.3 + 0.7 * sky.visibility");
  const frontAt = art.indexOf('for (const cl of sky.clouds) if (cl.front) drawCloud(cl);');
  ok(bodyAt > 0 && frontAt > bodyAt, 'Front-Wolken ueber Koerper');
}
console.log('sky-body-weather ok', n, 'checks');
