import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,MOVE_INBETWEEN,CHAR_FRAME_BOX,CHAR_STATE_BOX,
  CHAR_STATE_ORDER,handAnchorFor,gaitFrameTime}
  from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-170','Version');
// Echte Zwischenbilder: Run/Sprint/Pound/Grab/Slide/Dodge
// 6 Key -> 12 Schritte (4 je Phase), Jump/Fall 3 Key -> 12.
const KEYS={run:[6,7,8,9,10,11],sprint:[12,13,14,15,16,17],
  pound:[60,61,62,63,64,65],grab:[66,67,68,69,70,71],
  slide:[54,55,56,57,58,59],dodge:[78,79,80,81,82,83]};
for(const id of CHAR_IDS){
 for(const [st,keys] of Object.entries(KEYS)){
  const seq=seqForState(id,st);
  ok(seq.length===12,id+' '+st+' 12 Schritte '+seq);
  ok([0,2,4,6,8,10].map(i=>seq[i]).join()===keys.join(),
     id+' '+st+' Key-Frames '+seq);
  const ib=MOVE_INBETWEEN[id][st];
  ok(seq[1]===ib[0]&&seq[3]===ib[3]&&seq[5]===ib[1]&&seq[7]===ib[4]&&seq[9]===ib[2]&&seq[11]===ib[5],
     id+' '+st+' Zwischenbilder');
  ok(new Set(seq).size===12,id+' '+st+' keine Duplikate '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  // Envelope neu gemessen: max Frame-Breite/Hoehe der Sequenz
  const si=CHAR_STATE_ORDER.indexOf(st);
  const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
  ok(CHAR_STATE_BOX[id][si][0]===Math.max(...fb.map(b=>b[0]))&&
     CHAR_STATE_BOX[id][si][1]===Math.max(...fb.map(b=>b[1])),
     id+' '+st+' Envelope '+CHAR_STATE_BOX[id][si]);
 }
 for(const [st,keys] of [['jump',[18,19,20]],['fall',[21,22,23]]]){
  const seq=seqForState(id,st);
  ok(seq.length===12,id+' '+st+' 12 Schritte '+seq);
  ok([seq[0],seq[4],seq[8]].join()===keys.join(),
     id+' '+st+' Key-Frames '+seq);
  ok(new Set(seq).size===12,id+' '+st+' keine Duplikate '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  const si=CHAR_STATE_ORDER.indexOf(st);
  const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
  ok(CHAR_STATE_BOX[id][si][0]===Math.max(...fb.map(b=>b[0]))&&
     CHAR_STATE_BOX[id][si][1]===Math.max(...fb.map(b=>b[1])),
     id+' '+st+' Envelope');
 }
 ok(seqForState(id,'jump')[11]===21,id+' Jump-Auslauf Fall-Start');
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
 ok(frameForState(id,'pound',0,0.5)===seqForState(id,'pound')[6],
    id+' Pound Sturz');
}
// Gait: ein Zyklus = 12 Schritte, distanzbasiert
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*16-12)<1e-9,'Gait 12 Run');
ok(Math.abs(gaitFrameTime('sprint',Math.PI*2)*20-12)<1e-9,'Gait 12 Sprint');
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
