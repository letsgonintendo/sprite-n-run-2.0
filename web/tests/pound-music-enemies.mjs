import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, POUND_SPEC, ENEMY_TYPES, killEnemy,
  touchPadVector } from '../src/basic.js';
import { MUSIC_THEMES, MUSIC_GENRES, themeForCourse,
  createMusicEngine } from '../src/music.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quickPressed:false,specialPressed:false,
  shield:false,shieldPressed:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0;
const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,inp,steps,inp2=idle)=>{for(let i=0;i<steps;i++)step(s,[inp,inp2],DT);};
const ground=(s)=>{run(s,idle,50);assert(s.players[0].grounded);};
const air=(s)=>{ground(s);
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  run(s,{...idle,jump:true},18); assert(!s.players[0].grounded);};

// --- Stampfattacke: Stick/Pad runter oder S in der Luft ---
ok(touchPadVector(0,30,33).down===true,'Pad runter = Unten-Signal');
{ // frisch Runter in der Luft: Schwebe, dann senkrechter Sturz
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; air(s);
  const y0=p.y;
  step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
  ok(p.poundPhase==='hover'&&p.vx===0&&p.vy===0,'Stampf-Knopf Luft = Schwebephase');
  run(s,{...idle,right:true},10);
  ok(p.poundPhase==='hover'&&Math.abs(p.y-y0)<3,'Schwebe haelt Hoehe, kein Lenken');
  run(s,{...idle,pound:true,poundPressed:true},18);
  ok(p.poundPhase==='fall'&&p.vy===POUND_SPEC.fallSpeed&&p.vx===0,
     'danach senkrecht stampfen vy='+p.vy);
  for(let i=0;i<240&&!p.grounded;i++)step(s,[idle,idle],DT);
  ok(p.grounded&&p.poundLandT>0,'Landung mit Stoßwelle + kurz offen');
  const x0=p.x; run(s,{...idle,right:true},12);
  ok(Math.abs(p.x-x0)<6,'Landungs-Lag: kein sofortiges Weiterlaufen');
  run(s,{...idle,right:true},60);
  ok(p.x>x0+20,'nach Lag wieder laufen');
}
{ // gehaltenes Runter vom Ducken loest NICHT aus
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
  run(s,{...idle,down:true},10); ok(p.ducking,'duckt');
  step(s,[{...idle,down:true,jump:true,jumpPressed:true},idle],DT);
  run(s,{...idle,down:true,jump:true},20);
  ok(!p.poundPhase&&!p.grounded,'gehaltenes S: Duck-Sprung, kein Pound');
}
{ // Pound-Cancel jederzeit, Normalsprung-Hoehe, Fliegen erlaubt (Leon)
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; air(s); p.x=520;
  step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
  ok(p.poundPhase==='hover','Pound laeuft (Schwebe)');
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(!p.poundPhase&&p.vy<=-POUND_SPEC.cancelJump+40,'Sprung = Pound-Cancel in Schwebe');
  ok(POUND_SPEC.cancelJump===820,'Cancel-Sprung = Normalsprung-Geschwindigkeit');
  // Wiederholtes Stampfen + Canceln fliegt (ausdruecklich gewollt)
  const yStart=p.y; let minY=p.y;
  for(let cycle=0;cycle<4;cycle++){
    run(s,{...idle,jump:true},26);
    minY=Math.min(minY,p.y);
    step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
    ok(p.poundPhase==='hover','Pound wieder verfuegbar Zyklus '+cycle);
    run(s,{...idle,pound:true,poundPressed:true},30); // bis in den Sturz
    ok(p.poundPhase==='fall','Sturzphase Zyklus '+cycle);
    step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
    ok(!p.poundPhase&&p.vy<0,'Cancel auch im Sturz Zyklus '+cycle);
  }
  ok(minY<yStart-120,'durch Stampfen+Canceln deutlich geflogen');
}
{ // Runter+Schnell bleibt Stampfschlag, Runter+Spezial Bombe
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; air(s);
  step(s,[{...idle,down:true,quickPressed:true},idle],DT);
  ok(!p.poundPhase&&p.attackKind==='dair','Luft Runter+Schnell = Spike-Tritt, kein Pound');
  const s2=makeState('2p',{enemyCount:0}),p2=s2.players[0]; air(s2);
  step(s2,[{...idle,down:true,specialPressed:true},idle],DT);
  ok(!p2.poundPhase&&s2.bombs.length===1,'Runter+Spezial = Bombe');
}
{ // Kopf-Treffer im Sturz: 2 Schaden + Abpraller; Schild blockt
  const s=makeState('2p',{enemyCount:0}),[p,foe]=s.players; ground(s);
  foe.x=420; p.x=foe.x; p.y=foe.y-260; p.grounded=false; p.vy=0;
  step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
  const hp0=foe.percent;
  for(let i=0;i<240&&foe.percent===hp0;i++)step(s,[idle,idle],DT);
  ok(foe.percent===hp0-POUND_SPEC.headPercentDamage,'Pound auf Kopf = 24 % Schaden');
  ok(p.vy<0&&!p.poundPhase,'Abpraller nach Kopf-Treffer');
  const s2=makeState('2p',{enemyCount:0}),[a,b]=s2.players; ground(s2);
  b.x=420; a.x=b.x; a.y=b.y-260; a.grounded=false; a.vy=0;
  step(s2,[{...idle,pound:true,poundPressed:true},{...idle,shield:true}],DT);
  const hpB=b.percent, shB=b.shieldHp;
  for(let i=0;i<240&&b.shieldHp===shB;i++)
    step(s2,[idle,{...idle,shield:true}],DT);
  ok(b.percent===hpB&&b.shieldHp<shB,'Schild blockt Stampfattacke (Glow-Verlust)');
}
{ // Stoßwelle trifft Gegner daneben am Boden
  const s=makeState('2p',{enemyCount:0}),[p,foe]=s.players; ground(s);
  foe.x=500; p.x=foe.x-70; p.y=foe.y-240; p.grounded=false; p.vy=0;
  step(s,[{...idle,pound:true,poundPressed:true},idle],DT);
  const hp0=foe.percent;
  for(let i=0;i<300&&!p.grounded;i++)step(s,[idle,idle],DT);
  ok(foe.percent<hp0,'Landungs-Stoßwelle trifft daneben');
}

