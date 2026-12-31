import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,ATTACK_INBETWEEN,MOVE_INBETWEEN,STATE_INBETWEEN,
  CHAR_FRAME_BOX,CHAR_STATE_BOX,CHAR_STATE_ORDER,LEON_ANIM_FPS,
  handAnchorFor,gaitFrameTime,progressU} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-176','Version');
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
  ok(seq.length===16,id+' '+st+' 16 Schritte '+seq);
  ok(new Set(seq).size===16,id+' '+st+' keine Duplikate '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  if(st!=='ball'&&st!=='screw'){
   const si=CHAR_STATE_ORDER.indexOf(st);
   const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
   ok(CHAR_STATE_BOX[id][si][0]===Math.max(...fb.map(b=>b[0]))&&
      CHAR_STATE_BOX[id][si][1]===Math.max(...fb.map(b=>b[1])),
      id+' '+st+' Envelope 16 '+CHAR_STATE_BOX[id][si]);
  }
 }
 // Angriffe: Phasen 5/6/5, Keys fest, 9 Zwischenbilder
 for(const st of ['ftilt','uppercut','upswing','neutralkick','charge']){
  const seq=seqForState(id,st),ib=ATTACK_INBETWEEN[id][st];
  ok(ib.length===9&&seq[15]===0,id+' '+st+' 9 Zwischenbilder+Auslauf');
  ok(ib.every(f=>f>=18),id+' '+st+' kein Idle/Run-Zwischenbild '+ib);
  ok(frameForState(id,st,0,1/3)===seq[5],id+' '+st+' Key-Phase Start');
  ok(frameForState(id,st,0,2/3)===seq[11],id+' '+st+' Follow Start');
  ok(frameForState(id,st,0,0.32)===seq[4],id+' '+st+' kein Lead-Steal');
  ok(frameForState(id,st,0,0.65)===seq[10],id+' '+st+' kein Key-Steal');
 }
 // Bewegung: Keys fest an 0,3,5,8,11,13
 for(const [st,keys] of Object.entries(MOVE_KEYS)){
  const seq=seqForState(id,st);
  ok([0,3,5,8,11,13].map(i=>seq[i]).join()===keys.join(),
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
 ok([0,3,5,8,11,13].map(i=>seqForState(id,'idle')[i]).join()==='0,1,2,3,4,5',
    id+' Idle Keys 16');
 for(const [st,keys] of [['shield','75,76,77'],['victory','90,91,92'],
     ['drink','93,94,95']])
  ok([0,5,11].map(i=>seqForState(id,st)[i]).join()===keys,
     id+' '+st+' Keys 0,5,11');
 ok(seqForState(id,'ladder').join()===seqForState(id,'run').join(),
    id+' Ladder=Run 16 Schritte');
 ok(seqForState(id,'screw').join()===seqForState(id,'ball').join(),
    id+' Screw=Ball 16 Schritte');
 for(const st of ['idle','duck','shield']){
  const fps=LEON_ANIM_FPS[st],seq=seqForState(id,st);
  const got=Array.from({length:16},(_,i)=>
    frameForState(id,st,i/fps+0.01));
  ok(got.join()===seq.join(),id+' '+st+' zyklisch 16 '+got);
  ok(frameForState(id,st,16/fps+0.01)===seq[0],
     id+' '+st+' Loop schliesst 16');
 }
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
 ok(frameForState(id,'ball',0,null,Math.PI/8)===
    seqForState(id,'ball')[1],id+' Ball Spin pi/8');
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
ok(LEON_ANIM_FPS.idle===12.44&&LEON_ANIM_FPS.duck===21.33&&
   LEON_ANIM_FPS.shield===19.56&&LEON_ANIM_FPS.ladder===32&&
   LEON_ANIM_FPS.ftilt===32&&LEON_ANIM_FPS.dodge===35.56,
   'FPS 16 Schritte');
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*21.33-16)<1e-9,'Gait 16 Run');
ok(Math.abs(gaitFrameTime('sprint',Math.PI*2)*26.67-16)<1e-9,'Gait 16 Sprint');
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
 const p=new URL(`../../screenshots/online-176-${st}-sheet.jpg`,
   import.meta.url);
 ok(fs.existsSync(p)&&fs.statSync(p).size>10000,
    'Sheet online-176-'+st);
}
console.log('online171',n,'ok');
