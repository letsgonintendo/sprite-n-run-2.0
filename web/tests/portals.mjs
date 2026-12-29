// Portale (Leon 2026-12-29 15:26): 2-3 Paare/Map als Boden-/
// Decken-Loecher, Symbol + dunkel/hell, Sog + Auswurf,
// beidseitig, Gegner nur Seite A fester Rhythmus.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, portalPairsForMap, updatePortals,
  updateEnemies, PORTAL_SPEC, clampPortalPairCount } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(clampPortalPairCount()===0&&clampPortalPairCount(0)===0&&
   clampPortalPairCount(5)===5&&clampPortalPairCount(99)===5&&
   clampPortalPairCount(-2)===0,'Portal-Regler 0-5, Standard AUS');
for (const map of MAPS) {
  for (let count=0;count<=5;count++)
    ok(portalPairsForMap(map,count).length===count,
      map.id+' exakt '+count+' Portalpaare');
  const pairs=portalPairsForMap(map,5);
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
    for (const portal of [q.a,q.b]) {
      const ch=map.grid[portal.ty][portal.tx];
      const ch2=map.grid[portal.ty][(portal.tx+1)%map.width];
      if (portal.orient==='floor')
        ok(portal.surface==='ground'&&portal.ty===map.grid.length-2&&
           ch==='#'&&ch2==='#',
          map.id+' Portal nur im echten Boden, nie Plattform/Wand');
      else
        ok(portal.surface==='platform-underside'&&ch==='='&&ch2==='=',
          map.id+' Portal nur unter Plattform, nie darauf/Wand');
    }
    ok(q.a.enemyExit&&!q.b.enemyExit&&q.a.x!==q.b.x,
      map.id+' A Gegner/B frei');
  }
  ok(pairs.some(q=>q.b.orient==='ceiling'),
    map.id+' mindestens ein Loch unter Plattform');
}
const s=makeState('2p',{mapId:'pipes',enemyCount:12,portalPairCount:3});
const pair=s.portals[0], p=s.players[0];
const place=(portal)=>{p.portalInside='';p.portalCd=0;p.portalSuck=null;p.portalPrev=null;p.vy=0;p.grounded=false;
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

// Leon 16:53: egal welche Ausfuehrung/Zustand, Beruehrung
// des Eingangs zieht immer hinein; auch schnell gesweept.
for (const [name,setup] of [
  ['Ball',q=>{q.football=true;}],
  ['Slide',q=>{q.slideT=0.4;q.attackKind='slide';q.attackT=0.4;}],
  ['Pound',q=>{q.poundPhase='fall';q.vy=1050;}],
  ['Dodge',q=>{q.dodgeT=0.3;}],
  ['Schild',q=>{q.shielding=true;}],
  ['Charge',q=>{q.charging=true;q.chargeT=1;}],
  ['Stun',q=>{q.screwStunT=1;}],
  ['Reconnect',q=>{q.reconnectT=2;}],
  ['Klettern',q=>{q.climbing=true;}],
]) {
  const st=makeState('2p',{mapId:'pipes',enemyCount:0,portalPairCount:3});
  const q=st.players[0], portal=st.portals[0].a;
  q.x=portal.x-q.w/2; q.y=portal.top-q.h;
  q.portalInside=''; q.portalCd=0; q.portalPrev=null; setup(q);
  updatePortals(st,0.016);
  ok(!!q.portalSuck,name+' beruehrt Eingang -> Sog');
}
{
  const st=makeState('2p',{mapId:'pipes',enemyCount:0,portalPairCount:3});
  const q=st.players[0], foe=st.players[1], portal=st.portals[0].a;
  q.x=portal.x-q.w/2; q.y=portal.top-q.h;
  q.heldBy=1; foe.holding=true;
  updatePortals(st,0.016);
  ok(!!q.portalSuck&&q.heldBy===-1&&!foe.holding,
    'Gegriffen beruehrt Eingang -> Sog, Grab geloest');
}
{
  const st=makeState('2p',{mapId:'pipes',enemyCount:0,portalPairCount:3});
  const q=st.players[0], portal=st.portals[0].a;
  q.x=portal.x-q.w/2; q.y=portal.top+30; q.vy=1050;
  q.portalPrev={x:q.x,y:portal.top-q.h-80};
  updatePortals(st,0.016);
  ok(!!q.portalSuck,'schnell durch Eingang gesweept -> Sog');
}
{
  // Ausgang erst herausfliegen lassen, erneutes Drauffallen
  // ist eine neue Beruehrung und zieht wieder hinein.
  const st=makeState('2p',{mapId:'pipes',enemyCount:0,portalPairCount:3});
  const q=st.players[0], portal=st.portals[0].b;
  q.x=portal.x-q.w/2;
  q.y=portal.orient==='ceiling'?portal.top+6:portal.top-q.h-2;
  q.vy=portal.orient==='ceiling'?560:-620;
  q.portalInside='0:b'; q.portalCd=0; q.portalPrev={x:q.x,y:q.y};
  updatePortals(st,0.016);
  ok(!q.portalSuck,'Herausfliegen loest nicht sofort wieder aus');
  q.vy=portal.orient==='ceiling'?-500:500;
  q.portalPrev={x:q.x,y:q.y};
  updatePortals(st,0.016);
  ok(!!q.portalSuck,'erneut Eingang beruehrt -> wieder Sog');
}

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
ok(html.includes('0–5 Portalpaare')&&html.includes('dunkel-Orange gehört zu')&&html.includes('niemals auf')&&html.includes('Egal, welche Ausführung'),'Hilfe erklaert Portale');
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(menus.includes("key:'portalPairCount'")&&menus.includes('numeric:[0,5]')&&
   menus.includes('portalPairCount:selection.portalPairCount')&&
   menus.includes('portalPairCount:cfg.portalPairCount')&&
   menus.includes('syncOnlineHostConfig')&&menus.includes('Portalpaare'),
  'Spieleinstellungen-Regler + AutoSave-Auswahl + Host/Lobby-Sync');
{
  const off=makeState('2p',{mapId:'pipes',enemyCount:12,portalPairCount:0});
  ok(off.portalPairCount===0&&off.portals.length===0&&
     !off.enemies.some(e=>e.type==='portal'),
    '0 = Portale aus, keine Portal-Waechter');
  const five=makeState('2p',{mapId:'pipes',enemyCount:12,portalPairCount:5});
  ok(five.portalPairCount===5&&five.portals.length===5,
    '5 Portalpaare im Spiel-State');
}
console.log(`portals tests ${n} ok`);
