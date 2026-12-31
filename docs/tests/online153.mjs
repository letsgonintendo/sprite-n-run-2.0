import assert from 'node:assert';
import {CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['roboter','magierin','samurai','wikingerin']){
 ok(CHAR_POSE_SEQ[id].run.join()=='6,7,8,9,10,11',id+' Run');
 ok(CHAR_POSE_SEQ[id].sprint.join()=='12,13,14,15,16,17',id+' Sprint');
 ok(CHAR_POSE_SEQ[id].hurt.join()=='84,85,86',id+' Hurt');
 ok(CHAR_POSE_SEQ[id].launch.join()=='87,88,89',id+' Launch');
}
console.log('online153',n,'ok');
