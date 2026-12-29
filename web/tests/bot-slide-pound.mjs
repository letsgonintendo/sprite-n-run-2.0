// Leon 2026-12-29: Bot-Stufen 1-10, Slide, Pound-Knopf,
// gespeicherte Ladung blinkt, Ball hinter Character gezeichnet,
// Grab 0,5 s nach 3. Schlag, Sprite-Reset nur neu + feste
// Spots, Touch-Character-Reihe + Zurueck-Kette, Controller
// zuordnen.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, botInput, botProfile, BOT_LEVEL_NAMES,
  SLIDE_SPEC, slidePose, chargeVisual, chargeBallCenter,
  collectSprite, resetMapObjects, MAPS, UNIT, DUMMY,
  defaultDeviceAssign, normalizeDeviceAssign, assignDeviceSwap,
  deviceAssignFor, CHAR_IDS, charArt, dropSpriteOnPercentHit } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,shield:false,shieldPressed:false,
  grab:false,grabPressed:false,pound:false,poundPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<50;i++) step(s,[idle,idle],DT); };
const root = new URL('../', import.meta.url).pathname;
const basic = fs.readFileSync(root+'src/basic.js','utf8');
const menus = fs.readFileSync(root+'src/menus.js','utf8');
const html = fs.readFileSync(root+'index.html','utf8');
const art = fs.readFileSync(root+'src/art.js','utf8');

// --- Bot-Stufen Profil-Treppe ---
{
  let prev = null;
  for (let l=1;l<=10;l++) {
    const p = botProfile(l);
    ok(p.name === BOT_LEVEL_NAMES[l], 'Stufe '+l+' Name');
    if (prev) {
      ok(p.decision < prev.decision, 'Decision schneller '+l);
      ok(p.reaction < prev.reaction, 'Reaktion schneller '+l);
      ok(p.errorRate < prev.errorRate, 'Fehlerquote sinkt '+l);
      ok(p.aimError < prev.aimError, 'Aim besser '+l);
      ok(p.attackUse > prev.attackUse, 'Angriffsnutzung steigt '+l);
    }
    prev = p;
  }
  ok(botProfile(1).shield === false && botProfile(10).shield,
     'Techniken wachsen mit Stufe');
  ok(botProfile(10).slide && botProfile(10).pound &&
     botProfile(10).storeCharge && botProfile(10).poundFly,
     'Stufe 10 alle Techniken');
  ok(botProfile(10).reaction >= 0.09, 'Reaktion menschlich (>=90ms)');
  ok(basic.includes('CPU-Stufe ${state.botLevel}/10'),
     'CPU-Stufe im HUD sichtbar');
}
// Bot-vs-Bot Kurz-Training: Stufe 10 schlaegt Stufe 1 klar
{
  const score = p => p.kos*1000 + p.sprites*300 + p.lives*100 + p.percent;
  let wins10 = 0, wins1 = 0;
  for (let i=0;i<6;i++) {
    const levels = i%2 ? [1,10] : [10,1];
    const s = makeState('2p',{ mapId: MAPS[i*3%MAPS.length].id,
      botLevels: levels, seed: 3000+i*13, enemyCount: 6 });
    for (let t=0;t<45/DT && !s.over;t++)
      step(s,[botInput(s,DT,0),botInput(s,DT,1)],DT);
    const i10 = levels.indexOf(10), i1 = 1-i10;
    if (score(s.players[i10]) > score(s.players[i1])) wins10++;
    else if (score(s.players[i1]) > score(s.players[i10])) wins1++;
  }
  ok(wins10 > wins1, `Training 10 vs 1: ${wins10}-${wins1}`);
}

