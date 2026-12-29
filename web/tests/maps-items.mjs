// Maps aus 1.0 + Sprites/Dosen/Muenzen/Item-Boxen (Leon) und
// Touch-Layout ausblenden bei Controller/Tastatur.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MAPS, setActiveMap, blockAt, UNIT,
  itemBoxKind, touchLayoutHidden, collectCoin, giveDose, hurt,
  updateEmptyCans, DOSE_SPEC, drinkPose, stepPlayer,
  inputAssignment, inputModeLabel }
  from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
const idle={left:false,right:false,jump:false,jumpPressed:false};
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

ok(MAPS.length===17,'17 Maps aus 1.0');
ok(MAPS.map(m=>m.name).includes('Cyberpunk-Stadt') &&
   MAPS.map(m=>m.name).includes('Weihnachtsmarkt'),'Map-Namen wie 1.0');
for(const m of MAPS){
  ok(m.grid.length===30 && m.grid.every(r=>r.length===m.width),m.name+' Raster 30 hoch (doppelt)');
  const flat=m.grid.join('');
  ok([...flat].filter(c=>c==='?').length>=4,m.name+' Item-Boxen');
  ok(m.coins.length>=8 && m.sprites.length>=6,m.name+' Muenzen+Sprite-Spawns');
  ok(m.coins.every(([x,y])=>m.grid[y][x]==='.') &&
     m.sprites.every(([x,y])=>m.grid[y][x]==='.'),m.name+' Collectibles nicht in Bloecken');
  // Item-Boxen: mindestens 2 freie Bloecke darunter
  for(let y=0;y<30;y++) for(let x=0;x<m.width;x++) if(m.grid[y][x]==='?'){
    let sup=30; for(let yy=y+1;yy<30;yy++) if(m.grid[yy][x]!=='.'&&m.grid[yy][x]!=='L'){sup=yy;break;}
    ok(sup-y>=3,m.name+' Item-Box Abstand '+x+','+y);
  }
  // Spawns frei (2 Reihen ueber dem Boden kein Block)
  const s=makeState('2p',{map:m.name});
  ok(s.mapName===m.name && s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)),
     m.name+' laedt mit Spawns');
  for(let i=0;i<90;i++) step(s,[idle,idle],1/120);
  ok(s.players.every(p=>p.grounded),m.name+' Spieler landen auf Boden');
}
// Gewaehlte Map wirkt wirklich (Breite/Loop/Theme)
{
  const s=makeState('cpu',{map:'Cyberpunk-Stadt',spritesToWin:3,coinCount:20});
  ok(s.map.width===76 && s.spritesToWin===3 && s.coins.length===20,
     'Map/Sprite-Ziel/Muenzen aus Auswahl');
  ok(s.sprite.active && s.sprite.r===26,'Sprite-Collectible aktiv');
}
// Sprite einsammeln + Respawn an anderer Stelle + Sieg
{
  const s=makeState('2p',{map:'Grasland',spritesToWin:2});
  const p=s.players[0];
  p.x=s.sprite.x-p.w/2; p.y=s.sprite.y-p.h/2;
  step(s,[idle,idle],1/120);
  ok(p.sprites===1 && !s.sprite.active,'Sprite eingesammelt');
  for(let i=0;i<320;i++) step(s,[idle,idle],1/120);
  ok(s.sprite.active,'naechster Sprite erscheint');
  p.x=s.sprite.x-p.w/2; p.y=s.sprite.y-p.h/2;
  step(s,[idle,idle],1/120);
  ok(s.over && s.winner===p,'Sprite-Ziel gewinnt');
}
// Muenzen: 8 = Power-Dose, Dose tankt Treffer ohne Prozent-/Sprite-Verlust
{
  const s=makeState('2p',{map:'Grasland'}), p=s.players[0], foe=s.players[1];
  p.sprites=2;
  for(let i=0;i<8;i++) collectCoin(s,p);
  ok(p.coins===0 && p.powerHits===2 && p.cans===1,'8 Muenzen = Dose');
  const hp=p.percent;
  hurt(s,foe,p,1,{x:300,y:-200});
  ok(p.percent===hp && p.sprites===2 && p.powerHits===1,'Dose tankt Treffer');
  p.invuln=0; hurt(s,foe,p,1,{x:300,y:-200});
  p.invuln=0; hurt(s,foe,p,1,{x:300,y:-200});
  ok(p.percent===hp-8 && p.sprites===1 && s.droppedSprites.length===1,
     'Treffer ohne Dose kostet Prozent und droppt sofort eine Sprite (Leon)');
}
// Dose: +15 %, gedeckelt beim Startwert (Standard 150 %), Tank bleibt
{
  const s=makeState('2p',{map:'Grasland'}), p=s.players[0], foe=s.players[1];
  p.percent=100; ok(giveDose(s,p)===15 && p.percent===115 && p.powerHits===2,
    'Dose 100 -> 115 % + Tank');
  p.percent=140; ok(giveDose(s,p)===10 && p.percent===150,
    'Dose 140 -> 150 % gedeckelt');
  ok(giveDose(s,p)===0 && p.percent===150 && p.powerHits===2,
    'Dose bei 150 % bleibt 150 %');
  p.percent=100; p.coins=7; collectCoin(s,p);
  ok(p.percent===115 && p.coins===0,'Dose aus 8 Muenzen +15 %');
  const hp=p.percent; p.invuln=0;
  hurt(s,foe,p,1,{x:300,y:-200});
  ok(p.percent===hp && p.powerHits===1,'Tank-Wirkung bleibt zusaetzlich');
  ok(html.includes('+15 %') && html.includes('Standard 150 %'),
    'Hilfe nennt +15 % und 150-%-Standard-Deckel');
}
// Trinken wie 1.0, leere Dose liegt, Tritt stunnt 0,2 s (Leon)
{
  const s=makeState('2p',{map:'Grasland'}), p=s.players[0], foe=s.players[1];
  ok(!basic.includes('🥫×'),'kein Dosen-Icon neben Name/HUD');
  p.percent=400; giveDose(s,p);
  ok(p.drinkT===DOSE_SPEC.drinkTime && s.emptyCans.length===0,
     'Trink-Animation startet');
  updateEmptyCans(s,DOSE_SPEC.drinkTime);
  ok(s.emptyCans.length===1,'leere Dose wird weggeworfen');
  const can=s.emptyCans[0];
  can.x=p.x+p.w/2+24; can.y=p.y+p.h-14; can.vx=0; can.vy=0;
  can.grounded=true; can.armed=false; can.life=5;
  p.vx=220; p.face=1;
  updateEmptyCans(s,1/120);
  ok(can.armed && can.vx>300 && can.vy<0,'seitlicher Tritt bewegt Dose');
  const hp=foe.percent;
  can.x=foe.x+foe.w/2; can.y=foe.y+foe.h-14; can.vx=430; can.vy=0;
  updateEmptyCans(s,1/120);
  ok(foe.canStunT===0.2 && foe.percent===hp && s.emptyCans.length===0,
     'getretene Dose stunnt exakt 0,2 s ohne Prozent-Schaden');
  stepPlayer(s,foe,{...idle,right:true},0.1);
  ok(foe.canStunT>0 && foe.canStunT<0.11,'Stun laeuft, keine Steuerung');
  stepPlayer(s,foe,{...idle,right:true},0.11);
  ok(foe.canStunT===0,'Stun nach 0,2 s vorbei');
  // Schild blockt den Dosen-Stun mit Glow/Shrink
  foe.shielding=true; foe.shieldAge=1; foe.invuln=0;
  const shieldHp=foe.shieldHp;
  s.emptyCans.push({x:foe.x+foe.w/2,y:foe.y+foe.h-14,w:22,h:28,
    vx:430,vy:0,life:5,rot:0,vr:0,owner:0,kickedBy:0,armed:true,grounded:false});
  updateEmptyCans(s,1/120);
  ok(foe.canStunT===0 && foe.shieldHp<shieldHp && foe.shieldGlowT>0,
     'Schild blockt Dosen-Stun mit Glow');
  // Liegen bleiben + verschwinden nach 5 s
  s.emptyCans.push({x:p.x+200,y:p.y+p.h-14,w:22,h:28,vx:0,vy:0,
    life:0.1,rot:0,vr:0,owner:0,kickedBy:-1,armed:false,grounded:true});
  updateEmptyCans(s,0.2);
  ok(s.emptyCans.length===0,'leere Dose verschwindet nach Ablauf');
  ok(DOSE_SPEC.emptyLife===5 && html.includes('stunnt einen getroffenen Gegner 0,2 s'),
     'Hilfe nennt 5 s Liegen + 0,2 s Stun');
  // Trink-Animation fuehrt der eigene Arm aus (Leon-Regel):
  // Arm unten mit Dose -> Dose am Mund, Kopf geneigt -> Wegwerfen.
  // Dose sitzt immer in der Hand, kein Overlay.
  const poseAt=prog=>drinkPose({...p,drinkT:DOSE_SPEC.drinkTime*(1-prog)});
  const down=poseAt(0), mouth=poseAt(0.55), toss=poseAt(1);
  ok(down.phase==='lift' && down.hand.y>p.y+60,'Arm startet unten mit Dose');
  ok(mouth.phase==='drink' && mouth.hand.y<p.y+30 &&
     Math.abs(mouth.hand.x-(p.x+p.w/2))<20,'Hand fuehrt Dose an den Mund');
  ok(Math.abs(mouth.headTilt)>0.3,'Kopf neigt sich beim Trinken');
  ok(toss.phase==='throw' && toss.hand.x>p.x+p.w/2+30 &&
     toss.hand.y>mouth.hand.y,'Arm wirft leere Dose nach vorne weg');
  ok([down,mouth,toss].every(q=>q.canGrip.x===q.hand.x&&q.canGrip.y===q.hand.y),
     'Dose sitzt in der Hand des Arms (kein Overlay)');
  ok(basic.includes('STEHENDE ANIMATION-REGEL') &&
     basic.includes('drinkPose(p)') &&
     !basic.includes("ctx.fillText('🥫', 0, 8)") &&
     !basic.includes('sichtbarer Grab-Schlag zur Faust'),
     'Regel im Code, kein Overlay-Arm/Dosen-Emoji, Pummel per Arm');
}
// Item-Box: Anzeige wechselt, Treffer von unten gibt Dose/Muenzen, laedt nach
{
  const s=makeState('2p',{map:'Grasland'}), p=s.players[0];
  ok(itemBoxKind({t:0},0,0)!==itemBoxKind({t:0.6},0,0),'Item-Anzeige wechselt');
  // erste Item-Box finden und von unten dagegen springen
  let box=null;
  for(let y=0;y<30&&!box;y++) for(let x=0;x<s.map.width;x++)
    if(s.map.grid[y][x]==='?'){box={x,y};break;}
  ok(!!box,'Item-Box auf Grasland');
  s.t=0; // Phase so waehlen, dass Dose gezeigt wird
  while(itemBoxKind(s,box.x,box.y)!=='dose') s.t+=0.5;
  p.percent=100;
  p.x=box.x*UNIT+6; p.y=(box.y+1)*UNIT+4; p.vy=-700; p.grounded=false;
  const cans=p.cans;
  for(let i=0;i<20&&p.cans===cans;i++) step(s,[idle,idle],1/120);
  ok(p.cans===cans+1 && p.powerHits===2 && p.percent===115,'Item-Box-Dose +15 %');
  ok(s.usedItems.has(box.x+','+box.y),'Item-Box benutzt + Nachladezeit');
}
// Plattform einseitig + Stufe hochsteigen (Physics-Anpassung)
{
  const s=makeState('2p',{map:'Grasland'}), p=s.players[0];
  // Plattform suchen, von unten durchspringen
  let plat=null;
  for(let y=3;y<12&&!plat;y++) for(let x=2;x<s.map.width-2;x++)
    if(s.map.grid[y][x]==='='&&s.map.grid[y+1][x]==='.'&&s.map.grid[y+2][x]==='.'){plat={x,y};break;}
  ok(!!plat,'Plattform gefunden');
  p.x=plat.x*UNIT+6; p.y=(plat.y+2)*UNIT; p.vy=-900; p.grounded=false;
  let passed=false;
  for(let i=0;i<100;i++){step(s,[{...idle,jump:true},idle],1/120);
    if(p.y+p.h<plat.y*UNIT) passed=true;}
  ok(passed,'Plattform von unten durchspringbar');
}
// Touch-Elemente nur fuer den Touch-Spieler (Leon): Verbundener
// Controller blendet sofort aus, Touch zeigt wieder, Tastatur/
// Maus bei erster Verwendung, 'Immer an' darf die Regel nicht
// aushebeln.
ok(touchLayoutHidden({activeDevice:'controller'}),'Controller-Spieler keine Touch-Elemente');
ok(touchLayoutHidden({activeDevice:'keyboard'}),'Tastatur-Spieler keine Touch-Elemente');
ok(!touchLayoutHidden({activeDevice:'touch'}),'Touch-Spieler sieht Elemente');
ok(touchLayoutHidden({touchVisibility:'on',activeDevice:'controller'}),
   'Immer an hebelt Leon-Regel nicht aus');
