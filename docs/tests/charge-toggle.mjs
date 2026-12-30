// Normal-Spezial Ball als Toggle (Leon): einmal Spezial druecken
// laedt ohne Halten, waehrend des Ladens erneut Spezial druecken
// feuert im jetzigen Stadium. Schild oder Links/Rechts speichern
// den Fortschritt; erneutes Spezial laedt dort weiter, voll
// gespeichert feuert Neutral-Spezial direkt. Boden
// Geschwindigkeit 0, Luft 10 %. Dauer 1,2 s, Prozent-Schaden
// linear bis maximal 50 %.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, CHARGE_SPEC, chargeRatio,
  chargePercentDamage } from '../src/basic.js';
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

// Dauer bleibt, Prozent-Schaden linear bis maximal 50 %
{
  ok(CHARGE_SPEC.duration === 2.4,'Lade-Dauer doppelt: 2,4 s (Leon)');
  ok(CHARGE_SPEC.maxPercentDamage === 60 && CHARGE_SPEC.airSpeedFactor === 0.10,
     'Max 60 % Schaden, Luftgeschwindigkeit 10%');
  ok(chargePercentDamage(0)===0 && chargePercentDamage(0.60)===15 &&
     chargePercentDamage(1.2)===30 && chargePercentDamage(1.8)===45 &&
     chargePercentDamage(2.4)===60 && chargePercentDamage(9)===60,
     'Prozent-Schaden linear nach Lade-Dauer, voll = 60 %');
  ok(chargeRatio(1.2)===0.5 && chargeRatio(9)===1,'Lade-Verhaeltnis linear/gedeckelt');
}
// Boden: Toggle ohne Halten, Geschwindigkeit 0, Loslassen feuert nicht
{
  const s = makeState('2p'), p = s.players[0]; ground(s);
  p.x = 500; p.face = 1; p.vx = 430; s.players[1].x = 1500;
  step(s,[spec,idle],DT);
  ok(p.charging && p.vx===0 && p.vy===0,
     'Normal-Spezial Boden setzt Geschwindigkeit auf 0');
  const x0 = p.x;
  run(s,idle,60); // loslassen, kein Lenken (Lenken speichert jetzt)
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
// Schild bricht ab, Fortschritt gespeichert, Spezial laedt weiter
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
  run(s,idle,108); // insgesamt 1,2 s = 50% Ladung = 30 % Schaden
  step(s,[spec,idle],DT);
  ok(!p.charging && p.chargeT===0 && s.projectiles.length>=1,
     'Waehrend Laden erneut Spezial feuert und verbraucht Ladung');
  const pr = s.projectiles.find(q=>q.kind==='charge');
  ok(pr && pr.percentDamage===30 && Math.abs(pr.ratio-0.5)<1e-9,
     'Halbe Lade-Dauer = linear 30 % Schaden');
  run(s,idle,150);
  ok(foe.percent===120,'Abgeschossene Kugel macht 30 % Schaden');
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
  run(s,idle,24); // kein Lenken (Links wuerde speichern+Pirouette)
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
  run(s,idle,1); // loslassen: Halten feuert nicht (Leon 2026-12-29)
  step(s,[spec,idle],DT);
  ok(s.projectiles.length===1 && s.projectiles[0].percentDamage>0,
     'Erneut Spezial feuert auch in der Luft im jetzigen Stadium');
}
// Voll laden bleibt voll, erneutes Neutral-Spezial feuert 50 %
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 300; p.face = 1; foe.x = 760; foe.y = p.y;
  step(s,[spec,idle],DT);
  run(s,idle,360); // 3 s > Dauer
  ok(p.charging && p.chargeT===2.4 && s.projectiles.length===0,
     'Voll geladen bleibt Toggle an, kein Auto-Schuss');
  step(s,[spec,idle],DT); // Neutral-Spezial feuert direkt
  ok(s.projectiles.length===1 && s.projectiles[0].kind==='charge' &&
     s.projectiles[0].percentDamage===60 && s.projectiles[0].full,
     'Erneut Neutral-Spezial feuert vollen Ball, 60 % Schaden');
  run(s,idle,150);
  ok(foe.percent===90,'Voller Ball macht 60 % Schaden');
}
// Treffer/Greifen unterbrechen Laden, Fortschritt bleibt gespeichert
{
  const s = makeState('2p'), p = s.players[0], foe = s.players[1]; ground(s);
  p.x = 500; p.face = 1; foe.x = 1500;
  step(s,[spec,idle],DT); run(s,idle,72); // 0,6 s
  foe.x = 545; foe.y = p.y; foe.face = -1;
  step(s,[idle,quick],DT);
  for (let i=0;i<60 && p.charging;i++) step(s,[idle,idle],DT);
  ok(!p.charging && p.percent<150 && p.chargeT>=0.6 && p.chargeT<0.95,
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
     html.includes('<strong>Schild</strong> bricht das Laden ab') &&
     html.includes('links oder rechts steuern') &&
     html.includes('gespeichert') && html.includes('2,4 Sekunden') &&
     html.includes('60 % Schaden') && html.includes('10 %'),
     'Hilfe erklaert Toggle/Schild-Speicher/Dauer/Treffer');
  ok(basic.includes('Spezial erneut = feuern, Schild/Links/Rechts = speichern') &&
     basic.includes('Ladung gespeichert') &&
     basic.includes('Spezial lädt weiter'),
     'HUD zeigt Toggle und gespeicherte Ladung');
  ok(!html.includes('Spezial halten</strong> lädt') &&
     !basic.includes('Spezial loslassen'),
     'Alte Halten/Loslassen-Regel entfernt');
  ok(html.includes('online-105') && sw.includes('online-105') &&
     basic.includes('online-105'),'Cache-Bust online-105');
}
console.log(`charge-toggle tests ${n} ok`);

// Neutral Heavy Clip (Leon): Gegner vorne in Schuetzen
// geclippt wird getroffen, auch kleiner Ball / visuell
// hinter ihm. Hinten geclippt kleiner Ball verfehlt.
{
  const setup=(foeX)=>{
    const s=makeState('2p'), p=s.players[0], foe=s.players[1];
    ground(s);
    p.x=600; p.face=1; p.charging=true; p.chargeT=0.3;
    foe.x=foeX(p,foe); foe.y=p.y; foe.vx=0; foe.vy=0;
    foe.percent=150; foe.invuln=0;
    step(s,[spec,idle],DT); // feuern
    for(let i=0;i<10;i++) step(s,[idle,idle],DT);
    return foe.percent;
  };
  ok(setup((p,foe)=>p.x+p.w-10)<150,
    'clip vorne: Gegner in Schuetzen getroffen');
  ok(setup((p,foe)=>p.x+p.w-2)<150,
    'teil-clip vorne (2px): getroffen, kein Verfehlen');
  ok(setup((p,foe)=>p.x-foe.w+2)===150,
    'clip hinten kleiner Ball: kein Treffer nach hinten');
  console.log('charge-toggle clip ok');
}