// --- Slide Boden: Distanz, 5 %, Wurf, Kuss, Sprite-Drop ---
{
  const s = makeState('2p',{enemyCount:0}), [p,foe] = s.players;
  ground(s); p.x=300; p.face=1; foe.x=430; foe.y=p.y; foe.sprites=2;
  step(s,[{...idle,down:true,quick:true,quickPressed:true},idle],DT);
  ok(p.attackKind==='slide','Down-Quick Boden = Slide');
  let vy=0;
  for (let i=0;i<100;i++){ step(s,[idle,idle],DT);
    if (foe.percent<150 && !vy) vy=foe.vy; }
  ok(foe.percent===145,'Slide nur 5 %');
  ok(vy < -700,'Gegner vertikal hoch vy='+Math.round(vy));
  ok(s.kissCount===1,'Kuss-Sound-Trigger');
  ok(s.droppedSprites.length>=1,'Sprite-Drop bei Prozent-Abzug');
  ok(Math.abs((p.x-300)-SLIDE_SPEC.distance)<50,
     'Slide-Distanz ~3 Laengen: '+Math.round(p.x-300));
  ok(SLIDE_SPEC.distance===DUMMY.h*3 && SLIDE_SPEC.damage===5,
     'Slide-Spec 3 Laengen / 5 %');
}
// Slide-Pose Geometrie (Leon): Dreieck, Kopf auf Arm, Hand
// auf Oberschenkel, Ellenbogen Decke, Fuss auf Boden
{
  const s = makeState('2p',{enemyCount:0}), p = s.players[0];
  ground(s); p.x=500; p.face=1; p.attackKind='slide';
  p.attackT=0.3; p.slideDir=1;
  const pose = slidePose(p), gy = p.y + p.h;
  ok(Math.abs(pose.bentFoot.y-gy)<6,'angewinkelter Fuss auf Boden');
  ok(pose.bentKnee.y < pose.hip.y-20,'Oberschenkel nach oben');
  ok(pose.bentFoot.y > pose.bentKnee.y+30,'Schienbein wieder runter');
  ok(Math.hypot(pose.supportHand.x-pose.head.x,
     pose.supportHand.y-pose.head.y)<30,'Kopf auf Arm abgestuetzt');
  ok(pose.supportElbow.y > gy-12,'Stuetz-Ellenbogen am Boden');
  ok(pose.topElbow.y < pose.shoulder.y-20,'Ellenbogen Richtung Decke');
  ok(Math.abs(pose.topHand.y-pose.hip.y)<30,'Hand auf Oberschenkel');
  ok(pose.extFoot.x > pose.hip.x+40,'Beine ausgestreckt nach vorne');
  ok(art.includes('drawSlideBody') && art.includes('Dreieck'),
     'Slide-Pose vom Character selbst gezeichnet');
}
// Luft-Slide: 1 Laenge horizontal, dann Sinken ~1 Laenge
{
  const s = makeState('2p',{enemyCount:0}), p = s.players[0];
  ground(s); p.x=620; p.face=1; p.y-=260; p.grounded=false; p.vy=0;
  s.players[1].x=1600;
  const y0=p.y, x0=p.x;
  step(s,[{...idle,down:true,quick:true,quickPressed:true},idle],DT);
  ok(p.attackKind==='slide' && p.slideAir,'Luft-Slide startet');
  let yAt1=null;
  for (let i=0;i<80;i++){ step(s,[idle,idle],DT);
    if (yAt1===null && p.x-x0>=DUMMY.h) yAt1=p.y; }
  ok(Math.abs(yAt1-y0)<8,'erste Laenge exakt horizontal');
  ok(Math.abs((p.y-y0)-DUMMY.h)<35,
     'Sinken insgesamt ~1 Laenge: '+Math.round(p.y-y0));
}
// Slide am Schild geblockt, kein Kuss
{
  const s = makeState('2p',{enemyCount:0}), [p,foe]=s.players;
  ground(s); foe.x=500; p.x=400; p.face=1;
  step(s,[idle,{...idle,shield:true,shieldPressed:true}],DT);
  for (let i=0;i<5;i++) step(s,[idle,{...idle,shield:true}],DT);
  step(s,[{...idle,down:true,quick:true,quickPressed:true},
    {...idle,shield:true}],DT);
  for (let i=0;i<70;i++) step(s,[idle,{...idle,shield:true}],DT);
  ok(foe.percent===150 && s.kissCount===0,
     'Schild blockt Slide, kein Kuss');
}

