// Sakurai/Smash (Leon 2026-12-30): Hitstop, Damage 3x3, Motion 4 Teile
import assert from 'node:assert';
import { SAKURAI_SPEC, hitstopFramesFor, damagePoseFor,
  sakuraiMotionPhase, attackPose, FIGHT, MOVE,
  hitFxSpec, spawnHitFx, triggerHitShake, hitShakeOffset,
  HIT_SHAKE_SPEC } from '../src/basic.js';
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
// online-105 Ken/Drill
ok(hitstopFramesFor(3.5,{drill:true})>hitstopFramesFor(3.5),'Drill Hitstop Ken-Multiplikator');
ok(hitstopFramesFor(3.5,{drill:true,drillFinal:true})>=hitstopFramesFor(3.5,{drill:true}),'Drill Final >= Drill');
ok(hitFxSpec(3.5,{drill:true}).style==='drill' && hitFxSpec(3.5,{drill:true}).spiralTurns>0,'Drill Fx Spirale');
ok(hitFxSpec(20).style==='heavy','Heavy Fx');
ok(hitFxSpec(3.5,{drill:true}).sparks>hitFxSpec(3.5).sparks,'Drill mehr Funken');
const st={players:[{},{}],hitFx:[]};
ok(hitShakeOffset(st).x===0 && triggerHitShake(st,0,1)===0,'kein Schaden kein Shake (Whiff)');
const fx=spawnHitFx(st,{x:0,y:0,w:44,h:92},3.5,1,{drill:true,rotation:1});
ok(fx.drill && fx.rotation===1 && st.hitShakeT>0,'Drill-Treffer Shake+Fx');
ok(Math.abs(hitShakeOffset(st).x)+Math.abs(hitShakeOffset(st).y)>0,'Shake Offset aktiv');
ok(HIT_SHAKE_SPEC.maxAmp<=11,'Shake gedeckelt');
console.log('sakurai-smash',n,'ok');
