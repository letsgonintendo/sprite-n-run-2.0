import assert from 'node:assert';
import {ASSET_VERSION,seqForState,gaitBobFor,GAIT_SPEC,GAIT_BOB_SPEC,LEON_ANIM_FPS,CHAR_FRAME_BOX} from '../src/art.js';
import {FIGHT,NEUTRAL_KICK_SPEC,neutralKickPose,makePlayer,moveDataFor} from '../src/basic.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-193','Version');
// Lauf: immer ein Fuss am Boden, keine Flugphase
for(let u=0;u<16;u+=0.25)ok(gaitBobFor('run',u/LEON_ANIM_FPS.run).dy===0,'Run dy nie <0 u='+u);
ok(GAIT_SPEC.run.flightPhase===false&&GAIT_SPEC.run.alwaysOneFootGround&&GAIT_SPEC.run.noPunch,'Run Spec');
ok(GAIT_SPEC.run.armSwing==='diagonal-counter-to-legs','Arme diagonal');
// Sprint: nur kurz ohne Bodenkontakt, kein Sprung/Schweben
let air=0;for(let u=0;u<8;u+=0.1){if(gaitBobFor('sprint',u/LEON_ANIM_FPS.sprint).dy<-0.5)air++}
ok(air>0&&air<16,'Sprint Kontaktpause kurz '+air);
ok(GAIT_BOB_SPEC.sprintAmp<=2.2&&GAIT_SPEC.sprint.realJump===false&&GAIT_SPEC.sprint.hover===false,'kein Sprung');
ok(new Set(seqForState('leon','run')).size===10&&new Set(seqForState('leon','sprint')).size===10,'10+10 Posen A/B');
for(const f of [6,7,8,9,10,11,96,97,12,13,14,15,16,17,98,99])ok(CHAR_FRAME_BOX.leon[f][0]>55&&CHAR_FRAME_BOX.leon[f][3]===4.5,'Hitbox Frame '+f);
// Neutral Quick 2,5x schneller: Dauer/Startup/Active/Recovery 1/2,5
const j=FIGHT.attacks.jab,u=FIGHT.attacks.uppercut;
ok(Math.abs(j.time-0.78/2.5)<1e-9&&Math.abs(j.active-0.72/2.5)<1e-9&&Math.abs(j.cooldown-0.95/2.5)<1e-9,'Neutral Luft 2,5x');
ok(Math.abs(u.time-0.42/2.5)<1e-9&&Math.abs(u.windup-0.10/2.5)<1e-9&&Math.abs(u.active-0.16/2.5)<1e-9&&Math.abs(u.cooldown-0.62/2.5)<1e-9,'Neutral Boden 2,5x');
ok(NEUTRAL_KICK_SPEC.speedFactor===2.5&&Math.abs(NEUTRAL_KICK_SPEC.rotate2[1]-0.72/2.5)<1e-9,'Kick-Phasen 2,5x');
ok(LEON_ANIM_FPS.neutralkick===80&&LEON_ANIM_FPS.uppercut===80,'Anim-FPS synchron 2,5x');
const p=makePlayer(0,100);p.attackKind='jab';p.attackT=j.time-0.16;
ok(neutralKickPose(p).kick===2,'Hitbox-Timing synchron Phase2 bei 0,16s');
ok(moveDataFor('jab').damage===6&&moveDataFor('uppercut').damage===11,'Schaden unveraendert');
console.log('online190-gait-neutral',n,'ok');
