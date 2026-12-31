import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MOVE, DUMMY, DUCK_DROP, shoulderPoint,
  armHitbox, touchPadVector } from '../src/basic.js';
const idle={left:false,right:false,down:false,jump:false,jumpPressed:false,
  attackPressed:false,sprintPressed:false};
const DT=1/120;
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=(s)=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);
  assert(s.players[0].grounded);};
const run=(s,inp,steps)=>{for(let i=0;i<steps;i++)step(s,[inp,idle],DT);};

// Pad: deutlich runter = Ducken, diagonal laufen duckt nicht
ok(touchPadVector(0,30,33).down===true,'pad runter duckt');
ok(touchPadVector(20,10,33).down===false&&touchPadVector(20,10,33).right,
   'diagonal laufen duckt nicht');
ok(touchPadVector(0,-30,33).down===false,'pad hoch duckt nicht');

// Ducken am Boden, Loslassen steht auf
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  run(s,{...idle,down:true},10);
  ok(p.ducking===true,'nach unten lenken duckt');
  run(s,idle,10);
  ok(p.ducking===false,'loslassen steht auf');
}
// Ducken bremst aus, kein Weiterlaufen, Richtung aendert sich nicht
{
  const s=makeState('2p'),p=s.players[0]; ground(s); p.x=200;
  run(s,{...idle,right:true},60);
  ok(p.vx>=MOVE.maxSpeed-5,'lauf-tempo vx='+p.vx.toFixed(0));
  run(s,{...idle,right:true,down:true},40);
  ok(p.ducking&&Math.abs(p.vx)<5,'duckend ausgebremst vx='+p.vx.toFixed(0));
  const face=p.face;
  run(s,{...idle,left:true,down:true},20);
  ok(p.face===face&&Math.abs(p.vx)<5,'duckend keine Richtungsaenderung');
  run(s,{...idle,right:true},60);
  ok(!p.ducking&&p.vx>MOVE.maxSpeed-60,'nach Ducken wieder laufen');
}
// In der Luft kein Ducken. Frisch runter ist seit
// online-85 Fastfall (3,5x, Aufwaerts-Momentum weg): der
// Spieler landet dadurch schon nach wenigen Frames und
// duckt dann legit am Boden - deshalb in der Luft pruefen,
// solange er noch faellt, und die Landung getrennt.
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  run(s,{...idle,down:true,jump:true},3);
  ok(!p.grounded&&p.ducking===false&&!p.fastFalling,
     'luft Aufstieg: kein Ducken, kein Fastfall vor Hoehepunkt');
  for(let i=0;i<90&&p.vy<0;i++)step(s,[{...idle,jump:true},idle],DT);
  step(s,[{...idle,down:true,jump:true},idle],DT);
  ok(!p.grounded&&p.fastFalling,'ab Hoehepunkt frisch runter = Fastfall');
  run(s,{...idle,down:true,jump:true},40);
  ok(p.grounded&&p.ducking===true,'nach Fastfall-Landung duckt er am Boden');
}
// Aus dem Ducken springen geht
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  run(s,{...idle,down:true},10); ok(p.ducking,'duckt vor Sprung');
  step(s,[{...idle,down:true,jump:true,jumpPressed:true},idle],DT);
  ok(!p.grounded&&p.vy<-400&&p.ducking===false,'Sprung aus Ducken vy='+p.vy.toFixed(0));
}
// Schulter/Hitbox wandern mit der Duck-Pose nach unten (sichtbar=Hitbox)
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  const standY=shoulderPoint(p).y;
  run(s,{...idle,down:true},10);
  ok(shoulderPoint(p).y===standY+DUCK_DROP,'Schulter duckt mit');
  ok(armHitbox(p).y===standY+DUCK_DROP-DUMMY.fistR,'Hitbox duckt mit');
  ok(p.h===DUMMY.h,'kein Schrumpfen, Hoehe bleibt');
}
// Sprint bleibt gelockt, andere Inputs frei (Leon):
// Ducken/Springen/Angreifen schalten Sprint nicht aus,
// Sprint-Knopf bleibt tippbar (erneut druecken = aus, wieder an).
{
  const s=makeState('2p'),p=s.players[0]; ground(s); p.x=60;
  step(s,[{...idle,right:true,sprintPressed:true},idle],DT);
  run(s,{...idle,right:true},100);
  ok(p.sprinting&&p.vx>MOVE.maxSpeed,'sprint gelockt an');
  run(s,{...idle,down:true},40);
  ok(p.ducking&&p.sprinting===true,'Ducken laesst Sprint an');
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.sprinting===true&&!p.grounded,'Springen laesst Sprint an');
  for(let i=0;i<300&&!p.grounded;i++)step(s,[{...idle,jump:true},idle],DT);
  step(s,[{...idle,attackPressed:true},idle],DT);
  ok(p.sprinting===true&&p.attackT>0,'Angreifen frei, Sprint bleibt an');
  step(s,[{...idle,sprintPressed:true},idle],DT);
  ok(p.sprinting===false,'Sprint-Knopf tippbar: erneut = aus');
  step(s,[{...idle,sprintPressed:true},idle],DT);
  ok(p.sprinting===true,'Sprint-Knopf tippbar: wieder an');
  run(s,{...idle,left:true},30);
  ok(p.sprinting===true,'Richtung frei, Sprint bleibt gelockt');
}
// Verdrahtung: Touch-Pad runter, Tastatur S/Pfeil runter, Stick/D-Pad
{
  const root=new URL('../',import.meta.url).pathname;
  const basic=fs.readFileSync(root+'src/basic.js','utf8');
  const html=fs.readFileSync(root+'index.html','utf8');
  const sw=fs.readFileSync(root+'sw.js','utf8');
  ok(basic.includes('touch.down = v.down'),'Touch-Pad runter verdrahtet');
  ok(basic.includes("Unten:['KeyS']")&&basic.includes("Unten:['ArrowDown']"),
     'Tastatur S + Pfeil runter');
  ok(basic.includes('ay>0.55')&&basic.includes('Unten:[13]'),
     'Controller Stick runter + D-Pad runter');
  ok(basic.includes('touch.down = false')||basic.includes('touch.right = touch.down = false'),
     'Ducken wird bei Input-Reset losgelassen');
  const clear=basic.slice(basic.indexOf('function clearInputs()'));
  ok(!clear.slice(0,400).includes('sprinting ='),
     'clearInputs schaltet Sprint nicht aus (nur Sprint darf locken)');
  ok(html.includes('Ducken (nach unten lenken'),'Hilfe erklaert Ducken');
  ok(html.includes('online-195')&&sw.includes('online-195'),'Cache-Bust');
}
console.log(`duck tests ${n} ok`);