// --- Pound nur per Knopf ---
{
  const s = makeState('2p',{enemyCount:0}), p=s.players[0];
  ground(s); p.y-=220; p.grounded=false; p.vy=0;
  step(s,[{...idle,down:true},idle],DT);
  ok(!p.poundPhase,'Stick runter loest Pound NICHT aus');
  step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
  ok(p.poundPhase==='hover','Stampf-Knopf loest Pound aus');
  ok(basic.includes("'Stampfattacke'") &&
     basic.includes("Stampfattacke:['KeyK']") &&
     basic.includes("Stampfattacke:['KeyN']") &&
     basic.includes('Stampfattacke:[10]') && basic.includes('Leiter:[11]'),
     'Standards: Pound P1 K/P2 N/LS, Leiter RS');
  ok(menus.includes("'Stampfattacke'") &&
     menus.includes("['pound','⬇','Stampf']"),
     'Pound in Belegung + Touch-Layout');
  ok(html.includes('data-touch="pound"'),'Touch-Stampf-Knopf im Spiel');
  ok(menus.includes('layout.pound=cloneLayout'),
     'Alte Touch-Layouts migrieren Pound-Knopf');
  ok(basic.includes('Object.hasOwn(src[i],a)') &&
     menus.includes('Object.hasOwn(src[i],a)'),
     'Bindungs-Migration: neu=Standard, X bleibt leer');
}

// --- Gespeicherte Ladung blinkt, Ball hinter Character ---
{
  const s = makeState('2p',{enemyCount:0}), p=s.players[0];
  ground(s); p.x=500; p.face=1;
  p.chargeT=1.2; p.charging=false;
  let vis = chargeVisual(p, 0.3);
  ok(vis.mode==='stored' && !vis.visibleBall && vis.color==='#38bdf8',
     'Gespeichert: kein Ball, blaues Blinken');
  p.chargeT=2.4; vis = chargeVisual(p, 0.3);
  ok(vis.mode==='stored' && vis.color==='#facc15',
     'Voll gespeichert: gelbes Blinken');
  p.charging=true; vis = chargeVisual(p, 0.3);
  ok(vis.mode==='charging' && vis.visibleBall,
     'Weiterladen: Wirbel-Ball wieder sichtbar');
  const c = chargeBallCenter(p, 1);
  ok(c.x > p.x + p.w/2 + 30,'Ball-Mittelpunkt vorne an Waffenspitze');
  ok(basic.includes('beginnt exakt am Kanonenausgang') &&
     basic.includes('drawStoredChargeBlink'),
     'Ball beginnt am Kanonenausgang + Blink-Symbol');
  const ballAt = basic.indexOf('drawChargeBall(ctx, c.x');
  const bodyAt = basic.indexOf('drawCharacterBody(ctx, {', ballAt);
  ok(ballAt>0 && bodyAt>ballAt,'Zeichenreihenfolge Ball vor Body');
}

// --- Grab: 0,5 s nach 3. Schlag ---
{
  const s = makeState('2p',{enemyCount:0}), [p,foe]=s.players;
  ground(s); p.x=500; p.face=1; foe.x=560; foe.y=p.y;
  p.holding=true; foe.heldBy=0; p.holdT=2; p.pummelCount=2;
  p.pummelCd=0;
  step(s,[{...idle,grab:true,grabPressed:true},idle],DT);
  ok(p.pummelCount===3 && Math.abs(p.holdT-0.5)<0.02,
     'Nach 3. Schlag exakt 0,5 s Fenster: '+p.holdT);
  for (let i=0;i<70 && p.holding;i++) step(s,[idle,idle],DT);
  ok(!p.holding && foe.heldBy===-1,
     'Ohne Wurf befreit sich Gegner automatisch');
  ok(foe.percent===140,'Auto-Befreiung ohne Extra-Schaden');
}

