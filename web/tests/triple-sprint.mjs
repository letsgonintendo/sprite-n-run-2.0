import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeState, step, MOVE, canTriple } from '../src/basic.js';
const idle = { left:false,right:false,jump:false,jumpPressed:false,attackPressed:false,sprintPressed:false };
const DT = 1/120;
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=(s)=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);assert(s.players[0].grounded);};
const land=(s,p)=>{for(let i=0;i<300 && !p.grounded;i++)
  step(s,[{...idle,right:true,jump:true},idle],DT); assert(p.grounded,'gelandet');};
// Sprint an + Ansprintweg laufen, bis echtes Sprint-Tempo da ist
function sprintUp(s,p){
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  for(let i=0;i<140 && Math.abs(p.vx)<MOVE.sprintSpeed-5;i++)
    step(s,[{...idle,right:true},idle],DT);
  assert(p.sprinting && canTriple(p),'sprint-tempo vx='+p.vx.toFixed(0));
}

// --- Ansprintweg / Traegheit (Leon, New Super Mario Bros Prinzip):
// Sprint nicht direkt auf Max, leichte Traegheit, nicht zu traege.
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  const x0=p.x;
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  for(let i=0;i<12;i++) step(s,[{...idle,right:true},idle],DT); // 0,1 s
  ok(p.vx>40 && p.vx<MOVE.sprintSpeed*0.35,
     'nach 0,1s noch weit von Max vx='+p.vx.toFixed(0));
  let t95=null, d95=null;
  for(let i=13;i<=240;i++){
    step(s,[{...idle,right:true},idle],DT);
    if(t95===null && p.vx>=0.95*MOVE.sprintSpeed){t95=i/120; d95=p.x-x0;}
  }
  ok(t95!==null && t95>0.4 && t95<1.0,
     '95% Sprint nach Ansprintweg, nicht direkt / nicht traege: '+t95+'s');
  ok(d95>90 && d95<320,'Ansprintweg sichtbar: '+d95.toFixed(0)+'px');
  ok(p.vx<=MOVE.sprintSpeed+1,'sprint gedeckelt vx='+p.vx.toFixed(0));
  // Richtungswechsel bei Sprint-Tempo: erst ausrutschen (Traegheit)
  p.x=200;
  for(let i=0;i<140 && p.vx<MOVE.sprintSpeed-5;i++)
    step(s,[{...idle,right:true},idle],DT);
  assert(p.vx>=MOVE.sprintSpeed-5,'sprint-tempo vor skid vx='+p.vx.toFixed(0));
  for(let i=0;i<12;i++) step(s,[{...idle,left:true},idle],DT); // 0,1 s gegen
  ok(p.vx>200,'kein Instant-Turn, rutscht aus vx='+p.vx.toFixed(0));
  for(let i=0;i<160 && p.vx>=-MOVE.sprintSpeed+5;i++)
    step(s,[{...idle,left:true},idle],DT);
  ok(p.vx<-MOVE.maxSpeed,'danach Sprint in neue Richtung vx='+p.vx.toFixed(0));
}

// Apex je Stufe im Sprint messen (Sprung + Richtung gehalten)
function apexOfStage(stageWanted){
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  sprintUp(s,p);
  let apex=null;
  for(let stage=1; stage<=stageWanted; stage++){
    p.x=10; // Test-Geruest: offener Schacht, Tempo bleibt
    const y0=p.y; let minY=p.y;
    step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
    assert(p.jumpStage===stage,'stufe '+stage+' statt '+p.jumpStage);
    for(let i=0;i<300 && !p.grounded;i++){
      p.x=10; // Test-Geruest: Hoehe im offenen Schacht messen,
               // Sprint-Tempo/Kette bleiben echt simuliert
      step(s,[{...idle,right:true,jump:true},idle],DT);
      minY=Math.min(minY,p.y);
    }
    apex=y0-minY;
    assert(p.grounded,'gelandet stufe '+stage);
    if(stage<stageWanted)
      assert(p.chainStage===stage+1 && p.chainWindow>0 && canTriple(p),'fenster offen im sprint');
  }
  return apex;
}
const a1=apexOfStage(1), a2=apexOfStage(2), a3=apexOfStage(3);
ok(a2>a1+25,`stufe2 hoeher ${a1.toFixed(0)} -> ${a2.toFixed(0)}`);
ok(a3>a2+25,`stufe3 hoeher ${a2.toFixed(0)} -> ${a3.toFixed(0)}`);
ok(MOVE.jumpSpeeds[0]<MOVE.jumpSpeeds[1] && MOVE.jumpSpeeds[1]<MOVE.jumpSpeeds[2],'speeds steigen');
ok(MOVE.tripleMinSpeed>MOVE.maxSpeed && MOVE.tripleMinSpeed<MOVE.sprintSpeed,
   'triple-tempo liegt ueber Lauf-Max, unter Sprint-Max');

