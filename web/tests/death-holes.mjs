// Todesloecher (Leon 2026-12-29 15:30): jede Map Loecher im
// Boden zum Reinfallen/Tod, manche mit Bloecken versperrt,
// die man zerstampfen kann. Deterministisch, Bot springt
// drueber, Abdeckung respawnt nach 8 s.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, botInput, blockAt, setActiveMap,
  deathHolesForMap, deathHoleOpen, deathHoleDeathY,
  cameraYForPlayer, DEATH_HOLE_SPEC, UNIT, WORLD }
  from '../src/basic.js';
import { MAPS } from '../src/maps.js';
import { stateChecksum } from '../src/online.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

for (const map of MAPS) {
  const holes = deathHolesForMap(map);
  const open = holes.filter(h => !h.covered);
  const covered = holes.filter(h => h.covered);
  ok(open.length >= DEATH_HOLE_SPEC.minOpen,
    map.id + ' offene Todesloecher: ' + open.length);
  ok(covered.length >= DEATH_HOLE_SPEC.covered,
    map.id + ' versperrte Loecher: ' + covered.length);
  ok(holes.every(h => h.width >= 3 && h.ty === map.grid.length - 2),
    map.id + ' Loecher im Boden, mind. 3 breit');
  ok(open.every(h => !(map.spawns || [])
    .some(sp => Math.abs(h.tx + h.width / 2 - sp) < 4)),
    map.id + ' kein offenes Loch am Spawn');
  // Deterministisch: gleicher Aufruf, gleiche Loecher
  ok(JSON.stringify(deathHolesForMap(map)) === JSON.stringify(holes),
    map.id + ' deterministisch (Online)');
  setActiveMap(map);
  for (const h of open)
    ok(!blockAt(h.tx + 1, h.ty) && !blockAt(h.tx + 1, h.ty + 1),
      map.id + ' offenes Loch leer in beiden Bodenreihen');
  for (const h of covered) {
    const b = blockAt(h.tx + 1, h.ty);
    ok(b?.ch === 'B' && b.deathCover,
      map.id + ' Abdeckung ist broeckeliger Block');
    ok(!blockAt(h.tx + 1, h.ty + 1),
      map.id + ' unter Abdeckung Schacht');
  }
}

// Reinfallen = Leben weg + Respawn am Spawn
{
  const s = makeState('2p', { mapId: 'grassland', lives: 5 });
  const p = s.players[0], open = s.deathHoles.find(h => !h.covered);
  p.x = open.cx - p.w / 2; p.y = open.top - p.h - 10; p.vy = 800;
  for (let i = 0; i < 120; i++) step(s, [{}, {}], 1 / 120);
  ok(p.lives === 4, 'Todesfall kostet ein Leben: ' + p.lives);
  ok(Math.abs(p.x - (s.map.spawns[0] * UNIT + 6)) < 60,
    'Respawn am Spawn');
  ok(s.deathCount === 1 && s.message.includes('Todesloch'),
    'Todesmeldung + Zaehler');
  ok(s.moveSoundQueue?.includes('deathfall') ||
    s.deathFx !== undefined, 'Todesfall-Sound/FX');
}

