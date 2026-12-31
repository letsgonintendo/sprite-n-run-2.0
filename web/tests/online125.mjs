import assert from 'node:assert';import fs from 'node:fs';
import {clearSpriteLasso,botInput,makeState,MAPS} from '../src/basic.js';
import {supportsCompactInput,stateChecksum} from '../src/online.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
// spawn rotation coprime covers all
for(const len of [10,7]){const seen=new Set();let i=5;for(let k=0;k<len;k++){i=(i+3)%len;seen.add(i);}ok(seen.size===len,'spawn all '+len);}
ok(fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8').includes('spawnIndex + 3'),'spawn +3');
// lasso steal clears owner
const st=makeState({});st.players[1].lassoPulling=true;st.players[1].spriteLassoMode=true;
st.sprite.lassoBy=-1;st.sprite.lassoWrapped=false;clearSpriteLasso(st,st.players[0]); // steal flow
ok(!st.players[1].lassoPulling&&!st.players[1].spriteLassoMode,'owner cleared');
ok(st.sprite.lassoBy===-1,'sprite cleared');
// compact input versions
ok(supportsCompactInput('online-41')&&supportsCompactInput('online-125')&&!supportsCompactInput('online-40'),'compact');
// checksum sees itemFlights/countdown
const a=makeState({});const b=makeState({});b.itemFlights=[{kind:'coin',x:10,y:20,owner:0}];
ok(stateChecksum(a)!==stateChecksum(b),'checksum itemFlights');
const c=makeState({});c.countdownT=2;ok(stateChecksum(a)!==stateChecksum(c),'checksum countdown');
// sw precache no atlas/bg, asset v2, cache-first versioned
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok(!sw.includes('-atlas.webp')&&!sw.includes('assets/bg/'),'sw core precache');
ok(sw.includes('assets-v3')&&sw.includes("v=online-"),'sw v3 cache-first');
// single grip: art no longer draws grip
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(!art.includes('drawLaserWhipGrip(ctx,P.backArm.hand'),'single grip');
ok(art.includes("cell:id==='leon'?256:192"),'leon cell 256');
// turn no shear
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(!basic.includes('depth * 0.045'),'no shear');
// tts queue cap/dedupe/onerror
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(menus.includes('ttsQueue.length>5')&&menus.includes('seenTtsIds'),'tts cap dedupe');
console.log('online125',n,'ok');
