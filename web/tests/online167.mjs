import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,seqForState,CHAR_IDS,ASSET_VERSION,
  modelBoxFor,ATTACK_INBETWEEN,CHAR_FRAME_BOX,handAnchorFor}
  from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-198','Version');
// Echte Zwischenbilder: Angriffe 6 Key -> 16 Schritte,
// Phasen 5/6/5, Zwischenbilder echte Atlas-Posen (nicht
// Key-Frames), Recovery-Auslauf Idle statt Loop-Sprung.
for(const id of CHAR_IDS){
 for(const st of ['ftilt','uppercut','upswing','neutralkick','charge']){
  const seq=seqForState(id,st);
  ok(seq.length===(st==='idle'||st==='ball'?1:16),id+' '+st+' Schritte '+seq);
  const ib=ATTACK_INBETWEEN[id][st];
  ok(seq.every(f=>f===0||f>=96||(f>=({ftilt:30,uppercut:36,upswing:42,neutralkick:48,charge:24}[st]??seq[0])&&f<=({ftilt:35,uppercut:41,upswing:47,neutralkick:53,charge:29}[st]??seq[14]))),id+' '+st+' nur eigene Bilder');
  ok(seq.slice(0,15).every(f=>f>=96||(f>=({ftilt:30,uppercut:36,upswing:42,neutralkick:48,charge:24}[st]??seq[0])&&f<=({ftilt:35,uppercut:41,upswing:47,neutralkick:53,charge:29}[st]??seq[14]))),id+' '+st+' keine Fremdbilder');
  ok(seq[15]===(st==='charge'?29:0),id+' '+st+' Recovery-Auslauf');
  for(const fr of seq)
   ok(modelBoxFor(id,st,fr).h>30,id+' '+st+fr+' Hitbox=Frame');
  // Phasen: Lead/Key/Follow je Progress-Drittel
  ok(seq.indexOf(frameForState(id,st,0,0.05))<=4,id+' '+st+' Lead');
  const keyF=frameForState(id,st,0,0.5);
  ok([seq[5],seq[6],seq[7],seq[8],seq[9],seq[10]].includes(keyF),id+' '+st+' Key '+keyF);
 }
 // Bohrer: keine Kugel, gerade Pose Frame 0 (Arme angelegt,
 // Beine gestreckt), 180 sofort ueber whirlVis in basic.js
 ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
 ok(frameForState(id,'sidewhirl',0,0.5)===0,id+' Bohrer Seite gerade');
 // Lasso in Hand: Anker je Grab-Phase vorn/oben
 for(let fr=66;fr<=71;fr++){const a=handAnchorFor(id,fr);
  ok(a.dx>=10&&a.dy<=-16,id+' Lasso-Hand '+fr);}
}
// Fragment-Frames bereinigt + neu zentriert/verankert:
// Can Ftilt 33/34 und Magierin Shield 76 schmaler als mit
// Nachbar-Fragment, Mitte/Fussanker fest (kein Abschneiden).
ok(CHAR_FRAME_BOX.can[33][0]<85&&Math.abs(CHAR_FRAME_BOX.can[33][2])<=1,
  'Can Ftilt33 fragmentfrei '+CHAR_FRAME_BOX.can[33]);
ok(CHAR_FRAME_BOX.can[34][0]<85,'Can Ftilt34 fragmentfrei');
ok(CHAR_FRAME_BOX.magierin[76][0]<70&&
   Math.abs(CHAR_FRAME_BOX.magierin[76][2])<=1,
  'Magierin Shield76 fragmentfrei '+CHAR_FRAME_BOX.magierin[76]);
for(const id of CHAR_IDS)for(const [w,h,cx,gap] of CHAR_FRAME_BOX[id]){
 ok(Math.abs(cx)<=8,id+' cx fest '+cx);
 ok(gap>=0&&gap<=20,id+' Fussanker '+gap);
 ok(w<=112&&h<=112,id+' kein Zell-Cut '+w+'x'+h);
}
// Cyberpunk Maske uebrige Frames + Idle-Strip neueste Sprites
const strip=fs.readFileSync(new URL('../assets/chars/idle-strip.webp',import.meta.url));
ok(strip.length>10000&&strip.subarray(0,4).toString()==='RIFF','Idle-Strip neu');
for(const id of CHAR_IDS){
 const f=fs.readFileSync(new URL(`../assets/chars/${id}-atlas.webp`,import.meta.url));
 ok(f.length>500000&&f.subarray(0,4).toString()==='RIFF',id+' Atlas Datei');
}
console.log('online167',n,'ok');