ok(touchLayoutHidden({touchVisibility:'off',activeDevice:'touch'}),'Immer aus bleibt aus');
ok(basic.includes('activeDevices')&&
   basic.includes('syncConnectedControllers({ force: true })')&&
   basic.includes("touchDeviceAfterEvent")&&
   basic.includes('touch-device-hidden'),
   'Connect-Zustand pro Spieler verdrahtet');
ok(css.includes('body.playing:not(.menu-open):not(.game-photo).touch-device-hidden .touch-layer')&&
   css.includes('body.touch-split-p1 .touch-layer'),
   'CSS blendet aus / Split nur Touch-Haelfte');
ok(!menus.includes("key:'touchVisibility'")&&
   menus.includes("touchVisibility:'auto'"),
   'Keine Touch-Sichtbarkeit-Einstellung mehr, Regel automatisch');
ok(menus.includes('map:selection.course'),'gewaehlte Map wird gestartet');
ok(html.includes('17 Maps aus Version 1')&&html.includes('Power-Dose'),
   'Hilfe Maps/Items aktuell');
ok(html.includes('bind-overlay-photo-1')&&sw.includes('bind-overlay-photo-1')&&
   sw.includes('src/maps.js?v=bind-overlay-photo-1'),'Cache-Bust bind-overlay-photo-1');
