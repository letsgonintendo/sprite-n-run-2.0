import assert from 'node:assert';
import {CHAR_IDS,seqForState,CHAR_LEON_LEVEL_START} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
// Alle 19: Kernanimationen volle eigene 6-Phasen-Folgen
const core={run:'6,7,8,9,10,11',sprint:'12,13,14,15,16,17',charge:'24,25,26,27,28,29',ftilt:'30,31,32,33,34,35',uppercut:'36,37,38,39,40,41',upswing:'42,43,44,45,46,47',neutralkick:'48,49,50,51,52,53',pound:'60,61,62,63,64,65',grab:'66,67,68,69,70,71'};
for(const id of CHAR_IDS)for(const [st,seq] of Object.entries(core)){
 const got=seqForState(id,st);
 // online-201: Angriffs-Kern 16 Schritte mit Zwischenbildern
 ok(got.length===(['run','sprint'].includes(st)?32:16)&&((id==='leon'&&st==='run')?[0,2,4,6,8,10,12,14].map(i=>got[i]).join()=='6,8,104,9,11,6,104,8':(id==='leon'&&st==='sprint')?[0,2,4,6,8,10,12,14].map(i=>got[i]).join()=='12,14,106,15,17,12,106,14':(id==='leon'&&['ftilt','uppercut','upswing','neutralkick','grab'].includes(st))?[0,3,5,8,11,13].map(i=>got[i]).join()==({ftilt:'110,30,111,111,33,33',uppercut:'108,36,109,109,40,40',upswing:'42,43,112,112,45,45',neutralkick:'48,49,113,113,51,51',grab:'66,67,115,69,70,71'}[st]):(['run','sprint'].includes(st)?[0,1,2,5,6,7].map(i=>got[i]).join()==seq:st==='grab'?got.includes(CHAR_LEON_LEVEL_START[id]+11):st==='pound'?[0,3,5,8,11,13].map(i=>got[i]).join()==seq:[0,3,5,9,11,14].map(i=>got[i]).join()==({ftilt:`${CHAR_LEON_LEVEL_START[id]+6},30,${CHAR_LEON_LEVEL_START[id]+7},32,33,35`,uppercut:`${CHAR_LEON_LEVEL_START[id]+4},36,${CHAR_LEON_LEVEL_START[id]+5},38,40,41`,upswing:`42,43,${CHAR_LEON_LEVEL_START[id]+8},44,45,47`,neutralkick:`48,49,${CHAR_LEON_LEVEL_START[id]+9},50,51,53`}[st]||seq))),id+' '+st+' '+got);}
console.log('online159',n,'ok');
