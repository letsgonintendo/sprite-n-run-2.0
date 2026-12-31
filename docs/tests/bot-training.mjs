// Leon online-130: Bots kennen alle neuen Moves, Stufe 10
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

// Training 2026-12-31: Ducken halten, Grab-Mixup, Raketen-
// Punish, legitime Input-Abstaende (Stufe 10 min. 0,10 s).
{
  const idle2 = {};
  const ground2 = s => { for (let i=0;i<60;i++) step(s,[idle2,idle2],1/120); };
  // Ducken unter Rakete und halten, bis sie ganz vorbei ist
  {
    const s=makeState('cpu',{enemyCount:0,portalPairCount:0,botLevel:10,seed:5});
    s.botLevels=[10,10]; ground2(s);
    const [foe,bot]=s.players;
    bot.x=600; bot.face=1; foe.x=950; foe.y=bot.y; foe.face=-1;
    s.sprite.active=false; s.droppedSprites=[];
    s.projectiles=[{kind:'missile',owner:0,x:bot.x+150,y:bot.y+30,
      vx:-620,r:9,w:36,h:16,life:1}];
    let inp=botInput(s,1/120,1);
    ok(inp.down,'Stufe 10 duckt unter Rakete');
    // Rakete an der Koerpermitte vorbei, noch in der Box:
    // Bot darf nicht aufstehen (alter Fehler: Treffer).
    s.projectiles[0].x=bot.x+8;
    inp=botInput(s,1/120,1);
    ok(inp.down,'Ducken gehalten bis Rakete ganz vorbei');
    s.projectiles=[];
    inp=botInput(s,1/120,1);
    ok(!inp.down,'Nach Rakete wieder aufstehen');
  }
  // Grab-Mixup nur in echter Reichweite, Gegner offen
  {
    const s=makeState('cpu',{enemyCount:0,portalPairCount:0,botLevel:10,seed:6});
    s.botLevels=[10,10]; ground2(s);
    const [foe,bot]=s.players;
    bot.x=600; bot.face=1; foe.x=705; foe.y=bot.y; foe.face=-1;
    foe.shielding=false; foe.attackT=0;
    s.sprite.active=false; s.droppedSprites=[]; s.projectiles=[];
    let grabbed=false;
    for (let i=0;i<240 && !grabbed;i++) {
      bot._botGrabCd=0; bot.attackCd=0; bot.attackT=0; s.t+=1/120; bot._botLastPressT=-Infinity;
      const inp=botInput(s,1/120,1);
      if (inp.grabPressed) grabbed=true;
    }
    ok(grabbed,'Stufe 10 Grab-Mixup in Reichweite');
  }
  // Raketen-Punish gegen ladenden Gegner auf Distanz
  {
    const s=makeState('cpu',{enemyCount:0,portalPairCount:0,botLevel:10,seed:7});
    s.botLevels=[10,10]; ground2(s);
    const [foe,bot]=s.players;
    bot.x=400; bot.face=1; foe.x=820; foe.y=bot.y; foe.face=-1;
    foe.charging=true; foe.shielding=false;
    s.sprite.active=false; s.droppedSprites=[]; s.projectiles=[];
    let fired=false;
    for (let i=0;i<240 && !fired;i++) {
      bot.attackCd=0; bot.attackT=0; bot.missileCd=0; bot.charging=false; s.t+=1/120; bot._botLastPressT=-Infinity;
      const inp=botInput(s,1/120,1);
      if (inp.specialPressed && inp.right) fired=true;
    }
    ok(fired,'Stufe 10 Raketen-Punish gegen Laden');
  }
  // Legitime Inputs: Press-Abstand Stufe 10 nie unter 0,10 s,
  // neue Moves (Atlanten/Hitboxen online-118..122) im Einsatz
  {
    const s=makeState('cpu',{enemyCount:0,portalPairCount:0,seed:9});
    s.botLevels=[10,9];
    const kinds=new Set(); let last='',lastPress=-9,minGap=Infinity;
    for (let i=0;i<25*120 && !s.over;i++) {
      const inp=botInput(s,1/120,0);
      const press=inp.jumpPressed||inp.quickPressed||inp.specialPressed||
        inp.shieldPressed||inp.grabPressed||inp.poundPressed||
        inp.sprintPressed||inp.cstickLeft||inp.cstickRight||
        inp.cstickUp||inp.cstickDown;
      if (press) { if (lastPress>-1) minGap=Math.min(minGap,s.t-lastPress);
        lastPress=s.t; }
      step(s,[inp,botInput(s,1/120,1)],1/120);
      const k=s.players[0].attackKind;
      if (k && k!==last) { kinds.add(k); last=k; }
    }
    ok(minGap>=0.099,'Stufe 10 Press-Abstand >=0,10s: '+minGap.toFixed(3));
    ok(kinds.has('grab') && (kinds.has('uppercut')||kinds.has('ftilt')),
      'Neue Moves im Match: '+[...kinds].join(','));
  }
}
// Detour-Disziplin Stufe 10 (2026-12-31 gemessen): Schwelle
// wie bisher (death-holes), aber nur 0,95 s Detour statt
// 1,25 s - sonst frisst Anti-Stuck das Sprite-Rennen.
{
  const detourAfter = (lvl, stuckT) => {
    const s=makeState('cpu',{map:'grassland',seed:4,enemyCount:0,
      portalPairCount:0,botLevels:[lvl,7]});
    for(let i=0;i<60;i++)step(s,[{},{}],1/120);
    const me=s.players[0],foe=s.players[1];
    foe.x=me.x+900; foe.y=me.y;
    s.sprite.active=true; s.sprite.x=me.x+1000; s.sprite.y=me.y;
    me._botStuckT=stuckT; me._botDetourCd=0; me._botDetourT=0;
    me._botSampleT=0; me.attackT=0; me.charging=false;
    botInput(s,1/120,0);
    return me._botDetourT || 0;
  };
  const d10=detourAfter(10,0.5);
  ok(d10>0.85&&d10<=0.95,'Stufe 10 Detour 0,95 s: '+d10.toFixed(2));
  ok(detourAfter(9,1.0)>1.0,'Stufe 9 Detour unveraendert lang');
}
console.log('bot-training',n,'ok');
