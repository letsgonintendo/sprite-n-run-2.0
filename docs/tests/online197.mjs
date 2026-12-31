import fs from 'node:fs';
import {ONE_BODY_ANIM_SPEC,GAIT_INBETWEEN,seqForState,frameForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{n++;if(!c)throw new Error(m)};
ok(ONE_BODY_ANIM_SPEC.version==='online-198','Version');
ok(ONE_BODY_ANIM_SPEC.bodies===1&&ONE_BODY_ANIM_SPEC.legs===2&&
 ONE_BODY_ANIM_SPEC.arms===2&&ONE_BODY_ANIM_SPEC.head===1,'1 Koerper 2 Beine 2 Arme 1 Kopf');
ok(ONE_BODY_ANIM_SPEC.singleAtlasFrame&&!ONE_BODY_ANIM_SPEC.overlayParts&&
 ONE_BODY_ANIM_SPEC.appliesToAllAnimations&&ONE_BODY_ANIM_SPEC.runSprintIncluded,'alle Animationen ein Frame');
ok(GAIT_INBETWEEN.singleBody&&!GAIT_INBETWEEN.extraLegs&&
 !GAIT_INBETWEEN.extraArms&&!GAIT_INBETWEEN.extraTorso,'keine Zusatzteile Lauf/Sprint');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const draw=art.slice(art.indexOf('const drawBody'),art.indexOf('if (P.whipState'));
ok((draw.match(/drawImage\(atlas/g)||[]).length===1,'genau ein Atlas-Draw je Koerper');
ok(!art.includes('drawRearInside'),'kein hinteres Zusatzbein');
for(const st of ['run','sprint','idle','ftilt','uppercut','grab','jump','fall','duck','shield'])
 ok(Number.isInteger(frameForState('leon',st,0.2)),st+' ein Frame');
ok(seqForState('leon','run').length===32&&seqForState('leon','sprint').length===32,'Gang-Loop erhalten');
console.log('online197-one-body',n,'ok');
import {PREVIEW_RATIOS,roundHalfUpPixel,previewResolutionFor} from '../src/editor.js';
ok(PREVIEW_RATIOS.join(',')==='16:9,16:10,4:3,9:16,10:16,3:4','Vorschau-Verhaeltnisse');
ok(roundHalfUpPixel(2.49)===2&&roundHalfUpPixel(2.5)===3&&roundHalfUpPixel(2.51)===3,'ab .5 nach oben, darunter nach unten');
const p169=previewResolutionFor({ratio:'16:9',width:1280,locked:true,availableWidth:801.5});
ok(p169.height===720&&p169.displayWidth===802&&p169.displayHeight===451,'16:9 gelockt heruntergerechnet');
for(const r of PREVIEW_RATIOS){const p=previewResolutionFor({ratio:r,width:1000,locked:true});
 const [rw,rh]=r.split(':').map(Number);
 ok(p.height===roundHalfUpPixel(1000*rh/rw),r+' Hoehe ganze Pixel');}
const manual=previewResolutionFor({ratio:'4:3',width:1000,height:777,locked:false,availableWidth:500});
ok(manual.width===1000&&manual.height===777&&manual.displayWidth===500&&manual.displayHeight===389,'manuelle Aufloesung frei');
const editor=fs.readFileSync(new URL('../src/editor.js',import.meta.url),'utf8');
ok(editor.includes('ed-preview-bar')&&editor.includes('edPreviewLock')&&
 editor.includes("ratio: '16:9', locked: true"),'Vorschau oben 16:9 gelockt');
console.log('online197-preview',n,'ok');