// Leon 16:39: An der alten Schwelle (Fuesse an der Map-
// Unterkante, Character noch sichtbar) KEIN Tod; Rettung per
// Doppelsprung geht noch unterhalb der Map. Tod erst, wenn
// die Oberkante unter deathHoleDeathY liegt.
{
  const s = makeState('2p', { mapId: 'grassland', lives: 5 });
  const p = s.players[0], open = s.deathHoles.find(h => !h.covered);
  const deathY = deathHoleDeathY(open);
  ok(deathY === open.top + 4 * UNIT &&
     deathY > WORLD.h, 'Todeslinie unter der Map: ' + deathY);
  p.x = open.cx - p.w / 2; p.y = WORLD.h - p.h - 4; p.vy = 500;
  p.grounded = false; p.airJump = true;
  for (let i = 0; i < 12; i++) step(s, [{}, {}], 1 / 120);
  ok(p.lives === 5 && s.deathCount === 0,
    'sichtbar an Map-Unterkante noch kein Tod');
  ok(p.y + p.h > WORLD.h, 'faellt unter die Map weiter');
  // Rettung kurz vor der Death Zone (online-114: Tod, sobald
  // der ganze Character unter dem Bildschirmrand ist)
  p.y = WORLD.h - 24; p.vy = 300; p.airJump = true;
  p.grounded = false;
  step(s, [{ jump: true, jumpPressed: true }, {}], 1 / 120);
  ok(p.vy < 0 && p.lives === 5 && s.deathCount === 0,
    'Doppelsprung rettet vor der Todeslinie');
  // Kamera (Leon 16:47): macht im Loch NICHTS - keine Blende,
  // kein Sprung. Sie steht schon vor dem Loch normal auf der
  // untersten Hoehe ohne Spielbereich zu verlassen (sichtbare
  // Unterkante = Map-Unterkante) und bleibt waehrend des
  // ganzen Falls exakt dort; am Tod ist der Character unter
  // dem Bildschirmrand.
  for (const [viewH, zoom, label] of
      [[590, 1.25, 'quer iPhone'], [720, 1.25, 'Desktop'],
       [360, 1.25, 'Split']]) {
    const ys = [open.top - p.h, open.top, open.top + UNIT,
      WORLD.h - p.h, deathY - 1, deathY];
    const cams = ys.map(y =>
      cameraYForPlayer({ ...p, y }, viewH, zoom));
    ok(cams.every(c => c === cams[0]),
      `Kamera bleibt im Loch stehen (${label}): ${cams}`);
    const visB = viewH / 2 + cams[0] + viewH / (2 * zoom);
    ok(Math.abs(visB - WORLD.h) < 1e-9 && deathY > visB,
      `unterste Hoehe ohne Spielbereich verlassen (${label}), ` +
      'Tod unter dem Bildschirmrand');
  }
  // Portrait mit Ausschnitt hoeher als die Map: Kamera bleibt
  // ebenfalls ganz normal (Oberkante geklemmt), keine Blende
  // Richtung Map-Boden wie in online-60.
  {
    const viewH = 1280, zoom = 0.55;
    const atGround = cameraYForPlayer(
      { ...p, y: open.top - p.h }, viewH, zoom);
    const atDeath = cameraYForPlayer(
      { ...p, y: deathY }, viewH, zoom);
    const rawDeath = deathY + p.h / 2 - viewH / 2;
    ok(atDeath === Math.max(rawDeath,
        viewH / (2 * zoom) - viewH / 2) && atDeath > atGround,
      'Portrait: normale Kamera, keine Todesfall-Blende');
  }
}

// Versperrt: drauf stehen geht, Stampfattacke oeffnet ganz,
// Abdeckung erscheint nach 8 s wieder
{
  const s = makeState('2p', { mapId: 'grassland', lives: 5 });
  const p = s.players[0], cov = s.deathHoles.find(h => h.covered);
  ok(!deathHoleOpen(s, cov), 'versperrt ist zu');
  p.x = cov.cx - p.w / 2; p.y = cov.top - p.h; p.vx = p.vy = 0;
  p.grounded = true;
  for (let i = 0; i < 60; i++) step(s, [{}, {}], 1 / 120);
  ok(p.lives === 5 && p.y + p.h <= cov.top + 2,
    'auf Abdeckung stehen ist sicher');
  p.y = cov.top - p.h - 160; p.vy = 900;
  p.poundPhase = 'fall'; p.grounded = false;
  for (let i = 0; i < 30; i++) step(s, [{}, {}], 1 / 120);
  ok(deathHoleOpen(s, cov), 'Stampfattacke oeffnet das Loch');
  ok([...s.brokenBlocks.keys()]
    .filter(k => k.endsWith(',' + cov.ty)).length === cov.width,
    'ganze Abdeckung zerstampft, nicht nur eine Kachel');
  for (let i = 0; i < 120 * 10; i++) step(s, [{}, {}], 1 / 120);
  ok(!deathHoleOpen(s, cov) && blockAt(cov.tx, cov.ty)?.deathCover,
    'Abdeckung nach 8 s wieder da');
}

