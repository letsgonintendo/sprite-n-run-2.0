import assert from 'node:assert';import fs from 'node:fs';
import {LEON_ATLAS,CHAR_STATE_BOX,modelBoxFor} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(JSON.stringify(LEON_ATLAS.anims.upwhirl)==='[0,0,0,0,0,0]','Bohrer-Spin gerade Pose statt Ball');
ok(JSON.stringify(LEON_ATLAS.anims.sidewhirl)==='[0,0,0,0,0,0]','Bohrer-Spin Seite gerade Pose');
ok(JSON.stringify(LEON_ATLAS.anims.neutralkick)==='[48,49,50,51,52,53]','neutralkick keeps kick frames');
// Leon scale: whirl/grab/ftilt envelopes no longer tiny
for(const s of ['upwhirl','sidewhirl','grab','ftilt','charge','slide','pound']){
 const b=modelBoxFor('leon',s);ok(b.w>=50&&b.h>=(s==='slide'?30:s==='pound'?84:90),'leon '+s+' scale '+b.w+'x'+b.h);}
ok(CHAR_STATE_BOX.leon.length===39,'leon statebox');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes("version:'online-193'"),'fullpower version');
console.log('online127-atlas',n,'ok');
