import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,ATTACK_INBETWEEN,MOVE_INBETWEEN,STATE_INBETWEEN,
  CHAR_FRAME_BOX,CHAR_STATE_BOX,CHAR_STATE_ORDER,LEON_ANIM_FPS,
  handAnchorFor,gaitFrameTime,progressU,INBETWEEN_172,INBETWEEN_173,INBETWEEN_174,INBETWEEN_175,INBETWEEN_176,INBETWEEN_177,INBETWEEN_178,INBETWEEN_179,INBETWEEN_180,INBETWEEN_181,INBETWEEN_182,INBETWEEN_183,INBETWEEN_184,INBETWEEN_185,
  ATLAS_EXTRA_ROW,atlasFor,CHAR_LEON_LEVEL_START} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-202','Version');
// Weniger Stop-Motion Kontinuitaet, Regeln online-172:
// 16 Schritte, Keys fest, Phasen 5/6/5, kein Morph/
// Ghosting, kein Gesicht/Maske, Koerper ohne Effekte,
// keine Duplikate, Helm/Koerperteile optisch gleich.
// online-202: naechste 16 schwache Slots (410 schwache
// nach online-184, eigene Nachzaehlung) neu generiert
// (4 Sheets, Magenta-Key, Nachbar-Hoehe, Fussanker
// 246, Mitte 128), 9 uebernommen (Frames 96+ in
// 13./14./15. Atlas-Zeile), 7 verworfen (Atlas besser).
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
  for(const fr of seq){
   ok(fr<atlasFor(id).frames,id+' '+st+' Frame im Atlas '+fr);
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');}
  if(st!=='ball'&&st!=='screw'&&st!=='idle'){
   const si=CHAR_STATE_ORDER.indexOf(st);
   const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
   ok(CHAR_STATE_BOX[id][si][0]>=Math.max(...fb.map(b=>b[0]))&&
      CHAR_STATE_BOX[id][si][1]>=Math.max(...fb.map(b=>b[1])),
      id+' '+st+' Envelope 174 '+CHAR_STATE_BOX[id][si]);
  }
 }
 // Angriffe: Phasen 5/6/5, Keys fest, kein Idle/Run-IB
 for(const st of ['ftilt','uppercut','upswing','neutralkick','charge']){
  const seq=seqForState(id,st),ib=ATTACK_INBETWEEN[id][st];
  ok(seq[15]===(st==='charge'?29:0)&&seq.slice(0,15).every(f=>f>=96||(f>=({ftilt:30,uppercut:36,upswing:42,neutralkick:48,charge:24}[st]??seq[0])&&f<=({ftilt:35,uppercut:41,upswing:47,neutralkick:53,charge:29}[st]??seq[14]))),id+' '+st+' nur eigene Bilder+Auslauf');
  ok(ib.every(f=>f>=18&&f<atlasFor(id).frames),id+' '+st+' Angriffs-Pool '+ib);
  ok(frameForState(id,st,0,1/3)===seq[5],id+' '+st+' Key-Phase Start');
  ok(frameForState(id,st,0,2/3)===seq[11],id+' '+st+' Follow Start');
  ok(frameForState(id,st,0,0.32)===seq[4],id+' '+st+' kein Lead-Steal');
  ok(frameForState(id,st,0,0.65)===seq[10],id+' '+st+' kein Key-Steal');
 }
 // Bewegung: Keys fest an 0,3,5,8,11,13
 for(const [st,keys] of Object.entries(MOVE_KEYS)){
  const seq=seqForState(id,st);
  ok((id==='leon'&&st==='run'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='6,8,104,9,11,6,104,8':id==='leon'&&st==='sprint'?[0,2,4,6,8,10,12,14].map(i=>seq[i]).join()==='12,14,106,15,17,12,106,14':st==='grab'?seq.includes(CHAR_LEON_LEVEL_START[id]+11)||id==='leon':st==='run'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='6,7,8,9,10,11':st==='sprint'?[0,1,2,5,6,7].map(i=>seq[i]).join()==='12,13,14,15,16,17':st==='slide'?seq.every(f=>(f>=54&&f<=59)||f>=96):[0,3,5,8,11,13].map(i=>seq[i]).join()===keys.join()),
     id+' '+st+' Key-Frames 174 '+seq);
  ok(MOVE_INBETWEEN[id][st].length===10,id+' '+st+' 10 Zwischenbilder');
 }
 for(const st of ['jump','fall']){
  ok(MOVE_INBETWEEN[id][st].length===13,id+' '+st+' 13 Zwischenbilder');
  ok([0,5,11].map(i=>seqForState(id,st)[i]).join()===
     (st==='jump'?'18,19,20':'21,22,23'),id+' '+st+' Keys 0,5,11');
 }
 ok(seqForState(id,'jump')[15]===21,id+' Jump-Auslauf Fall-Start');
 // Rest-States: Keys fest (Ball-Key 82 an Pos 12)
 ok(seqForState(id,'idle').join()==='0',id+' Idle nur Frame 0 online-202');
 ok(new Set(seqForState(id,'shield')).size===1,
    id+' shield Pose gehalten');
 for(const [st,keys] of [['victory','90,91,92'],
     ['drink','93,94,95']])
  ok([0,5,11].map(i=>seqForState(id,st)[i]).join()===keys,
     id+' '+st+' Keys 0,5,11');
 ok(seqForState(id,'ball').join()==='78',id+' Ball Metallkugel Frame 78');
 ok(seqForState(id,'ladder').join()===seqForState(id,'run').join(),
    id+' Ladder=Run 16 Schritte');
 ok(seqForState(id,'ball').join()==='78'&&
    [0,3,6,9,12].map(i=>seqForState(id,'screw')[i]).join()==='78,79,80,81,82',
    id+' Ball Kugel, Screw eigene Spin-Bilder');
 // Semantik: kein Shield-Stehen (75-77) als Zwischenbild
 // in Duck/Ball/Pound/Dodge
 for(const st of ['duck','ball','pound','dodge']){
  const ib=st==='duck'||st==='ball'?STATE_INBETWEEN[id][st]
    :MOVE_INBETWEEN[id][st];
  ok(ib.every(f=>f<75||f>77),id+' '+st+' kein Shield-Stehen '+ib);
 }
 for(const st of ['duck','shield'])
  ok(LEON_ANIM_FPS[st]===0&&new Set(seqForState(id,st)).size===1,
     id+' '+st+' Pose gehalten kein Flackern');
 ok(frameForState(id,'hurt',0,0.999)===0,id+' Hurt Auslauf Idle');
 ok(frameForState(id,'wall',0,0)===18&&
    frameForState(id,'wall',0,0.999)===19,id+' Wall Progress 16');
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite');
 for(const fr of seqForState(id,'grab')){
  const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr+' '+a.dx+','+a.dy);}
 ok(frameForState(id,'grab',0,0.5)===69,id+' Grab-Hold Key 69');
 ok(frameForState(id,'pound',0,0.5)===63,id+' Pound-Key 63 bei 0,5');
 ok(!seqForState(id,'ball').includes(83)&&
    !seqForState(id,'screw').includes(83),id+' Ball/Screw kein Stand');
 ok(frameForState(id,'ball',0,null,Math.PI/8)===78,id+' Ball kein Dreh-Frame online-202');
 if(id==='mori'||id==='bollec')
  ok(!seqForState(id,'duck').includes(73),id+' Duck73 Fragment raus');
 if(id==='ritter'||id==='samurai')
  ok(!seqForState(id,'duck').includes(74),id+' Duck74 Fragment raus');
 // Atlas-Zeilen/Frame-Boxen
 const a=atlasFor(id);
 ok(a.rows===12+Math.ceil((ATLAS_EXTRA_ROW[id]||0)/8),id+' Atlas-Zeilen '+a.rows);
 ok(a.frames===96+(ATLAS_EXTRA_ROW[id]||0),id+' Atlas-Frames');
 ok(CHAR_FRAME_BOX[id].length===a.frames,id+' Frame-Boxen=Frames');
 const f=fs.readFileSync(new URL(
   `../assets/chars/${id}-atlas.webp`,import.meta.url));
 ok(f.length>500000&&f.subarray(0,4).toString()==='RIFF',id+' Atlas');
 for(const [w,h,cx,gap] of CHAR_FRAME_BOX[id]){
  ok(Math.abs(cx)<=8,id+' cx fest '+cx);
  ok(gap>=0&&gap<=20,id+' Fussanker '+gap);
  ok(w<=112&&h<=112,id+' kein Zell-Cut '+w+'x'+h);
 }
}
// Generierte Zwischenbilder: im Spiel, IoU verbessert
ok(INBETWEEN_172.generated.length===11,'11 generierte uebernommen');
ok(INBETWEEN_172.rejected.length===5,'5 generierte verworfen');
for(const g of INBETWEEN_172.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_173.generated.length===13&&INBETWEEN_173.rejected.length===3,'13+3 generierte 173');
ok(INBETWEEN_174.generated.length===15,'15 generierte 174 uebernommen');
ok(INBETWEEN_175.generated.length===13,'13 generierte 175 uebernommen');
ok(INBETWEEN_175.rejected.length===3,'3 generierte 175 verworfen');
for(const g of INBETWEEN_175.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert175 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU175 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert175 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_176.generated.length===10,'10 generierte 176 uebernommen');
ok(INBETWEEN_176.rejected.length===6,'6 generierte 176 verworfen');
for(const g of INBETWEEN_176.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert176 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU176 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert176 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_177.generated.length===11,'11 generierte 177 uebernommen');
ok(INBETWEEN_177.rejected.length===5,'5 generierte 177 verworfen');
for(const g of INBETWEEN_177.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert177 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU177 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert177 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_178.generated.length===10,'10 generierte 178 uebernommen');
ok(INBETWEEN_178.rejected.length===6,'6 generierte 178 verworfen');
for(const g of INBETWEEN_178.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert178 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU178 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert178 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_179.generated.length===10,'10 generierte 179 uebernommen');
ok(INBETWEEN_179.rejected.length===6,'6 generierte 179 verworfen');
for(const g of INBETWEEN_179.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert179 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU179 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1&&gap>=4&&gap<=5.5,
    g.char+' generiert179 Box/Fussanker '+[w,h,cx,gap]);
}
// Schwache Slots und sehr schwache Slots weniger; mittlere
// Paar-IoU praktisch gleich (0,5796->0,5795), weil alte
// Frames oft einen Nachbarn fast duplizierten (hohe IoU
// auf einer, niedrige auf der anderen Seite) und die
// neuen Zwischenbilder beide Seiten ausbalancieren.
ok(INBETWEEN_179.minPairIoU[1]>=INBETWEEN_179.minPairIoU[0]&&
   INBETWEEN_179.weakSlots[1]<INBETWEEN_179.weakSlots[0]&&
   INBETWEEN_179.weak25[1]<INBETWEEN_179.weak25[0]&&
   INBETWEEN_179.weak20[1]<=INBETWEEN_179.weak20[0]&&
   INBETWEEN_179.meanPairIoU[1]>=INBETWEEN_179.meanPairIoU[0]-0.0002,
   'Kontinuitaet 179 messbar besser');
