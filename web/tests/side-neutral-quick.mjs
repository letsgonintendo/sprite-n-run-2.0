// online-130: Seiten-Quick Ueberkopfhieb, Neutral Paper-Doppeltritt.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, sideChopPose, neutralKickPose,
  uppercutPose, attackHitboxes, quickKindFor, LEG_LENGTH, FIGHT,
  knockbackScaleForPercent } from '../src/basic.js';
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
// Neutral BODEN = Uppercut diagonal 1 Characterlaenge
{
 const {s,p,foe}=setup(); p.x=400; foe.x=p.x+62; foe.y=p.y;
 ok(quickKindFor({},p)==='uppercut','Neutral Boden = Uppercut');
 const x0=foe.x,y0=foe.y,pct0=foe.percent;
 step(s,[press({}),idle],DT);
 ok(p.attackKind==='uppercut','Uppercut startet, kein Spin-Kick');
 let diag=false,hit=false,maxDx=0,minDy=0;
 for(let i=0;i<90;i++){step(s,[idle,idle],DT);
  const pose=uppercutPose(p);
  if(pose.diagonal)diag=true;
  if(foe.percent<pct0)hit=true;
  maxDx=Math.max(maxDx,foe.x-x0);
  minDy=Math.min(minDy,foe.y-y0);}
 ok(diag,'Faust/Waffe diagonal hoch-vorne');
 ok(hit,'Uppercut trifft pct='+foe.percent);
 ok(maxDx>40&&minDy<-15,'diagonal weg maxDx='+maxDx+' minDy='+minDy);
 ok((s.moveSoundQueue||[]).includes('uppercut')||s.moveSoundKind==='uppercut','Uppercut-Sound');
 // Prozent-Skalierung + Flammenflug unter 50
 ok(knockbackScaleForPercent(40)>knockbackScaleForPercent(150),
  'weniger Prozent = viel weiter');
 const t=setup(); t.p.x=400; t.foe.x=t.p.x+62; t.foe.y=t.p.y; t.foe.percent=55;
 step(t.s,[press({}),idle],DT);
 for(let i=0;i<40&&!(t.foe.knockFlightT>0);i++)step(t.s,[idle,idle],DT);
 ok(t.foe.percent<50&&t.foe.knockFlightT>0,
  'unter 50 Flammenflug pct='+t.foe.percent);
}
// Neutral LUFT = Spin-Kick Sohlenflammen
{
 const {s,p,foe}=setup(); p.y-=240; p.grounded=false; p.vy=0;
 foe.x=p.x+85; foe.y=p.y; foe.grounded=false;
 ok(quickKindFor({},p)==='jab','Neutral Luft = Spin-Kick');
 const pct0=foe.percent;
 step(s,[press({}),idle],DT);
 ok(p.attackKind==='jab','Spin-Kick startet in Luft');
 let pose=neutralKickPose(p);
 ok(pose.kick===1&&pose.aligned,'Pause1 ausgerichtet');
 ok(Math.abs(pose.legLength-LEG_LENGTH)<1e-9,'Bein normal lang');
 ok(pose.frontFactor>=1.5&&Math.abs(pose.rearFactor-pose.frontFactor/2)<1e-9,'Flamme 1,5 hinten halb (Peak-Fenster 2,5x)');
 for(let i=0;i<2;i++)step(s,[idle,idle],DT); // Peak-Fenster 2,5x schneller
 pose=neutralKickPose(p);
 ok(pose.peak&&pose.frontFactor===2&&pose.rearFactor===1,'Peak 2/1');
 ok(attackHitboxes(p).length===2,'Front+Rear Hitbox');
 for(let i=0;i<60 && neutralKickPose(p).phase!=='pause2';i++)
   step(s,[idle,idle],DT);
 pose=neutralKickPose(p);
 ok(pose.phase==='pause2'&&pose.kick===2&&pose.aligned,'Pause2');
 ok(foe.percent<pct0,'Spin-Kick trifft pct='+foe.percent);
 ok((s.moveSoundQueue||[]).includes('neutralkick')||s.moveSoundKind==='neutralkick','Flammen-Sound');
}
// Help + version marker sources
{
 const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
 ok(menus.includes('Uppercut diagonal')&&menus.includes('Spin-Kick'),'Hilfe Neutral Boden/Luft');
 ok(menus.includes('Überkopfhieb'),'Hilfe Seite');
 const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
 ok(basic.includes('sidechop')&&basic.includes('neutralkick')&&basic.includes('uppercut:'),'Sounds verdrahtet');
}
console.log('side-neutral-quick',n,'ok');