// Letztes Leben im Loch = raus / Runde vorbei
{
  const s = makeState('2p', { mapId: 'pipes', lives: 1 });
  const p = s.players[0], open = s.deathHoles.find(h => !h.covered);
  p.x = open.cx - p.w / 2; p.y = open.top - p.h - 10; p.vy = 800;
  for (let i = 0; i < 180; i++) step(s, [{}, {}], 1 / 120);
  ok(p.lives === 0 && (p.out || s.over || s.roundIntermission),
    'letztes Leben im Loch beendet die Runde');
}

// Bot Stufe 10 springt ueber das Loch statt reinzufallen
{
  const s = makeState('cpu', { mapId: 'grassland', botLevel: 10,
    enemyCount: 0 });
  const bot = s.players[1], foe = s.players[0];
  const open = s.deathHoles.find(h => !h.covered);
  bot.x = open.x - 220; bot.y = open.top - bot.h;
  bot.grounded = true; bot.face = 1;
  let jumped = false;
  for (let i = 0; i < 120 * 4; i++) {
    foe.x = open.x + open.w + 260; foe.y = open.top - foe.h;
    foe.vx = foe.vy = 0;
    const inp = botInput(s, 1 / 120, 1);
    if (inp.jumpPressed) jumped = true;
    step(s, [{}, inp], 1 / 120);
  }
  ok(jumped, 'Bot springt am Loch');
  ok(bot.lives === s.livesSetting, 'Bot faellt nicht rein');
  ok(bot.x > open.x + open.w - 40, 'Bot kommt rueber');
}

// Checksum sieht Abdeckungs-Zustand (Online-Sync)
{
  const a = makeState('2p', { mapId: 'grassland' });
  const b = makeState('2p', { mapId: 'grassland' });
  ok(stateChecksum(a) === stateChecksum(b), 'Checksum gleich');
  const cov = a.deathHoles.find(h => h.covered);
  a.brokenBlocks.set(cov.tx + ',' + cov.ty, 8);
  ok(stateChecksum(a) !== stateChecksum(b),
    'Checksum unterscheidet offene Abdeckung');
}

const basic = fs.readFileSync(
  new URL('../src/basic.js', import.meta.url), 'utf8');
const html = fs.readFileSync(
  new URL('../index.html', import.meta.url), 'utf8');
ok(basic.includes('deathfall:[700,60'), 'Todesfall-Sound');
ok(!basic.includes('createLinearGradient(0, hole.top') &&
  !basic.includes('Gezackte Schachtwaende') &&
  basic.includes('KEINE schwarze Textur'),
  'keine schwarze Schacht-Textur, Hintergrund durchs Loch');
ok(basic.includes('Warnstreifen') && !basic.includes('\\u2620') &&
   !basic.includes('☠') && !html.includes('☠'),
  'Warnstreifen, KEIN Totenkopf-Symbol ueber Loechern');
ok(html.includes('Todeslöcher') && html.includes('zerstampfst'),
  'Hilfe erklaert Todesloecher');
ok(html.includes('Kamera bleibt dabei ganz normal'),
  'Hilfe: Kamera bleibt im Loch stehen');
ok(!basic.includes('fallSpan') &&
   !basic.includes('deathHoleForPlayer(state, state.players[vp.player])'),
  'keine Todesfall-Kamera-Blende mehr (online-60 raus)');
console.log(`death-holes tests ${n} ok`);
