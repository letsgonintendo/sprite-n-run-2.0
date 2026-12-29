// Random Map (Leon 2026-12-29): jede Runde andere Map,
// keine direkte Wiederholung, Online-Seed deterministisch.
import fs from 'node:fs';
import assert from 'node:assert';
import { makeState, winRound, randomMapForRound,
  RANDOM_MAP_NAME, isRandomMapChoice } from '../src/basic.js';
import { MAPS } from '../src/maps.js';
let checks=0; const ok=(c,m)=>{assert(c,m);checks++;};

ok(isRandomMapChoice(RANDOM_MAP_NAME),'Random-Wahl erkannt');
ok(MAPS.length===17,'17 Maps im Pool');
for(const seed of [1,42,987654321]){
  let prev=null;
  for(let round=1;round<=60;round++){
    const m=randomMapForRound(seed,round,prev);
    ok(m&&m.id!==prev,`Seed ${seed} Runde ${round} keine Wiederholung`);
    prev=m.id;
  }
  ok(randomMapForRound(seed,7).id===randomMapForRound(seed,7).id,
    'gleicher Seed gleiche Map');
}
// Lokales/Bot-Match: Rundenfolge wechselt bis Matchende.
{
  const st=makeState('cpu',{map:RANDOM_MAP_NAME,seed:424242,
    roundsToWin:99,lives:5,coinCount:12,enemyCount:6,enemyLevel:4,portalPairCount:3,
    characters:['leon','mori']});
  ok(st.randomMap===true,'Random aktiv');
  const seen=[st.mapId];
  for(let r=0;r<25;r++){
    ok(winRound(st,st.players[r%2])===true,'Runde gewonnen');
    ok(st.mapId!==seen[seen.length-1],'neue Map != vorherige');
    ok(st.map.id===st.mapId&&st.mapName===st.map.name,'Map-State sync');
    ok(st.coins.length===12,'Muenzen neue Map');
    ok(st.enemies.length===6,'Gegner neue Map');
    ok(st.portals.length>=2,'Portale neue Map');
    ok(st.message.includes(st.mapName),'naechste Map angezeigt');
    seen.push(st.mapId);
    st.roundIntermission=null;
  }
  ok(new Set(seen).size>8,'wirklich verschiedene Maps: '+seen.join(','));
}
// Online: Host-Seed in Config => beide Clients gleiche Folge.
{
  const a=makeState('online',{map:RANDOM_MAP_NAME,seed:777,
    roundsToWin:99,characters:['leon','mori'],localPlayer:0});
  const b=makeState('online',{map:RANDOM_MAP_NAME,seed:777,
    roundsToWin:99,characters:['leon','mori'],localPlayer:1});
  for(let r=0;r<12;r++){
    ok(a.mapId===b.mapId,'online gleiche Map Runde '+(r+1));
    winRound(a,a.players[0]); winRound(b,b.players[0]);
    a.roundIntermission=null; b.roundIntermission=null;
  }
  ok(a.mapId===b.mapId,'online gleiche Map nach 12 Runden');
}
// Feste Map bleibt fest.
{
  const st=makeState('cpu',{map:'Grasland',seed:9,roundsToWin:99,
    characters:['leon','mori']});
  winRound(st,st.players[0]);
  ok(st.randomMap===false&&st.mapName==='Grasland','feste Map bleibt');
}
// UI/Online-Verdrahtung.
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
for(const needle of ['MAP_CHOICES = [RANDOM_MAP_NAME',
  'Jede Runde eine andere Map',
  'randomMap:isRandomMapChoice(selection.course)',
  'randomMap:isRandomMapChoice(cfg.course)',
  'seed:Math.floor(Math.random()*1e9)+1',
  "window.__snr2?.state?.mapId"])
  ok(menus.includes(needle),'menus: '+needle);
console.log(`random-map: ${checks} checks ok`);
