// online-203 Sprite-Takt: Fighting-Game-Prinzipien ohne
// Kopie, Smash-Movement Prioritaet. Schilddruck skaliert,
// OoS-Tabelle, Treffer-Bestaetigung, Dodge-Ermuedung nur
// gegen Spam, Parry-Antwort ohne Drop-Lag.
import assert from 'node:assert';
import { makeState, step, hurt, tryGrab, FIGHT, MOVE,
  SPRITE_TAKT_SPEC, shieldStunFramesFor, shieldDamageFor,
  OUT_OF_SHIELD, moveSafetyTable, dodgeInvulnShareFor,
  dodgeInvulnerable, dodgeVisual } from '../src/basic.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const idle = { left:false, right:false, up:false, down:false,
  jump:false, jumpPressed:false, quick:false,
  quickPressed:false, special:false, specialPressed:false,
  attack:false, attackPressed:false, shield:false,
  shieldPressed:false, sprintPressed:false };
const DT = 1/120;
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };

// Movement-Prioritaet: nichts davon verlangsamt Bewegung
ok(SPRITE_TAKT_SPEC.movementPriority === true, 'movement priority');
ok(SPRITE_TAKT_SPEC.jumpsquatFrames === 0, 'kein Jumpsquat');
ok(SPRITE_TAKT_SPEC.landingLagAirQuick === 0, 'kein Landing-Lag');
ok(MOVE.jumpBuffer > 0, 'Input-Buffer bleibt');

// Schilddruck skaliert mit Staerke (vorher fast flach)
ok(shieldStunFramesFor(5) < shieldStunFramesFor(10) &&
   shieldStunFramesFor(10) < shieldStunFramesFor(20),
   'Shield-Stun skaliert');
ok(shieldDamageFor(20) > shieldDamageFor(10) * 1.4,
   'Schildschaden schwer deutlich groesser');
ok(shieldStunFramesFor(0) >= 8 && shieldStunFramesFor(50) <= 18,
   'Shield-Stun gedeckelt');

// OoS-Tabelle: Grab schnellste Punish-Antwort
const grab = OUT_OF_SHIELD.find(o => o.option === 'grab');
ok(grab.startupFrames === 5, 'OoS Grab 5f');
ok(OUT_OF_SHIELD.find(o => o.option === 'uppercut')
  .startupFrames === 9, 'OoS Uppercut Drop+Startup 9f');
const table = moveSafetyTable();
const row = k => table.find(r => r.kind === k);
ok(row('uppercut').blockAdvantageFrames > 0 &&
   row('uppercut').punish.length === 0,
   'Uppercut auf Schild sicher (leicht, wenig Schilddruck)');
ok(row('ftilt').punish.join() === 'grab',
   'Ftilt nur per Grab punishbar (Spacing entscheidet)');
ok(row('missile').blockAdvantageFrames <= -8 &&
   row('missile').shieldDamage >= 15,
   'Rakete: hoher Schilddruck, dafuer offen');
ok(row('grab').context === 'whiff' &&
   row('grab').punishWindowFrames >= 15,
   'Grab-Whiff deutlich punishbar');
ok(row('bomb').recoveryFrames === 0, 'Bombe echte Recovery 0');

// Block im Spiel nutzt Skalierung
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 300;
  step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
  for (let i=0;i<30;i++)
    step(s,[{...idle,shield:true},idle],DT);
  const hp0 = p.shieldHp;
  hurt(s, foe, p, 1, { percentDamage:20, x:360, y:-260 });
  ok(Math.abs(p.shieldStun - 17/60) < 1e-9,
     '20%-Hit = 17f Shield-Stun ' + p.shieldStun);
  ok(hp0 - p.shieldHp >= 14.9, '20%-Hit = 15 Schildschaden');
}

// Parry: Antwortfenster ohne Drop-Lag
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 500; foe.x = 300;
  step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
  ok(hurt(s, foe, p, 1, { percentDamage:10 }) === 'parried',
     'parry');
  ok(p.parryAnswerT > 0, 'Parry-Antwortfenster offen');
  step(s,[idle,idle],DT); // Schild loslassen
  ok(!p.shielding && p.shieldDropT === 0,
     'kein Drop-Lag nach Parry');
}

