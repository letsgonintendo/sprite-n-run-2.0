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
// online-121 Ken/Drill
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
// online-121 neues Wissen
import { applyHitstop, hitstopVibration, damagePoseBlend,
  knockbackPartsForPercent, knockbackScaleForPercent,
  soundPriorityFor, bumpMoveSound, setDamagePose } from '../src/basic.js';
const st2={players:[{id:0},{id:1}],hitFx:[]};
applyHitstop(st2,14,{dir:1,grounded:true,attackerId:0,victimId:1});
const vv=hitstopVibration(st2,{id:1},1), av=hitstopVibration(st2,{id:0},1);
ok(vv.amp>av.amp && vv.role==='victim','Vibration Opfer > Angreifer');
ok(vv.y===0,'Boden horizontal');
const st3={players:[{id:0},{id:1}]}; applyHitstop(st3,14,{dir:1,grounded:false,attackerId:0,victimId:1});
ok(hitstopVibration(st3,{id:1},1).x===0,'Luft vertikal');
st2.hitstopT/=2; ok(hitstopVibration(st2,{id:0},1).creep>0,'Angreifer kriecht minimal'); st2.hitstopT*=2;
ok(hitstopVibration(st2,{id:1},2).amp>hitstopVibration(st2,{id:1},0.5).amp,'Amplitude kameraabhaengig');
const vp={x:0,y:0,w:44,h:92}; setDamagePose(vp,{x:22,y:40},12,1);
ok(damagePoseBlend(vp)<1,'Damage-Blend 4f startet');
vp.hitPoseT=SAKURAI_SPEC.damagePoseSeconds-4/60;
ok(damagePoseBlend(vp)>=0.99,'Damage-Blend nach 4f voll');
ok(attackPose(mk('ftilt',FIGHT.attacks.ftilt.windup+FIGHT.attacks.ftilt.active*0.9)).limbCrossMid,'Glied kreuzt Mitte');
ok(attackPose(mk('ftilt',FIGHT.attacks.ftilt.windup+FIGHT.attacks.ftilt.active*0.9)).contactAfterSwing,'Kontakt nach Durchschwingen');
ok(!attackPose(mk('ftilt',0.01)).contactAfterSwing,'Windup kein Kontakt');
const kp=knockbackPartsForPercent(50);
ok(kp.base>0 && kp.growth>0 && Math.abs(kp.total-knockbackScaleForPercent(50))<1e-9,'Knockback Base+Growth');
ok(knockbackScaleForPercent(150)===1,'Knockback 150 = 1');
ok(hitFxSpec(20).darkShare>0 && hitFxSpec(20).phases.join()=='flash,blast,smoke','Effekt dunkel+Phasen');
ok(hitFxSpec(60).radius<=96 && hitFxSpec(20).coverFigure===false,'Effektgroesse/Figur frei');
ok(hitFxSpec(20).hitMark.noWhiff && hitFxSpec(20).bladeTrail,'Hit-Mark/Blade-Trail');
ok(soundPriorityFor('bell')>soundPriorityFor('hit') && soundPriorityFor('hit')>soundPriorityFor('missile') && soundPriorityFor('missile')>soundPriorityFor('bomb') && soundPriorityFor('bomb')>soundPriorityFor('dodge') && soundPriorityFor('dodge')>soundPriorityFor('swoosh') && soundPriorityFor('swoosh')>soundPriorityFor('jump'),'Sound-Hierarchie');
const sq={moveSoundQueue:Array(32).fill('jump')}; bumpMoveSound(sq,'bell');
ok(sq.moveSoundQueue.includes('bell'),'KO verdraengt Jump');
ok(FIGHT.shield.parryWindow===5/60,'Parry 5f Fenster');
ok(SAKURAI_SPEC.parryFreezeAttackerFrames===11 && SAKURAI_SPEC.parryFreezeDefenderFrames===8,'Parry Freeze 11/8');
console.log('sakurai-106',n,'ok');
// online-121 Sakurai Visuals genau
import { sakuraiTimingFor, cancelBufferOpen, step } from '../src/basic.js';
const f1=attackPose(mk('ftilt',1/60));
ok(f1.phase==='anticipation' && f1.ext<=-0.62*0.7,'Frame1 Lead-in Sprung >=70%');
for (const k of ['ftilt','uppercut','jab3','upswing','dair','grab','jab2']) {
  const tm=sakuraiTimingFor(k);
  ok(tm.contactRatio>=0.15 && tm.contactRatio<=0.36,`Kontakt 1/5-1/3 ${k} ${tm.contactRatio.toFixed(2)}`);
  ok(tm.followRatio>0.1,`Follow-Through vorhanden ${k}`);
  ok(tm.cancelAtSeconds<tm.totalSeconds,`Cancel vor Idle ${k}`);
}
const cp=mk('ftilt',FIGHT.attacks.ftilt.time-0.05);
ok(cancelBufferOpen(cp),'Cancel-Fenster offen im Follow');
ok(!cancelBufferOpen(mk('ftilt',0.02)),'Cancel zu im Windup');
const rec=attackPose(mk('ftilt',FIGHT.attacks.ftilt.windup+FIGHT.attacks.ftilt.active+
  (FIGHT.attacks.ftilt.time-FIGHT.attacks.ftilt.windup-FIGHT.attacks.ftilt.active)*0.5));
ok(rec.phase==='recover' && rec.ext>0.8,'Follow haelt Extreme');
const shW={hitShakeT:0.2,hitShakeAmp:4,hitShakeDir:1};
ok(hitShakeOffset(shW).x===0 && hitShakeOffset(shW).y!==0,'Shake schwach nur vertikal');
const shM={hitShakeT:0.2,hitShakeAmp:7,hitShakeDir:1};
ok(hitShakeOffset(shM).x!==0,'Shake mittel horizontal dazu');
const shS={hitShakeT:0.2,hitShakeAmp:11,hitShakeDir:1};
ok(Math.abs(hitShakeOffset(shS).y)>Math.abs(hitShakeOffset(shM).y),'Shake stark beide Achsen');
// Effekte laufen im Hitstop weiter, Figuren stehen
const hs={players:[{id:0,x:0,y:0,w:44,h:92,hitPoseT:0.28},{id:1,x:100,y:0,w:44,h:92,hitPoseT:0.28}],
  hitFx:[{t:0.3,duration:0.3}],clashFx:[{t:0.3}],hitShakeT:0.2,hitShakeAmp:6,t:0};
applyHitstop(hs,14,{dir:1,grounded:true,attackerId:0,victimId:1});
const fxBefore=hs.hitFx[0].t, poseBefore=hs.players[1].hitPoseT;
step(hs,[{},{}],1/60);
ok(hs.hitFx[0].t<fxBefore,'Hit-Mark laeuft im Hitstop weiter');
ok(hs.players[1].hitPoseT<poseBefore,'Damage-Blend laeuft im Hitstop');
ok(hs.t===0,'Figuren-Zeit steht im Hitstop');
console.log('sakurai-108',n,'ok');
