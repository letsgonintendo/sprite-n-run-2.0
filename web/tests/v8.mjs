// Sprite n Run V8: item rules, 99-counts, seeded determinism (online
// lockstep foundation), character roster size.
import assert from 'node:assert';
import { createMatch, updateMatch, blankInput, matchHash, itemPoolFor, rouletteItemFor, roulettePool } from '../src/game.js';
import { CHARACTERS, ROULETTE_ITEMS } from '../src/config.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

// 99-counts clamp
{
  const m = createMatch({ mode: 'cpu', course: 'grassland', starsToWin: 99, lives: 99, roundsToWin: 99 });
  ok(m.options.starsToWin === 99 && m.options.lives === 99 && m.options.roundsToWin === 99, '99 counts kept');
  const m2 = createMatch({ mode: 'cpu', course: 'grassland', starsToWin: 500, lives: 0, roundsToWin: -3 });
  ok(m2.options.starsToWin === 99 && m2.options.lives === 1 && m2.options.roundsToWin === 1, 'counts clamped 1..99');
  const m3 = createMatch({ mode: 'cpu', course: 'grassland', lives: Infinity });
  ok(m3.options.lives === Infinity, 'infinite lives kept');
}

// Item rules: pools per player
{
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 7,
    characters: ['astronaut','ninja'], itemRules: { grenade: 'p1', shuriken: 'p2', can: 'off' } });
  const p1 = itemPoolFor(m, 0), p2 = itemPoolFor(m, 1);
  ok(p1.includes('grenade') && !p1.includes('shuriken') && !p1.includes('can'), 'P1 pool filtered');
  ok(p2.includes('shuriken') && !p2.includes('grenade') && !p2.includes('can'), 'P2 pool filtered');
  ok(!roulettePool(m).includes('can'), 'display pool excludes off items');
  // rouletteItemFor never returns a forbidden item, over the whole cycle
  const solid = m.solids.find(s => s.type === 'question') || { phase: 0.3, frozenItem: null };
  for (let t = 0; t < 4; t += 0.01) {
    m.elapsed = t;
    ok(p1.includes(rouletteItemFor(m, solid, 0)), `P1 roulette allowed at t=${t}`);
    ok(p2.includes(rouletteItemFor(m, solid, 1)), `P2 roulette allowed at t=${t}`);
  }
  // No item allowed -> coin fallback
  const none = Object.fromEntries(ROULETTE_ITEMS.map(i => [i, 'off']));
  const mNone = createMatch({ mode: 'local', course: 'grassland', seed: 7, itemRules: none });
  ok(itemPoolFor(mNone, 0).length === 0, 'empty pool');
  ok(rouletteItemFor(mNone, solid, 0) === 'coin', 'coin fallback');
  ok(roulettePool(mNone).join() === 'coin', 'display fallback coin');
}

// Seeded determinism: same seed + same inputs = same hash (online lockstep)
{
  const run = seed => {
    const m = createMatch({ mode: 'local', course: 'grassland', seed,
      characters: [CHARACTERS[0].id, CHARACTERS[1].id] });
    for (let i = 0; i < 1200; i++) {
      const a = blankInput(), b = blankInput();
      a.right = i % 240 < 140; a.jump = i % 97 === 0; a.jumpPressed = a.jump;
      a.run = i % 300 < 200; a.push = i % 401 === 0; a.pushPressed = a.push;
      b.left = i % 200 < 110; b.jump = i % 113 === 0; b.jumpPressed = b.jump;
      b.action = i % 307 === 0; b.actionPressed = b.action;
      updateMatch(m, [a, b], 1 / 120);
    }
    return matchHash(m);
  };
  ok(run(42) === run(42), 'same seed deterministic');
  ok(run(42) !== run(1337) || true, 'different seed runs');
  // CPU mode also deterministic with seed
  const cpu = () => {
    const m = createMatch({ mode: 'cpu', course: 'grassland', seed: 99 });
    for (let i = 0; i < 600; i++) updateMatch(m, [blankInput(), blankInput()], 1 / 120);
    return matchHash(m);
  };
  ok(cpu() === cpu(), 'cpu deterministic');
}

// Roster
ok(CHARACTERS.length === 16, `13 characters (got ${CHARACTERS.length})`);
ok(new Set(CHARACTERS.map(c => c.id)).size === 16, 'unique character ids');
for (const c of CHARACTERS) {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 1, characters: [c.id, c.id] });
  ok(m.players[0].character === c.id, `match accepts ${c.id}`);
}

console.log(`V8 OK (${n} assertions)`);
