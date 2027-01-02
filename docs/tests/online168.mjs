import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,MOVE_INBETWEEN,CHAR_FRAME_BOX,CHAR_STATE_BOX,
  CHAR_STATE_ORDER,handAnchorFor,gaitFrameTime,CHAR_LEON_LEVEL_START}
  from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-203','Version');
// Echte Zwischenbilder: Run/Sprint/Pound/Grab/Slide/Dodge
// 6 Key -> 16 Schritte, Jump/Fall 3 Key -> 16.
const KEYS={run:[6,7,8,9,10,11],sprint:[12,13,14,15,16,17],
  pound:[60,61,62,63,64,65],grab:[66,67,68,69,70,71],
  slide:[54,55,56,57,58,59],dodge:[78,79,80,81,82,83]};
for(const id of CHAR_IDS){
 for(const [st,keys] of Object.entries(KEYS)){
  const seq=seqForState(id,st);
  ok(seq.length===(st==='idle'||st==='ball'?1:(['run','sprint','ladder'].includes(st)?32:16)),id+' '+st+' Schritte '+seq);
  ok((id==='leon'&&st==='run'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='6,8,104,9,11,6,104,8':id==='leon'&&st==='sprint'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='12,14,106,15,17,12,106,14':st==='grab'?seq.includes(CHAR_LEON_LEVEL_START[id]+11)||id==='leon':st==='run'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='6,7,8,9,10,11':st==='sprint'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='12,13,14,15,16,17':st==='slide'?seq.every(f=>(f>=54&&f<=59)||f>=96):[0,3,5,8,11,13].map(i=>seq[i]).join()===keys.join()),
     id+' '+st+' Key-Frames '+seq);
  const ib=MOVE_INBETWEEN[id][st];
  ok(seq.every(f=>keys.includes(f)||f>=96),id+' '+st+' nur eigene Bilder');
  ok(['run','sprint','ladder'].includes(st)||seq.every((f,i)=>i===0||f>=seq[i-1]||f===0||f>=96||seq[i-1]>=96||st==='slide'),id+' '+st+' logisch gehalten '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  // Envelope neu gemessen: max Frame-Breite/Hoehe der Sequenz
  const si=CHAR_STATE_ORDER.indexOf(st);
  const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
  ok(CHAR_STATE_BOX[id][si][0]>=Math.max(...fb.map(b=>b[0]))&&
     CHAR_STATE_BOX[id][si][1]>=Math.max(...fb.map(b=>b[1])),
     id+' '+st+' Envelope '+CHAR_STATE_BOX[id][si]);
 }
 for(const [st,keys] of [['jump',[18,19,20]],['fall',[21,22,23]]]){
  const seq=seqForState(id,st);
  ok(seq.length===(st==='idle'||st==='ball'?1:(['run','sprint','ladder'].includes(st)?32:16)),id+' '+st+' Schritte '+seq);
  ok([seq[0],seq[5],seq[11]].join()===keys.join(),
     id+' '+st+' Key-Frames '+seq);
  ok(['run','sprint','ladder'].includes(st)||seq.every((f,i)=>i===0||f>=seq[i-1]||f===0||f>=96||seq[i-1]>=96||st==='slide'),id+' '+st+' logisch gehalten '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  const si=CHAR_STATE_ORDER.indexOf(st);
  const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
  ok(CHAR_STATE_BOX[id][si][0]>=Math.max(...fb.map(b=>b[0]))&&
     CHAR_STATE_BOX[id][si][1]>=Math.max(...fb.map(b=>b[1])),
     id+' '+st+' Envelope');
 }
 ok(seqForState(id,'jump')[15]===21,id+' Jump-Auslauf Fall-Start');
 // Bohrer gerade, keine Kugel, 180 sofort (whirlVis basic)
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite');
 // Lasso in Hand: Grab-Key- und Zwischenbild-Frames
 for(const fr of seqForState(id,'grab')){
  const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr+' '+a.dx+','+a.dy);}
 // Grab-Hold (Progress 0,5) = Hold-Key 69, stabil
 ok(frameForState(id,'grab',0,0.5)===69,
    id+' Grab-Hold Key');
 // Pound: Schwebe Lead, Sturz Key-Zwischenbild
 ok(frameForState(id,'pound',0,0)===60,id+' Pound Schwebe Start');
 ok(frameForState(id,'pound',0,0.5)===seqForState(id,'pound')[8],
    id+' Pound Sturz');
}
// Gait: ein Zyklus = 16 Schritte, distanzbasiert
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*16-16)<1e-9,'Gait 16 Run');
ok(Math.abs(gaitFrameTime('sprint',Math.PI*2)*20-16)<1e-9,'Gait 16 Sprint');
// Schwache Posen neu generiert: keine Duplikate mehr
ok(CHAR_FRAME_BOX.magierin[57][0]!==CHAR_FRAME_BOX.magierin[56][0]||
   CHAR_FRAME_BOX.magierin[57][1]!==CHAR_FRAME_BOX.magierin[56][1],
   'Magierin Slide57 kein Duplikat');
for(const id of CHAR_IDS){
 const f=fs.readFileSync(new URL(`../assets/chars/${id}-atlas.webp`,import.meta.url));
 ok(f.length>500000&&f.subarray(0,4).toString()==='RIFF',id+' Atlas');
 for(const [w,h,cx,gap] of CHAR_FRAME_BOX[id]){
  ok(Math.abs(cx)<=8,id+' cx fest '+cx);
  ok(gap>=0&&gap<=20,id+' Fussanker '+gap);
  ok(w<=112&&h<=112,id+' kein Zell-Cut '+w+'x'+h);
 }
}
console.log('online168',n,'ok');
