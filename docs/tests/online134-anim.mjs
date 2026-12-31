// online-145 Animation: alle 19 Atlanten/Posen geprueft,
// Fehlframes aus eigenen Posen ersetzt, Frame-Zeit aus
// Strecke/Zustand statt Weltzeit, Hitbox = Sprite.
import assert from 'node:assert'; import fs from 'node:fs';
import { CHAR_IDS, makePlayer, playerBodyBox, animStateFor,
  animProgressFor, animFrameTimeFor, modelBoxFor } from '../src/basic.js';
import { frameForState, seqForState, CHAR_POSE_SEQ,
  CHAR_FRAME_BOX } from '../src/art.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const base = (over = {}) => ({ ...makePlayer(0, 100), y: 400,
  grounded: true, vx: 0, vy: 0, face: 1, charId: 'leon', ...over });

// Ducken/Schild: eine stabile Halte-Pose je Charakter,
// kein 14-fps-Rotieren durch Liege-/Ballposen mehr.
for (const id of CHAR_IDS) for (const st of ['duck', 'shield']) {
  const frames = new Set([0, 0.1, 0.5, 1.3, 4].map(t =>
    frameForState(id, st, t, 0)));
  ok(frames.size === 1, id + ' ' + st + ' haelt Pose ' +
    [...frames].join(','));
  ok(seqForState(id, st).length === 1, id + ' ' + st + ' 1 Frame');
}
// Victory steht (kein Liegen), Neutralkick ohne Ruecken-/
// Kleid-/Gefallen-Frame, Pound ohne Liege-Frame im Sturz.
ok(!seqForState('wikingerin', 'victory').includes(90) &&
   !seqForState('wikingerin', 'victory').includes(92),
   'wikingerin victory steht');
ok(!seqForState('cyberpunk', 'victory').includes(90) &&
   !seqForState('rennfahrerin', 'victory').includes(90),
   'cyberpunk/rennfahrerin victory steht');
for (const id of ['piratin']) // cowboy Frame 50 ist jetzt Kick
  ok(!seqForState(id, 'neutralkick').includes(50),
    id + ' neutralkick ohne Ruecken-Frame 50');
for (const id of []) // bollec/magierin Frame 53 jetzt Kick-Pose
  ok(!seqForState(id, 'neutralkick').includes(53),
    id + ' neutralkick ohne Gefallen-Frame 53');
for (const id of ['bollec', 'cowboy', 'waldlaeuferin', 'piratin', 'can'])
  ok(!seqForState(id, 'pound').includes(63),
    id + ' pound ohne Liege-Frame 63');
ok(!seqForState('cyberpunk', 'slide').some(f => f >= 54 && f <= 59),
  'cyberpunk slide keine Laufposen');
// Leon: keine Nachbar-Cape-Fragmente mehr in den Sequenzen.
for (const st of ['run', 'fall', 'grab', 'launch', 'ko'])
  ok(!seqForState('leon', st).some(f =>
    [7, 9, 21, 88].includes(f)),
    'leon ' + st + ' fragmentfrei ' + seqForState('leon', st));
// Jede Override-Pose ist ein eigener Atlas-Frame mit Box.
for (const [id, states] of Object.entries(CHAR_POSE_SEQ))
  for (const [st, seq] of Object.entries(states))
    for (const f of seq)
      ok(CHAR_FRAME_BOX[id][f][0] > 0, id + ' ' + st + ' f' + f + ' Box');

// Lauf-Frame aus Strecke: gleiche runPhase = gleicher Frame
// unabhaengig von Weltzeit, ein Zyklus = 6 Frames, Hurtbox
// folgt exakt diesem Frame.
{
  const p = base({ vx: 300, runPhase: Math.PI });
  const f1 = frameForState('leon', 'run', animFrameTimeFor(p, 0), null);
  const f2 = frameForState('leon', 'run', animFrameTimeFor(p, 99), null);
  ok(f1 === f2, 'run frame distanz- statt weltzeitbasiert');
  const cyc = new Set();
  for (let i = 0; i < 6; i++) {
    const q = base({ vx: 300, runPhase: i * Math.PI / 3 + 0.01 });
    cyc.add(frameForState('leon', 'run', animFrameTimeFor(q, 0), null));
  }
  ok(cyc.size >= 4, 'run Zyklus zeigt Posen ' + [...cyc].join(','));
  const box = playerBodyBox(p);
  const m = modelBoxFor('leon', 'run', f1);
  ok(Math.abs(box.w - m.w) < 1e-9 && Math.abs(box.h - m.h) < 1e-9,
    'run hurtbox = gezeichneter Frame');
  const idleA = animFrameTimeFor(base({ id: 0 }), 5);
  const idleB = animFrameTimeFor(base({ id: 1 }), 5);
  ok(idleA !== idleB, 'idle je Spieler versetzt, kein Gleichschritt');
}
// Zustands-Progress: Sprung/Fall an vy, Hurt/Pound an Timern.
ok(animProgressFor(base({ grounded: false, vy: -900 })) === 0,
  'jump start progress 0');
ok(animProgressFor(base({ grounded: false, vy: -100 })) > 0.85,
  'jump apex progress ~1');
ok(animProgressFor(base({ grounded: false, vy: 450 })) === 0.5,
  'fall progress an vy');
ok(animProgressFor(base({ hitAnimT: 0.30 })) === 0 &&
   animProgressFor(base({ hitAnimT: 0.01 })) > 0.9,
   'hurt progress am Timer, einmal durch');
ok(animProgressFor(base({ poundPhase: 'hover', poundT: 0.22 })) === 0 &&
   animProgressFor(base({ poundPhase: 'fall' })) === 0.5,
   'pound schwebe->sturz-key, kein Rotieren');
ok(animStateFor(base({ ducking: true })) === 'duck' &&
   animProgressFor(base({ ducking: true })) === 0, 'duck haelt');
// Paper-Drehung: Hurtbox schrumpft mit dem Bild.
{
  const still = playerBodyBox(base());
  const turn = playerBodyBox(base({ turnT: 0.09, turnFrom: -1,
    turnTo: 1 }));
  ok(turn.w < still.w * 0.5,
    'paper-turn hurtbox folgt Bild ' + turn.w.toFixed(1) +
    ' < ' + still.w.toFixed(1));
  ok(Math.abs((turn.x + turn.w / 2) - (still.x + still.w / 2)) < 1e-9,
    'paper-turn Mitte bleibt');
}
// Draw-Ausrichtung im Code: Sprite-Mitte ohne Lean, kein
// Squash, kein Energie-Ring, Smear am Waffenarm.
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const art = fs.readFileSync(root + 'src/art.js', 'utf8');
ok(basic.includes('cx: x + p.w / 2'), 'sprite-mitte = hurtbox-mitte');
ok(basic.includes('const squash = 1;'), 'kein squash am sprite');
ok(!basic.includes('ctx.ellipse(cx, y + 48, 42, 52'),
  'kein energie-ring um koerper');
ok(basic.includes('segs.push([shoulder, elbow, hand]);'),
  'smear am schlagenden arm');
ok(art.includes('ctx.translate(P.cx + (atlas ? 0 : f * lunge * 7)'),
  'atlas ohne lunge-versatz');
ok(art.includes('ctx.rotate((atlas ? 0 : lean) + slideRot)'),
  'atlas ohne lean-rotation');
console.log('online134-anim', n, 'ok');
