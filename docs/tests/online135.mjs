// online-135/136: Animation Progress KO/Launch/Respawn/Edge/
// Wall/Victory statt Weltzeit-Loop, Sound-Stufen Shieldbreak/
// Stun/Belohnung/Lasso, Maps-Invarianten alle 17, Bot
// Detour-Eskalation, Debug Mindmap/Bericht/docs=web.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto'; import path from 'node:path';
import { makePlayer, makeState, step, botInput, animStateFor,
  animProgressFor, playerBodyBox, MOVE, ATTACK_SPEC, RESPAWN_SPEC }
  from '../src/basic.js';
import { frameForState, seqForState, modelBoxFor, decoKind,
  fragileBlockKind, FRAGILE_BLOCK_KINDS } from '../src/art.js';
import { MAPS, blockRuleViolations, spawnSurfaceRow }
  from '../src/maps.js';
import { sfxPriorityFor, themeForCourse, MUSIC_THEMES }
  from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const base = (over = {}) => ({ ...makePlayer(0, 100), y: 400,
  grounded: true, vx: 0, vy: 0, face: 1, charId: 'leon', ...over });

// --- Animation ---
// Wall: vy-Deckel 175 erreicht jetzt Progress 1 und Frame 2.
{
  const p = base({ grounded: false, wallSliding: true,
    vy: MOVE.wallSlideSpeed });
  ok(animStateFor(p) === 'wall', 'wall state');
  ok(animProgressFor(p) === 1, 'wall progress 1 bei Rutsch-Max');
  const seq = seqForState('leon', 'wall');
  ok(frameForState('leon', 'wall', 0, animProgressFor(p)) ===
     seq[seq.length - 1], 'wall 2. Frame sichtbar');
  ok(animProgressFor(base({ grounded: false, wallSliding: true,
    vy: 0 })) === 0, 'wall progress 0 bei vy 0');
}
// KO/Launch/Respawn/Edge: Timer-Progress, kein Weltzeit-Loop.
ok(animProgressFor(base({ coffinT: ATTACK_SPEC.coffinTime })) === 0 &&
   animProgressFor(base({ coffinT: 0.01 })) > 0.9,
   'ko progress am Sarg-Timer');
ok(animProgressFor(base({ knockFlightT: 0.9,
     knockFlightTotal: 0.9 })) === 0 &&
   animProgressFor(base({ knockFlightT: 0.1,
     knockFlightTotal: 0.9 })) > 0.85,
   'launch progress an Flugdauer');
ok(animProgressFor(base({ respawnWaitT: RESPAWN_SPEC.seconds,
     grounded: false })) === 0 &&
   animProgressFor(base({ respawnWaitT: 0.1,
     grounded: false })) > 0.9,
   'respawn progress am Countdown');
ok(animProgressFor(base({ ledgeHang: true })) === 0,
   'edge hang haelt Pose');
ok(animProgressFor(base({ edgePullT: 0.1, edgePullDur: 0.4 })) ===
   0.75, 'edge pull progress am Pull-Timer');
// Victory ohne victoryT (Intermission) haelt Endpose statt Loop.
{
  const p = base({ victoryT: 0 });
  const st = { roundIntermission: { winnerId: p.id } };
  ok(animStateFor(p, st) === 'victory', 'victory intermission');
  ok(animProgressFor(p, st) === 1, 'victory haelt Endpose');
}

// --- Sound ---
ok(sfxPriorityFor('shieldbreak') === 6, 'shieldbreak Hit-Stufe');
ok(sfxPriorityFor('shieldblock') === 6, 'shieldblock Hit-Stufe (online-164)');
ok(sfxPriorityFor('canstun') === 6, 'canstun Hit-Stufe');
for (const k of ['coin', 'coindose', 'spritespawn', 'spritesteal',
    'chestopen', 'enemycoin', 'edgelasso'])
  ok(sfxPriorityFor(k) === 3, k + ' ueber Whiff-Stufe');
ok(sfxPriorityFor('whiff') === 2 && sfxPriorityFor('jump') === 1,
   'Whiff/Jump unveraendert');

// --- Maps: Invarianten alle 17 ---
const root = path.resolve(path.dirname(
  new URL(import.meta.url).pathname), '../..');
