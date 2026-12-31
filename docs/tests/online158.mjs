import assert from 'node:assert';
import {seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['roboter','magierin','samurai','wikingerin'])
 for(const [st,seq] of [['ftilt','30,31,32,33,34,35'],['uppercut','36,37,38,39,40,41'],['upswing','42,43,44,45,46,47'],['pound','60,61,62,63,64,65']]){
  const got=seqForState(id,st);
  // online-170: Angriffe 12 Schritte, Key-Frames an 0,2,4,6,8,10
  ok(got.length===12&&[0,2,4,6,8,10].map(i=>got[i]).join()==seq,id+' '+st+' '+got);}
console.log('online158',n,'ok');