// --- Nur Mini-Gegner, alte Gegner entfernt (Leon) ---
ok(ENEMY_TYPES.length===4&&ENEMY_TYPES.every(t=>['ground','flyer','ghost','portal'].includes(t)),'nur Mini-Gegner-Arten');
{
  const s=makeState('cpu',{map:'Grasland',enemyCount:6});
  ok(s.enemies.length===6,'enemyCount 6 aus Einstellungen');
  ok(makeState('cpu',{map:'Grasland',enemyCount:0}).enemies.length===0,
     'enemyCount 0 = keine Gegner');
  ok(makeState('cpu',{map:'Geisterhaus',enemyCount:12}).enemies
     .some(e=>e.type==='ghost'),'Geisterhaus hat Ghosts');
  run(s,idle,240);
  ok(s.enemies.every(e=>Number.isFinite(e.x)&&Number.isFinite(e.y)),
     'Gegner laufen stabil');
}
{ // Boden-Mini patrouilliert, Seitenkontakt verletzt, Kopf toetet + Muenze
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
  s.enemies=[{type:'ground',name:'Mini-Character',isEnemy:true,isMiniEnemy:true,variant:'turtle',x:p.x+300,y:p.y+p.h-62,
    w:38,h:62,vx:-62,vy:0,dir:-1,state:'walk',hp:1,kos:0,grounded:true,
    phase:0,animT:0,deathT:0,respawnT:0,exposed:1,waitT:0,biteT:0,
    biteCd:0,spawnX:p.x+300,spawnY:p.y+p.h-62,frozen:false,level:4,maxHp:1,aiDir:-1}];
  const e=s.enemies[0], x0=e.x;
  run(s,idle,60);
  ok(e.x<x0-10,'Boden-Mini patrouilliert vx='+e.vx.toFixed(0));
  e.x=p.x+p.w-6; e.y=p.y+p.h-62; e.vx=0; e.dir=1;
  const hp0=p.percent;
  step(s,[idle,idle],DT);
  ok(p.percent<hp0,'Seitenkontakt verletzt Spieler');
  // Kopf-Treffer
  const s2=makeState('2p',{enemyCount:0}),p2=s2.players[0]; ground(s2);
  s2.enemies=[{...e,x:p2.x,y:p2.y+p2.h-62,spawnX:p2.x,spawnY:p2.y+p2.h-62,
    state:'walk',hp:1}];
  p2.y=s2.enemies[0].y-p2.h-30; p2.grounded=false; p2.vy=500;
  const coins0=p2.coins;
  for(let i=0;i<60&&s2.enemies[0].state!=='dead';i++)step(s2,[idle,idle],DT);
  ok(s2.enemies[0].state==='dead','Stomp auf Kopf toetet (1 HP)');
  ok(p2.coins===coins0+1||p2.powerHits>0,'+1 Muenze fuer Gegner');
  ok(p2.vy<0||p2.grounded,'Abpraller vom Gegnerkopf');
  run(s2,idle,120*9);
  ok(s2.enemies[0].state==='walk','Respawn nach 8 s');
}
{ // Angriff toetet Gegner, Schild blockt Seitenkontakt
  const s=makeState('2p',{enemyCount:0}),p=s.players[0]; ground(s);
  s.enemies=[{type:'ground',name:'Mini-Character',isEnemy:true,isMiniEnemy:true,variant:'hedgehog',x:p.x+44,y:p.y+p.h-62,
    w:38,h:62,vx:0,vy:0,dir:-1,state:'walk',hp:1,kos:0,grounded:true,
    phase:0,animT:0,deathT:0,respawnT:0,exposed:1,waitT:0,biteT:0,
    biteCd:0,spawnX:p.x+44,spawnY:p.y+p.h-62,frozen:false,level:4,maxHp:1,aiDir:1,aiT:9,attackCd:9}];
  step(s,[{...idle,quickPressed:true},idle],DT);
  run(s,idle,40);
  ok(s.enemies[0].state==='dead','Schnellangriff toetet Mini-Gegner');
  const s2=makeState('2p',{enemyCount:0}),p2=s2.players[0]; ground(s2);
  s2.enemies=[{...s.enemies[0],x:p2.x+p2.w-6,y:p2.y+p2.h-62,state:'walk',hp:1}];
  run(s2,{...idle,shield:true},5);
  const hp0=p2.percent, sh0=p2.shieldHp;
  step(s2,[{...idle,shield:true},idle],DT);
  ok(p2.percent===hp0,'Schild blockt Gegner-Seitenkontakt');
}
{ // Mini-Geist/Flieger/Portal-Waechter laufen stabil
  const s=makeState('cpu',{map:'Geisterhaus',enemyCount:12});
  run(s,idle,120);
  ok(s.enemies.some(e=>e.type==='ghost'),'Ghost vorhanden');
  const s2=makeState('cpu',{map:'Vulkan',enemyCount:12});
  run(s2,idle,360);
  ok(s2.enemies.every(e=>Number.isFinite(e.y)),'Vulkan-Gegner stabil');
  const s3=makeState('cpu',{map:'Portal-Land',enemyCount:12});
  run(s3,idle,360);
  ok(s3.enemies.every(e=>Number.isFinite(e.x)),'Portal-Gegner stabil');
}

