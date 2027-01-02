// online-202: Lauf/Sprint langsamer, Arme weniger stark
// angewinkelt, hinten staerker, Unterarm ab horizontal
// dreht nach vorne statt stark hochzugehen.
import assert from 'node:assert';
import fs from 'node:fs';
import { ASSET_VERSION, LEON_ANIM_FPS, GAIT_ARM_SPEC,
  gaitArmPose, seqForState, gaitLegLayersFor,
  CHAR_FRAME_BOX, CHAR_STATE_BOX } from '../src/art.js';
const root=new URL('../',import.meta.url).pathname;
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(ASSET_VERSION==='online-202','Version online-202');
ok(LEON_ANIM_FPS.run===16&&LEON_ANIM_FPS.sprint===20&&
   LEON_ANIM_FPS.run<21.33&&LEON_ANIM_FPS.sprint<26.67,
  'Gangzyklus langsamer als online-194');
ok(GAIT_ARM_SPEC.run.phaseDivisor===40&&
   GAIT_ARM_SPEC.sprint.phaseDivisor===33&&
   GAIT_ARM_SPEC.sprint.cycleFps>GAIT_ARM_SPEC.run.cycleFps,
  'Sprint schneller als Lauf, beide langsamer');
ok(basic.includes('GAIT_ARM_SPEC.sprint.phaseDivisor')&&
   basic.includes('Laufgeschwindigkeit unveraendert'),
  'Nur Animation langsamer, Charaktertempo gleich');
const rb=gaitArmPose(-1,0),rh=gaitArmPose(0,0),rf=gaitArmPose(1,0);
ok(rb.elbowDeg===76&&rh.elbowDeg===108&&rf.elbowDeg===122,
  'Lauf Arme offen, hinten staerker angewinkelt');
const sb=gaitArmPose(-1,1),sh=gaitArmPose(0,1),sf=gaitArmPose(1,1);
ok(sb.elbowDeg===68&&sh.elbowDeg===98&&sf.elbowDeg===112&&
   sf.hand.x>rf.hand.x,'Sprint groesser, hinten staerker');
ok(rh.forearmDeg===0&&rf.forearmDeg===6&&
   sf.forearmDeg===4&&rf.hand.x>rh.hand.x&&
   Math.abs(rf.hand.y-rh.hand.y)<4,
  'Ab horizontal dreht Unterarm vor, nicht stark hoch');
ok(seqForState('leon','run').length===32&&
   seqForState('leon','sprint').length===32,
  '32-Schritt-Bein-Loop erhalten');
const a=gaitLegLayersFor('leon','run',0,1);
const half=gaitLegLayersFor('leon','run',1,1);
ok(a.rearLeg.depth>a.frontLeg.depth&&
   half.legA.x===-1&&half.legB.x===1,
  'Innenbein vorne + X-Tausch erhalten');
ok(CHAR_FRAME_BOX.leon[13][0]===80.2&&
   CHAR_STATE_BOX.leon[1][0]===78.4&&
   CHAR_STATE_BOX.leon[2][0]===84.7,
  'Hurtboxen neue Armposen alpha-gemessen');
const music=fs.readFileSync(root+'src/music.js','utf8');
ok(music.includes('inGameButtonPress:null')&&
   music.includes("mainMenuSelect:'confirm'")&&
   music.includes("otherMenus:'page-fold'"),
  'Sound-Policy Spiel still Hauptmenue Confirm andere Falten');
ok(menus.includes('function playPageFoldSound()')&&
   menus.includes('Dumpfes Falten zwischen Seiten')&&
   menus.includes('if(!policy) return;'),
  'Dumpfes Seiten-Falten, Button-Press im Spiel kein Sound');
ok(menus.includes('youtubeMode:false'),
  'YouTube Mode Standard Aus unveraendert');
ok(music.includes("'bind-triad'")&&music.includes('[72, 0,')&&
   music.includes('[76, 0.055,')&&music.includes('[79, 0.11,'),
  'Tastenbelegung Dreiton aufsteigend versetzt harmonisch');
ok(menus.includes('playBindingTriadSound();')&&
   menus.includes('froehlicher Dreiton'),
  'Dreiton bei erfolgreicher Belegung');
console.log(`online195: ${n} checks ok`);
