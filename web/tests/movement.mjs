import assert from 'node:assert';
import { makeState, step, MOVE, FIGHT, DUMMY, ARM_LENGTH, armHitbox,
  shoulderPoint, attackExtension, wallJumpReady, probeWall, UNIT, WORLD }
  from '../src/basic.js';
const idle = { left:false,right:false,jump:false,jumpPressed:false,attackPressed:false,sprintPressed:false };
const DT = 1/120; // Sim 120 Hz, Frame-Werte der Spec bei 60 fps
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,inp,steps)=>{for(let i=0;i<steps;i++)step(s,[inp,idle],DT);};
const ground=(s)=>{run(s,idle,40);assert(s.players[0].grounded,'boden');};
const jump=(s,extra={})=>step(s,[{...idle,jump:true,jumpPressed:true,...extra},idle],DT);

// --- Triple Jump: Kette 1->2->3 im 12-Frame-Fenster, hoeher ---
// Nur im Sprint (Leon): Toggle an + Sprint-Tempo nach Ansprintweg.
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  run(s,{...idle,right:true},80); // Ansprintweg bis Sprint-Tempo
  ok(p.sprinting && Math.abs(p.vx)>=MOVE.tripleMinSpeed,'sprint speed fuer triple vx='+p.vx.toFixed(0));
  p.x=110;
  jump(s,{right:true}); ok(p.jumpStage===1 && p.vy<=-MOVE.jumpSpeeds[0]+40,'sprung1');
  // landen (weiter sprinten halten)
  for(let i=0;i<240 && !p.grounded;i++) step(s,[{...idle,right:true,jump:true},idle],DT);
  ok(p.grounded && p.chainStage===2 && p.chainWindow>0,'fenster sprung2 offen');
  p.x=110; // Test-Geruest: nicht in die Wand laufen
  jump(s,{right:true});
  ok(p.jumpStage===2 && p.vy<=-MOVE.jumpSpeeds[1]+40,'triple2 hoeher');
  for(let i=0;i<260 && !p.grounded;i++) step(s,[{...idle,right:true,jump:true},idle],DT);
  ok(p.chainStage===3,'fenster sprung3');
  p.x=110;
  const vxBefore=p.vx; jump(s,{right:true});
  ok(p.jumpStage===3 && p.vy<=-MOVE.jumpSpeeds[2]+40,'triple3 am hoechsten');
  ok(p.vx>vxBefore,'triple3 vorwaerts-boost');
}
// Fenster verpasst -> reset auf Sprung 1
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  run(s,{...idle,right:true},80); p.x=110; jump(s,{right:true});
  for(let i=0;i<240 && !p.grounded;i++) step(s,[{...idle,right:true,jump:true},idle],DT);
  run(s,{...idle,right:true},40); // >12 Frames warten
  ok(p.chainStage===1 && p.chainWindow===0,'fenster verpasst reset');
  jump(s,{right:true}); ok(p.jumpStage===1,'wieder sprung1');
}
// Gestoppt -> Kette reset
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  run(s,{...idle,right:true},80); p.x=110; jump(s,{right:true});
  for(let i=0;i<240 && !p.grounded;i++) step(s,[{...idle,jump:true},idle],DT);
  run(s,idle,60);
  ok(p.chainStage===1,'gestoppt reset');
}
// --- Doppelsprung: einmal pro Luftphase, Reset bei Landung ---
{
  const s=makeState('2p'), p=s.players[0]; ground(s);
  jump(s); run(s,{...idle,jump:true},20);
  jump(s); ok(p.lastJump==='Doppelsprung' && p.vy<=-MOVE.doubleJumpSpeed+40,'doppelsprung');
  ok(p.airJump===false,'doppel verbraucht');
  run(s,{...idle,jump:true},10); const vy=p.vy; jump(s);
  ok(p.vy>vy,'kein zweiter doppelsprung');
  for(let i=0;i<300 && !p.grounded;i++) step(s,[{...idle,jump:true},idle],DT);
  ok(p.airJump===true,'reset bei landung');
}
// --- Wand: Slide langsam, weglenken faellt schneller ---
function atWall() {
  const s=makeState('2p'), p=s.players[0];
  // Wand Spalte 17 (x=816), Spieler links daneben in der Luft
  p.x=17*UNIT-p.w-2; p.y=9*UNIT; p.vx=120; p.vy=300; p.grounded=false;
  return [s,p];
}
{
  const [s,p]=atWall();
  run(s,{...idle,right:true},30);
  ok(p.wallSliding,'wall slide bei richtung wand');
  ok(p.vy<=MOVE.wallSlideSpeed+1,'slide langsam gedeckelt '+p.vy);
}
{
  const [s,p]=atWall();
  run(s,{...idle,right:true},6);
  const x0=p.x; run(s,{...idle,left:true},30);
  ok(!p.wallSliding && p.vy>MOVE.wallSlideSpeed,'weglenken faellt schneller');
  ok(p.x<x0,'langsam distanz zur wand');
}
// Instant Wall Jump Frames 0-6
{
  const [s,p]=atWall();
  step(s,[{...idle,right:true},idle],DT);
  ok(probeWall(p)===1 || p.wallDir===1,'wandkontakt');
  jump(s,{right:true});
  ok(p.lastJump.startsWith('Wall Jump'),'instant wall jump');
  ok(p.vx<0 && Math.abs(p.vx)<=MOVE.wallJumpMinimalAway+30,
     'richtung wand = minimal weg '+p.vx);
  // weiter Richtung Wand halten -> ohne Momentum zurueck zur Wand
  run(s,{...idle,right:true,jump:true},50);
  ok(p.vx>-40,'faellt ohne momentum richtung wand zurueck vx='+p.vx);
}
// Lockout Frames 7-9, ab Slide-Frame 10 wieder bereit
{
  const [s,p]=atWall();
  // Kontakt ohne Slide aufbauen: neutral an der Wand
  for(let i=0;i<16;i++) step(s,[idle,idle],DT); // 16/120 = Frame 8
  p.wallDir=1; p.wallContactT=8/60; p.slideT=0; p.grounded=false;
  ok(!wallJumpReady(p),'frame 8 ohne slide nicht bereit');
  p.slideT=9/60; ok(!wallJumpReady(p),'slide frame 9 nicht bereit');
  p.slideT=10/60; ok(wallJumpReady(p),'slide frame 10 bereit');
  p.slideT=0; p.wallContactT=6/60; ok(wallJumpReady(p),'instant frame 6 bereit');
  p.wallContactT=7/60; ok(!wallJumpReady(p),'frame 7 lockout');
}
// Wall Jump weghalten = normaler Abpraller
{
  const [s,p]=atWall();
  step(s,[{...idle,right:true},idle],DT);
  jump(s,{left:true});
  ok(p.vx<=-MOVE.wallJumpAway+60,'weghalten normaler abpraller '+p.vx);
}
// --- Momentum: Richtungswechsel baut langsam ab ---
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  run(s,{...idle,right:true},45); jump(s,{right:true});
  const vx0=p.vx; ok(vx0>250,'momentum aufgebaut');
  run(s,{...idle,left:true,jump:true},12); // 0.1 s Gegenlenken
  ok(p.vx>0 && p.vx<vx0,'immer noch alte richtung, langsamer '+p.vx);
  run(s,{...idle,left:true,jump:true},90);
  ok(p.vx<0,'erst spaeter neue richtung '+p.vx);
}
// Ohne Momentum halbwegs lenken, mit Momentum mehr
{
  const mk=(vx)=>{const s=makeState('2p'),p=s.players[0];
    p.x=500;p.y=80;p.vx=vx;p.vy=0;p.grounded=false;return[s,p];};
  const [s1,p1]=mk(0); run(s1,{...idle,right:true},30);
  const [s2,p2]=mk(300); run(s2,{...idle,right:true},30);
  ok(p1.vx>40 && p1.vx<220,'ohne momentum halbwegs lenkbar '+p1.vx);
  ok(p2.vx>p1.vx && p2.x>p1.x+40,'mit momentum mehr bewegung vx '+p2.vx+' dist '+(p2.x-p1.x));
}
// --- Kollisionen: Wand stoppt, Kopf gegen Block nach unten ---
{
  const s=makeState('2p'), p=s.players[0];
  p.x=17*UNIT-p.w-30; p.y=12*UNIT; p.vx=330; p.vy=0; p.grounded=true;
  run(s,{...idle,right:true},30);
  ok(p.vx===0 && p.x+p.w<=17*UNIT+1,'wand stoppt momentum');
}
{
  const s=makeState('2p'), p=s.players[0];
  // Unter Item-Box Reihe 6, Kopf stoesst dagegen (Plattformen
  // sind seit den 1.0-Maps einseitig und lassen einen durch)
  p.x=7*UNIT+6; p.y=7*UNIT+6; p.vy=-700; p.vx=200; p.grounded=false;
  step(s,[idle,idle],DT); step(s,[idle,idle],DT);
  ok(p.vy>=MOVE.headBonkDown-1,'kopfstoss beschleunigt nach unten vy='+p.vy);
  ok(p.vx===200,'kopfstoss behaelt horizontal');
}
// --- Crash Dummy + Arm-Hitbox exakt ---
{
  const s=makeState('2p'), p=s.players[0];
  ok(p.h===DUMMY.h && p.w===DUMMY.w,'dummy masse');
  ok(ARM_LENGTH===DUMMY.upperArm+DUMMY.forearm,'arm = ober+unterarm');
  ok(FIGHT.reach===ARM_LENGTH,'reach = armlaenge');
  const box=armHitbox(p), sh=shoulderPoint(p);
  ok(box.w===ARM_LENGTH && box.tipX===sh.x+ARM_LENGTH,'hitbox spitze = fingerspitze');
  ok(box.h===DUMMY.fistR*2,'hitbox hoehe = faust');
  p.face=-1; const boxL=armHitbox(p);
  ok(boxL.x+boxL.w===shoulderPoint(p).x,'links gespiegelt exakt');
  p.face=1;
  // Treffer nur in aktiven Frames, Gegner an der Fingerspitze
  p.x=500; p.y=WORLD.h-UNIT-p.h; p.face=1;
  const foe=s.players[1];
  foe.x=armHitbox(p).tipX-4; foe.y=p.y;
  ground(s); p.x=500; foe.x=armHitbox(p).tipX-4; foe.y=p.y; foe.vx=0;
  step(s,[{...idle,right:true,attackPressed:true,quickPressed:true},idle],DT);
  ok(foe.percent===150,'windup Ueberkopfhieb trifft noch nicht');
  let hit=false;
  for(let i=0;i<40;i++){step(s,[idle,idle],DT); if(foe.percent<150)hit=true;}
  ok(hit,'aktive frames treffen an fingerspitze');
  ok(attackExtension(p)<=1,'ausstreckung max armlaenge');
}
// Gegner knapp hinter Fingerspitze wird nicht getroffen
{
  const s=makeState('2p'), p=s.players[0], foe=s.players[1];
  ground(s); p.x=500; p.face=1; foe.y=p.y; foe.vx=0;
  foe.x=armHitbox(p).tipX+70; // hinter Flammen-Peak
  step(s,[{...idle,attackPressed:true},idle],DT);
  for(let i=0;i<40;i++)step(s,[idle,idle],DT);
  ok(foe.percent===150,'hinter fingerspitze kein treffer');
}
// CPU-Sim 60 s endlich (Bot nutzt neue Moves nicht kaputt)
{
  const s=makeState('cpu');
  for(let i=0;i<120*60;i++)step(s,[{...idle,right:i%240<120,
    jumpPressed:i%240===0||i%240===90,jump:i%240<50,attackPressed:i%200===0}],DT);
  ok(s.players.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)),'60s sim endlich');
}
console.log(`movement tests ${n} ok`);
