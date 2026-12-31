// Doppelte Map-Hoehe, Leitern, Block-Regel, Tiefe (Leon 2026-12-28)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MAPS, UNIT, WORLD, setActiveMap,
  blockRuleViolations, ladderNear, LADDER_SPEC, floorYBelow,
  makeEnemies, botInput } from '../src/basic.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quickPressed:false,specialPressed:false,
  shield:false,shieldPressed:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,inp,steps)=>{for(let i=0;i<steps;i++)step(s,[inp,idle],DT);};

ok(MAPS.length===17,'17 Maps');
for(const m of MAPS){
  ok(m.grid.length===30,m.name+' doppelt hoch (30 Reihen)');
  ok(blockRuleViolations(m).length===0,
     m.name+' Block-Regel: nie 1 Reihe ueber Plattform '+JSON.stringify(blockRuleViolations(m).slice(0,3)));
  ok(m.ladders.length>=10,m.name+' Leitern vorhanden ('+m.ladders.length+')');
  for(const top of [2,5,8,11,14])
    ok(m.ladders.some(l=>l.top===top),m.name+' Leiter ab Ebene '+top);
  ok(m.coins.some(([,y])=>y<14)&&m.sprites.some(([,y])=>y<14),
     m.name+' Muenzen+Sprites oben');
  ok(m.grid.slice(0,14).join('').includes('?'),m.name+' Item-Box oben');
  ok(m.grid.slice(0,15).join('').includes('='),m.name+' Plattformen oben');
  // Leiter-Zellen im Grid markiert, nicht solid
  ok(m.ladders.every(l=>m.grid[l.top][l.x]==='L'),m.name+' Leiter-Zellen im Grid');
}
// Gegner oben wie unten
{
  const s=makeState('2p',{map:'Grasland',enemyCount:12});
  ok(s.enemies.some(e=>e.spawnY<14*UNIT),'Gegner in oberer Haelfte');
  ok(s.enemies.some(e=>e.spawnY>=14*UNIT),'Gegner in unterer Haelfte');
}
// Leiter klettern: hoch, oben landen, runter, unten absteigen, abspringen
{
  const s=makeState('2p',{map:'Grasland',enemyCount:0});
  const p=s.players[0];
  const lad=s.map.ladders.find(l=>l.top===11&&l.bottom===14);
  ok(!!lad,'Leiter Ebene 11->14 gefunden');
  // unten an die Leiter stellen (Fuesse auf Ebene 14)
  p.x=lad.x*UNIT+6; p.y=14*UNIT-p.h; p.vx=p.vy=0; p.grounded=true;
  run(s,{...idle,up:true},40);
  ok(!p.climbing,'hoch steuern haengt NICHT automatisch ein (Leon)');
  step(s,[{...idle,up:true,ladder:true,ladderPressed:true},idle],DT);
  run(s,{...idle,up:true},40);
  ok(p.climbing,'Leiter-Taste = anhaengen und klettern');
  const yMid=p.y;
  run(s,{...idle,up:true},160);
  ok(!p.climbing&&p.grounded&&Math.abs((p.y+p.h)-11*UNIT)<3,
     'oben sauber auf Plattform gelandet, Fuesse auf Oberkante');
  ok(yMid<14*UNIT-p.h,'wirklich hochgeklettert');
  // von oben wieder einsteigen und runter
  p.x=lad.x*UNIT+6; p.y=11*UNIT-p.h; p.grounded=true; p.vx=p.vy=0;
  p.ladderRegrabT=0;
  step(s,[{...idle,down:true,ladder:true,ladderPressed:true},idle],DT);
  ok(p.climbing,'Leiter-Taste oben = einsteigen');
  run(s,{...idle,down:true},200);
  ok(!p.climbing&&p.grounded&&Math.abs((p.y+p.h)-14*UNIT)<3,
     'unten sauber abgestiegen');
  // Abspringen von der Leiter
  p.x=lad.x*UNIT+6; p.y=14*UNIT-p.h; p.grounded=true;
  p.ladderRegrabT=0;
  step(s,[{...idle,up:true,ladder:true,ladderPressed:true},idle],DT);
  run(s,{...idle,up:true},30);
  ok(p.climbing,'wieder an der Leiter');
  step(s,[{...idle,jump:true,jumpPressed:true,right:true},idle],DT);
  ok(!p.climbing&&p.vy<0&&p.vx>0,'Sprung = von Leiter abspringen');
}
// Obere Bereiche erreichbar: Kette der Leitern bis Ebene 2
{
  const s=makeState('2p',{map:'Cyberpunk-Stadt',enemyCount:0});
  const p=s.players[0];
  for(const top of [11,8,5,2]){
    const lad=s.map.ladders.find(l=>l.top===top);
    p.x=lad.x*UNIT+6; p.y=lad.bottom*UNIT-p.h; p.grounded=true; p.vx=p.vy=0; p.ladderRegrabT=0;
    step(s,[{...idle,up:true,ladder:true,ladderPressed:true},idle],DT);
    run(s,{...idle,up:true},220);
    ok(!p.climbing&&Math.abs((p.y+p.h)-top*UNIT)<3,
       'Ebene '+top+' per Leiter erreicht');
  }
  ok(p.y<3*UNIT,'ganz oben in der Map');
}
// Sprite-Drop oben landet auf Plattform, nicht auf dem Boden
{
  const s=makeState('2p',{map:'Grasland',enemyCount:0});
  setActiveMap(s.map);
  const segY=8*UNIT;
  let x=null;
  for(let tx=0;tx<s.map.width;tx++) if(s.map.grid[8][tx]==='='){x=tx*UNIT+24;break;}
  ok(floorYBelow(x,segY-60)===segY,'Drop-Floor oben = Plattform');
}
// Bot klettert Richtung Ziel oben
{
  const s=makeState('cpu',{map:'Grasland',enemyCount:0});
  const bot=s.players[1], foe=s.players[0];
  const lad=s.map.ladders.find(l=>l.top===11&&l.bottom===14);
  bot.x=lad.x*UNIT+6; bot.y=14*UNIT-bot.h; bot.grounded=true;
  foe.x=bot.x; foe.y=5*UNIT-foe.h; foe.grounded=true;
  s.sprite.active=false;
  const inp=botInput(s,DT,1);
  ok(inp.up===true,'Bot steuert an Leiter hoch zum Ziel oben');
  bot.climbing=true; bot.ladder=lad;
  const inp2=botInput(s,DT,1);
  ok(inp2.up===true,'Bot klettert weiter hoch');
}
// Tiefe im Renderer verdrahtet
{
  const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(art.includes('2.5D-Extrusion')&&art.includes('Kontaktschatten'),
     'Block-Tiefe: Ober-/Seitenflaeche + Schatten');
  ok(art.includes('BG_PARALLAX')&&art.includes('0.07, 0.12, 0.18, 0.24'),'Vier weltfeste Parallax-Tiefenebenen');
  ok(basic.includes('LADDER_CHAR')&&basic.includes('p.climbing'),
     'Leiter-Rendering + Kletter-Physik verdrahtet');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(html.includes('Leitern:')&&html.includes('Fliegen ist ausdrücklich beabsichtigt'),
     'Hilfe: Leitern + Pound-Fliegen');
}
console.log('depth-ladder ok',n);

