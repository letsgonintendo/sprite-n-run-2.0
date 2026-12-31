// Audit A: Hitbox = Modell (alle 19), AnimState-Prioritaeten,
// tote Moves entfernt, Tint nur Modellpixel, Fussanker.
import assert from 'node:assert'; import fs from 'node:fs';
import { CHAR_IDS, modelBoxFor, playerBodyBox, animStateFor,
  animProgressFor, quickKindFor, FIGHT, QUICK_KINDS, DUCK_TOP,
  makePlayer } from '../src/basic.js';
import { LEON_ATLAS, frameForState } from '../src/art.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const base = (over = {}) => ({ ...makePlayer(0, 100), y: 400,
  grounded: true, vx: 0, vy: 0, face: 1, charId: 'leon', ...over });

// Alle 19: Hurtbox = gemessene Modellbox, Unterkante = Fussanker
ok(CHAR_IDS.length === 19, '19 Charaktere');
for (const id of CHAR_IDS) {
  const p = base({ charId: id });
  const box = playerBodyBox(p), model = modelBoxFor(id, 'idle', frameForState(id,'idle',0,null));
  ok(Math.abs(box.w - model.w) < 1e-9 &&
     Math.abs(box.h - model.h) < 1e-9, id + ' Hurtbox = Modellbox');
  ok(Math.abs(box.y + box.h - (p.y + p.h)) < 1e-9,
     id + ' Unterkante = Physik-Unterkante (Fussanker)');
  ok(box.w > 30 && box.w < 85 && box.h > 96 && box.h < 120,
     id + ' sichtbar treffbar, nicht leer: ' +
     box.w.toFixed(1) + 'x' + box.h.toFixed(1));
  const duck = playerBodyBox(base({ charId: id, ducking: true }));
  ok(Math.abs(duck.y - (400 + DUCK_TOP)) < 1e-9 && duck.h === 54,
     id + ' Duck-Box oben bei y+DUCK_TOP, Draw gleich skaliert');
  ok(modelBoxFor(id, 'duck').drawH < model.drawH,
     id + ' Duck-Draw skaliert mit der Box');
}
const leonIdle = playerBodyBox(base());
ok(leonIdle.w < 60, 'Leon Idle nicht 116 leer: ' + leonIdle.w.toFixed(1));
ok(playerBodyBox(base({ vx: 400, sprinting: true })).w > leonIdle.w,
   'Leon Sprint-Envelope breiter als Idle (Modell folgt Pose)');

// AnimState-Prioritaeten erreichbar
ok(animStateFor(base({ attackKind: 'screw', attackT: 0.5,
  football: true })) === 'screw', 'screw nicht von ball maskiert');
ok(animStateFor(base({ football: true, doubleBall: true })) === 'ball',
   'Doppelsprung-Ball bleibt ball');
ok(animStateFor(base({ charging: true, chargeT: 1.2 })) === 'charge',
   'Laden = charge');
ok(Math.abs(animProgressFor(base({ charging: true, chargeT: 1.2 })) -
  0.5) < 1e-9, 'charge-Progress = Ladestand');
ok(animProgressFor(base({ charging: true, chargeT: 2.4 })) === 1,
   'voll geladen = letztes Charge-Frame');
ok(animStateFor(base({ attackKind: 'charge', attackT: 0.2 })) === 'fire',
   'Feuern = fire');
ok(animStateFor(base({ holding: true })) === 'grab',
   'Grab-Halten = grab (nicht idle/run)');
ok(animStateFor(base({ holding: true, vx: 300 })) === 'grab',
   'Grab-Halten schlaegt Run');
ok(animStateFor(base({ charging: true, hitAnimT: 0.2 })) === 'hurt',
   'hurt schlaegt Laden');
ok(animStateFor(base({ ducking: true, damageTintT: 0.2 })) === 'hurt',
   'hurt schlaegt Ducken');
ok(animStateFor(base({ shielding: true, hitAnimT: 0.2 })) === 'hurt',
   'hurt schlaegt Schild-Pose');
ok(animStateFor(base({ landPulse: 0.8 })) === 'land', 'land erreichbar');
ok(animStateFor(base({ landingLag: 0.1 })) === 'land',
   'land ueber Landing-Lag');