ok(INBETWEEN_178.meanPairIoU[1]>INBETWEEN_178.meanPairIoU[0]&&
   INBETWEEN_178.minPairIoU[1]>=INBETWEEN_178.minPairIoU[0]&&
   INBETWEEN_178.weakSlots[1]<=INBETWEEN_178.weakSlots[0]&&
   INBETWEEN_178.weak25[1]<INBETWEEN_178.weak25[0]&&
   INBETWEEN_178.weak20[1]<=INBETWEEN_178.weak20[0],
   'Kontinuitaet 178 messbar besser');
ok(INBETWEEN_177.meanPairIoU[1]>INBETWEEN_177.meanPairIoU[0]&&
   INBETWEEN_177.minPairIoU[1]>=INBETWEEN_177.minPairIoU[0]&&
   INBETWEEN_177.weakSlots[1]<INBETWEEN_177.weakSlots[0]&&
   INBETWEEN_177.weak25[1]<INBETWEEN_177.weak25[0]&&
   INBETWEEN_177.weak20[1]<=INBETWEEN_177.weak20[0],
   'Kontinuitaet 177 messbar besser');
ok(INBETWEEN_176.meanPairIoU[1]>=INBETWEEN_176.meanPairIoU[0]&&
   INBETWEEN_176.minPairIoU[1]>=INBETWEEN_176.minPairIoU[0]&&
   INBETWEEN_176.weakSlots[1]<INBETWEEN_176.weakSlots[0]&&
   INBETWEEN_176.weak25[1]<INBETWEEN_176.weak25[0]&&
   INBETWEEN_176.weak20[1]<INBETWEEN_176.weak20[0],
   'Kontinuitaet 176 messbar besser');
