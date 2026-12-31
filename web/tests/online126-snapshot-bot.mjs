// online-130: Snapshot-Chunking >16 KB (Chunks <=12 KB,
// Reassembly, alte Einzel-Snapshot, Timeout) + Bot-Navigation
// vertikal/Waypoints (Plattformkante/Leiter statt Decke/Wand,
// legitime Inputs, Press-Abstand >= 0,10 s).
import assert from 'node:assert'; import fs from 'node:fs';
import { chunkSnapshotMessage, createSnapshotReassembler,
  SNAPSHOT_CHUNK_THRESHOLD, SNAPSHOT_CHUNK_MAX_CHARS,
  SNAPSHOT_CHUNK_TIMEOUT_MS } from '../src/online.js';
import { makeState, step, botInput, UNIT } from '../src/basic.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const root = new URL('../', import.meta.url).pathname;

// --- Snapshot-Chunking ---
const bigState = { players: [{ name: 'A' }, { name: 'B' }],
  blob: 'x"\\\nü'.repeat(6000) }; // Escaping muss mitzaehlen
const big = { type: 'snapshot', epoch: 7, state: bigState,
  cfg: { course: 'Grasland' }, chars: ['leon', 'mori'],
  names: ['A', 'B'], reconnect: 1 };
ok(JSON.stringify(big).length > SNAPSHOT_CHUNK_THRESHOLD,
  'Test-Snapshot >16 KB');
const chunks = chunkSnapshotMessage(big);
ok(chunks.length > 1, 'grosser Snapshot wird gesplittet');
ok(chunks.every(c => c.type === 'snapshot-chunk' &&
  typeof c.id === 'string' && c.id.length > 0 &&
  c.epoch === 7 && Number.isInteger(c.index) &&
  c.total === chunks.length && typeof c.data === 'string'),
  'Chunk-Felder type/id/epoch/index/total/data');
ok(chunks.every((c, i) => c.index === i), 'Index-Reihenfolge');
ok(chunks.every(c =>
  JSON.stringify(c).length <= SNAPSHOT_CHUNK_MAX_CHARS),
  'jeder Chunk kodiert <=12 KB Zeichen');
ok(chunks.map(c => c.data).join('') === JSON.stringify(big),
  'data-Stuecke ergeben exakt das Original-JSON');
// Deterministisch: gleicher Input -> gleiche Chunks inkl. id
assert.deepStrictEqual(chunkSnapshotMessage(big), chunks); n++;
assert.deepStrictEqual(
  chunkSnapshotMessage(big, { id: 'c-test-7-1' }),
  chunkSnapshotMessage(big, { id: 'c-test-7-1' })); n++;

