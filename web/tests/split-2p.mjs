// 2-Spieler-Modus (Leon): Screen vertikal halbiert, jeder
// eigener Character + eigene Kamera. Tastatur+Maus immer P1,
// erster gelisteter Controller P2, zweiter P3, dritter P4.
import assert from 'node:assert'; import fs from 'node:fs';
import { splitScreenViewports, inputAssignment,
  cameraXForPlayer, makeState, WORLD } from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

// Vertikal halbiert: links P1, rechts P2, volle Hoehe
const vps=splitScreenViewports(1280,720,'2p');
ok(vps.length===2,'zwei viewports');
ok(vps[0].x===0&&vps[0].w===640&&vps[0].h===720,'p1 linke haelfte');
ok(vps[1].x===640&&vps[1].w===640&&vps[1].h===720,'p2 rechte haelfte');
ok(vps[0].player===0&&vps[1].player===1,'viewport spieler');
ok(splitScreenViewports(1280,720,'cpu').length===1,'cpu vollbild');
ok(splitScreenViewports(1279,720,'2p')[1].w===640,'ungerade breite ohne luecke');

// Zuordnung strikt
const a0=inputAssignment(0,'2p'),a1=inputAssignment(1,'2p'),
  a2=inputAssignment(2,'2p'),a3=inputAssignment(3,'2p');
ok(a0.keyboardMouse===true&&a0.padIndex===-1,'p1 tastatur+maus, kein controller');
ok(a1.keyboardMouse===false&&a1.padIndex===0,'erster controller p2');
ok(a2.padIndex===1,'zweiter controller p3');
ok(a3.padIndex===2,'dritter controller p4');
ok(a0.touch===true&&a1.touch===false,'touch p1');
// Solo/CPU: erster Controller darf P1 steuern
ok(inputAssignment(0,'cpu').padIndex===0,'cpu controller p1');
ok(inputAssignment(0,'cpu').keyboardMouse===true,'cpu tastatur p1');

// Eigene Kamera je Character, unabhaengig voneinander
const st=makeState('2p');
const cam1=cameraXForPlayer(st.players[0],null,640);
const cam2=cameraXForPlayer(st.players[1],null,640);
ok(Math.abs((cam1+320)-(st.players[0].x+st.players[0].w/2))<1,
  'kamera p1 auf p1 character');
ok(Math.abs((cam2+320)-(st.players[1].x+st.players[1].w/2))<1,
  'kamera p2 auf p2 character');
ok(Math.abs(cam2-cam1)>WORLD.w/3,'kameras wirklich getrennt');
// P2 bewegt sich, P1-Kamera bleibt; P2-Kamera folgt
st.players[1].x+=300;
ok(cameraXForPlayer(st.players[0],cam1,640)===cam1,'p1 kamera unbewegt');
ok(cameraXForPlayer(st.players[1],cam2,640)>cam2,'p2 kamera folgt p2');

// Verdrahtung im Spiel
for(const frag of ['splitScreenViewports(canvas.width, canvas.height, state.mode)',
  'cameraForPlayer(state.players[vp.player]','ctx.clip()',
  'vertikale Trennlinie','P1 · ${pl.name} · Tastatur+Maus',
  'P2 · ${pl.name} · Controller 1',
  'const assign=inputAssignment(i,state.mode,inputMode)',
  'connectedPads()[assign.padIndex]','assign.keyboardMouse'])
  ok(basic.includes(frag),'basic '+frag);
ok(menus.includes('charName(selection.characters[0])')&&
   menus.includes('charName(selection.characters[1])'),
   'eigene character namen ins spiel');
ok(menus.includes("inputMode==='controller'?player:player===0?0:player-1"),
   'editor controller zuordnung');
ok(menus.includes("inputMode==='controller'?idx:selection.mode==='2p'?idx+1:idx"),
   'pause controller zuordnung');
ok(html.includes('Screen vertikal halbiert')&&
   html.includes('Tastatur und Maus am PC immer Spieler 1')&&
   html.includes('erste gelistete Controller ist Spieler 2'),
   'hilfe + modus zuordnung');
ok(html.includes('touch-layout-scale-1')&&sw.includes('touch-layout-scale-1')&&
   basic.includes('touch-layout-scale-1'),'cache touch-layout-scale-1');
console.log(`split-2p ${n} ok`);
