// online-115 (Leon 2026-12-29): Verlassen-Meldung drei
// Optionen, nur in der Lobby bleiben, Reconnect per Bereit,
// andere spielen ohne Pause weiter, persoenlicher Counter,
// unverwundbar exakt bis Counter-Ende, orange im-Spiel.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { makeState, step, setPlayerAway,
  startReconnectCounter, reconnectCounterVisual,
  RECONNECT_COUNTER_SECONDS } from '../src/basic.js';
import { createLockstep } from '../src/online.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const dt = 1 / 120;
const st = makeState('online', { localPlayer: 0, seed: 7,
  characters: ['leon', 'mori'], startPercent: 150 });
st.countdownT = 0; st.goT = 0;
st.players[1].percent = 94; st.players[1].coins = 3;
st.players[1].sprites = 2; st.players[1].roundWins = 1;
const x1 = st.players[1].x, y1 = st.players[1].y;

// Nur Lobby: away steht still, Zustand bleibt, unverwundbar
setPlayerAway(st, 1, true);
ok(st.players[1].away && st.players[1].invuln > 100,
  'away + unverwundbar in der Lobby');
for (let i = 0; i < 240; i++)
  step(st, [{ right: true }, { left: true, jumpPressed: true }], dt);
ok(st.players[1].x === x1 && st.players[1].y === y1,
  'away Character bewegt sich nicht');
ok(st.players[1].percent === 94 && st.players[1].coins === 3 &&
   st.players[1].sprites === 2 && st.players[1].roundWins === 1 &&
   st.players[1].charId === 'mori',
  'Score/Prozent/Character erhalten');
ok(st.players[0].x !== undefined && st.t > 1.9,
  'anderer spielt ohne Pause weiter');

// Reconnect-Counter: nur Rueckkehrer, Inputs neutral,
// unverwundbar exakt bis Counter-Ende
startReconnectCounter(st, 1);
ok(st.players[1].away === false &&
   st.players[1].reconnectT === RECONNECT_COUNTER_SECONDS &&
   st.players[1].invuln === RECONNECT_COUNTER_SECONDS,
  'Counter startet mit Invuln');
ok(reconnectCounterVisual(st, 1)?.label === '3',
  'Counter zeigt 3 fuer Rueckkehrer');
ok(reconnectCounterVisual(st, 0) === null,
  'Counter nicht fuer andere sichtbar');
const frames = Math.round(RECONNECT_COUNTER_SECONDS / dt);
for (let i = 0; i < frames - 1; i++)
  step(st, [{}, { right: true }], dt);
ok(st.players[1].reconnectT > 0 && st.players[1].invuln > 0,
  'kurz vor Ende noch unverwundbar');
ok(st.players[1].x === x1, 'Inputs waehrend Counter neutral');
step(st, [{}, { right: true }], dt);
ok(st.players[1].reconnectT === 0 && st.players[1].invuln === 0,
  'Invuln endet exakt mit Counter');
for (let i = 0; i < 60; i++) step(st, [{}, { right: true }], dt);
ok(st.players[1].x > x1, 'nach Counter wieder steuerbar');

// Snapshot-Roundtrip erhaelt alles (Reconnect-Pfad)
const snap = JSON.parse(JSON.stringify(st));
ok(snap.players[1].percent === 94 && snap.players[1].coins === 3,
  'Snapshot erhaelt Prozent/Score');

// Lockstep Solo: ohne Remote-Inputs weiter, lokal zaehlt
const ls = createLockstep({ delay: 2 });
const sent = ls.pushLocal(5);
ok(ls.takeSolo()?.remote === 0, 'solo Frame 0 neutral remote');
ok(ls.takeSolo() && ls.takeSolo()?.local === 5,
  'solo lokaler Input kommt an');
ok(ls.takeSolo() === null, 'solo wartet nur auf lokalen Input');

// Menue/CSS-Verdrahtung
const menus = readFileSync(new URL('../src/menus.js',
  import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css',
  import.meta.url), 'utf8');
const basic = readFileSync(new URL('../src/basic.js',
  import.meta.url), 'utf8');
for (const label of ['In Lobby und Spiel bleiben',
  'Nur in der Lobby bleiben', 'Lobby und Spiel verlassen'])
  ok(menus.includes(label), 'Option: ' + label);
ok(menus.includes("type:'to-lobby'") &&
   menus.includes("case 'to-lobby':"), 'to-lobby Protokoll');
ok(menus.includes('requestReconnect') &&
   menus.includes('Bereit – wieder ins Spiel'),
  'Bereit reconnectet');
ok(menus.includes('setOnlineAbsentRemote') &&
   basic.includes('takeSolo'), 'Solo-Weiterspiel verdrahtet');