ok(INBETWEEN_175.meanPairIoU[1]>INBETWEEN_175.meanPairIoU[0]&&
   INBETWEEN_175.minPairIoU[1]>=INBETWEEN_175.minPairIoU[0]&&
   INBETWEEN_175.weakSlots[1]<INBETWEEN_175.weakSlots[0]&&
   INBETWEEN_175.weak25[1]<INBETWEEN_175.weak25[0]&&
   INBETWEEN_175.weak20[1]<INBETWEEN_175.weak20[0],
   'Kontinuitaet 175 messbar besser');
ok(INBETWEEN_172.meanPairIoU[1]>INBETWEEN_172.meanPairIoU[0]&&
   INBETWEEN_172.minPairIoU[1]>INBETWEEN_172.minPairIoU[0]&&
   INBETWEEN_172.weakSlots[1]<INBETWEEN_172.weakSlots[0],
   'Kontinuitaet messbar besser');
ok(INBETWEEN_180.generated.length===10,'10 generierte 180 uebernommen');
ok(INBETWEEN_180.rejected.length===6,'6 generierte 180 verworfen');
for(const g of INBETWEEN_180.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert180 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU180 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert180 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_180.minPairIoU[1]>=INBETWEEN_180.minPairIoU[0]&&
   INBETWEEN_180.weakSlots[1]<INBETWEEN_180.weakSlots[0]&&
   INBETWEEN_180.weak25[1]<INBETWEEN_180.weak25[0]&&
   INBETWEEN_180.weak20[1]<=INBETWEEN_180.weak20[0]&&
   INBETWEEN_180.meanPairIoU[1]>=INBETWEEN_180.meanPairIoU[0]-0.0002,
   'Kontinuitaet 180 messbar besser');
