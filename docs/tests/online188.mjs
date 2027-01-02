import assert from 'node:assert';
import fs from 'node:fs';
import {BODY_LEAN_SPEC,updateBodyLean,playerBodyBox,makePlayer} from '../src/basic.js';
import {ASSET_VERSION,GAIT_SPEC} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-202','Version');
ok(BODY_LEAN_SPEC.armsBent&&BODY_LEAN_SPEC.armSwingForeBack&&
 !BODY_LEAN_SPEC.instantSwitch&&BODY_LEAN_SPEC.intermediateFrames,'Spec');
ok(GAIT_SPEC.run.elbowsDeg===122&&GAIT_SPEC.sprint.style==='sprinter','Arme gebeugt Jogger/Sprinter');
const p={grounded:true,sprinting:false,vx:200,leanAngle:0};
// Halten: Lean baut sich ueber Zwischenframes auf, nicht instant voll
updateBodyLean(p,{right:true},1/60);
ok(p.leanAngle>0&&p.leanAngle<BODY_LEAN_SPEC.runAngle*0.5,'Zwischenframe statt instant '+p.leanAngle);
for(let i=0;i<120;i++)updateBodyLean(p,{right:true},1/60);
ok(Math.abs(p.leanAngle-BODY_LEAN_SPEC.runAngle)<0.002,'Run-Lean voll gehalten');
// Sprint staerker
p.sprinting=true;for(let i=0;i<120;i++)updateBodyLean(p,{right:true},1/60);
ok(Math.abs(p.leanAngle-BODY_LEAN_SPEC.sprintAngle)<0.002,'Sprint-Lean staerker');
// Loslassen: langsam zurueck, nicht instant 0
const before=p.leanAngle;updateBodyLean(p,{},1/60);
ok(p.leanAngle>before*0.8&&p.leanAngle<before,'langsam zurueck');
for(let i=0;i<240;i++)updateBodyLean(p,{},1/60);
ok(p.leanAngle===0,'zurueck aufrecht');
// Schnelles Links/Rechts: nur nach und nach, nie volle andere Seite instant
p.sprinting=false;for(let i=0;i<120;i++)updateBodyLean(p,{right:true},1/60);
updateBodyLean(p,{left:true},1/60);
ok(p.leanAngle>0,'ein Frame links: noch rechts geneigt');
for(let i=0;i<6;i++)updateBodyLean(p,{left:true},1/60);
ok(Math.abs(p.leanAngle)<BODY_LEAN_SPEC.runAngle,'durch Mitte, nicht voll links '+p.leanAngle);
for(let i=0;i<180;i++)updateBodyLean(p,{left:true},1/60);
ok(Math.abs(p.leanAngle+BODY_LEAN_SPEC.runAngle)<0.002,'schliesslich links');
// Hitbox folgt Lean (breiter, Mitte verschoben)
const a=makePlayer(0,100);a.charId='leon';a.grounded=true;a.vx=200;a.face=1;a.leanAngle=0;
const b0=playerBodyBox(a);a.leanAngle=0.12;const b1=playerBodyBox(a);
ok(b1.w>b0.w&&b1.x+b1.w/2>b0.x+b0.w/2,'Hurtbox folgt Lean');
// Verdrahtung Draw
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(basic.includes('updateBodyLean(pl,'),'Sim-Update verdrahtet');
ok(art.includes('ctx.rotate(P.leanAngle * f)'),'Draw-Lean verdrahtet');
console.log('online188',n,'ok');
// Bein-Zwischenframes
import {gaitBlendFor,GAIT_INBETWEEN} from '../src/art.js';
const bl=gaitBlendFor('leon','run',0.03);
ok(bl.frame!==undefined&&bl.next!==undefined&&bl.frac>=0&&bl.frac<1,'Gait Blend');
ok(GAIT_INBETWEEN.singleBody&&!GAIT_INBETWEEN.overlayBodyParts&&GAIT_INBETWEEN.legBandTop===0,'ein Koerper, kein Beinband');
console.log('online188 gait ok');
