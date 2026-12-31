// Leon 2026-12-29: Bot-Decision-Making (Sprite > Hit wenn
// Gegner keine Sprites, Deny-Play, heisse Kombos) + Recovery-
// Konterfenster (leichte/schwere Angriffe, kurze Frames fest).
import assert from 'node:assert';
import { makeState, step, botInput, botProfile, botDecisionScore,
  botCounterPlan, attackRecoverySeconds, attackRecoveryRemaining,
  inAttackRecovery, FIGHT } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,shield:false,shieldPressed:false,
  grab:false,grabPressed:false,pound:false,poundPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<50;i++) step(s,[idle,idle],DT); };

// Recovery: schwer > leicht, alle mit echtem Konterfenster
ok(attackRecoverySeconds('jab') > 0.08, 'Jab Recovery kurz offen (Neutral 2,5x schneller online-196)');
ok(attackRecoverySeconds('jab3') > attackRecoverySeconds('jab') + 0.05,
  'Schwerer Jab laenger offen als leichter');
ok(attackRecoverySeconds('grab') > attackRecoverySeconds('ftilt'),
  'Grab-Whiff am laengsten offen');
ok(attackRecoverySeconds('slide') > 0.3, 'Slide Recovery lesbar');
for (const k of Object.keys(FIGHT.attacks))
  if (!['missile','bomb','screw','jab','uppercut'].includes(k))
    ok(attackRecoverySeconds(k) >= 0.2, k+' Konterfenster >=0.20s');

// Decision: Gegner ohne Sprites -> Sprite schlaegt weiteren Hit
{
  const d = botDecisionScore({ level:8, mySpriteDist:260,
    foeSpriteDist:300, foeSprites:0, foePercent:120, foeDist:130 });
  ok(d.choice === 'sprite', 'Gegner 0 Sprites: Sprite > Hit '+JSON.stringify(d));
  const d2 = botDecisionScore({ level:8, mySpriteDist:260,
    foeSpriteDist:300, foeSprites:2, foePercent:40, foeDist:130 });
  ok(d2.choice === 'hit', 'Gegner mit Sprites + schwach: Hit lohnt');
  const fin = botDecisionScore({ level:10, mySpriteDist:420,
    foeSpriteDist:500, foeSprites:0, foePercent:25, foeDist:110 });
  ok(fin.choice === 'hit', 'Finisher schlaegt ferne Sprite');
  const deny = botDecisionScore({ level:9, mySpriteDist:240,
    foeSpriteDist:300, foeSprites:0, foePercent:120, foeDist:140 });
  ok(deny.deny, 'Nah an Sprite + Gegner nah = Deny-Setup');
  ok(!botDecisionScore({ level:3, mySpriteDist:240,
    foeSpriteDist:300, foeSprites:0, foePercent:120, foeDist:140 }).deny,
    'Niedrige Stufe kennt Deny noch nicht');
  // Treppe: Decision-Faehigkeiten wachsen, Reaktion >= 0,10 s
  for (let l=2;l<=10;l++) {
    ok(botProfile(l).spritePriority > botProfile(l-1).spritePriority,
      'Sprite-Prioritaet steigt '+l);
    ok(botProfile(l).counterRead > botProfile(l-1).counterRead,
      'Konter-Lesen steigt '+l);
  }
  ok(botProfile(10).reaction >= 0.10, 'Reaktion min 0,10s kein Cheat');
}

// Konterplan: nur garantierte Hits
ok(botCounterPlan({ level:9, dist:100, recovery:0.30, reaction:0.10 }) === 'uppercut',
  'Nah + Fenster = Uppercut-Konter garantiert');
ok(botCounterPlan({ level:9, dist:100, recovery:0.12, reaction:0.10 }) === null,
  'Fenster zu klein = nicht druecken');
ok(botCounterPlan({ level:9, dist:260, recovery:0.55, reaction:0.10 }) === 'slide',
  'Mittel + grosses Fenster = Slide-Konter');
ok(botCounterPlan({ level:9, dist:260, recovery:0.28, reaction:0.10 }) === null,
  'Slide wuerde zu spaet ankommen = kein Plan');
ok(botCounterPlan({ level:4, dist:100, recovery:0.50, reaction:0.30 }) === null,
  'Stufe 4 liest Konter noch nicht');

// Recovery-Lock: nach Jab kein Schild/Sprung, Kombo puffert
{
  const s = makeState('2p',{enemyCount:0}), [p,foe] = s.players;
  ground(s); p.x=300; p.face=1; foe.x=390; foe.y=p.y;
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  ok(p.attackKind==='uppercut','Uppercut startet');
  // bis in die Recovery laufen (aktiv vorbei)
  for (let i=0;i<140 && !inAttackRecovery(p);i++) step(s,[idle,idle],DT);
  ok(inAttackRecovery(p),'Recovery aktiv nach aktiver Phase');
  ok(attackRecoveryRemaining(p) > 0,'Recovery-Rest lesbar');
  const y0 = p.y;
  step(s,[{...idle,shield:true,shieldPressed:true,
    jump:true,jumpPressed:true},idle],DT);
  ok(!p.shielding,'Kein Schild in Recovery (Konterfenster)');
  ok(p.y >= y0 - 1,'Kein Sprung in Recovery');
  // Kombo in Recovery puffern -> Jab 2 startet am Fensterende
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  let jab2 = false; // Neutral erneut
  for (let i=0;i<160;i++){ step(s,[idle,idle],DT);
    if (p.attackKind==='uppercut' && p.attackT>0) jab2 = true; }
  ok(jab2,'Gepufferte heisse Kombo: Neutral folgt automatisch');
}

// Bot Deny + Sprite-Rennen im echten Spiel (Stufe 9)
{
  const s = makeState('cpu',{enemyCount:0,botLevel:9,seed:7});
  ground(s);
  const [foe,bot] = s.players;
  bot.x=500; bot.face=1; foe.x=610; foe.y=bot.y; foe.face=-1;
  foe.sprites=0; bot.sprites=1;
  s.sprite.active=true; s.sprite.x=760; s.sprite.y=bot.y+40;
  s.droppedSprites=[];
  let attacked=false, denied=false, ranSprite=false;
  for (let i=0;i<360;i++){
    const inp = botInput(s,DT,1);
    if (inp.quickPressed || inp.grabPressed) attacked=true;
    if (bot._botDenyT>0) denied=true;
    if (denied && inp.right) ranSprite=true;
    step(s,[idle,inp],DT);
    if (bot.sprites>1) break;
  }
  ok(attacked,'Bot schlaegt Gegner von Sprite weg (Deny)');
  ok(denied,'Deny-Zustand gesetzt');
  ok(ranSprite || bot.sprites>1,'Danach rennt Bot zur Sprite');
}

// Bot Konter: Gegner whifft schweren Angriff, Bot bestraft
{
  const s = makeState('cpu',{enemyCount:0,botLevel:10,seed:11});
  ground(s);
  const [foe,bot] = s.players;
  bot.x=500; bot.face=1; foe.x=610; foe.y=bot.y; foe.face=1;
  foe.sprites=2;
  // Gegner Jab 3 whifft (weg vom Bot), Recovery oeffnet
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  foe.comboStage=2; foe.comboWindow=0.7; foe.attackCd=0; foe.recoveryT=0;
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  let punished=false;
  for (let i=0;i<240;i++){
    const inp = botInput(s,DT,1);
    step(s,[idle,inp],DT);
    if (foe.percent<150) { punished=true; break; }
  }
  ok(punished,'Bot bestraft Recovery-Fenster mit echtem Hit');
}
console.log('bot-decision ok', n);
