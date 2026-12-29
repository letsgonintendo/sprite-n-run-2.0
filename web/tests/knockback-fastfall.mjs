// Knockback/Flammenflug/Fastfall-Cancels (Leon 22:37)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, MOVE, KNOCKBACK_SPEC,
  knockbackScaleForPercent, knockbackVisual, moveVisualCue }
  from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
function setup(pct=150){const s=makeState('2p',{enemyCount:0});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const [a,b]=s.players; a.x=400;b.x=520;a.face=1;b.percent=pct;
 b.vx=b.vy=0;b.invuln=0;s.sprite.active=false;return{s,a,b};}
ok(knockbackScaleForPercent(150)===1,'150% = Basis');
ok(knockbackScaleForPercent(100)>knockbackScaleForPercent(150),'weniger % = mehr Knockback');
ok(knockbackScaleForPercent(60)>knockbackScaleForPercent(100),'60% noch weiter');
ok(knockbackScaleForPercent(300)<1,'mehr % = weniger Knockback');
// Gleicher Schlag, verschiedene Restprozente
for(const [pct,exp] of [[160,150],[110,100],[70,60]]){
 const {s,a,b}=setup(pct);
 hurt(s,a,b,1,{x:360,y:-260,percentDamage:10});
 ok(b.percent===exp,'Restprozent '+exp);
 ok(Math.abs(b.vx-360*knockbackScaleForPercent(exp))<0.01,
   'Knockback skaliert bei '+exp+'% vx='+b.vx);
 ok(b.knockFlightT===0,'kein Flammenflug ab 50%');
}
// Unter 50: exakt 5x Sprint-Max, 1s, Flammen/Sound, keine Steuerung
{
 const {s,a,b}=setup(55); b.y-=180;b.grounded=false;
 hurt(s,a,b,1,{x:360,y:-260,percentDamage:10});
 ok(b.percent===45&&b.knockFlightT===1,'unter 50 = Flammenflug 1s');
 ok(Math.abs(Math.hypot(b.vx,b.vy)-MOVE.sprintSpeed*5)<0.01,
   'exakt 5x Maximalgeschwindigkeit');
 ok(knockbackVisual(b).flames&&moveVisualCue(b).kind==='knockback-flames',
   'Flammen-Visual/Cue');
 ok(s.moveSoundQueue.includes('flameflight'),'Flammensound');
 const vx=b.vx,vy=b.vy;
 for(let i=0;i<60;i++)step(s,[idle,{...idle,left:true,jump:true,jumpPressed:true}],DT);
 ok(b.knockFlightT>0.45&&b.vx===vx&&b.vy===vy,'0,5s keine Steuerung');
 for(let i=0;i<70&&b.knockFlightT>0;i++)step(s,[idle,idle],DT);
 ok(b.knockFlightT===0&&b.knockRecoverT>0,'nach 1s Kontrolle zurueck');
 const speed0=Math.hypot(b.vx,b.vy);
 for(let i=0;i<60;i++)step(s,[idle,{...idle,left:true}],DT);
 ok(Math.hypot(b.vx,b.vy)<speed0,'Momentum klingt logisch ab, Steuerung wirkt');
}
// Fastfall nach Up-Heavy-Fall + Down-B-Cancel + neu aktivieren
{
 const {s,b:p}=setup(); p.y-=260;p.grounded=false;p.football=true;
 p.footballApex=true;p.doubleBall=false;p.vy=120;p.jumpedAir=false;
 step(s,[idle,{...idle,down:true}],DT);
 ok(p.fastFalling,'Fastfall im Fall nach Up Heavy');
 p.football=false;p.attackCd=0;
 step(s,[idle,{...idle,down:true,special:true,specialPressed:true}],DT);
 ok(!p.fastFalling&&p.attackKind==='bomb','Unten-B cancelt Fastfall');
 ok(p.vy<0,'Unten-B fliegt minimal nach oben, Momentum reset');
 step(s,[idle,idle],DT); p.attackT=0;p.attackCd=0;
 step(s,[idle,{...idle,down:true}],DT);
 ok(p.fastFalling,'nach Cancel jederzeit frisch neu aktivierbar');
}
// Down-Quick macht Fastfall nicht langsamer
{
 const {s,b:p}=setup(); p.y-=300;p.grounded=false;p.vy=900;
 step(s,[idle,{...idle,down:true}],DT);
 ok(p.fastFalling,'Fastfall an');
 step(s,[idle,{...idle,down:true,quick:true,quickPressed:true}],DT);
 ok(p.attackKind==='dair'&&p.fastFalling,'Down-Quick behaelt Fastfall');
 ok(p.vy>=900,'Down-Quick bremst Fall nicht vy='+p.vy);
 for(let i=0;i<20;i++)step(s,[idle,{...idle,down:true}],DT);
 ok(p.vy>MOVE.maxFall,'Fastfall bleibt ueber normaler Kappe');
}
// Momentum-Cancel Spezial neutral schaltet Fastfall aus
{
 const {s,b:p}=setup(); p.y-=240;p.grounded=false;p.vy=100;
 step(s,[idle,{...idle,down:true}],DT); ok(p.fastFalling,'Fastfall an 2');
 step(s,[idle,{...idle,special:true,specialPressed:true}],DT);
 ok(!p.fastFalling&&p.charging,'Momentum-Cancel = Fastfall aus');
}
// Checksum + Hilfe
{
 const {s,b}=setup(45); const a=stateChecksum(s);
 b.knockFlightT=0.5;b.knockFlightVx=1000;
 ok(stateChecksum(s)!==a,'Checksum Flammenflug');
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 ok(html.includes('FLAMMEN')||html.includes('Flammen'),'Hilfe Flammenflug');
 ok(html.includes('5× Maximalgeschwindigkeit'),'Hilfe 5x');
 ok(html.includes('3,5× so schnell'),'Hilfe Fastfall 3,5x');
 const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
 ok(basic.includes("kind === 'flameflight'"),'Flammensound synthetisiert');
}
console.log('knockback-fastfall',n,'ok');
