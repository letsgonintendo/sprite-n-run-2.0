// Maps/Sound Debug Audit (online-165 Basis): Leitern, die die
// Block-Reparatur entwertet hatte (Ausstieg in die Luft),
// Sprite-Spots auf Muenzen/Spawn/Grubenboden, Auffuell-Muenzen
// im Boden/Todesloch, tote Sound-Register-Eintraege, Sound-
// Zaehler-Replay bei Matchstart/Snapshot, Jingle-Alias-Doppel.
import assert from 'node:assert'; import fs from 'node:fs';
import { MAPS, spawnSurfaceRow } from '../src/maps.js';
import { makeState, SOUND_AUDIT } from '../src/basic.js';
import { planSfxQueue, createMusicEngine } from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const solid = c => c !== '.' && c !== 'L';
const loopDist = (W, a, b) =>
  Math.min(Math.abs(a - b), W - Math.abs(a - b));

ok(MAPS.length === 17, '17 Maps');
for (const m of MAPS) {
  // Jede Leiter: Plattform am Kopf in Ausstiegsrichtung,
  // Landung am Fuss (Boden darunter oder Seite), L-Zellen
  // exakt die Leiterzellen.
  let lCells = 0;
  for (const row of m.grid) for (const c of row)
    if (c === 'L') lCells++;
  let ladderCells = 0;
  for (const l of m.ladders) {
    ladderCells += l.bottom - l.top;
    const side = m.grid[l.top]
      [(l.x + l.topDir + m.width) % m.width];
    ok(solid(side), `${m.id} Leiter ${l.x},${l.top} Kopf-Plattform`);
    ok(l.bottom >= 30 || solid(m.grid[l.bottom][l.x]) ||
       l.botDir !== 0, `${m.id} Leiter ${l.x},${l.top} Fuss-Landung`);
    for (let y = l.top; y < l.bottom; y++)
      ok(m.grid[y][l.x] === 'L', `${m.id} Leiterzelle ${l.x},${y}`);
  }
  ok(lCells === ladderCells, m.id + ' L-Zellen = Leitern');
  ok(m.ladders.length >= 11, m.id + ' Leitern ' + m.ladders.length);

  // Sprite-Spots: keine Muenze darunter, nicht am Spawn,
  // nicht ueber Grubenboden (Todesloch).
  const coinCells = new Set(m.coins.map(p => p.join(',')));
  ok(m.sprites.length === 10, m.id + ' 10 Sprite-Spots');
  for (const [x, y] of m.sprites) {
    ok(!coinCells.has(x + ',' + y),
      `${m.id} Sprite nicht auf Muenze ${x},${y}`);
    let surface = -1;
    for (let yy = y + 1; yy < 30; yy++)
      if (solid(m.grid[yy][x])) { surface = yy; break; }
    ok(surface > y && m.grid[surface][x] !== 'H',
      `${m.id} Sprite ${x},${y} nicht ueber Grubenboden`);
    for (const sp of m.spawns)
      ok(!(loopDist(m.width, sp, x) <= 2 &&
           y >= spawnSurfaceRow(m, sp) - 3),
        `${m.id} Sprite ${x},${y} nicht am Spawn ${sp}`);
  }
  // Keine Map-Muenze direkt am Spawn (Gratis-Vorteil).
  for (const [x, y] of m.coins)
    if (y >= 25) for (const sp of m.spawns)
      ok(loopDist(m.width, sp, x) > 1,
        `${m.id} Muenze ${x},${y} nicht am Spawn ${sp}`);

  // Auffuellen auf 50 Muenzen: alle in freier Zelle, keine
  // im Boden/Todesloch, keine auf Sprite-Spot/Spawn, keine
  // Duplikate, Anzahl erreicht.
  const s = makeState('cpu', { map: m.id, coinCount: 50,
    enemyCount: 0, portalPairCount: 0 });
  ok(s.coins.length === 50, m.id + ' 50 Muenzen aufgefuellt');
  const seen = new Set();
  for (const c of s.coins) {
    ok(s.map.grid[c.ty][c.tx] === '.',
      `${m.id} Muenze frei ${c.tx},${c.ty} (${s.map.grid[c.ty][c.tx]})`);
    ok(!m.sprites.some(([x, y]) => x === c.tx && y === c.ty),
      `${m.id} Muenze nicht auf Sprite ${c.tx},${c.ty}`);
    ok(!(c.ty >= 25 && m.spawns.includes(c.tx)),
      `${m.id} Auffuell-Muenze nicht am Spawn ${c.tx},${c.ty}`);
    ok(!seen.has(c.tx + ',' + c.ty), m.id + ' Muenze doppelt');
    seen.add(c.tx + ',' + c.ty);
  }
}

