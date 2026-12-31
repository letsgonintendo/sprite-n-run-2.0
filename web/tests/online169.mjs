import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,STATE_INBETWEEN,CHAR_FRAME_BOX,CHAR_STATE_BOX,
  CHAR_STATE_ORDER,LEON_ANIM_FPS,handAnchorFor}
  from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-185','Version');
// Rest-States 16 Schritte, Key-Frames an fester Position,
// keine Duplikate, Hitbox=Frame, Envelope neu gemessen.
const KEYS={idle:[[0,3,5,8,11,13],[0,1,2,3,4,5]],
 duck:[[0,5,11],[72,73,74]],shield:[[0,5,11],[75,76,77]],
 victory:[[0,5,11],[90,91,92]],drink:[[0,5,11],[93,94,95]],
 hurt:[[0,5,11,15],[84,85,86,0]],wall:[[0,15],[18,19]],
 ball:[[0,1,5,8,12],[78,79,80,81,82]],
 screw:[[0,1,5,8,12],[78,79,80,81,82]]};
for(const id of CHAR_IDS){
 for(const [st,[pos,keys]] of Object.entries(KEYS)){
  const seq=seqForState(id,st);
  ok(seq.length===16,id+' '+st+' 16 Schritte '+seq);
  ok(new Set(seq).size===16,id+' '+st+' keine Duplikate '+seq);
  if(!(st==='duck'&&seq[5]!==73)) // 2-Key-Duck (Fragment raus)
   ok(pos.map(i=>seq[i]).join()===keys.join(),
      id+' '+st+' Key-Frames '+seq);
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>25,id+' '+st+fr+' Hitbox=Frame');
  if(st!=='ball'&&st!=='screw'){ // Spezialform Fussball
   const si=CHAR_STATE_ORDER.indexOf(st);
   const fb=seq.map(f=>CHAR_FRAME_BOX[id][f]);
   ok(CHAR_STATE_BOX[id][si][0]===Math.max(...fb.map(b=>b[0]))&&
      CHAR_STATE_BOX[id][si][1]===Math.max(...fb.map(b=>b[1])),
      id+' '+st+' Envelope '+CHAR_STATE_BOX[id][si]);
  }
 }
 // Ladder = Run-16-Schritt, Ball/Screw ohne Stand-Frame 83
 ok(seqForState(id,'ladder').join()===seqForState(id,'run').join(),
    id+' Ladder=Run 16 Schritte');
 ok(!seqForState(id,'ball').includes(83)&&
    !seqForState(id,'screw').includes(83),id+' Ball/Screw kein Stand');
 // Ball-Frame folgt Spin feiner (pi/8, 16 Schritte/Drehung)
 ok(frameForState(id,'ball',0,null,0)===78,id+' Ball Spin 0');
 ok(frameForState(id,'ball',0,null,Math.PI/8)===
    seqForState(id,'ball')[1],id+' Ball Spin pi/8');
 ok(frameForState(id,'screw',0,null,Math.PI/4)===
    seqForState(id,'screw')[2],id+' Screw Spin pi/4');
 // Zyklische States schliessen ohne Loop-Sprung/Ping-Pong
 for(const st of ['idle','duck','shield']){
  const fps=LEON_ANIM_FPS[st],seq=seqForState(id,st);
  const got=Array.from({length:16},(_,i)=>
    frameForState(id,st,i/fps+0.01));
  ok(got.join()===seq.join(),id+' '+st+' zyklisch '+got);
  ok(frameForState(id,st,16/fps+0.01)===seq[0],
     id+' '+st+' Loop schliesst');
 }
 // Hurt endet im Idle-Auslauf, Wall folgt Progress
 ok(frameForState(id,'hurt',0,0.999)===0,id+' Hurt Auslauf Idle');
 ok(frameForState(id,'wall',0,0)===18&&
    frameForState(id,'wall',0,0.999)===19,id+' Wall Progress');
 // Bohrer gerade, keine Kugel, Arme angelegt, 180 sofort
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite');
 // Lasso in Hand bleibt (Grab unveraendert)
 for(const fr of seqForState(id,'grab')){
  const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr);}
}
// Schwache Duck-Fragmente bleiben draussen, Piratin 73 neu
for(const [id,fr] of [['mori',73],['bollec',73],['ritter',74],
    ['samurai',74]])
 ok(!seqForState(id,'duck').includes(fr),id+' Duck'+fr+' Fragment raus');
ok(seqForState('piratin','duck')[5]===73,'Piratin Duck73 neu Key');
// Neu generierte Posen: Boxen gemessen, kein Zell-Cut
for(const [id,fr] of [['marek',55],['magierin',73],['cowboy',73],
    ['piratin',73],['wikingerin',58],['samurai',56],
    ['waldlaeuferin',55],['astronaut',85]]){
 const b=CHAR_FRAME_BOX[id][fr];
 ok(b[0]>40&&b[1]>45&&b[0]<=112&&b[1]<=112,
    id+' Frame'+fr+' neu '+b);
 ok(Math.abs(b[2])<=8&&b[3]>=0&&b[3]<=20,id+' Frame'+fr+' Anker '+b);
}
ok(CHAR_FRAME_BOX.marek[55][0]>CHAR_FRAME_BOX.marek[54][0],
   'Marek Slide55 dynamisch breiter als Sitzpose 54');
ok(CHAR_FRAME_BOX.magierin[73][1]>CHAR_FRAME_BOX.magierin[72][1],
   'Magierin Duck73 lesbar hoeher als Blob 72');
// FPS: Zyklusdauer erhalten
ok(LEON_ANIM_FPS.idle===12.44&&LEON_ANIM_FPS.duck===21.33&&
   LEON_ANIM_FPS.shield===19.56&&LEON_ANIM_FPS.ladder===32,'FPS 16 Schritte');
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
console.log('online169',n,'ok');