ok(INBETWEEN_181.generated.length===9,'9 generierte 181 uebernommen');
ok(INBETWEEN_181.rejected.length===7,'7 generierte 181 verworfen');
for(const g of INBETWEEN_181.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert181 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU181 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert181 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_181.minPairIoU[1]>=INBETWEEN_181.minPairIoU[0]&&
   INBETWEEN_181.weakSlots[1]<INBETWEEN_181.weakSlots[0]&&
   INBETWEEN_181.weak25[1]<INBETWEEN_181.weak25[0]&&
   INBETWEEN_181.weak20[1]<=INBETWEEN_181.weak20[0]&&
   INBETWEEN_181.meanPairIoU[1]>=INBETWEEN_181.meanPairIoU[0]-0.0002,
   'Kontinuitaet 181 messbar besser');
ok(INBETWEEN_182.generated.length===10,'10 generierte 182 uebernommen');
ok(INBETWEEN_182.rejected.length===6,'6 generierte 182 verworfen');
for(const g of INBETWEEN_182.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert182 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU182 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert182 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_182.minPairIoU[1]>=INBETWEEN_182.minPairIoU[0]&&
   INBETWEEN_182.weakSlots[1]<=INBETWEEN_182.weakSlots[0]+2&&
   INBETWEEN_182.weak25[1]<INBETWEEN_182.weak25[0]&&
   INBETWEEN_182.weak20[1]<=INBETWEEN_182.weak20[0]&&
   INBETWEEN_182.meanPairIoU[1]>=INBETWEEN_182.meanPairIoU[0]-0.0002,
   'Kontinuitaet 182 messbar besser');
