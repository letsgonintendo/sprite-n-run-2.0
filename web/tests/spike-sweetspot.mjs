// Leon 2026-12-29: deutliche Down-Quick-Animation,
// Kopf/Oberkoerper-Sweetspots fuer jeden Angriff und
// maximaler Spike mit doppeltem, schraegem Boden-Bounce.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, quickKindFor, dairPose,
  SWEETSPOT_SPEC, DAIR_SPEC, sweetspotCenters,
  hitEfficiencyForPoint, hitEfficiencyForBox, efficiencyDamage,
  surfaceBelowPlayer, DUMMY } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,shield:false,shieldPressed:false,
  grab:false,grabPressed:false,pound:false,poundPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<60;i++) step(s,[idle,idle],DT); };
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root+'src/basic.js','utf8');
const html = fs.readFileSync(root+'index.html','utf8');

// Sweetspot-Radien: Kopf und Oberkoerper jeweils eigenes Zentrum.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const v=s.players[1]; v.x=700;
  const centers=sweetspotCenters(v);
  ok(centers.length===2 && centers[0].name==='head' &&
     centers[1].name==='torso','Kopf + Oberkoerper Zentren');
  ok(centers[0].r>=SWEETSPOT_SPEC.head.r &&
     centers[1].r>centers[0].r,'eigene Radien, an Modellbox skaliert');
  for (const c of centers) {
    const hit=hitEfficiencyForPoint(c,v);
    ok(hit.efficiency===1 && hit.sweetspot && hit.zone===c.name,
      'Zentrum maximal '+c.name);
  }
  const edge=hitEfficiencyForPoint(
    {x:v.x+v.w/2+95,y:v.y+v.h-4},v);
  ok(edge.efficiency<0.78 && edge.efficiency>=
     SWEETSPOT_SPEC.minEfficiency && !edge.sweetspot,
     'Rand deutlich weniger effizient '+edge.efficiency.toFixed(2));
  ok(efficiencyDamage(14,1)===14,'Sweetspot exakt Maximalschaden');
  ok(efficiencyDamage(14,edge.efficiency)<14,'Rand weniger Schaden');
  const boxHit=hitEfficiencyForBox(
    {x:v.x-30,y:v.y+35,w:45,h:18},v);
  ok(boxHit.efficiency===1 && boxHit.sweetspot,
     'Hitbox im Oberkoerper-Radius maximal');
}

// Boden bleibt Slide, Luft wird Spike-Tritt; Pose klar lesbar.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const p=s.players[0];
  ok(quickKindFor({down:true},p)==='slide','Boden Down-Quick Slide');
  p.grounded=false;
  ok(quickKindFor({down:true},p)==='dair','Luft Down-Quick Spike-Tritt');
  p.attackKind='dair'; p.attackT=0.48;
  ok(dairPose(p).phase==='tuck' && dairPose(p).extension===0,
     'Beine zuerst anziehen');
  p.attackT=0.48-0.07;
  ok(dairPose(p).tuck>0.4,'Anziehen deutlich sichtbar');
  p.attackT=0.48-0.14-0.10;
  ok(dairPose(p).phase==='strike' && dairPose(p).extension>0.95,
     'Dann Beine voll nach unten treten');
  p.attackT=0.05;
  ok(dairPose(p).phase==='recover','Recovery lesbar');
}