const SOLID = new Set(['#', '=', '?', 'B', 'P']);
ok(MAPS.length === 17, '17 Maps');
for (const m of MAPS) {
  ok(blockRuleViolations(m).length === 0, m.id + ' Block-Regeln');
  ok(fs.existsSync(path.join(root, 'docs/assets/bg',
    m.theme.bg + '.webp')), m.id + ' BG-Datei ' + m.theme.bg);
  const theme = themeForCourse(m.id);
  ok(theme && MUSIC_THEMES[theme.id || theme] !== undefined ||
     Object.values(MUSIC_THEMES).includes(theme),
     m.id + ' Musik-Theme');
  ok(FRAGILE_BLOCK_KINDS.includes(fragileBlockKind(m.theme)),
     m.id + ' Fragile-Kind');
  ok(decoKind(m.theme.deco), m.id + ' Deco-Kind');
  ok(m.signature?.weather && m.signature?.mood &&
     m.signature.elements?.length === 3, m.id + ' Signatur');
  const rows = m.spawns.map(x => spawnSurfaceRow(m, x));
  ok(rows.every(r => r >= 0), m.id + ' Spawn-Oberflaechen');
  ok(Math.max(...rows) - Math.min(...rows) <= 3,
     m.id + ' Spawn-Hoehen-Spreizung <=3 Reihen: ' + rows);
  for (const [x, y] of m.sprites) {
    ok(!SOLID.has(m.grid[y][x]), m.id + ' Sprite-Spot frei ' + x + ',' + y);
    let sup = false;
    for (let d = 1; d <= 4 && y + d < 30; d++)
      if (SOLID.has(m.grid[y + d][x]) || m.grid[y + d][x] === 'L')
        sup = true;
    ok(sup, m.id + ' Sprite-Spot Support ' + x + ',' + y);
  }
  for (const c of m.coins) {
    const [x, y] = Array.isArray(c) ? c : [c.x, c.y];
    ok(!SOLID.has(m.grid[y][x]), m.id + ' Coin frei ' + x + ',' + y);
  }
  // Todesloecher nur Bodenreihe, pipes bewusst ohne.
  for (let y = 0; y < 29; y++)
    ok(!m.grid[y].includes('H'), m.id + ' kein H ueber Reihe 29');
}

// --- Bot: Detour-Eskalation ab 4. Trigger am selben Ort ---
{
  const setup = chain => {
    const s = makeState('cpu', { map: 'grassland', seed: 4,
      enemyCount: 0, portalPairCount: 0, botLevels: [10, 7] });
    for (let i = 0; i < 60; i++) step(s, [{}, {}], 1 / 120);
    const me = s.players[0], foe = s.players[1];
    foe.x = me.x + 900; foe.y = me.y;
    s.sprite.active = true; s.sprite.x = me.x + 1000;
    s.sprite.y = me.y;
    me._botStuckT = 0.5; me._botDetourCd = 0; me._botDetourT = 0;
    me._botSampleT = 0; me.attackT = 0; me.charging = false;
    if (chain) {
      me._botDetourChain = 2; me._botDetourChainT = s.t;
      me._botDetourChainX = me.x; me._botDetourChainY = me.y;
    }
    botInput(s, 1 / 120, 0);
    return me;
  };
  const normal = setup(false), esc = setup(true);
  ok(normal._botDetourT > 0 && normal._botDetourT <= 0.95,
     'normaler Detour 0,95 s: ' + normal._botDetourT);
  ok(esc._botDetourT > 1.3, 'Eskalation 1,4 s: ' + esc._botDetourT);
  ok(esc._botDetourDir === -normal._botDetourDir,
     'Eskalation andere Richtung ' + normal._botDetourDir +
     ' -> ' + esc._botDetourDir);
}


// --- Naechste Runde online-164 (uncommitted) ---
// Animation: Hurtbox nutzt denselben State wie Draw.
{
  const p = base({ victoryT: 0 });
  const st = { roundIntermission: { winnerId: p.id } };
  const box = playerBodyBox(p, p.x, st);
  const model = modelBoxFor(p.charId, 'victory',
    frameForState(p.charId, 'victory', 0, 1));
  ok(Math.abs(box.w - model.w) < 0.01 &&
     Math.abs(box.h - model.h) < 0.01,
     'Victory-Intermission Hurtbox = Draw-Frame');
}
// Sound: Treffer-/Bewegungs-/Belohnungs-Stufen.
for (const k of ['upswingslam', 'upwhirlfinisher', 'headbonk',
    'wallbump', 'blockbump', 'cankick'])
  ok(sfxPriorityFor(k) === 6, k + ' Hit-Stufe');
for (const k of ['ballcancel', 'ballinert', 'flameflight'])
  ok(sfxPriorityFor(k) === 5, k + ' Special-Stufe');
for (const k of ['duck', 'wallslide', 'sprinton', 'sprintoff',
    'fastfall', 'dropthrough', 'ledgehang', 'ledgeclimb',
    'paperturn', 'ballroll'])
  ok(sfxPriorityFor(k) === 1, k + ' Bewegungs-Stufe');
