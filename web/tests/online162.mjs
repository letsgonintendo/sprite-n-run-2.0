import assert from 'node:assert';
import {seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ["cowboy", "waldlaeuferin", "piratin", "ritter"]){
 ok(seqForState(id,'idle').length===16&&[0,3,5,8,11,13].map(i=>seqForState(id,'idle')[i]).join()=='0,1,2,3,4,5',id+' Idle');
 ok(seqForState(id,'dodge').length===16&&[0,3,5,8,11,13].map(i=>seqForState(id,'dodge')[i]).join()=='78,79,80,81,82,83',id+' Dodge 16 Schritte');
 ok(seqForState(id,'shield').length===16&&[0,5,11].map(i=>seqForState(id,'shield')[i]).join()=='75,76,77',id+' Shield');
 ok(seqForState(id,'victory').length===16&&[0,5,11].map(i=>seqForState(id,'victory')[i]).join()=='90,91,92',id+' Victory');
}
console.log('online162',n,'ok');
