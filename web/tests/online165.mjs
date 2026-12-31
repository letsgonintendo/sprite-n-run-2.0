import assert from 'node:assert';
import fs from 'node:fs';
import {frameForState,portraitFrameFor,CHAR_IDS,ASSET_VERSION,modelBoxFor,seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(ASSET_VERSION==='online-195','Version');
// Idle online-195: nur Frame 0, keine Zuckungen
for(const id of CHAR_IDS){
  ok(seqForState(id,'idle').join()==='0',id+' Idle nur Frame 0');
  ok([0,.5,1,2,5,10].every(t=>frameForState(id,'idle',t)===0),id+' Idle immer Frame 0');
  ok([0,.5,1,2].every(t=>portraitFrameFor(id,t)===0),id+' Portrait Idle Frame 0');
}
// Bohrer bleibt gerade Pose, keine Kugel
for(const id of CHAR_IDS)
  ok(frameForState(id,'upwhirl',0,0.5)===0,id+' Bohrer gerade');
// Schwache Posen ersetzt: Boxen gemessen, Hitbox=Frame
ok(modelBoxFor('detektiv','drink',93).h>100,'Detektiv Drink93 Box');
ok(modelBoxFor('rennfahrerin','dodge',80).w>80,'Rennfahrerin Dodge80 Box');
ok(modelBoxFor('cyberpunk','idle',1).h>100,'Cyberpunk Idle1 aufrecht');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
// Lasso-Coil hinter Koerper: Coil vor drawBody-Aufruf
ok(art.indexOf('Lasso-Coil HINTER')<art.indexOf('drawBody(ctx)'),'Coil hinter Koerper');
// FX tot entfernt, BG/Sky versioniert, SW prune
ok(!art.includes('fx.webp')&&!fs.existsSync(new URL('../assets/fx.webp',import.meta.url)),'FX entfernt');
ok(art.includes("assets/sky/' + name + '.png?v=' + ASSET_VERSION"),'Sky versioniert');
ok(art.includes("assets/bg/' + kind + '.webp?v=' + ASSET_VERSION"),'BG versioniert');
ok(sw.includes('Cache-Prune')&&sw.includes('assets.delete(req)'),'SW Prune');
ok(!sw.includes('fx.webp?v='),'SW kein FX-Precache');
// Totes Rig/Live-TTS weg, Mechanik unveraendert (Atlas-only)
ok(!art.includes('drawCharacterBodyDirect')&&!art.includes('CLOTH_PHYSICS'),'Rig tot entfernt');
ok(!fs.existsSync(new URL('../src/live-tts.js',import.meta.url)),'Live-TTS entfernt');
ok(menus.includes('registerPortrait')&&menus.includes('_portraitDraws'),'Portrait-Ticker');
console.log('online165',n,'ok');