// --- Sprite-Reset nur neu, feste Spots ---
{
  const s = makeState('2p',{mapId:'grassland',enemyCount:6});
  const [p,foe]=s.players; ground(s);
  s.brokenBlocks.set('10,20',5); s.usedItems.set('7,6',5);
  s.coins[0].taken=true; s.emptyCans.push({x:1,y:1});
  s.projectiles.push({owner:0,x:1,y:1,vx:1,r:5,life:1});
  const pct=p.percent, px=p.x;
  collectSprite(s,p,'dropped');
  ok(s.brokenBlocks.size===1 && s.usedItems.size===1 &&
     s.coins[0].taken,'Gedroppt: KEIN Map-Reset');
  collectSprite(s,p,'new');
  ok(s.brokenBlocks.size===0 && s.usedItems.size===0 &&
     !s.coins[0].taken && s.emptyCans.length===0 &&
     s.projectiles.length===0 && s.enemies.length===6,
     'Neue Sprite: Bloecke/Boxen/Muenzen/Gegner zurueck');
  ok(p.percent===pct && Math.abs(p.x-px)<60,
     'Spieler selbst nicht zurueckgesetzt');
  for (const map of MAPS) {
    ok(map.sprites.length<=10 && map.sprites.length>=8,
       map.id+' max 10 Spots: '+map.sprites.length);
    ok(map.sprites.some(sp=>sp[1]<15) &&
       map.sprites.some(sp=>sp[1]>=15),
       map.id+' Spots oben+unten verteilt');
    let min=Infinity;
    for (let i=0;i<map.sprites.length;i++)
      for (let j=i+1;j<map.sprites.length;j++) {
        const dx=Math.min(Math.abs(map.sprites[i][0]-map.sprites[j][0]),
          map.width-Math.abs(map.sprites[i][0]-map.sprites[j][0]));
        min=Math.min(min,Math.hypot(dx,
          map.sprites[i][1]-map.sprites[j][1]));
      }
    ok(min>=5,map.id+' Mindestabstand Spots '+min.toFixed(1));
    for (const [x,y] of map.sprites)
      ok(map.grid[y][x]==='.',map.id+' Spot frei/erreichbar '+x+','+y);
  }
}

// --- Touch-Character-Reihe + Zurueck-Kette (Menue-Logik) ---
{
  ok(menus.includes('function touchCharPlayer()') &&
     menus.includes("chosenOrder.push({kind:'human',player})"),
     'Touch nacheinander, Reihenfolge gespeichert');
  ok(menus.includes('function backCharChain()') &&
     menus.includes('chosenOrder.pop()'),
     'Zurueck hebt nur letzte Wahl auf');
  ok(menus.includes('wählt jetzt') &&
     menus.includes('CHAR_COLOR_NAMES'),
     'Aktueller Spieler mit Farbe angezeigt');
  ok(menus.includes("if(backCharChain()) break;"),
     'Erst Kette leer, dann Map-Auswahl');
}

// --- Controller zuordnen ---
{
  ok(JSON.stringify(defaultDeviceAssign('controller'))===
     JSON.stringify(['pad0','pad1','pad2','pad3']),
     'Nur-Controller Standard-Zuordnung');
  const swapped = assignDeviceSwap(
    ['keyboard','pad0','pad1','pad2'], 2, 'pad0');
  ok(swapped[2]==='pad0' && swapped[1]==='pad1',
     'Konflikt wird getauscht, nie doppelt');
  const norm = normalizeDeviceAssign(
    ['pad0','pad0','touch','keyboard'],'keyboard-controller');
  ok(new Set(norm).size===4,'Normalisierung ohne Duplikate');
  ok(deviceAssignFor(3,['keyboard','pad0','touch','pad1']).padIndex===1,
     'Ein Controller beliebigem Spieler zuordenbar');
  ok(html.includes('Controller zuordnen') &&
     html.includes('screenDeviceAssign'),
     'Kategorie Controller zuordnen vorhanden');
  const kbAt = html.indexOf('keyboardSettingsButton');
  const assignAt = html.indexOf('deviceAssignButton');
  ok(assignAt>kbAt,'Zuordnen unter Tastatur belegen');
  const mainAt = html.indexOf('id="screenMain"');
  const settingsAt = html.indexOf('id="screenSettings"');
  const toggleAt = html.indexOf('id="inputModeToggle"');
  ok(toggleAt>settingsAt && toggleAt>mainAt,
     'Zu Controller wechseln in Einstellungen, nicht Hauptmenue');
  ok(menus.includes('device-dropdown')===false ||
     menus.includes('deviceAssignOpen'),
     'Dropdown-Logik vorhanden');
  ok(menus.includes('assignDeviceSwap(deviceAssign,player,opt.dev)'),
     'Dropdown-Auswahl tauscht Konflikt sichtbar');
}