// Treffer-Bestaetigung: Hit trimmt, Block/Whiff nicht
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 300; foe.x = 500;
  p.attackKind = 'ftilt'; p.attackSeq = 7;
  p.recoveryT = 0.40; p.recoveryTotal = 0.32; p.attackCd = 0.40;
  hurt(s, p, foe, 1, { percentDamage:10, x:360, y:-260 });
  ok(Math.abs(p.recoveryT - (0.40 - 4/60)) < 1e-9,
     'Hit: 4f Recovery zurueck');
  ok(p.lastMoveOutcome === 'hit', 'Outcome hit');
  const rec = p.recoveryT;
  hurt(s, p, foe, 1, { percentDamage:10, x:360, y:-260 });
  ok(p.recoveryT === rec, 'nur einmal pro Angriffs-Instanz');
}
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1];
  ground(s); p.x = 300; foe.x = 500;
  p.attackKind = 'ftilt'; p.attackSeq = 3;
  p.recoveryT = 0.40; p.recoveryTotal = 0.32; p.attackCd = 0.40;
  foe.shielding = true; foe.shieldAge = 1;
  hurt(s, p, foe, 1, { percentDamage:10, x:360, y:-260 });
  ok(p.recoveryT === 0.40 && p.lastMoveOutcome === 'blocked',
     'Block trimmt nie');
}

// Dodge-Ermuedung: erster voll, Kette nur Anteil runter,
// Tempo/Dauer unveraendert, Flickern endet mit Invuln
ok(dodgeInvulnShareFor(0) === 1 && dodgeInvulnShareFor(1) === 0.75 &&
   dodgeInvulnShareFor(3) === 0.4, 'Ermuedungs-Anteile');
{
  const s = makeState('2p'), p = s.players[0];
  ground(s); p.x = 500; s.players[1].x = 900;
  const spot = () => {
    step(s,[{...idle,shield:true,shieldPressed:true},idle],DT);
    for (let i=0;i<6;i++)
      step(s,[{...idle,shield:true},idle],DT);
    step(s,[{...idle,shield:true,down:true},idle],DT);
  };
  spot();
  ok(p.dodgeKind === 'spot' && p.dodgeChain === 0 &&
     Math.abs(p.dodgeInvulnT - p.dodgeT) < 1e-9,
     'erster Dodge voll unverwundbar');
  const dur = p.dodgeT;
  for (let i=0;i<80 && p.dodgeT>0;i++) step(s,[idle,idle],DT);
  ok(p.dodgeT === 0, 'Dodge endet');
  spot(); // sofort wieder = Kette
  ok(p.dodgeChain === 1 &&
     Math.abs(p.dodgeT - dur) < 1e-9 &&
     Math.abs(p.dodgeInvulnT - dur * 0.75) < 1e-9,
     'Ketten-Dodge gleiche Dauer, 75% unverwundbar');
  // Schwanz: treffbar + kein Weiss-Flickern mehr
  p.dodgeInvulnT = 0;
  ok(!dodgeInvulnerable(p) && !dodgeVisual(p).whiteFlicker &&
     !dodgeVisual(p).invulnerable,
     'Ermuedungs-Schwanz lesbar treffbar');
  const foe = s.players[1];
  ok(tryGrab(s, foe, p) === true && p.heldBy >= 0,
     'Schwanz greifbar');
  p.heldBy = -1; foe.holding = false; p.invuln = 0;
  ok(hurt(s, foe, p, 1, { percentDamage:10 }) === true,
     'Schwanz wird getroffen');
}
// Ruhe setzt Ermuedung zurueck
{
  const s = makeState('2p'), p = s.players[0];
  ground(s); p.dodgeChain = 2; p.dodgeChainT = 0;
  for (let i=0;i<200;i++) step(s,[idle,idle],DT);
  ok(p.dodgeChain === 0, 'Ruhe = Ermuedung weg');
}
console.log('online203 ok', n);
