import assert from 'node:assert';import fs from 'node:fs';
import {CHAR_IDS,CHAR_STATE_BOX,CHAR_STATE_ORDER,HAND_ANCHOR,handAnchorFor,modelBoxFor,frameForState} from '../src/art.js';
import {playerBodyBox,makeState} from '../src/basic.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(CHAR_IDS.length===19,'19 chars');ok(CHAR_STATE_ORDER.length===39,'39 states');
for(const id of CHAR_IDS){
 ok(CHAR_STATE_BOX[id]?.length===39,id+' statebox 39');
 for(const s of CHAR_STATE_ORDER){const b=modelBoxFor(id,s);
  ok(b.w>5&&b.w<=116.1&&b.h>5&&b.h<=116.1,id+' '+s+' box '+b.w+'x'+b.h);}
 const a=handAnchorFor(id);ok(a.dx>=10&&a.dx<=56&&a.dy>=-92&&a.dy<=-16,id+' anchor');
 ok(HAND_ANCHOR[id],id+' anchor table');
}
// pixelgenau: Hurtbox = gemessene Envelope, Fussanker unten
const st=makeState({});const pl=st.players[0];pl.charId='piratin';pl.face=1;pl.grounded=true;pl.vx=0;
const box=playerBodyBox(pl);const m=modelBoxFor('piratin','idle',frameForState('piratin','idle',0,null));
ok(Math.abs(box.w-m.w)<0.01&&Math.abs(box.y+box.h-(pl.y+pl.h))<0.01,'hurtbox=idle frame feet');
// duck oben bei y+42 (h96, duckH54)
pl.ducking=true;const db=playerBodyBox(pl);
ok(Math.abs(db.h-54)<0.01,'duck h54 '+db.h);pl.ducking=false;
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
ok(basic.includes('handAnchorFor(p.charId,'),'lasso anchor je Phase wired');
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes('CHAR_STATE_BOX[id]?.[si]'),'statebox wired');
console.log('online126-atlas',n,'ok');
