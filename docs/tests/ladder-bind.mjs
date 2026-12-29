// Leiter-Interaktion per Taste (Leon, 2026-12-29): kein
// Auto-Anhaengen bei hoch, Leiter-Taste haengt ein/loest,
// Standards RS=Leiter, LS=Stampfattacke.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, UNIT, botInput } from '../src/basic.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,shield:false,shieldPressed:false,grab:false,
  grabPressed:false,pound:false,poundPressed:false,ladder:false,
  ladderPressed:false,sprint:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,inp,steps)=>{for(let i=0;i<steps;i++)step(s,[inp,idle],DT);};
const press={...idle,ladder:true,ladderPressed:true};
function setup(){
  const s=makeState('2p',{map:'Grasland',enemyCount:0});
  const p=s.players[0];
  const lad=s.map.ladders.find(l=>l.top===11&&l.bottom===14);
  p.x=lad.x*UNIT+6; p.y=14*UNIT-p.h; p.vx=p.vy=0; p.grounded=true;
  s.players[1].x=p.x+900; s.sprite.active=false;
  return {s,p,lad};
}
// Kein Auto-Grab, Kampf an der Leiter ungestört
{
  const {s,p}=setup();
  run(s,{...idle,up:true},60);
  ok(!p.climbing,'hoch steuern haengt nicht automatisch ein');
  step(s,[{...idle,up:true,quick:true,quickPressed:true},idle],DT);
  ok(!p.climbing&&p.attackT>0,'hoch+Schnell an Leiter = Angriff, kein Anhaengen');
  run(s,idle,90);
}
// Anhängen Boden, klettern, Toggle-Loslassen, Re-Grab-Sperre
{
  const {s,p}=setup();
  step(s,[{...press,up:true},idle],DT);
  ok(p.climbing,'Leiter-Taste am Boden haengt ein');
  run(s,{...idle,up:true},40);
  ok(p.climbing&&p.y<14*UNIT-p.h,'klettert hoch');
  step(s,[press,idle],DT);
  ok(!p.climbing,'Leiter-Taste erneut = loslassen ohne Sprung');
  ok(p.vy<=60,'Loslassen ist kein Sprung');
  step(s,[press,idle],DT);
  ok(!p.climbing,'Re-Grab-Sperre direkt nach Loslassen');
  run(s,idle,60);
  p.x=p.ladder?.x*UNIT+6||p.x;
  step(s,[press,idle],DT);
  ok(p.climbing,'nach Sperre haengt Leiter-Taste wieder ein');
  // Abspringen wie gewohnt
  step(s,[{...idle,jump:true,jumpPressed:true,right:true},idle],DT);
  ok(!p.climbing&&p.vy<0&&p.vx>0,'Sprung = von Leiter abspringen');
}
// Anhängen in der Luft
{
  const {s,p,lad}=setup();
  p.y=12.5*UNIT-p.h; p.grounded=false; p.vy=120;
  step(s,[press,idle],DT);
  ok(p.climbing&&p.ladder===lad,'Leiter-Taste in der Luft haengt ein');
}
// Anhängen von oben + runter klettern + unten absteigen
{
  const {s,p}=setup();
  p.y=11*UNIT-p.h; p.grounded=true;
  run(s,{...idle,down:true},30);
  ok(!p.climbing,'runter oben haengt nicht automatisch ein');
  step(s,[{...press,down:true},idle],DT);
  ok(p.climbing,'Leiter-Taste oben steigt ein');
  run(s,{...idle,down:true},220);
  ok(!p.climbing&&p.grounded&&Math.abs((p.y+p.h)-14*UNIT)<3,
     'unten sauber abgestiegen');
}
// Bot nutzt Leiter-Taste
{
  const s=makeState('cpu',{map:'Grasland',enemyCount:0});
  const bot=s.players[1], foe=s.players[0];
  const lad=s.map.ladders.find(l=>l.top===11&&l.bottom===14);
  bot.x=lad.x*UNIT+6; bot.y=14*UNIT-bot.h; bot.grounded=true;
  foe.x=bot.x; foe.y=5*UNIT-foe.h; foe.grounded=true;
  s.sprite.active=false;
  let inp=null;
  for(let i=0;i<30&&!inp?.ladderPressed;i++) inp=botInput(s,DT,1);
  ok(inp.ladderPressed===true,'Bot drueckt Leiter-Taste zum Anhaengen');
  step(s,[idle,inp],DT);
  ok(bot.climbing,'Bot haengt per Leiter-Taste ein');
}
// Standards, Belegung, Touch, Hilfe, Migration
{
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  for(const src of [basic,menus]){
    ok(src.includes("'Leiter'"),'Aktion Leiter in Belegung');
    ok(src.includes('Leiter:[11]'),'Leiter-Standard RS (11)');
    ok(src.includes('Stampfattacke:[10]'),'Stampf-Standard LS (10)');
    ok(src.includes("Leiter:['KeyE']")&&src.includes("Leiter:['KeyB']"),
       'Leiter-Tastatur P1 E, P2 B');
    ok(src.includes("JSON.stringify(saved.Stampfattacke)==='[11]'"),
       'Migration nur alter Standard Stampf=RS');
  }
  ok(menus.includes("['ladder','🪜','Leiter']"),'Touch-Leiter-Knopf im Layout');
  ok(menus.includes('layout.ladder=cloneLayout'),'Alte Layouts migrieren Leiter-Knopf');
  ok(html.includes('data-touch="ladder"'),'Touch-Leiter-Knopf im Spiel');
  ok(html.includes('rechter Stick reindrücken')&&
     html.includes('linker Stick reindrücken')&&
     html.includes('hoch steuern hängt nicht mehr automatisch ein'),
     'Hilfe erklaert Leiter-/Stampf-Standards');
  ok(basic.includes("ladder:held('Leiter')"),'Leiter-Belegung wirkt im Spiel');
  ok(basic.includes('ladderoff:['),'Loslassen-Sound vorhanden');
}
console.log('ladder-bind:',n,'ok');
