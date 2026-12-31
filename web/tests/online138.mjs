// online-150: Ledge-Roll Ball-State/Hurtbox, Sound-Stufen
// throwdown/shieldblock + dynamische SFX-Arten, Maps
// Leiter-Exit-Kopffreiheit, Bot Leiter-Exit, Debug
// Mindmap/Bericht/docs=web.
import assert from 'node:assert'; import fs from 'node:fs';
import crypto from 'node:crypto'; import path from 'node:path';
import { makePlayer, makeState, botInput, animStateFor,
  playerBodyBox, ATTACK_SPEC, UNIT } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
import { sfxPriorityFor, SFX_EXTRA_SPEC } from '../src/music.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const root = path.resolve(path.dirname(
  new URL(import.meta.url).pathname), '../..');

// --- Animation: Ledge-Roll ist Ball, Hurtbox = Ball ---
{
  const p = { ...makePlayer(0, 100), y: 400, grounded: true,
    vx: 520, vy: 0, face: 1, charId: 'leon',
    ledgeRollT: 0.3, ledgeRollDur: 0.5 };
  ok(animStateFor(p) === 'ball', 'ledge-roll State ball');
  const b = playerBodyBox(p), r = ATTACK_SPEC.footballR;
  ok(b.w === r * 2 && b.h === r * 2, 'ledge-roll Hurtbox Ball');
  ok(Math.abs(b.x + r - (p.x + p.w / 2)) < 0.001 &&
     Math.abs(b.y + r - (p.y + p.h / 2)) < 0.001,
     'ledge-roll Hurtbox zentriert wie Draw');
  const q = { ...p, ledgeRollT: 0 };
  ok(animStateFor(q) === 'run', 'ohne Rolle weiter run');
}

// --- Sound: Stufen + dynamische Arten haben eine Spec ---
ok(sfxPriorityFor('throwdown') === 6, 'throwdown Hit');
ok(sfxPriorityFor('shieldblock') === 6, 'shieldblock Hit');
ok(sfxPriorityFor('throwup') === 3 &&
   sfxPriorityFor('shieldhold') === 3, 'Wurf/Schild-Hold 3');
ok(sfxPriorityFor('ladderslide') === 1, 'ladderslide Bewegung');
{
  const basic = fs.readFileSync(path.join(root,
    'web/src/basic.js'), 'utf8');
  const used = new Set();
  for (const m of basic.matchAll(
    /bumpMoveSound\(state, '([a-z0-9]+)'\)|_moveSound = '([a-z0-9]+)'/g))
    used.add(m[1] || m[2]);
  // Ternar-Emissionen (online-137-Audit uebersah sie):
  // 'throw' + throwDir wird unten expandiert.
  for (const at of basic.matchAll(/bumpMoveSound\(state,/g)) {
    const win = basic.slice(at.index, at.index + 220);
    for (const m of win.matchAll(/\? '([a-z0-9]+)'|: '([a-z0-9]+)'/g))
      used.add(m[1] || m[2]);
  }
  for (const d of ['up', 'down', 'back', 'forward'])
    used.add('throw' + d);
  const specSrc = basic.slice(basic.indexOf('const MOVE_SOUND_SPEC'),
    basic.indexOf('};', basic.indexOf('const MOVE_SOUND_SPEC')));
  const spec = new Set([...specSrc.matchAll(/([a-z0-9]+):\[/g)]
    .map(m => m[1]));
  ok(used.size >= 105, 'SFX-Arten emittiert: ' + used.size);
  for (const k of used)
    ok(spec.has(k) || SFX_EXTRA_SPEC[k],
      'SFX-Spec vorhanden: ' + k);
  for (const k of ['enemyghost', 'enemyflap', 'ladderslide',
      'hurthead', 'hurtlegs', 'hurtbody', 'step',
      'sprintstep', 'triple', 'throwdown'])
    ok(used.has(k), 'dynamische Art erfasst: ' + k);
}

// --- Maps: Leiter-Exit-Kopffreiheit alle 17 ---
const SOLID = new Set(['#', '=', '?', 'B', 'P']);
for (const m of MAPS) {
  const at = (x, y) => m.grid[y]?.[((x % m.width) + m.width) % m.width];
  ok(m.ladders.length >= 11, m.id + ' Leitern ' + m.ladders.length);
  for (const L of m.ladders) {
    ok(SOLID.has(at(L.x + L.topDir, L.top)),
      m.id + ' Leiter-Top-Exit Flaeche ' + L.x + ',' + L.top);
    ok(!SOLID.has(at(L.x + L.topDir, L.top - 1)),
      m.id + ' Leiter-Top-Kopffreiheit ' + L.x + ',' + L.top);
    if (L.botDir)
      ok(!SOLID.has(at(L.x + L.botDir, L.bottom - 1)),
        m.id + ' Leiter-Fuss-Kopffreiheit ' + L.x + ',' + L.bottom);
  }
}

// --- Bot: Ziel ueber Leiter-Top -> aussteigen statt abspringen ---
{
  const s = makeState('cpu', { map: 'ice', seed: 512,
    enemyCount: 0, portalPairCount: 0, botLevels: [10, 9] });
  const me = s.players[0], foe = s.players[1];
  const lad = s.map.ladders.find(l => l.x === 69 && l.top === 2);
  ok(!!lad, 'Ice Leiter 69 vorhanden');
  me.x = lad.x * UNIT + UNIT / 2 - me.w / 2;
  me.y = 90; me.vx = 0; me.vy = -255; me.grounded = false;
  me.climbing = true; me.ladder = lad; me.face = 1;
  me._botClimbT = 0; me._botClimbY = me.y;
  foe.x = 10 * UNIT; foe.y = 26 * UNIT; foe.percent = 150;
  s.sprite.x = 70 * UNIT + UNIT / 2; s.sprite.y = UNIT + UNIT / 2;
  s.sprite.active = true;
  const inp = botInput(s, 1 / 60, 0);
  ok(inp.up && !inp.jumpPressed,
    'Bot klettert zum Exit statt abzuspringen');
}

// --- Debug: Mindmap/Berichte/docs=web ---
const mm = fs.readFileSync(path.join(root, 'mindmap.html'), 'utf8');
ok(mm.includes('"online138"'), 'Mindmap-Knoten online138');
ok(fs.existsSync(path.join(root, 'BERICHT-ONLINE-138.md')),
   'Bericht online-150 existiert');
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
ok(html.includes('online-150'), 'Cache-Version online-150');
console.log('online138', n, 'ok');
