import assert from 'node:assert';
import {CHAR_IDS,seqForState} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
// Alle 19: Kernanimationen volle eigene 6-Phasen-Folgen
const core={run:'6,7,8,9,10,11',sprint:'12,13,14,15,16,17',charge:'24,25,26,27,28,29',ftilt:'30,31,32,33,34,35',uppercut:'36,37,38,39,40,41',upswing:'42,43,44,45,46,47',neutralkick:'48,49,50,51,52,53',pound:'60,61,62,63,64,65',grab:'66,67,68,69,70,71'};
for(const id of CHAR_IDS)for(const [st,seq] of Object.entries(core)){
 const got=seqForState(id,st);
 // online-192: Angriffs-Kern 16 Schritte mit Zwischenbildern
 ok(got.length===16&&((id==='leon'&&st==='run')?[0,2,4,6,8,10,12,14].map(i=>got[i]).join()=='6,7,8,9,10,11,96,97':(id==='leon'&&st==='sprint')?[0,2,4,6,8,10,12,14].map(i=>got[i]).join()=='12,13,14,15,16,17,98,99':(['run','sprint','pound','grab'].includes(st)?[0,3,5,8,11,13]:[0,3,5,9,11,14]).map(i=>got[i]).join()==seq),id+' '+st+' '+got);}
console.log('online159',n,'ok');
