import assert from 'node:assert';
import {seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ["roboter", "magierin", "samurai", "wikingerin"]){
 ok(seqForState(id,'idle').join()==='0',id+' Idle nur Frame 0 online-202');
 ok(seqForState(id,'dodge').length===16&&[0,3,5,8,11,13].map(i=>seqForState(id,'dodge')[i]).join()=='78,79,80,81,82,83',id+' Dodge 16 Schritte');
 ok(seqForState(id,'shield').length===16&&new Set(seqForState(id,'shield')).size===1,id+' Shield');
 ok(seqForState(id,'victory').length===16&&[0,5,11].map(i=>seqForState(id,'victory')[i]).join()=='90,91,92',id+' Victory');
}
console.log('online163',n,'ok');
