import assert from 'node:assert';
import {CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['bollec','eduard','astronaut','ninja'])
 ok(CHAR_POSE_SEQ[id].run.join()=='6,7,8,9,10,11',id+' Run Phasen');
ok(CHAR_POSE_SEQ.ninja.neutralkick.join()=='48,49,50,51,52,53','Ninja Kick');
console.log('online151',n,'ok');
