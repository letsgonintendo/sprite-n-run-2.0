// Sakurai/Smash (Leon 2026-12-30): Hitstop, Damage 3x3, Motion 4 Teile
import assert from 'node:assert';
import { SAKURAI_SPEC, hitstopFramesFor, damagePoseFor,
  sakuraiMotionPhase, attackPose, FIGHT, MOVE } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(hitstopFramesFor(6)>=2 && hitstopFramesFor(6)<hitstopFramesFor(14),'Hitstop steigt mit Schaden');
ok(hitstopFramesFor(14)<hitstopFramesFor(60),'Heavy < Max');
ok(hitstopFramesFor(60)<=SAKURAI_SPEC.hitstopMaxFrames,'Hitstop gedeckelt');
ok(hitstopFramesFor(20,{projectile:true})<hitstopFramesFor(20),'Projektil weniger');
ok(hitstopFramesFor(20,{electric:true})>hitstopFramesFor(20),'Elektro mehr');
ok(hitstopFramesFor(14,{sweetspot:true})>hitstopFramesFor(14),'Sweetspot laenger');
ok(hitstopFramesFor(14,{players:4})<hitstopFramesFor(14,{players:2}),'FFA kuerzer');
ok(hitstopFramesFor(0)===0,'kein Schaden kein Hitstop');
const v={x:0,y:0,w:44,h:92};
for (const [y,zone] of [[10,'top'],[45,'mid'],[85,'low']])
  for (const [d,size] of [[5,'small'],[12,'medium'],[20,'large']]) {
    const pose=damagePoseFor(v,{x:22,y},d,1);
    ok(pose.zone===zone && pose.size===size,`Damage ${zone}/${size}`);
  }
ok(damagePoseFor(v,{x:22,y:10},20,1).amp>damagePoseFor(v,{x:22,y:85},5,1).amp,'gross staerker');
const mk=(kind,age)=>({attackKind:kind,attackT:FIGHT.attacks[kind].time-age,face:1});
ok(sakuraiMotionPhase(mk('ftilt',0.01))==='windup','Motion Windup');
ok(sakuraiMotionPhase(mk('ftilt',FIGHT.attacks.ftilt.windup+0.05))==='attack','Motion Attack');
ok(sakuraiMotionPhase(mk('ftilt',FIGHT.attacks.ftilt.time-0.02))==='followThrough','Motion Follow');
ok(attackPose(mk('ftilt',FIGHT.attacks.ftilt.windup*0.98)).ext<-0.55,'Windup extrem');
ok(MOVE.jumpBuffer===0.10 && SAKURAI_SPEC.bufferFrames===6,'Buffer 6 Frames');
ok(SAKURAI_SPEC.jumpsquatFrames===0,'kein Jumpsquat-Delay');
console.log('sakurai-smash',n,'ok');
