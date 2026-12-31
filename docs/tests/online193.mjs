import assert from 'node:assert'; import fs from 'node:fs';
import { FIGHT, FASTFALL_SPEC, playerBodyBox, attackPhaseProgress }
  from '../src/basic.js';
import { ASSET_VERSION, seqForState, attackPoseFor,
  ATTACK_POSE_SPEC, GAIT_PHASE_SPEC, CHAR_FRAME_BOX,
  atlasFor, modelBoxFor, frameForState } from '../src/art.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(ASSET_VERSION==='online-195','Version online-195');
// Beine/Arme wechseln sichtbar Position (Leon-Korrektur)
for(const [state,b1,b2] of [['run',104,105],['sprint',106,107]]){
  const seq=seqForState('leon',state);
  ok(seq.length===32&&seq.includes(b1)&&seq.includes(b2),
    state+' Gegenphase B im Zyklus');
  ok(seq.indexOf(b1)>2&&seq.lastIndexOf(b1)>8,
    state+' B zweimal pro Zyklus');
  const spec=GAIT_PHASE_SPEC[state];
  ok(spec.legsSwapPosition&&spec.armsSwap&&
    spec.aFrontLeg==='near-bright'&&spec.bFrontLeg==='far-dark'&&
    spec.aCannonArm==='back'&&spec.bCannonArm==='front'&&
    spec.rearInsideInFrontOfFrontOutside&&spec.xAxisStartPositionSwap&&spec.loopSteps===32,state+' A/B Wechsel, hinteres Innenbein vorne, X-Starttausch, 32er Loop');
}
ok(atlasFor('leon').rows===15&&atlasFor('leon').frames===116&&
  CHAR_FRAME_BOX.leon.length===116,'Leon Atlas 116 Frames/Boxen');
for(let f=104;f<116;f++)
  ok(CHAR_FRAME_BOX.leon[f][0]>50&&CHAR_FRAME_BOX.leon[f][1]>80,
    'Frame-Box '+f);
// Angriffs-Keyposen Leon in Sequenzen
for(const [state,frame] of [['uppercut',109],['ftilt',111],
  ['dash',111],['upswing',112],['neutralkick',113],
  ['dair',114],['grab',115]])
  ok(seqForState('leon',state).includes(frame),
    state+' neue Keypose '+frame);
ok(seqForState('leon','uppercut')[0]===108&&
  seqForState('leon','ftilt')[0]===110,'Lead-in Frame1 extrem');
// Angriffs-Pose: Lead sofort, Active Overshoot, Follow
ok(ATTACK_POSE_SPEC.frame1Lead===0.78&&
  ATTACK_POSE_SPEC.balanceChanged===false,'Sakurai Lead, keine Balance');
for(const state of ATTACK_POSE_SPEC.states){
  const lead=attackPoseFor('leon',state,0);
  const active=attackPoseFor('leon',state,0.5);
  const follow=attackPoseFor('leon',state,0.9);
  ok(lead.phase==='lead'&&active.phase==='active'&&
    follow.phase==='follow',state+' Phasen');
  ok(Math.abs(active.rot)>=Math.abs(follow.rot)&&
    Math.abs(active.dx)>=Math.abs(follow.dx),
    state+' Overshoot > Follow');
  ok(Math.abs(active.sx*active.sy-1)<0.04,
    state+' Volumen erhalten');
}
ok(attackPoseFor('leon','ftilt',0).rot<-0.08&&
  attackPoseFor('leon','ftilt',0.5).rot>0.12,
  'Side Twist Lead->Active');
ok(attackPoseFor('leon','uppercut',0).dy>0&&
  attackPoseFor('leon','uppercut',0.5).dy<0,
  'Uppercut Crouch->Rise');
// Alle Charaktere bekommen Pose-Logik, Persoenlichkeit skaliert
for(const id of ['mori','eduard','ninja','cyberpunk'])
  ok(Math.abs(attackPoseFor(id,'ftilt',0.5).rot)>0.08,
    id+' Angriffs-Twist');
// Hurtbox folgt Angriffspose (nicht nur Draw)
const base={id:1,charId:'leon',x:100,y:100,w:36,h:96,face:1,
  vx:0,vy:0,grounded:true,attackKind:'ftilt',
  attackT:FIGHT.attacks.ftilt.time*0.55,recoveryTotal:0.2};
const box=playerBodyBox(base);
const frame=frameForState('leon','ftilt',0,attackPhaseProgress(base));
const model=modelBoxFor('leon','ftilt',frame);
ok(box.w>model.w*0.9&&box.h>model.h*0.9&&
  Math.abs(box.x+box.w/2-(base.x+base.w/2))>2,
  'Hurtbox folgt Twist/Overshoot');
// Balance unveraendert
ok(Math.abs(FIGHT.attacks.jab.time-0.78/2.5)<1e-9&&
  FASTFALL_SPEC.quickDelayFrames===4,'Neutral/Fastfall unveraendert');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes('drawRearInside')&&art.includes('attackPoseFor(d.id'),
  'Leon hinteres Innenbein als Beinband davor, Draw Angriffspose');
console.log('online193-gait-swap-attack-pose',n,'ok');
