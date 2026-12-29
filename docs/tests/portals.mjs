// Portale (Leon 2026-12-29 15:26): 2-3 Paare/Map als Boden-/
// Decken-Loecher, Symbol + dunkel/hell, Sog + Auswurf,
// beidseitig, Gegner nur Seite A fester Rhythmus.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, portalPairsForMap, updatePortals,
  updateEnemies, PORTAL_SPEC } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
for (const map of MAPS) {
  const pairs=portalPairsForMap(map);
  ok(pairs.length>=2&&pairs.length<=3,map.id+' 2-3 Portalpaare: '+pairs.length);
  ok(new Set(pairs.map(q=>q.symbol)).size===pairs.length,
    map.id+' jedes Paar eigenes Symbol');
  for (const q of pairs) {
    ok(q.a.shade==='dark'&&q.b.shade==='light'&&q.a.color!==q.b.color,
      map.id+' dunkel gehoert zu hell');
    ok(q.a.symbol===q.b.symbol&&q.a.symbol===q.symbol,
      map.id+' gleiches Symbol im Paar');
    ok(['floor','ceiling'].includes(q.a.orient)&&
       ['floor','ceiling'].includes(q.b.orient)&&q.a.orient==='floor',
      map.id+' horizontale Loecher, A im Boden');
    ok(q.a.enemyExit&&!q.b.enemyExit&&q.a.x!==q.b.x,
      map.id+' A Gegner/B frei');
  }
  ok(pairs.some(q=>q.b.orient==='ceiling'),
    map.id+' mindestens ein Loch unter Plattform');
}
const s=makeState('2p',{mapId:'pipes',enemyCount:12});
const pair=s.portals[0], p=s.players[0];
const place=(portal)=>{p.portalInside='';p.portalCd=0;p.portalSuck=null;
  p.x=portal.x-p.w/2;
  p.y=portal.orient==='ceiling'?portal.top+10:portal.top-p.h;};
place(pair.a);
ok(!updatePortals(s,0.016)&&p.portalSuck,'Beruehrung startet Sog');
ok(s.moveSoundQueue.includes('portalsuck'),'Sog-Sound');
let done=false; for(let i=0;i<40&&!done;i++) done=updatePortals(s,0.016);
ok(done&&Math.abs(p.x+p.w/2-pair.b.x)<1,'ausgespuckt am Partner B');
ok(p.portalCd===PORTAL_SPEC.cooldown,'Cooldown gegen Schleife');
ok(pair.b.orient==='ceiling'?p.vy===PORTAL_SPEC.exitDownVy
  :p.vy===PORTAL_SPEC.exitVy,'Auswurf-Impuls Richtung Loch');
ok(!updatePortals(s,0.016)&&!p.portalSuck,'Ausgang loest keine Schleife aus');
place(pair.b); updatePortals(s,0.016);
done=false; for(let i=0;i<40&&!done;i++) done=updatePortals(s,0.016);
ok(done&&Math.abs(p.x+p.w/2-pair.a.x)<1&&p.vy===PORTAL_SPEC.exitVy,
  'beidseitig B -> A, herausgeworfen nach oben');
ok(s.moveSoundQueue.includes('portal'),'Portal-Sound');
const plants=s.enemies.filter(e=>e.type==='portal');
ok(plants.length===s.portals.length,'ein Mini-Waechter je Paar');
ok(plants.every(e=>e.isMiniEnemy&&e.variant&&e.variant!=='plant'),'Waechter ist Mini-Character, keine Pflanze');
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
ok(basic.includes('portalsuck:[900,240')&&basic.includes('portalpeek'),
  'Sog-, Portal- und Peek-Sound');
ok(html.includes('dunkel-Orange gehört zu'),'Hilfe erklaert Portale');
console.log(`portals tests ${n} ok`);
