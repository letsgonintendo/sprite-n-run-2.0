// Punkt-Animation + Weiter/Beenden, CPU-Sequenz, Online 3 Balken
// (Leon, 2026-12-29).
import fs from 'node:fs';
import assert from 'node:assert';
import { makeState, step, winRound, ROUND_ANIM_SECONDS }
  from '../src/basic.js';
import { filterLobbies } from '../src/online.js';
let checks=0; const ok=(c,m)=>{assert(c,m);checks++;};
const neutral=()=>({left:false,right:false,up:false,down:false,
  jump:false,quick:false,special:false,shield:false,grab:false,
  pound:false,ladder:false,sprint:false,jumpPressed:false,
  quickPressed:false,specialPressed:false,shieldPressed:false,
  grabPressed:false,poundPressed:false,ladderPressed:false,
  sprintPressed:false,attack:false,attackPressed:false});

// --- Punkt-Animation: Runde gewonnen ---
{
  const st=makeState('cpu',{map:'Grasland',roundsToWin:2,
    lives:5,startPercent:150,characters:['leon','mori']});
  st.players[0].name='Leon'; st.players[1].name='CPU';
  ok(winRound(st,st.players[0])===true,'winRound');
  ok(st.players[0].roundWins===1,'Punkt genau einmal');
  ok(winRound(st,st.players[0])===false,'kein Doppelpunkt');
  ok(st.players[0].roundWins===1,'weiterhin 1');
  const im=st.roundIntermission;
  ok(im&&im.phase==='anim'&&im.winnerId===0,'Animation laeuft');
  ok(im.score.join(':')==='1:0','Punktestand 1:0');
  ok(st.pointCount===1,'Punkt-Sound-Zaehler');
  const x0=st.players[0].x;
  for(let i=0;i<120;i++)
    step(st,[{...neutral(),right:true},neutral()],1/120);
  ok(st.players[0].x===x0,'Gameplay friert in Animation');
  ok(st.roundIntermission.phase==='anim','noch Animation');
  for(let i=0;i<Math.ceil(ROUND_ANIM_SECONDS*120);i++)
    step(st,[neutral(),neutral()],1/120);
  ok(st.roundIntermission.phase==='menu','danach Weiter/Beenden');
  // Bot-Weiter zaehlt nicht (CPU-Slot)
  step(st,[neutral(),{...neutral(),jumpPressed:true}],1/120);
  ok(!!st.roundIntermission,'Bot waehlt nicht Weiter');
  step(st,[{...neutral(),jumpPressed:true},neutral()],1/120);
  ok(!st.roundIntermission,'Weiter startet naechste Runde');
  ok(st.round===2,'Runde 2');
}
// --- Match-Sieg: Animation, dann Winner Screen ---
{
  const st=makeState('cpu',{map:'Grasland',roundsToWin:1,
    characters:['leon','mori']});
  winRound(st,st.players[1]);
  ok(st.over&&st.winner===st.players[1],'Match-Sieger');
  ok(st.roundIntermission.matchOver===true,'Match-Animation');
  for(let i=0;i<Math.ceil(ROUND_ANIM_SECONDS*120)+2;i++)
    step(st,[neutral(),neutral()],1/120);
  ok(st.roundIntermission.phase==='menu','Winner-Menue Phase');
}
// --- Online: beide muessen Weiter waehlen ---
{
  const st=makeState('online',{map:'Grasland',roundsToWin:3,
    characters:['leon','mori'],localPlayer:0});
  winRound(st,st.players[0]);
  for(let i=0;i<Math.ceil(ROUND_ANIM_SECONDS*120)+2;i++)
    step(st,[neutral(),neutral()],1/120);
  step(st,[{...neutral(),jumpPressed:true},neutral()],1/120);
  ok(!!st.roundIntermission,'Online: einer reicht nicht');
  step(st,[neutral(),{...neutral(),jumpPressed:true}],1/120);
  ok(!st.roundIntermission,'Online: beide Weiter = naechste Runde');
}
// --- Lobby Liste: nur offene ---
{
  const list=[{code:'ABC234',open:true,map:'Grasland'},
    {code:'XYZ789',open:false,map:'Grasland'}];
  ok(filterLobbies(list,{map:'any'}).length===1,'nur offene Lobbys');
}
// --- HTML: Versus Online nur drei Balken ---
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const onlineSec=html.slice(html.indexOf('id="screenOnline"'),
  html.indexOf('</section>',html.indexOf('id="screenOnline"')));
