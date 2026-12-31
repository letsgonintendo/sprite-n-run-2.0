import assert from 'node:assert';import fs from 'node:fs';
import {LEON_ATLAS,CHAR_STATE_BOX,modelBoxFor} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(JSON.stringify(LEON_ATLAS.anims.upwhirl)==='[78,79,80,81,82,83]','upwhirl rotation frames');
ok(JSON.stringify(LEON_ATLAS.anims.sidewhirl)==='[83,82,81,80,79,78]','sidewhirl reverse rotation');
ok(JSON.stringify(LEON_ATLAS.anims.neutralkick)==='[48,49,50,51,52,53]','neutralkick keeps kick frames');
// Leon scale: whirl/grab/ftilt envelopes no longer tiny
for(const s of ['upwhirl','sidewhirl','grab','ftilt','charge','slide','pound']){
 const b=modelBoxFor('leon',s);ok(b.w>=50&&b.h>=(s==='slide'?30:s==='pound'?84:90),'leon '+s+' scale '+b.w+'x'+b.h);}
ok(CHAR_STATE_BOX.leon.length===39,'leon statebox');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes("version:'online-156'"),'fullpower version');
console.log('online127-atlas',n,'ok');