// Sound-Register: keine toten Arten mehr (Truhe bleibt offen,
// +3-Muenzen/Item-Box-Sound gibt es nicht), Item-Box klingt
// als Truhe.
const auditKinds = Object.values(SOUND_AUDIT);
for (const dead of ['coin3', 'itembox', 'chestclose'])
  ok(!auditKinds.includes(dead), 'Register ohne tote Art ' + dead);
ok(SOUND_AUDIT.itemBox === 'chestopen', 'Item-Box = Truhen-Sound');

// Zaehler-Replay: Matchstart + Snapshot gleichen die
// Seen-Zaehler ab und verwerfen die stale Queue.
const basic = fs.readFileSync(
  new URL('../src/basic.js', import.meta.url), 'utf8');
ok(basic.includes('function syncSoundSeen()'),
  'syncSoundSeen vorhanden');
ok(/syncSoundSeen\(\); \/\/ vor Countdown/.test(basic),
  'Matchstart gleicht Sound-Zaehler vor Countdown ab');
ok(basic.includes('state.moveSoundQueue = []; syncSoundSeen();'),
  'Snapshot verwirft stale Sound-Queue + Zaehler');

// planSfxQueue: kaputtes maxVoices darf nicht alle Sounds
// schlucken.
ok(planSfxQueue(['jump', 'smash'], { maxVoices: NaN }).length === 2,
  'planSfxQueue NaN maxVoices plant trotzdem');
ok(planSfxQueue(['jump'], { maxVoices: 0 }).length === 1,
  'planSfxQueue maxVoices 0 -> mindestens 1 Stimme');

// Jingle-Aliase: win + victory (bzw. lose + defeat) im
// selben Moment spielen nur einmal.
{
  const param = () => ({ value: 0, setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  let buffers = 0;
  const ctx = { currentTime: 10, sampleRate: 48000,
    state: 'running', destination: node(),
    resume: async () => {},
    createGain: () => ({ gain: param(), connect() {},
      disconnect() {} }),
    createOscillator: () => ({ type: 'sine',
      frequency: param(), detune: param(), connect() {},
      disconnect() {}, start() {}, stop() {} }),
    createBiquadFilter: () => ({ type: 'lowpass',
      frequency: param(), Q: param(), connect() {},
      disconnect() {} }),
    createStereoPanner: () => ({ pan: param(), connect() {},
      disconnect() {} }),
    createConvolver: () => ({ buffer: null, connect() {},
      disconnect() {} }),
    createDelay: () => ({ delayTime: param(), connect() {},
      disconnect() {} }),
    createDynamicsCompressor: () => ({ threshold: param(),
      ratio: param(), attack: param(), release: param(),
      connect() {} }),
    createBuffer: (ch, len) =>
      ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ buffer: null, connect() {},
      disconnect() {}, start() { buffers++; }, stop() {} }) };
  const eng = createMusicEngine(
    { volume: 0.7, audioContextFactory: () => ctx });
  ok(eng.jingle('win') === true, 'win-Jingle spielt');
  const afterWin = buffers;
  ok(afterWin > 0, 'win-Jingle erzeugt Noten');
  ok(eng.jingle('victory') === true && buffers === afterWin,
    'victory-Alias kein Doppel-Jingle');
  ctx.currentTime += 1;
  ok(eng.jingle('lose') === true && buffers > afterWin,
    'lose-Jingle spielt danach');
  const afterLose = buffers;
  ok(eng.jingle('defeat') === true && buffers === afterLose,
    'defeat-Alias kein Doppel-Jingle');
}
console.log('maps-sound-debug', n, 'ok');