ok((onlineSec.match(/cat-bar/g)||[]).length===3,'genau 3 Balken');
ok(onlineSec.includes('Raum erstellen')&&
   onlineSec.includes('Raum beitreten')&&
   onlineSec.includes('Lobby Liste'),'drei Kategorien');
ok(!onlineSec.includes('Sichtbarkeit')&&
   !onlineSec.includes('onlineJoinCode')&&
   !onlineSec.includes('Relay'),'kein Sichtbarkeit/Code/Relay dort');
const createSec=html.slice(html.indexOf('id="screenOnlineCreate"'),
  html.indexOf('id="screenOnlineJoin"'));
ok(createSec.includes('lobbyVisibility'),'Sichtbarkeit in Raum erstellen');
ok(createSec.includes('onlineQr'),'QR in Raum erstellen');
const joinSec=html.slice(html.indexOf('id="screenOnlineJoin"'),
  html.indexOf('id="screenOnlineLobby"'));
ok(joinSec.includes('onlineJoinCode'),'Code-Fenster in Beitreten');
const lobbySec=html.slice(html.indexOf('id="screenLobby"'),
  html.indexOf('id="screenItems"'));
ok(lobbySec.includes('lobbyFilterMap')&&
   !lobbySec.includes('friendAdd'),'Lobby nur Lobbys+Filter');
ok(html.includes('id="roundContinue"')&&
   html.includes('id="roundQuit"'),'Weiter/Beenden Balken');
// --- Menus: CPU-Sequenz verdrahtet ---
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
for(const needle of ['function slotModel','cpuStepActive',
  'openDifficulty(cpuSlot)','botLevels:selection.botLevels',
  'botSlots:slotModel().cpus','roundContinue',
  "showScreen('onlineLobby')","showScreen('onlineJoin')",
  "showScreen('onlineCreate')"])
  ok(menus.includes(needle),'menus: '+needle);
// Mikrofon-Einstellungen nur in Audio (Leon), Ausnahme
// online-118: Knopf "Mikrofon einstellen" in der Lobby nach
// Beitritt, oeffnet Audio ohne Lobby zu verlassen. Keine
// Mikrofon-Auswahl/Toggle in Online-Screens.
for(const id of ['screenOnline"','screenOnlineCreate',
    'screenOnlineJoin','screenOnlineLobby','screenLobby"',
    'screenOnlineConfig']){
  const i=html.indexOf('id="'+id);
  const sec=html.slice(i,html.indexOf('</section>',i));
  ok(!/Lautsprecher|voiceToggle|voiceMic|voiceSpeaker/
    .test(sec),'keine Mikrofon-Einstellung in '+id);
  if(id!=='screenOnlineLobby')
    ok(!/Mikrofon/.test(sec),'kein Mikrofon in '+id);
}
{
  const i=html.indexOf('id="screenOnlineLobby"');
  const sec=html.slice(i,html.indexOf('</section>',i));
  ok(sec.includes('id="onlineVoiceAudio"')&&
     sec.includes('Mikrofon einstellen'),
     'Mikrofon-einstellen-Knopf in Lobby');
  ok(menus.includes("audioReturn='onlineLobby'"),
     'Mikrofon einstellen zurueck zur Lobby');
  ok(sec.includes('onlineBackToGame') &&
     sec.includes('Lobby + Voice bleiben im Hintergrund offen'),
     'Zurueck ins Spiel, Lobby bleibt offen');
  ok(html.includes('lobbyIndicator') &&
     menus.includes("showScreen('onlineLobby'); renderOnlineLobby();"),
     'Lobby-Indikator mit Weg zurueck');
  ok(html.includes('lobbyNamePlates') &&
     menus.includes('lobby-name-plate') &&
     menus.includes('voiceSpeaking')&&
     menus.includes("screen!=='onlineLobby'")&&
     menus.includes('updateLobbySpeakingCards'),
     'Namensschilder unten links mit Sprech-Ring');
  ok(menus.includes('Online-Spiel startet') &&
     menus.includes('Offline/Bot-Spiel wird abgebrochen'),
     'Host-Start zieht alle ins Online-Spiel');
}
const audioSec=html.slice(html.indexOf('id="screenAudio"'),
  html.indexOf('</section>',html.indexOf('id="screenAudio"')));
