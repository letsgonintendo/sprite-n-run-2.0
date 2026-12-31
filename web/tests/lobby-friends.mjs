// Spieler in der Lobby (Leon online-130): Lobby-Karte antippen,
// Einstellungen-Kategorie auch aus Pause, Freund/Blockiert-Status.
import assert from 'node:assert';
import fs from 'node:fs';
import { lobbyPlayerRelation, lobbyFriendAction }
  from '../src/online.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const own='WXYZ-6789', code='ABCD-2345';
ok(lobbyPlayerRelation({ownCode:own,code})==='stranger',
  'fremder spieler');
ok(lobbyPlayerRelation({ownCode:own,code:own})==='self','selbst');
ok(lobbyPlayerRelation({ownCode:own,code:null})==='unknown',
  'code fehlt ehrlich unknown');
let r=lobbyFriendAction({action:'add',name:'Leon',code,
  ownCode:own,friends:[],blocked:[{code,name:'Alt'}],
  requests:[{code,name:'Leon'}]});
ok(r.ok&&r.relation==='friend'&&r.friends[0].name==='Leon'&&
   !r.blocked.length&&!r.requests.length,
  'hinzufuegen raeumt blockiert/anfrage');
r=lobbyFriendAction({action:'remove',name:'Leon',code,ownCode:own,
  friends:r.friends,blocked:r.blocked,requests:r.requests});
ok(r.ok&&r.relation==='stranger'&&!r.friends.length,'entfernen');
r=lobbyFriendAction({action:'block',name:'Leon',code,ownCode:own,
  friends:[{code,name:'Leon'}],blocked:[],requests:[]});
ok(r.ok&&r.relation==='blocked'&&!r.friends.length&&
   r.blocked.length===1,'blockieren entfernt freund');
r=lobbyFriendAction({action:'unblock',name:'Leon',code,ownCode:own,
  friends:r.friends,blocked:r.blocked,requests:r.requests});
ok(r.ok&&r.relation==='stranger'&&!r.blocked.length,'entblocken');
ok(!lobbyFriendAction({action:'add',name:'Ich',code:own,
  ownCode:own}).ok,'selbst nicht hinzufuegen');
ok(!lobbyFriendAction({action:'add',name:'Alt',code:null,
  ownCode:own}).ok,'ohne code kein falscher freund');
// Hello traegt Freundescode in beide Richtungen.
ok(menus.includes("friendCode:typeof ownFriendCode!=='undefined'")&&
   menus.includes('friendCode:normalizeFriendCode(msg.friendCode)'),
  'hello friendcode senden+empfangen');
// Lobby-Karte antippen oeffnet Aktionen mit allen Funktionen.
for(const needle of ['lobbyPlayerActions','lobbyFriendAdd',
    'lobbyFriendRemove','lobbyFriendBlock','lobbyFriendUnblock',
    'Als Freund hinzufügen','Als Freund entfernen','Blockieren'])
  ok(html.includes(needle),'lobby aktionen html: '+needle);
ok(menus.includes("tappable?' tappable'")&&
   menus.includes('selectedLobbyPlayerSlot=')&&
   menus.includes('renderLobbyPlayerActions(players)')&&
   menus.includes("el.setAttribute('role','button')"),
  'lobby karte antippbar + tastatur');
ok(menus.includes('lobbyRelationText(pl)')&&
   menus.includes("'⭐ Freund'")&&
   menus.includes("'🚫 Blockiert'"),
  'status auf lobby karte');
// Eigene Kategorie in Einstellungen, Liste im Spiel-Stil.
const settings=html.slice(html.indexOf('id="screenSettings"'),
  html.indexOf('id="screenGameSettings"'));
ok(settings.includes('id="lobbyPlayersButton"')&&
   settings.includes('Spieler in der Lobby'),
  'kategorie in einstellungen');
ok(html.includes('id="screenLobbyPlayers"')&&
   html.includes('data-screen="lobbyPlayers"')&&
   html.includes('id="lobbyPlayersList"')&&
   html.includes('online-players lobby-players-list'),
  'settings screen liste im lobby stil');
ok(menus.includes("$('lobbyPlayersButton')")&&
   menus.includes("showScreen('lobbyPlayers')")&&
   menus.includes("case 'lobbyPlayers': showScreen('settings')")&&
   menus.includes('renderLobbyPlayersSettings()'),
  'kategorie verdrahtet + zurueck');
// Pause im Spiel erreicht Einstellungen und damit die Kategorie.
ok(menus.includes("$('pauseAllSettings')")&&
   menus.includes("settingsReturn='pauseSettings'")&&
   html.includes('id="pauseSettings"'),
  'pause weg zu spieler in der lobby');
// Aktionen speichern, melden und klingen passend, kein Doppel-Sound.
for(const needle of ["store.set('friends',result.friends)",
    "store.set('blockedFriends',result.blocked)",
    "'friend-add'","'friend-remove'","'friend-block'",
    "dataset.customSound='true'",
    "el.dataset?.customSound!=='true'"])
  ok(menus.includes(needle),'aktion speichern/sound: '+needle);
ok(css.includes('.online-player.tappable')&&
   css.includes('.lobby-player-actions')&&
   css.includes('.online-player.is-friend')&&
   css.includes('.online-player.is-blocked'),
  'css stil status aktionen');
ok(html.includes('online-137')&&sw.includes('online-137')&&
   menus.includes('online-130'),'cache bust online-130');
console.log(`lobby-friends: ${n} checks ok`);
