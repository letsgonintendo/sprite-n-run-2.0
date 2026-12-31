import assert from 'node:assert';
import {GRAB_POSE_SPEC,CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['roboter','magierin','samurai','wikingerin']){
 ok(GRAB_POSE_SPEC[id].join()=='66,67,68,69,70,71',id+' Grab');
 ok(CHAR_POSE_SEQ[id].neutralkick.join()=='48,49,50,51,52,53',id+' Kick');
 ok(CHAR_POSE_SEQ[id].charge.join()=='24,25,26,27,28,29',id+' Charge');}
console.log('online148',n,'ok');