// --- Musik wie 1.0 ---
ok(Object.keys(MUSIC_THEMES).length>=17,'17+ Musik-Themen wie 1.0');
ok(!!MUSIC_THEMES.menu&&!!MUSIC_THEMES.settings,'Menu + Settings Theme');
ok(themeForCourse('grassland')==='grassland','Grasland-Theme');
ok(themeForCourse('pipes')==='portal','Portal-Alias');
ok(themeForCourse('ghosthouse')==='ghost','Ghost-Alias');
ok(themeForCourse('mushrooms')==='mushroom','Mushroom-Alias');
ok(!!MUSIC_GENRES.menu&&!!MUSIC_GENRES.cybercity,'Genres wie 1.0');
{
  const eng=createMusicEngine({volume:0.7});
  ok(eng.start('menu')===false,'Node ohne Audio: kein Crash');
  eng.setVolume(0.5); eng.setMuted(true); eng.stop();
  ok(true,'Engine-API ok');
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok(html.includes('Stampfattacke (Ground Pound)'),'Hilfe Stampfattacke');
ok(html.includes('Mini-Gegner')&&html.includes('Ninja-Stirnband'),'Hilfe Gegner');
ok(html.includes('Musik wie in 1.0'),'Hilfe Musik');
ok(menus.includes('createMusicEngine')&&menus.includes('themeForCourse'),
   'Musik in Menues verdrahtet');
ok(menus.includes('enemyCount:selection.enemyCount'),'Gegner-Anzahl uebergeben');
ok(basic.includes('POUND_SPEC')&&basic.includes('updateEnemies'),'Code live');
ok(html.includes('online-166')&&sw.includes('online-166')&&
   sw.includes('src/music.js?v=online-166'),'Cache-Bust');
console.log(`pound-music-enemies ${n} ok`);
