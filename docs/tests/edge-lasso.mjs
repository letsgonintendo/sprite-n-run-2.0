// online-103 Kanten-Lasso: Auto-Lock, Prio Spieler/Sprite,
// Hang 1s unverwundbar, keine Angriffe, Aufstieg/Rolle/Fallen.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, EDGE_LASSO_SPEC,
  edgeCandidates, findEdgeLassoTarget, ledgeHangPose,
  ledgeRollPose, botInput, segmentIntersectsBox }
  from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false,
  poundPressed:false,ladderPressed:false};
const grab={...idle,grab:true,grabPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,i0,k,i1=idle)=>{for(let i=0;i<k;i++)step(s,[i0,i1],DT);};
ok(EDGE_LASSO_SPEC.invulnSeconds===1,'1s unverwundbar');
ok(segmentIntersectsBox({x:0,y:0},{x:100,y:100},
  {x:40,y:40,w:20,h:20}),'Segment schneidet Box');
ok(!segmentIntersectsBox({x:0,y:0},{x:100,y:0},
  {x:40,y:40,w:20,h:20}),'Segment verfehlt Box');
// Arena-Plattform Reihe 4, x13..17: linke Kante 13*48,192
function setup(){
  const s=makeState('2p',{enemyCount:0}),p=s.players[0],foe=s.players[1];
  run(s,idle,30);
  s.sprite.active=false; s.droppedSprites=[]; s.enemies=[];
  p.x=13*UNIT-230; p.y=150; p.face=1; p.vx=p.vy=0;
  p.grounded=false; p.attackT=0; p.attackCd=0; p.recoveryT=0;
  p.invuln=0;
  foe.x=1500; foe.y=100; foe.vx=foe.vy=0; foe.grounded=false;
  return {s,p,foe};
}
{
  const {s,p}=setup();
  const edges=edgeCandidates(s);
  ok(edges.some(e=>e.x===13*UNIT&&e.y===4*UNIT&&e.dir===1&&
    e.kind==='platform'),'Plattformkante gefunden');
  const gs=makeState('2p',{enemyCount:0,map:'Grasland'});
  const ge=edgeCandidates(gs);
  ok(ge.some(e=>e.kind==='block'),'Blockkante gefunden');
  ok(ge.some(e=>e.kind==='ground'),
    'Bodenkante an Todesloch gefunden');
  const t=findEdgeLassoTarget(s,p,'air');
  ok(t&&t.x===13*UNIT&&t.dir===1,'Auto-Lock naechste Kante');
  step(s,[grab,idle],DT);
  ok(p.edgeLassoMode&&p.attackKind==='grab','Kanten-Modus startet');
  for(let i=0;i<120&&!p.ledgeHang;i++){p.vy=0;step(s,[idle,idle],DT);}
  ok(p.ledgeHang&&p.ledgeEdge.x===13*UNIT,'haengt an Kante');
  ok(p.invuln>0.7&&p.invuln<=1,'1s unverwundbar laeuft');
  ok(ledgeHangPose(p).active&&ledgeHangPose(p).hand.x===13*UNIT,
    'Hang-Pose Hand an Kante');
  ok(s.moveSoundQueue.includes('edgelasso')&&
     s.moveSoundQueue.includes('ledgehang'),'Sounds');
  // Angriff am Hang: loslassen, kein Angriff
  step(s,[{...idle,quickPressed:true},idle],DT);
  ok(!p.ledgeHang&&p.attackT<=0,'Quick loest, greift nicht an');
}
// Aufstieg: Stick zur Plattform
{
  const {s,p}=setup();
  step(s,[grab,idle],DT);
  for(let i=0;i<120&&!p.ledgeHang;i++){p.vy=0;step(s,[idle,idle],DT);}
  step(s,[{...idle,right:true},idle],DT);
  ok(!p.ledgeHang&&p.grounded&&Math.abs(p.y+p.h-4*UNIT)<2&&
     p.x>=13*UNIT&&p.x<13*UNIT+30,'direkt am Rand draufgestiegen');
  ok(s.moveSoundQueue.includes('ledgeclimb'),'Aufstieg-Sound');
}
// Weg = fallen
{
  const {s,p}=setup();
  step(s,[grab,idle],DT);
  for(let i=0;i<120&&!p.ledgeHang;i++){p.vy=0;step(s,[idle,idle],DT);}
  step(s,[{...idle,left:true},idle],DT);
  ok(!p.ledgeHang&&!p.grounded&&p.vx<0,'weg = von Kante fallen');
}
// Manoever + hin = Rolle als Ball bis Mitte
{
  const {s,p}=setup();
  step(s,[grab,idle],DT);
  for(let i=0;i<120&&!p.ledgeHang;i++){p.vy=0;step(s,[idle,idle],DT);}
  const center=p.ledgeEdge.centerX;
  step(s,[{...idle,right:true,shield:true,shieldPressed:true},idle],DT);
  ok(p.ledgeRollT>0&&ledgeRollPose(p).active,'Rolle startet');
  for(let i=0;i<240&&p.ledgeRollT>0;i++)step(s,[idle,idle],DT);
  ok(Math.abs(p.x+p.w/2-center)<2&&p.grounded,
    'Rolle endet Plattform-Mitte');
  ok(s.moveSoundQueue.includes('ledgeroll'),'Rollen-Sound');
}
// Sprung normal von Kante
{
  const {s,p}=setup();
  step(s,[grab,idle],DT);
  for(let i=0;i<120&&!p.ledgeHang;i++){p.vy=0;step(s,[idle,idle],DT);}
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(!p.ledgeHang&&p.vy<-500&&p.airJump,'Sprung wie vom Boden');
}
// Prio 1: Spieler springt zwischen Kanten-Wurf (diagonal)
{
  const {s,p,foe}=setup();
  step(s,[grab,idle],DT);
  ok(p.edgeLassoMode,'Kanten-Wurf laeuft');
  foe.x=p.x+120; foe.y=p.y-10; foe.vx=foe.vy=0; foe.grounded=false;
  foe.invuln=0;
  for(let i=0;i<90&&!p.holding;i++){p.vy=0;foe.vy=0;
    step(s,[idle,idle],DT);}
  ok(p.holding&&foe.heldBy===0&&!p.ledgeHang,
    'Spieler dazwischen wird gegrabt statt Kante');
}
// Sprite magnetisch vertikal schlaegt Kante
{
  const {s,p}=setup();
  s.sprite.active=true; s.sprite.x=p.x+p.w/2+90;
  s.sprite.y=p.y-190; s.sprite.r=26; s.sprite.lassoBy=-1;
  step(s,[grab,idle],DT);
  ok(p.spriteLassoMode&&!p.edgeLassoMode,
    'Sprite vertikal magnetisch vor Kante');
}
// Bot: Hang aufsteigen + Checksum
{
  const s=makeState('cpu',{enemyCount:0,botLevel:7});
  run(s,idle,30);
  const bot=s.players[1];
  bot.ledgeHang=true;
  bot.ledgeEdge={x:624,y:192,tx:13,ty:4,dir:1,centerX:744};
  const inp=botInput(s,DT,1);
  ok(inp.right,'Bot steigt am Hang zur Plattform');
  const a=stateChecksum(s); bot.ledgeHang=false;
  ok(stateChecksum(s)!==a,'Checksum sieht Hang');
}
// Verdrahtung Hilfe/Animation
{
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(basic.includes('Kanten-Lasso')&&basic.includes('ledgeHang')&&
     basic.includes('Vorwärtsrolle als Ball'),'Animation verdrahtet');
  ok(html.includes('Kanten-Lasso')&&html.includes('1 Sekunde unverwundbar')&&
     html.includes('Plattform-Mitte'),'Hilfe erklaert Kanten-Lasso');
}
console.log(`edge-lasso: ${n} ok`);