ok(animStateFor(base({ shieldBreakT: 1.5, shielding: true })) === 'dizzy',
   'Schildbruch = dizzy');
ok(animStateFor(base({ victoryT: 2 })) === 'victory',
   'victory erreichbar');
ok(animStateFor(base(), { roundIntermission: { winnerId: 0 } }) ===
  'victory', 'victory ueber Runden-Intermission');
ok(animStateFor(base({ knockFlightT: 0.3 })) === 'launch',
   'launch erreichbar');
ok(animStateFor(base({ respawnWaitT: 2 })) === 'respawn',
   'respawn erreichbar');
ok(animStateFor(base({ attackKind: 'jab', attackT: 0.4,
  grounded: false })) === 'neutralkick',
   'Luft-Neutral = Spin-Kick-Frame, nicht Jab-Punch');
ok(animStateFor(base({ attackKind: 'missile', attackT: 0.4 })) ===
  'rocket', 'Rakete = rocket');
ok(animStateFor(base({ vx: 200, sprinting: true })) === 'sprint',
   'Sprint-State am Toggle, nicht an Tempo-Schwelle');
ok(animStateFor(base({ vx: 400, sprinting: false })) === 'run',
   'schnell ohne Sprint-Toggle = run');
const spot = base({ dodgeT: 0.21, dodgeKind: 'spot' });
ok(Math.abs(animProgressFor(spot) - 0.5) < 1e-9,
   'Spot-Dodge-Progress an echter Dauer 0,42 s');
// Jeder gesetzte State hat eine Atlas-Sequenz (Leon)
for (const p of [base(), base({ vx: 100 }), base({ vx: 100, sprinting: true }),
  base({ grounded: false, vy: -100 }), base({ grounded: false, vy: 100 }),
  base({ ducking: true }), base({ shielding: true }),
  base({ dodgeT: 0.2, dodgeKind: 'roll' }), base({ hitAnimT: 0.2 }),
  base({ landPulse: 0.8 }), base({ shieldBreakT: 1 }),
  base({ victoryT: 1 }), base({ charging: true }),
  base({ holding: true }), base({ climbing: true }),
  base({ respawnWaitT: 1 }), base({ knockFlightT: 0.2 })]) {
  const st = animStateFor(p);
  ok(LEON_ATLAS.anims[st]?.length >= 2, 'Atlas-Sequenz fuer ' + st);
}
for (const kind of Object.keys(FIGHT.attacks)) {
  const st = animStateFor(base({ attackKind: kind,
    attackT: FIGHT.attacks[kind].time / 2,
    football: kind === 'screw' }));
  ok(LEON_ATLAS.anims[st]?.length >= 3,
     kind + ' -> State ' + st + ' mit Sequenz');
}

// Tote Moves: kein Input erzeugt sie, keine Definition mehr
for (const k of ['side', 'up', 'nair', 'fair', 'bair', 'uair'])
  ok(!FIGHT.attacks[k] && !QUICK_KINDS.includes(k), 'tot entfernt ' + k);
for (const grounded of [true, false])
  for (const up of [false, true]) for (const down of [false, true])
    for (const left of [false, true]) for (const right of [false, true]) {
      const kind = quickKindFor({ up, down, left, right },
        base({ grounded, vx: grounded ? 400 : 0 }));
      ok(QUICK_KINDS.includes(kind),
         'quickKindFor nur lebende Moves: ' + kind);
    }

// Tint + Fussanker im Draw-Code (Verhalten: Offscreen statt
// Haupt-Canvas, Anker ohne Bob/Gait-Versatz)
const root = new URL('../', import.meta.url).pathname;
const art = fs.readFileSync(root + 'src/art.js', 'utf8');
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
ok(art.includes("document.createElement('canvas')") &&
   art.includes('source-atop'),
   'Tint auf Offscreen-Modellpixeln');
ok(!art.includes('feetY + bob') && !art.includes('ctx.translate(0,gait)'),
   'kein Bob/Gait-Fussversatz mehr');
ok(art.includes('anchorY + (atlas ? model.bottomGap : model.fallbackBottomGap)'),
   'Fussanker = Inhalts-Unterkante auf Physik-Unterkante');
ok(basic.includes('feetY: y + p.h'), 'Draw uebergibt Fussanker');
console.log('anim-hitbox', n, 'ok');
