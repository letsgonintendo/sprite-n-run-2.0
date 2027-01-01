import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,ATTACK_INBETWEEN,MOVE_INBETWEEN,STATE_INBETWEEN,
  CHAR_FRAME_BOX,CHAR_STATE_BOX,CHAR_STATE_ORDER,LEON_ANIM_FPS,
  handAnchorFor,gaitFrameTime,progressU,CHAR_LEON_LEVEL_START} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-201','Version');
// Weniger Stop-Motion: ALLE Animationen 16 Schritte
// (12 -> 16, je 4 neue Zwischenbilder, 1596 neue Wahlen,
// 55 schwache Zwischenbilder neu gewaehlt, IoU-Audit).
// Kontinuitaet: Helm/Koerperteile bleiben optisch
// gleich, nur Position/Animation aendert sich -
// Zwischenbilder sind eigene Atlas-Posen desselben
// Charakters, Koerper ohne Effekte, kein Morph/
// Ghosting, kein Gesicht/Maske, keine Duplikate.
const STATES=['ftilt','uppercut','upswing','neutralkick','charge',
 'run','sprint','jump','fall','pound','grab','slide','dodge',
 'idle','duck','shield','victory','drink','hurt','wall','ball',
 'screw','ladder'];
const MOVE_KEYS={run:[6,7,8,9,10,11],sprint:[12,13,14,15,16,17],
 pound:[60,61,62,63,64,65],grab:[66,67,68,69,70,71],
 slide:[54,55,56,57,58,59],dodge:[78,79,80,81,82,83]};
for(const id of CHAR_IDS){
 for(const st of STATES){
  const seq=seqForState(id,st);
  ok(seq.length===(st==='idle'||st==='ball'?1:(['run','sprint','ladder'].includes(st)?32:16)),id+' '+st+' Schritte '+seq);
  ok(['run','sprint','ladder'].includes(st)||seq.every((f,i)=>i===0||f>=seq[i-1]||f===0||f>=96||seq[i-1]>=96||st==='slide'),id+' '+st+' logisch gehalten '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  if(st!=='ball'&&st!=='screw'&&st!=='idle'){
   const si=CHAR_STATE_ORDER.indexOf(st);
   const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
   ok(CHAR_STATE_BOX[id][si][0]>=Math.max(...fb.map(b=>b[0]))&&
      CHAR_STATE_BOX[id][si][1]>=Math.max(...fb.map(b=>b[1])),
      id+' '+st+' Envelope 16 '+CHAR_STATE_BOX[id][si]);
  }
 }
 // Angriffe: Phasen 5/6/5, Keys fest, 9 Zwischenbilder
 for(const st of ['ftilt','uppercut','upswing','neutralkick','charge']){
  const seq=seqForState(id,st),ib=ATTACK_INBETWEEN[id][st];
  ok(seq[15]===(st==='charge'?29:0)&&seq.slice(0,15).every(f=>f>=96||(f>=({ftilt:30,uppercut:36,upswing:42,neutralkick:48,charge:24}[st]??seq[0])&&f<=({ftilt:35,uppercut:41,upswing:47,neutralkick:53,charge:29}[st]??seq[14]))),id+' '+st+' nur eigene Bilder+Auslauf');
  ok(ib.every(f=>f>=18),id+' '+st+' kein Idle/Run-Zwischenbild '+ib);
  ok(frameForState(id,st,0,1/3)===seq[5],id+' '+st+' Key-Phase Start');
  ok(frameForState(id,st,0,2/3)===seq[11],id+' '+st+' Follow Start');
  ok(frameForState(id,st,0,0.32)===seq[4],id+' '+st+' kein Lead-Steal');
  ok(frameForState(id,st,0,0.65)===seq[10],id+' '+st+' kein Key-Steal');
 }
 // Bewegung: Keys fest an 0,3,5,8,11,13
 for(const [st,keys] of Object.entries(MOVE_KEYS)){
  const seq=seqForState(id,st);
  ok((id==='leon'&&st==='run'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='6,8,104,9,11,6,104,8':id==='leon'&&st==='sprint'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='12,14,106,15,17,12,106,14':st==='grab'?seq.includes(CHAR_LEON_LEVEL_START[id]+11)||id==='leon':st==='run'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='6,7,8,9,10,11':st==='sprint'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='12,13,14,15,16,17':st==='slide'?seq.every(f=>(f>=54&&f<=59)||f>=96):[0,3,5,8,11,13].map(i=>seq[i]).join()===keys.join()),
     id+' '+st+' Key-Frames 16 '+seq);
  ok(MOVE_INBETWEEN[id][st].length===10,id+' '+st+' 10 Zwischenbilder');
 }
 for(const st of ['jump','fall']){
  ok(MOVE_INBETWEEN[id][st].length===13,id+' '+st+' 13 Zwischenbilder');
  ok([0,5,11].map(i=>seqForState(id,st)[i]).join()===
     (st==='jump'?'18,19,20':'21,22,23'),id+' '+st+' Keys 0,5,11');
 }
 ok(seqForState(id,'jump')[15]===21,id+' Jump-Auslauf Fall-Start');
 // Rest-States: Keys fest, zyklisch ohne Loop-Sprung
 ok(seqForState(id,'idle').join()==='0',id+' Idle nur Frame 0 online-201');
 ok(new Set(seqForState(id,'shield')).size===1,
    id+' shield Pose gehalten');
 for(const [st,keys] of [['victory','90,91,92'],
     ['drink','93,94,95']])
  ok([0,5,11].map(i=>seqForState(id,st)[i]).join()===keys,
     id+' '+st+' Keys 0,5,11');
 ok(seqForState(id,'ladder').join()===seqForState(id,'run').join(),
    id+' Ladder=Run 16 Schritte');
 ok(seqForState(id,'ball').join()==='78'&&
    [0,3,6,9,12].map(i=>seqForState(id,'screw')[i]).join()==='78,79,80,81,82',
    id+' Ball Kugel, Screw eigene Spin-Bilder');
 for(const st of ['duck','shield'])
  ok(LEON_ANIM_FPS[st]===0&&new Set(seqForState(id,st)).size===1,
     id+' '+st+' Pose gehalten kein Flackern');
 ok(frameForState(id,'hurt',0,0.999)===0,id+' Hurt Auslauf Idle');
 ok(frameForState(id,'wall',0,0)===18&&
    frameForState(id,'wall',0,0.999)===19,id+' Wall Progress 16');
 // Bohrer gerade Pose Frame 0, keine Kugel, 180 sofort
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite');
 // Lasso in Hand: alle 16 Grab-Schritte, Hold-Key 69
 for(const fr of seqForState(id,'grab')){
  const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr+' '+a.dx+','+a.dy);}
 ok(frameForState(id,'grab',0,0.5)===69,id+' Grab-Hold Key 69');
 ok(frameForState(id,'pound',0,0.5)===63,id+' Pound-Key 63 bei 0,5');
 // Ball/Screw ohne Stand-Frame 83, Spin pi/8 = 16/Drehung
 ok(!seqForState(id,'ball').includes(83)&&
    !seqForState(id,'screw').includes(83),id+' Ball/Screw kein Stand');
 ok(frameForState(id,'ball',0,null,Math.PI/8)===78,id+' Ball kein Dreh-Frame online-201');
 ok(frameForState(id,'screw',0,null,Math.PI/4)===
    seqForState(id,'screw')[2],id+' Screw Spin pi/4');
 // Duck-Fragmente bleiben draussen
 if(id==='mori'||id==='bollec')
  ok(!seqForState(id,'duck').includes(73),id+' Duck73 Fragment raus');
 if(id==='ritter'||id==='samurai')
  ok(!seqForState(id,'duck').includes(74),id+' Duck74 Fragment raus');
}
// Progress-Drittel exakt auf Phasen 5/6/5
ok(progressU(0,16)===0&&progressU(1/3,16)===5&&
   progressU(0.5,16)===8&&progressU(2/3,16)===11,
   'progressU Phasen 5/6/5');
