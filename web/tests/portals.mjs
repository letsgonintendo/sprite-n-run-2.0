// Portale (Leon 2026-12-29): beidseitig fuer Spieler, Gegner
// nur aus Seite A, fester Rein/Raus-Rhythmus.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, portalPairsForMap, updatePortals,
  updateEnemies, PORTAL_SPEC } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
for (const map of MAPS) {
  const pairs=portalPairsForMap(map);
  ok(pairs.length>=1,map.id+' hat Portal-Paar');
  ok(pairs.every(q=>q.a.enemyExit&&!q.b.enemyExit&&
    q.a.x!==q.b.x),map.id+' A Gegner/B frei');
}
const s=makeState('2p',{mapId:'pipes',enemyCount:12});
const pair=s.portals[0], p=s.players[0];
const enter=(portal)=>{p.portalInside='';p.x=portal.x-p.w/2;
  p.y=portal.top-p.h;return updatePortals(s,0.016);};
ok(enter(pair.a),'A betreten teleportiert');
ok(Math.abs(p.x+p.w/2-pair.b.x)<1&&p.portalCd===PORTAL_SPEC.cooldown,
  'kommt am zugehoerigen B heraus + Cooldown');
ok(!updatePortals(s,0.016),'Ausgang loest keine Schleife aus');
p.portalCd=0; p.portalInside='';
ok(enter(pair.b),'B betreten teleportiert zurueck');
ok(Math.abs(p.x+p.w/2-pair.a.x)<1,'beidseitig B -> A');
ok(s.moveSoundQueue.includes('portal'),'Portal-Sound');
const plants=s.enemies.filter(e=>e.type==='plant');
ok(plants.length===s.portals.length,'eine Pflanze je Paar');
ok(plants.every(e=>e.portalSide==='a'&&
  Math.abs(e.spawnX+e.w/2-s.portals[e.portalPair].a.x)<1),
  'Gegner nur aus Seite A, nie B');
const phases=[];
for (const t of [0,1.5,2.2,3.5,3.8,5.3,6.0,7.3]) {
  s.t=t; updateEnemies(s,0.001);
  ok(plants.every(e=>e.phase===plants[0].phase&&
    e.exposed===plants[0].exposed),'alle gleicher Rhythmus t='+t);
  phases.push(plants[0].exposed);
}
ok(phases[0]===0&&phases[2]===1&&phases[3]<1&&phases[4]===0&&
  phases[6]===1,'rein/raus wiederholt sich exakt');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
ok(basic.includes("portal:[520,1040")&&basic.includes('portalpeek'),
  'Portal- und Peek-Sound');
ok(html.includes('Farbgleiche Portalpaare'),'Hilfe erklaert Portale');
console.log(`portals tests ${n} ok`);