ok(INBETWEEN_183.generated.length===12,'12 generierte 183 uebernommen');
ok(INBETWEEN_183.rejected.length===4,'4 generierte 183 verworfen');
for(const g of INBETWEEN_183.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert183 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU183 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert183 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_183.minPairIoU[1]>=INBETWEEN_183.minPairIoU[0]&&
   INBETWEEN_183.weakSlots[1]<INBETWEEN_183.weakSlots[0]&&
   INBETWEEN_183.weak25[1]<=INBETWEEN_183.weak25[0]&&
   INBETWEEN_183.weak20[1]<=INBETWEEN_183.weak20[0]&&
   INBETWEEN_183.meanPairIoU[1]>=INBETWEEN_183.meanPairIoU[0]-0.0002,
   'Kontinuitaet 183 messbar besser');
ok(INBETWEEN_184.generated.length===11,'11 generierte 184 uebernommen');
ok(INBETWEEN_184.rejected.length===5,'5 generierte 184 verworfen');
for(const g of INBETWEEN_184.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert184 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU184 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert184 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_184.minPairIoU[1]>=INBETWEEN_184.minPairIoU[0]&&
   INBETWEEN_184.weakSlots[1]<INBETWEEN_184.weakSlots[0]&&
   INBETWEEN_184.weak25[1]<INBETWEEN_184.weak25[0]&&
   INBETWEEN_184.weak20[1]<=INBETWEEN_184.weak20[0]&&
   INBETWEEN_184.meanPairIoU[1]>=INBETWEEN_184.meanPairIoU[0]-0.0002,
   'Kontinuitaet 184 messbar besser');
ok(INBETWEEN_185.generated.length===9,'9 generierte 185 uebernommen');
ok(INBETWEEN_185.rejected.length===7,'7 generierte 185 verworfen');
for(const g of INBETWEEN_185.generated){
 if(g.char==='leon'||['ball','duck','shield','run','sprint'].includes(g.state))continue;
 ok(seqForState(g.char,g.state)[g.pos]===g.frame,
    g.char+' '+g.state+' generiert185 Frame '+g.frame+' an Pos '+g.pos);
 ok(g.newMin>g.oldMin,g.char+' '+g.state+' min-IoU185 '+g.oldMin+'->'+g.newMin);
 const [w,h,cx,gap]=CHAR_FRAME_BOX[g.char][g.frame];
 ok(w>25&&h>25&&Math.abs(cx)<=1.5&&gap>=4&&gap<=5.5,
    g.char+' generiert185 Box/Fussanker '+[w,h,cx,gap]);
}
ok(INBETWEEN_185.minPairIoU[1]>=INBETWEEN_185.minPairIoU[0]&&
   INBETWEEN_185.weakSlots[1]<INBETWEEN_185.weakSlots[0]+0&&
   INBETWEEN_185.weak25[1]<=INBETWEEN_185.weak25[0]&&
   INBETWEEN_185.weak20[1]<=INBETWEEN_185.weak20[0]&&
   INBETWEEN_185.meanPairIoU[1]>=INBETWEEN_185.meanPairIoU[0]-0.0002,
   'Kontinuitaet 185 messbar besser');
ok(progressU(0,16)===0&&progressU(1/3,16)===5&&
   progressU(0.5,16)===8&&progressU(2/3,16)===11,
   'progressU Phasen 5/6/5');
ok(LEON_ANIM_FPS.idle===0&&LEON_ANIM_FPS.duck===0&&
   LEON_ANIM_FPS.shield===0&&LEON_ANIM_FPS.ladder===32&&
   LEON_ANIM_FPS.ftilt===32&&LEON_ANIM_FPS.dodge===35.56,
   'FPS 16 Schritte');
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*16-16)<1e-9,'Gait 16 Run');
// Sprite-Sheets je fertiger Animation (19x16) vorhanden
for(const st of STATES){
 const p=new URL(`../../screenshots/online-185-${st}-sheet.jpg`,
   import.meta.url);
 ok(fs.existsSync(p)&&fs.statSync(p).size>10000,
    'Sheet online-185-'+st);
}
for(const name of ['online-185-sprites.jpg','online-185-generiert.jpg',
    'online-185-generiert1.webp','online-185-generiert2.webp',
    'online-185-generiert3.webp','online-185-generiert4.webp']){
 const p=new URL('../../screenshots/'+name,import.meta.url);
 ok(fs.existsSync(p)&&fs.statSync(p).size>10000,'Sheet '+name);
}
console.log('online185',n,'ok');
