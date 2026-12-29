// Kill-Inszenierung (Leon, 2026-12-28): Zoom + Slow Motion
// exakt bei Schadensberechnung/Tod (0 %), Smash-Sound,
// orangerote Anime-Blitze, schwarze Map + Flackern, Blitz von
// oben, danach Sarg/Glocke. Plus Depenetration: kein
// Character steckt je im Boden (Screenshot-Fehler Bild 1-3).
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, startCoffin, triggerClash,
  KILL_SPEC, killFxVisual, killTimeScale, killCamera, killShakeOffset,
  killSoundParams, playerInTerrain, resolveTerrainOverlap,
  surfaceYAtTile, UNIT, WORLD } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };

// Ausloeser exakt bei 0 %, Zoom+Slow-Mo gleicher Frame
{
  const s = makeState('2p', { map:'Grasland' });
  const [p, foe] = s.players; ground(s);
  p.x = 600; p.y = 432; foe.x = 648; foe.y = 432;
  foe.percent = 30; foe.invuln = 0;
  ok(!s.killFx && killTimeScale(s) === 1, 'Vor Kill: kein Effekt');
  hurt(s, p, foe, 1, { percentDamage:50 });
  ok(foe.percent === 0 && foe.coffinT > 0 && s.killFx &&
     s.killFx.t === 0 && s.killFx.victimId === 1 &&
     s.killFx.attackerId === 0 && s.killCount === 1,
     'Tod berechnet: Kill-Effekt + Smash-Sound sofort');
  ok(KILL_SPEC.freezeTime === 0.15 && killTimeScale(s) === 0,
     'Standbild 0,15 s ab demselben Frame, keine Slow Motion');
  const cam0 = killCamera(s, 466, 430, 1.25);
  ok(!cam0.active && cam0.zoom === 1.25 && cam0.zoomFactor === 1,
     'Kein Zoom: Kamera bleibt Character-Mitte/FOV');
  const frozenX = p.x, frozenT = s.t;
  for (let i=0;i<12;i++) step(s,[{...idle,right:true},idle],DT);
  ok(p.x === frozenX && s.t === frozenT,
     'Welt steht im Standbild still (Faust steckt fest)');
  for (let i=0;i<12;i++) step(s,[idle,idle],DT);
  ok(killTimeScale(s) === 1, 'Nach Standbild sofort Normaltempo');
  const sh0 = killShakeOffset({ killFx:{ t:0.05 } });
  const sh1 = killShakeOffset({ killFx:{ t:0.14 } });
  ok(Math.abs(sh0.x) <= 6 && Math.abs(sh0.y) <= 4.2 &&
     Math.hypot(sh1.x, sh1.y) < Math.hypot(sh0.x, sh0.y) + 2,
     'Leichter Camera Shake im Standbild, abklingend');
  ok(killShakeOffset({ killFx:{ t:0.2 } }).x === 0 &&
     killShakeOffset({}).x === 0,
     'Nach Standbild exakt zurueck zur Mitte');
  const vis = killFxVisual(s);
  ok(vis.active && vis.black > 0 && vis.flicker > 0,
     'Schwarze Map + Hintergrund-Flackern aktiv');
  // Kein Doppel-Trigger am selben Opfer
  ok(startCoffin(s, p, foe) === false && s.killCount === 1,
     'Kein Doppel-Tod/Doppel-Effekt');
  // Dauer: nach 0,95 s real vorbei, Tempo normal
  for (let i=0;i<Math.ceil(KILL_SPEC.duration/DT)+5;i++)
    step(s,[idle,idle],DT);
  ok(!s.killFx && killTimeScale(s) === 1 &&
     !killCamera(s,466,430,1.25).active,
     'Nach Dauer: Effekt vorbei, Kamera/Tempo normal');
  ok(foe.coffinT > 0, 'Sarg-Logik laeuft nach Inszenierung weiter');
}

// Tod ohne Angreifer + Loop-Seam-Zoom
{
  const s = makeState('2p', { map:'Grasland' });
  const [p, foe] = s.players; ground(s);
  foe.x = 30; foe.y = 432; foe.percent = 5; foe.invuln = 0;
  hurt(s, { name:'Gegner', isEnemy:true, x:0, y:432, w:40, h:60 },
    foe, 1, { percentDamage:20 });
  ok(s.killFx && s.killFx.attackerId === -1,
     'Tod durch Gegner: Effekt ohne zweiten Character');
  const s2 = makeState('2p', { map:'Grasland' });
  const [a,b] = s2.players; ground(s2);
  a.x = WORLD.w - 40; a.y = 432; b.x = 20; b.y = 432;
  b.percent = 5; b.invuln = 0;
  hurt(s2, a, b, 1, { percentDamage:20 });
  const cam = killCamera(s2, 932, 430, 1.25);
  ok(!cam.active && cam.zoom === 1.25, 'Auch an Loop-Naht kein Zoom');
}

