import assert from 'node:assert'; import fs from 'node:fs';
import { gaitLeg, wholeBodyTurnState, FASTFALL_SPEC, FIGHT }
  from '../src/basic.js';
import { ASSET_VERSION, GAIT_LEG_LAYERS, GAIT_INBETWEEN,
  LEG_STRIDE_CYCLE, legStridePose, gaitLegLayersFor,
  legLayersForState, TURN_SPEC, turnFrameFor }
  from '../src/art.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(ASSET_VERSION==='online-193','Version online-193');
// Zyklus: vorne -> hinten Stand, angewinkelt zurueck
ok(LEG_STRIDE_CYCLE.map(x=>x.position).join()===
 'front,passing,back,return','Zykluspositionen');
ok(legStridePose(0).footForward===1&&
 legStridePose(0.25).segment==='stance-front-to-back'&&
 legStridePose(0.5).footForward===-1&&
 legStridePose(0.75).segment==='swing-back-to-front'&&
 legStridePose(0.75).kneeBend>0.99,'vorne-hinten-Rueckschwung');
// Beide Beine abwechselnd vorne/hinten, Tiefe bleibt fest
for(const state of ['run','sprint','ladder']){
 for(const t of [0,0.31,0.77,1.23,2.4]){
  const l=gaitLegLayersFor('leon',state,t,1);
  ok(l.nearLeg.identity==='near'&&l.nearLeg.depth===3&&
   l.nearLeg.layer==='foreground'&&
   l.nearLeg.surface==='outside',state+' Nahbein fest vorne');
  ok(l.farLeg.identity==='far'&&l.farLeg.depth===1&&
   l.farLeg.layer==='background'&&
   l.farLeg.surface==='inside',state+' Fernbein fest hinten');
  ok(Math.abs(l.nearLeg.stride.footForward+
   l.farLeg.stride.footForward)<1e-9,
   state+' Beine gegenlaeufig vorne/hinten');
  ok(l.fixedDepthIdentity&&!l.depthSwapsWithStride&&
   l.foregroundOccludesBackground,state+' Tiefe tauscht nicht');
 }
 const a=gaitLegLayersFor('leon',state,0,1);
 ok(a.nearLeg.stride.position==='front'&&
  a.farLeg.stride.position==='back',state+' Start vorne/hinten');
}
// Alle Animationen: gleiche feste Tiefenordnung
for(const state of ['idle','jump','fall','ftilt','uppercut',
 'neutralkick','grab','duck','shield','dodge','hurt','victory']){
 const l=legLayersForState('leon',state,0.4,1);
 ok(l.nearLeg.depth>l.farLeg.depth&&
  l.depthOrder.indexOf('farLegInside')<
  l.depthOrder.indexOf('torso')&&
  l.depthOrder.indexOf('nearLegOutside')>
  l.depthOrder.indexOf('torso'),state+' feste Beintiefe');
}
ok(GAIT_LEG_LAYERS.sameAnimation&&
 GAIT_LEG_LAYERS.phaseOffset===0.5&&
 GAIT_LEG_LAYERS.fixedDepthIdentity&&
 !GAIT_LEG_LAYERS.depthSwapsWithStride,'Spec feste Tiefe');
ok(GAIT_INBETWEEN.farBeforeBody&&GAIT_INBETWEEN.nearAfterBody&&
 !GAIT_INBETWEEN.wholeNextFrameOverBody,
 'Draw Fernbein-Koerper-Nahbein');
// basic gaitLeg: Position wechselt, Identitaet nicht
for(const phase of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 const near=gaitLeg(phase,1,0),far=gaitLeg(phase,-1,0);
 ok(near.identity==='near'&&near.depth===3&&
  far.identity==='far'&&far.depth===1,'gaitLeg Tiefe fest');
 ok(Math.abs(near.swing+far.swing)<1e-9,'gaitLeg gegenlaeufig');
}
ok(gaitLeg(Math.PI/2,1).stridePosition==='front'&&
 gaitLeg(Math.PI/2,-1).stridePosition==='back'&&
 gaitLeg(3*Math.PI/2,1).stridePosition==='back'&&
 gaitLeg(3*Math.PI/2,-1).stridePosition==='front',
 'anderes Bein abwechselnd vorne');
// Umdrehen: richtiger Arm vorne, Nahbein der gezeigten
// Koerperhaelfte bleibt Vordergrund
const a=wholeBodyTurnState(0.25,1,-1),b=wholeBodyTurnState(0.75,1,-1);
ok(a.frontArm==='grabArm'&&b.frontArm==='cannonArm'&&
 a.nearLegIdentity==='legL'&&b.nearLegIdentity==='legR'&&
 a.fixedLegDepthIdentity&&b.foregroundLegOccludesBackground,
 'Umdrehen Arm + Nahbein');
ok(TURN_SPEC.armDiagonalToLegs&&
 turnFrameFor('leon','run',0.75,-1)===103,'Drehframe/Arm diagonal');
// Unveraendert online-190/191
ok(FASTFALL_SPEC.quickDelayFrames===4&&
 Math.abs(FIGHT.attacks.jab.time-0.78/2.5)<1e-9,
 'Fastfall/Neutral Quick unveraendert');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes('Nahbein/Vordergrund immer zuletzt')&&
 art.includes('Fernbein/Hintergrund immer zuerst'),
 'Draw-Reihenfolge im Code');
console.log('online192-leg-depth-stride',n,'ok');
