// Paralleles Bot-Training / Messung (Leon): Bot 10 gegen eine
// Stufe, mehrere Worker-Prozesse mit getrennten Seeds, Maps in
// Rotation (alle 17), Ergebnisse aggregiert. Deterministisch:
// jeder Shard ist seed-fest. Nur legitime Inputs (botInput,
// Press-Gate min. 0,10 s bei Stufe 10 wird mitgemessen).
// Nutzung: node tools/train-parallel.mjs [worker] [matchesProWorker]
//          [sekunden] [gegnerStufe] [seedStart]
// Beispiel: node tools/train-parallel.mjs 4 4 45 9 1
// (Debug-Fix 2026-12-31: importierte das laengst entfernte
// src/game.js und crashte sofort; jetzt src/basic.js.)
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

async function runShard(shard, matches, seconds, foeLevel, seedStart) {
  const { makeState, step, botInput } = await import('../src/basic.js');
  const { MAPS } = await import('../src/maps.js');
  const DT = 1 / 120;
  const out = { shard, matches: 0, wins: 0, losses: 0, draws: 0,
    spritesFor: 0, spritesAgainst: 0, kosFor: 0, kosAgainst: 0,
    errors: 0, nan: 0, minPressGap: Infinity };
  for (let i = 0; i < matches; i++) {
    const seed = seedStart + shard * matches + i;
    const map = MAPS[(seed - 1) % MAPS.length].id;
    try {
      const s = makeState('cpu', { map, seed, enemyCount: 0,
        portalPairCount: 0, botLevels: [10, foeLevel] });
      let lastPress = -Infinity;
      for (let f = 0; f < seconds / DT && !s.over; f++) {
        const inp = botInput(s, DT, 0);
        const press = inp.jumpPressed || inp.quickPressed ||
          inp.specialPressed || inp.shieldPressed || inp.grabPressed ||
          inp.poundPressed || inp.sprintPressed || inp.ladderPressed ||
          inp.cstickLeft || inp.cstickRight || inp.cstickUp ||
          inp.cstickDown;
        if (press) {
          if (lastPress > -Infinity)
            out.minPressGap = Math.min(out.minPressGap, s.t - lastPress);
          lastPress = s.t;
        }
        step(s, [inp, botInput(s, DT, 1)], DT);
      }
      const [a, b] = s.players;
      if (!Number.isFinite(a.x + a.y + b.x + b.y)) out.nan++;
      out.spritesFor += a.sprites || 0;
      out.spritesAgainst += b.sprites || 0;
      out.kosFor += a.kos || 0; out.kosAgainst += b.kos || 0;
      if (s.winner) (s.winner.id === 0 ? out.wins++ : out.losses++);
      else if ((a.sprites || 0) > (b.sprites || 0)) out.wins++;
      else if ((a.sprites || 0) < (b.sprites || 0)) out.losses++;
      else out.draws++;
      out.matches++;
    } catch (err) {
      out.errors++;
      console.error('shard', shard, 'seed', seed, map, err.message);
    }
  }
  return out;
}

if (process.argv[2] === '--shard') {
  const [, , , shard, matches, seconds, foeLevel, seedStart] =
    process.argv;
  const result = await runShard(Number(shard), Number(matches),
    Number(seconds), Number(foeLevel), Number(seedStart));
  process.send(result);
  process.exit(0);
} else {
  const workers = Math.max(1, Math.min(4, Number(process.argv[2] || 4)));
  const matches = Number(process.argv[3] || 4);
  const seconds = Number(process.argv[4] || 45);
  const foeLevel = Number(process.argv[5] || 9);
  const seedStart = Number(process.argv[6] || 1);
  const t0 = Date.now();
  const self = fileURLToPath(import.meta.url);
  const results = await Promise.all(
    Array.from({ length: workers }, (_, shard) =>
      new Promise((resolve, reject) => {
        const child = fork(self, ['--shard', String(shard),
          String(matches), String(seconds), String(foeLevel),
          String(seedStart)],
          { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
        child.on('message', resolve);
        child.on('error', reject);
        child.on('exit', code => {
          if (code !== 0) reject(new Error('shard ' + shard +
            ' exit ' + code));
        });
      })));
  const agg = { foeLevel, seedStart, workers, matches: 0, wins: 0,
    losses: 0, draws: 0, spritesFor: 0, spritesAgainst: 0,
    kosFor: 0, kosAgainst: 0, errors: 0, nan: 0,
    minPressGap: Infinity };
  for (const r of results) {
    for (const k of ['matches', 'wins', 'losses', 'draws', 'spritesFor',
      'spritesAgainst', 'kosFor', 'kosAgainst', 'errors', 'nan'])
      agg[k] += r[k];
    agg.minPressGap = Math.min(agg.minPressGap, r.minPressGap);
  }
  agg.minPressGap = Number.isFinite(agg.minPressGap)
    ? +agg.minPressGap.toFixed(3) : null;
  agg.wallSec = +((Date.now() - t0) / 1000).toFixed(1);
  console.log(JSON.stringify(agg, null, 1));
}