ok(audioSec.includes('voiceMic')&&audioSec.includes('voiceSpeaker')&&
   audioSec.includes('voiceToggle'),'Mikrofon/Lautsprecher/Voice in Audio');
const settingsSec=html.slice(html.indexOf('id="screenSettings"'),
  html.indexOf('</section>',html.indexOf('id="screenSettings"')));
ok(settingsSec.includes('Online Konfiguration'),
  'Online Konfiguration Balken in Einstellungen');
ok(html.includes('id="screenOnlineConfig"')&&
   html.includes('id="onlineRelay"'),'Relay in Online Konfiguration');
// Raum-Ansicht (online-118): Code/Sichtbarkeit/Warten/Animation
const roomSec=html.slice(html.indexOf('id="screenOnlineLobby"'),
  html.indexOf('id="screenLobby"'));
for(const needle of ['Raum-Ansicht','onlineRoomCode',
    'onlineRoomVisibility','onlineRoomState','Warten auf Spieler',
    'onlineRoomInvite','onlineRoomQr','onlineRoomRetry',
    'onlinePlayer0','onlinePlayer1','onlinePlayer2','onlinePlayer3',
    'onlineReady','onlineStart','onlineLeave','Vier Spots P1–P4'])
  ok(roomSec.includes(needle),'raum-ansicht: '+needle);
ok(menus.includes('return [0,1,2,3].map')&&
   menus.includes('const players=currentLobbyPlayers()')&&
   menus.includes("'Spot frei'")&&
   menus.includes('1/4 Spots belegt'),
  'lobby vier spots p1-p4');
// Lobby Liste Balken-Stil minimal (Leon)
const lobbySec2=html.slice(html.indexOf('id="screenLobby"'),
  html.indexOf('id="screenItems"'));
ok(lobbySec2.includes('menu-list lobby-bars')&&
   lobbySec2.includes('lobby-filter-bar')&&
   lobbySec2.includes('id="lobbyList"'),
  'lobby liste balken-stil html');
ok(menus.includes('Spots · ')&&
   menus.includes('Öffentlich · ${e.code}')&&
   !menus.includes('${e.sprites} Sprites · ${e.lives'),
  'lobby balken nur host map spots sichtbarkeit code');
ok(joinSec.includes('onlineJoinRetry'),'beitreten erneut versuchen');
for(const needle of ['join-pop','leave-fade','onlineSound(\'join\')',
    "onlineSound('leave')",'Warten auf Spieler …',
    "showScreen('onlineLobby'); renderOnlineLobby();"])
  ok(menus.includes(needle),'menus raum: '+needle);
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
ok(css.includes('@keyframes online-join-pop')&&
   css.includes('@keyframes online-leave-fade'),'beitritt/verlassen animation css');
// Sichtbarkeit exakt oeffentlich/privat/nur Freunde
ok(menus.includes("['public'")&&menus.includes("['private'")&&
   menus.includes("['friends'")&&!menus.includes("['code',"),
  'sichtbarkeit drei optionen');
// Freundesfenster (Leon): Icon Hauptmenue, Panel rechts, 4 Kategorien,
// RS/L1/R1, Aktionen, nichts davon in Online
const mainSec=html.slice(html.indexOf('id="screenMain"'),
  html.indexOf('id="screenMode"'));
ok(mainSec.includes('friendsIcon'),'freunde-icon hauptmenue oben rechts');
for(const needle of ['friendsPanel','Freundesliste',
    'Freunde hinzufügen','Blockiert','ownFriendCode',
    'friendRequests','friendInvite','friendBlock','friendRemove',
    'Erhaltene Freundschaftsanfragen'])
  ok(html.includes(needle),'freundesfenster: '+needle);
const createSec2=html.slice(html.indexOf('id="screenOnlineCreate"'),
  html.indexOf('id="screenOnlineJoin"'));
ok(!createSec2.includes('friend'),'keine freunde in online erstellen');
ok(!onlineSec.includes('friend'),'keine freunde in versus online');
for(const needle of ['openFriends','closeFriends','setFriendsTab',
    'buttons?.[11]','friendBumper','blockedFriends',
    'friendRequests'])
  ok(menus.includes(needle),'menus freunde: '+needle);
ok(css.includes('.friends-panel')&&css.includes('right:0')&&
   css.includes('friends-slide-in'),'panel rechts css');
