// Bloecke mit 2 Angriffen zerstoeren (Leon 2026-12-29 20:30):
// dieselben Bloecke wie Gegenspringen/Pound, 1. Treffer reisst
// an, 2. bricht. Truhen/Plattformen/Boden nie.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, blockAt, isBreakableBlock,
  hitBlockWithAttack, blockHitCount, BLOCK_BREAK_SPEC,
  botInput, setActiveMap } from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quickPressed:false,specialPressed:false,
  shield:false,shieldPressed:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(BLOCK_BREAK_SPEC.attackHits===2,'genau 2 Angriffs-Treffer');

// Einheit: 1. reisst an, gleicher Angriff zaehlt nicht doppelt,
// 2. anderer Angriff bricht, Respawn-Map gesetzt.
{
  const s=makeState('2p',{enemyCount:0});
  const b=blockAt(22,10); ok(b?.ch==='B'&&isBreakableBlock(b),'Arena-B zerbrechlich');
  ok(hitBlockWithAttack(s,b,s.players[0],'a1')==='cracked','1. Treffer reisst an');
  ok(blockHitCount(s,22,10)===1,'Riss gezaehlt');
  ok(s.blockCrackCount===1&&s.blockCrackFx.length===1,'Knack-Sound-Zaehler + Splitter');
  ok(hitBlockWithAttack(s,b,s.players[0],'a1')===false,'gleicher Angriff kein Doppelzaehlen');
  ok(blockHitCount(s,22,10)===1,'immer noch 1');
  ok(hitBlockWithAttack(s,b,s.players[1],'a2')==='broken','2. Treffer bricht');
  ok(s.brokenBlocks.has('22,10')&&blockHitCount(s,22,10)===0,'gebrochen, Riss weg');
  ok(blockAt(22,10)===null,'durchlaessig nach Bruch');
  ok(hitBlockWithAttack(s,b,s.players[0],'a3')===false,'kaputter Block kein weiterer Treffer');
}
// Truhe, Plattform, Boden ganz unten: nie.
{
  const s=makeState('2p',{enemyCount:0});
  const chest=blockAt(7,6), plat=blockAt(13,4), ground=blockAt(5,14);
  ok(chest?.ch==='?'&&hitBlockWithAttack(s,chest,s.players[0],'x1')===false,'Truhe nie');
  ok(plat?.ch==='='&&hitBlockWithAttack(s,plat,s.players[0],'x2')===false,'Plattform nie');
  ok(ground?.ch==='#'&&!isBreakableBlock(ground)&&
     hitBlockWithAttack(s,ground,s.players[0],'x3')===false,'Boden ganz unten nie');
  ok(s.blockHits.size===0&&s.brokenBlocks.size===0,'nichts angerissen/gebrochen');
}
// Nahkampf echt im Spiel: Jab gegen Wand-Block, 2x.
{
  const s=makeState('2p',{enemyCount:0}), p=s.players[0];
  s.players[1].x=2*UNIT; s.players[1].y=14*UNIT-s.players[1].h;
  const jab=()=>{ p.x=16*UNIT; p.y=14*UNIT-p.h; p.vx=p.vy=0;
    p.grounded=true; p.face=1; p.attackT=0; p.attackCd=0; p.recoveryT=0;
    step(s,[{...idle,quick:true,quickPressed:true,attack:true,attackPressed:true},idle],DT);
    for(let i=0;i<50;i++) step(s,[idle,idle],DT); };
  jab();
  ok(blockHitCount(s,17,12)===1,'Jab 1 reisst Wand-Block an: '+[...s.blockHits.keys()]);
  ok(!s.brokenBlocks.size,'nach 1 Jab noch ganz');
  jab();
  ok(s.brokenBlocks.has('17,12'),'Jab 2 bricht Wand-Block');
}
// Projektil (Rakete) zaehlt, Plattform stoppt ohne Zaehlen.
{
  const s=makeState('2p',{enemyCount:0}), p=s.players[0];
  p.x=14*UNIT; p.y=14*UNIT-p.h; p.grounded=true; p.face=1;
  s.players[1].x=2*UNIT; s.players[1].y=14*UNIT-s.players[1].h;
  const shoot=()=>{ s.projectiles.push({kind:'missile',owner:0,
      x:16*UNIT,y:12*UNIT+24,prevX:16*UNIT,originX:p.x+p.w/2,
      vx:620,r:9,w:36,h:16,life:1.6});
    for(let i=0;i<40&&s.projectiles.length;i++) step(s,[idle,idle],DT); };
  shoot(); ok(blockHitCount(s,17,12)===1,'Rakete 1 reisst an');
  shoot(); ok(s.brokenBlocks.has('17,12'),'Rakete 2 bricht');
}
// Bombe-Explosion zaehlt.
{
  const s=makeState('2p',{enemyCount:0});
  s.players[0].x=2*UNIT; s.players[0].y=14*UNIT-s.players[0].h;
  s.players[1].x=5*UNIT; s.players[1].y=14*UNIT-s.players[1].h;
  const boom=()=>{ s.bombs.push({owner:0,x:22*UNIT+24,y:10*UNIT+24,
      vx:0,vy:0,r:10,fuse:0.01});
    for(let i=0;i<10;i++) step(s,[idle,idle],DT); };
  boom(); ok(blockHitCount(s,22,10)===1,'Bombe 1 reisst an');
  boom(); ok(s.brokenBlocks.has('22,10'),'Bombe 2 bricht');
}
// Loch-Abdeckung: 2 Angriffe oeffnen das ganze Loch.
{
  const s=makeState('2p',{mapId:'grassland',enemyCount:0});
  const cov=s.deathHoles.find(h=>h.covered); ok(!!cov,'versperrtes Loch da');
  const b=blockAt(cov.tx,cov.ty); ok(b?.deathCover,'Abdeckung zerbrechlich');
  ok(hitBlockWithAttack(s,b,s.players[0],'c1')==='cracked','Abdeckung angerissen');
  ok(!s.brokenBlocks.size,'Loch noch zu');
  ok(hitBlockWithAttack(s,b,s.players[0],'c2')==='broken','Abdeckung zerschlagen');
  ok([...s.brokenBlocks.keys()].length===cov.width,'ganzes Loch offen');
}
// Online: Checksum sieht den Riss, Snapshot-Map enthaelt ihn.
{
  const s=makeState('2p',{enemyCount:0});
  const before=stateChecksum(s);
  hitBlockWithAttack(s,blockAt(22,10),s.players[0],'o1');
  ok(stateChecksum(s)!==before,'Checksum unterscheidet Riss');
  const snap=JSON.parse(JSON.stringify(
    {blockHits:Object.fromEntries(s.blockHits)}));
  const restored=new Map(Object.entries(snap.blockHits));
  ok(restored.get('22,10')?.hits===1,'Snapshot traegt Riss');
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(basic.includes("'blockHits'"),'Snapshot-Map-Liste enthaelt blockHits');
  ok(basic.includes('Angerissene Bloecke'),'Riss wird gezeichnet');
  ok(basic.includes("blockMaterialSound")&&basic.includes("'crack'"),'Material-Knack-Sound verdrahtet');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(html.includes('2 Angriffen'),'Hilfe erklaert 2 Angriffe');
}
// Bot: Block im Weg zum Ziel wird angegriffen (Stufe 10).
{
  const s=makeState('cpu',{enemyCount:0,botLevel:10});
  const me=s.players[1], foe=s.players[0];
  me.x=16*UNIT; me.y=14*UNIT-me.h; me.vx=me.vy=0; me.grounded=true; me.face=1;
  me.attackCd=0; me.attackT=0;
  foe.x=2*UNIT; foe.y=14*UNIT-foe.h; foe.sprites=0; foe.percent=500;
  s.sprite={x:25*UNIT,y:13*UNIT,r:26,active:true,respawnT:0,spawnIndex:0};
  s.droppedSprites=[];
  const inp=botInput(s,DT,1);
  ok(inp.quickPressed===true,'Bot greift Block im Weg an');
}
setActiveMap('arena');
console.log('block-attack ok',n);
