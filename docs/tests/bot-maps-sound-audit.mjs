// Audit 2026-12-31 (Bot/Maps/Sound): Bot-Stuck-Schleifen
// (Waypoint-Kante unter Item-Box, Leiter vs. Luft-Zweig,
// Detour/Waypoint-Oszillation), Doppel-Wurf-Sound und
// Map-Daten-Integritaet aller 17 Maps.
import assert from 'node:assert';
import { makeState, step, botInput } from '../src/basic.js';
import { MAPS, MAP_SIGNATURES, blockRuleViolations }
  from '../src/maps.js';
import { themeForCourse } from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Bot darf in keinem Match >6 s praktisch bewegungslos
// haengen (vorher: Festung 59 s, Eiswelt 45 s, Wueste 29 s,
// Strand 28 s bei Ziel weit weg).
function maxStuck(mapName, seed, l0, l1, seconds) {
  const map = MAPS.find(m => m.name === mapName);
  const s = makeState('cpu', { map: map.id, enemyCount: 0,
    portalPairCount: 0, seed, botLevel: l0 });
  s.botLevels = [l0, l1];
  const last = s.players.map(p => [p.x, p.y]);
  const stuck = [0, 0], max = [0, 0];
  for (let i = 0; i < seconds * 120 && !s.over; i++) {
    step(s, [botInput(s, 1 / 120, 0),
      botInput(s, 1 / 120, 1)], 1 / 120);
    if (i % 120 === 119) s.players.forEach((p, j) => {
      const moved = Math.hypot(p.x - last[j][0],
        p.y - last[j][1]);
      stuck[j] = moved < 4 && !p.out &&
        !(p.respawnWaitT > 0) ? stuck[j] + 1 : 0;
      max[j] = Math.max(max[j], stuck[j]);
      last[j] = [p.x, p.y];
      ok(Number.isFinite(p.x) && Number.isFinite(p.y),
        mapName + ' Position endlich');
    });
  }
  return max;
}
for (const [name, seed, l0, l1, sec] of [
  ['Festung', 3, 10, 5, 35], ['Eiswelt', 7, 10, 10, 40],
  ['Wüste', 3, 10, 5, 35], ['Strand', 3, 10, 5, 35]]) {
  const max = maxStuck(name, seed, l0, l1, sec);
  ok(max[0] <= 6 && max[1] <= 6,
    `${name} L${l0}v${l1} maxStuck ${max.join('/')}s <= 6s`);
}

// Kein Doppel-Wurf-Sound: Richtungs-Wurf bzw. Loslassen
// loesen genau ihren spezifischen Sound aus, nicht noch
// den generischen 'throw' obendrauf.
const idle = {};
const grab = { grab: true, grabPressed: true };
const DT = 1 / 120;
function grabSetup() {
  const s = makeState('2p');
  for (let i = 0; i < 40; i++) step(s, [idle, idle], DT);
  const p = s.players[0], foe = s.players[1];
  p.x = 400; p.face = 1; foe.x = 470;
  step(s, [grab, idle], DT);
  for (let i = 0; i < 55; i++) step(s, [idle, idle], DT);
  assert(p.holding, 'Grab haelt');
  return [s, p];
}
{
  const [s] = grabSetup();
  s.moveSoundQueue = [];
  step(s, [{ right: true }, idle], DT);
  ok(s.moveSoundQueue.includes('throwforward') &&
    !s.moveSoundQueue.includes('throw'),
    'Vorwaertswurf nur throwforward: ' + s.moveSoundQueue);
}
{
  const [s, p] = grabSetup();
  p.holdT = 0.001; s.moveSoundQueue = [];
  for (let i = 0; i < 5 && p.holding; i++)
    step(s, [idle, idle], DT);
  ok(s.moveSoundQueue.includes('grabrelease') &&
    !s.moveSoundQueue.includes('throw'),
    'Auto-Loslassen nur grabrelease: ' + s.moveSoundQueue);
}

// Maps: 17 Maps, Spawns/Sprites/Muenzen gueltig, Musik-
// Thema + Signatur je Map, keine Block-Regel-Verletzung.
ok(MAPS.length === 17, '17 Maps');
const SOLID = new Set(['#', '=', '?', 'B']);
for (const map of MAPS) {
  const rows = map.grid.length, w = map.grid[0].length;
  ok(map.width === w && map.grid.every(r => r.length === w),
    map.name + ' Grid-Rechteck');
  ok(map.spawns.length === 4 &&
    new Set(map.spawns).size === 4 &&
    map.spawns.every(x => x >= 0 && x < w),
    map.name + ' 4 Spawn-Spalten');
  ok(map.sprites.length === 10, map.name + ' 10 Sprite-Spots');
  for (const [label, pts] of [['Sprite', map.sprites],
      ['Coin', map.coins]]) {
    ok(new Set(pts.map(p => p.join(','))).size === pts.length,
      `${map.name} keine doppelten ${label}`);
    for (const [x, y] of pts)
      ok(x >= 0 && x < w && y >= 0 && y < rows &&
        !SOLID.has(map.grid[y][x]),
        `${map.name} ${label} frei bei ${x},${y}`);
  }
  ok(themeForCourse(map.id) !== 'generic', map.name + ' Musik-Thema ' + themeForCourse(map.id));
  ok(!!(MAP_SIGNATURES[map.id] || MAP_SIGNATURES[map.name]),
    map.name + ' Signatur');
  ok(blockRuleViolations(map).length === 0,
    map.name + ' Block-Regeln');
}
console.log('bot-maps-sound-audit', n, 'ok');