for (const k of ['pocket', 'itemcatch', 'itemfly', 'dose',
    'drink', 'respawn', 'respawntick', 'portal', 'enemy',
    'ledgeroll'])
  ok(sfxPriorityFor(k) === 3, k + ' Signal-Stufe ueber Whiff');
// Maps: BFS-Erreichbarkeit, Spawn-Kopffreiheit, keine Duplikate.
{
  const SOLID2 = new Set(['#', '=', '?', 'B', 'P', 'H']);
  for (const m of MAPS) {
    const W = m.grid[0].length;
    const free = (x, y) => x >= 0 && x < W && y >= 0 && y < 30 &&
      !SOLID2.has(m.grid[y][x]);
    const stand = (x, y) => free(x, y) && y + 1 < 30 &&
      SOLID2.has(m.grid[y + 1][x]);
    const seen = new Set(), q = [];
    for (const sx of m.spawns) {
      const sy = spawnSurfaceRow(m, sx) - 1;
      ok(free(sx, sy) && free(sx, sy - 1),
        m.id + ' Spawn-Kopffreiheit ' + sx);
      if (free(sx, sy)) { seen.add(sx + ',' + sy); q.push([sx, sy]); }
    }
    while (q.length) {
      const [x, y] = q.shift(), cand = [[x - 1, y], [x + 1, y],
        [x, y + 1]];
      if (m.grid[y][x] === 'L') cand.push([x, y - 1]);
      if (stand(x, y) || m.grid[y][x] === 'L')
        for (let dx = -4; dx <= 4; dx++)
          for (let dy = -4; dy <= 0; dy++) cand.push([x + dx, y + dy]);
      for (let [nx, ny] of cand) {
        nx = ((nx % W) + W) % W;
        if (free(nx, ny) && !seen.has(nx + ',' + ny)) {
          seen.add(nx + ',' + ny); q.push([nx, ny]);
        }
      }
    }
    for (const [x, y] of m.sprites)
      ok(seen.has(x + ',' + y), m.id + ' Sprite erreichbar ' + x + ',' + y);
    for (const c of m.coins) {
      const [x, y] = Array.isArray(c) ? c : [c.x, c.y];
      ok(seen.has(x + ',' + y) || [[1,0],[-1,0],[0,1],[0,-1]]
        .some(([dx, dy]) => seen.has((x + dx) + ',' + (y + dy))),
        m.id + ' Coin erreichbar ' + x + ',' + y);
    }
    ok(new Set(m.coins.map(c => c.join(','))).size === m.coins.length,
      m.id + ' keine Coin-Duplikate');
    ok(new Set(m.sprites.map(c => c.join(','))).size ===
      m.sprites.length, m.id + ' keine Sprite-Duplikate');
  }
}
// Bot: Castle Seed 11 Pipe-Whiff-Loop (beide schlugen 3,3 s
// durch eine Pipe, Stuck zaehlte nie) ist geheilt.
{
  const s = makeState('cpu', { map: 'castle', seed: 11,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  for (let i = 0; i < 12 * 120 && !s.over; i++)
    step(s, [botInput(s, 1 / 120, 0), botInput(s, 1 / 120, 1)],
      1 / 120);
  const [a, b] = s.players;
  ok(a.x < 2120 || b.percent < 83 || a.percent < 150,
    'Castle Pipe-Loop geheilt: a.x=' + Math.round(a.x) +
    ' b%=' + Math.round(b.percent));
}

// --- Debug: Mindmap/Berichte/docs=web ---
const mm = fs.readFileSync(path.join(root, 'mindmap.html'), 'utf8');
ok(mm.includes('"online134"'), 'Mindmap-Knoten online134');
ok(mm.includes('"online135"'), 'Mindmap-Knoten online135');
ok(fs.existsSync(path.join(root, 'BERICHT-ONLINE-134.md')),
   'Bericht online-134 existiert');
ok(fs.existsSync(path.join(root, 'BERICHT-ONLINE-135.md')),
   'Bericht online-135 existiert');
const hash = p => crypto.createHash('sha256')
  .update(fs.readFileSync(p)).digest('hex');
for (const f of fs.readdirSync(path.join(root, 'docs/src'))
    .filter(f => f.endsWith('.js')))
  ok(hash(path.join(root, 'docs/src', f)) ===
     hash(path.join(root, 'web/src', f)), 'docs=web src/' + f);
for (const f of ['index.html', 'sw.js'])
  ok(hash(path.join(root, 'docs', f)) ===
     hash(path.join(root, 'web', f)), 'docs=web ' + f);
const html = fs.readFileSync(path.join(root, 'docs/index.html'),
  'utf8');
ok(html.includes('online-164'), 'Cache-Version online-164');
console.log('online135', n, 'ok');
