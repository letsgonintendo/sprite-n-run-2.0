import assert from 'node:assert';
import {seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ["roboter", "magierin", "samurai", "wikingerin"]){
 ok(seqForState(id,'idle').join()=='0,1,2,3,4,5',id+' Idle');
 ok(seqForState(id,'dodge').join()=='78,79,80,81,82,83',id+' Dodge');
 ok(seqForState(id,'shield').join()=='75,76,77',id+' Shield');
 ok(seqForState(id,'victory').join()=='90,91,92',id+' Victory');
}
console.log('online163',n,'ok');