// Maximaler Spike: volle Wucht runter, Bounce doppelt hoch
// und schraeg zur Seite, aus der der Gegner kam.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const [a,v]=s.players;
  const surface=surfaceBelowPlayer(s,v);
  v.x=700; v.y=surface-v.h-220; v.grounded=false; v.vx=0; v.vy=0;
  a.x=660; a.y=v.y-110; a.grounded=false; a.face=1;
  let fall=surface-(v.y+v.h);
  const res=hurt(s,a,v,1,{x:90,y:DAIR_SPEC.spikeVy,shieldDamage:12,
    percentDamage:DAIR_SPEC.damage,efficiency:1,spike:true,
    hitPoint:{x:v.x+v.w/2,y:v.y+18}});
  ok(res===true && v.percent===150-DAIR_SPEC.damage,
     'Spike maximaler Schaden');
  ok(v.vy>=DAIR_SPEC.spikeVy && v.vx>0,'volle Wucht runter + schraeg');
  ok(v.spikeBounce && v.spikeBounce.side===1,
     'Bounce zur Herkunftsseite');
  fall=v.spikeBounce.fallHeight;
  ok(Math.abs(v.spikeBounce.bounceHeight-fall*2)<1,
     'Bounce-Ziel doppelte Fallhoehe');
  ok(s.spikeCount===1 && s.hitFx.at(-1).spike &&
     s.hitFx.at(-1).sweetspot,'SPIKE Hit-Marker');
  ok(s.moveSoundQueue.includes('smash'),'Smash-Sound Trigger');
  const bounceSurface=v.spikeBounce.surfaceY;
  a.x=1500; a.y=surface-a.h; a.grounded=true;
  let bounced=false, minY=Infinity, bounceVx=0;
  for (let i=0;i<240;i++) {
    step(s,[idle,idle],DT);
    if (v.spikeBounceT>0) { bounced=true; bounceVx=Math.max(bounceVx,v.vx); }
    if (bounced) minY=Math.min(minY,v.y+v.h);
    if (bounced && v.vy>0 && i>20) break;
  }
  ok(bounced && bounceVx>200,'Boden-Bounce schraeg zur Herkunftsseite');
  ok(bounceSurface-minY>fall*1.65 && bounceSurface-minY<fall*2.25,
     'Bounce-Hoehe etwa doppelt: '+Math.round(bounceSurface-minY)+
     ' statt Fall '+Math.round(fall));
}

// Kein Sweetspot = kein Spike, weniger Schaden/Wucht.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const [a,v]=s.players; v.x=700; v.grounded=false; v.y-=180;
  const res=hurt(s,a,v,1,{x:90,y:DAIR_SPEC.weakVy,shieldDamage:12,
    percentDamage:DAIR_SPEC.damage,efficiency:0.6,spike:false});
  ok(res===true && v.percent>150-DAIR_SPEC.damage,
     'Randtreffer weniger als Maximum');
  ok(!v.spikeBounce && !s.spikeCount && v.vy<DAIR_SPEC.spikeVy,
     'Ohne Maximum kein Spike/Bounce');
}

// Echter Luft-Down-Quick im Spiel trifft als Spike.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const [a,v]=s.players;
  a.x=620; a.face=1; a.y-=250; a.grounded=false; a.vy=0;
  v.x=628; v.y=a.y+75; v.grounded=false; v.vx=0; v.vy=0;
  step(s,[{...idle,down:true,quick:true,quickPressed:true},idle],DT);
  ok(a.attackKind==='dair','Down-Quick Luft startet Spike-Tritt');
  let hitVy=0;
  for (let i=0;i<150;i++) { // +Hitstop-Fenster (Sakurai online-126)
    step(s,[idle,idle],DT);
    hitVy=Math.max(hitVy,v.vy);
  }
  ok(v.percent===150-DAIR_SPEC.damage && hitVy>450,
     'Spiel-Spike maximal + runter, vy='+Math.round(hitVy));
  ok(s.spikeCount===1,'Spiel-Spike gezaehlt');
}

// Schild blockt Spike komplett, kein Bounce.
{
  const s=makeState('2p',{enemyCount:0}); ground(s);
  const [a,v]=s.players; v.shielding=true; v.shieldAge=1;
  const res=hurt(s,a,v,1,{x:90,y:DAIR_SPEC.spikeVy,shieldDamage:12,
    percentDamage:DAIR_SPEC.damage,efficiency:1,spike:true});
  ok(res==='blocked' && v.percent===150 && !v.spikeBounce,
     'Schild blockt Spike ohne Bounce');
}

ok(basic.includes("kind === 'dair'") &&
   basic.includes('Beine anziehen statt weiter zu fallen') &&
   basic.includes('SPIKE! -') && basic.includes("kind === 'smash'"),
   'Animation + Marker + Smash-Sound im Code');
ok(html.includes('Spike-Tritt') && html.includes('Kopf oder Oberkörper') &&
   html.includes('doppelt so hoch'),'Hilfe erklaert Sweetspot/Spike');
console.log(`spike-sweetspot tests ${n} ok`);