// Geraete-Modus: nur Controller (C1=P1, C2=P2) vs Tastatur+Controller
ok(inputAssignment(0,'2p','controller').padIndex===0 &&
   inputAssignment(1,'2p','controller').padIndex===1 &&
   !inputAssignment(0,'2p','controller').keyboardMouse &&
   !inputAssignment(1,'2p','controller').keyboardMouse,
   'Nur Controller: Controller 1 P1, Controller 2 P2');
ok(inputAssignment(0,'2p','keyboard-controller').keyboardMouse &&
   inputAssignment(0,'2p','keyboard-controller').padIndex===-1 &&
   inputAssignment(1,'2p','keyboard-controller').padIndex===0,
   'Tastatur+Controller: Tastatur P1, Controller 1 P2');
ok(inputModeLabel('keyboard-controller')==='Zu Controller wechseln' &&
   inputModeLabel('controller')==='Zu Tastatur wechseln',
   'Schriftzug zeigt Wechselziel');
ok(html.includes('id="inputModeToggle"')&&html.includes('Zu Controller wechseln')&&
   css.includes('.cat-input-mode .input-mode-label'),
   'Farbiger Hauptmenue-Punkt zum Wechseln');
ok(menus.includes("store.set('inputMode',inputMode)")&&
   menus.includes('setInputMode'),'Modus jederzeit wechselbar + gespeichert');
setActiveMap('arena');
console.log(`maps-items tests ${n} ok`);
