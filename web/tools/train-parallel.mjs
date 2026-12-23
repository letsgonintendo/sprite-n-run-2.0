// V13.2 paralleles Bot-Training / Stresstest (Leon): mehrere
// Worker-Prozesse mit getrennten Seeds/Maps/Charakteren/Stufen,
// Ergebnisse werden aggregiert. Determinismus: jeder Shard ist
// seed-fest, Aggregation ist reihenfolge-unabhaengig (Summen).
// Nutzung: node tools/train-parallel.mjs [worker] [matchesProWorker] [sekunden]
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const COURSES = ['grassland', 'cave', 'volcano', 'cybercity', 'ghosthouse', 'beach'];
const CHARS = ['astronaut', 'ninja', 'leon', 'mori', 'eduard', 'roboter', 'samurai', 'magierin'];

async function runShard(shard, matches, seconds) {
  const { createMatch, updateMatch, blankInput } = await import('../src/game.js');
  const DT = 1 / 120;
  const out = { shard, matches: 0, steps: 0, wins: {}, audit: null, errors: 0, nan: 0, hits: 0, kos: 0, kosByLevel: {}, kosByCourse: {}, scoreByChar: {} };
  const auditAgg = { maxButtons: 0, maxNewPresses: 0, minDirFlipMs: Infinity, contradictions: 0, deferred: 0, dropped: 0 };
  for (let i = 0; i < matches; i++) {
    const seed = 1000 * (shard + 1) + i * 17;
    const course = COURSES[(shard + i) % COURSES.length];
    const c1 = CHARS[(shard * 3 + i) % CHARS.length];
    const c2 = CHARS[(shard * 5 + i + 3) % CHARS.length];
    const level = [4, 7, 9, 10][(shard + i) % 4];
    try {
      const m = createMatch({ mode: 'bot', course, seed, lives: Infinity, starsToWin: 99,
        characters: [c1, c2], botLevels: [level, level], enemyCount: 12, coinCount: 12 });
      m.state = 'playing'; m.countdown = 0;
      const steps = Math.round(seconds / DT);
      for (let sIdx = 0; sIdx < steps; sIdx++) {
        updateMatch(m, [blankInput(), blankInput()], DT);
        out.steps++;
        for (const e of m.events) {
          if (e.type === 'punchHit') out.hits++;
          if (e.type === 'death') { out.kos++;
            out.kosByLevel[level] = (out.kosByLevel[level] || 0) + 1;
            out.kosByCourse[course] = (out.kosByCourse[course] || 0) + 1; }
        }
        m.events.length = 0;
        if (m.state !== 'playing') break;
      }
      for (const p of m.players) {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) out.nan++;
        const a = p.botAudit;
        if (a) {
          auditAgg.maxButtons = Math.max(auditAgg.maxButtons, a.maxButtons);
          auditAgg.maxNewPresses = Math.max(auditAgg.maxNewPresses, a.maxNewPresses);
          auditAgg.minDirFlipMs = Math.min(auditAgg.minDirFlipMs, a.minDirFlipMs);
          auditAgg.contradictions += a.contradictions;
          auditAgg.deferred += a.deferred;
          auditAgg.dropped += a.dropped;
        }
      }
      out.scoreByChar[c1] = (out.scoreByChar[c1] || 0) + m.players[0].score;
      out.scoreByChar[c2] = (out.scoreByChar[c2] || 0) + m.players[1].score;
      const w = m.players[0].score === m.players[1].score ? 'draw'
        : m.players[0].score > m.players[1].score ? c1 : c2;
      out.wins[w] = (out.wins[w] || 0) + 1;
      out.matches++;
    } catch (err) {
      out.errors++;
      console.error('shard', shard, 'match', i, err.message);
    }
  }
  out.audit = auditAgg;
  return out;
}

if (process.argv[2] === '--shard') {
  const shard = Number(process.argv[3]);
  const matches = Number(process.argv[4] || 8);
  const seconds = Number(process.argv[5] || 45);
  const result = await runShard(shard, matches, seconds);
  process.send(result);
  process.exit(0);
} else {
  const workers = Math.min(4, Number(process.argv[2] || 4));
  const matches = Number(process.argv[3] || 8);
  const seconds = Number(process.argv[4] || 45);
  const t0 = Date.now();
  const self = fileURLToPath(import.meta.url);
  const results = await Promise.all(Array.from({ length: workers }, (_, shard) =>
    new Promise((resolve, reject) => {
      const child = fork(self, ['--shard', String(shard), String(matches), String(seconds)],
        { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      child.on('message', resolve);
      child.on('error', reject);
      child.on('exit', code => { if (code !== 0) reject(new Error('shard ' + shard + ' exit ' + code)); });
    })));
  const wallSec = (Date.now() - t0) / 1000;
  const agg = { workers, matches: 0, steps: 0, wins: {}, errors: 0, nan: 0, hits: 0, kos: 0, kosByLevel: {}, kosByCourse: {}, scoreByChar: {},
    audit: { maxButtons: 0, maxNewPresses: 0, minDirFlipMs: Infinity, contradictions: 0, deferred: 0, dropped: 0 } };
  for (const r of results) {
    agg.matches += r.matches; agg.steps += r.steps; agg.errors += r.errors;
    agg.nan += r.nan; agg.hits += r.hits; agg.kos += r.kos;
    for (const [k, v] of Object.entries(r.wins)) agg.wins[k] = (agg.wins[k] || 0) + v;
    for (const f of ['kosByLevel', 'kosByCourse', 'scoreByChar'])
      for (const [k, v] of Object.entries(r[f] || {})) agg[f][k] = (agg[f][k] || 0) + v;
    agg.audit.maxButtons = Math.max(agg.audit.maxButtons, r.audit.maxButtons);
    agg.audit.maxNewPresses = Math.max(agg.audit.maxNewPresses, r.audit.maxNewPresses);
    agg.audit.minDirFlipMs = Math.min(agg.audit.minDirFlipMs, r.audit.minDirFlipMs);
    agg.audit.contradictions += r.audit.contradictions;
    agg.audit.deferred += r.audit.deferred;
    agg.audit.dropped += r.audit.dropped;
  }
  const simSec = agg.steps / 120;
  console.log(JSON.stringify({ ...agg, wallSec: +wallSec.toFixed(1),
    simMinutes: +(simSec / 60).toFixed(1),
    speedupVsRealtime: +(simSec / wallSec).toFixed(1) }, null, 1));
}