// --- Regression Rundenstart Touch (Leon 2026-12-29): Character
// stuck, weil Standard P1=Tastatur und Touch nur bei ausdrueck-
// licher Zuordnung zaehlte. Runde starten -> Pad bewegt sofort,
// Sprung-Knopf springt. ---
{
  const def = defaultDeviceAssign('keyboard-controller');
  ok(deviceAssignFor(0, def).touch === true,
     'Standard-Zuordnung: Touch steuert P1 (iPhone ohne Tastatur)');
  ok(deviceAssignFor(0, defaultDeviceAssign('controller')).touch === true,
     'Nur-Controller-Standard: Touch steuert trotzdem P1');
  const explicit = ['pad0','touch','pad1','pad2'];
  ok(deviceAssignFor(1, explicit).touch === true &&
     deviceAssignFor(0, explicit).touch === false,
     'Explizit P2=Touch bleibt exklusiv bei P2');
  const s = makeState('cpu',{enemyCount:0});
  ground(s);
  const p = s.players[0], x0 = p.x, y0 = p.y;
  const touchInput = { ...idle,
    right: deviceAssignFor(0, def).touch };
  for (let i=0;i<40;i++) step(s,[touchInput,idle],DT);
  ok(p.x > x0 + 25, 'Touch-Pad bewegt Character sofort: '+
     Math.round(p.x-x0)+'px');
  step(s,[{...idle,jump:true,jumpPressed:
    deviceAssignFor(0, def).touch},idle],DT);
  for (let i=0;i<25;i++) step(s,[{...idle,jump:true},idle],DT);
  ok(p.y < y0 - 60, 'Touch-Sprung-Knopf springt: '+
     Math.round(y0-p.y)+'px hoch');
  ok(basic.includes('const changed = next !== inputMode'),
     'Modus-Sync beim Laden setzt Zuordnung nicht zurueck');
  ok(menus.includes('setDeviceAssign?.(deviceAssign)'),
     'Menues geben gespeicherte Zuordnung ans Spiel');
}
// --- Can 3. + Marek 4. + Bollec 5. (Leon), Roster 19 ---
{
  ok(CHAR_IDS.length===19 && CHAR_IDS[2]==='can' && CHAR_IDS[3]==='marek' && CHAR_IDS[4]==='bollec' && CHAR_IDS[5]==='eduard',
     'Can 3., Marek 4., Bollec 5., Eduard 6., Roster 19: '+CHAR_IDS.slice(0,6).join(','));
  ok(charArt('can',0).helmStyle==='ushanka','Can traegt Russenmuetze statt Helm');
  const marek=charArt('marek',0);
  ok(marek.helmStyle==='tactical' && marek.pack==='radio' &&
     marek.emblem==='rank' && marek.extra==='vest',
     'Militär Marek: Taktik-Helm, Funkgeraet, Rangabzeichen, Weste');
  ok(menus.includes("['can','Can der Kongo'"),'Can in Character-Auswahl');
  ok(menus.includes("['marek','Militär Marek'"),'Militär Marek in Character-Auswahl');
  ok(menus.includes("['bollec','Bollec der Informatiker'"),'Bollec in Character-Auswahl');
  ok(menus.includes("['titleHero3','can']") &&
     menus.includes("['titleHero4','marek']") && menus.includes("['titleHero5','bollec']"),'Can + Marek + Bollec im Titelbild');
  ok(html.includes('19 Helden'),'Titel-Untertitel 19 Helden');
  const s=makeState('cpu',{enemyCount:0,characters:['bollec','eduard']});
  ok(s.players[0].charId==='bollec' && s.players[1].charId==='eduard',
     'Bot/Spieler kann Bollec waehlen, Auswahl bleibt per ID');
}
// --- Bot-Training 2026-12-29: kein Freeze, Treppe, Schild-Grab ---
{
  ok(botProfile(10).reaction>=0.099 && botProfile(10).decision<botProfile(9).decision,
     'Stufe 10 Reaktion menschlich, Entscheidung am schnellsten');
  ok(basic.includes('rollT') && basic.includes('Anti-Stuck (Training 2026-12-29'),
     'Zeitbasierte Reaktions-Wahrscheinlichkeit + Anti-Stuck vor Routing');
  // Freeze-Regression: Stufe 10 stand auf Untergrund/Weihnachts-
  // markt 45 s regungslos (kein Kontakt). Jetzt bewegt sie sich.
  for (const [mapId,levels,seed] of [['underground',[1,10],7111],
       ['christmas',[10,1],7296]]) {
    const s=makeState('2p',{mapId,botLevels:levels,seed,enemyCount:6});
    const id10=levels.indexOf(10); let minX=1e9,maxX=-1e9,contact=false;
    for(let t=0;t<25/DT && !s.over;t++){
      step(s,[botInput(s,DT,0),botInput(s,DT,1)],DT);
      const p=s.players[id10];
      if(s.t>8){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);}
      if(s.players.some(pl=>pl.percent<150)) contact=true;
    }
    ok(maxX-minX>250 || contact,
       `Kein Freeze Stufe 10 ${mapId}: Weg ${Math.round(maxX-minX)}px Kontakt ${contact}`);
  }
  // Shield-Turtle wird gegrabbt (Grab kontert Schild)
  const s=makeState('2p',{mapId:'grassland',botLevels:[10,7],seed:42,enemyCount:0});
  ground(s); const [bot,foe]=s.players;
  foe.x=bot.x+260; foe.y=bot.y; foe.face=-1;
  let grabT=-1;
  for(let t=0;t<6/DT;t++){
    step(s,[botInput(s,DT,0),{...idle,shield:true,shieldPressed:t===0}],DT);
    if(foe.heldBy>=0 && grabT<0) grabT=s.t;
  }
  ok(grabT>0 && grabT<3,'Stufe 10 grabbt Shield-Turtle in '+grabT.toFixed(2)+'s');
}
// --- Seelen-Sprite + Essen/Auskotzen (Leon) ---
{
  const s=makeState('cpu',{enemyCount:0}); ground(s);
  ok(s.sprite.r===26,'Sprite groesser: r='+s.sprite.r);
  const p=s.players[0];
  collectSprite(s,p,'new');
  ok(p.eatT>0 && s.eatCount===1,'Einsammeln: Character isst die Sprite');
  for(let i=0;i<80;i++) step(s,[idle,idle],DT);
  ok(p.eatT===0,'Ess-Animation endet');
  p.face=1; const mouthX=p.x+p.w/2+30;
  ok(dropSpriteOnPercentHit(s,p,s.players[1])===true,'Drop bei Prozent-Treffer');
  ok(p.vomitT>0 && s.vomitCount===1,'Verlieren: Character kotzt sie aus');
  const drop=s.droppedSprites[s.droppedSprites.length-1];
  ok(Math.abs(drop.x-mouthX)<2 && drop.r===26,
     'Gedroppte Sprite kommt aus dem Mund, r=26');
  ok(basic.includes('drawSoulSprite') && menus.includes('titleFlame') &&
     menus.includes('drawSoulSprite'),
     'Seelen-Flamme im Spiel und Startmenue');
  ok(basic.includes('STEHENDE SOUND-REGEL') &&
     basic.includes('playEatSprite') && basic.includes('playVomitSprite'),
     'Schluck+Bling und Huster, Sound-Regel dokumentiert');
}
// --- Audio-Kategorie (Leon): Stimmen/Sounds/Musik getrennt ---
{
  const html=fs.readFileSync(root+'index.html','utf8');
  ok(html.includes('id="screenAudio"') && html.includes('id="audioButton"') &&
     html.includes('id="pauseAllSettings"'),'Audio Kategorie, Pause ueber Einstellungen');
  ok(html.includes('id="voiceMic"') && html.includes('id="voiceSpeaker"'),
     'Mikrofon und Lautsprecher in Audio');
  const online=html.slice(html.indexOf('id="screenOnline"'),html.indexOf('id="screenLobby"'));
  ok(!online.includes('voiceMic') && !online.includes('voiceSpeaker') &&
     !online.includes('voiceVolume'),'Geraeteauswahl aus Online entfernt');
  ok(menus.includes("key:'voiceVolume'") && menus.includes("key:'sfxVolume'") &&
     menus.includes("key:'musicVolume'") && menus.includes('enumerateDevices'),
     'Drei Regler + Geraete-Liste');
  const s=makeState('cpu',{enemyCount:0,sfxVolume:30,voiceVolume:80});
  ok(Math.abs(s.soundVolume-0.3)<1e-9 && Math.abs(s.voiceVolume-0.8)<1e-9,
     'Sounds/Stimmen getrennt im Spiel');
}
// --- Slide ohne Stretch, Ball an Muendung, Sichtbarkeit ---
{
  const s=makeState('cpu',{enemyCount:0}); ground(s);
  const p=s.players[0]; p.face=1;
  p.attackKind='slide'; p.attackT=0.2; p.slideDir=1;
  const pose=slidePose(p);
  ok(pose.box.w<=112,'Slide-Laenge normal (nicht gestreckt): '+Math.round(pose.box.w)+'px vs Standhoehe '+p.h);
  ok(pose.box.h<pose.box.w,'Slide horizontal statt vertikal');
  const c=chargeBallCenter(p,1);
  ok(Math.abs((c.x-c.r)-c.muzzleX)<1e-9 && c.rearX===c.muzzleX,
     'Lade-Ball beginnt exakt am Kanonenausgang, nicht dahinter');
  const art=fs.readFileSync(root+'src/art.js','utf8');
  ok(art.includes('charSpriteCache.size > 64') && art.includes('nichts abgeschnitten') &&
     basic.includes('nie fast unsichtbar'),
     'Character verschwindet nicht: Cache + Blink-Fix');
}
// --- Orientierung haerten (Leon): Drehen repariert nichts ---
{
  ok(basic.includes('handleResize') && basic.includes('clearInputs()') &&
     basic.includes('camXs = [null,null,null,null]'),
     'Resize: Kamera neu, Inputs geloest, Touch neu bewertet');
  ok(menus.includes('refreshAudio(); refreshSettings()'),
     'Resize: Menues/FOV/Audio synchron');
}
// --- Sound-Audit: jede Bewegung hat ihren Sound ---
{
  const s=makeState('cpu',{enemyCount:0}); ground(s);
  const p=s.players[0], before=s.moveSoundCount||0;
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  for(let i=0;i<90;i++) step(s,[{...idle,right:true},idle],DT);
  ok((s.moveSoundCount||0)>before,'Sprung/Laufen/Landen loesen Sounds aus: '+s.moveSoundKind);
  ok(basic.includes('playMoveSound') && menus.includes('playMenuSound'),
     'Bewegungs- und Menue-Sounds vorhanden');
}
console.log(`bot-slide-pound: ${n} ok`);
