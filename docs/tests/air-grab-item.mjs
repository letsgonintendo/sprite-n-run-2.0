// Truhe per Angriff + Luft-Grab (Leon 2026-12-29 21:32):
// Jeder Angriff jeder Seite aktiviert die Truhe genau
// einmal (Loot normal, nie zerstoert). Luft-Grab: Peitsche
// faehrt aus, Gegner gestunnt, Greifer zieht sich heran,
// beide schweben gleich hoch, alle Wuerfe exakt 10 %.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, blockAt, activateItemBlocksInBox,
  hitBlocksInBox, AIR_GRAB_SPEC, airThrowPose, botInput,
  setActiveMap } from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,i0,k,i1=idle)=>{for(let i=0;i<k;i++)step(s,[i0,i1],DT);};
ok(AIR_GRAB_SPEC.throwDamage===10,'alle Luft-Wuerfe 10 %');

// Truhe von allen vier Seiten: genau einmal, Loot normal,
// Truhe bleibt stehen (nicht zerstoert, nicht gebrochen).
{
  const chest={x:7*UNIT,y:6*UNIT,w:UNIT,h:UNIT};
  const boxes={
    links:{x:chest.x-30,y:chest.y+10,w:40,h:28},
    rechts:{x:chest.x+UNIT-10,y:chest.y+10,w:40,h:28},
    oben:{x:chest.x+10,y:chest.y-30,w:28,h:40},
    unten:{x:chest.x+10,y:chest.y+UNIT-10,w:28,h:40}};
  for(const [side,box] of Object.entries(boxes)){
    const s=makeState('2p',{enemyCount:0}), p=s.players[0];
    p.x=2*UNIT; p.y=14*UNIT-p.h;
    ok(activateItemBlocksInBox(s,box,p)===1,`Truhe ${side} aktiviert`);
    ok(s.usedItems.size===1&&blockAt(7,6)?.ch==='?'&&
       !s.brokenBlocks.size,`Truhe ${side} bleibt, nicht zerstoert`);
    const flights=s.itemFlights.length;
    ok(flights===1||flights===2,`Loot normal ${side}: ${flights} Flug/Fluege`);
    ok(activateItemBlocksInBox(s,box,p)===0&&
       s.itemFlights.length===flights,`Truhe ${side} kein zweites Loot`);
  }
  // hitBlocksInBox (Nahkampf-Pfad) aktiviert + reisst Block an
  const s=makeState('2p',{enemyCount:0}), p=s.players[0];
  ok(hitBlocksInBox(s,boxes.links,p,'m-test')==='item',
     'Nahkampf-Hitbox aktiviert Truhe');
  const s2=makeState('2p',{enemyCount:0});
  ok(hitBlocksInBox(s2,boxes.links,s2.players[0],'g-test',
     {itemOnly:true})==='item'&&!s2.blockHits.size,
     'Peitsche aktiviert Truhe, reisst nichts an');
}
// Echte Peitsche gegen Truhe (Gegner weit weg)
{
  const s=makeState('2p',{enemyCount:0}), p=s.players[0];
  run(s,idle,40);
  p.x=7*UNIT-p.w-90; p.y=6*UNIT; p.vx=p.vy=0; p.grounded=false;
  p.face=1; s.players[1].x=25*UNIT; s.players[1].y=14*UNIT-s.players[1].h;
  step(s,[{...idle,grab:true,grabPressed:true},idle],DT);
  run(s,idle,40);
  ok(s.usedItems.has('7,6')&&s.itemFlights.length>=1,
     'Laserpeitsche aktiviert Truhe, Loot fliegt');
  ok(blockAt(7,6)?.ch==='?'&&!s.brokenBlocks.size,'Truhe heil');
}
// Schnelle Rakete/Ladung tunnelt nicht an Truhe vorbei (swept)
for(const kind of ['missile','charge']){
  const s=makeState('2p',{enemyCount:0}), p=s.players[0];
  p.x=2*UNIT; p.y=14*UNIT-p.h; s.players[1].x=25*UNIT;
  s.players[1].y=14*UNIT-s.players[1].h;
  s.projectiles.push({kind,owner:0,x:6*UNIT+16,y:6*UNIT+24,
    prevX:6*UNIT+16,originX:6*UNIT+16,vx:3600,r:kind==='charge'?30:9,
    w:36,h:16,life:1.6,ratio:0.5,percentDamage:30});
  step(s,[idle,idle],DT);
  ok(s.usedItems.has('7,6'),`${kind} swept aktiviert Truhe`);
  ok(!s.projectiles.length,`${kind} stoppt an Truhe`);
}
// Bombe + Energieball-Explosion aktivieren Truhe
{
  const s=makeState('2p',{enemyCount:0});
  s.players[0].x=2*UNIT; s.players[0].y=14*UNIT-s.players[0].h;
  s.players[1].x=25*UNIT; s.players[1].y=14*UNIT-s.players[1].h;
  s.bombs.push({owner:0,x:7*UNIT+24,y:6*UNIT-30,vx:0,vy:0,r:10,fuse:0.01});
  run(s,idle,10);
  ok(s.usedItems.has('7,6'),'Bomben-Explosion aktiviert Truhe');
  const s2=makeState('2p',{enemyCount:0});
  s2.players[0].x=2*UNIT; s2.players[0].y=14*UNIT-s2.players[0].h;
  s2.players[1].x=25*UNIT; s2.players[1].y=14*UNIT-s2.players[1].h;
  s2.projectiles.push({kind:'upenergy',owner:0,x:7*UNIT+24,
    y:6*UNIT-40,prevX:7*UNIT+24,prevY:6*UNIT-40,vx:0,vy:500,
    r:14,life:2,percentDamage:10});
  run(s2,idle,20);
  ok(s2.usedItems.has('7,6'),'Energieball aktiviert Truhe von oben');
}
// Luft-Grab echt: Peitsche aus, Treffer stunnt, Greifer zieht
// sich heran (Gegner bleibt), gleiche Hoehe schwebend.
function airGrabSetup(){
  const s=makeState('2p',{enemyCount:0}), p=s.players[0], foe=s.players[1];
  run(s,idle,40);
  p.x=400; p.y=420; p.vx=p.vy=0; p.grounded=false; p.face=1;
  p.attackT=0; p.attackCd=0; p.recoveryT=0;
  foe.x=545; foe.y=420; foe.vx=foe.vy=0; foe.grounded=false;
  foe.face=-1; foe.percent=150;
  step(s,[{...idle,grab:true,grabPressed:true},idle],DT);
  return {s,p,foe};
}
{
  const {s,p,foe}=airGrabSetup();
  ok(p.grabKind==='air'&&p.attackKind==='grab',
     'Greifen in Luft faehrt Peitsche sofort aus');
  let foeXAtHit=null,pXAtHit=null;
  for(let i=0;i<60&&!p.holding;i++) step(s,[idle,idle],DT);
  ok(p.holding&&p.airGrab&&foe.heldBy===0&&foe.whipBound,
     'Luft-Treffer: Gegner eingewickelt/gestunnt');
  foeXAtHit=foe.x; pXAtHit=p.x;
  run(s,idle,12);
  ok(Math.abs(foe.x-foeXAtHit)<3,'Gegner bleibt, wird nicht gezogen');
  ok(p.x>pXAtHit+10,'Greifer zieht sich an Gegner heran');
  run(s,idle,80);
  ok(p.whipPullT===0&&Math.abs(p.y-foe.y)<0.01,
     'Beide exakt gleiche Hoehe');
  ok(Math.abs(foe.x-(p.x+p.w+6))<2&&!p.grounded&&!foe.grounded,
     'Nebeneinander schwebend');
  const y0=p.y; run(s,idle,36);
  ok(Math.abs(p.y-y0)<0.01&&Math.abs(foe.y-y0)<0.01&&p.holding,
     'Schweben bleibt bis zum Wurf');
  ok(s.moveSoundQueue.includes('whipthrow')&&
     s.moveSoundQueue.includes('whipcrack'),'Wurf+Crack-Sound Luft');
}
// Richtungs-Wahl schon waehrend Heranziehen (Puffer)
{
  const {s,p,foe}=airGrabSetup();
  for(let i=0;i<60&&!p.holding;i++) step(s,[idle,idle],DT);
  step(s,[{...idle,up:true},idle],DT); // frisch waehrend Pull
  run(s,idle,50);
  ok(!p.holding&&foe.percent===140&&foe.vy<-150,
     'Gepufferte Richtung wirft nach Ankunft (oben, -10 %)');
}
// Vier Wuerfe exakt 10 %, eigene Glieder + Sounds
function holdingAir(){
  const s=makeState('2p',{enemyCount:0}), p=s.players[0], foe=s.players[1];
  run(s,idle,40);
  p.x=400; p.y=460; p.vx=p.vy=0; p.grounded=false; p.face=1;
  foe.x=p.x+p.w+6; foe.y=p.y; foe.vx=foe.vy=0; foe.grounded=false;
  foe.face=-1; foe.percent=150;
  p.holding=true; p.airGrab=true; p.whipPullT=0; p.holdT=2;
  foe.heldBy=0; foe.whipBound=true;
  return {s,p,foe};
}
{
  const {s,p,foe}=holdingAir(); // hinten: Arm + Tritt
  step(s,[{...idle,left:true},idle],DT);
  ok(foe.percent===140&&foe.vx<-300,'Hinten exakt -10 %, weggekickt');
  run(s,idle,8);
  ok(airThrowPose(p).dir==='back'&&airThrowPose(p).kick>0,
     'Hinten: eigener Tritt animiert');
  ok(s.moveSoundQueue.includes('airthrowkick'),'Tritt-Sound');
}
{
  const {s,p,foe}=holdingAir(); // oben geschleudert
  step(s,[{...idle,up:true},idle],DT);
  ok(foe.percent===140&&foe.vy<-500,'Oben exakt -10 %, geschleudert');
  run(s,idle,8);
  ok(airThrowPose(p).armLift>0,'Oben: Arm schleudert');
  ok(s.moveSoundQueue.includes('airthrowup'),'Oben-Sound');
}
{
  const {s,p,foe}=holdingAir(); // vorne: Schaden-Ball direkt
  step(s,[{...idle,right:true},idle],DT);
  ok(foe.percent===140&&foe.vx>300,
     'Vorne Ball exakt -10 % + weggeworfen, kein Doppel');
  ok(airThrowPose(p).dir==='forward','Vorne: Kanonenarm-Animation');
  ok(s.moveSoundQueue.includes('airthrowball'),'Ball-Sound');
  run(s,idle,30);
  ok(foe.percent===140,'Vorne kein zweiter Ball-Schaden');
}
{
  const {s,p,foe}=holdingAir(); // unten: hoch ziehen, Slam, Aufprall
  step(s,[{...idle,down:true},idle],DT);
  ok(p.airThrowPhase==='downLift'&&foe.percent===150,
     'Unten Phase 1: noch kein Schaden');
  const y0=foe.y; run(s,idle,10);
  ok(foe.y<y0-8,'Arm zieht Gegner kurz hoch');
  ok(airThrowPose(p).armLift>0,'Unten: Arm hoch animiert');
  for(let i=0;i<40&&p.holding;i++) step(s,[idle,idle],DT);
  ok(!p.holding&&foe.vy>600&&foe.percent===150&&foe.airSpikeImpact,
     'Arm runter: Spike, Schaden erst Aufprall');
  ok(s.moveSoundQueue.includes('airthrowdownlift')&&
     s.moveSoundQueue.includes('airthrowdownslam'),'Runter-Sounds');
  for(let i=0;i<300&&foe.percent===150;i++) step(s,[idle,idle],DT);
  ok(foe.percent===140,'Aufprall exakt -10 %');
  ok(s.moveSoundQueue.includes('smash'),'Aufprall-Smash-Sound');
  run(s,idle,60);
  ok(foe.percent===140,'Aufprall kein Doppelschaden');
}
// Boden-Grab unveraendert (Vorwaerts 16 %, Strikes moeglich)
{
  const s=makeState('2p',{enemyCount:0}), p=s.players[0], foe=s.players[1];
  run(s,idle,40);
  foe.x=p.x+p.w+6; foe.y=p.y; foe.percent=150; foe.face=-1;
  p.holding=true; p.airGrab=false; p.whipPullT=0; p.holdT=2;
  foe.heldBy=0; foe.whipBound=true;
  step(s,[{...idle,right:true},idle],DT);
  ok(foe.percent===134,'Boden-Vorwaertswurf weiter 16 %');
}
// Bot: Luft-Grab ausloesen + im Schweben werfen
{
  const s=makeState('cpu',{enemyCount:0,botLevel:10});
  const me=s.players[1], foe=s.players[0];
  me.x=500; me.y=420; me.vx=me.vy=0; me.grounded=false; me.face=-1;
  me.attackCd=0; me.attackT=0; me._botGrabCd=0;
  foe.x=390; foe.y=420; foe.grounded=false; foe.percent=150; foe.shielding=true;
  s.sprite.active=false; s.droppedSprites=[];
  let grabbed=false;
  for(let i=0;i<12&&!grabbed;i++){
    const inp=botInput(s,DT,1);
    grabbed=!!inp.grabPressed;
    if(!grabbed) step(s,[idle,inp],DT);
  }
  ok(grabbed,'Bot loest Luft-Grab legitim aus');
  const s2=makeState('cpu',{enemyCount:0,botLevel:10});
  const me2=s2.players[1], foe2=s2.players[0];
  me2.x=500; me2.y=420; me2.grounded=false; me2.face=-1;
  me2.holding=true; me2.airGrab=true; me2.whipPullT=0;
  foe2.x=me2.x-me2.w-6; foe2.y=420; foe2.percent=150; foe2.heldBy=1;
  const inp2=botInput(s2,DT,1);
  ok(inp2.left||inp2.down||inp2.right||inp2.up,
     'Bot waehlt Luft-Wurf-Richtung');
}
// Online deterministisch: Checksum + Snapshot-Felder
{
  const {s,p,foe}=holdingAir();
  const before=stateChecksum(s);
  p.airGrab=false;
  ok(stateChecksum(s)!==before,'Checksum sieht Luft-Grab');
  p.airGrab=true;
  const snap=JSON.parse(JSON.stringify(p));
  ok(snap.airGrab===true&&snap.holding===true,
     'Snapshot traegt Luft-Grab-Zustand');
  const s2=makeState('2p',{enemyCount:0});
  const c0=stateChecksum(s2);
  activateItemBlocksInBox(s2,{x:7*UNIT,y:6*UNIT,w:UNIT,h:UNIT},
    s2.players[0]);
  ok(stateChecksum(s2)!==c0,'Checksum sieht geoeffnete Truhe');
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(basic.includes('airthrowkick')&&basic.includes('airthrowball')&&
     basic.includes('airthrowdownslam')&&
     basic.includes('Greifer zieht SICH an den gestunnten Gegner heran')&&
     basic.includes('Jeder Angriff jeder Seite aktiviert die Truhe'),
     'Animation/Sounds/Logik verdrahtet');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(html.includes('Luft-Grab')&&html.includes('jeder Angriff')&&
     html.includes('alle vier Luft-Würfe machen 10 %'),
     'Hilfe erklaert Truhe + Luft-Grab');
}
setActiveMap('arena');
console.log('air-grab-item ok',n);
