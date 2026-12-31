import assert from 'node:assert';
import {seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ["roboter", "magierin", "samurai", "wikingerin"]){
 ok(seqForState(id,'idle').length===12&&[0,2,4,6,8,10].map(i=>seqForState(id,'idle')[i]).join()=='0,1,2,3,4,5',id+' Idle');
 ok(seqForState(id,'dodge').length===12&&[0,2,4,6,8,10].map(i=>seqForState(id,'dodge')[i]).join()=='78,79,80,81,82,83',id+' Dodge 12 Schritte');
 ok(seqForState(id,'shield').length===12&&[0,4,8].map(i=>seqForState(id,'shield')[i]).join()=='75,76,77',id+' Shield');
 ok(seqForState(id,'victory').length===12&&[0,4,8].map(i=>seqForState(id,'victory')[i]).join()=='90,91,92',id+' Victory');
}
console.log('online163',n,'ok');