// --- Triple nur im Sprint (Leon) ---
// Normaler Lauf (kein Sprint): keine Kette, wieder Sprung 1
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  for(let i=0;i<90;i++) step(s,[{...idle,right:true},idle],DT);
  ok(!p.sprinting && Math.abs(p.vx)<=MOVE.maxSpeed+1 && !canTriple(p),
     'lauf-tempo kein triple vx='+p.vx.toFixed(0));
  p.x=110;
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===1,'lauf sprung1');
  land(s,p); p.x=110;
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===1 && p.lastJump==='Sprung',
     'ohne sprint keine triple2, stage='+p.jumpStage);
}
// Sprint-Toggle an, aber im Stand / zu langsam: keine Kette
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=300;
  step(s,[{...idle,sprintPressed:true},idle],DT);
  ok(p.sprinting && !canTriple(p),'toggle an im stand = noch kein sprint-tempo');
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===1,'stand sprung1');
  for(let i=0;i<300 && !p.grounded;i++) step(s,[{...idle,jump:true},idle],DT);
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.jumpStage===1,'im stand keine triple2 trotz toggle');
}
// Sprint im Fenster ausschalten: Kette bricht ab
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  sprintUp(s,p); p.x=110;
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  land(s,p); p.x=110;
  ok(canTriple(p),'vor ausschalten triple bereit');
  step(s,[{...idle,right:true,sprintPressed:true,jump:true,jumpPressed:true},idle],DT);
  ok(!p.sprinting && p.jumpStage===1,'sprint aus im fenster = keine triple2');
}
// Zu frueh gedrueckt kurz vor Landung (im Sprint): kein
// Doppelsprung-Fresser, gepuffert wird hoehere Stufe
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=60;
  sprintUp(s,p); p.x=110;
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  for(let i=0;i<300 && !(p.vy>0 && p.y+p.h>640);i++)
    step(s,[{...idle,right:true,jump:true},idle],DT);
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  ok(p.lastJump!=='Doppelsprung','kein doppel kurz vor landung: '+p.lastJump);
  for(let i=0;i<30 && p.jumpStage!==2;i++)
    step(s,[{...idle,right:true,jump:true},idle],DT);
  ok(p.jumpStage===2,'gepuffert wird triple2, stage='+p.jumpStage);
}
// Ohne Sprint kurz vor Landung: Doppelsprung darf normal ausloesen
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  for(let i=0;i<300 && !(p.vy>0 && p.y+p.h>640);i++)
    step(s,[{...idle,right:true,jump:true},idle],DT);
  step(s,[{...idle,right:true,jump:true,jumpPressed:true},idle],DT);
  ok(p.lastJump==='Doppelsprung','ohne sprint doppel statt kette: '+p.lastJump);
}
// Sprint-Toggle: einmal druecken sprintet, erneut druecken stoppt
{
  const s=makeState('2p'), p=s.players[0]; ground(s); p.x=110;
  ok(p.sprinting===false,'sprint startet aus');
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  ok(p.sprinting===true,'einmal druecken = sprint an');
  for(let i=0;i<140;i++) step(s,[{...idle,right:true},idle],DT);
  ok(p.vx>MOVE.maxSpeed+60,'sprint schneller als laufen vx='+p.vx.toFixed(0));
  ok(p.vx<=MOVE.sprintSpeed+1,'sprint gedeckelt vx='+p.vx.toFixed(0));
  for(let i=0;i<30;i++) step(s,[idle,idle],DT);
  ok(p.sprinting===true,'sprint bleibt an ohne halten');
  step(s,[{...idle,sprintPressed:true},idle],DT);
  ok(p.sprinting===false,'erneut druecken = sprint aus');
  p.x=110;
  for(let i=0;i<140;i++) step(s,[{...idle,right:true},idle],DT);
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
  ok(basic.includes('Triple nur im Sprint'),'hud hinweis triple nur sprint');
  ok(html.includes('stampf-musik-gegner-1'),'cache bust');
}
console.log(`triple-sprint tests ${n} ok (apex ${a1.toFixed(0)}/${a2.toFixed(0)}/${a3.toFixed(0)}px)`);
