// Normal-Spezial Ball als Toggle (Leon): einmal Spezial druecken
// laedt ohne Halten, waehrend des Ladens erneut Spezial druecken
// feuert im jetzigen Stadium. Nur Schild bricht ab und speichert
// den Fortschritt; erneutes Spezial laedt dort weiter. Boden
// Geschwindigkeit 0, Luft 10 %. Bisherige Dauer 1,2 s, Treffer
// linear bis 4.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, CHARGE_SPEC, chargeRatio,
  chargeHits } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const spec = { ...idle, special:true, specialPressed:true };
const quick = { ...idle, quick:true, quickPressed:true,
  attack:true, attackPressed:true };
const shield = { ...idle, shield:true, shieldPressed:true };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };
const run = (s,inp,k) => { for (let i=0;i<k;i++) step(s,[inp,idle],DT); };

// Dauer bleibt, Treffer linear je Viertel Ladezeit bis 4
{
  ok(CHARGE_SPEC.duration === 1.2,'Bisherige Lade-Dauer 1,2 s bleibt');
  ok(CHARGE_SPEC.maxHits === 4 && CHARGE_SPEC.airSpeedFactor === 0.10,
     'Max 4 Treffer, Luftgeschwindigkeit 10%');
  ok(chargeHits(0)===1 && chargeHits(0.30)===1 &&
     chargeHits(0.31)===2 && chargeHits(0.60)===2 &&
     chargeHits(0.61)===3 && chargeHits(0.90)===3 &&
     chargeHits(0.91)===4 && chargeHits(1.2)===4,
     'Treffer linear nach Lade-Dauer: 1/2/3/4 je Viertel');
  ok(chargeRatio(0.6)===0.5 && chargeRatio(9)===1,'Lade-Verhaeltnis linear/gedeckelt');
}
// Boden: Toggle ohne Halten, Geschwindigkeit 0, Loslassen feuert nicht
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; p.vx = 430; s.players[1].x = 1500;
  step(s,[spec,idle],DT);
  ok(p.charging && p.vx===0 && p.vy===0,
     'Normal-Spezial Boden setzt Geschwindigkeit auf 0');
  const x0 = p.x;
  run(s,{...idle,right:true},60); // loslassen + lenken
  ok(p.charging && p.chargeT>0.49 && s.projectiles.length===0,
     'Toggle laedt ohne Halten weiter, Loslassen feuert nicht');
  ok(p.x===x0 && p.vx===0 && p.face===1,
     'Beim Laden Boden bleibt Geschwindigkeit 0, kein Lenken');
  step(s,[quick,idle],DT);
  ok(p.charging && s.projectiles.length===0,
     'Schnell bricht das Laden nicht ab');
  step(s,[{...idle,grab:true,grabPressed:true},idle],DT);
  ok(p.charging && s.projectiles.length===0,
     'Greifen bricht das Laden nicht ab');
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.charging && p.grounded,'Springen bricht das Laden nicht ab');
}
// Nur Schild bricht ab, Fortschritt gespeichert, Spezial laedt weiter
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y;
  step(s,[spec,idle],DT);
  run(s,idle,36); // 0,3 s = 25%
  step(s,[shield,idle],DT);
  ok(!p.charging && p.shielding && Math.abs(p.chargeT-0.3)<1e-9,
     'Schild bricht ab, Fortschritt exakt gespeichert');
  const savedCharge = p.chargeT;
  run(s,idle,90);
  ok(p.chargeT===savedCharge && s.projectiles.length===0,
     'Gespeicherte Ladung laeuft nicht weiter und geht nicht verloren');
  // Anderes Spezial darf dazwischen, Speicher bleibt
  step(s,[{...spec,down:true},idle],DT);
  ok(p.attackKind==='bomb' && p.chargeT===savedCharge,
     'Bombe dazwischen loescht gespeicherte Ladung nicht');
  run(s,idle,90);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y; foe.vx = 0;
  step(s,[spec,idle],DT);
  ok(p.charging && p.chargeT===savedCharge,
     'Erneutes Spezial laedt gespeicherte Kugel weiter');
  run(s,idle,36); // insgesamt 0,6 s = 50% = 2 Treffer
  step(s,[spec,idle],DT);
  ok(!p.charging && p.chargeT===0 && s.projectiles.length>=1,
     'Waehrend Laden erneut Spezial feuert und verbraucht Ladung');
  const pr = s.projectiles.find(q=>q.kind==='charge');
  ok(pr && pr.hits===2 && pr.damage===2 && Math.abs(pr.ratio-0.5)<1e-9,
     'Halbe Lade-Dauer = linear 2 Treffer');
  run(s,idle,150);
  ok(foe.hp===FIGHT.hp-2,'Abgeschossene Kugel macht 2 Schaden');
}
// Luft: Geschwindigkeit auf 10%, bleibt ohne Lenken, Schild speichert
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.y = 280; p.grounded = false; p.face = 1;
  p.vx = 400; p.vy = -300; s.players[1].x = 1500;
  step(s,[spec,idle],DT);
  ok(p.charging && Math.abs(p.vx-40)<1e-9,
     'Normal-Spezial Luft setzt Horizontalgeschwindigkeit auf 10%');
  ok(p.vy<0 && p.vy>-40,
     'Normal-Spezial Luft setzt Vertikalgeschwindigkeit auf 10%');
  run(s,{...idle,left:true},24);
  ok(p.charging && Math.abs(p.vx-40)<1e-9 && p.face===1,
     'Luft-Laden behaelt 10% ohne Lenken/Umdrehen');
  const saved = p.chargeT;
  p.airDodgeUsed = true; // Schild-Abbruch auch ohne Air-Dodge
  step(s,[shield,idle],DT);
  ok(!p.charging && p.chargeT===saved,
     'Schild bricht auch in der Luft ab und speichert');
  p.vx = 300; p.vy = 200; p.grounded = false;
  step(s,[spec,idle],DT);
  ok(p.charging && p.chargeT===saved && Math.abs(p.vx-30)<1e-9,
     'Fortsetzen in der Luft setzt Geschwindigkeit wieder auf 10%');
  step(s,[spec,idle],DT);
  ok(s.projectiles.length===1 && s.projectiles[0].hits===1,
     'Erneut Spezial feuert auch in der Luft im jetzigen Stadium');
}
// Voll laden bleibt voll, erst erneutes Spezial feuert 4 Treffer
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y;
  step(s,[spec,idle],DT);
  run(s,idle,240); // 2 s > bisherige Dauer
  ok(p.charging && p.chargeT===1.2 && s.projectiles.length===0,
     'Voll geladen bleibt Toggle an, kein Auto-Schuss');
  step(s,[{...spec,right:true},idle],DT); // Richtung egal: feuern
  ok(s.projectiles.length===1 && s.projectiles[0].kind==='charge' &&
     s.projectiles[0].hits===4 && s.projectiles[0].full,
     'Erneut Spezial feuert vollen Ball statt Rakete, 4 Treffer');
  run(s,idle,150);
  ok(foe.hp===FIGHT.hp-4,'Voller Ball macht 4 Schaden');
}
// Treffer/Greifen unterbrechen Laden, Fortschritt bleibt gespeichert
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; p.face = 1; foe.x = 1500;
  step(s,[spec,idle],DT); run(s,idle,72); // 0,6 s
  foe.x = 545; foe.y = p.y; foe.face = -1;
  step(s,[idle,quick],DT);
  for (let i=0;i<60 && p.charging;i++) step(s,[idle,idle],DT);
  ok(!p.charging && p.hp<FIGHT.hp && p.chargeT>=0.6 && p.chargeT<0.75,
     'Getroffen unterbricht Laden, Fortschritt bleibt gespeichert');
}
// Hilfe/HUD/Cache erklaeren Toggle exakt
{
  const root = new URL('../', import.meta.url).pathname;
  const basic = fs.readFileSync(root+'src/basic.js','utf8');
  const html = fs.readFileSync(root+'index.html','utf8');
  const sw = fs.readFileSync(root+'sw.js','utf8');
  ok(html.includes('Toggle') && html.includes('einmal Spezial drücken') &&
     html.includes('Während des Ladens erneut Spezial drücken') &&
     html.includes('Nur <strong>Schild</strong> bricht das Laden ab') &&
     html.includes('gespeichert') && html.includes('1,2 Sekunden') &&
     html.includes('4 Treffer') && html.includes('10 %'),
     'Hilfe erklaert Toggle/Schild-Speicher/Dauer/Treffer');
  ok(basic.includes('Spezial erneut = feuern, Schild = speichern') &&
     basic.includes('Ladung gespeichert') &&
     basic.includes('Spezial lädt weiter'),
     'HUD zeigt Toggle und gespeicherte Ladung');
  ok(!html.includes('Spezial halten</strong> lädt') &&
     !basic.includes('Spezial loslassen'),
     'Alte Halten/Loslassen-Regel entfernt');
  ok(html.includes('stampf-musik-gegner-1') && sw.includes('stampf-musik-gegner-1') &&
     basic.includes('stampf-musik-gegner-1'),'Cache-Bust stampf-musik-gegner-1');
}
console.log(`charge-toggle tests ${n} ok`);
