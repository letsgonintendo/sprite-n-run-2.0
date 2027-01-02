// online-203 Online-Lag: Lockstep-Catch-up statt dauerhaft
// erhoehter Eingabe-Latenz nach Stall, Delay-Erhöhung bei
// wackeliger Verbindung, Paket bei Maskenwechsel, MQTT-
// Peer-Broker-Lernen, Dead Code entfernt. Keine Mechanik.
import assert from 'node:assert';
import fs from 'node:fs';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const online = await import('../src/online.js');
const { createLockstep, inputPacketMessage, applyInputMessage,
  adaptiveDelayFrames, ONLINE_LAG_SPEC, INPUT_PACKET_EVERY } = online;
ok(ONLINE_LAG_SPEC.version === 'online-203', 'spec version');
ok(ONLINE_LAG_SPEC.mechanicsChanged === false, 'keine Mechanik');

// setDelay: nur erhoehen, Luecke neutral, deterministisch
{
  const ls = createLockstep({ delay: 12 });
  for (let i = 0; i < 10; i++) ls.pushLocal(2);
  const raised = ls.setDelay(15);
  ok(raised && raised.from === 22 && raised.to === 25, 'gap frames');
  ok(ls.delay === 15, 'delay raised');
  ok(ls.setDelay(10) === null && ls.delay === 15, 'never lowers');
  // Frames 22..24 lokal neutral; Remote neutral -> take laeuft
  for (let f = 0; f < 40; f++) ls.pushRemote(f, 0);
  let taken = [];
  for (let i = 0; i < 25; i++) taken.push(ls.take());
  ok(taken.every(Boolean), 'take through gap');
  ok(taken[22].local === 0 && taken[24].local === 0, 'gap neutral');
  ok(ls.backlog() === 10 - 25, 'backlog definition');
}
// adaptives Delay: mehr Jitter-Puffer als online-201
ok(adaptiveDelayFrames(80, 10) >= 14, 'rtt80 buffer');
ok(adaptiveDelayFrames(40, 5) >= 12, 'rtt40 buffer');
ok(adaptiveDelayFrames(300, 60) <= 44, 'cap');

// Zwei-Peer-Simulation der neuen basic.js-Schleife:
// 600-ms-Stall darf die Eingabe-Latenz nicht dauerhaft
// erhoehen (online-201: 108 -> 450 ms fuer immer).
function simulate({ oneWay = 40, jitter = 15, stallMs = 600,
    delay = 12, secs = 20 } = {}) {
  const peers = [0, 1].map(() => ({ ls: createLockstep({ delay }),
    hist: [], acc: 0, waiting: false, waitingSince: 0, lat: [],
    lastPkt: -99, lastMask: null, eps: [] }));
  const wire = []; let rng = 42;
  const rnd = () => { rng = (rng * 1103515245 + 12345) &
    0x7fffffff; return rng / 0x7fffffff; };
  const dt = 1 / 120; let packets = 0;
  for (let raf = 0; raf < secs * 60; raf++) {
    const now = raf * 1000 / 60;
    for (let i = wire.length - 1; i >= 0; i--)
      if (wire[i].at <= now) { const w = wire.splice(i, 1)[0];
        applyInputMessage(w.msg,
          (f, m) => peers[w.to].ls.pushRemote(f, m)); }
    peers.forEach((p, idx) => {
      p.acc += Math.min(0.2, 1 / 60);
      const realSteps = Math.floor(p.acc / dt);
      p.acc -= realSteps * dt;
      for (let i = 0; i < realSteps; i++) {
        if (p.ls.backlog() >= 72) break;
        const sent = p.ls.pushLocal(raf % 90 < 45 ? 2 : 1026);
        p.hist[sent.frame] = sent.mask;
        const changed = sent.mask !== p.lastMask;
        if (sent.frame % INPUT_PACKET_EVERY === 0 ||
            (changed && sent.frame - p.lastPkt >= 2)) {
          p.lastPkt = sent.frame; p.lastMask = sent.mask;
          packets++;
          const pkt = inputPacketMessage(p.hist, sent.frame);
          delete pkt.ms;
          let at = now + oneWay + (rnd() * 2 - 1) * jitter;
          if (now / 1000 >= 5 && now / 1000 < 5 + stallMs / 1000)
            at += stallMs;
          wire.push({ at, to: 1 - idx, msg: pkt });
        }
      }
      const over = p.ls.backlog() - 4;
      const extra = over > 0 ? Math.min(6, Math.ceil(over / 6)) : 0;
      let budget = realSteps + extra;
      while (budget-- > 0) {
        const taken = p.ls.take();
        if (!taken) {
          if (!p.waiting) { p.waiting = true;
            p.waitingSince = now; }
          p.acc = 0; break;
        }
        if (p.waiting) {
          const w = now - p.waitingSince; p.waiting = false;
          if (w >= 100) {
            const eps = p.eps.filter(t => now - t < 15000);
            eps.push(now); p.eps = eps;
            if (eps.length >= 3 && p.ls.delay < 30) {
              p.eps = [];
              p.ls.setDelay(Math.min(30, p.ls.delay + 3));
            }
          }
        }
        p.lat.push((p.ls.scheduledFrame() + p.ls.delay -
          taken.frame) * 1000 / 120);
      }
    });
  }
  const lat = peers[0].lat;
  return { frames: lat.length,
    latAt: s => lat[Math.min(lat.length - 1,
      Math.floor(s * 120))], packets };
}
{
  const a = simulate({});
  ok(a.frames >= 2390, 'frames after stall ' + a.frames);
  ok(a.latAt(19) < 160, 'latency recovered ' + a.latAt(19));
  const c = simulate({ oneWay: 60, jitter: 40, stallMs: 1000,
    delay: 18 });
  ok(c.latAt(19) < 220, 'latency C recovered ' + c.latAt(19));
  const d = simulate({ stallMs: 0 });
  ok(d.frames === 2400 && d.latAt(19) < 130, 'clean run');
  ok(d.packets <= 2 * 20 * 45, 'packet rate bounded ' + d.packets);
}

// Quellen-Checks: Fix verdrahtet, Dead Code weg
const basic = fs.readFileSync(new URL('../src/basic.js',
  import.meta.url), 'utf8');
const menus = fs.readFileSync(new URL('../src/menus.js',
  import.meta.url), 'utf8');
const art = fs.readFileSync(new URL('../src/art.js',
  import.meta.url), 'utf8');
const onlineSrc = fs.readFileSync(new URL('../src/online.js',
  import.meta.url), 'utf8');
ok(basic.includes('ls.backlog() >= 72'), 'backlog cap');
ok(basic.includes('Math.min(6, Math.ceil(over / 6))'), 'catch-up');
ok(basic.includes('stallEpisodes'), 'delay raise episodes');
ok(menus.includes('changed&&f-onlineLastPacketFrame>=2'),
  'packet on mask change');
ok(onlineSrc.includes('publishTo'), 'mqtt peer broker');
ok(onlineSrc.includes('peerBroker'), 'mqtt learn broker');
for (const dead of ['portalListForMap', 'drawAnimeBolt',
    'fovForOrientation', 'INPUT_MODES'])
  ok(!basic.includes(dead), 'dead removed ' + dead);
for (const dead of ['fingerSegment', 'LEON_GAIT'])
  ok(!art.includes(dead), 'dead removed ' + dead);
console.log('online202 ok', n, 'checks');
