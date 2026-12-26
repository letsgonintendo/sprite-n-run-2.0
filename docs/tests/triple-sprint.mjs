import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeState, step, MOVE } from '../src/basic.js';
const idle = { left:false,right:false,jump:false,jumpPressed:false,attackPressed:false,sprintPressed:false };
const DT = 1/120;
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=(s)=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);assert(s.players[0].grounded);};
// Apex einer Stufe messen (Sprung gehalten, Richtung gehalten)
function apexOfStage(stageWanted){
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  let apex=null;
  for(let stage=1; stage<=stageWanted; stage++){
    // Offener Schacht, fast im Stand: Timing zaehlt, kein Tempo-Zwang
    p.x=10; p.vx=0;
    for(let i=0;i<5;i++) step(s,[idle,idle],DT);
    const y0=p.y; let minY=p.y;
    step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
    assert(p.jumpStage===stage,'stufe '+stage+' statt '+p.jumpStage);
    for(let i=0;i<300 && !p.grounded;i++){
      step(s,[{...idle,jump:true},idle],DT);
      minY=Math.min(minY,p.y);
    }
    apex=y0-minY;
    assert(p.grounded,'gelandet stufe '+stage);
    if(stage<stageWanted) assert(p.chainStage===stage+1 && p.chainWindow>0,'fenster offen');
  }
  return apex;
}
const a1=apexOfStage(1), a2=apexOfStage(2), a3=apexOfStage(3);
ok(a2>a1+25,`stufe2 hoeher ${a1.toFixed(0)} -> ${a2.toFixed(0)}`);
ok(a3>a2+25,`stufe3 hoeher ${a2.toFixed(0)} -> ${a3.toFixed(0)}`);
ok(MOVE.jumpSpeeds[0]<MOVE.jumpSpeeds[1] && MOVE.jumpSpeeds[1]<MOVE.jumpSpeeds[2],'speeds steigen');
// Auch fast im Stand: Timing allein gibt mehr Hoehe
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=300;
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===1,'stand sprung1');
  for(let i=0;i<300 && !p.grounded;i++) step(s,[{...idle,jump:true},idle],DT);
  ok(p.chainStage===2,'fenster auch ohne tempo');
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===2 && p.vy<=-MOVE.jumpSpeeds[1]+40,'stand triple2 hoeher');
}
// Zu frueh gedrueckt kurz vor Landung: kein Doppelsprung-Fresser,
// gepufferter Sprung wird nach Landung zur hoeheren Stufe
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  for(let i=0;i<30;i++) step(s,[{...idle,right:true},idle],DT);
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  // fallen lassen bis kurz ueber Boden, dann druecken
  for(let i=0;i<300 && !(p.vy>0 && p.y+p.h>640);i++)
    step(s,[{...idle,right:true,jump:true},idle],DT);
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  ok(p.lastJump!=='Doppelsprung','kein doppel kurz vor landung: '+p.lastJump);
  for(let i=0;i<30 && p.jumpStage!==2;i++)
    step(s,[{...idle,right:true,jump:true},idle],DT);
  ok(p.jumpStage===2,'gepuffert wird triple2, stage='+p.jumpStage);
}
// Sprint-Toggle: einmal druecken sprintet, erneut druecken stoppt
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  ok(p.sprinting===false,'sprint startet aus');
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  ok(p.sprinting===true,'einmal druecken = sprint an');
  for(let i=0;i<90;i++) step(s,[{...idle,right:true},idle],DT);
  ok(p.vx>MOVE.maxSpeed+60,'sprint schneller als laufen vx='+p.vx.toFixed(0));
  ok(p.vx<=MOVE.sprintSpeed+1,'sprint gedeckelt vx='+p.vx.toFixed(0));
  // Loslassen der Richtung schaltet Sprint nicht aus (Toggle)
  for(let i=0;i<30;i++) step(s,[idle,idle],DT);
  ok(p.sprinting===true,'sprint bleibt an ohne halten');
  step(s,[{...idle,sprintPressed:true},idle],DT);
  ok(p.sprinting===false,'erneut druecken = sprint aus');
  for(let i=0;i<90;i++) step(s,[{...idle,right:true},idle],DT);
  ok(p.vx<=MOVE.maxSpeed+1,'wieder normales tempo vx='+p.vx.toFixed(0));
}
// Sprint-Knopf + Leuchten + Layout-Element vorhanden
{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
  const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
  const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(html.includes('data-touch="sprint"') && html.includes('Sprint</small>'),'sprint-knopf im spiel');
  ok(css.includes('.sprint-on') && css.includes('box-shadow'),'sprint leuchtet');
  ok(menus.includes("['sprint','»','Sprint']"),'sprint im touch-layout');
  ok(basic.includes("classList.toggle('sprint-on'"),'leuchten an zustand gekoppelt');
  ok(html.includes('triple-sprint-1'),'cache bust');
}
console.log(`triple-sprint tests ${n} ok (apex ${a1.toFixed(0)}/${a2.toFixed(0)}/${a3.toFixed(0)}px)`);
