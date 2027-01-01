import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,ATTACK_INBETWEEN,MOVE_INBETWEEN,STATE_INBETWEEN,
  CHAR_FRAME_BOX,CHAR_STATE_BOX,CHAR_STATE_ORDER,LEON_ANIM_FPS,
  handAnchorFor,gaitFrameTime} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-201','Version');
// Weniger Stop-Motion: ALLE Haupt-Animationen 16 Schritte,
// keine Duplikate, Hitbox=Frame, Envelope neu gemessen.
// Kontinuitaet: Zwischenbilder sind eigene Atlas-Posen
// desselben Charakters (Helm/Koerperteile gleich, nur
// Position/Animation aendert sich), Koerper ohne Effekte.
const STATES=['ftilt','uppercut','upswing','neutralkick','charge',
 'run','sprint','jump','fall','pound','grab','slide','dodge',
 'idle','duck','shield','victory','drink','hurt','wall','ball',
 'screw','ladder'];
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
      id+' '+st+' Envelope '+CHAR_STATE_BOX[id][si]);
  }
 }
 // Angriffe: 9 Zwischenbilder, Recovery-Auslauf Idle
 for(const st of ['ftilt','uppercut','upswing','neutralkick','charge']){
  const seq=seqForState(id,st),ib=ATTACK_INBETWEEN[id][st];
  ok(seq[15]===(st==='charge'?29:0)&&seq.slice(0,15).every(f=>f>=96||(f>=({ftilt:30,uppercut:36,upswing:42,neutralkick:48,charge:24}[st]??seq[0])&&f<=({ftilt:35,uppercut:41,upswing:47,neutralkick:53,charge:29}[st]??seq[14]))),id+' '+st+' nur eigene Bilder+Auslauf');
  ok(ib.every(f=>f>=18),id+' '+st+' kein Idle/Run-Zwischenbild '+ib);
 }
 // Bewegung/Rest: 4 neue Zwischenbilder je State (171)
 for(const st of ['run','sprint','pound','grab','slide','dodge'])
  ok(MOVE_INBETWEEN[id][st].length===10,id+' '+st+' 10 Zwischenbilder');
 for(const st of ['jump','fall'])
  ok(MOVE_INBETWEEN[id][st].length===13,id+' '+st+' 13 Zwischenbilder');
 for(const st of ['idle','shield','victory','drink','hurt','ball'])
  ok(STATE_INBETWEEN[id][st].length===({idle:10,hurt:12,ball:11}[st]??13),
     id+' '+st+' Zwischenbilder erweitert');
 // Bohrer gerade, keine Kugel, Arme angelegt, Beine
 // gestreckt, 180 sofort (whirlVis in basic.js)
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite');
 // Lasso in Hand: alle 16 Grab-Schritte
 for(const fr of seqForState(id,'grab')){
  const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr+' '+a.dx+','+a.dy);}
 ok(frameForState(id,'grab',0,0.5)===69,id+' Grab-Hold Key 69');
 // Ball/Screw ohne Stand-Frame 83, Spin pi/8
 ok(!seqForState(id,'ball').includes(83)&&
    !seqForState(id,'screw').includes(83),id+' Ball/Screw kein Stand');
 ok(frameForState(id,'ball',0,null,Math.PI/8)===78,id+' Ball kein Dreh-Frame online-201');
 // Duck-Fragmente bleiben draussen
 if(id==='mori'||id==='bollec')
  ok(!seqForState(id,'duck').includes(73),id+' Duck73 Fragment raus');
 if(id==='ritter'||id==='samurai')
  ok(!seqForState(id,'duck').includes(74),id+' Duck74 Fragment raus');
}
// Schwache Angriffs-Posen neu generiert (gleiches Design,
// kein Gesicht/Maske, keine Effekte): Tritt/Ausholen lesbar
for(const [id,fr] of [['cowboy',51],['piratin',51],['magierin',51],
    ['can',49],['eduard',49],['cyberpunk',34],['piratin',33],
    ['detektiv',52]]){
 const b=CHAR_FRAME_BOX[id][fr];
 ok(b[0]>40&&b[1]>85&&b[0]<=112&&b[1]<=112,
    id+' Frame'+fr+' neu breit/aufrecht '+b);
 ok(Math.abs(b[2])<=8&&b[3]>=0&&b[3]<=20,id+' Frame'+fr+' Anker '+b);
}
ok(CHAR_FRAME_BOX.cowboy[51][0]>CHAR_FRAME_BOX.cowboy[50][0],
   'Cowboy Kick51 Tritt breiter als Rueckenpose 50');
// FPS: Zyklusdauer erhalten, Gait 16 Schritte
ok(LEON_ANIM_FPS.idle===0&&LEON_ANIM_FPS.duck===0&&
   LEON_ANIM_FPS.shield===0&&LEON_ANIM_FPS.ladder===32,
   'FPS 16 Schritte');
ok(Math.abs(gaitFrameTime('run',Math.PI*2)*16-16)<1e-9,'Gait 16 Run');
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
console.log('online170',n,'ok');
