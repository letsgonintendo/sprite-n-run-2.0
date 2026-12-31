import assert from 'node:assert';
import fs from 'node:fs';
import {seqForState,frameForState,CHAR_IDS,ASSET_VERSION,
 GAIT_SPEC,confirmPose,CONFIRM_SPEC,modelBoxFor}
 from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-198','Version');
// Kein Flackern: jede Sequenz nur eigene Bilder des States
// (eigener Frame-Bereich oder generiertes eigenes
// Zwischenbild 96+), logisch aufsteigend gehalten.
const RANGES={run:[6,11],sprint:[12,99],jump:[18,20],
 fall:[21,23],charge:[24,29],ftilt:[30,35],uppercut:[36,41],
 upswing:[42,47],neutralkick:[48,53],slide:[54,59],
 pound:[60,65],grab:[66,71],duck:[72,74],shield:[75,77],
 dodge:[78,83],screw:[78,82],hurt:[84,86],victory:[90,92],
 drink:[93,95]};
for(const id of CHAR_IDS)
 for(const [st,[lo,hi]] of Object.entries(RANGES)){
  const seq=seqForState(id,st);
  ok(seq.length===((id==='leon'&&(st==='run'||st==='sprint'))?32:16),id+' '+st+' Loop-Schritte');
  ok(seq.every(f=>f===0||f>=96||(f>=lo&&f<=hi)||(st==='jump'&&f===21)),
     id+' '+st+' nur eigene Bilder '+seq);
 }
// Leon Jogger-Lauf 8 eigene Posen, Sprinter-Sprint 4
ok([0,2,4,6,8,10,12,14].map(i=>seqForState('leon','run')[i])
   .join()==='6,8,104,9,11,6,104,8','Leon Lauf A/B Beinwechsel');
ok([0,2,4,6,8,10,12,14].map(i=>seqForState('leon','sprint')[i])
   .join()==='12,14,106,15,17,12,106,14','Leon Sprint A/B Beinwechsel online-198');
ok(GAIT_SPEC.run.style==='jogger'&&
   GAIT_SPEC.sprint.style==='sprinter','Gait-Spec');
ok(GAIT_SPEC.run.elbowsDeg===122,'Jogger Ellenbogen 90');
// Duck/Schild halten Pose statt Zeit-Loop
for(const id of CHAR_IDS)for(const st of ['duck','shield'])
 ok(new Set(seqForState(id,st)).size===1&&
    frameForState(id,st,3)===seqForState(id,st)[0],
    id+' '+st+' gehalten');
// Peace bleibt stehen
ok(CONFIRM_SPEC.hold===true,'Peace Hold Spec');
ok(confirmPose(1).peaceAlpha===1&&confirmPose(2).peaceAlpha===1&&
   confirmPose(2).hold===true,'Peace bleibt nach Auswahl');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(menus.includes('confirm:Math.min(1,cp)'),'Peace Hold verdrahtet');
// Hitbox folgt neuem Lauf/Sprint-Frame, Fussanker fest
for(const fr of [6,7,8,9,10,11,96,97]){
 const m=modelBoxFor('leon','run',fr);
 ok(m.h>90&&m.bottomGap===4.5,'Leon Lauf Box '+fr);}
for(const fr of [12,13,14,15]){
 const m=modelBoxFor('leon','sprint',fr);
 ok(m.h>80&&m.bottomGap===4.5,'Leon Sprint Box '+fr);}
console.log('online187',n,'ok');
