import assert from 'node:assert';
import {seqForState,CHAR_LEON_LEVEL_START} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['leon','mori','can','marek'])
 for(const [st,seq] of [['ftilt','30,31,32,33,34,35'],['uppercut','36,37,38,39,40,41'],['upswing','42,43,44,45,46,47'],['pound','60,61,62,63,64,65']]){
  const got=seqForState(id,st);
  // online-200: Angriffe 16 Schritte, Key-Frames an 0,3,5,9,11,14
  const L=CHAR_LEON_LEVEL_START[id];const exp=id==='leon'?({ftilt:'110,30,111,32,33,35',uppercut:'108,36,109,38,40,41',upswing:'42,43,112,44,45,47'}[st]||seq):({ftilt:`${L+6},30,${L+7},32,33,35`,uppercut:`${L+4},36,${L+5},38,40,41`,upswing:`42,43,${L+8},44,45,47`}[st]||seq); ok(got.length===16&&(st==='pound'?[0,3,5,8,11,13]:[0,3,5,9,11,14]).map(i=>got[i]).join()==exp,id+' '+st+' '+got);}
console.log('online155',n,'ok');