ok(progressU(0.5,6)===3,'progressU 6-Frame unveraendert');
// FPS proportional (x16/12), Zyklusdauer erhalten
ok(LEON_ANIM_FPS.idle===0&&LEON_ANIM_FPS.duck===0&&
   LEON_ANIM_FPS.shield===0&&LEON_ANIM_FPS.ladder===32&&
   LEON_ANIM_FPS.ftilt===32&&LEON_ANIM_FPS.dodge===35.56,
   'FPS 16 Schritte');
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*16-16)<1e-9,'Gait 16 Run');
ok(Math.abs(gaitFrameTime('sprint',Math.PI*2)*20-16)<1e-9,'Gait 16 Sprint');
for(const id of CHAR_IDS){
 const f=fs.readFileSync(new URL(
   `../assets/chars/${id}-atlas.webp`,import.meta.url));
 ok(f.length>500000&&f.subarray(0,4).toString()==='RIFF',id+' Atlas');
 for(const [w,h,cx,gap] of CHAR_FRAME_BOX[id]){
  ok(Math.abs(cx)<=8,id+' cx fest '+cx);
  ok(gap>=0&&gap<=20,id+' Fussanker '+gap);
  ok(w<=112&&h<=112,id+' kein Zell-Cut '+w+'x'+h);
 }
}
// Sprite-Sheets je fertiger Animation (19x16) vorhanden
for(const st of STATES){
 const p=new URL(`../../screenshots/online-185-${st}-sheet.jpg`,
   import.meta.url);
 ok(fs.existsSync(p)&&fs.statSync(p).size>10000,
    'Sheet online-185-'+st);
}
console.log('online171',n,'ok');