// --- Bloecke brechen + Plattformen durchfallen (Leon) ---
{
  const { blockAt, isBreakableBlock, BLOCK_BREAK_SPEC } =
    await import('../src/basic.js');
  // Kopfstoss von unten zerbricht Block, Item-Box nicht
  const s=makeState('2p',{enemyCount:0}),p=s.players[0];
  // Arena: B-Block Spalte 22 Reihe 10, darunter frei
  p.x=22*UNIT+6; p.y=11*UNIT; p.vy=-820; p.vx=0; p.grounded=false;
  for(let i=0;i<40&&!s.brokenBlocks.size;i++) step(s,[{...idle,jump:true},idle],DT);
  ok(s.brokenBlocks.has('22,10'),'Kopfstoss zerbricht Block');
  ok(blockAt(22,10)===null,'zerbrochener Block durchlaessig');
  ok(s.blockBreakFx.length>0,'Bruchstuecke sichtbar');
  // Item-Box unzerstoerbar, wird ausgeloest
  const s2=makeState('2p',{enemyCount:0}),q=s2.players[0];
  q.x=7*UNIT+6; q.y=7*UNIT; q.vy=-820; q.vx=0; q.grounded=false;
  for(let i=0;i<40;i++) step(s2,[{...idle,jump:true},idle],DT);
  ok(!s2.brokenBlocks.size&&blockAt(7,6)?.ch==='?','Item-Box nicht zerbrochen');
  ok(s2.usedItems.has('7,6'),'Item-Box ausgeloest');
  // Pound fliegt durch Block hindurch
  const s3=makeState('2p',{enemyCount:0}),r=s3.players[0];
  r.x=22*UNIT+6; r.y=8*UNIT; r.vy=0; r.grounded=false;
  step(s3,[{...idle,pound:true,poundPressed:true},idle],DT);
  ok(r.poundPhase==='hover','Pound-Knopf startet ueber Block');
  let through=false;
  for(let i=0;i<240;i++){ step(s3,[idle,idle],DT);
    if(s3.brokenBlocks.has('22,10')&&r.y>10*UNIT) through=true;
    if(r.grounded) break; }
  ok(s3.brokenBlocks.has('22,10'),'Pound zerbricht Block');
  ok(through&&r.grounded,'Pound fliegt hindurch bis Boden');
  // Respawn nach 8 s, nicht solange jemand drin steht
  const s4=makeState('2p',{enemyCount:0}),t=s4.players[0];
  t.x=22*UNIT+6; t.y=11*UNIT; t.vy=-820; t.grounded=false;
  for(let i=0;i<40&&!s4.brokenBlocks.size;i++) step(s4,[{...idle,jump:true},idle],DT);
  ok(s4.brokenBlocks.has('22,10'),'Block zerbrochen fuer Respawn-Test');
  t.x=22*UNIT+6; t.y=10*UNIT+4; t.vx=t.vy=0; // in der Luecke stehen
  for(let i=0;i<120*9;i++){ t.x=22*UNIT+6; t.y=10*UNIT+4; t.vx=t.vy=0; step(s4,[idle,idle],DT); }
  ok(s4.brokenBlocks.has('22,10'),'kein Respawn solange jemand drin steht');
  t.x=2*UNIT; t.y=13*UNIT-t.h; t.grounded=true;
  for(let i=0;i<120*2;i++) step(s4,[idle,idle],DT);
  ok(!s4.brokenBlocks.has('22,10')&&blockAt(22,10)?.ch==='B',
     'Block nach '+BLOCK_BREAK_SPEC.respawn+' s wieder da');
  // Plattform stehend + runter = durchfallen, kein Pound
  const s5=makeState('2p',{map:'Grasland',enemyCount:0}),u=s5.players[0];
  // Spalte mit freiem Fall bis zum Boden (Reihe 28) suchen:
  // die erste Plattform-Zelle kann ueber einem Huegel liegen,
  // dann landet man korrekt auf dem Huegel statt unten.
  let px=null; for(let tx=0;tx<s5.map.width&&px===null;tx++)
    if(s5.map.grid[14][tx]==='='&&s5.map.grid[28][tx]==='#'&&
       s5.map.grid.slice(15,28).every(r=>r[tx]==='.'||r[tx]==='L'||
         r[tx]==='=')) px=tx;
  u.x=px*UNIT+6; u.y=14*UNIT-u.h; u.grounded=true; u.vx=u.vy=0;
  step(s5,[{...idle,down:true},idle],DT);
  ok(!u.grounded&&!u.poundPhase&&u.dropThroughT>0,
     'stehend auf Plattform + runter = durchfallen, kein Pound');
  for(let i=0;i<60;i++) step(s5,[{...idle,down:true},idle],DT);
  ok(u.y+p.h>15*UNIT,'durch Plattform gefallen');
  // Fallend runter gehalten: durch alle Plattformen
  const s6=makeState('2p',{map:'Grasland',enemyCount:0}),v=s6.players[0];
  v.x=px*UNIT+6; v.y=11*UNIT-v.h; v.grounded=false; v.vy=300;
  let landedOnPlatform=false;
  for(let i=0;i<400;i++){ step(s6,[{...idle,down:true},idle],DT);
    if(v.grounded&&v.y+v.h<27*UNIT) landedOnPlatform=true;
    if(v.grounded) break; }
  ok(v.grounded&&!landedOnPlatform&&v.y+v.h>=27*UNIT,
     'fallend runter gehalten: durch alle Plattformen bis unten');
  // Block/Boden: kein Durchfallen, Ducken bleibt
  const s7=makeState('2p',{enemyCount:0}),w=s7.players[0];
  for(let i=0;i<50;i++) step(s7,[idle,idle],DT);
  ok(w.grounded,'auf Boden gelandet');
  step(s7,[{...idle,down:true},idle],DT);
  ok(w.grounded&&w.ducking,'Boden + runter = Ducken, kein Durchfallen');
  // Von unten durch Plattform springen und oben landen
  const s8=makeState('2p',{map:'Grasland',enemyCount:0}),z=s8.players[0];
  z.x=px*UNIT+6; z.y=15*UNIT; z.vy=-900; z.vx=0; z.grounded=false;
  for(let i=0;i<240&&!z.grounded;i++) step(s8,[{...idle,jump:true},idle],DT);
  ok(z.grounded&&Math.abs((z.y+z.h)-14*UNIT)<3,
     'von unten durch Plattform, oben gelandet');
  console.log('block-break/drop ok');
}
