import assert from 'node:assert';
import {CHAR_POSE_SEQ,CHAR_IDS,seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['detektiv','rennfahrerin','cyberpunk']){
 ok(CHAR_POSE_SEQ[id].run.join()=='6,7,8,9,10,11',id+' Run');
 ok(CHAR_POSE_SEQ[id].sprint.join()=='12,13,14,15,16,17',id+' Sprint');
 ok(CHAR_POSE_SEQ[id].hurt.join()=='84,85,86',id+' Hurt');
 ok(CHAR_POSE_SEQ[id].launch.join()=='87,88,89',id+' Launch');
}
ok(CHAR_POSE_SEQ.roboter.ftilt.join()=='30,31,32,33,34,35','Roboter Ftilt Arm');
ok(CHAR_POSE_SEQ.roboter.dodge.join()=='78,79,80,81,82,83','Roboter Dodge Rolle');
// Alle 19: Run/Sprint/Grab/Neutralkick volle eigene Phasen
for(const id of CHAR_IDS){
 ok(seqForState(id,'run').length===(id==='leon'?32:16)&&(id==='leon'?[0,2,4,6,8,10,12,14].map(i=>seqForState(id,'run')[i]).join()=='6,8,104,9,11,6,104,8':[0,3,5,8,11,13].map(i=>seqForState(id,'run')[i]).join()=='6,7,8,9,10,11'),id+' Run eigene Bilder logisch');
 ok(seqForState(id,'sprint').length===(id==='leon'?32:16)&&(id==='leon'?[0,2,4,6,8,10,12,14].map(i=>seqForState(id,'sprint')[i]).join()=='12,14,106,15,17,12,106,14':[0,3,5,8,11,13].map(i=>seqForState(id,'sprint')[i]).join()=='12,13,14,15,16,17'),id+' Sprint eigene Bilder logisch');
}
console.log('online154',n,'ok');
