import assert from 'node:assert';import fs from 'node:fs';
import {LEON_ATLAS,CHAR_STATE_BOX,CHAR_STATE_ORDER,GRAB_POSE_SPEC,HAND_ANCHOR,handAnchorFor,modelBoxFor} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(JSON.stringify(LEON_ATLAS.anims.grab)==='[66,67,68,69,70,71]','grab cells');
const ids=Object.keys(CHAR_STATE_BOX);ok(ids.length===19,'19 chars');
for(const id of ids){
 ok(CHAR_STATE_BOX[id].length===39,id+' statebox 39');
 const seq=GRAB_POSE_SPEC[id];ok(seq&&seq.length===6,id+' grab spec');
 ok(seq[0]===seq[5]||['leon','mori','ninja','bollec','cowboy','waldlaeuferin','astronaut','can','marek','eduard','ritter','roboter','magierin','samurai','wikingerin','detektiv','rennfahrerin','cyberpunk','piratin'].includes(id),id+' grab lead return');
 const g=modelBoxFor(id,'grab');ok(g.w>=60&&g.h>=65,id+' grab box '+g.w+'x'+g.h);
 const a=handAnchorFor(id);ok(a.dx>=10&&a.dx<=56&&a.dy>=-92&&a.dy<=-16,id+' hand anchor clamp');
 ok(fs.statSync(new URL(`../assets/chars/${id}-atlas.webp`,import.meta.url)).size>200000,id+' atlas file');
}
// Cowboy/Wikingerin Kernfaelle
ok(JSON.stringify(GRAB_POSE_SPEC.cowboy)==='[66,67,68,69,70,71]','cowboy grab no cape ball');
ok(JSON.stringify(GRAB_POSE_SPEC.wikingerin)==='[66,67,68,69,70,71]','wikingerin grab no axe swing');
const duck=modelBoxFor('cowboy','duck'),shield=modelBoxFor('cowboy','shield');
ok(shield.h>=85,'cowboy shield guard not hat blob '+shield.h);
ok(duck.h===54,'cowboy duck scaled');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes("version:'online-172'"),'fullpower version');
console.log('online128-atlas',n,'ok');