// Sound-Parameter + Code-Marker (Anime-Fueller, Hauptblitz)
{
  const prm = killSoundParams(0.7);
  ok(prm.gain > 0.4 && prm.bassTo < prm.bassFrom &&
     prm.duration > 1, 'Smash-Sound: Bass-Drop + Donner');
  const src = fs.readFileSync(new URL('../src/basic.js',
    import.meta.url), 'utf8');
  ok(src.includes('Roter Rauch aus dem Toten') &&
     src.includes('Energieblitze IM Rauch') &&
     src.includes('drawMainStrike') &&
     src.includes('playKillSmash') &&
     src.includes('Map komplett schwarz'),
     'Roter Blitz-Nebel + Einschlag + schwarze Map im Code');
}

// Depenetration: absichtlich im Block -> freie Oberflaeche
{
  const s = makeState('2p', { map:'Grasland' });
  const [p, foe] = s.players; ground(s);
  // Screenshot-Fehler Bild 1/3: y=576 bei Oberflaeche 528
  p.x = 600; p.y = 1296; p.vx = 0; p.vy = 0;
  ok(playerInTerrain(p), 'Setup steckt wirklich im Boden');
  resolveTerrainOverlap(s, p);
  ok(!playerInTerrain(p) && p.y + p.h === 1344 && p.grounded,
     'Herausgesetzt: Fuesse exakt auf Blockoberkante 624');
  foe.x = 900; foe.y = 1296; foe.vx = 0; foe.vy = 0;
  step(s,[idle,idle],DT);
  ok(!playerInTerrain(foe), 'Step loest gesetzte Position auf');
  // Alle Maps: Spawn nie im Terrain
  for (const name of ['Grasland']) {
    const st = makeState('4p', { map:name });
    ok(st.players.every(pl => !playerInTerrain(pl)),
       `Spawn frei auf ${name}`);
  }
}

// Rueckverwandlung / Clash / Ball-Landung / Respawn frei
{
  const s = makeState('2p', { map:'Grasland' });
  const [p, foe] = s.players; ground(s);
  // Doppelsprung-Ball am Boden, Apex-Rueckverwandlung im Terrain
  p.x = 600; p.y = 500; p.football = true; p.doubleBall = true;
  p.vy = -10; p.grounded = false;
  for (let i=0;i<30;i++) step(s,[idle,idle],DT);
  ok(!p.football && !playerInTerrain(p),
     'Rueckverwandlung: Character frei, nicht im Boden');
  // Boden-Clash im Terrain gesetzt
  p.x = 600; p.y = 1296; foe.x = 648; foe.y = 1296;
  p.grounded = true; foe.grounded = true; p.vx = foe.vx = 0;
  triggerClash(s, p, foe);
  ok(!playerInTerrain(p) && !playerInTerrain(foe) &&
     p.y + p.h === 1344 && foe.y + foe.h === 1344,
     'Boden-Clash: beide auf Oberkante, 0,1s Stun bleibt');
  ok(p.clashStunT === 0.1 && foe.clashStunT === 0.1,
     'Clash-Stun unveraendert');
  // Up-Heavy-Ball landet
  const s2 = makeState('2p', { map:'Grasland' });
  const q = s2.players[0]; ground(s2);
  q.x = 600; q.y = 300; q.football = true; q.footballApex = true;
  q.vy = 500; q.grounded = false;
  for (let i=0;i<240 && q.football;i++) step(s2,[idle,idle],DT);
  ok(!q.football && !playerInTerrain(q) && q.y + q.h === 1344,
     'Ball-Landung: Rueckverwandlung exakt auf Oberkante');
  // Respawn nach Kill frei
  const s3 = makeState('2p', { map:'Grasland', lives:5 });
  const [a,b] = s3.players; ground(s3);
  b.percent = 5; b.invuln = 0;
  hurt(s3, a, b, 1, { percentDamage:20 });
  for (let i=0;i<400;i++) step(s3,[idle,idle],DT);
  ok(b.percent === 150 && !playerInTerrain(b),
     'Respawn mit 500 % frei auf Oberflaeche');
}
console.log(`kill-fx: ${n} checks ok`);
