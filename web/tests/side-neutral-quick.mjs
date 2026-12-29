// online-91: Seiten-Quick Ueberkopfhieb, Neutral Paper-Doppeltritt.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, sideChopPose, neutralKickPose,
  attackHitboxes, quickKindFor, LEG_LENGTH, FIGHT } from '../src/basic.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
function setup(){const s=makeState('2p',{enemyCount:0});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const [p,foe]=s.players;p.x=720;foe.x=1600;foe.y=p.y;
 p.face=1;p.vx=p.vy=0;foe.vx=foe.vy=0;s.sprite.active=false;
 return{s,p,foe};}
const press=extra=>({...idle,quick:true,quickPressed:true,
 attack:true,attackPressed:true,...extra});
// Side standing = ftilt chop overhead then down front, fast
{
 const {s,p}=setup();
 ok(quickKindFor({right:true},p)==='ftilt','Seite Quick = ftilt');
 step(s,[press({right:true}),idle],DT);
 ok(p.attackKind==='ftilt','Ueberkopfhieb startet');
 ok(FIGHT.attacks.ftilt.time<=0.30,'kurz/schnell');
 let overhead=false,downFront=false;
 for(let i=0;i<40;i++){step(s,[idle,idle],DT);
  const pose=sideChopPose(p);
  if(pose.overhead)overhead=true;
  if(pose.phase==='active'&&pose.tip.y>pose.shoulder.y+20)downFront=true;}
 ok(overhead,'Waffe ueber Kopf');
 ok(downFront,'Hieb endet unten vorne');
 ok((s.moveSoundQueue||[]).includes('sidechop')||s.moveSoundKind==='sidechop','Hieb-Sound');
}
// Running side = dash chop, keeps speed
{
 const {s,p}=setup(); p.vx=420;
 step(s,[press({right:true}),idle],DT);
 ok(p.attackKind==='dash'&&p.vx>500,'laufend Fast-Attack-Hieb');
 for(let i=0;i<10;i++)step(s,[idle,idle],DT);
 const boxes=attackHitboxes(p);
 ok(boxes.length===1,'Waffen-Hitbox eine Box');
}
// Neutral: two kicks, pauses aligned, peak flames, rear half
{
 const {s,p,foe}=setup(); foe.x=p.x+85; foe.y=p.y;
 const pct0=foe.percent;
 step(s,[press({}),idle],DT);
 ok(p.attackKind==='jab','Neutral startet');
 let pose=neutralKickPose(p);
 ok(pose.kick===1&&pose.aligned,'Pause1 ausgerichtet');
 ok(Math.abs(pose.legLength-LEG_LENGTH)<1e-9,'Bein normal lang');
 ok(pose.frontFactor===1.5,'Flamme 1,5 Beinlaengen');
 ok(pose.rearFactor===0.75,'hinten halb 0,75');
 // advance to peak
 for(let i=0;i<8;i++)step(s,[idle,idle],DT);
 pose=neutralKickPose(p);
 ok(pose.peak&&pose.frontFactor===2&&pose.rearFactor===1,
  'Peak 2 vorne, 1 hinten f='+pose.frontFactor);
 const boxes=attackHitboxes(p);
 ok(boxes.length===2,'Front+Rear Hitbox');
 ok(boxes[0].dir===1&&boxes[1].dir===-1,'Rear entgegen Blick');
 // rotate to pause2
 for(let i=0;i<60 && neutralKickPose(p).phase!=='pause2';i++)
   step(s,[idle,idle],DT);
 pose=neutralKickPose(p);
 ok(pose.phase==='pause2'&&pose.kick===2&&pose.aligned,'Pause2 ausgerichtet');
 ok(pose.frontDir===-1&&pose.rearDir===1,'Blick gedreht, hinten neu');
 for(let i=0;i<8;i++)step(s,[idle,idle],DT);
 pose=neutralKickPose(p);
 ok(pose.peak&&pose.frontFactor===2,'Peak auch Tritt2');
 // finish rotation back
 for(let i=0;i<80;i++)step(s,[idle,idle],DT);
 ok(p.attackT<=0,'Move endet in Ausgangsposition');
 ok(foe.percent<pct0,'mindestens ein Tritt trifft pct='+foe.percent);
 ok((s.moveSoundQueue||[]).includes('neutralkick')||s.moveSoundKind==='neutralkick','Flammen/Tritt-Sound');
}
// Help + version marker sources
{
 const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
 ok(menus.includes('Paper-Tritte mit blauen Sohlenflammen'),'Hilfe Neutral');
 ok(menus.includes('Überkopfhieb'),'Hilfe Seite');
 const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
 ok(basic.includes('sidechop')&&basic.includes('neutralkick'),'Sounds verdrahtet');
}
console.log('side-neutral-quick',n,'ok');
