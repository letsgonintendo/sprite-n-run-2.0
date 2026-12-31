import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeState, collectSprite, handleKO, botProfile, botInput,
  itemBoxKind, itemAllowed, stepPlayer, step,
  ROUND_ANIM_SECONDS } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert.ok(c,m);n++;};

// Alle Match-Einstellungen kommen im State an (Leon)
const s=makeState('cpu',{map:'Grasland',spritesToWin:3,roundsToWin:2,
  lives:2,botLevel:9,coinCount:20,enemyCount:11,rouletteRate:10,
  customMoves:false,mapPreviewMode:'toggle',
  itemRules:{dose:'p1',coin:'off'}});
ok(s.spritesToWin===3 && s.roundsToWin===2 && s.livesSetting===2,'Sprites/Runden/Leben');
ok(s.players.every(p=>p.lives===2 && p.roundWins===0),'Spieler-Leben gesetzt');
ok(s.botLevel===9 && s.coins.length===20 && s.enemies.length===11,'Bot/Muenzen/Gegner');
ok(s.rouletteRate===10 && s.customMoves===false && s.mapPreviewMode==='toggle','Roulette/Custom/Preview');
ok(itemAllowed(s,'dose',0) && !itemAllowed(s,'dose',1),'Dose nur P1');
ok(!itemAllowed(s,'coin',0) && !itemAllowed(s,'coin',1),'Muenzen aus');
// Klemmen statt kaputter Werte
const c=makeState('cpu',{spritesToWin:999,lives:0,botLevel:99,enemyCount:999,coinCount:-5});
ok(c.spritesToWin===99 && c.livesSetting===1 && c.botLevel===10,'Werte geklemmt');
ok(c.enemies.length===50 && c.coins.length===0,'Gegner/Muenzen geklemmt');
// Sprites zum Sieg = Runde, Runden zum Match
const r=makeState('2p',{map:'Grasland',spritesToWin:2,roundsToWin:2,lives:3,enemyCount:4});
collectSprite(r,r.players[0]);
ok(!r.over && r.players[0].sprites===1,'1 Sprite noch kein Rundensieg');
collectSprite(r,r.players[0]);
ok(!r.over && r.round===2 && r.players[0].roundWins===1,'Rundensieg -> Runde 2');
ok(r.players.every(p=>p.sprites===0 && p.lives===3),'Runde reset: Sprites/Leben');
ok(r.enemies.length===4,'Gegner in neuer Runde wieder da');
// Punkt-Animation + Weiter-Menue vor naechster Runde (Leon)
ok(r.roundIntermission?.phase==='anim','Punkt-Animation laeuft');
for(let i=0;i<Math.ceil(ROUND_ANIM_SECONDS*120)+2;i++)
  step(r,[{},{}],1/120);
ok(r.roundIntermission?.phase==='menu','Weiter/Beenden erscheint');
step(r,[{jumpPressed:true},{}],1/120);
ok(!r.roundIntermission,'Weiter startet Runde 2');
collectSprite(r,r.players[0]); collectSprite(r,r.players[0]);
ok(r.over && r.winner===r.players[0] && r.players[0].roundWins===2,'Match-Sieg nach 2 Runden');
// Leben: K.O. kostet Leben, 0 Leben = Runde fuer Gegner
const l=makeState('2p',{map:'Grasland',spritesToWin:5,roundsToWin:2,lives:2,enemyCount:0});
l.players[1].percent=0; handleKO(l,l.players[0],l.players[1]);
ok(!l.over && l.players[1].lives===1 && l.players[1].percent>0,'K.O. -1 Leben + Respawn');
ok(l.players[0].kos===1,'K.O. gezaehlt');
l.players[1].percent=0; handleKO(l,l.players[0],l.players[1]);
ok(!l.over && l.round===2 && l.players[0].roundWins===1,'0 Leben = Rundensieg Gegner');
ok(l.players.every(p=>p.lives===2),'Leben neue Runde voll');
// Unendlich Leben
const inf=makeState('2p',{lives:100,roundsToWin:1,enemyCount:0});
inf.players[1].percent=0; handleKO(inf,inf.players[0],inf.players[1]);
ok(!inf.over && inf.players[1].lives===100,'100 = unendlich Leben');
// Gegner-K.O. kostet auch Leben
const e=makeState('cpu',{lives:1,roundsToWin:1,enemyCount:1});
e.players[0].percent=0; handleKO(e,e.enemies[0],e.players[0]);
ok(e.over && e.winner===e.players[1],'Gegner-K.O. letztes Leben = Runde weg');
// Bot-Stufe wirkt (Entscheidung/Reaktion/Faehigkeiten)
ok(botProfile(1).decision>botProfile(10).decision,'Bot 10 entscheidet schneller');
ok(botProfile(1).reaction>botProfile(10).reaction,'Bot 10 reagiert schneller');
ok(!botProfile(1).shield && botProfile(10).shield && botProfile(10).grab,'Bot-Faehigkeiten je Stufe');
const b1=makeState('cpu',{botLevel:1,enemyCount:0});
b1.players[1].grounded=true; b1.players[0].attackT=0.2;
b1.players[0].attackKind='ftilt'; b1.players[0].x=b1.players[1].x-80;
b1.players[0].face=1;
ok(botInput(b1,1/120).shield===false,'Bot Stufe 1 blockt nicht sofort');
// Roulette-Tempo wirkt
const slow={t:0.4,rouletteRate:4.5}, fast={t:0.4,rouletteRate:10};
ok(itemBoxKind(slow,0,0)!==itemBoxKind(fast,0,0) ||
   itemBoxKind({t:0.8,rouletteRate:4.5},0,0)!==itemBoxKind({t:0.8,rouletteRate:10},0,0),
   'Roulette-Tempo aendert Anzeige');
// Custom Moves an/aus
function duckJump(custom,sprint){
  const st=makeState('2p',{customMoves:custom,enemyCount:0});
  const p=st.players[0]; p.grounded=true; p.ducking=true;
  p.sprinting=sprint; p.jumpBuffer=0.1; p.face=1;
  stepPlayer(st,p,{down:true,jump:true,jumpPressed:true},1/120);
  return p;
}
ok(duckJump(true,true).lastJump==='Long Jump','Custom an: Long Jump');
ok(duckJump(true,false).lastJump==='Backflip','Custom an: Backflip');
ok(duckJump(false,true).lastJump!=='Long Jump','Custom aus: kein Long Jump');
// Verdrahtung Menues/Pause/HUD
const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const key of ['roundsToWin:selection.roundsToWin','lives:selection.lives',
  'botLevel:selection.botLevel','rouletteRate:selection.rouletteRate',
  'customMoves:selection.customMoves','mapPreviewMode:selection.mapPreviewMode',
  'itemRules:selection.itemRules','applyMatchSettings'])
  ok(menus.includes(key),'Menus verdrahtet '+key);
ok(html.includes('pauseMatchSettings') && html.includes('Spieleinstellungen'),
   'Pause Spieleinstellungen');
ok(basic.includes('applyMatchSettings') && basic.includes('Leben'),
   'Live-Anwendung + HUD Leben');
ok(!menus.includes("'Ninja-Sterne'") && !menus.includes("'Gleiter'"),
   'Keine Fake-Items im Grid');
console.log('settings-match',n,'ok');
