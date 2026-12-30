// Sprite-Lasso (Leon 2026-12-29 21:57): Greifen sammelt
// Sprites mit doppelt langer Peitsche, umwickelt + heranziehen
// auch Luft, erst an eigener Hitbox gutgeschrieben, stehlbar.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, GRAB_VARIANTS, grabReach,
  SPRITE_LASSO_SPEC, spriteLassoReach, findSpriteLassoTarget,
  opponentInGrabReach, botInput } from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const grab={...idle,grab:true,grabPressed:true};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,i0,k,i1=idle)=>{for(let i=0;i<k;i++)step(s,[i0,i1],DT);};
ok(SPRITE_LASSO_SPEC.reachFactor===2,'Lasso doppelt so lang');
ok(spriteLassoReach({grabKind:'stand'})===GRAB_VARIANTS.stand.reach*2,
  'Stand-Lasso 312');
ok(spriteLassoReach({grabKind:'air'})===GRAB_VARIANTS.air.reach*2,
  'Luft-Lasso 336');

function setup(spriteDx=260, foeDx=900, air=false){
  const s=makeState('2p',{enemyCount:0}), p=s.players[0], foe=s.players[1];
  run(s,idle,40);
  p.x=400; p.face=1; p.vx=p.vy=0; p.attackT=0; p.attackCd=0; p.recoveryT=0;
  foe.x=p.x+foeDx; foe.face=-1; foe.vx=foe.vy=0;
  if(air){ p.y=420; p.grounded=false; foe.y=420; foe.grounded=false; }
  s.sprite.active=true; s.sprite.x=p.x+p.w/2+spriteDx;
  s.sprite.y=p.y+p.h/2; s.sprite.r=26; s.sprite.lassoBy=-1;
  s.droppedSprites=[];
  return {s,p,foe};
}
// Boden: doppelte Reichweite, umwickeln, ziehen, erst Hitbox zählt
{
  const {s,p,foe}=setup(260);
  ok(findSpriteLassoTarget(s,p,'stand')?.kind==='sprite',
    'Sprite in doppelter Reichweite gefunden');
  ok(!opponentInGrabReach(s,p,'stand'),'kein Gegner normal nah');
  step(s,[grab,idle],DT);
  ok(p.spriteLassoMode&&p.attackKind==='grab','Lasso-Modus startet');
  let latched=false;
  for(let i=0;i<60&&!latched;i++){step(s,[idle,idle],DT);
    latched=p.lassoPulling;}
  ok(latched&&s.sprite.lassoWrapped&&s.sprite.lassoBy===0,
    'Sprite umwickelt + straff');
  ok(p.sprites===0&&s.sprite.active,'noch nicht gutgeschrieben');
  const x0=s.sprite.x; run(s,idle,12);
  ok(s.sprite.x<x0,'Sprite wird herangezogen');
  for(let i=0;i<180&&p.sprites===0;i++)step(s,[idle,idle],DT);
  ok(p.sprites===1&&!s.sprite.active&&!p.lassoPulling,
    'erst an Hitbox gutgeschrieben');
}
// Zu weit / hinter mir: kein Lasso
{
  const {s,p}=setup(380);
  ok(!findSpriteLassoTarget(s,p,'stand'),'zu weit kein Lasso');
  const t=setup(-260);
  ok(!findSpriteLassoTarget(t.s,t.p,'stand'),'hinter mir kein Lasso');
}
// Gegner in normaler Reichweite hat Vorrang
{
  const {s,p,foe}=setup(260,120);
  ok(opponentInGrabReach(s,p,'stand'),'Gegner normal nah');
  step(s,[grab,idle],DT);
  ok(!p.spriteLassoMode,'normaler Grab statt Lasso');
  for(let i=0;i<60&&!p.holding;i++)step(s,[idle,idle],DT);
  ok(p.holding&&foe.heldBy===0,'Gegner gegrabbt');
}
// Gegner jenseits normaler, innerhalb Lasso-Distanz, aber
// NICHT in der Lasso-Linie: nicht gegrabbt (online-111 Prio 1
// gilt nur, wenn er zwischen den Wurf springt/in der Linie ist)
{
  const {s,p,foe}=setup(300,230); foe.y-=150;
  step(s,[grab,idle],DT); run(s,idle,50);
  ok(!p.holding&&foe.heldBy<0,'Lasso-Reichweite grabbt keinen Gegner');
}
// Luft: heranziehen an mich, auch schwebend
{
  const {s,p}=setup(280,900,true);
  step(s,[grab,idle],DT);
  ok(p.spriteLassoMode&&p.grabKind==='air','Luft-Lasso startet');
  for(let i=0;i<60&&!p.lassoPulling;i++)step(s,[idle,idle],DT);
  ok(p.lassoPulling&&s.sprite.lassoWrapped,'Luft umwickelt');
  p.y=380; p.vy=0; // Besitzer bewegt sich, Sprite folgt zu ihm
  for(let i=0;i<240&&p.sprites===0;i++){p.vy=0;step(s,[idle,idle],DT);}
  ok(p.sprites===1,'Luft-Sprite an Hitbox gutgeschrieben');
}
// Stehlen: anderer berührt vor Erreichen
{
  const {s,p,foe}=setup(290);
  step(s,[grab,idle],DT);
  for(let i=0;i<60&&!p.lassoPulling;i++)step(s,[idle,idle],DT);
  ok(p.lassoPulling&&p.sprites===0,'Zug läuft, noch nicht meine');
  foe.x=s.sprite.x-foe.w/2; foe.y=s.sprite.y-foe.h/2;
  foe.vx=foe.vy=0; foe.grounded=false;
  step(s,[idle,idle],DT);
  ok(foe.sprites===1&&p.sprites===0&&!p.lassoPulling,
    'Gegner stiehlt aus Lasso');
  ok(s.message.includes('stiehlt'),'Stehl-Meldung');
}
// Gedroppte Sprite ebenfalls
{
  const {s,p,foe}=setup(900);
  s.sprite.active=false;
  s.droppedSprites=[{x:p.x+p.w/2+250,y:p.y+p.h/2,vx:0,vy:0,r:26,
    age:1,id:7,lassoBy:-1,lassoWrapped:false}];
  step(s,[grab,idle],DT);
  ok(p.spriteLassoMode&&p.lassoTargetKind==='dropped','Drop-Lasso');
  for(let i=0;i<240&&p.sprites===0;i++)step(s,[idle,idle],DT);
  ok(p.sprites===1,'gedroppte Sprite herangezogen + gutgeschrieben');
}
// Bot nutzt Lasso legitim, Checksum sieht Zustand
{
  const s=makeState('cpu',{enemyCount:0,botLevel:7});
  run(s,idle,40);
  const bot=s.players[1], foe=s.players[0];
  bot.x=400; bot.face=1; bot.vx=bot.vy=0; bot.attackT=0; bot.attackCd=0;
  foe.x=1200; foe.y=bot.y;
  s.sprite.active=true; s.sprite.x=bot.x+bot.w/2+260;
  s.sprite.y=bot.y+bot.h/2; s.sprite.r=26; s.sprite.lassoBy=-1;
  s.droppedSprites=[];
  // Echte Frames steppen (online-111): botInput in
  // eingefrorener Zeit friert auch das Input-Gate
  // (online-100, Press fruehestens alle 0,10 s) ein - der
  // erste Sprint-Press sperrte den Lasso-Press fuer immer.
  // Im Spiel laeuft die Zeit; so auch hier, inkl. Nachweis,
  // dass Lasso-Modus/Zug wirklich laufen und sammeln.
  let pressed=false, lassoMode=false, pulling=false;
  for(let i=0;i<360&&bot.sprites===0;i++){
    const inp=botInput(s,DT,1);
    if(inp.grabPressed&&!pressed){
      pressed=true;
      ok(inp.grab,'Bot drückt Greifen für Lasso');
    }
    step(s,[idle,inp],DT);
    lassoMode ||= bot.spriteLassoMode;
    pulling ||= bot.lassoPulling;
  }
  ok(pressed,'Bot nutzt Sprite-Lasso');
  ok(lassoMode&&pulling,'Bot-Lasso umwickelt + zieht heran');
  ok(bot.sprites===1,'Bot sammelt Sprite per Lasso');
  const a=stateChecksum(s); s.sprite.lassoBy=1;
  ok(stateChecksum(s)!==a,'Checksum sieht Lasso-Besitzer');
}
// Verdrahtung Animation/Hilfe
{
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(basic.includes('Sprite eingewickelt – heranziehen')&&
     basic.includes('wrapSprite')&&basic.includes('Sprite-Lasso (doppelt so lang, magnetisch)'),
     'Animation/Meldung verdrahtet');
  ok(html.includes('Sprite-Lasso')&&html.includes('stehlen')&&
     html.includes('erst, wenn sie deine Hitbox erreicht'),
     'Hilfe erklärt Lasso + Stehlen');
}
console.log(`sprite-lasso: ${n} ok`);
