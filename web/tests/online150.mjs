import assert from 'node:assert';
import {CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
ok(CHAR_POSE_SEQ.leon.run.join()=='6,7,8,9,10,11'&&CHAR_POSE_SEQ.leon.sprint.join()=='12,13,14,15,16,17','Leon Lauf/Sprint Phasen');
ok(CHAR_POSE_SEQ.leon.launch.join()=='87,88,89','Leon Launch');
ok(CHAR_POSE_SEQ.marek.idle.join()=='0,1,2,3,4,5','Marek Idle');
ok(CHAR_POSE_SEQ.can.slide.join()=='54,55,56,57,58,59','Can Slide');
console.log('online150',n,'ok');
