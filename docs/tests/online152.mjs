import assert from 'node:assert';
import {CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['cowboy','waldlaeuferin','piratin','ritter'])
 ok(CHAR_POSE_SEQ[id].run.join()=='6,7,8,9,10,11',id+' Run');
ok(CHAR_POSE_SEQ.cowboy.dodge.join()=='78,79,80,81,82,83','Cowboy Dodge Rolle');
console.log('online152',n,'ok');