// Kategorie-Reihenfolge (Leon-Korrektur): 1 Freundesliste,
// 2 Freunde hinzufuegen, 3 Erhaltene Freundschaftsanfragen,
// 4 Blockiert. Blockieren nur ueber Freundesliste.
const tabOrder=['friendsTabList','friendsTabAdd',
  'friendsTabRequests','friendsTabBlocked']
  .map(id=>html.indexOf('id="'+id+'"'));
ok(tabOrder.every((v,i)=>v>=0&&(i===0||v>tabOrder[i-1])),
  'freunde kategorien reihenfolge 1-4');
const addBody=html.slice(html.indexOf('id="friendsBodyAdd"'),
  html.indexOf('id="friendsBodyRequests"'));
ok(addBody.includes('ownFriendCode')&&addBody.includes('friendAdd')&&
   !addBody.includes('friendRequests'),
  'freunde hinzufuegen ohne anfragen-liste');
// Nur EIN Kaestchen fuer den Code (Leon) + Benachrichtigung
ok((addBody.match(/<input/g)||[]).length===1&&
   addBody.includes('id="friendCode"')&&
   !addBody.includes('friendName')&&
   addBody.includes('ein Kästchen')&&
   addBody.includes('id="friendAddNotice"'),
  'freunde hinzufuegen nur ein code-kaestchen + benachrichtigung');
ok(menus.includes('function friendAddNotice')&&
   menus.includes('friendRequestOutcome({')&&
   menus.includes("onlineSound(ok?'join':'error')")&&
   menus.includes('sentFriendRequests')&&
   !menus.includes('friendName'),
  'anfrage benachrichtigung erfolg+fehler mit sound');
const reqBody=html.slice(html.indexOf('id="friendsBodyRequests"'),
  html.indexOf('id="friendsBodyBlocked"'));
ok(reqBody.includes('Erhaltene Freundschaftsanfragen')&&
   reqBody.includes('id="friendRequests"')&&
   !reqBody.includes('friendBlock'),
  'anfragen kategorie 3 ohne blockieren');
const blockedBody=html.slice(html.indexOf('id="friendsBodyBlocked"'),
  html.indexOf('</aside>',html.indexOf('id="friendsBodyBlocked"')));
ok(blockedBody.includes('id="blockedFriends"')&&
   !blockedBody.includes('friendBlock'),
  'blockiert kategorie 4 ohne blockieren');
const listBody=html.slice(html.indexOf('id="friendsBodyList"'),
  html.indexOf('id="friendsBodyAdd"'));
ok(listBody.includes('friendInvite')&&listBody.includes('friendBlock')&&
   listBody.includes('friendRemove'),
  'blockieren nur in freundesliste kategorie 1');
ok(menus.includes("['list','add','requests','blocked']")&&
   menus.includes("if(friendsTab!=='list'||!selectedFriend) return;")&&
   menus.includes('Blockierung aufheben'),
  'freunde tabs l1r1 + blockieren-guard + entblocken');
// CPU-Schwierigkeit Controller (Leon-Bug): nur Stufe, kein Spieler-Cursor
ok(menus.includes("screen==='character'&&!editorOpen()&&\n     !difficultyOpen"),
  'controller-charaktercursor bei schwierigkeit gesperrt');
ok(menus.includes('Controller steuert nur'),
  'schwierigkeit controller kommentar');
const navMoveSec=menus.slice(menus.indexOf('function navMove'),
  menus.indexOf('function navConfirm'));
ok(navMoveSec.indexOf('if(difficultyOpen)')<
   navMoveSec.indexOf('moveCharCursor'),
  'navMove schwierigkeit vor charaktercursor');
// Zurueckknopf in Schwierigkeits-Auswahl (Leon, 2026-12-29):
// sichtbar oben rechts im Fenster, Touch/Controller/Tastatur,
// genau ein Schritt zurueck, Stufe nur Entwurf bis Bestaetigen.
const diffSec=html.slice(html.indexOf('id="difficultyPopup"'),
  html.indexOf('id="roundMenu"'));
ok(diffSec.includes('id="difficultyBack"')&&
   diffSec.includes('menu-back-top difficulty-back')&&
   diffSec.includes('Zurück zur CPU-Charakterwahl'),
  'schwierigkeit zurueckknopf sichtbar oben rechts');
ok(css.includes('.difficulty-back{position:absolute')&&
   css.includes('.difficulty-back.pad-focused'),
  'schwierigkeit zurueckknopf css+fokusindikator');
