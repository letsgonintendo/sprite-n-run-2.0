import assert from 'node:assert'; import fs from 'node:fs';
import { gaitLeg, wholeBodyTurnState, FASTFALL_SPEC, FIGHT }
  from '../src/basic.js';
import { ASSET_VERSION, GAIT_LEG_LAYERS, GAIT_INBETWEEN,
  LEG_STRIDE_CYCLE, legStridePose, gaitLegLayersFor,
  legLayersForState, TURN_SPEC, turnFrameFor }
  from '../src/art.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(ASSET_VERSION==='online-198','Version online-198');
// Zyklus: vorne -> hinten Stand, angewinkelt zurueck
ok(LEG_STRIDE_CYCLE.map(x=>x.position).join()===
 'front,passing,back,return','Zykluspositionen');
ok(legStridePose(0).footForward===1&&
 legStridePose(0.25).segment==='stance-front-to-back'&&
 legStridePose(0.5).footForward===-1&&
 legStridePose(0.75).segment==='swing-back-to-front'&&
 legStridePose(0.75).kneeBend>0.99,'vorne-hinten-Rueckschwung');
// Leon online-198 Korrektur: hinteres Bein (Innenseite)
// VOR vorderem Bein (Aussenseite) sichtbar; Loop auf
// 32 Schritte verlaengert; Beine wechseln die Positions-
// animation und nehmen auf der X-Achse die Anfangs-
// position des anderen ein (nicht Y-Achse).
for(const state of ['run','sprint','ladder']){
 for(const t of [0,0.31,0.77,1.23,2.4]){
  const l=gaitLegLayersFor('leon',state,t,1);
  ok(l.rearLeg.surface==='inside'&&l.rearLeg.depth===3&&
   l.rearLeg.layer==='foreground'&&
   l.frontLeg.surface==='outside'&&l.frontLeg.depth===1,
   state+' hinteres Innenbein davor');
  ok(Math.abs(l.legA.stride.footForward+
   l.legB.stride.footForward)<1e-9,
   state+' Beine gegenlaeufig vorne/hinten');
  ok(!l.fixedDepthIdentity&&l.depthByStridePosition&&
   l.rearInsideInFrontOfFrontOutside&&
   l.xAxisStartPositionSwap,state+' Tiefe folgt Position');
 }
 const a=gaitLegLayersFor('leon',state,0,1);
 ok(a.legA.stride.position==='front'&&a.legA.x===1&&
  a.legB.stride.position==='back'&&a.legB.x===-1&&
  a.rearLeg.identity==='legB',state+' Start A vorne/+X B hinten/-X');
 // Halber Loop spaeter: A auf Bs Anfangs-X, B auf As.
 const fps=state==='sprint'?20:state==='ladder'?32:16;
 const half=gaitLegLayersFor('leon',state,
   16/fps,1);
 ok(half.legA.x===-1&&half.legB.x===1&&
  half.legA.xAxisStartSwapped&&half.legB.xAxisStartSwapped&&
  half.rearLeg.identity==='legA',
  state+' X-Anfangspositionen getauscht');
 ok(a.loopSteps===32&&a.loopLengthened,
   state+' Loop auf 32 Schritte verlaengert');
}
for(const state of ['idle','jump','fall','ftilt','uppercut',
 'neutralkick','grab','duck','shield','dodge','hurt','victory']){
 const l=legLayersForState('leon',state,0.4,1);
 ok(l.rearLeg.depth>l.frontLeg.depth&&
  l.depthOrder.indexOf('frontLegOutside')<
  l.depthOrder.indexOf('torso')&&
  l.depthOrder.indexOf('rearLegInside')>
  l.depthOrder.indexOf('torso'),state+' hinteres Innenbein davor');
}
ok(GAIT_LEG_LAYERS.sameAnimation&&
 GAIT_LEG_LAYERS.phaseOffset===0.5&&
 GAIT_LEG_LAYERS.rearInsideInFrontOfFrontOutside&&
 GAIT_LEG_LAYERS.xAxisStartPositionSwap&&
 GAIT_LEG_LAYERS.leonLoopSteps===32,'Spec Innenbein vorne/X-Tausch/32er Loop');
ok(GAIT_INBETWEEN.singleBody&&GAIT_INBETWEEN.bodies===1&&
 GAIT_INBETWEEN.legs===2&&GAIT_INBETWEEN.arms===2&&GAIT_INBETWEEN.head===1&&
 !GAIT_INBETWEEN.overlayBodyParts&&!GAIT_INBETWEEN.rearInsideAfterBody,
 'Draw genau ein Koerper, kein Beinband');
for(const phase of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 const a=gaitLeg(phase,1,0),b=gaitLeg(phase,-1,0);
 const rear=a.swing<b.swing?a:b,front=rear===a?b:a;
 ok(rear.depth>=front.depth&&
  (rear.stridePosition!=='back'||rear.surface==='inside'),
  'gaitLeg hinteres Innenbein davor');
 ok(Math.abs(a.swing+b.swing)<1e-9,'gaitLeg gegenlaeufig');
}
ok(gaitLeg(Math.PI/2,1).stridePosition==='front'&&
 gaitLeg(Math.PI/2,-1).stridePosition==='back'&&
 gaitLeg(Math.PI/2,-1).surface==='inside'&&
 gaitLeg(Math.PI/2,-1).depth>gaitLeg(Math.PI/2,1).depth&&
 gaitLeg(3*Math.PI/2,1).stridePosition==='back'&&
 gaitLeg(3*Math.PI/2,1).xAxisStartSwapped&&
 gaitLeg(3*Math.PI/2,-1).stridePosition==='front'&&
 gaitLeg(3*Math.PI/2,-1).xAxisStartSwapped,
 'Positionen + X-Anfang tauschen');
const a=wholeBodyTurnState(0.25,1,-1),b=wholeBodyTurnState(0.75,1,-1);
ok(a.frontArm==='grabArm'&&b.frontArm==='cannonArm'&&
 a.nearLegIdentity==='legL'&&b.nearLegIdentity==='legR'&&
 a.rearLegInsideInFrontOfFrontOutside&&
 b.xAxisStartPositionSwap,'Umdrehen Arm + Innenbein vorne');
ok(TURN_SPEC.armDiagonalToLegs&&
 turnFrameFor('leon','run',0.75,-1)===103,'Drehframe/Arm diagonal');
ok(FASTFALL_SPEC.quickDelayFrames===4&&
 Math.abs(FIGHT.attacks.jab.time-0.78/2.5)<1e-9,
 'Fastfall/Neutral Quick unveraendert');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(!art.includes('drawRearInside')&&art.includes('genau EIN Koerper'),
 'Kein zweites Beinband im Draw-Code');
console.log('online192-leg-depth-stride',n,'ok');
