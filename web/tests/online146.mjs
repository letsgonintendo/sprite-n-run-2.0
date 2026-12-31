import assert from 'node:assert';import fs from 'node:fs';
import {GRAB_POSE_SPEC,CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
// Alle Anzeigeorte nur aktuelle Atlas-Version, kein Rig/Standbild
ok(art.includes('onAtlasLoad')&&art.includes('preloadAllAtlases'),'Atlas-Load-Notify + Preload alle');
ok(!/drawCharacterBody\(ctx, P\) \{\s*\/\/[^\n]*\n(?:.*\n)*?\s*drawCharacterBodyDirect/.test(art.slice(art.indexOf('export function drawCharacterBody'),art.indexOf('function drawSlideBody'))),'kein Rig-Fallback im Koerper');
ok(menus.includes('preloadAllAtlases()')&&menus.includes('onAtlasLoad(done'),'Titel/Backdrop/Auswahl zeichnen bei Atlas-Load neu');
ok(menus.includes('portraitCanvas')&&!menus.includes('assets/chars/'),'Portraits nur Atlas, keine alten Bilder');
ok(basic.includes('spriteScale: 0.82'),'Mini-Gegner Atlas-Sprite');
ok(basic.includes("pose === 'win' ? 'victory'"),'Winner/Foto Atlas-Pose');
for(const id of ['astronaut','can','marek'])
 ok(GRAB_POSE_SPEC[id].join()=='66,67,68,69,70,71',id+' Grab offene Hand');
for(const id of ['astronaut','mori','marek'])
 ok(CHAR_POSE_SEQ[id].neutralkick.join()=='48,49,50,51,52,53',id+' Neutralkick');
ok(CHAR_POSE_SEQ.mori.sprint.join()=='12,13,14,15,16,17','Mori Sprint Phasen');
ok(CHAR_POSE_SEQ.can.ftilt.join()=='30,31,32,33,34,35','Can ftilt Chop');
ok(basic.includes('Lasso IN der Hand, nicht ueber der Hand'),'Lasso in Hand, Hand ueber Griff');
ok(basic.includes('Hitbox kennzeichnet den Treffer')&&basic.includes('hitbox: _hb'),'Hitbox markiert Trefferpunkt');
ok(art.includes('fxForState(state){return null;}'),'Animation Koerper, kein Effekt-Overlay');
console.log('online146',n,'ok');
