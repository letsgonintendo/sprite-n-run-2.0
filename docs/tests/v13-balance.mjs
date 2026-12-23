// V13 balance: bot-vs-bot round robin over all 16 characters.
//
// Every pairing (120) plays three headless bot matches (level 7 vs
// level 7, so signatures/movement profiles are actually used), with
// rotating slots and a different map/seed per sample, to cancel
// map/side bias. That is 45 matches per character. Winner of a sample = more Sprites, tie-break lives left,
// then coins; a full tie counts as half a win for both.
//
// A character is a dominator/weakling when its winrate against the whole
// field leaves the 25-75% band (hard fail). The design target is the
// tighter 35-65% band, printed as a warning: with 45 matches per
// character the sample noise alone is ~7 points, so 35-65 as a hard
// threshold would flag noise, not imbalance.
//
// Env overrides for manual robustness checks (defaults = suite values):
//   V13_BALANCE_SECONDS=30   simulated seconds per pairing
//   V13_BALANCE_SEED=0       seed offset (different sample, same setup)
import { createMatch, updateMatch, blankInput } from '../src/game.js';
import { CHARACTERS } from '../src/config.js';

const DT = 1 / 60;
const SECONDS = Number(process.env.V13_BALANCE_SECONDS || 30);
const SAMPLES = Number(process.env.V13_BALANCE_SAMPLES || 3);
const SEED_OFF = Number(process.env.V13_BALANCE_SEED || 0);
const MAPS = ['grassland', 'pipes', 'beach', 'cybercity'];
const HARD_LO = 0.25, HARD_HI = 0.75;   // dominator / weakling
const SOFT_LO = 0.35, SOFT_HI = 0.65;   // design target band

const stats = new Map(CHARACTERS.map(c => [c.id, {
  id: c.id, name: c.name, matches: 0, wins: 0, draws: 0,
  sprites: 0, spritesAgainst: 0, deaths: 0, kills: 0, coins: 0,
  signatureUses: 0
}]));
const SIG_EVENTS = new Set(['chainStun', 'nukeLaunch', 'dumbbell', 'grenade',
  'shuriken', 'frost', 'lasso', 'leafarrow', 'cannon', 'katana', 'axe',
  'hack', 'powerup']);

const t0 = performance.now();
let pairings = 0;
for (let i = 0; i < CHARACTERS.length; i++) {
  for (let j = i + 1; j < CHARACTERS.length; j++) {
  for (let sample = 0; sample < SAMPLES; sample++) {
    // Rotate slot assignment and map so no character always starts on
    // the same side / map; sample 2 swaps slots vs sample 1.
    const swap = ((i + j) % 2 === 1) !== (sample % 2 === 1);
    const ids = swap ? [CHARACTERS[j].id, CHARACTERS[i].id]
                     : [CHARACTERS[i].id, CHARACTERS[j].id];
    const course = MAPS[(i * CHARACTERS.length + j + sample) % MAPS.length];
    const m = createMatch({
      mode: 'bot', course,
      seed: 1000 + SEED_OFF * 7919 + i * 31 + j + sample * 104729,
      botLevels: [7, 7], characters: ids,
      lives: 99, starsToWin: 99, starRespawnDelay: 3
    });
    m.state = 'playing'; m.countdown = 0;
    const inputs = [blankInput(), blankInput()];
    const sigUses = [0, 0];
    for (let s = 0; s < SECONDS / DT; s++) {
      updateMatch(m, inputs, DT);
      for (const e of m.events)
        if (SIG_EVENTS.has(e.type) && (e.player === 0 || e.player === 1))
          sigUses[e.player]++;
      m.events.length = 0;
      if (m.state !== 'playing') break;
    }
    pairings++;
    const [a, b] = m.players;
    const key = p => [p.score, p.lives, p.coins];
    const [ka, kb] = [key(a), key(b)];
    let result = 0; // 1 = slot0 wins, -1 = slot1 wins, 0 = draw
    for (let k = 0; k < 3 && result === 0; k++)
      result = Math.sign(ka[k] - kb[k]);
    for (const [slot, p, opp] of [[0, a, b], [1, b, a]]) {
      const st = stats.get(ids[slot]);
      st.matches++;
      st.sprites += p.score; st.spritesAgainst += opp.score;
      st.deaths += 99 - p.lives; st.kills += 99 - opp.lives;
      st.coins += p.coins; st.signatureUses += sigUses[slot];
      if (result === 0) { st.wins += 0.5; st.draws++; }
      else if ((result > 0) === (slot === 0)) st.wins += 1;
    }
  }
  }
}

const rows = [...stats.values()].map(st => ({
  ...st, winrate: st.wins / st.matches,
  spriteDiff: st.sprites - st.spritesAgainst
})).sort((x, y) => y.winrate - x.winrate || y.spriteDiff - x.spriteDiff);

console.log(`V13 balance round robin: ${pairings} matches (120 pairings), bot7 vs bot7, ` +
  `${SAMPLES}x${SECONDS}s each, maps ${MAPS.join('/')}, seed offset ${SEED_OFF}`);
console.log('char            win%   wins draws sprites  diff deaths kills coins sigUses');
for (const r of rows) {
  console.log(
    r.id.padEnd(15) +
    String(Math.round(r.winrate * 100)).padStart(4) + '% ' +
    r.wins.toFixed(1).padStart(5) + ' ' +
    String(r.draws).padStart(5) + ' ' +
    String(r.sprites).padStart(7) + ' ' +
    String(r.spriteDiff).padStart(5) + ' ' +
    String(r.deaths).padStart(6) + ' ' +
    String(r.kills).padStart(5) + ' ' +
    String(r.coins).padStart(5) + ' ' +
    String(r.signatureUses).padStart(7));
}
const dominators = rows.filter(r => r.winrate > HARD_HI);
const weaklings = rows.filter(r => r.winrate < HARD_LO);
const outsideTarget = rows.filter(r => r.winrate < SOFT_LO || r.winrate > SOFT_HI);
console.log(`runtime ${(performance.now() - t0) / 1000 | 0}s`);
if (outsideTarget.length)
  console.log('  warn outside 35-65% target: ' +
    outsideTarget.map(r => `${r.id} ${Math.round(r.winrate * 100)}%`).join(', '));
let failed = 0;
for (const r of dominators) { failed++; console.log(`  FAIL dominator ${r.id} ${Math.round(r.winrate * 100)}% > 75%`); }
for (const r of weaklings) { failed++; console.log(`  FAIL weakling ${r.id} ${Math.round(r.winrate * 100)}% < 25%`); }
if (!failed) console.log('  ok   no dominator/weakling (all winrates 25-75%)');
console.log(`\n${failed ? 0 : 1} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
