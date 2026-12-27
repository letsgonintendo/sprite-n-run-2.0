// Power-Suit-Moveset nach Samus-Prinzip (Leon): eigene Umsetzung,
// keine kopierten Nintendo-Assets. Boden/Luft-Moves, Jab-Kombo,
// Ladungsschuss, Schraubenwirbel-Recovery, Stampfschlag-Spike.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, FIGHT, attackKindFor, quickKindFor, specialKindFor,
  QUICK_KINDS, SPECIAL_KINDS, attackHitboxes,
  MOVE_NAMES, ARM_LENGTH, LEG_LENGTH } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,
  attack:false,attackPressed:false,sprintPressed:false };
const quick={...idle,quick:true,quickPressed:true,attack:true,attackPressed:true};
const spec={...idle,special:true,specialPressed:true};
const DT = 1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const ground=s=>{for(let i=0;i<40;i++)step(s,[idle,idle],DT);};
const run=(s,inp,k)=>{for(let i=0;i<k;i++)step(s,[inp,idle],DT);};

// Move-Wahl Boden/Luft
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  ok(attackKindFor({},p)==='jab','Boden neutral = Jab');
  ok(attackKindFor({right:true},p)==='ftilt','Boden vorwaerts = Beinkick');
  p.sprinting=true;p.vx=430;
  ok(attackKindFor({right:true},p)==='dash','Sprint-Tempo = Dash-Schulter');
  p.sprinting=false;p.vx=0;p.grounded=false;p.face=1;
  ok(attackKindFor({},p)==='nair','Luft neutral = Drehkick');
  ok(attackKindFor({right:true},p)==='fair','Luft vorwaerts = Flammenstoss');
  ok(attackKindFor({left:true},p)==='bair','Luft rueckwaerts = Rueckkick');
  ok(attackKindFor({up:true},p)==='uair','Luft hoch Schnell = Bohrtritt (keine Recovery)');
  ok(specialKindFor({up:true},p)==='screw','Luft hoch Spezial = Schraubenwirbel');
  ok(specialKindFor({},p)==='charge','Spezial neutral = Ladungsschuss');
  ok(specialKindFor({right:true},p)==='missile','Spezial Seite = Rakete');
  ok(specialKindFor({down:true},p)==='bomb','Spezial runter = Bombe');
  ok(QUICK_KINDS.every(k=>!SPECIAL_KINDS.includes(k)),'Schnell/Spezial Mengen getrennt');
  ok(attackKindFor({down:true},p)==='dair','Luft runter = Stampfschlag');
  for(const k of [...QUICK_KINDS,...SPECIAL_KINDS])
    ok(FIGHT.attacks[k] && MOVE_NAMES[k], 'Move vorhanden '+k);
}
// Jab-Kombo 1-2-3 durch wiederholtes Druecken im Fenster
{
  const s=makeState('2p'),p=s.players[0],foe=s.players[1]; ground(s);
  p.x=500;p.face=1;foe.x=1500;foe.y=p.y;
  step(s,[quick,idle],DT);
  ok(p.attackKind==='jab','Jab 1 startet (Schnell)');
  run(s,idle,55);
  step(s,[quick,idle],DT);
  ok(p.attackKind==='jab2','Jab 2 im Kombo-Fenster');
  run(s,idle,60);
  step(s,[quick,idle],DT);
  ok(p.attackKind==='jab3','Jab-Finisher als dritter');
}
// Ladungsschuss Toggle: druecken laedt ohne Halten, erneut druecken feuert
{
  const s=makeState('2p'),p=s.players[0],foe=s.players[1]; ground(s);
  p.x=300;p.face=1;foe.x=760;foe.y=p.y;foe.vx=0;
  step(s,[quick,idle],DT); // Jab (Schnell)
  run(s,{...idle,quick:true,attack:true},150); // Schnell halten
  ok(!p.charging && p.chargeT===0 && s.projectiles.length===0,
     'Schnell halten laedt NICHTS (strikt getrennt)');
  run(s,idle,80);
  step(s,[spec,idle],DT); // Spezial neutral = Laden startet, kein Jab
  ok(p.charging && p.attackKind==='charge','Spezial neutral startet Laden');
  run(s,idle,150); // Toggle: Laden laeuft ohne Spezial zu halten
  ok(p.charging && p.chargeT>=1.2,'Ladung baut sich ohne Halten bis voll auf '+p.chargeT.toFixed(2));
  step(s,[spec,idle],DT); // waehrend Laden erneut Spezial = feuern
  ok(s.projectiles.length===1 && s.projectiles[0].percentDamage===50,
     'Erneut Spezial feuert vollen Ladungsschuss mit 50 % Schaden');
  const pr=s.projectiles[0];
  ok(pr.r>=8 && pr.vx>0,'Kugelgroesse/Geschwindigkeit gesetzt');
  run(s,idle,140);
  ok(foe.percent===450,'Voller Ladungsschuss trifft fuer 50 %');
}
// Schraubenwirbel gibt Hoehe, Stampfschlag spikt nach unten
{
  const s=makeState('2p'),p=s.players[0],foe=s.players[1]; ground(s);
  p.x=620;p.y-=220;p.grounded=false;p.vy=200;foe.x=1500;
  step(s,[{...quick,up:true},idle],DT);
  ok(p.attackKind==='uair' && p.vy>-400,'Bohrtritt Schnell gibt KEINE Recovery');
  const s3=makeState('2p'),r=s3.players[0]; ground(s3);
  r.x=620;r.y-=220;r.grounded=false;r.vy=200;s3.players[1].x=1500;
  step(s3,[{...spec,up:true},idle],DT);
  ok(r.attackKind==='screw' && r.vy<-400,'Schraubenwirbel Spezial Recovery-Hoehe');
  const s2=makeState('2p'),q=s2.players[0],f2=s2.players[1]; ground(s2);
  q.x=528;q.face=1;q.y=100;q.grounded=false;q.vy=0;
  f2.x=q.x+8;f2.y=184;f2.grounded=false;f2.vx=0;f2.vy=0;
  step(s2,[{...quick,down:true},idle],DT);
  ok(q.attackKind==='dair','Stampfschlag startet');
  let spiked=0;
  for(let i=0;i<90;i++){step(s2,[idle,idle],DT);if(f2.percent<500&&!spiked)spiked=f2.vy;}
  ok(f2.percent===486 && spiked>300,'Stampfschlag -14 % + Spike nach unten');
}
// Flammenstoss Hitbox reicht ueber Kanonenspitze (Flammen sichtbar)
{
  const s=makeState('2p'),p=s.players[0]; ground(s);
  p.x=500;p.face=1;p.grounded=false;
  const cfg=FIGHT.attacks.fair;
  p.attackKind='fair';p.attackT=cfg.time-(cfg.windup+cfg.active);
  const boxes=attackHitboxes(p);
  ok(boxes.length===4 && Math.max(...boxes.map(b=>b.x+b.w))>p.x+ARM_LENGTH,
     'Flammenkreise verlaengern Hitbox sichtbar');
  ok(LEG_LENGTH<ARM_LENGTH,'Bein kuerzer als Kanonenarm (Anatomie)');
}
// Suit-Optik + Hilfe + Cache, kein Crash Dummy mehr
{
  const root=new URL('../',import.meta.url).pathname;
  const basic=fs.readFileSync(root+'src/basic.js','utf8');
  const html=fs.readFileSync(root+'index.html','utf8');
  const sw=fs.readFileSync(root+'sw.js','utf8');
  ok(basic.includes('Power-Suit') && basic.includes('visor') &&
     basic.includes('Armkanone') && basic.includes('Schulterpanzer'),
     'Suit: Visier/Kanone/Schulterpanzer gezeichnet');
  ok(!basic.includes('Crash Dummy'),'keine Crash-Dummy-Optik mehr');
  ok(html.includes('Power-Suit-Moveset') && html.includes('Ladungsschuss') &&
     html.includes('orangener Fußball') && html.includes('Zwei Knöpfe, strikt getrennt'),
     'Hilfe erklaert zwei Knoepfe + Moveset');
  ok(html.includes('data-touch="special"') && html.includes('<small>Spezial</small>') &&
     html.includes('<small>Schnell</small>'),'Touch: Schnell + Spezial Knoepfe');
  ok(html.includes('touch-layout-scale-1') && sw.includes('touch-layout-scale-1'),'Cache-Bust touch-layout-scale-1');
}
console.log(`samus tests ${n} ok`);
