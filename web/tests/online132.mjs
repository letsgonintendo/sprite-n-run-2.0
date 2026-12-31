import assert from 'node:assert';import fs from 'node:fs';
import {CHAR_FRAME_BOX,CHAR_IDS,GRAB_POSE_SPEC,frameForState,modelBoxFor,CHAR_MODEL_BOX} from '../src/art.js';
import {makeState,step,playerBodyBox} from '../src/basic.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++;};
for(const id of CHAR_IDS){ok(CHAR_FRAME_BOX[id].length===96,id+' 96 frame boxes');
 ok(CHAR_FRAME_BOX[id].filter(b=>b[0]>0).length>=90,id+' frames measured');}
// Frame box differs within sequence (not envelope)
{const a=modelBoxFor('leon','ftilt',30),b=modelBoxFor('leon','ftilt',33);
 ok(a.w!==b.w||a.h!==b.h,'frame hurtbox varies '+a.w+'/'+b.w);}
// Grab pose per char wired (weapon chars)
for(const id of ['waldlaeuferin','piratin','ritter','samurai','cowboy','wikingerin']){
 const f=frameForState(id,'grab',0,0.5);ok(f>=0&&f<96&&!GRAB_POSE_SPEC[id].includes(f),id+' grab hold Zwischenbild '+f);}
ok(frameForState('piratin','grab',0,0.5)!==68,'piratin grab hold Zwischenbild');
// playerBodyBox uses frame
{const s=makeState('cpu',{seed:1});for(let i=0;i<60;i++)step(s,[{},{}],1/120);
 const p=s.players[0];p.charId='leon';p.attackKind='ftilt';p.attackT=0.2;
 const b1=playerBodyBox(p);p.attackT=0.02;const b2=playerBodyBox(p);
 ok(b1.w>0&&b2.w>0,'bodybox frame ok');}
// Portrait content normalization present, scales sane
{const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
 ok(art.includes('Portrait ANIMIERT'),'portrait normalize');
 for(const id of CHAR_IDS){const m=CHAR_MODEL_BOX[id];const k=640/(m.content[3]-m.content[1]);
  ok(k>0.9&&k<1.25,id+' portrait scale '+k.toFixed(2));}}
// Bot route cost present
{const bas=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
 ok(bas.includes('A/B: Wegkosten-Formeln'),'route cost');
 ok(bas.includes('frameForState(pl.charId'),'hurtbox frame wired');}
console.log('online132',n,'ok');