ok(menus.includes('in-game') && menus.includes('🎮 im Spiel'),
  'im-Spiel Markierung Lobby');
ok(css.includes('.online-player.in-game') &&
   css.includes('#ff8c1a') && css.includes('#ffb066'),
  'orange Schrift + Umrandung');
ok(basic.includes('drawReconnectCounter') &&
   basic.includes('state.localPlayer'),
  'Counter nur Rueckkehrer gezeichnet');
ok(menus.includes("onlineSound('ready')") &&
   menus.includes("onlineSound('join')") &&
   menus.includes("onlineSound('leave')"),
  'Sounds Auswahl/Reconnect');

// Option 2 Hauptmenue, kein Auto-Pull (Leon online-115)
ok(menus.includes('kein Auto-Start') &&
   menus.includes('Start') &&
   menus.includes('zieht dich NICHT rein'),
  'Option 2 erklaert kein Auto-Pull');
const lobbyOnlyBlock=menus.slice(
  menus.indexOf('const lobbyOnly='),
  menus.indexOf('const leaveBoth='));
ok(lobbyOnlyBlock.includes("showScreen('main')") &&
   !lobbyOnlyBlock.includes("showScreen('onlineLobby')"),
  'Option 2 vor Start -> Hauptmenue statt Lobby-Screen');
const startBlock=menus.slice(menus.indexOf("case 'start':"),
  menus.indexOf("case 'i':"));
ok(startBlock.includes('onlineLobbyOnlyPreStart') &&
   startBlock.includes('NICHT ins Spiel') &&
   !startBlock.split('}else{')[0]
     .includes("showScreen('onlineLobby')"),
  'Start zieht Option-2-Spieler nicht rein, Screen bleibt');
ok(startBlock.includes('Option 1: Auto-Pull') &&
   startBlock.includes('startOnlineMatch'),
  'Option 1 behaelt Auto-Pull');
ok(menus.includes('maybeStartWithoutHost') &&
   menus.includes('absentHost:true'),
  'Host nur Lobby: Spiel startet ohne Host fuer Gast');
ok(menus.includes('active:false') &&
   menus.includes('Manuelle Entscheidung'),
  'Bereit vor Start hebt Nur-Lobby manuell auf');
const goBlock=menus.slice(menus.indexOf('function goLobbyOnly()'),
  menus.indexOf('// Reconnect per Bereit'));
ok(goBlock.includes("showScreen('main')"),
  'Option 2 im Match -> Hauptmenue, Beitritt manuell');


// online-115: Host-Start mit Bereiten, Nicht-Bereite ohne Kick,
// Host nur Lobby, Code-Nachjoinen ins laufende Spiel.
ok(menus.includes('Start mit Bereiten (Rest bleibt Lobby)') &&
   menus.includes('absentGuest') &&
   menus.includes('nicht gekickt'),
  'Host startet mit Bereiten, Rest bleibt Lobby ohne Kick');
const hostStartBlock=menus.slice(
  menus.indexOf("$('onlineStart')?.addEventListener"),
  menus.indexOf("$('onlineLeave')"));
ok(!hostStartBlock.includes('Beide müssen bereit sein') &&
   hostStartBlock.includes('const absentGuest=!remoteReady') &&
   hostStartBlock.includes('absentRemote:absentGuest'),
  'Host-Start nicht mehr an beide Bereit gebunden');
ok(startBlock.includes('msg.absentGuest') &&
   startBlock.includes('onlineLobbyOnly=true'),
  'Nicht-Bereiter bleibt nur Lobby statt Auto-Pull/Kick');
ok(menus.includes('maybeStartWithoutHost') &&
   menus.includes('absentHost:true,absentGuest:false'),
  'Gast-Bereit startet ohne Host, Host kommt per Bereit nach');
ok(menus.includes('lateJoin:true') &&
   menus.includes('per Code ins laufende Spiel gejoint') &&
   menus.includes('msg.lateJoin'),
  'Code-Nachjoinen ins laufende Spiel verdrahtet');
ok(menus.includes('onlineClientId') &&
   menus.includes("type:'room-full'") &&
   menus.includes('beide Plätze sind besetzt'),
  '2P-Grenze ehrlich: dritter Client bekommt Absage');
ok(basic.includes('setOnlinePlayerIdentity') &&
   menus.includes('startReconnectCounter?.(1)') &&
   menus.includes('sendOnlineSnapshot(1,{lateJoin:true'),
  'Late-Joiner: Snapshot + Counter + Unverwundbarkeit');
ok(menus.includes('Code bleibt erreichbar') &&
   menus.includes('freier Platz kann jederzeit nachjoinen'),
  'Lobby/Code waehrend Spiel erreichbar angezeigt');

console.log(`online-reconnect.mjs: ${n} Checks ok`);
