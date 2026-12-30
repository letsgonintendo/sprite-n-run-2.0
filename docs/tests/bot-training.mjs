// Leon online-105: Bots kennen alle neuen Moves, Stufe 10
// Combo-Ketten, Infinite-Combo-Audit, keine Cheats.
import assert from 'node:assert';
import { botProfile, botComboPlan, botInfiniteComboAudit,
  makeState, step, botInput } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(!botProfile(2).uppercut && botProfile(3).uppercut,'Uppercut ab 3');
ok(!botProfile(3).spin && botProfile(4).spin,'Spin ab 4');
ok(botProfile(5).spinSteer && botProfile(5).edgeLasso,'Spin-Steuerung/Kanten-Lasso ab 5');
ok(botProfile(6).cstick,'Stick-Attacks ab 6');
ok(botProfile(3).enemyLasso && botProfile(2).respawnAware,'Gegner-Lasso/Respawn-Wissen');
ok(botProfile(10).reaction>=0.10,'Reaktion min 0,10s');
ok(botProfile(10).comboChain>botProfile(5).comboChain,'Combo-Qualitaet steigt');
ok(botComboPlan({level:10,lastKind:'uppercut',foeAir:true,foeDy:-80})==='jump-spin','Uppercut->Jump-Spin');
ok(botComboPlan({level:10,lastKind:'upwhirl',foeAir:true,foePercent:50})==='football','Spin->Football Finisher');
ok(botComboPlan({level:10,lastKind:'slide',foeDx:60})==='uppercut','Slide->Uppercut');
ok(botComboPlan({level:3,lastKind:'uppercut',foeAir:true,foeDy:-80})===null,'Stufe 3 keine Kette');
const audit=botInfiniteComboAudit();
ok(!audit.infinite && audit.minCycleDamage>=14,'Kein Infinite-Schadens-Loop');
ok(audit.exploits.includes('pound-cancel-flight'),'Exploit gemeldet statt generft');
// Respawn: Bot greift nicht in Cooldown, holt Sprite/laedt
{
  const s=makeState('cpu',{enemyCount:0,botLevel:10,seed:3});
  s.botLevels=[10,10];
  for(let i=0;i<50;i++)step(s,[{},{}],1/120);
  s.players[1].respawnWaitT=2.5; s.sprite.active=false; s.droppedSprites=[];
  const inp=botInput(s,1/120,0);
  ok(!inp.quickPressed && !inp.grabPressed,'Kein Angriff in Respawn-Cooldown');
}
// Kurzes Match Stufe 10 vs 1: neue Moves kommen vor
{
  const s=makeState('cpu',{enemyCount:0,portalPairCount:0,seed:2});
  s.botLevels=[10,1]; const kinds=new Set(); let last='';
  for(let i=0;i<30*120 && !s.over;i++){
    step(s,[botInput(s,1/120,0),botInput(s,1/120,1)],1/120);
    const k=s.players[0].attackKind;
    if(k&&k!==last){kinds.add(k);last=k;}
  }
  ok(kinds.has('uppercut')||kinds.has('grab'),'Neue Moves im Match: '+[...kinds].join(','));
  ok(s.players[0].sprites>=s.players[1].sprites,'Stufe10 nicht hinten vs 1');
}
console.log('bot-training',n,'ok');