ok(menus.includes("$('difficultyBack')?.addEventListener('click'")&&
   menus.includes('if(difficultyOpen) backCharChain();'),
  'schwierigkeit zurueck touch/klick');
ok(navMoveSec.includes("list.findIndex(e=>e.id==='difficultyBack')")&&
   navMoveSec.includes("el?.id==='difficultyBack'"),
  'schwierigkeit zurueck per controller-navigation erreichbar');
const navConfirmSec=menus.slice(menus.indexOf('function navConfirm'),
  menus.indexOf('function navBack'));
ok(navConfirmSec.includes("el?.id==='difficultyBack'"),
  'schwierigkeit zurueck per controller bestaetigen');
const navBackSec=menus.slice(menus.indexOf('function navBack'),
  menus.indexOf('function navStart'));
ok(navBackSec.includes('if(difficultyOpen){ backCharChain(); return; }'),
  'schwierigkeit controller-zurueck-taste');
ok(menus.includes("e.code==='Escape'&&screen==='character') backChar(0)"),
  'schwierigkeit tastatur esc zurueck');
const setDiffSec=menus.slice(menus.indexOf('function setDifficulty'),
  menus.indexOf('function openDifficulty'));
ok(setDiffSec.includes('difficultyDraftLevel=lv')&&
   !setDiffSec.includes('selection.botLevels[slot]=lv')&&
   !setDiffSec.includes('saveSelection()'),
  'schwierigkeit stufe nur entwurf bis bestaetigen');
ok(menus.includes('difficultyOriginalLevel=selection.botLevels')&&
   menus.includes('selection.botLevels[slot]=lv;\n  if(slot===slotModel().cpus[0]) selection.botLevel=lv;\n  saveSelection(); refreshSettings();'),
  'schwierigkeit bestaetigen uebernimmt stufe');
ok(menus.includes('difficultyDraftLevel=null; difficultyOriginalLevel=null;'),
  'schwierigkeit zurueck verwirft entwurf');
console.log(`round-cpu-online.mjs: ${checks} Checks gruen`);

// 3-2-1-Countdown (Leon): Bewegung erst nach LOS, deterministisch
{
  const {makeState:mk, step:st, startCountdown, countdownNumber,
    countdownVisual, COUNTDOWN_SECONDS}=await import('../src/basic.js');
  const s=mk('cpu',{map:'Grasland'});
  startCountdown(s);
  ok(countdownNumber(s)===3,'countdown startet bei 3');
  const x0=s.players[0].x;
  const right={right:true};
  for(let i=0;i<65;i++) st(s,[right,null],1/60);
  ok(s.players[0].x===x0,'countdown: keine Bewegung');
  ok(countdownNumber(s)===2,'countdown 2 nach 1s (Leon online-118)');
  for(let i=0;i<130;i++) st(s,[right,null],1/60);
  ok(s.countdownT===0&&s.goT>0,'countdown Start erreicht');
  const x1=s.players[0].x;
  for(let i=0;i<45;i++) st(s,[right,null],1/60);
  ok(s.players[0].x!==x1,'nach Start beweglich');
  ok(COUNTDOWN_SECONDS===3,'countdown dauer 3s, jede Zahl 1s');
  const v0=countdownVisual({countdownT:3,goT:0});
  ok(v0.label==='3'&&v0.alpha===0&&v0.y<0.25,'zahl faellt unsichtbar von oben');
  const vFade=countdownVisual({countdownT:3-0.4,goT:0});
  ok(vFade.y>0.25&&vFade.alpha>0&&vFade.alpha<1,'zahl fadet mittlere obere haelfte ein');
  const vLand=countdownVisual({countdownT:3-0.5,goT:0});
  ok(vLand.landed&&vLand.alpha===1&&Math.abs(vLand.y-0.42)<0.02,'zahl landet zentrum');
  const vJig=countdownVisual({countdownT:3-0.6,goT:0});
  ok(vJig.scale!==1||vJig.rotation!==0,'zahl jigglet minimal');
  const vOut=countdownVisual({countdownT:3-0.97,goT:0});
  ok(vOut.alpha<0.2,'zahl despawnt vor naechster');
  const vStart=countdownVisual({countdownT:0,goT:0.4});
  ok(vStart.label==='Start!'&&vStart.landed,'Start! landet wie zahl');
  console.log('round-cpu-online countdown ok');
}