// Reassembly: Reihenfolge egal, Duplikate ok
{
  const r = createSnapshotReassembler();
  const shuffled = [...chunks].reverse();
  let full = null;
  for (const c of shuffled) {
    full = r.push(c, 1000) || full;
    r.push(c, 1000); // Duplikat darf nichts kaputt machen
  }
  assert.deepStrictEqual(full, big); n++;
  ok(r.pendingCount() === 0, 'Assembly nach Komplettierung leer');
}
// Kleine + alte Einzel-Snapshot unveraendert akzeptiert
{
  const small = { type: 'snapshot', epoch: 1, state: { a: 1 } };
  assert.deepStrictEqual(chunkSnapshotMessage(small), [small]); n++;
  const r = createSnapshotReassembler();
  ok(r.push(small, 0) === small, 'alte Einzel-Snapshot akzeptiert');
  const lobby = { type: 'to-lobby', epoch: 2, snapshot: { b: 2 } };
  ok(r.push(lobby, 0) === lobby, 'alte to-lobby akzeptiert');
  // Grosse to-lobby (Snapshot darin) chunked + reassembliert
  const bigLobby = { type: 'to-lobby', epoch: 3,
    snapshot: bigState, names: ['A', 'B'] };
  const lc = chunkSnapshotMessage(bigLobby);
  ok(lc.length > 1, 'grosse to-lobby wird gesplittet');
  let full = null;
  for (const c of lc) full = r.push(c, 500) || full;
  assert.deepStrictEqual(full, bigLobby); n++;
}
// Fehlende Chunks: Timeout verwirft, Nachzuegler ignoriert
{
  const r = createSnapshotReassembler();
  ok(r.push(chunks[0], 10000) === null, 'Teil-Assembly offen');
  ok(r.pendingCount() === 1, 'Teil-Assembly gezaehlt');
  r.prune(10000 + SNAPSHOT_CHUNK_TIMEOUT_MS + 1);
  ok(r.pendingCount() === 0, 'Timeout verwirft fehlende Chunks');
  let full = null;
  for (const c of chunks.slice(1))
    full = r.push(c, 10000 + SNAPSHOT_CHUNK_TIMEOUT_MS + 2) || full;
  ok(full === null, 'spaete Nachzuegler komplettieren nicht');
  ok(r.pendingCount() === 0, 'keine Zombie-Assembly');
}
// Widerspruch / Muell wird verworfen, nie geworfen
{
  const r = createSnapshotReassembler();
  r.push(chunks[0], 0);
  ok(r.push({ ...chunks[1], total: chunks.length + 1 }, 1) === null,
    'total-Widerspruch verworfen');
  ok(r.pendingCount() === 0, 'Assembly nach Widerspruch weg');
  ok(r.push({ type: 'snapshot-chunk', id: 'x', epoch: 1,
    index: 0, total: 9999, data: 'a' }, 2) === null,
    'total-Deckel greift');
  ok(r.push({ type: 'snapshot-chunk', id: 'x', epoch: 1,
    index: 5, total: 2, data: 'a' }, 2) === null,
    'index ausserhalb verworfen');
  ok(r.push(null, 2) === null && r.push({ type: 'input' }, 2) === null,
    'Muell/fremde Typen ignoriert');
  // Epoch-Widerspruch zwischen Chunks
  const r2 = createSnapshotReassembler();
  r2.push(chunks[0], 0);
  ok(r2.push({ ...chunks[1], epoch: 8 }, 1) === null &&
    r2.pendingCount() === 0, 'epoch-Widerspruch verworfen');
}
// Menus-Verdrahtung: senden + empfangen ueber Chunk-Helfer
{
  const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
  ok(menus.includes('chunkSnapshotMessage') &&
    menus.includes('createSnapshotReassembler') &&
    menus.includes("msg.type==='snapshot-chunk'"),
    'menus sendet/empfaengt Snapshot-Chunks');
  ok((menus.match(/sendOnlineSnapshotMessage\(/g) || []).length >= 4,
    'alle Snapshot-Sende-Stellen chunked (Snapshot/to-lobby/Reconnect)');
}

// --- Bot-Waypoints ---
const idle = { left: false, right: false, up: false, down: false,
  jump: false, jumpPressed: false, quick: false, quickPressed: false,
  special: false, specialPressed: false, shield: false,
  shieldPressed: false, grab: false, grabPressed: false,
  pound: false, poundPressed: false, ladder: false,
  ladderPressed: false, sprint: false, sprintPressed: false };
const DT = 1 / 120;
// Eigene Test-Map: solide Plattform Reihe 7 (Spalten 14-25
// bzw. volle Breite), Boden Reihe 14, optional Leiter x=10.
function testMap({ fullPlatform = false, ladder = false } = {}) {
  const grid = Array.from({ length: 15 }, () => '.'.repeat(40));
  const put = (ty, from, to, ch) => {
    const row = grid[ty].split('');
    for (let x = from; x <= to; x++) row[x] = ch;
    grid[ty] = row.join('');
  };
  put(7, fullPlatform ? 0 : 14, fullPlatform ? 39 : 25, '#');
  put(14, 0, 39, '#');
  if (ladder) for (let ty = 7; ty < 14; ty++) put(ty, 10, 10, 'L');
  return { id: 'arena', name: 'Waypoint-Test', width: 40,
    theme: { skyTop: '#000', skyBottom: '#111', ground: '#888',
      groundDark: '#666', top: '#aaa', topLight: '#ccc',
      hill: '#333', hillDark: '#222', accent: '#f80',
      accent2: '#0ff', deco: 'arena', sun: '#ff0', dark: true },
    grid, coins: [], sprites: [[5, 12]], spawns: [5, 34],
    hazards: [], ladders: ladder
      ? [{ x: 10, top: 7, bottom: 14, topDir: 1, botDir: 0 }] : [] };
}
function setup(opts, botTile, foeTile, botRow, foeRow) {
  const s = makeState('cpu', { map: testMap(opts), enemyCount: 0,
    botLevel: 10, seed: 42, coinCount: 0, portalPairCount: 0 });
  const [foe, bot] = s.players;
  const place = (p, tile, row) => {
    p.x = tile * UNIT + (UNIT - p.w) / 2;
    p.y = row * UNIT - p.h; p.vx = 0; p.vy = 0;
    p.grounded = true; p.face = 1;
  };
  place(bot, botTile, botRow); place(foe, foeTile, foeRow);
  foe.face = -1; foe.sprites = 2; bot.sprites = 1;
  s.sprite.active = false; s.droppedSprites = [];
  s.enemies = []; s.projectiles = [];
  return { s, foe, bot };
}
const pressKeys = ['jumpPressed', 'quickPressed', 'attackPressed',
  'specialPressed', 'shieldPressed', 'grabPressed', 'poundPressed',
  'ladderPressed', 'sprintPressed', 'cstickLeft', 'cstickRight',
  'cstickUp', 'cstickDown'];
function simulate(s, seconds) {
  const pressTimes = [];
  // Erreichte Hoehe waehrend der Simulation (Audit
  // 2026-12-31): Endposition nach 9 s Kampf gegen den
  // idle-Gegner ist Zufall (Sprung/Kampf), entscheidend
  // ist, dass die Zielebene erreicht wurde.
  let minFeet = Infinity, maxFeet = -Infinity;
  for (let i = 0; i < seconds / DT && !s.over; i++) {
    const inp = botInput(s, DT, 1);
    if (pressKeys.some(k => inp[k])) pressTimes.push(s.t);
    step(s, [idle, inp], DT);
    const feet = s.players[1].y + s.players[1].h;
    minFeet = Math.min(minFeet, feet);
    maxFeet = Math.max(maxFeet, feet);
  }
  pressTimes.minFeet = minFeet; pressTimes.maxFeet = maxFeet;
  return pressTimes;
}
const pressGapOk = times => times.every((t, i) =>
  i === 0 || t - times[i - 1] >= 0.10 - 1e-9);

// Hoch: Bot unter solider Plattform, Gegner oben drauf Mitte.
// Statt in die Decke zu springen: zur naeheren Kante (rechts).
{
  const { s, bot } = setup({}, 20, 20, 14, 7);
  const inp = botInput(s, DT, 1);
  ok(bot._botWaypoint?.kind === 'edge' && bot._botWaypoint.wantUp,
    'Waypoint Plattformkante hoch: ' + JSON.stringify(bot._botWaypoint));
  ok(inp.right && !inp.left && !inp.jumpPressed,
    'Bot laeuft zur Kante statt Decken-Sprung');
  const times = simulate(s, 9);
  ok(times.minFeet <= 7 * UNIT + 4,
    'Bot erreicht Plattform oben, minFeet=' + Math.round(times.minFeet));
  ok(pressGapOk(times), 'Press-Abstand >=0,10s (hoch)');
}
// Runter: Bot auf solider Plattform, Gegner unten Mitte.
// Statt auf der Decke zu stehen: zur Kante und fallen.
{
  const { s, bot } = setup({}, 20, 20, 7, 14);
  const inp = botInput(s, DT, 1);
  ok(bot._botWaypoint?.kind === 'edge' && !bot._botWaypoint.wantUp,
    'Waypoint Plattformkante runter: ' +
    JSON.stringify(bot._botWaypoint));
  ok(inp.right && !inp.left, 'Bot laeuft zur Kante runter');
  const times = simulate(s, 9);
  ok(times.maxFeet >= 14 * UNIT - 4,
    'Bot erreicht Boden unten, maxFeet=' + Math.round(times.maxFeet));
  ok(pressGapOk(times), 'Press-Abstand >=0,10s (runter)');
}
// Leiter: Plattform volle Breite (keine Kante), Leiter links.
{
  const { s, bot } = setup({ fullPlatform: true, ladder: true },
    20, 20, 14, 7);
  const inp = botInput(s, DT, 1);
  ok(bot._botWaypoint?.kind === 'ladder' && bot._botWaypoint.wantUp,
    'Waypoint Leiter hoch: ' + JSON.stringify(bot._botWaypoint));
  ok(inp.left && !inp.right, 'Bot laeuft zur Leiter');
  const times = simulate(s, 14);
  ok(times.minFeet <= 7 * UNIT + 4,
    'Bot klettert auf Plattform, minFeet=' + Math.round(times.minFeet));
  ok(pressGapOk(times), 'Press-Abstand >=0,10s (Leiter)');
}
// Deterministisch: identischer Zustand -> identischer Input
{
  const a = setup({}, 20, 20, 14, 7);
  const b = setup({}, 20, 20, 14, 7);
  const ia = botInput(a.s, DT, 1), ib = botInput(b.s, DT, 1);
  assert.deepStrictEqual(ia, ib); n++;
  assert.deepStrictEqual(a.bot._botWaypoint, b.bot._botWaypoint); n++;
}
// Gleiches Level: kein Waypoint, normales Kampf-Routing bleibt
{
  const { s, bot } = setup({}, 16, 20, 14, 14);
  botInput(s, DT, 1);
  ok(bot._botWaypoint === null, 'kein Waypoint auf gleicher Hoehe');
}
console.log('online126-snapshot-bot ok', n);
