import assert from 'node:assert';
import {GRAB_POSE_SPEC,CHAR_POSE_SEQ,CHAR_IDS} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['detektiv','rennfahrerin','cyberpunk','piratin']){
 ok(GRAB_POSE_SPEC[id].join()=='66,67,68,69,70,71',id+' Grab');
 ok(CHAR_POSE_SEQ[id].neutralkick.join()=='48,49,50,51,52,53',id+' Kick');}
ok(CHAR_POSE_SEQ.cyberpunk.slide.join()=='54,55,56,57,58,59','Cyberpunk Slide liegend');
// Alle 19 haben jetzt echte Grab+Kick-Folgen
for(const id of CHAR_IDS)ok(GRAB_POSE_SPEC[id].join()=='66,67,68,69,70,71',id+' Grab alle 19');
console.log('online149',n,'ok');
