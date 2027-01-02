// Sprite N Run 2.0 — Menues exakt aus 1.0 (V71) uebernommen:
// Startbildschirm, Hauptmenue, Versus Lokal/Online, Modus, Map,
// Charakter, Player Card, Foto-Modus, Steuerungs-Hub, Einstellungen,
// Hilfe, Lobby, Items, Pause (Foto + Einstellungen im Spiel),
// Winner Screen. Kategorien + Zurueck wie 1.0, Doppelt-Tap wie V66.
// Spiel dahinter: 2.0 Movement (Crash Dummy), Hooks window.__snr2.
// bind-full-1: Kontextmenue aus, Rechtsklick belegbar
const mouseButtonName=b=>['Linksklick','Mittelklick','Rechtsklick','Maustaste 4 (Zurück)','Maustaste 5 (Vor)'][b]||`Maustaste ${b+1}`;
import { MAPS } from './maps.js?v=online-202';
import { createMusicEngine, themeForCourse, createSfxMixer,
  playOrchestralMenuSound, matchEndKindFor,
  MENU_SOUND_POLICY, menuSoundForScreen }
  from './music.js?v=online-202';
import { pickGermanVoice, splitTtsSentences,
  DEVICE_TTS_RATE, DEVICE_TTS_PITCH }
  from './device-tts.js?v=online-202';
import { drawPortrait, drawSoulSprite, preloadMatchAssets, atlasReady, onAtlasLoad, preloadIdleStrip }
  from './art.js?v=online-202';
import { parseChatInput, sanitizeChatText, chatAvailable,
  appendChatMessage, visibleChatFeed, chatFeedOpacity,
  chatMessageVisible, visibleChatMessages, chatButtonPlacement }
  from './chat.js?v=online-202';
import { createOnlineSession, createDirectory, preloadPeerJs,
  normalizeRoomCode, buildInviteLink, parseInviteCode,
  diagnosisText, drawQr, makeFriendCode, normalizeFriendCode,
  sanitizeFriends, addFriendLocal, friendRequestOutcome,
  lobbyPlayerRelation, lobbyFriendAction,
  filterLobbies, OFFICIAL_SERVER_NAME, OFFICIAL_ROOM_CODE,
  normalizeServerUrl, resolveServerUrl, DEFAULT_SERVER_URL,
  INPUT_PACKET_EVERY, inputPacketMessage,
  adaptiveDelayFrames,
  inputResyncMessages, applyInputMessage,
  VOICE_SAMPLE_RATE, VOICE_CHUNK_SAMPLES,
  voiceEncodeChunk, voiceDecodeChunk, sanitizeTtsText,
  speakingLevelDecision, supportsCompactInput,
  chunkSnapshotMessage, createSnapshotReassembler }
  from './online.js?v=online-202';
// Gleiche futuristische Figur wie im Spiel (Leon, Art-Overhaul)
// statt alter Portrait-Bilder: Auswahl, Player Card, Backdrop.
// player = Spieler-Slot 0-3 (Trim in Spielerfarbe) oder
// null fuer Katalog ohne Spieler; t = Zeit fuer den
// Idle-Bob der Figur (Standard: jetzt, nicht Phase 0).
// online-165: Portraits animiert statt Standbild - ein
// gemeinsamer Ticker zeichnet alle sichtbaren Portrait-
// Canvases mit Idle-Sequenz neu (~12 fps reicht fuer Idle).
const _portraitDraws=new Set(); let _portraitTicking=false;
function registerPortrait(c,draw){
  _portraitDraws.add({c,draw});
  if(_portraitTicking)return; _portraitTicking=true;
  let last=0;
  const tick=now=>{ requestAnimationFrame(tick);
    // Idle-Vorschau ueberall ruhig (~12 fps), Auswahl-
    // Bestaetigung (Peace+Drehung) fluessiger (~30 fps).
    const confirming=[..._portraitDraws].some(e=>
      e.c._confirmStart&&now-e.c._confirmStart<900);
    if(now-last<(confirming?33:80))return; last=now;
    for(const e of [..._portraitDraws]){
      if(e.c.isConnected===false){_portraitDraws.delete(e);continue;}
      if(e.c.offsetParent!==null||e.c.closest?.('#overlay'))e.draw();
    } };
  requestAnimationFrame(tick);
}
function portraitCanvas(id, w = 150, h = 210, player = null,
    t = (typeof performance !== 'undefined'
      ? performance.now() : Date.now()) / 1000) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; c.className = 'char-portrait';
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  const scale = Math.min(w / 92, h / 128);
  const draw = () => { g.clearRect(0, 0, w, h);
    const now=(typeof performance !== 'undefined' ? performance.now() : Date.now());
    const cp=c._confirmStart?(now-c._confirmStart)/900:null;
    drawPortrait(g, id, player, w / 2 - 18 * scale, h - 100 * scale, scale,
      now / 1000, cp!==null?{confirm:Math.min(1,cp)}:null); };
  draw(); registerPortrait(c,draw);
  if (!atlasReady(id)) { const off = onAtlasLoad(done => {
    if (done === id || done === 'idle-strip') { off(); if (c.isConnected !== false) draw(); } }); }
  return c;
}
import { restoreMissingConfig, writeAutoSave,
  exportConfigCode, applyConfigCode }
  from './autosave.js?v=online-202';
import { RANDOM_MAP_NAME, isRandomMapChoice,
  clampTouchLayoutCenter, touchLayoutPreview, FOV_SPECS, clampFov, fovOrientation, normalizeFovByOrientation, HUD_ELEMENTS, HUD_PLAYER_COLORS, normalizeHudByPlayer, defaultHudConfig, hudElementCenter, canvasSizeForStage, splitScreenViewports, playerCountForMode, defaultDeviceAssign, normalizeDeviceAssign, assignDeviceSwap,
  slotModelFor, characterSelectionStep, effectivePadIndex } from './basic.js?v=online-202';
import { directPad, directControllerStatusText,
  connectDirectWebHid, connectDirectWebBluetooth,
  disconnectDirectController } from './direct-controller.js?v=online-202';
const $ = id => document.getElementById(id);
const overlay = $('overlay');
const CHARACTERS = [
  ['leon','Leon','#ffd83d'],['mori','Mori','#ff7a00'],
  ['can','Can der Kongo','#2e7d5b'],['marek','Militär Marek','#6b7c3f'],['bollec','Bollec der Informatiker','#3157d5'],
  ['eduard','Eduard der Eisen-Spion','#ff4757'],['astronaut','Sprite Bro Eins','#3ec6ff'],
  ['ninja','Spuraito Bruo Zuwai','#e63946'],['cowboy','Jesse der Cowboy','#c98d4e'],
  ['waldlaeuferin','Aiyana die Waldläuferin','#35d07a'],['piratin','Mara die Piratin','#2a97a3'],
  ['ritter','Bruno der Ritter','#b9c6d8'],['roboter','BOLT der Roboter','#2ed3b7'],
  ['magierin','Luna die Magierin','#9775fa'],['samurai','Kenji der Samurai','#4a72b0'],
  ['wikingerin','Freya die Wikingerin','#e2703a'],['detektiv','Emil der Detektiv','#c9b18a'],
  ['rennfahrerin','Nina die Rennfahrerin','#e63946'],['cyberpunk','Nova die Cyberpunkerin','#ff2e88'],
];
const MAP_NAMES = MAPS.map(m=>m.name); // 17 Maps aus 1.0, angepasst
const MAP_CHOICES = [RANDOM_MAP_NAME, ...MAP_NAMES];
const SETTING_DEFS = [
  {key:'botLevel',label:'🤖 CPU-Stufe (Bot-Level)',numeric:[1,10],fmt:v=>v===10?'Stufe 10/10 – Unbesiegbar ⚠🔥':`Stufe ${v}/10`},
  {key:'starsToWin',label:'Sprites zum Sieg',numeric:[1,99],fmt:v=>`${v} Sprites`},
  {key:'roundsToWin',label:'Rundensiege zum Match',numeric:[1,99],fmt:v=>`${v}`},
  {key:'lives',label:'Leben pro Runde',numeric:[1,100],fmt:v=>v>=100?'∞':`${v}`},
  // Start-Prozent pro Leben (Leon): 0 = ohne Prozent, ein
  // schadenmachender Treffer = tot; bis 999 %. Standard 500 %.
  {key:'startPercent',label:'💯 Start-Prozent pro Leben',numeric:[0,999],
   step:10,sliderStep:1,
   fmt:v=>v<=0?'Ohne % – 1 Treffer':`${v} %`},
  {key:'rouletteRate',label:'?-Block-Anzeige Tempo',values:[4.5,7,10],fmt:v=>v<=4.5?'Ruhig':v>=10?'Schnell':'Normal'},
  {key:'customMoves',label:'Custom Moves (Long Jump + Backflip)',values:[false,true],fmt:v=>v?'An':'Aus'},
  {key:'sound',label:'Sound',values:[false,true],fmt:v=>v?'An 🔊':'Aus 🔇'},
  // Audio (Leon, 2026-12-29): Stimmen, Sounds und Hintergrund-
  // musik getrennt 0-100% in Einstellungen/Audio (Tabelle wie
  // Grafik), Hauptmenue + Pause synchron. Alte Musik-Lautstaerke
  // wird als Hintergrundmusik uebernommen (Migration unten).
  {key:'voiceVolume',label:'🗣 Stimmen',numeric:[0,100],step:5,audio:true,fmt:v=>`${v}%`},
  {key:'sfxVolume',label:'💥 Sounds',numeric:[0,100],step:5,audio:true,fmt:v=>`${v}%`},
  {key:'musicVolume',label:'🎵 Hintergrundmusik',numeric:[0,100],step:5,audio:true,fmt:v=>`${v}%`},
  // Chat-/Voice-Sichtbarkeit (Leon online-41): in Audio,
  // Auto-Save ueber selection, sofort wirksam.
  {key:'showTranscriptMessages',label:'🎙️ Speech-to-Text-Nachrichten',values:[true,false],audio:true,fmt:v=>v?'Anzeigen':'Ausblenden'},
  {key:'showChatMessages',label:'💬 Alle Chat-Nachrichten',values:[true,false],audio:true,fmt:v=>v?'Anzeigen':'Ausblenden'},
  {key:'hearTts',label:'🤖 /t KI-Stimme',values:[true,false],audio:true,fmt:v=>v?'Hören':'Blockieren'},
  // YouTube parallel (Leon 22:18): ambient mischt Spielaudio mit
  // YouTube/PiP statt es als playback zu verdraengen.
  {key:'youtubeParallel',label:'▶️ YouTube parallel (Miniplayer)',values:[false,true],audio:true,fmt:v=>v?'An – Audio mischt':'Aus'},
  // Grafikeinstellungen (Leon): aktuell NUR FOV, als Tabellen-
  // zeile in der Grafik-Tabelle (Hauptmenue + Pause). Neue
  // Grafik-Einstellungen spaeter hier mit graphics:true anlegen,
  // sie erscheinen dann automatisch als weitere Tabellenzeile.
  // FOV je Ausrichtung: horizontal 50-160%, vertikal 20-160%.
  {key:'zoom',label:'👁 FOV (Kamera)',range:[50,160],step:5,graphics:true,
   fmt:v=>`${Math.round(v*100)}%`},
  {key:'coinCount',label:'🪙 Münzen auf der Map',numeric:[0,50],fmt:v=>v===0?'Aus':`${v}`},
  {key:'enemyCount',label:'👾 Gegner auf der Map',numeric:[0,50],fmt:v=>v===0?'Aus':`${v}`},
  // Direkt unter der Gegner-Anzahl (Leon): Gegner-Schwierigkeit
  // wie Bot-Stufe, Standard 4. Ab 6 = 2 Hits, ab 9 = 3 Hits.
  {key:'enemyLevel',label:'👾 Gegner-Schwierigkeit',numeric:[1,10],
   fmt:v=>`Stufe ${v} · ${v>=9?3:v>=6?2:1} Hit${v>=6?'s':''}`},
  // Portale an/aus + Anzahl (Leon 17:16): Regler wie alle
  // anderen, 0 = aus, maximal 5 Portalpaare.
  {key:'portalPairCount',label:'🌀 Portalpaare',numeric:[0,5],
   fmt:v=>v===0?'Aus':`${v} Paar${v===1?'':'e'}`},
  {key:'mapPreviewMode',label:'🗺 Map Preview (Minus/View/Create)',values:['hold','toggle'],fmt:v=>v==='toggle'?'Umschalten':'Halten'},
  {key:'floorOff',label:'🕳 Boden für alle Maps entfernen',values:[false,true],fmt:v=>v?'An – Maps ohne Boden':'Aus – Boden bleibt'},
];
// Auto-Save (Leon): fehlende Konfig aus Snapshot exakt
// wiederherstellen, jede Speicherung egal wo schreibt den
// Snapshot neu, damit alles in jede folgende Version bleibt.
try{ restoreMissingConfig(localStorage); }catch{}
let autoSaveTimer=null;
const scheduleAutoSave=()=>{
  if(autoSaveTimer) return;
  autoSaveTimer=setTimeout(()=>{ autoSaveTimer=null;
    try{ writeAutoSave(localStorage); }catch{} },250);
};
const store = {
  get(k,d){ try{ const v=localStorage.getItem('snr2-'+k); return v?JSON.parse(v):d; }catch{ return d; } },
  set(k,v){ try{ localStorage.setItem('snr2-'+k,JSON.stringify(v)); }catch{}
    scheduleAutoSave(); },
};
// Auch direkte localStorage-Schreibungen (Bindings/DeviceAssign/
// InputMode in basic.js) einsammeln: regelmaessig + beim
// Verlassen/Verstecken der Seite.
if(typeof setInterval==='function')
  setInterval(()=>{ try{ writeAutoSave(localStorage); }catch{} },15000);
addEventListener('beforeunload',()=>{
  try{ writeAutoSave(localStorage); }catch{} });
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) try{ writeAutoSave(localStorage); }catch{} });
const selection = Object.assign({
  mode:'cpu', characters:['eduard','waldlaeuferin','eduard','astronaut'],
  course:'Grasland', botLevel:7, botLevels:[7,7,7,7], starsToWin:5, roundsToWin:2, lives:5,
  startPercent:150,
  rouletteRate:7, customMoves:true, sound:true, musicVolume:70,
  voiceVolume:100, sfxVolume:70, showTranscriptMessages:true,
  showChatMessages:true, hearTts:true,
  micId:'default', speakerId:'default', youtubeParallel:false,
  youtubeMode:false, // Leon online-199: Standard Aus, Knopf versteckt
  youtubeUrl:'', youtubeMiniOpen:false, youtubeMiniMinimized:false, youtubeMiniPos:null,
  youtubeMiniPosByOrientation:null, zoom:1.25,
  zoomByOrientation:{landscape:1.25,portrait:0.55}, hudByPlayer:null,
  coinCount:12, enemyCount:0, enemyLevel:4, portalPairCount:0,
  mapPreviewMode:'hold', floorOff:false, customMap:null, customCharacter:null,
  itemRules:{dose:'both',coin:'both'},
}, store.get('selection',{}));
// FOV je Ausrichtung (Leon): alter gespeicherter zoom-Wert ist
// der horizontale Wert; vertikal startet bei 55% und wird ab
// dann getrennt gespeichert. Drehen ueberschreibt nie den
// Wert der anderen Ausrichtung.
const viewportSizeNow=()=>{
  const vv=window.visualViewport;
  const w=vv?.width>=80?vv.width:innerWidth;
  const h=vv?.height>=80?vv.height:innerHeight;
  return {width:w,height:h};
};
let fovOrientationNow=fovOrientation(
  viewportSizeNow().width,viewportSizeNow().height);
selection.zoomByOrientation=normalizeFovByOrientation(
  selection.zoomByOrientation,selection.zoom);
selection.zoom=selection.zoomByOrientation[fovOrientationNow];
delete selection.graphicsQuality; delete selection.touchVisibility;
for(const k of ['voiceVolume','sfxVolume','musicVolume'])
  selection[k]=Math.max(0,Math.min(100,
    Math.round(Number(selection[k])||0)||(k==='voiceVolume'?100:70)));
if(store.get('selection',{}).voiceVolume===0) selection.voiceVolume=0;
if(store.get('selection',{}).sfxVolume===0) selection.sfxVolume=0;
if(store.get('selection',{}).musicVolume===0) selection.musicVolume=0;
selection.hudByPlayer=normalizeHudByPlayer(selection.hudByPlayer);
selection.enemyLevel=Math.max(1,Math.min(10,Math.round(selection.enemyLevel)||4));
selection.portalPairCount=selection.portalPairCount===undefined?0:
  Math.max(0,Math.min(5,Math.round(Number(selection.portalPairCount)||0)));
for(const k of ['showTranscriptMessages','showChatMessages','hearTts'])
  selection[k]=selection[k]!==false;
selection.youtubeParallel=store.get('selection',{}).youtubeParallel===true;
// YouTube Mode nur An, wenn ausdruecklich gespeichert An.
// Altstand ohne Feld = Aus, Knopf standardmaessig versteckt.
selection.youtubeMode=store.get('selection',{}).youtubeMode===true;
if(!selection.youtubeMode){
  selection.youtubeMiniOpen=false;
  selection.youtubeMiniMinimized=false;
}
selection.botLevels=[0,1,2,3].map(i=>Math.max(1,Math.min(10,
  Math.round(Number(selection.botLevels?.[i]))||selection.botLevel||7)));
selection.startPercent=Math.max(0,Math.min(999,
  Math.round(Number(selection.startPercent))||0))||150;
if(store.get('selection',{}).startPercent===0) selection.startPercent=0;
// Standard-Wechsel 500 -> 150 % (Leon, 2026-12-29): unveraenderter
// alter Standard wird einmalig umgestellt. Wer danach bewusst
// wieder 500 % einstellt, behaelt sie (Flag verhindert Re-Migration).
// Standard-Wechsel Portale/Gegner AUS (Leon 30.12.):
// unveraenderte alte Standards (3 Portalpaare / 6 Gegner)
// werden einmalig auf Aus gestellt; eigene andere Werte
// bleiben, danach bewusst wieder An bleibt (Flag).
if(!store.get('portalsEnemiesOffMigrated',false)){
  const savedSel=store.get('selection',{});
  if(savedSel.portalPairCount===3) selection.portalPairCount=0;
  if(savedSel.enemyCount===6) selection.enemyCount=0;
  store.set('portalsEnemiesOffMigrated',true);
  store.set("selection",selection);
}
if(!store.get('startPercent150Migrated',false)){
  if(store.get('selection',{}).startPercent===500)
    selection.startPercent=150;
  store.set('startPercent150Migrated',true);
  store.set("selection",selection);
}
const fovSpecNow=()=>FOV_SPECS[fovOrientationNow];
const fovRangeNow=()=>[Math.round(fovSpecNow().min*100),
  Math.round(fovSpecNow().max*100)];
const fovLabelNow=()=>'👁 FOV (Kamera · '+
  (fovOrientationNow==='portrait'?'Vertikal':'Horizontal')+')';
const fovFmtNow=v=>`${Math.round(v*100)}%`+
  (Math.abs(v-fovSpecNow().def)<1e-9?' (Standard)'
    :Math.abs(v-fovSpecNow().min)<1e-9?' (Minimum)':'');
function syncFovOrientation(forced){
  const vp=viewportSizeNow();
  const next=(forced==='portrait'||forced==='landscape')?forced
    :fovOrientation(vp.width,vp.height);
  selection.zoomByOrientation=normalizeFovByOrientation(
    selection.zoomByOrientation,selection.zoomByOrientation?.landscape);
  if(next!==fovOrientationNow){
    fovOrientationNow=next;
    selection.zoom=selection.zoomByOrientation[next];
    saveSelection();
  } else selection.zoom=selection.zoomByOrientation[next];
  document.body.dataset.orientation=next;
  return next;
}
const saveSelection = () => { store.set('selection', selection);
  preloadSelectionAssets(); };
// Atlas/BG der gewaehlten Map + Charaktere schon bei der
// Auswahl laden (Runde 2B), nicht erst im Match. Random
// Map hat noch keine Map -> nur Charaktere. Dedupliziert
// ueber die Asset-Caches in art.js, daher billig.
function preloadSelectionAssets(course = selection.course,
    characters = selection.characters) {
  try {
    const map = MAPS.find(mp => mp.name === course);
    // Gegner-Atlanten gleich mitladen (Mini-Gegner-Charaktere
    // folgen CHAR_IDS[(i*5+3)%19], basic.js makeEnemies).
    const enemies=Array.from({length:selection.enemyCount||0},
      (_,i)=>CHARACTERS[(i*5+3)%CHARACTERS.length][0]);
    preloadMatchAssets({ deco: map?.theme?.deco,
      characters:[...characters,...enemies] });
  } catch {}
}
preloadSelectionAssets(); // gespeicherte Auswahl ab Menue-Start
// Alte Musik wieder wie 1.0 (Leon): Main Theme im Startmenue
// (erster Tap entsperrt Audio auf iOS), Settings-Lounge in den
// Einstellungen, Map-Thema im Spiel, Jingle bei Start/Sieg.
// Lautstaerke + Sound-Schalter kommen aus den Einstellungen.
const music = createMusicEngine({ volume: (selection.musicVolume ?? 70) / 100 });
let musicTheme = null, musicGestured = false;
let musicWaitingForStart=false, musicStartReached=false;
// Kein Ducking (Leon online-41): Musik/Sounds werden beim
// Sprechen, bei /t oder STT niemals leiser. Die Lautstaerken
// bleiben exakt die eingestellten Werte. iOS wuerde sonst
// per Audio-Session/Voice-Processing selbst absenken, darum
// Session explizit setzen: Playback ohne Mikrofon, erst
// direkt vor Capture Play-and-Record, danach Playback.
function setAudioSessionType(type){
  try{
    if(navigator.audioSession&&navigator.audioSession.type!==type)
      navigator.audioSession.type=type;
  }catch{}
}
const youtubeParallelNow=()=>!!(selection.youtubeParallel||
  (selection.youtubeMode&&selection.youtubeMiniOpen));
setAudioSessionType(youtubeParallelNow()?'ambient':'playback');
let mediaSessionWired=false;
function musicShouldPlay(){
  return !!(selection.sound&&musicTheme&&
    !(musicWaitingForStart&&!musicStartReached)&&screen!=='pause');
}
// iOS-Miniplayer/Dynamic Island (Leon): Die laufende Spielmusik
// meldet sich als Media Session, damit ein eingeblendeter
// Miniplayer sie nicht cancelt. Pause/Stop aus dem Miniplayer
// werden nicht als Spiel-Pause uebernommen; echte Pause bleibt
// das Pause-Menue, Sound aus bleibt Sound aus, Countdown still.
function syncMediaSession(){
  try{
    const ms=navigator.mediaSession; if(!ms) return;
    if(youtubeParallelNow()){
      // YouTube besitzt Miniplayer/Now-Playing; Spiel meldet
      // sich nicht dagegen und cancelt nichts.
      try{ ms.metadata=null; ms.playbackState='none';
        for(const a of ['play','pause','stop'])
          ms.setActionHandler(a,null);
      }catch{}
      mediaSessionWired=false; return;
    }
    if(!mediaSessionWired){
      mediaSessionWired=true;
      const keep=()=>{ if(musicShouldPlay()) applyMusic();
        else syncMediaSession(); };
      for(const action of ['play','pause','stop']){
        try{ ms.setActionHandler(action,keep); }catch{}
      }
    }
    if(typeof MediaMetadata==='function'){
      ms.metadata=new MediaMetadata({
        title:'Sprite N Run Musik',
        artist:'Sprite N Run 2.0',
        album:musicTheme||'Spiel',
        artwork:[
          {src:'icon-192.png',sizes:'192x192',type:'image/png'},
          {src:'icon-512.png',sizes:'512x512',type:'image/png'}]});
    }
    ms.playbackState=musicShouldPlay()?'playing':
      (musicTheme?'paused':'none');
  }catch{}
}
function applyMusic() {
  try {
    music.setVolume((selection.musicVolume ?? 70) / 100);
    music.setMuted(!selection.sound);
    if (!musicShouldPlay()) { syncMediaSession(); return; }
    // Spielmusik erst exakt bei Start!/Bing (Leon): waehrend
    // Countdown bleibt es still, Gesten/Visibility starten sie nicht.
    refreshAudioSession();
    music.unlock?.();
    if (music.current() !== musicTheme) music.start(musicTheme);
    else if (music.isPaused?.()) music.resume();
    syncMediaSession();
  } catch { /* Musik darf nie das Spiel blockieren */ }
}
function setMusic(theme) {
  musicTheme = theme;
  if (musicGestured) applyMusic();
}
function waitForGameMusic(theme){
  musicTheme=theme; musicWaitingForStart=true;
  musicStartReached=false;
  try{ music.stop(); music.prepare?.(theme); }catch{}
}
addEventListener('snr-countdown-start',()=>{
  // Naechste Runde: Musik hart aus, erst wieder bei Start!.
  // Random Map: Thema der neuen Runden-Map vorbereiten.
  const mapId=window.__snr2?.state?.mapId;
  if(mapId) waitForGameMusic(themeForCourse(mapId));
  else if(musicTheme&&musicTheme!=='menu'&&musicTheme!=='settings')
    waitForGameMusic(musicTheme);
});
addEventListener('snr-game-start',()=>{
  musicStartReached=true;
  if(musicWaitingForStart&&!screen){
    musicWaitingForStart=false; applyMusic();
  }
});
// Erster Tap/Klick/Taste entsperrt Audio (iOS), dann laeuft das
// Main Theme im Startmenue wie in 1.0 (V71).
for (const type of ['pointerdown', 'keydown', 'touchend']) {
  addEventListener(type, () => {
    if (!musicGestured) { musicGestured = true; if (!musicTheme) musicTheme = 'menu'; }
    // AudioSession synchron in der Geste setzen (iOS Safari):
    // Playback ohne Mikrofon, Play-and-Record nur bei Capture.
    refreshAudioSession();
    applyMusic();
  }, true);
}
// Miniplayer/PiP/Dynamic Island/Fokuswechsel canceln die Musik
// nicht: Hidden pausiert nicht mehr. iOS darf den AudioContext
// trotzdem interrupten; dann bei Rueckkehr/Fokus/Pageshow und
// in der naechsten Geste wieder resumen. Pause-Menue, Sound aus
// und Countdown-Stille bleiben ueber musicShouldPlay() hart.
document.addEventListener('visibilitychange', () => {
  try { applyMusic(); } catch {}
});
addEventListener('focus',()=>{ try{ applyMusic(); }catch{} });
addEventListener('pageshow',()=>{ try{ applyMusic(); }catch{} });
let profiles = store.get('profiles', null) ||
  [1,2,3,4].map(i=>({name:'Spieler '+i, fav:'astronaut', bg:'Grasland', banner:'Sprite'}));
// Persistierte Profile validieren (online-104): kaputter
// Index / altes bg-Objekt darf Menues nicht crashen/bloaten.
if(!Array.isArray(profiles)||!profiles.length)
  profiles=[1,2,3,4].map(i=>({name:'Spieler '+i, fav:'astronaut', bg:'Grasland', banner:'Sprite'}));
for(const pr of profiles){
  if(typeof pr.name!=='string') pr.name='Spieler';
  if(typeof pr.bg!=='string') pr.bg=pr.bg?.name||'Grasland';
  if(typeof pr.banner!=='string') pr.banner='Sprite';
}
let activeProfile = store.get('activeProfile', 0);
if(!Number.isInteger(activeProfile)||activeProfile<0||
   activeProfile>=profiles.length) activeProfile=0;
const saveProfiles = () => { store.set('profiles',profiles); store.set('activeProfile',activeProfile); };

let screen = 'title', flow = false, versus = 'local', picking = 0;
let onlineSession=null, onlineInMatch=false, onlineLocalPaused=false,
  onlineInputHistory=[], onlinePendingRemote=[],
  onlineLastPacketFrame=-99, onlineLastSentMask=null,
  onlineRemotePaused=false;
// Nur-in-Lobby/Reconnect (Leon online-41): Match laeuft fuer
// die anderen ohne Pause weiter, Rueckkehr per Bereit.
let onlineMatchRunning=false, onlineLobbyOnly=false,
  onlineRemoteLobbyOnly=false, onlineMatchInfo=null,
  onlineStoredSnapshot=null, onlineReconnectPending=false;
let chosen = [false,false], panelReturn = null, controlsReturn = 'settings';
let difficultyOpen=false, difficultyDone=false;
let difficultyDraftLevel=null, difficultyOriginalLevel=null;
let roundMenuOpen=false;
let settingsReturn = 'main', gameSettingsReturn = 'main', pauseReturn = false, graphicsReturn = 'settings';
let hudReturn='settings', hudPlayer=0, hudElement='badge';
const screenEls = {};
document.querySelectorAll('[data-screen]').forEach(el=>{ screenEls[el.dataset.screen]=el; });

// --- Ausgrauen NUR nicht ausgewaehlte Balken (.cat-bar) im
// Hauptmenue, Layout-Auswahlmenue (Steuerungs-Hub) und Pause-
// Settings/Grafik-Balken, Leon 25.12. Einstellungsmenue,
// Tastenbelegung/Editor und alle anderen anklickbaren Elemente
// im Bild grauen NICHT aus. ---
const DIM_SCREENS=new Set(['settings','controlsHub','pauseSettings','online']); // Hauptmenue bleibt farbig (Leon online-41)
const isDimRoot=root=>!!root&&DIM_SCREENS.has(root.dataset?.screen);
const isBar=el=>!!el?.matches?.('.cat-bar');
const MENU_POINT_SEL='.cat-bar,.menu-bar,.menu-item,.map-card,.char-card,'+
  '.item-cell,.panel-btn,.mapping-bind,.title-start,.photo-controls button';
const menuPoints=root=>root?[...root.querySelectorAll(MENU_POINT_SEL)]
  .filter(el=>el.id!=='menuBackTop'):[];
function selectMenuPoint(el,root){
  if(!el) return;
  root=root||el.closest?.('[data-screen]')||
    el.closest?.('#editorPanel,.difficulty-popup')||overlay;
  for(const other of menuPoints(root)){
    const on=other===el;
    other.classList.toggle('selected',on);
    other.classList.toggle('focused',on);
    other.classList.toggle('is-focused',on);
    other.classList.toggle('menu-dimmed',isDimRoot(root)&&isBar(other)&&!on);
    if(other.dataset) other.dataset.selected=on?'true':'false';
    other.setAttribute?.('aria-selected',on?'true':'false');
  }
}
function clearDimmed(root){
  for(const el of menuPoints(root)) el.classList.remove('menu-dimmed');
}
function normalizeMenuSelection(root,keep){
  if(!isDimRoot(root)&&root?.dataset?.screen!=='main'){ clearDimmed(root); return; }
  const points=menuPoints(root);
  if(!points.length) return;
  const chosen=(keep&&points.includes(keep)&&keep)||
    points.find(el=>el.classList.contains('selected'))||points[0];
  selectMenuPoint(chosen,root);
}
function clearMenuSelection(root){
  for(const el of menuPoints(root)){
    el.classList.remove('selected','focused','is-focused','menu-dimmed',
      'main-armed','double-armed');
    if(el.dataset){ el.dataset.selected='false'; el.dataset.armed='false'; }
    el.setAttribute?.('aria-selected','false');
  }
}
// --- Doppelt-Tap wie 1.0 V66: cat-bar erst auswaehlen, dann oeffnen ---
let armed = null;
function clearArm(){ armed?.classList.remove('main-armed','double-armed');
  if(armed?.dataset) armed.dataset.armed='false'; armed=null; }
document.addEventListener('click', e=>{
  if(window.__snrBindingCapture&&
     !e.target.closest?.('#editorLayoutTop')){
    e.preventDefault(); e.stopPropagation();
    e.stopImmediatePropagation(); return;
  }
  const el = e.target.closest?.(MENU_POINT_SEL);
  if(!el || el.id==='menuBackTop' || e.target.closest?.('.editor-item')) return;
  const root=el.closest?.('[data-screen]')||
    el.closest?.('#editorPanel,.difficulty-popup')||overlay;
  if(isDimRoot(root)||root?.dataset?.screen==='main'){
    selectMenuPoint(el,root); // Hauptmenue farbig, andere Dim-Menues grau
    queueMicrotask(()=>{
      if(el.isConnected) selectMenuPoint(el,root);
      else if(screenEls[screen]) normalizeMenuSelection(screenEls[screen]);
    });
  } else clearDimmed(root); // Map/Charakter etc.: nichts ausgrauen
  if(el.dataset?.single==='true') return; // Grafik-Balken: direkt verstellen
  if(!el.matches('.cat-bar')) return; // Belegung: ein Klick = neu belegen (Leon)
  if(!(e.detail>0)) return; // Tastatur/Controller direkt
  if(armed!==el){
    clearArm(); armed=el;
    el.classList.add('main-armed','double-armed');
    el.dataset.armed='true';
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
  } else clearArm();
}, true);

function showScreen(name){
  clearArm(); screen=name;
  window.__snrNavReset?.();
  document.body.dataset.screen=name||'';
  overlay.classList.toggle('hidden',!name);
  document.body.classList.toggle('menu-open',!!name);
  document.body.classList.toggle('playing',!name);
  for(const [key,el] of Object.entries(screenEls)){
    el.classList.toggle('screen-active',key===name);
    el.classList.toggle('hidden',key!==name);
  }
  if(name){
    const el=screenEls[name];
    if(isDimRoot(el)||name==='main') clearMenuSelection(el);
    else clearDimmed(el); // Auswahl (Map/Charakter) bleibt, kein Ausgrauen
    el?.classList.remove('dive-in'); void el?.offsetWidth; el?.classList.add('dive-in');
    paintCatBars(el);
  }
  if(!name){ applyGraphics(); applyTouchLayout(); } // Gameplay: Touch sichtbar
  if(name&&!['pause','settings','help','items','profile','controlsHub',
    'pauseSettings','graphics','hudConfig','audio','youtubeMode','gameSettings',
    'myDefault','lobbyPlayers'].includes(name)){
    musicWaitingForStart=false; musicStartReached=false;
  }
  if(name==='pause') { try { music.pause(); } catch {} }
  // Winner Screen behaelt das Victory-/Defeat-Thema aus
  // showResult (Sound/Map-Runde), kein Main Theme darueber.
  else if(name&&name!=='result') setMusic(['settings','help','items','profile','controlsHub',
    'pauseSettings','graphics','hudConfig','audio','youtubeMode','gameSettings',
    'myDefault','lobbyPlayers'].includes(name) ? 'settings' : 'menu');
  if(name==='main') refreshMain();
  if(name==='settings'||name==='gameSettings'||name==='myDefault')
    refreshSettings();
  if(name==='profile') refreshProfile();
  if(name==='character') refreshCharacter();
  if(name==='map') refreshMap();
  if(name==='photo') drawPhoto();
  if(name==='graphics') refreshGraphics();
  if(name==='audio'){ refreshAudio(); refreshAudioDevices(); }
  if(name==='youtubeMode') refreshYoutubeMode();
  if(name==='hudConfig') renderHudConfig();
  if(name==='lobbyPlayers') renderLobbyPlayersSettings();
  if(name) normalizeMenuSelection(screenEls[name]);
  updateMenuBackTop();
  // Cursor startet in jedem Auswahlmenue auf dem ersten
  // auswaehlbaren Punkt (Leon); Charakterwahl hat eigene
  // Spieler-Cursor, dort startet jeder auf dem ersten Character.
  if(name&&name!=='character') queueMicrotask(()=>{
    if(screen===name&&!editorOpen()) navSyncFocus(false);
  });
}
function paintCatBars(root){
  if(!root) return;
  const bars=[...root.querySelectorAll('.cat-bar')];
  bars.forEach((el,i)=>{
    const dist=i; // erster Punkt gross, Rest kleiner/Fade wie 1.0
    if(isDimRoot(root)||root.dataset?.screen==='main'){
      el.classList.toggle('selected',i===0);
      el.dataset.selected=i===0?'true':'false';
    }
    el.dataset.distance=String(dist);
    const small=innerHeight<540||innerWidth<760;
    el.dataset.stage=small?'small':'large';
    // Balken-Hitbox (Leon): kein X-Versatz je Position und keine
    // Index-Skalierung mehr. Jeder Balken bleibt exakt an seiner
    // Stelle, nur der ausgewaehlte wird groesser (CSS, Anker
    // linke Kante), die Hitbox wandert nicht nach rechts.
    el.style.setProperty('--fly-scale','1');
    el.style.setProperty('--fly-x','0px');
    el.style.setProperty('--fly-opacity','1');
    el.style.setProperty('--fly-sat','1');
  });
}
function toast(msg,ms=2200){
  const t=$('toast'); if(!t) return;
  t.textContent=msg; t.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t=setTimeout(()=>t.classList.add('hidden'),ms);
}
const charName=id=>(CHARACTERS.find(c=>c[0]===id)||[])[1]||id;
function refreshMain(){
  const el=$('menuSummary'); if(!el) return;
  el.textContent=`🪪 ${profiles[activeProfile].name} · ${charName(selection.characters[0])} vs. `+
    `${charName(selection.characters[1])} · ${selection.course} · ${selection.starsToWin} Sprites · `+
    `${selection.roundsToWin} Rundensiege`;
}
// Zurueck exakt wie 1.0 goBack()
function editorOpen(){
  const panel=$('editorPanel');
  return !!panel&&!panel.classList.contains('hidden');
}
function closeEditor(){
  editorCleanup?.();
  const panel=$('editorPanel');
  panel?.classList.add('hidden');
  panel?.classList.remove('pad-bind-center','pad-bind-centering');
  if(panel) delete panel.dataset.bindKind;
  document.body.classList.remove('editor-open');
  showScreen('controlsHub');
}
// Kleiner Zurueckknopf oben rechts in jedem Menue (nicht Titel/Spiel)
function updateMenuBackTop(){
  const btn=$('menuBackTop'); if(!btn) return;
  const show=!difficultyOpen&&(editorOpen()||(!!screen&&screen!=='title'));
  btn.classList.toggle('hidden',!show);
  btn.dataset.screen=editorOpen()?'editor':(screen||'');
}
function goBack(){
  if(editorOpen()){ closeEditor(); return; }
  if(window.__snr2?.photoCam?.active){ exitGamePhoto(); return; }
  switch(screen){
    case 'main': showScreen('title'); break;
    case 'mode': flow=false; showScreen('main'); break;
    case 'online': flow=false;
      // Zurueck online = Spiel+Lobby verlassen (Leon):
      // erst Ja/Nein, Ja geht ins Hauptmenue, Nein bleibt.
      if(onlineSession)
        showLeaveOptions();
      else leaveOnline(true);
      break;
    case 'onlineCreate': case 'onlineJoin':
      showLeaveOptions();
      break;
    case 'onlineLobby':
      showLeaveOptions();
      break;
    case 'lobby': showScreen('online'); break;
    case 'character':
      if(difficultyOpen){ backCharChain(); break; }
      // Zurueck-Kette (Leon): erst eine Wahl nach der anderen
      // aufheben, erst wenn keiner mehr gewaehlt hat zur Map.
      if(backCharChain()) break;
      if(versus==='online') showScreen('online');
      else if(flow) showScreen('map'); else showScreen('main');
      break;
    case 'map':
      if(panelReturn==='character'){panelReturn=null;showScreen('character');}
      else if(versus==='online') showScreen('online');
      else if(flow) showScreen('mode'); else showScreen('main');
      break;
    case 'items':
      // Items ist Unterpunkt der Spieleinstellungen (Leon).
      if(panelReturn==='character'){panelReturn=null;showScreen('character');}
      else showScreen('gameSettings');
      break;
    case 'gameSettings': showScreen(gameSettingsReturn||'main'); break;
    case 'myDefault': showScreen('settings'); break;
    case 'lobbyPlayers': showScreen('settings'); break;
    case 'profile': case 'photo': showScreen('main'); break;
    case 'settings': showScreen(settingsReturn||'main'); break;
    case 'controlsHub': showScreen(controlsReturn||'settings'); break;
    case 'deviceAssign': showScreen('controlsHub'); break;
    case 'pauseSettings': showScreen('pause'); break;
    case 'graphics': showScreen(graphicsReturn||'pauseSettings'); break;
    case 'audio': showScreen(audioReturn||'settings'); break;
    case 'youtubeMode': showScreen('settings'); break;
    case 'onlineConfig': showScreen('settings'); break;
    case 'serverHosting': case 'devTools':
      showScreen('settings'); break;
    case 'hudConfig': showScreen(hudReturn||'settings'); break;
    case 'help': showScreen('settings'); break;
    case 'pause': resumeGame(); break;
    case 'result': toast('Erst bestätigen – dann geht es zur Map-Wahl.'); break;
  }
}
function startMatch(){
  saveSelection();
  showScreen(null);
  $('startBar')?.classList.add('hidden');
  // Jeder seinen eigenen Character: gewaehlte Namen ins Spiel
  window.__snr2?.start(selection.mode,
    selection.characters.map(id=>charName(id)),
    { map:selection.course,
      randomMap:isRandomMapChoice(selection.course),
      seed:Math.floor(Math.random()*1e9)+1,
      spritesToWin:selection.starsToWin,
      roundsToWin:selection.roundsToWin, lives:selection.lives,
      botLevel:selection.botLevel, botLevels:selection.botLevels,
      botSlots:slotModel().cpus, coinCount:selection.coinCount,
      enemyCount:selection.enemyCount, enemyLevel:selection.enemyLevel,
      portalPairCount:selection.portalPairCount,
      rouletteRate:selection.rouletteRate,
      customMoves:selection.customMoves,
      mapPreviewMode:selection.mapPreviewMode, floorOff:selection.floorOff,
      customMap:selection.customMap, customCharacter:selection.customCharacter,
      itemRules:selection.itemRules,
      characters:selection.characters,
      startPercent:selection.startPercent,
      sound:selection.sound, musicVolume:selection.musicVolume,
      sfxVolume:selection.sfxVolume, voiceVolume:selection.voiceVolume });
  const mapId = window.__snr2?.state?.mapId ||
    MAPS.find(mp => mp.name === selection.course)?.id;
  waitForGameMusic(themeForCourse(mapId || 'menu'));
}
function resumeGame(){
  if(onlineInMatch){
    onlineLocalPaused=false;
    onlineSession?.send({type:'resume'});
    if(onlineRemotePaused){
      toast('⏸ Mitspieler pausiert noch – kurz warten …');
      return;
    }
  }
  playMenuSound('resume'); showScreen(null); window.__snr2?.suppressPadJump?.(); window.__snr2?.resume();
  if(musicWaitingForStart&&musicStartReached){
    musicWaitingForStart=false; applyMusic();
  }else if(musicWaitingForStart){
    try{ music.stop(); }catch{} // Countdown laeuft noch: still
  }else{
    const mapId = window.__snr2?.state?.mapId ||
      MAPS.find(mp => mp.name === selection.course)?.id;
    setMusic(themeForCourse(mapId || 'menu'));
  } }

// --- Titel / Hauptmenue ---
// Menue-Sounds (Leon): Navigation/Bestaetigen/Zurueck,
// Sounds-Kategorie, leise, kein Doppel-Sound.
let menuAudioCtx=null, menuSfxMixer=null;
// Alle Menue-SFX (playMenuSound, playDifficultySound,
// onlineSound) ueber den Limiter/Mixer statt direkt auf
// destination (Runde 2B). Stimmen/TTS bleiben auf ihrem
// eigenen voiceGain (Stimmen-Kategorie).
function menuSfxOut(){
  if(!menuSfxMixer)
    menuSfxMixer=createSfxMixer({audioContext:menuAudioCtx});
  return menuSfxMixer.input()||menuAudioCtx.destination;
}
function playPageFoldSound(){
  // Dumpfes Falten zwischen Seiten: gefiltertes Rauschen,
  // kein Ton/Klick, nur in Menues ausser Hauptmenue.
  try{
    menuAudioCtx=menuAudioCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(menuAudioCtx.state==='suspended') menuAudioCtx.resume();
    const spec=MENU_SOUND_POLICY.pageFold;
    const t0=menuAudioCtx.currentTime;
    const len=Math.floor(menuAudioCtx.sampleRate*spec.duration);
    const buf=menuAudioCtx.createBuffer(1,len,menuAudioCtx.sampleRate);
    const data=buf.getChannelData(0);
    let smooth=0;
    for(let i=0;i<len;i++){
      const u=i/len;
      smooth=smooth*0.82+(Math.random()*2-1)*0.18;
      data[i]=smooth*Math.sin(Math.PI*u);}
    const src=menuAudioCtx.createBufferSource(); src.buffer=buf;
    const filter=menuAudioCtx.createBiquadFilter();
    filter.type='lowpass';
    filter.frequency.setValueAtTime(spec.lowpassFrom,t0);
    filter.frequency.exponentialRampToValueAtTime(
      spec.lowpassTo,t0+spec.duration);
    const g=menuAudioCtx.createGain();
    g.gain.setValueAtTime(selection.sfxVolume/100*0.35,t0);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+spec.duration);
    src.connect(filter); filter.connect(g);
    g.connect(menuSfxOut()); src.start(t0);
  }catch{}
}
function playBindingTriadSound(){
  // Tastenbelegung erfolgreich: froehlicher Dreiton
  // aufsteigend versetzt, kurz harmonisch wie ein Ton.
  if(!selection.sound||selection.sfxVolume<=0) return;
  try{
    menuAudioCtx=menuAudioCtx||new (window.AudioContext||window.webkitAudioContext)();
    if(menuAudioCtx.state==='suspended') menuAudioCtx.resume();
    playOrchestralMenuSound(menuAudioCtx, menuSfxOut(),
      MENU_SOUND_POLICY.keyBinding, selection.sfxVolume/100*0.22);
  }catch{}
}
function playMenuSound(kind=false){
  if(!selection.sound||selection.sfxVolume<=0) return;
  const policy=menuSoundForScreen(screen);
  // Im Spiel: Button-Press ohne Sound.
  if(!policy) return;
  // Nur Hauptmenue-Auswahl: Bestaetigungston.
  if(policy==='confirm'){
    try{
      menuAudioCtx=menuAudioCtx||new (window.AudioContext||window.webkitAudioContext)();
      if(menuAudioCtx.state==='suspended') menuAudioCtx.resume();
      playOrchestralMenuSound(menuAudioCtx, menuSfxOut(),
        'confirm', selection.sfxVolume/100*0.20);
    }catch{}
    return;
  }
  // Alle anderen Menues: nur dumpfes Seiten-Falten.
  playPageFoldSound();
}

// Absicherung (Leon, Test 3NQY7A): Lobby/Match verlassen oder
// ins Hauptmenue nur mit Ja/Nein-Bestaetigung, versehentliches
// Zurueck wirft niemanden raus. Nein = alles bleibt wie es ist.
let confirmLeaveOpen=false;
function confirmLeave(question,action,onNo=null){
  if(confirmLeaveOpen) return;
  confirmLeaveOpen=true;
  playMenuSound('back');
  const box=document.createElement('div');
  box.id='confirmLeaveBox';
  box.style.cssText='position:fixed;inset:0;z-index:10000;'+
    'display:flex;align-items:center;justify-content:center;'+
    'background:rgba(8,10,24,.72);padding:20px';
  const card=document.createElement('div');
  card.style.cssText='background:#161a33;color:#fff;'+
    'border:3px solid #ff8c1a;border-radius:18px;'+
    'padding:24px;max-width:420px;width:100%;text-align:center;'+
    'box-shadow:0 12px 40px rgba(0,0,0,.55)';
  const title=document.createElement('div');
  title.textContent=question;
  title.style.cssText='font-size:21px;font-weight:800;'+
    'margin-bottom:18px;line-height:1.35';
  const row=document.createElement('div');
  row.style.cssText='display:flex;gap:14px;justify-content:center';
  const mk=(label,bg,fn)=>{
    const b=document.createElement('button');
    b.type='button'; b.textContent=label;
    b.style.cssText='flex:1;padding:16px 10px;font-size:19px;'+
      'font-weight:800;border-radius:999px;border:2px solid #fff;'+
      'color:#fff;background:'+bg;
    b.addEventListener('click',fn);
    row.appendChild(b); return b;
  };
  const close=()=>{ confirmLeaveOpen=false; box.remove();
    document.removeEventListener('keydown',onKey,true); };
  const onKey=e=>{
    if(e.code==='Escape'||e.code==='KeyN'){ e.preventDefault();
      e.stopPropagation(); playMenuSound('confirm'); close();
      onNo?.(); }
    if(e.code==='Enter'||e.code==='KeyJ'){ e.preventDefault();
      e.stopPropagation(); close(); action(); }
  };
  mk('Nein, bleiben','#1d7a3a',()=>{ playMenuSound('confirm');
    close(); onNo?.(); });
  mk('Ja, verlassen','#b3261e',()=>{ close(); action(); });
  card.appendChild(title); card.appendChild(row);
  box.appendChild(card);
  document.body.appendChild(box);
  document.addEventListener('keydown',onKey,true);
  row.children[0]?.focus?.();
}
// Verlassen-Meldung drei Optionen (Leon online-41):
// 1 In Lobby und Spiel bleiben, 2 Nur in der Lobby bleiben
// (Reconnect jederzeit per Bereit, andere spielen ohne Pause
// weiter, persoenlicher Counter + unverwundbar), 3 Lobby und
// Spiel verlassen.
function showLeaveOptions(onStay=null){
  if(confirmLeaveOpen) return;
  if(!onlineSession&&!onlineInMatch){ leaveOnline(true); return; }
  confirmLeaveOpen=true;
  playMenuSound('back');
  const box=document.createElement('div');
  box.id='confirmLeaveBox';
  box.style.cssText='position:fixed;inset:0;z-index:10000;'+
    'display:flex;align-items:center;justify-content:center;'+
    'background:rgba(8,10,24,.72);padding:20px';
  const card=document.createElement('div');
  card.className='leave-card';
  const title=document.createElement('div');
  title.textContent='Was möchtest du tun?';
  title.style.cssText='font-size:22px;font-weight:900;'+
    'margin-bottom:8px;line-height:1.35';
  const sub=document.createElement('div');
  sub.textContent=onlineMatchRunning
    ?'Nur Lobby: Spiel läuft für die anderen ohne Pause '+
     'weiter. Mit Bereit in der Lobby kommst du jederzeit '+
     'zurück – persönlicher Counter, bis dahin unverwundbar.'
    :'Du bist mit der Lobby verbunden.';
  sub.style.cssText='font-size:14px;opacity:.85;margin-bottom:16px;'+
    'line-height:1.4';
  const col=document.createElement('div');
  col.style.cssText='display:flex;flex-direction:column;gap:12px';
  const close=()=>{ confirmLeaveOpen=false; box.remove();
    document.removeEventListener('keydown',onKey,true); };
  const stay=()=>{ playMenuSound('confirm'); close();
    if(onlineLobbyOnly&&onlineMatchRunning) requestReconnect();
    else if(!onlineMatchRunning){
      // Option 1 vor Rundenstart (Leon): Hauptmenue/Offline
      // erlaubt, Lobby im Hintergrund, Start zieht ihn rein.
      onlineBackgroundLobby=true;
      if(onlineLobbyOnlyPreStart) onlineSession?.send(
        {type:'lobby-only-prestart',active:false},true);
      onlineLobbyOnlyPreStart=false;
      showScreen('main');
      toast('🏠 Lobby im Hintergrund – bei Rundenstart '+
        'wirst du ins Online-Spiel gezogen',3600);
    }
    else if(screen==='pause') resumeGame();
    onStay?.(); };
  const lobbyOnly=()=>{ onlineSound('ready'); close();
    if(!onlineMatchRunning){
      // Option 2 vor Start: Spiel darf ohne ihn starten,
      // Nachjoinen jederzeit per Bereit/Reconnect/Counter.
      onlineLobbyOnlyPreStart=true; onlineBackgroundLobby=false;
      onlineLocalReady=false;
      onlineSession?.send({type:'lobby-only-prestart',
        active:true},true);
      // Option 2 (Leon online-41): ebenfalls Hauptmenue/
      // Offline erlaubt, aber KEIN Auto-Pull bei Start.
      // Beitritt nur manuell: Lobby-Indikator -> Bereit.
      showScreen('main'); renderOnlineLobby();
      toast('🏠 Nur Lobby – Hauptmenü/Offline ok, Start '+
        'zieht dich NICHT rein. Beitreten: Lobby antippen, '+
        'dann Bereit',4200);
      maybeStartWithoutHost();
    }else goLobbyOnly(); };
  const leaveBoth=()=>{ onlineSound('leave'); close();
    leaveOnline(true); };
  const onKey=e=>{
    if(e.code==='Escape'||e.code==='Digit1'){ e.preventDefault();
      e.stopPropagation(); stay(); }
    else if(e.code==='Digit2'){ e.preventDefault();
      e.stopPropagation(); lobbyOnly(); }
    else if(e.code==='Digit3'){ e.preventDefault();
      e.stopPropagation(); leaveBoth(); }
  };
  const mk=(label,sub,cls,fn)=>{
    const b=document.createElement('button');
    b.type='button'; b.className='leave-option '+cls;
    b.innerHTML=label+'<span class="menu-sub">'+sub+'</span>';
    b.addEventListener('click',fn);
    col.appendChild(b); return b;
  };
  mk('In Lobby und Spiel bleiben',
    onlineMatchRunning?'Weiter spielen'
      :'Hauptmenü/Offline ok – Start zieht dich rein','stay',stay);
  mk('Nur in der Lobby bleiben',
    'Hauptmenü/Offline ok – kein Auto-Start, '+
    'Bereit = selbst beitreten','lobby',lobbyOnly);
  mk('Lobby und Spiel verlassen','Verlassen ist verlassen',
    'leave',leaveBoth);
  card.appendChild(title); card.appendChild(sub);
  card.appendChild(col);
  box.appendChild(card);
  document.body.appendChild(box);
  document.addEventListener('keydown',onKey,true);
  col.children[0]?.focus?.();
}
// Sound-Audit (Leon online-99): auch Slider, Schalter und
// Auswahlfelder machen einen passenden Sound (gedrosselt).
let lastUiTickAt=0;
document.addEventListener('input',e=>{
  if(e.target?.type!=='range') return;
  const now=performance.now();
  if(now-lastUiTickAt<90) return; lastUiTickAt=now;
  playMenuSound('slider');
},true);
document.addEventListener('change',e=>{
  const el=e.target;
  if(el && (el.type==='checkbox'||el.tagName==='SELECT'))
    playMenuSound('toggle');
},true);
document.addEventListener('click',e=>{
  const el=e.target.closest?.('button,.menu-bar,.char-card,.map-card');
  if(el&&el.dataset?.customSound!=='true') playMenuSound('select');
},true);
$('titleStart')?.addEventListener('click',()=>showScreen('main'));
$('screenTitle')?.addEventListener('click',e=>{
  if(e.target.id!=='titleStart') showScreen('main');
});
$('versusLocal')?.addEventListener('click',()=>{versus='local';showScreen('mode');});
// Geraete-Modus jederzeit im Hauptmenue wechseln (Leon): farbiger
// Menuepunkt, Schriftzug zeigt das Ziel: 'Zu Controller wechseln'
// = nur Controller (Controller 1 P1, Controller 2 P2),
// 'Zu Tastatur wechseln' = Tastatur+Maus P1 + Controller ab P2.
let inputMode=store.get('inputMode','keyboard-controller')==='controller'
  ?'controller':'keyboard-controller';
let deviceAssign=normalizeDeviceAssign(
  store.get('deviceAssign',null),inputMode);
const saveDeviceAssign=()=>{ store.set('deviceAssign',deviceAssign);
  window.__snr2?.setDeviceAssign?.(deviceAssign); };
const deviceLabel=dev=>{
  if(dev==='touch') return '📱 Touch-Steuerung';
  if(dev==='keyboard') return '⌨️ Tastatur+Maus';
  const idx=Number(dev.slice(3));
  const pad=connectedPads()[idx];
  return `🎮 Controller ${idx+1}`+(pad?` – ${pad.id}`:' (nicht verbunden)');
};
function refreshInputMode(){
  const btn=$('inputModeToggle'); if(!btn) return;
  const toController=inputMode!=='controller';
  $('inputModeLabel').textContent=toController
    ?'Zu Controller wechseln':'Zu Tastatur wechseln';
  $('inputModeSymbol').textContent=toController?'🎮':'⌨️';
  $('inputModeSub').textContent=toController
    ?'Aktuell: Tastatur+Maus P1 · Controller 1 P2'
    :'Aktuell: nur Controller · Controller 1 P1 · Controller 2 P2';
  btn.classList.toggle('input-mode-controller',!toController);
  btn.classList.toggle('input-mode-keyboard',toController);
  window.__snr2?.setInputMode?.(inputMode);
  // Gespeicherte Zuordnung ans Spiel geben (Bugfix Rundenstart
  // Touch, Leon 2026-12-29: sonst galt im Spiel der Standard
  // P1=Tastatur und Touch bewegte niemanden).
  window.__snr2?.setDeviceAssign?.(deviceAssign);
}
$('inputModeToggle')?.addEventListener('click',()=>{
  // In den Einstellungen (Leon), nicht mehr im Hauptmenue.
  inputMode=inputMode==='controller'?'keyboard-controller':'controller';
  store.set('inputMode',inputMode);
  deviceAssign=defaultDeviceAssign(inputMode);
  saveDeviceAssign();
  refreshInputMode();
  selectMenuPoint($('inputModeToggle'),$('screenSettings'));
});
refreshInputMode();
$('versusOnline')?.addEventListener('click',()=>{versus='online';preloadPeerJs();showScreen('online');});
$('onlineGoCreate')?.addEventListener('click',()=>showScreen('onlineCreate'));
$('onlineGoJoin')?.addEventListener('click',()=>showScreen('onlineJoin'));
$('profileButton')?.addEventListener('click',()=>showScreen('profile'));
$('photoButton')?.addEventListener('click',()=>showScreen('photo'));
$('settingsButton')?.addEventListener('click',()=>{settingsReturn='main';showScreen('settings');});
$('lobbyPlayersButton')?.addEventListener('click',()=>showScreen('lobbyPlayers'));
$('gameSettingsButton')?.addEventListener('click',()=>{
  gameSettingsReturn='main'; showScreen('gameSettings');});
$('myDefaultButton')?.addEventListener('click',()=>showScreen('myDefault'));
$('fullscreenButton2')?.addEventListener('click',()=>{
  if(document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>{});});
$('rotateButton2')?.addEventListener('click',()=>
  toast('Einfach drehen – horizontal und vertikal funktionieren beide.'));

// --- Modus ---
const modePick=(mode)=>{ selection.mode=mode; flow=true; picking=0;
  difficultyDone=false; closeDifficulty();
  chosen=[false,false,false,false]; resetCharCursors(); saveSelection(); showScreen('map'); };
$('flowCpu')?.addEventListener('click',()=>modePick('cpu'));
$('flowLocal')?.addEventListener('click',()=>modePick('2p'));
$('flowFace')?.addEventListener('click',()=>modePick('2p'));
$('flow3p')?.addEventListener('click',()=>modePick('3p'));
$('flow4p')?.addEventListener('click',()=>modePick('4p'));

// --- Map-Wahl (17 Maps wie 1.0) ---
const mapGrid=$('mapGrid');
if(mapGrid && !mapGrid.children.length){
  for(const name of MAP_CHOICES){
    const b=document.createElement('button');
    b.type='button'; b.className='map-card menu-bar'; b.dataset.map=name;
    const theme=MAPS.find(m=>m.name===name)?.theme||{};
    b.style.background=isRandomMapChoice(name)
      ?'linear-gradient(145deg,#7c3aed,#db2777 48%,#f59e0b)'
      :`linear-gradient(160deg,${theme.skyTop||'#334155'},${theme.skyBottom||'#64748b'} 62%,${theme.top||'#22c55e'} 62%,${theme.ground||'#8a4f24'})`;
    // Level-Signatur auf der Karte (Sound/Map-Runde): die
    // Erkennungs-Elemente je Map aus maps.js MAP_SIGNATURES.
    const sig=MAPS.find(m=>m.name===name)?.signature;
    b.innerHTML=`<span class="map-name">${name}</span>`+
      (isRandomMapChoice(name)
        ?'<span class="map-sub">Jede Runde eine andere Map</span>'
        :sig?`<span class="map-sub">${sig.elements.join(' · ')}</span>`:'')+
      '<span class="map-check hidden">✓</span>';
    b.addEventListener('click',()=>{
      selection.course=name; saveSelection();
      if(panelReturn==='character'){panelReturn=null;toast(`Map: ${name}`);showScreen('character');}
      else if(flow){picking=0;chosen=[false,false,false,false];resetCharCursors();showScreen('character');}
      else toast(`Map: ${name} – gespeichert!`);
    });
    mapGrid.appendChild(b);
  }
}
function refreshMap(){
  const hint=$('mapHint');
  if(hint) hint.textContent=panelReturn==='character'
    ?'Map wechseln – dein Charakter bleibt ausgewählt.'
    :`🎲 Random Map: jede Runde eine andere Map. Oder eine von ${MAP_NAMES.length} Maps wählen.`;
  mapGrid?.querySelectorAll('.map-card').forEach(c=>{
    const sel=c.dataset.map===selection.course;
    c.classList.toggle('selected',sel);
    c.querySelector('.map-check')?.classList.toggle('hidden',!sel);
  });
}

// --- Charakterwahl (16 wie 1.0, Portraits v39) ---
// Cursor je echtem Spieler (Leon): P1 orange, P2 blau, P3 rot,
// P4 gelb. Standard auf dem ersten auswaehlbaren Character.
// Jeder Cursor nur von der Eingabe dieses Spielers bewegt,
// alle gleichzeitig sichtbar (Rahmen versetzt). CPU-Slot hat
// keinen Cursor. Bestaetigen waehlt, Zurueck loest wieder,
// Start erst wenn alle gewaehlt haben.
const CHAR_CURSOR_COLORS=['#ff7a00','#2563eb','#dc2626','#facc15'];
let charCursors=[0,0,0,0];
let chosenOrder=[]; // Reihenfolge der Wahlen fuer Zurueck-Kette
let charZone=['chars','chars','chars','chars'];
let charPanelIndex=[0,0,0,0];
const charPanelIds=['panelMap','panelControls','panelItems'];
// Slot-Modell (Leon, 2026-12-29): echte Spieler haben ein
// verbundenes Geraet (Touch/Tastatur/Controller) und waehlen
// gleichzeitig mit eigenem Cursor. Slots ohne Geraet sind
// CPUs und werden nacheinander von P1 belegt: CPU-Character
// -> Schwierigkeit -> naechste CPU. Im CPU-Modus ist P2 CPU.
function slotModel(){
  // Gemeinsame Logik mit dem Spiel (basic.js): Slots ohne
  // verfuegbares Geraet sind Bots, auch in 2P (z. B. nur ein
  // Controller im Nur-Controller-Modus -> P2 ist Bot).
  return slotModelFor(selection.mode,deviceAssign,inputMode,
    connectedPads().length);
}
function charHumanPlayers(){ return slotModel().humans; }
let cpuCharDone={},cpuDone={},cpuDifficultySlot=null;
function currentCpuSlot(){
  // Leon: zuerst als Spieler 1 den eigenen Character waehlen,
  // dann fuer die Bots. Echte Mitspieler waehlen gleichzeitig,
  // Bots kommen erst, wenn alle echten Spieler gewaehlt haben.
  const {humans,cpus}=slotModel();
  const step=characterSelectionStep({humans,cpus,chosen,
    cpuCharDone,cpuDone,difficultyOpen});
  return step.kind==='cpuChar'?step.slot:null;
}
function cpuStepActive(){
  const slot=currentCpuSlot();
  return slot!==null&&!cpuCharDone[slot]?slot:null;
}
function allChosenReady(){
  const {humans,cpus}=slotModel();
  return humans.every(pl=>chosen[pl])&&cpus.every(slot=>cpuDone[slot]);
}
function resetCharCursors(){
  chosenOrder=[]; cpuCharDone={}; cpuDone={};
  cpuDifficultySlot=null; difficultyDone=false;
  charCursors=[0,0,0,0];
  charZone=['chars','chars','chars','chars'];
  charPanelIndex=[0,0,0,0];
}
const charCardsEl=$('charCards');
if(charCardsEl && !charCardsEl.children.length){
  CHARACTERS.forEach(([id,name,color],index)=>{
    const b=document.createElement('button');
    b.type='button'; b.className='char-card menu-bar'; b.dataset.char=id;
    b.dataset.charIndex=String(index);
    b.appendChild(portraitCanvas(id));
    const nm=document.createElement('span');
    nm.className='char-name'; nm.textContent=name; b.appendChild(nm);
    b.style.setProperty('--char-color',color);
    b.addEventListener('click',()=>{
      // Touch nacheinander fuer alle echten Spieler (Leon):
      // immer nur einer gleichzeitig an der Reihe (P1, dann
      // P2, P3, P4; CPU-Modus: P1, dann CPU-Gegner).
      if(cpuStepActive()!==null){
        charCursors[0]=index; charZone[0]='chars';
        confirmChar(0); return;
      }
      const player=touchCharPlayer();
      if(player===null) return; // alle gewaehlt -> Start-Knopf
      charCursors[player]=index; charZone[player]='chars';
      confirmChar(player);
    });
    charCardsEl.appendChild(b);
  });
}
function charGridColumns(){
  const cards=[...(charCardsEl?.querySelectorAll('.char-card')||[])];
  if(!cards.length) return 4;
  const top=cards[0].offsetTop;
  const cols=cards.filter(c=>Math.abs(c.offsetTop-top)<4).length;
  return Math.max(1,cols||4);
}
function renderCharCursors(){
  const humans=charHumanPlayers();
  charCardsEl?.querySelectorAll('.char-card').forEach((card,index)=>{
    card.querySelectorAll('.char-cursor').forEach(el=>el.remove());
    const cpuSlot=cpuStepActive();
    for(const player of humans){
      if(player===0&&cpuSlot!==null) continue; // P1-Cursor = CPU
      if(charZone[player]!=='chars'||charCursors[player]!==index) continue;
      const cur=document.createElement('span');
      cur.className=`char-cursor char-cursor-p${player+1}`;
      cur.dataset.player=String(player);
      cur.style.setProperty('--cursor-color',CHAR_CURSOR_COLORS[player]);
      cur.style.inset=`${-4-player*5}px`;
      cur.innerHTML=`<b>P${player+1}</b>`;
      card.appendChild(cur);
    }
    if(cpuSlot!==null&&charZone[0]==='chars'&&
       charCursors[0]===index){
      const cur=document.createElement('span');
      cur.className=`char-cursor char-cursor-p${cpuSlot+1} char-cursor-cpu`;
      cur.dataset.player=String(cpuSlot);
      cur.dataset.cpu='true';
      cur.style.setProperty('--cursor-color',
        CHAR_CURSOR_COLORS[cpuSlot]);
      cur.style.inset=`${-4-cpuSlot*5}px`;
      cur.innerHTML=`<b>CPU</b>`;
      card.appendChild(cur);
    }
    const {cpus}=slotModel();
    const chosenBy=[...humans.filter(pl=>chosen[pl]&&
      selection.characters[pl]===card.dataset.char),
      ...cpus.filter(slot=>cpuCharDone[slot]&&
      selection.characters[slot]===card.dataset.char)];
    card.classList.toggle('selected',chosenBy.length>0);
    card.dataset.chosenBy=chosenBy.map(pl=>(slotModel().cpus.includes(pl)?'CPU':'P')+(pl+1)).join(' ');
  });
  charPanelIds.forEach((id,i)=>{
    const el=$(id); if(!el) return;
    el.classList.toggle('char-panel-cursor',
      humans.some(pl=>charZone[pl]==='panel'&&charPanelIndex[pl]===i));
  });
  document.body.dataset.charCursors=humans
    .map(pl=>`P${pl+1}:${charZone[pl]==='panel'
      ?charPanelIds[charPanelIndex[pl]]:charCursors[pl]}`).join(' ');
}
function touchCharPlayer(){
  // Touch nacheinander in Spielerreihenfolge: immer zuerst
  // P1, dann P2 ... Controller-Spieler waehlen gleichzeitig
  // mit eigenen Cursorn (Leon).
  const humans=charHumanPlayers();
  return humans.find(pl=>!chosen[pl])??null;
}
const CHAR_COLOR_NAMES=['orange','blau','rot','gelb'];
function refreshCharacter(){
  const title=$('charTitle'), hint=$('charHint');
  const humans=charHumanPlayers();
  const current=touchCharPlayer();
  const cpuSlot=cpuStepActive();
  const {cpus}=slotModel();
  if(title){
    title.textContent=allChosenReady()
      ?'Alle gewählt – Start!'
      :cpuSlot!==null
        ?`Bot ${cpus.indexOf(cpuSlot)+1} wählen (P${cpuSlot+1}) – du wählst`
        :current!==null
          ?`P${current+1} wählt jetzt (${CHAR_COLOR_NAMES[current]})`
          :'Alle gewählt – Start!';
    const colSlot=cpuSlot??current;
    title.style.color=colSlot===null?''
      :CHAR_CURSOR_COLORS[colSlot];
    title.dataset.currentPlayer=colSlot===null?'':String(colSlot);
    title.dataset.cpuStep=cpuSlot===null?'':String(cpuSlot);
  }
  if(hint) hint.textContent=selection.characters
    .slice(0,playerCountForMode(selection.mode))
    .map((id,i)=>cpus.includes(i)
      ?`Bot ${cpus.indexOf(i)+1} ${charName(id)}`+
        `${cpuDone[i]?` ✓ Stufe ${selection.botLevels[i]}`:cpuCharDone[i]?' ✓':''}`
      :`P${i+1} ${charName(id)}${chosen[i]?' ✓':''}`)
    .join(' vs. ')+` · ${selection.course}`;
  renderCharCursors();
  updateStartBar();
}
function updateStartBar(){
  const bar=$('startBar'); if(!bar) return;
  const ready=allChosenReady();
  bar.classList.toggle('hidden',!(screen==='character'&&ready&&!difficultyOpen));
  bar.dataset.ready=ready?'true':'false';
}
function moveCharCursor(player,dir){
  if(!charHumanPlayers().includes(player)) return false;
  // Bot-Schritt: nur P1 bewegt den Cursor (Leon-Sequenz).
  if(cpuStepActive()!==null&&player!==0) return false;
  if(charZone[player]==='panel'){
    if(dir==='down'){ // Map/Einstellungen/Items runter -> erster Character
      charZone[player]='chars'; charCursors[player]=0;
    } else if(dir==='left'||dir==='right'){
      charPanelIndex[player]=(charPanelIndex[player]+
        (dir==='right'?1:-1)+charPanelIds.length)%charPanelIds.length;
    }
    refreshCharacter(); return true;
  }
  const cols=charGridColumns();
  const idx=charCursors[player];
  if(dir==='up'&&idx<cols){ // oberster Rand hoch -> Map
    charZone[player]='panel'; charPanelIndex[player]=0;
  } else if(dir==='left') charCursors[player]=Math.max(0,idx-1);
  else if(dir==='right')
    charCursors[player]=Math.min(CHARACTERS.length-1,idx+1);
  else if(dir==='up') charCursors[player]=Math.max(0,idx-cols);
  else if(dir==='down')
    charCursors[player]=Math.min(CHARACTERS.length-1,idx+cols);
  refreshCharacter(); return true;
}
// Auswahl-Bestaetigung: Peace-Zeichen + Drehung auf der
// Karte, Kamera/Position bleibt (kein Scroll/Zoom).
function confirmPortrait(id){
  const card=charCardsEl?.querySelector(
    `.char-card[data-char="${id}"]`);
  const c=card?.querySelector('canvas');
  // Peace-Position bleibt nur auf der gewaehlten Karte,
  // andere Karten zurueck ins Idle (Leon online-199).
  charCardsEl?.querySelectorAll('canvas').forEach(o=>{
    if(o!==c) delete o._confirmStart;});
  if(c) c._confirmStart=(typeof performance!=='undefined'
    ?performance.now():Date.now());
}
function confirmChar(player){
  if(charZone[player]==='panel'){
    $(charPanelIds[charPanelIndex[player]])?.click(); return true;
  }
  const id=CHARACTERS[charCursors[player]]?.[0]; if(!id) return false;
  // CPU-Schritt (Leon): P1 waehlt jede CPU nacheinander,
  // danach sofort ihre Schwierigkeit, dann die naechste CPU.
  if(cpuStepActive()!==null&&player!==0) return false;
  const cpuSlot=player===0?cpuStepActive():null;
  if(cpuSlot!==null){
    selection.characters[cpuSlot]=id;
    cpuCharDone[cpuSlot]=true;
    chosenOrder.push({kind:'cpuChar',slot:cpuSlot});
    saveSelection(); confirmPortrait(id); refreshCharacter();
    openDifficulty(cpuSlot);
    return true;
  }
  if(!charHumanPlayers().includes(player)) return false;
  selection.characters[player]=id;
  if(!chosen[player]) chosenOrder.push({kind:'human',player});
  chosen[player]=true; saveSelection(); confirmPortrait(id);
  if(player===0&&cpuStepActive()!==null)
    charCursors[0]=0; // CPU-Wahl startet wieder vorn
  const next=touchCharPlayer();
  if(next!==null) picking=next;
  refreshCharacter();
  return true;
}
function backCharChain(){
  // Zurueck-Kette ein Schritt pro Back (Leon): Schwierigkeit
  // -> Character derselben CPU -> vorherige CPU -> eigener
  // Character -> Map. Touch und Controller/Tastatur gleich.
  if(difficultyOpen&&cpuDifficultySlot!==null){
    const slot=cpuDifficultySlot;
    closeDifficulty();
    cpuCharDone[slot]=false;
    const ix=chosenOrder.map(e=>e.kind+':'+(e.slot??e.player))
      .lastIndexOf('cpuChar:'+slot);
    if(ix>=0) chosenOrder.splice(ix,1);
    charCursors[0]=Math.max(0,CHARACTERS.findIndex(
      c=>c[0]===selection.characters[slot]));
    refreshCharacter(); return true;
  }
  if(!chosenOrder.length) return false;
  const last=chosenOrder[chosenOrder.length-1];
  // Steht eine CPU-Characterwahl an, fuehrt Back zur
  // Schwierigkeit der vorherigen CPU zurueck.
  if(cpuStepActive()!==null&&last.kind==='cpuDiff'){
    chosenOrder.pop();
    cpuDone[last.slot]=false; difficultyDone=false;
    refreshCharacter();
    openDifficulty(last.slot);
    return true;
  }
  chosenOrder.pop();
  if(last.kind==='human'){
    chosen[last.player]=false; picking=last.player;
    if(last.player===0){ cpuCharDone={}; cpuDone={}; }
  }else if(last.kind==='cpuDiff'){
    cpuDone[last.slot]=false; difficultyDone=false;
    openDifficulty(last.slot); return true;
  }else if(last.kind==='cpuChar'){
    cpuCharDone[last.slot]=false;
  }
  refreshCharacter(); return true;
}
function backChar(player){
  if(backCharChain()) return true;
  goBack(); return true;
}
$('startBar')?.addEventListener('click',startMatch);

// --- CPU-Schwierigkeitsbalken (Leon, 2026-12-29) ---
// Nach der CPU-Wahl erscheint wieder ein Balken fuer Stufe 1-10.
// Richtung Unbesiegbar wird der Nebel um den Balken roetlicher
// und die Blitze groesser, wie der rote Blitz-Nebel der
// Todesanimation. Stufe wirkt als CPU-Stufe, synchron mit dem
// Spieleinstellungen-Regler, gespeichert.
const DIFFICULTY_NAMES=['Gemütlich','Leicht','Locker','Normal',
  'Fordernd','Stark','Heftig','Brutal','Albtraum','Unbesiegbar ⚠🔥'];
function difficultyBoltSvg(){
  return '<svg viewBox="0 0 24 64" aria-hidden="true">'+
    '<polygon points="14,0 4,36 11,36 6,64 22,26 14,26 20,0" '+
    'fill="#ff2e2e" stroke="#fff" stroke-width="2.4" '+
    'stroke-linejoin="round"/></svg>';
}
function playDifficultySound(level){
  // Andere Menues nur dumpfes Falten (online-199).
  playMenuSound('page-fold');
}
function renderDifficulty(){
  const wrap=$('difficultyBarWrap'), bar=$('difficultyLevels'),
    label=$('difficultyBarLabel'), sub=$('difficultySub'),
    fog=$('difficultyFog'), card=$('difficultyCard');
  if(!wrap||!bar) return;
  const diffSlot=cpuDifficultySlot??slotModel().cpus[0]??1;
  const level=Math.max(1,Math.min(10,difficultyDraftLevel??
    selection.botLevels[diffSlot]??selection.botLevel??7));
  const diff=(level-1)/9;
  wrap.style.setProperty('--diff',diff);
  card?.style.setProperty('--diff',diff);
  if(!bar.children.length){
    for(let i=1;i<=10;i++){
      const seg=document.createElement('button');
      seg.type='button'; seg.className='difficulty-segment';
      seg.dataset.level=String(i);
      seg.setAttribute('role','option');
      seg.setAttribute('aria-label','Stufe '+i);
      seg.textContent=String(i);
      seg.addEventListener('click',()=>setDifficulty(i));
      bar.appendChild(seg);
    }
  }
  [...bar.children].forEach((seg,i)=>{
    seg.classList.toggle('filled',i<level);
    seg.classList.toggle('selected',i===level-1);
    seg.setAttribute('aria-selected',i===level-1?'true':'false');
  });
  if(fog&&!fog.children.length){
    for(let i=0;i<7;i++){
      const bolt=document.createElement('span');
      bolt.className='difficulty-bolt';
      bolt.style.left=(4+i*15)+'%';
      bolt.style.animationDelay=(i*0.17)+'s';
      bolt.innerHTML=difficultyBoltSvg();
      fog.appendChild(bolt);
    }
  }
  if(label) label.textContent=
    `Stufe ${level}/10 – ${DIFFICULTY_NAMES[level-1]}`;
  const {cpus}=slotModel();
  if($('difficultyTitle')) $('difficultyTitle').textContent=
    `🤖 Bot ${Math.max(1,cpus.indexOf(diffSlot)+1)} – Stufe wählen`;
  if(sub) sub.textContent=
    `Bot-Gegner (P${diffSlot+1}): ${charName(selection.characters[diffSlot])} · `+
    '◀ ▶ oder Tippen wählt die Stufe';
  sub?.classList.toggle('difficulty-sub--max',level>=10);
}
function currentDifficultyLevel(){
  if(difficultyOpen&&difficultyDraftLevel!==null)
    return difficultyDraftLevel;
  const slot=cpuDifficultySlot??slotModel().cpus[0]??1;
  return selection.botLevels[slot]||selection.botLevel||7;
}
function setDifficulty(level,silent=false){
  // Nur Entwurf: Erst „Stufe bestaetigen“ uebernimmt die Stufe.
  // Zurueck verwirft sie, damit nichts ungewollt gespeichert wird.
  const lv=Math.max(1,Math.min(10,Math.round(level)));
  difficultyDraftLevel=lv;
  renderDifficulty();
  if(!silent) playDifficultySound(lv);
  const seg=$('difficultyLevels')?.children[lv-1];
  if(seg){ selectMenuPoint(seg,$('difficultyPopup'));
    window.__snrNavSetFocus?.('difficulty-'+lv,false); }
}
function openDifficulty(slot){
  cpuDifficultySlot=slot??slotModel().cpus[0]??1;
  difficultyOriginalLevel=selection.botLevels[cpuDifficultySlot]||
    selection.botLevel||7;
  difficultyDraftLevel=difficultyOriginalLevel;
  difficultyOpen=true;
  $('difficultyPopup')?.classList.remove('hidden');
  renderDifficulty(); updateStartBar(); updateMenuBackTop();
  const seg=$('difficultyLevels')?.children[currentDifficultyLevel()-1];
  if(seg){ selectMenuPoint(seg,$('difficultyPopup'));
    window.__snrNavSetFocus?.('difficulty-'+currentDifficultyLevel(),false); }
}
function closeDifficulty(){
  difficultyOpen=false; cpuDifficultySlot=null;
  difficultyDraftLevel=null; difficultyOriginalLevel=null;
  $('difficultyPopup')?.classList.add('hidden');
  document.querySelectorAll(
    '#difficultyPopup .pad-focused,#difficultyPopup .editor-focus')
    .forEach(el=>el.classList.remove('pad-focused','editor-focus'));
  window.__snrNavReset?.();
  updateMenuBackTop();
}
$('difficultyBack')?.addEventListener('click',()=>{
  if(difficultyOpen) backCharChain();
});
$('difficultyConfirm')?.addEventListener('click',()=>{
  const slot=cpuDifficultySlot??slotModel().cpus[0]??1;
  const lv=currentDifficultyLevel();
  selection.botLevels[slot]=lv;
  if(slot===slotModel().cpus[0]) selection.botLevel=lv;
  saveSelection(); refreshSettings();
  cpuDone[slot]=true;
  chosenOrder.push({kind:'cpuDiff',slot});
  difficultyDone=slotModel().cpus.every(s2=>cpuDone[s2]);
  closeDifficulty();
  playDifficultySound(lv);
  if(cpuStepActive()!==null) charCursors[0]=0;
  refreshCharacter();
  const {cpus}=slotModel();
  toast(`Bot ${cpus.indexOf(slot)+1}-Stufe ${lv}/10 – `+
    DIFFICULTY_NAMES[lv-1]);
});
$('panelMap')?.addEventListener('click',()=>{panelReturn='character';showScreen('map');});
$('panelItems')?.addEventListener('click',()=>{panelReturn='character';showScreen('items');});
$('panelControls')?.addEventListener('click',()=>{controlsReturn='character';showScreen('controlsHub');});
for(const id of ['modsToggleChar','modsToggleMap']){
  $(id)?.addEventListener('click',()=>{
    const body=$(id.replace('Toggle','Body'));
    body?.classList.toggle('hidden');
    if(body && !body.children.length)
      body.innerHTML=`<p class="hint">Sprites ${selection.starsToWin} · Runden ${selection.roundsToWin} · Leben ${selection.lives} · CPU-Stufe ${selection.botLevel} – ändern in den Einstellungen.</p>`;
  });
}

// --- Einstellungen exakt Kategorien 1.0 ---
const settingRows=[];
if($('settingsList') && !$('settingsList').children.length){
  for(const def of SETTING_DEFS.filter(d=>!d.graphics&&!d.audio)){
    const el=document.createElement('div');
    el.className='menu-item menu-bar setting-row'; el.dataset.setting=def.key;
    el.setAttribute('role','button');
    const label=document.createElement('span');
    label.className='setting-label'; label.textContent=def.label; el.appendChild(label);
    let slider=null;
    if(def.numeric||def.range){
      const minus=document.createElement('span');
      minus.className='step-btn'; minus.textContent='−';
      minus.addEventListener('click',e=>{e.stopPropagation();adjustSetting(def.key,-1);});
      slider=document.createElement('input');
      slider.type='range'; slider.className='setting-slider';
      const lim=def.numeric||def.range;
      slider.min=lim[0]; slider.max=lim[1]; slider.step=def.sliderStep||def.step||1;
      slider.setAttribute('aria-label',def.label);
      slider.addEventListener('input',()=>def.range
        ?setRange(def.key,Number(slider.value))
        :setNumeric(def.key,Number(slider.value)));
      slider.addEventListener('click',e=>e.stopPropagation());
      const plus=document.createElement('span');
      plus.className='step-btn'; plus.textContent='+';
      plus.addEventListener('click',e=>{e.stopPropagation();adjustSetting(def.key,1);});
      el.append(minus,slider,plus);
    }
    const value=document.createElement('span');
    value.className='setting-value'; el.appendChild(value);
    el.addEventListener('click',()=>adjustSetting(def.key,1));
    $('settingsList').appendChild(el);
    settingRows.push({def,el,value,slider});
  }
}
function refreshSettings(){
  refreshAudio(); refreshYoutubeMode();
  for(const row of settingRows){
    const v=selection[row.def.key];
    row.value.textContent=(row.def.numeric||row.def.range)
      ?row.def.fmt(v):`◀ ${row.def.fmt(v)} ▶`;
    if(row.slider) row.slider.value=row.def.range?Math.round(v*100):v;
  }
  applyGraphics();
  const st=$('myDefaultStatus');
  if(st) st.textContent=store.get('myDefault',null)
    ?'Dein Standard ist gespeichert und wird bei frischer Installation geladen.'
    :'Noch kein eigener Standard gespeichert. Stelle alles so ein, wie du es willst, und tippe dann auf Speichern.';
}
function setNumeric(key,value){
  const def=SETTING_DEFS.find(d=>d.key===key); if(!def?.numeric) return;
  selection[key]=Math.max(def.numeric[0],Math.min(def.numeric[1],Math.round(value)));
  saveSelection(); refreshSettings(); applyMusic();
  window.__snr2?.applyMatchSettings?.(selection);
  syncOnlineHostConfig();
}
function setRange(key,percent){
  const def=SETTING_DEFS.find(d=>d.key===key); if(!def?.range) return;
  syncFovOrientation();
  const range=key==='zoom'?fovRangeNow():def.range;
  const p=Math.max(range[0],Math.min(range[1],
    Math.round(percent/(def.step||1))*(def.step||1)));
  if(key==='zoom'){
    // Nur die aktive Ausrichtung speichern (Leon).
    selection.zoomByOrientation[fovOrientationNow]=
      clampFov(p/100,fovOrientationNow);
    selection.zoom=selection.zoomByOrientation[fovOrientationNow];
  } else selection[key]=p/100;
  saveSelection(); refreshSettings(); refreshGraphics();
}
function adjustSetting(key,dir){
  const def=SETTING_DEFS.find(d=>d.key===key); if(!def) return;
  if(def.range) setRange(key,Math.round(selection[key]*100)+dir*(def.step||1));
  else if(def.numeric){
    let v=selection[key]+dir*(def.step||1);
    if(dir<0&&v<def.numeric[0]+(def.step||1)) v=Math.max(def.numeric[0],v);
    if(dir>0&&v>def.numeric[1]-(def.step||1)) v=Math.min(def.numeric[1],v);
    setNumeric(key,v);
  }
  else{
    const i=def.values.indexOf(selection[key]);
    selection[key]=def.values[(i+dir+def.values.length)%def.values.length];
    saveSelection(); refreshSettings(); refreshGraphics(); applyMusic();
    window.__snr2?.applyMatchSettings?.(selection);
    syncOnlineHostConfig();
    if(key==='youtubeParallel'){
      refreshAudioSession(); syncMediaSession(); applyMusic();
      toast(selection.youtubeParallel
        ?'▶️ YouTube parallel an – Stummschalter am iPhone aus lassen'
        :'▶️ YouTube parallel aus');
    }
    if(['showTranscriptMessages','showChatMessages','hearTts']
        .includes(key)){
      applyChatVisibilitySettings();
      onlineSound(key==='hearTts'
        ?(selection.hearTts?'friend-unblock':'friend-block')
        :(selection[key]?'chat-open':'chat-close'));
      toast(def.label+': '+def.fmt(selection[key]));
    }
  }
}
// Grafikeinstellungen wie 1.0 (Qualitaet/Zoom/Touch) wirklich anwenden
function applyGraphics(){
  syncFovOrientation();
  document.body.dataset.cameraZoom=String(selection.zoom);
  document.body.dataset.fovOrientation=fovOrientationNow;
  document.body.dataset.fovLandscape=
    String(selection.zoomByOrientation.landscape);
  document.body.dataset.fovPortrait=
    String(selection.zoomByOrientation.portrait);
  window.__snr2?.setGraphics?.({quality:'auto',
    zoom:selection.zoom,
    zoomByOrientation:{...selection.zoomByOrientation},
    touchVisibility:'auto',hudByPlayer:selection.hudByPlayer});
}
// Grafik-Tabelle wie Tastatur-Einstellungen (Leon): Tippen auf
// 'Grafikeinstellungen' oeffnet diese Tabelle (Einstellung |
// Wert). Aktuell steht dort NUR FOV. Der obsolete Knopf
// 'Grafik/Performance' und Touch-Sichtbarkeit als eigene
// Eintraege sind entfernt; Tastenbelegung bleibt im normalen
// Steuerungsbereich. Neue Grafik-Einstellungen spaeter in
// SETTING_DEFS mit graphics:true anlegen -> neue Tabellenzeile.
const GRAPHICS_DEFS=SETTING_DEFS.filter(d=>d.graphics);
const graphicsRows=[];
if($('graphicsList') && !$('graphicsList').children.length){
  const head=document.createElement('div');
  head.className='graphics-table-head'; head.setAttribute('aria-hidden','true');
  head.innerHTML='<span>Einstellung</span><span>Wert</span>';
  $('graphicsList').appendChild(head);
  for(const def of GRAPHICS_DEFS){
    const row=document.createElement('div');
    row.className='graphics-table-row'; row.dataset.setting=def.key;
    const label=document.createElement('span');
    label.className='graphics-table-label'; label.textContent=def.label;
    const cell=document.createElement('span');
    cell.className='graphics-table-value';
    let slider=null, value=null;
    if(def.range){
      const minus=document.createElement('button');
      minus.type='button'; minus.className='step-btn graphics-step';
      minus.textContent='−'; minus.setAttribute('aria-label','FOV verringern');
      minus.addEventListener('click',()=>adjustSetting(def.key,-1));
      slider=document.createElement('input');
      slider.type='range'; slider.className='setting-slider fov-slider';
      slider.id='fovSliderGraphics'; slider.step=def.step||1;
      slider.addEventListener('input',()=>setRange(def.key,Number(slider.value)));
      const plus=document.createElement('button');
      plus.type='button'; plus.className='step-btn graphics-step';
      plus.textContent='+'; plus.setAttribute('aria-label','FOV erhoehen');
      plus.addEventListener('click',()=>adjustSetting(def.key,1));
      value=document.createElement('span');
      value.className='graphics-value fov-value';
      cell.append(minus,slider,plus,value);
    } else {
      const btn=document.createElement('button');
      btn.type='button'; btn.className='graphics-cycle menu-bar';
      btn.addEventListener('click',()=>adjustSetting(def.key,1));
      value=document.createElement('span'); value.className='graphics-value';
      btn.appendChild(value); cell.appendChild(btn);
    }
    row.append(label,cell);
    $('graphicsList').appendChild(row);
    graphicsRows.push({def,el:row,label,value,slider});
  }
}
function refreshGraphics(){
  syncFovOrientation();
  const summary=$('graphicsSummary');
  if(summary) summary.textContent=fovOrientationNow==='portrait'
    ?'Vertikal: FOV 20–160% – getrennt vom horizontalen Wert gespeichert.'
    :'Horizontal: FOV 50–160% – getrennt vom vertikalen Wert gespeichert.';
  for(const row of graphicsRows){
    if(row.def.key==='zoom'){
      row.label.textContent=fovLabelNow();
      if(row.value) row.value.textContent=fovFmtNow(selection.zoom);
      if(row.slider){
        const [min,max]=fovRangeNow();
        row.slider.min=min; row.slider.max=max;
        row.slider.value=Math.round(selection.zoom*100);
        row.slider.setAttribute('aria-label',
          `FOV Regler ${min} bis ${max} Prozent `+
          (fovOrientationNow==='portrait'?'vertikal':'horizontal'));
      }
    } else if(row.value) row.value.textContent=
      `◀ ${row.def.fmt(selection[row.def.key])} ▶`;
  }
  applyGraphics();
}
// Drehen/Viewport (Leon 22:01, Bugs nur per Drehen heilbar):
// FOV, Touch-Layout, HUD und Menues folgen JEDEM iOS-Signal
// (resize, orientationchange, visualViewport, snr-orientation
// aus basic.js), nicht nur window-resize. Vorher blieben
// Touch-Knoepfe/HUD im alten Format, wenn iOS nur
// visualViewport meldete, und syncFovOrientation las
// veraltete inner*-Werte und drehte die Ausrichtung zurueck.
let fovResizeTimer=null, forcedOrientation=null;
function refreshViewportUi(){
  clearTimeout(fovResizeTimer);
  fovResizeTimer=setTimeout(()=>{
    syncFovOrientation(forcedOrientation);
    forcedOrientation=null;
    refreshGraphics(); refreshAudio(); refreshSettings();
    applyTouchLayout();
    if(screen==='hudConfig') renderHudConfig();
    updateMenuBackTop();
  },40);
}
addEventListener('resize',refreshViewportUi);
addEventListener('orientationchange',()=>{
  refreshViewportUi();
  setTimeout(refreshViewportUi,280);
});
window.visualViewport?.addEventListener?.('resize',refreshViewportUi);
window.visualViewport?.addEventListener?.('scroll',refreshViewportUi);
addEventListener('snr-orientation',e=>{
  forcedOrientation=e.detail?.orientation||null;
  refreshViewportUi();
});
addEventListener('pageshow',refreshViewportUi);
$('graphicsButton')?.addEventListener('click',()=>{
  graphicsReturn='settings'; showScreen('graphics');});

// --- Audio (Leon): Tabelle wie Grafik, Regler 0-100% +
// Chat-/TTS-Schalter (online-41) ---
let audioReturn='settings';
const AUDIO_DEFS=SETTING_DEFS.filter(d=>d.audio);
const audioRows=[];
if($('audioList') && !$('audioList').children.length){
  const head=document.createElement('div');
  head.className='graphics-table-head'; head.setAttribute('aria-hidden','true');
  head.innerHTML='<span>Einstellung</span><span>Wert</span>';
  $('audioList').appendChild(head);
  for(const def of AUDIO_DEFS){
    const row=document.createElement('div');
    row.className='graphics-table-row setting-row'; row.dataset.setting=def.key;
    row.setAttribute('role','button');
    const label=document.createElement('span');
    label.className='graphics-table-label'; label.textContent=def.label;
    const cell=document.createElement('span');
    cell.className='graphics-table-value';
    if(def.values){
      // Toggle-Zeile (online-41): Tippen schaltet um,
      // Wert zeigt Anzeigen/Ausblenden bzw. Hoeren/Blockieren.
      const value=document.createElement('span');
      value.className='graphics-value setting-value';
      cell.append(value); row.append(label,cell);
      row.setAttribute('aria-pressed',
        String(selection[def.key]!==false));
      row.addEventListener('click',()=>adjustSetting(def.key,1));
      $('audioList').appendChild(row);
      audioRows.push({def,el:row,value,slider:null});
      continue;
    }
    const minus=document.createElement('button');
    minus.type='button'; minus.className='step-btn graphics-step';
    minus.textContent='−';
    minus.addEventListener('click',e=>{e.stopPropagation();adjustSetting(def.key,-1);});
    const slider=document.createElement('input');
    slider.type='range'; slider.className='setting-slider';
    slider.min=0; slider.max=100; slider.step=1;
    slider.setAttribute('aria-label',def.label+' 0 bis 100 Prozent');
    slider.addEventListener('input',()=>setNumeric(def.key,Number(slider.value)));
    slider.addEventListener('click',e=>e.stopPropagation());
    const plus=document.createElement('button');
    plus.type='button'; plus.className='step-btn graphics-step';
    plus.textContent='+';
    plus.addEventListener('click',e=>{e.stopPropagation();adjustSetting(def.key,1);});
    const value=document.createElement('span');
    value.className='graphics-value setting-value';
    cell.append(minus,slider,plus,value);
    row.append(label,cell);
    row.addEventListener('click',()=>adjustSetting(def.key,1));
    $('audioList').appendChild(row);
    audioRows.push({def,el:row,value,slider});
  }
}
function refreshAudio(){
  for(const row of audioRows){
    row.value.textContent=row.def.values
      ?`◀ ${row.def.fmt(selection[row.def.key])} ▶`
      :row.def.fmt(selection[row.def.key]);
    if(row.slider) row.slider.value=selection[row.def.key];
    if(row.def.values) row.el.setAttribute('aria-pressed',
      String(selection[row.def.key]!==false));
  }
}

// --- YouTube-Miniplayer im Spiel (Leon 22:18/22:28) ---
// Sichtbarer ▶-Knopf in Menue + Spiel. Externes iOS-PiP kann
// eine Website nicht selbst starten; Parallel-Modus (ambient,
// kein MediaSession-Claim) laesst es aber ueber dem Spiel
// laufen. Eingebetteter Player nur nach Leons Link-Wahl, nur
// das Fenster nimmt Touch entgegen.
function youtubeVideoId(raw){
  const v=String(raw||'').trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  try{
    const u=new URL(v.startsWith('http')?v:'https://'+v);
    if(u.hostname.endsWith('youtu.be'))
      return u.pathname.split('/').filter(Boolean)[0]||'';
    if(u.hostname.includes('youtube')){
      if(u.searchParams.get('v')) return u.searchParams.get('v');
      const parts=u.pathname.split('/').filter(Boolean);
      const i=parts.findIndex(x=>['embed','shorts','live','v'].includes(x));
      if(i>=0) return parts[i+1]||'';
    }
  }catch{}
  return '';
}
function youtubeEmbedUrl(id){
  const q=new URLSearchParams({playsinline:'1',rel:'0',controls:'1',
    autoplay:'1',enablejsapi:'1',origin:location.origin});
  return 'https://www.youtube-nocookie.com/embed/'+
    encodeURIComponent(id)+'?'+q.toString();
}
function youtubeViewport(){
  const vv=window.visualViewport;
  const width=vv?.width>=80?vv.width:innerWidth;
  const height=vv?.height>=80?vv.height:innerHeight;
  return {width,height,
    offsetLeft:Number(vv?.offsetLeft)||0,
    offsetTop:Number(vv?.offsetTop)||0,
    orientation:width>=height?'landscape':'portrait'};
}
function youtubeSafeInsets(){
  const cs=getComputedStyle(document.documentElement);
  const read=name=>Math.max(0,parseFloat(
    cs.getPropertyValue(name))||0);
  return {top:read('--safe-t'),right:read('--safe-r'),
    bottom:read('--safe-b'),left:read('--safe-l')};
}
function youtubeMiniRect(pos,viewport,safe={}){
  // Reine Geometrie relativ zum visualViewport. Kein
  // destruktives Clampen der gespeicherten Position: Drehen
  // darf die exakte Position der anderen Ausrichtung nie
  // ueberschreiben (Leon: Video verrutscht horizontal).
  const sl=safe.left||0, sr=safe.right||0;
  const st=safe.top||0, sb=safe.bottom||0;
  const availW=Math.max(80,viewport.width-sl-sr-12);
  const availH=Math.max(60,viewport.height-st-sb-12);
  const w=Math.max(Math.min(160,availW),
    Math.min(availW,Number(pos?.w)||320));
  const h=Math.max(Math.min(100,availH),
    Math.min(availH,Number(pos?.h)||Math.round(w*9/16)+24));
  const minX=sl+6, minY=st+6;
  const maxX=Math.max(minX,viewport.width-sr-6-w);
  const maxY=Math.max(minY,viewport.height-sb-6-h);
  const rawX=Number(pos?.x), rawY=Number(pos?.y);
  const x=Math.max(minX,Math.min(maxX,
    Number.isFinite(rawX)?rawX:maxX));
  const y=Math.max(minY,Math.min(maxY,
    Number.isFinite(rawY)?rawY:112));
  return {x,y,w,h};
}
function youtubeStoredPos(orientation){
  const by=selection.youtubeMiniPosByOrientation;
  return by?.[orientation]||selection.youtubeMiniPos||{};
}
function setYoutubeMiniPos(rect,orientation){
  const clean={x:rect.x,y:rect.y,w:rect.w,h:rect.h};
  if(!selection.youtubeMiniPosByOrientation||
      typeof selection.youtubeMiniPosByOrientation!=='object')
    selection.youtubeMiniPosByOrientation={};
  selection.youtubeMiniPosByOrientation[orientation]=clean;
  selection.youtubeMiniPos=clean; // Legacy-Spiegel
  return clean;
}
function applyYoutubeMiniPos(){
  const panel=$('youtubeMini'); if(!panel) return null;
  const vp=youtubeViewport();
  const rect=youtubeMiniRect(
    youtubeStoredPos(vp.orientation),vp,youtubeSafeInsets());
  panel.style.width=rect.w+'px';
  panel.style.height=rect.h+'px';
  // fixed-Koordinaten sind Layout-Viewport; visualViewport
  // kann auf iOS (Toolbar/Rotation) versetzt sein. Offset
  // addieren, sonst springt der Rahmen horizontal.
  panel.style.left=(vp.offsetLeft+rect.x)+'px';
  panel.style.top=(vp.offsetTop+rect.y)+'px';
  panel.style.transform='none';
  return {...rect,orientation:vp.orientation};
}
let youtubeReadyTimer=0;
function youtubeStatus(msg,isError=false){
  const mini=$('youtubeMiniStatus'), status=$('youtubeStatus'),
    err=$('youtubeMiniError');
  if(mini) mini.textContent=msg;
  if(status) status.textContent=msg;
  if(err){
    err.textContent=isError?msg:'';
    err.classList.toggle('hidden',!isError);
  }
}
function refreshYoutubeMode(){
  const on=selection.youtubeMode===true;
  const label=$('youtubeModeLabel'), hint=$('youtubeModeHint'),
    sub=$('youtubeModeSub'), btn=$('youtubeModeToggle');
  if(label) label.textContent='YouTube Mode: '+(on?'An':'Aus');
  if(hint) hint.textContent=on
    ?'Tippen zum Ausmachen – Knopf und Miniplayer werden ausgeblendet.'
    :'Tippen zum Anmachen – Knopf wird eingeblendet und die Wahl gespeichert.';
  if(sub) sub.textContent=on
    ?'An · ▶ YouTube-Knopf ist eingeblendet'
    :'Aus · YouTube-Knopf ist ausgeblendet';
  btn?.setAttribute('aria-pressed',String(on));
}
function syncYoutubeUi(){
  const panel=$('youtubeMini'), toggle=$('youtubeToggle');
  const modeOn=selection.youtubeMode===true;
  // Leon online-199: YouTube Mode Aus = Knopf und Miniplayer
  // immer versteckt, egal welcher Altzustand gespeichert war.
  toggle?.classList.toggle('hidden',!modeOn);
  toggle?.setAttribute('aria-hidden',String(!modeOn));
  if(toggle) toggle.tabIndex=modeOn?0:-1;
  // online-99: gespeicherter Offen/Minimiert-Zustand darf das
  // Panel nie in .hidden gefangen halten. Sichtbarkeit folgt
  // immer exakt dem Zustand: offen+minimiert = nur minimiert,
  // offen = sichtbar, geschlossen = hidden.
  panel?.classList.toggle('hidden',
    !modeOn||!selection.youtubeMiniOpen);
  panel?.classList.toggle('minimized',
    !!(modeOn&&selection.youtubeMiniOpen&&
      selection.youtubeMiniMinimized));
  toggle?.setAttribute('aria-expanded',
    String(!!(modeOn&&selection.youtubeMiniOpen&&
      !selection.youtubeMiniMinimized)));
  refreshYoutubeMode();
}
function setYoutubeMode(on){
  selection.youtubeMode=on===true;
  if(!selection.youtubeMode){
    clearTimeout(youtubeReadyTimer);
    selection.youtubeMiniOpen=false;
    selection.youtubeMiniMinimized=false;
    const frame=$('youtubeFrame');
    if(frame) frame.src='about:blank';
    $('youtubeFrameWrap')?.classList.add('hidden');
    youtubeStatus('YouTube Mode ist aus. Knopf und Miniplayer sind ausgeblendet.');
    refreshAudioSession(); syncMediaSession(); applyMusic();
  }
  syncYoutubeUi(); saveSelection(); refreshAudio();
  toast(selection.youtubeMode
    ?'▶️ YouTube Mode an – YouTube-Knopf eingeblendet'
    :'▶️ YouTube Mode aus – YouTube-Knopf ausgeblendet');
  return selection.youtubeMode;
}
function enableYoutubeParallel(){
  selection.youtubeParallel=true;
  // Audio-Seiteneffekte duerfen das Oeffnen nie blockieren
  // (iOS AudioSession/MediaSession koennen werfen).
  for(const fn of [refreshAudioSession,syncMediaSession,
      applyMusic,refreshAudio])
    try{ fn(); }catch{}
}
function openYoutubePanel(showForm=true){
  if(selection.youtubeMode!==true){
    syncYoutubeUi();
    toast('▶️ YouTube Mode erst in den Einstellungen anmachen');
    return false;
  }
  const panel=$('youtubeMini'); if(!panel) return false;
  selection.youtubeMiniOpen=true;
  selection.youtubeMiniMinimized=false;
  panel.classList.remove('hidden','minimized');
  enableYoutubeParallel();
  const form=$('youtubeMiniForm');
  if(showForm) form?.classList.remove('hidden');
  const miniInput=$('youtubeMiniUrl'), input=$('youtubeUrl');
  if(miniInput&&!miniInput.value)
    miniInput.value=selection.youtubeUrl||input?.value||'';
  syncYoutubeUi(); saveSelection();
  requestAnimationFrame(applyYoutubeMiniPos);
  return true;
}
function setYoutubeMini(open,announce=true){
  const panel=$('youtubeMini'), frame=$('youtubeFrame'),
    input=$('youtubeUrl'), miniInput=$('youtubeMiniUrl');
  if(!panel||!frame) return false;
  if(open&&selection.youtubeMode!==true){
    syncYoutubeUi();
    youtubeStatus('YouTube Mode ist aus. In Einstellungen → YouTube Mode anmachen, dann erscheint der Knopf.',true);
    toast('▶️ YouTube Mode erst in den Einstellungen anmachen');
    return false;
  }
  if(open){
    const raw=miniInput?.value?.trim()||input?.value?.trim()||
      selection.youtubeUrl;
    const id=youtubeVideoId(raw);
    openYoutubePanel(!id);
    if(!id){
      youtubeStatus('⚠️ Bitte gültigen YouTube-Link einfügen.',true);
      miniInput?.focus({preventScroll:true});
      return false;
    }
    selection.youtubeUrl=raw;
    if(input) input.value=raw;
    if(miniInput) miniInput.value=raw;
    $('youtubeMiniForm')?.classList.add('hidden');
    $('youtubeFrameWrap')?.classList.remove('hidden');
    youtubeStatus('▶️ YouTube läuft im Fenster – Spiel und Touch daneben bleiben frei. Rand ziehen = bewegen, Ecken ziehen = frei verformen.');
    frame.src=youtubeEmbedUrl(id);
    clearTimeout(youtubeReadyTimer);
    youtubeReadyTimer=setTimeout(()=>{
      if(selection.youtubeMiniOpen&&frame.src.includes(id))
        youtubeStatus('⚠️ Video meldet sich nicht. Möglicherweise verbietet der Kanal die Einbettung oder das Netz blockiert YouTube. Anderen Link versuchen oder externes iOS-Bild-in-Bild nutzen.',true);
    },7000);
    if(announce) toast('▶️ YouTube-Miniplayer im Spiel');
  }else{
    clearTimeout(youtubeReadyTimer);
    selection.youtubeMiniOpen=false;
    selection.youtubeMiniMinimized=false;
    frame.src='about:blank';
    panel.classList.add('hidden');
    $('youtubeFrameWrap')?.classList.add('hidden');
    refreshAudioSession(); syncMediaSession(); applyMusic();
    youtubeStatus('Miniplayer geschlossen. Parallel-Modus bleibt wie eingestellt.');
    if(announce) toast('⏹ YouTube-Miniplayer geschlossen');
  }
  syncYoutubeUi(); saveSelection(); refreshAudio();
  requestAnimationFrame(applyYoutubeMiniPos);
  return true;
}
if($('youtubeUrl')) $('youtubeUrl').value=selection.youtubeUrl||'';
if($('youtubeMiniUrl')) $('youtubeMiniUrl').value=selection.youtubeUrl||'';
let youtubeToggleHandledAt=0;
function handleYoutubeToggle(e){
  e?.preventDefault(); e?.stopPropagation();
  if(selection.youtubeMode!==true){ syncYoutubeUi(); return; }
  const now=performance.now();
  if(now-youtubeToggleHandledAt<350) return; // Tap+Click doppelt
  youtubeToggleHandledAt=now;
  const panel=$('youtubeMini');
  const panelVisible=panel&&!panel.classList.contains('hidden')&&
    !panel.classList.contains('minimized');
  if(selection.youtubeMiniOpen&&selection.youtubeMiniMinimized){
    // Minimiert wiederherstellen - auch wenn .hidden haengt.
    openYoutubePanel(!$('youtubeFrame')?.src||
      $('youtubeFrame').src==='about:blank');
  }else if(selection.youtubeMiniOpen&&panelVisible&&
      youtubeVideoId(selection.youtubeUrl)){
    // Laufendes Video: ▶ oeffnet/schliesst nur das Panel
    // (Link aendern, Minimieren, Schliessen) als Overlay,
    // das Video laeuft dahinter weiter.
    $('youtubeMiniForm')?.classList.toggle('hidden');
    syncYoutubeUi(); applyYoutubeMiniPos();
  }else{
    // Auch gespeichertes offen-ohne-Video (Reload) oeffnet.
    openYoutubePanel(true);
    if(selection.youtubeUrl)
      youtubeStatus('▶️ Letztes Video ist eingetragen – „Spielen“ tippen oder neuen Link einfügen.');
  }
}
$('youtubeToggle')?.addEventListener('click',handleYoutubeToggle);
// Echter iPhone-Tap: pointerup als Fallback, falls ein Overlay
// den synthetischen Click schluckt; Dedupe oben verhindert
// Doppel-Toggle.
$('youtubeToggle')?.addEventListener('pointerup',e=>{
  if(e.pointerType==='touch') handleYoutubeToggle(e);
});
$('youtubeMiniForm')?.addEventListener('submit',e=>{
  e.preventDefault(); setYoutubeMini(true);
});
$('youtubePaste')?.addEventListener('click',async()=>{
  try{
    const text=await navigator.clipboard.readText();
    if(text) $('youtubeMiniUrl').value=text.trim();
    youtubeStatus(text?'Link eingefügt – jetzt „Spielen“ tippen.'
      :'Zwischenablage ist leer. Link bitte manuell einfügen.');
  }catch{
    youtubeStatus('Einfügen wurde vom Browser nicht erlaubt. Bitte lange ins Feld tippen und „Einfügen“ wählen.',true);
    $('youtubeMiniUrl')?.focus({preventScroll:true});
  }
});
$('youtubeMinimize')?.addEventListener('click',()=>{
  selection.youtubeMiniMinimized=true;
  syncYoutubeUi(); saveSelection();
});
$('youtubeOpen')?.addEventListener('click',()=>setYoutubeMini(true));
$('youtubeClose')?.addEventListener('click',()=>setYoutubeMini(false));
$('youtubeMiniClose')?.addEventListener('click',()=>setYoutubeMini(false));
$('youtubeFrame')?.addEventListener('load',()=>{
  try{
    $('youtubeFrame').contentWindow?.postMessage(JSON.stringify(
      {event:'listening',id:'sprite-youtube'}),'*');
  }catch{}
});
addEventListener('message',e=>{
  if(!/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(e.origin)) return;
  let data=e.data;
  try{ if(typeof data==='string') data=JSON.parse(data); }catch{ return; }
  if(data?.event==='onReady'){
    clearTimeout(youtubeReadyTimer);
    youtubeStatus('▶️ YouTube läuft im Fenster – Spiel und Touch daneben bleiben frei.');
  }
  if(data?.event==='onError'){
    clearTimeout(youtubeReadyTimer);
    const code=Number(data.info);
    youtubeStatus((code===101||code===150)
      ?'⚠️ Dieses Video darf nicht eingebettet werden (Kanal-Einstellung). Bitte anderes Video wählen oder externes iOS-Bild-in-Bild nutzen.'
      :'⚠️ YouTube konnte dieses Video hier nicht abspielen. Bitte anderen Link versuchen oder externes iOS-Bild-in-Bild nutzen.',true);
    $('youtubeMiniForm')?.classList.remove('hidden');
    requestAnimationFrame(applyYoutubeMiniPos);
  }
});
{
  // Keine eigenen Steuer-Elemente im Player (Leon): schmaler
  // transparenter Rand ziehen = frei bewegen, unsichtbare
  // Eck-Griffe ziehen = frei gross/klein + verformen. Die
  // Videoflaeche selbst gehoert komplett YouTubes Bedienung.
  const panel=$('youtubeMini');
  let drag=null;
  const startDrag=(e,mode)=>{
    const vp=youtubeViewport(), box=panel.getBoundingClientRect();
    drag={id:e.pointerId,mode,sx:e.clientX,sy:e.clientY,
      orientation:vp.orientation,
      x:box.left-vp.offsetLeft,y:box.top-vp.offsetTop,
      w:box.width,h:box.height};
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.preventDefault(); e.stopPropagation();
  };
  panel?.addEventListener('pointerdown',e=>{
    // Nur der Rand (Panel selbst, nicht Video/Formular/Griffe)
    // bewegt das Fenster.
    if(e.target!==panel) return;
    startDrag(e,'move');
  });
  for(const grip of document.querySelectorAll('[data-yt-resize]'))
    grip.addEventListener('pointerdown',e=>
      startDrag(e,grip.dataset.ytResize));
  const onMove=e=>{
    if(!drag||e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.sx, dy=e.clientY-drag.sy;
    let {x,y,w,h}=drag;
    if(drag.mode==='move'){ x+=dx; y+=dy; }
    else{
      if(drag.mode.includes('e')) w+=dx;
      if(drag.mode.includes('s')) h+=dy;
      if(drag.mode.includes('w')){ w-=dx; x+=dx; }
      if(drag.mode.includes('n')){ h-=dy; y+=dy; }
      // Mindest-/Maximalgroesse, ohne dass die Gegenkante springt
      const vp=youtubeViewport(), safe=youtubeSafeInsets();
      const availW=Math.max(80,vp.width-safe.left-safe.right-12);
      const availH=Math.max(60,vp.height-safe.top-safe.bottom-12);
      const cw=Math.max(Math.min(160,availW),Math.min(availW,w));
      const ch=Math.max(Math.min(100,availH),Math.min(availH,h));
      if(drag.mode.includes('w')) x+=w-cw;
      if(drag.mode.includes('n')) y+=h-ch;
      w=cw; h=ch;
    }
    setYoutubeMiniPos({x,y,w,h},drag.orientation);
    applyYoutubeMiniPos(); e.preventDefault();
  };
  const endDrag=e=>{
    if(!drag||e.pointerId!==drag.id) return;
    drag=null; saveSelection(); // Position/Breite/Hoehe AutoSave
  };
  panel?.addEventListener('pointermove',onMove);
  panel?.addEventListener('pointerup',endDrag);
  panel?.addEventListener('pointercancel',endDrag);
  panel?.addEventListener('pointerdown',e=>e.stopPropagation());
  panel?.addEventListener('touchstart',e=>e.stopPropagation(),
    {passive:true});
  $('youtubeToggle')?.addEventListener('pointerdown',
    e=>e.stopPropagation());
  let youtubePosFrame=0;
  const scheduleYoutubePos=()=>{
    cancelAnimationFrame(youtubePosFrame);
    youtubePosFrame=requestAnimationFrame(applyYoutubeMiniPos);
  };
  addEventListener('resize',scheduleYoutubePos);
  addEventListener('orientationchange',()=>{
    scheduleYoutubePos();
    setTimeout(scheduleYoutubePos,280); // iOS misst erst spaet
  });
  window.visualViewport?.addEventListener('resize',scheduleYoutubePos);
  window.visualViewport?.addEventListener('scroll',scheduleYoutubePos);
  addEventListener('pageshow',scheduleYoutubePos);
  addEventListener('snr-orientation',scheduleYoutubePos);
  if(selection.youtubeMode&&selection.youtubeMiniOpen&&youtubeVideoId(selection.youtubeUrl)){
    const wasMinimized=!!selection.youtubeMiniMinimized;
    setYoutubeMini(true,false);
    selection.youtubeMiniMinimized=wasMinimized;
    syncYoutubeUi(); saveSelection();
  }else if(selection.youtubeMode&&selection.youtubeMiniOpen){
    // Offen gespeichert, aber kein Video: Panel/Formular zeigen
    // statt unsichtbar gefangen; minimiert bleibt minimiert.
    const wasMinimized=!!selection.youtubeMiniMinimized;
    openYoutubePanel(true);
    selection.youtubeMiniMinimized=wasMinimized;
    syncYoutubeUi(); saveSelection();
  }else syncYoutubeUi();
  applyYoutubeMiniPos();
}

// Mikrofon + Lautsprecher (Leon): hier statt in Online.
// Ehrlich: Namen erst nach Erlaubnis, Lautsprecher-Auswahl
// nur wo der Browser sie anbietet - sonst Standardgeraet.
// Lautsprecher-Status ehrlich (Leon): iOS kennt keinen
// Lautsprecher-Erlaubnis-Dialog, Ausgabe laeuft nach
// Nutzer-Geste ueber System-Standard (Bluetooth/Kopfhoerer
// im System waehlen). PC/Konsole: Auswahl wo Browser sie
// anbietet (enumerateDevices/selectAudioOutput/setSinkId).
function updateSpeakerStatus(extra=''){
  const el=$('audioSpeakerStatus'); if(!el) return;
  const vol=selection.voiceVolume??100;
  const ready=typeof voiceCtx!=='undefined'&&
    voiceCtx?.state==='running';
  el.textContent=(ready
    ?'🔊 Lautsprecher bereit'
    :'🔇 Lautsprecher noch blockiert – einmal ins Spiel tippen')+
    (selection.speakerId&&selection.speakerId!=='default'
      ?' · gewähltes Ausgabegerät':' · Standardgerät')+
    (vol<=0?' · ⚠️ Stimmen-Lautstärke 0 %':' · Stimmen '+vol+' %')+
    (typeof voiceMuted!=='undefined'&&voiceMuted
      ?' · 🔇 stumm geschaltet':'')+extra;
}
async function applySpeakerSelection(){
  const id=selection.speakerId||'default';
  try{
    const ctx=ensureVoiceCtx();
    if(ctx&&typeof ctx.setSinkId==='function')
      await ctx.setSinkId(id==='default'?'':id);
    if(voiceAudio&&typeof voiceAudio.setSinkId==='function')
      await voiceAudio.setSinkId(id==='default'?'':id);
    updateSpeakerStatus(' · Auswahl angewendet.');
    return true;
  }catch{
    updateSpeakerStatus(' · ⚠️ Auswahl nicht anwendbar, '+
      'Standardgerät bleibt aktiv.');
    return false;
  }
}
async function refreshAudioDevices(){
  const mic=$('voiceMic'), spk=$('voiceSpeaker');
  const status=$('audioDeviceStatus'), hint=$('audioSpeakerHint');
  if(!mic||!spk) return;
  const fill=(sel,devices,saved,fallback)=>{
    sel.innerHTML='';
    const std=document.createElement('option');
    std.value='default'; std.textContent='Standardgerät'; sel.appendChild(std);
    devices.forEach((d,i)=>{
      if(!d.deviceId||d.deviceId==='default') return;
      const o=document.createElement('option');
      o.value=d.deviceId;
      o.textContent=d.label||`${fallback} ${i+1} (Name nach Erlaubnis)`;
      sel.appendChild(o);
    });
    sel.value=[...sel.options].some(o=>o.value===saved)?saved:'default';
  };
  try{
    const devices=await navigator.mediaDevices.enumerateDevices();
    fill(mic,devices.filter(d=>d.kind==='audioinput'),selection.micId,'Mikrofon');
    fill(spk,devices.filter(d=>d.kind==='audiooutput'),selection.speakerId,'Lautsprecher');
    const named=devices.some(d=>d.label);
    if(status) status.textContent=named
      ?'Geräte gefunden – Auswahl wird gespeichert und für Online/Voice benutzt.'
      :'Geräte-Namen zeigt der Browser erst nach Mikrofon-Erlaubnis.';
    const spkSupported=devices.some(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default')
      || typeof navigator.mediaDevices.selectAudioOutput==='function';
    if(hint) hint.textContent=spkSupported
      ?'Lautsprecher-Auswahl wird gespeichert (Online/Voice), auch Bluetooth/Kopfhörer wo der Browser sie listet.'
      :'Dieser Browser bietet keine Lautsprecher-Auswahl – System-Standard bleibt aktiv. Bluetooth/Kopfhörer bitte im System (iPhone/PC/Konsole) auswählen, das Spiel nutzt dann dieses Gerät.';
    spk.disabled=!spkSupported;
    $('voiceSpeakerPick')?.classList.toggle('hidden',
      typeof navigator.mediaDevices.selectAudioOutput!=='function');
    updateSpeakerStatus();
  }catch{
    if(status) status.textContent='Geräte konnten nicht gelesen werden – Standardgerät bleibt aktiv.';
  }
}
$('voiceMic')?.addEventListener('change',e=>{
  selection.micId=e.target.value; saveSelection();
  toast('🎙️ Mikrofon gespeichert');});
$('voiceSpeaker')?.addEventListener('change',async e=>{
  selection.speakerId=e.target.value; saveSelection();
  unlockVoiceAudio();
  await applySpeakerSelection();
  toast('🔊 Lautsprecher gespeichert');});
$('voiceSpeakerPick')?.addEventListener('click',async()=>{
  try{
    const dev=await navigator.mediaDevices.selectAudioOutput();
    if(dev?.deviceId){
      selection.speakerId=dev.deviceId; saveSelection();
      unlockVoiceAudio(); await applySpeakerSelection();
      await refreshAudioDevices();
      toast('🔊 Lautsprecher gewählt: '+(dev.label||'Gerät'));
    }
  }catch{ updateSpeakerStatus(' · Auswahl abgebrochen.'); }
});
$('voiceSpeakerTest')?.addEventListener('click',async()=>{
  unlockVoiceAudio();
  await applySpeakerSelection();
  const ok=playToneSequence([880,1320],0.5);
  updateSpeakerStatus(ok||voiceCtx?.state==='running'
    ?' · 🔔 Testton abgespielt – hörbar?'
    :' · ⚠️ Testton blockiert, bitte erneut tippen.');
  toast('🔔 Lautsprecher-Testton');
});
$('audioButton')?.addEventListener('click',()=>{
  audioReturn='settings'; showScreen('audio');});
$('youtubeModeButton')?.addEventListener('click',()=>{
  showScreen('youtubeMode'); refreshYoutubeMode();});
$('youtubeModeToggle')?.addEventListener('click',()=>{
  setYoutubeMode(selection.youtubeMode!==true);});
$('onlineConfigButton')?.addEventListener('click',()=>{
  showScreen('onlineConfig'); refreshRelayLabel();});
$('onlineConfigDiagnose')?.addEventListener('click',()=>{
  $('onlineDiagnose')?.click();});
// --- Server hosten + Owner/Entwicklertools (Leon) ---
// Ehrlich: iPhone Safari kann keinen echten Server-Port
// oeffnen, Hintergrund wird angehalten. Hosting = Praesenz/
// Raum ueber 443-WSS, solange das Spiel offen ist.
let ownerMode=store.get('ownerMode',false)===true;
let officialHosting=store.get('officialHosting',false)===true;
let officialSession=null, officialDirectory=null;
const myServerUrl=()=>resolveServerUrl(
  store.get('serverUrl',''))||undefined;
const myOwnerCode=()=>store.get('ownerCode','')||undefined;
const myServerName=()=>String(store.get('serverName','')||'')
  .trim().slice(0,48)||onlineMyName();
function refreshServerHosting(){
  if($('serverNameInput'))
    $('serverNameInput').value=store.get('serverName','')||'';
  $('devToolsButton')?.classList.toggle('hidden',!ownerMode);
  if($('serverUrlInput'))
    $('serverUrlInput').value=
      store.get('serverUrl','')==='none'?''
      :(store.get('serverUrl','')||DEFAULT_SERVER_URL);
  if($('officialServerLabel'))
    $('officialServerLabel').textContent=
      'Official Sprite n Run Server by Geesus1225 Hosten: '+
      (officialHosting?'An':'Aus');
}
$('serverHostingButton')?.addEventListener('click',()=>{
  showScreen('serverHosting'); refreshServerHosting();});
$('devToolsButton')?.addEventListener('click',()=>{
  if(!ownerMode){ toast('Nur Owner-Version'); return; }
  showScreen('devTools'); refreshServerHosting();});
$('serverUrlSave')?.addEventListener('click',()=>{
  const raw=String($('serverUrlInput')?.value||'').trim();
  const url=normalizeServerUrl(raw);
  if(raw&&!url){ toast('Server-URL nicht lesbar'); return; }
  store.set('serverUrl',url||'none');
  onlineSession=null; onlineDirectory=null;
  officialDirectory=null;
  toast(url?'☁️ Cloudflare-Server gespeichert (Auto-Save)'
    :'☁️ Server-URL geleert, öffentlicher Fallback aktiv');
  onlineSound('connect');
});
$('serverNameSave')?.addEventListener('click',()=>{
  const name=String($('serverNameInput')?.value||'')
    .trim().slice(0,48);
  store.set('serverName',name);
  toast(name?`🖥️ Servername gespeichert: ${name}`
    :'🖥️ Servername = dein Spielername');
  onlineSound('connect');
});
$('ownerCodeSave')?.addEventListener('click',()=>{
  const code=String($('ownerCodeInput')?.value||'')
    .trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(code==='GEESUS1225'||code==='GEESUS1215'){
    ownerMode=true; store.set('ownerMode',true);
    store.set('ownerCode',code);
    refreshServerHosting();
    toast('🛠️ Owner-Version aktiv: Entwicklertools in Einstellungen');
    onlineSound('ready');
  }else toast('Owner-Code nicht erkannt');
});
async function startOfficialServer(){
  if(!ownerMode||officialSession) return;
  officialDirectory=officialDirectory||createDirectory(
    {serverUrl:myServerUrl(),ownerCode:myOwnerCode()});
  await officialDirectory.start();
  const cfg=onlineHostConfig();
  await officialDirectory.register({code:OFFICIAL_ROOM_CODE,
    host:onlineMyName(),serverName:OFFICIAL_SERVER_NAME,
    official:true,map:cfg.course,sprites:cfg.spritesToWin,
    lives:cfg.lives,rounds:cfg.roundsToWin,
    startPercent:cfg.startPercent,players:1,maxPlayers:4,
    friendCode:ownFriendCode});
  officialSession=createOnlineSession({
    serverUrl:myServerUrl(),
    forceRelay:onlineForceRelay,
    onMessage:msg=>{
      if(onlineSession===officialSession)
        handleOnlineMessage(msg);
      else if(msg.type==='hello')
        officialSession?.send({type:'busy',
          message:'Official Server ist gerade in einem Raum.'});
    },
    onCall:call=>{ try{call.close();}catch{} },
    onStatus:(state,info)=>{
      if(state==='connected'&&!onlineSession){
        // Gast auf Official Server: Raum uebernehmen, Leon
        // spielt als Host. Zweite Instanz daneben bleibt
        // ueber normalen Raum moeglich.
        onlineSession=officialSession; onlineRole='host';
        versus='online'; onlineLocalReady=false;
        toast('👑 Spieler auf dem Official Server!');
        onlineSound('join');
        showScreen('onlineLobby'); renderOnlineLobby();
        onlineSendHello();
      }else if(state==='waiting'){
        toast('👑 Official Server online (Code GEESUS)');
      }else if(state==='error'&&officialHosting){
        toast('Official Server: '+(info.message||'Fehler'));
      }
    },
  });
  officialSession.host(OFFICIAL_ROOM_CODE);
}
function stopOfficialServer(){
  officialDirectory?.unregister();
  if(onlineSession===officialSession) onlineSession=null;
  officialSession?.close(); officialSession=null;
}
$('officialServerToggle')?.addEventListener('click',async()=>{
  if(!ownerMode){ toast('Nur Owner-Version'); return; }
  officialHosting=!officialHosting;
  store.set('officialHosting',officialHosting);
  refreshServerHosting(); onlineSound('connect');
  if(officialHosting){ await startOfficialServer();
    toast('👑 Official Server wird gehostet (Spiel offen lassen)');
  }else{ stopOfficialServer();
    toast('Official Server aus'); }
});
refreshServerHosting();
// Owner-Geraet: Official Server automatisch wieder hosten,
// wenn Toggle an war (Auto-Save, Leon).
setTimeout(()=>{ if(ownerMode&&officialHosting)
  startOfficialServer().catch(()=>{}); },1800);


// --- HUD konfigurieren (Leon): jeder Spieler eigenes Settings-
// Menue (Spieler 1-4 oben), darunter seine HUD-Konfiguration
// fuer seinen eigenen Screen. Elemente frei ziehen, Groesse +
// Deckkraft pro Element, Reset. Vorschau = eigener Screen
// (Haelfte/Drittel/Viertel je Modus) exakt herunterskaliert:
// Prozent-Positionen und relative Groessen wie im Spiel.
function hudViewport(){
  const size=canvasSizeForStage(innerWidth,innerHeight);
  const count=playerCountForMode(selection.mode);
  const vps=splitScreenViewports(size.width,size.height,selection.mode,count);
  return selection.mode==='cpu'
    ? {x:0,y:0,w:size.width,h:size.height,player:hudPlayer}
    : (vps[hudPlayer]||vps[0]);
}
function saveHud(){ selection.hudByPlayer=
  normalizeHudByPlayer(selection.hudByPlayer); saveSelection(); applyGraphics(); applyChatHud(); }
function renderHudConfig(){
  const tabs=$('hudPlayerTabs'), preview=$('hudPreview'),
    controls=$('hudControls'), summary=$('hudConfigSummary');
  if(!tabs||!preview||!controls) return;
  selection.hudByPlayer=normalizeHudByPlayer(selection.hudByPlayer);
selection.enemyLevel=Math.max(1,Math.min(10,Math.round(selection.enemyLevel)||4));
for(const k of ['showTranscriptMessages','showChatMessages','hearTts'])
  selection[k]=selection[k]!==false;
  tabs.innerHTML='';
  for(let i=0;i<4;i++){
    const b=document.createElement('button');
    b.type='button'; b.className='hud-player-tab menu-bar'+
      (i===hudPlayer?' selected':'');
    b.style.setProperty('--hud-color',HUD_PLAYER_COLORS[i]);
    b.textContent=`Spieler ${i+1}`;
    b.setAttribute('aria-pressed',i===hudPlayer?'true':'false');
    b.addEventListener('click',()=>{hudPlayer=i;renderHudConfig();
      normalizeMenuSelection(screenEls.hudConfig);});
    tabs.appendChild(b);
  }
  const vp=hudViewport();
  const modeText=selection.mode==='3p'?'Drittel (3P Streifen)'
    :selection.mode==='4p'?'Viertel (4P)':selection.mode==='2p'
      ?'Hälfte (2P)':'Vollbild (CPU)';
  if(summary) summary.textContent=
    `Spieler ${hudPlayer+1} · eigenes HUD auf seinem Screen (${modeText}). `+
    'Element ziehen, Größe und Deckkraft pro Element. Kompass folgt der Pause, Chat-Knopf und Chat-Feed getrennt.';
  preview.style.aspectRatio=`${vp.w} / ${vp.h}`;
  preview.style.width=`min(760px,100%,${Math.round(innerHeight*0.52*vp.w/vp.h)}px)`;
  preview.dataset.player=String(hudPlayer);
  preview.dataset.viewport=`${vp.w}x${vp.h}`;
  preview.innerHTML='';
  const cfg=selection.hudByPlayer[hudPlayer];
  for(const {id,label} of HUD_ELEMENTS){
    const c=hudElementCenter(cfg,id,hudPlayer,selection.mode);
    const base=id==='badge'?{w:Math.min(320,Math.max(150,vp.w*0.38)),h:74}
      :id==='chatButton'?{w:118,h:48}
      :id==='chatFeed'?{w:Math.min(440,Math.max(240,vp.w*0.36)),h:160}
      :id==='percent'?{w:Math.min(196,Math.max(120,vp.w*0.30)),h:Math.min(92,Math.max(58,vp.h*0.30))}
      :{w:64,h:56};
    const el=document.createElement('div');
    el.className=`hud-preview-el hud-preview-${id}`+
      (id===hudElement?' selected':'');
    el.dataset.element=id; el.setAttribute('role','button');
    el.setAttribute('aria-label',`${label} Spieler ${hudPlayer+1} ziehen`);
    el.style.left=c.x+'%'; el.style.top=c.y+'%';
    el.style.width=(base.w*c.scale/vp.w*100)+'%';
    el.style.height=(base.h*c.scale/vp.h*100)+'%';
    el.style.opacity=String(c.opacity);
    el.style.setProperty('--hud-color',HUD_PLAYER_COLORS[hudPlayer]);
    el.innerHTML=id==='badge'
      ?`<b>P${hudPlayer+1} ${charName(selection.characters[hudPlayer])}</b><span>❤️×5 🪙×0/8 ✨×0/5</span>`
      :id==='chatButton'?'<b>💬 Chat</b>'
      :id==='chatFeed'?'<span>Leon: Hallo!</span><span>/t = KI-Stimme</span>'
      :id==='percent'?`<b>P${hudPlayer+1}</b><strong>500%</strong>`
      :'<strong>❚❚</strong>';
    el.addEventListener('pointerdown',e=>{
      hudElement=id;
      preview.querySelectorAll('.hud-preview-el').forEach(x=>
        x.classList.toggle('selected',x.dataset.element===id));
      renderHudControls();
      const rect=preview.getBoundingClientRect();
      const move=ev=>{
        const x=Math.max(2,Math.min(98,(ev.clientX-rect.left)/rect.width*100));
        const y=Math.max(2,Math.min(98,(ev.clientY-rect.top)/rect.height*100));
        selection.hudByPlayer[hudPlayer][id].x=Math.round(x*10)/10;
        selection.hudByPlayer[hudPlayer][id].y=Math.round(y*10)/10;
        el.style.left=x+'%'; el.style.top=y+'%';
        saveHud();
      };
      const up=()=>{removeEventListener('pointermove',move);
        removeEventListener('pointerup',up);};
      addEventListener('pointermove',move);
      addEventListener('pointerup',up);
      e.preventDefault();
    });
    preview.appendChild(el);
    if(id==='pause'){ // Kompass folgt Pause
      const needle=document.createElement('div');
      needle.className='hud-preview-compass'; needle.textContent='➤';
      needle.style.left=c.x+'%';
      needle.style.top=`calc(${c.y}% + ${(base.h*c.scale/2+24)/vp.h*100}%)`;
      needle.style.opacity=String(c.opacity);
      preview.appendChild(needle);
    }
  }
  renderHudControls();
}
function renderHudControls(){
  const controls=$('hudControls'); if(!controls) return;
  const cfg=selection.hudByPlayer[hudPlayer][hudElement];
  const label=HUD_ELEMENTS.find(e=>e.id===hudElement)?.label||hudElement;
  controls.innerHTML='';
  const tabs=document.createElement('div'); tabs.className='hud-element-tabs';
  for(const e of HUD_ELEMENTS){
    const b=document.createElement('button');
    b.type='button'; b.className='hud-element-tab menu-bar'+
      (e.id===hudElement?' selected':'');
    b.textContent=e.label;
    b.addEventListener('click',()=>{hudElement=e.id;renderHudConfig();});
    tabs.appendChild(b);
  }
  controls.appendChild(tabs);
  const mkSlider=(text,min,max,value,fmt,oninput)=>{
    const row=document.createElement('label'); row.className='hud-slider-row';
    const name=document.createElement('span'); name.textContent=text;
    const slider=document.createElement('input');
    slider.type='range'; slider.min=min; slider.max=max; slider.step=1;
    slider.value=value; slider.className='hud-slider';
    slider.setAttribute('aria-label',`${label} ${text} Spieler ${hudPlayer+1}`);
    const val=document.createElement('b'); val.textContent=fmt(value);
    slider.addEventListener('input',()=>{
      oninput(Number(slider.value)); val.textContent=fmt(Number(slider.value));
      saveHud(); renderHudPreviewOnly();
    });
    row.append(name,slider,val); controls.appendChild(row);
  };
  mkSlider('Größe',50,200,Math.round(cfg.scale*100),v=>v+'%',
    v=>{selection.hudByPlayer[hudPlayer][hudElement].scale=v/100;});
  mkSlider('Deckkraft',10,100,Math.round(cfg.opacity*100),v=>v+'%',
    v=>{selection.hudByPlayer[hudPlayer][hudElement].opacity=v/100;});
  const pos=document.createElement('p'); pos.className='hint hud-pos';
  const c=hudElementCenter(selection.hudByPlayer[hudPlayer],
    hudElement,hudPlayer,selection.mode);
  pos.textContent=`${label} · Spieler ${hudPlayer+1} · Position `+
    `${Math.round(c.x)}% / ${Math.round(c.y)}%${c.custom?'':' (Standard)'}`;
  controls.appendChild(pos);
}
function renderHudPreviewOnly(){
  // Nur Vorschau-Elemente aktualisieren, Slider-Fokus behalten
  const preview=$('hudPreview'); if(!preview) return;
  const vp=hudViewport();
  const cfg=selection.hudByPlayer[hudPlayer];
  preview.querySelectorAll('.hud-preview-el').forEach(el=>{
    const id=el.dataset.element;
    const c=hudElementCenter(cfg,id,hudPlayer,selection.mode);
    const base=id==='badge'?{w:Math.min(320,Math.max(150,vp.w*0.38)),h:74}
      :id==='chatButton'?{w:118,h:48}
      :id==='chatFeed'?{w:Math.min(440,Math.max(240,vp.w*0.36)),h:160}
      :id==='percent'?{w:Math.min(196,Math.max(120,vp.w*0.30)),h:Math.min(92,Math.max(58,vp.h*0.30))}
      :{w:64,h:56};
    el.style.left=c.x+'%'; el.style.top=c.y+'%';
    el.style.width=(base.w*c.scale/vp.w*100)+'%';
    el.style.height=(base.h*c.scale/vp.h*100)+'%';
    el.style.opacity=String(c.opacity);
  });
}
$('hudConfigButton')?.addEventListener('click',()=>{
  hudReturn='settings'; showScreen('hudConfig');});
$('hudResetPlayer')?.addEventListener('click',()=>{
  selection.hudByPlayer[hudPlayer]=defaultHudConfig();
  saveHud(); renderHudConfig(); toast(`HUD Spieler ${hudPlayer+1}: Standard`);});
$('hudResetAll')?.addEventListener('click',()=>{
  selection.hudByPlayer=normalizeHudByPlayer();
  saveHud(); renderHudConfig(); toast('HUD alle Spieler: Standard');});
window.visualViewport?.addEventListener?.('resize',()=>{
  if(screen==='hudConfig') renderHudConfig(); });

$('itemsButton')?.addEventListener('click',()=>{panelReturn=null;showScreen('items');});
$('controlsButton')?.addEventListener('click',()=>{controlsReturn='settings';showScreen('controlsHub');});
$('helpButton')?.addEventListener('click',()=>showScreen('help'));
$('saveMyDefault')?.addEventListener('click',()=>{
  // Manuell speichern bleibt moeglich (Leon), Auto-Save laeuft
  // ohnehin bei jeder Aenderung. Standard = alle Konfig.
  store.set('myDefault',{selection,profiles,activeProfile});
  try{ writeAutoSave(localStorage); }catch{}
  toast('⭐ Standard gespeichert (Auto-Save aktiv)');
  refreshSettings();
});
$('resetMyDefault')?.addEventListener('click',()=>{
  const d=store.get('myDefault',null);
  if(!d){toast('Kein Standard gespeichert');return;}
  Object.assign(selection,d.selection); syncFovOrientation(); selection.hudByPlayer=normalizeHudByPlayer(selection.hudByPlayer);
selection.enemyLevel=Math.max(1,Math.min(10,Math.round(selection.enemyLevel)||4));
for(const k of ['showTranscriptMessages','showChatMessages','hearTts'])
  selection[k]=selection[k]!==false; profiles=d.profiles||profiles;
  activeProfile=d.activeProfile||0; saveSelection(); saveProfiles();
  refreshSettings(); toast('↩ Auf deinen Standard zurückgesetzt');
});
$('exportMyDefault')?.addEventListener('click',()=>{
  // Export aller Konfigurationen inkl. Player Card (Leon):
  // Code an Muse schicken -> wird Spiel-Standard naechste Version.
  saveSelection(); saveProfiles();
  try{ writeAutoSave(localStorage); }catch{}
  const code=exportConfigCode(localStorage);
  const ta=$('myDefaultCode'); if(ta) ta.value=code;
  navigator.clipboard?.writeText(code).catch(()=>{});
  toast('📋 Konfig-Code kopiert – an Muse schicken = Spiel-Standard');
});
$('importMyDefault')?.addEventListener('click',()=>{
  const applied=applyConfigCode(localStorage,
    $('myDefaultCode')?.value||'');
  if(!applied){ toast('Code nicht lesbar'); return; }
  Object.assign(selection,store.get('selection',{}));
  syncFovOrientation();
  selection.hudByPlayer=normalizeHudByPlayer(selection.hudByPlayer);
selection.enemyLevel=Math.max(1,Math.min(10,Math.round(selection.enemyLevel)||4));
for(const k of ['showTranscriptMessages','showChatMessages','hearTts'])
  selection[k]=selection[k]!==false;
  profiles=store.get('profiles',profiles);
  activeProfile=store.get('activeProfile',0);
  saveSelection(); saveProfiles(); refreshSettings();
  toast('⬇ Konfiguration exakt importiert (Auto-Save)');
});
$('factoryReset')?.addEventListener('click',()=>{
  // Werkseinstellungen loescht auch Auto-Save/Standard, sonst
  // stellt der Snapshot alles wieder her.
  for(const k of Object.keys(localStorage))
    if(k.startsWith('snr2-')) localStorage.removeItem(k);
  toast('⚠ Werkseinstellungen beim nächsten Start');
});

// --- Items: nur Items, die es im Spiel wirklich gibt ---
// Regeln werden gespeichert, ans Spiel gegeben und wirken dort
// je Spieler (Dose/Muenzen aus Box + Muenzen auf der Map).
selection.itemRules={dose:'both',coin:'both',...(selection.itemRules||{})};
const ITEM_DEFS=[['dose','🥫 Power-Dose'],['coin','🪙 Münze']];
const itemGrid=$('itemGrid');
function refreshItems(){
  itemGrid?.querySelectorAll('.item-cell').forEach(b=>{
    const name=ITEM_DEFS.find(d=>d[0]===b.dataset.item)?.[1]||b.dataset.item;
    const st=selection.itemRules[b.dataset.item]||'both';
    b.dataset.state=st;
    b.textContent=`${name} · ${{both:'Beide',off:'Aus',p1:'Nur P1',p2:'Nur P2'}[st]}`;
  });
}
if(itemGrid && !itemGrid.children.length){
  for(const [key,name] of ITEM_DEFS){
    const b=document.createElement('button');
    b.type='button'; b.className='item-cell menu-bar'; b.dataset.item=key;
    b.addEventListener('click',()=>{
      const order=['both','off','p1','p2'];
      selection.itemRules[key]=order[(order.indexOf(selection.itemRules[key]||'both')+1)%4];
      saveSelection(); refreshItems();
      window.__snr2?.applyMatchSettings?.(selection);
      toast('Item-Regeln gespeichert und angewendet');
    });
    itemGrid.appendChild(b);
  }
  refreshItems();
}
for(const [id,rule] of [['itemsAll','both'],['itemsNone','off'],['itemsClassic','both']])
  $(id)?.addEventListener('click',()=>{
    selection.itemRules={dose:rule,coin:rule};
    saveSelection(); refreshItems();
    window.__snr2?.applyMatchSettings?.(selection);
    toast(rule==='off'?'Items aus – angewendet':'Item-Regeln gespeichert und angewendet');
  });

// --- Steuerungs-Hub: Mobile nur Layout, Controller/Tastatur Belegung ---
$('mobileSettingsButton')?.addEventListener('click',()=>openTouchLayoutEditor());
$('controllerSettingsButton')?.addEventListener('click',()=>openEditor('Controller Setting'));
$('keyboardSettingsButton')?.addEventListener('click',()=>openEditor('Tastatur Setting'));
// --- Controller zuordnen (Leon): Kategorie unter Tastatur ---
let deviceAssignOpen=-1;
function deviceOptions(){
  const opts=[{dev:'touch',label:'📱 Touch-Steuerung'},
    {dev:'keyboard',label:'⌨️ Tastatur+Maus'}];
  connectedPads().forEach((pad,idx)=>opts.push({
    dev:'pad'+idx,label:`🎮 Controller ${idx+1} – ${pad.id}`}));
  // Zugeordneter, gerade getrennter Controller bleibt waehlbar
  for(const dev of deviceAssign)
    if(dev.startsWith('pad')&&!opts.some(o=>o.dev===dev))
      opts.push({dev,label:deviceLabel(dev)});
  return opts;
}
function renderDeviceAssign(){
  // Echte Tabelle (Leon): P1-P4 untereinander, Input direkt
  // neben dem Spieler, zu dem er gehoert (Spieler | Input).
  const list=$('deviceAssignList'); if(!list) return;
  list.innerHTML='';
  const table=document.createElement('table');
  table.className='device-table';
  table.innerHTML='<thead><tr><th>Spieler</th><th>Input</th></tr></thead>';
  const tbody=document.createElement('tbody');
  for(let player=0;player<4;player++){
    const tr=document.createElement('tr');
    tr.className='device-table-row'; tr.dataset.player=String(player);
    const tdPlayer=document.createElement('td');
    tdPlayer.className='device-table-player';
    tdPlayer.innerHTML=`<span style="color:${CHAR_CURSOR_COLORS[player]}">●</span> P${player+1}`;
    const tdInput=document.createElement('td');
    tdInput.className='device-table-input';
    const row=document.createElement('button');
    row.type='button'; row.className='menu-item menu-bar device-assign-row';
    row.dataset.player=String(player);
    row.dataset.focusKey='device-row-'+player;
    row.innerHTML=`<b>${deviceLabel(deviceAssign[player])}</b> <span aria-hidden="true">▾</span>`;
    row.addEventListener('click',()=>{
      deviceAssignOpen=deviceAssignOpen===player?-1:player;
      renderDeviceAssign();
      const first=list.querySelector(
        `.device-option[data-player="${player}"]`);
      if(first) selectMenuPoint(first,$('screenDeviceAssign'));
    });
    tdInput.appendChild(row);
    tr.append(tdPlayer,tdInput);
    tbody.appendChild(tr);
    if(deviceAssignOpen===player){
      const dropTr=document.createElement('tr');
      dropTr.className='device-dropdown-row';
      const dropTd=document.createElement('td');
      dropTd.colSpan=2;
      const drop=document.createElement('div');
      drop.className='device-dropdown';
      drop.dataset.player=String(player);
      for(const opt of deviceOptions()){
        const b=document.createElement('button');
        b.type='button'; b.className='menu-item menu-bar device-option';
        b.dataset.player=String(player); b.dataset.device=opt.dev;
        b.dataset.focusKey='device-opt-'+player+'-'+opt.dev;
        const owner=deviceAssign.indexOf(opt.dev);
        b.textContent=opt.label+(owner>=0&&owner!==player
          ?` (aktuell P${owner+1} – tauscht)`:'')+
          (owner===player?' ✓':'');
        b.addEventListener('click',()=>{
          const before=deviceAssign[player];
          deviceAssign=assignDeviceSwap(deviceAssign,player,opt.dev);
          saveDeviceAssign(); deviceAssignOpen=-1;
          renderDeviceAssign(); refreshCharacter();
          toast(owner>=0&&owner!==player
            ?`Getauscht: P${player+1} = ${deviceLabel(opt.dev)}, P${owner+1} = ${deviceLabel(before)}`
            :`P${player+1}: ${deviceLabel(opt.dev)}`);
        });
        drop.appendChild(b);
      }
      dropTd.appendChild(drop);
      dropTr.appendChild(dropTd);
      tbody.appendChild(dropTr);
    }
  }
  table.appendChild(tbody);
  list.appendChild(table);
  const hint=$('deviceAssignHint');
  if(hint) hint.textContent=connectedPads().length
    ?`${connectedPads().length} Controller verbunden. Auswahl wirkt in Character-Wahl und Spiel. Gegen Bots steuert der erste Controller immer P1.`
    :'Kein Controller verbunden – Touch und Tastatur+Maus sind wählbar. Controller erscheinen hier, sobald sie verbunden sind.';
  document.body.dataset.deviceAssign=deviceAssign.join(' ');
}
$('deviceAssignButton')?.addEventListener('click',()=>{
  deviceAssignOpen=-1; renderDeviceAssign();
  showScreen('deviceAssign');
  // Immer visueller Indikator (Leon): Fokus auf erster Zeile.
  const first=document.querySelector('.device-assign-row');
  if(first){ selectMenuPoint(first,$('screenDeviceAssign'));
    window.__snrNavSetFocus?.('device-row-0',true); }
});

// Touch (shield-counter-1): nur ein individuell gestaltbares Layout wie vorher, keine Tabelle.
// Buttons ziehen, Groesse/Deckkraft je Button, Presets, je Spieler gespeichert.
// Zwei Angriffsknoepfe, strikt getrennt (Leon): ⚔ Schnellangriff
// und ✦ Spezialangriff, beide im Layout gestaltbar wie im Spiel.
const TOUCH_BUTTONS=[
  ['pad','◎','Touch-Pad'],['sprint','»','Sprint'],
  ['shield','🛡','Schild'],['grab','🤚','Greifen'],
  ['special','✦','Spezial'],
  ['attack','⚔','Schnell'],['jump','⬆','Sprung'],
  ['pound','⬇','Stampf'],['ladder','🪜','Leiter'],
];
const TOUCH_PRESETS={
  standard:{pad:[14,82,116,.62],sprint:[43,82,54,.72],shield:[52,82,58,.78],grab:[61,82,58,.78],special:[70,82,60,.78],attack:[80,82,64,.78],jump:[91,82,64,.72],pound:[91,58,58,.78],ladder:[80,58,54,.78]},
  kompakt:{pad:[13,86,96,.52],sprint:[50,86,50,.6],shield:[58,86,52,.68],grab:[66,86,52,.68],special:[74,86,54,.68],attack:[83,86,56,.68],jump:[93,86,56,.6],pound:[93,63,50,.68],ladder:[83,63,50,.68]},
  gross:{pad:[17,78,140,.72],sprint:[42,78,62,.82],shield:[51,78,68,.88],grab:[60,78,68,.88],special:[69,78,72,.88],attack:[79,78,78,.88],jump:[90,78,78,.82],pound:[90,52,66,.88],ladder:[79,52,62,.88]},
};
const cloneLayout=l=>JSON.parse(JSON.stringify(l));
let touchLayouts=store.get('touchLayouts',null);
if(!Array.isArray(touchLayouts)||touchLayouts.length!==4)
  touchLayouts=[0,1,2,3].map(()=>cloneLayout(TOUCH_PRESETS.standard));
// Alte Layouts (Links/Rechts-Buttons) aufs dynamische Pad migrieren:
// Pad-Heimat = Mitte der alten Buttons, groesser, Deckkraft uebernommen.
for(const layout of touchLayouts){
  if(!layout.pad){
    const l=layout.left||[8,82,72,.62], r=layout.right||[20,82,72,.62];
    layout.pad=[Math.min(42,(l[0]+r[0])/2),(l[1]+r[1])/2,
      Math.min(150,Math.max(l[2],r[2])*1.55),l[3]];
  }
  if(!layout.special){ // alter Stand ohne Spezial-Knopf: Platz schaffen
    layout.special=cloneLayout(TOUCH_PRESETS.standard).special;
    if(layout.sprint) layout.sprint[0]=Math.min(layout.sprint[0],50);
  }
  if(!layout.grab){ // alter Stand ohne Greifen-Knopf: Platz schaffen
    layout.grab=cloneLayout(TOUCH_PRESETS.standard).grab;
    if(layout.sprint) layout.sprint[0]=Math.min(layout.sprint[0],43);
    if(layout.shield) layout.shield[0]=Math.min(layout.shield[0],52);
  }
  if(!layout.shield){ // alter Stand ohne Schild-Knopf: Platz schaffen
    layout.shield=cloneLayout(TOUCH_PRESETS.standard).shield;
    if(layout.sprint) layout.sprint[0]=Math.min(layout.sprint[0],50);
    if(layout.special&&layout.special[0]<68) layout.special[0]=70;
  }
  if(!layout.pound){ // Stampf-Knopf neu (Leon): ueber Sprung
    layout.pound=cloneLayout(TOUCH_PRESETS.standard).pound;
    if(layout.jump) layout.pound[0]=layout.jump[0];
  }
  if(!layout.ladder){ // Leiter-Knopf neu (Leon): neben Stampf
    layout.ladder=cloneLayout(TOUCH_PRESETS.standard).ladder;
    if(layout.pound) layout.ladder[1]=layout.pound[1];
  }
  for(const [id] of TOUCH_BUTTONS)
    if(!layout[id]) layout[id]=cloneLayout(TOUCH_PRESETS.standard)[id];
  // Gespeicherte Layouts bereinigen: keine unsichtbaren/ausserhalb
  // liegenden Touch-Elemente im Gameplay (Leon muss nichts raten).
  for(const [id] of TOUCH_BUTTONS){
    const v=layout[id], d=TOUCH_PRESETS.standard[id];
    const num=(x,fb)=>Number.isFinite(Number(x))?Number(x):fb;
    layout[id]=[
      Math.max(5,Math.min(id==='pad'?42:95,num(v[0],d[0]))),
      Math.max(15,Math.min(95,num(v[1],d[1]))),
      Math.max(56,Math.min(170,num(v[2],d[2]))),
      Math.max(.55,Math.min(1,num(v[3],d[3]))),
    ];
  }
}
// Vertikal ist das Bild schmal: dieselben Prozentpositionen,
// aber Knoepfe relativ zur Bildbreite kleiner, sonst ueberlappen
// sie (Leon: alle Elemente horizontal UND vertikal). Der Layout-
// Editor benutzt denselben Faktor, Vorschau bleibt exakt.
const touchSizeFactor=(w,h)=>w<h?Math.max(.62,Math.min(1,w/760)):1;
function applyTouchLayout(){
  const layout=touchLayouts[0]; // Touch-Steuerung im Spiel = Spieler 1
  const vp=viewportSizeNow();
  const factor=touchSizeFactor(vp.width,vp.height);
  document.querySelectorAll('[data-touch]').forEach(btn=>{
    const v=layout[btn.dataset.touch]; if(!v) return;
    btn.style.position='absolute';
    btn.style.left=v[0]+'%'; btn.style.top=v[1]+'%';
    btn.style.width=(v[2]*factor)+'px';
    btn.style.height=(v[2]*factor)+'px';
    btn.style.opacity=v[3];
    btn.style.transform='translate(-50%,-50%)';
  });
  // Dynamisches Pad: Heimat/Groesse/Deckkraft aus dem Layout, im Spiel
  // folgt es dem Finger (basic.js), Mitte nie ueber Bildschirmmitte.
  const pad=$('touchPad'), v=layout.pad;
  if(pad&&v){
    pad.style.width=(v[2]*factor)+'px';
    pad.style.height=(v[2]*factor)+'px';
    pad.style.opacity=v[3];
    pad.dataset.homeX=v[0]; pad.dataset.homeY=v[1];
    const stage=$('stage');
    if(stage?.getBoundingClientRect&&!pad.classList.contains('active')){
      const r=stage.getBoundingClientRect();
      if(r.width){
        const radius=v[2]*factor/2;
        pad.style.left=Math.max(radius,Math.min(r.width/2-radius,v[0]/100*r.width))+'px';
        pad.style.top=Math.max(radius,Math.min(r.height-radius,v[1]/100*r.height))+'px';
      }
    }
  }
}
applyTouchLayout();
function openTouchLayoutEditor(){
  const panel=$('editorPanel'); if(!panel) return;
  panel.classList.remove('pad-bind-center','pad-bind-centering');
  delete panel.dataset.bindKind;
  panel._touchLayoutCleanup?.();
  panel.classList.remove('hidden');
  document.body.classList.add('editor-open');
  let player=0, selected='jump';
  // Leon: Die Layout-Anzeige ist exakt dasselbe Bildmass wie im
  // Spiel, nur heruntergerechnet. Darum wird das echte Spielbild
  // (Viewport inkl. Safe-Area-Flaeche) gemessen und die Vorschau
  // mit einem einzigen Faktor skaliert; alle Knoepfe bekommen
  // dieselbe Prozentposition und Prozentgroesse wie im Spiel.
  panel.innerHTML=`<div class="editor-card touch-layout-card">
    <div class="touch-layout-head">
      <h2>📱 Touch-Layout gestalten</h2>
      <p class="hint" id="touchLayoutScaleHint">Pad + Buttons direkt ziehen – keine Tabelle. Vorschau exakt wie das Spielbild, nur heruntergerechnet.</p>
    </div>
    <div class="profile-tabs" id="touchPlayerTabs">${[1,2,3,4].map(i=>
      `<button type="button" class="menu-item menu-bar" data-player="${i-1}">Spieler ${i}</button>`).join('')}</div>
    <div class="touch-layout-main">
      <div class="touch-layout-stage">
        <div class="editor-canvas touch-layout-canvas" id="touchLayoutCanvas" aria-label="Touch-Layout gestalten">
          <div class="touch-layout-ghost ghost-badge ghost-badge-left" aria-hidden="true">❤️ 🪙 ✨</div>
          <div class="touch-layout-ghost ghost-badge ghost-badge-right" aria-hidden="true">❤️ 🪙 ✨</div>
          <div class="touch-layout-ghost ghost-pause" aria-hidden="true">❚❚</div>
          <div class="touch-layout-ghost ghost-compass" aria-hidden="true">➤</div>
          <div class="touch-layout-ghost ghost-percent ghost-percent-left" aria-hidden="true">500%</div>
          <div class="touch-layout-ghost ghost-percent ghost-percent-right" aria-hidden="true">500%</div>
          ${TOUCH_BUTTONS.map(([id,icon,label])=>
            `<button type="button" class="editor-item touch-layout-item touch-layout-${id}" data-touch-layout="${id}"
              aria-label="${label} verschieben" title="${label}">${id==='pad'
                ? '<span class="touch-pad-arrow left">◀</span><span class="touch-pad-arrow right">▶</span><span class="touch-pad-knob"></span>'
                : `<span>${icon}</span><small>${label}</small>`}</button>`).join('')}
        </div>
      </div>
      <div class="touch-layout-controls">
        <div class="editor-row touch-layout-row">
          <label>Größe <input type="range" id="touchSize" min="44" max="170" step="2"></label>
          <label>Deckkraft <input type="range" id="touchOpacity" min="25" max="100" step="5"></label>
        </div>
        <div class="editor-row touch-layout-row">
          <button type="button" class="menu-item menu-bar" data-preset="standard">Standard</button>
          <button type="button" class="menu-item menu-bar" data-preset="kompakt">Kompakt</button>
          <button type="button" class="menu-item menu-bar" data-preset="gross">Groß</button>
          <button type="button" class="menu-item menu-bar" id="touchLayoutReset">↺ Zurücksetzen</button>
        </div>
      </div>
    </div>
  </div>`;
  const card=panel.querySelector('.touch-layout-card');
  const stage=panel.querySelector('.touch-layout-stage');
  const canvas=panel.querySelector('#touchLayoutCanvas');
  const size=panel.querySelector('#touchSize');
  const opacity=panel.querySelector('#touchOpacity');
  const scaleHint=panel.querySelector('#touchLayoutScaleHint');
  const save=()=>{ store.set('touchLayouts',touchLayouts); applyTouchLayout(); };
  let preview=touchLayoutPreview(innerWidth,innerHeight,320,180);
  const gameSize=()=>{
    const vv=window.visualViewport;
    return { width:Math.max(1,Math.round(vv?.width||innerWidth)),
      height:Math.max(1,Math.round(vv?.height||innerHeight)) };
  };
  function positionGhosts(){
    const s=preview.scale, w=preview.width, h=preview.height;
    const set=(sel,style)=>{ const el=canvas.querySelector(sel);
      if(el) Object.assign(el.style,style); };
    // Orientierung wie im Spiel: Badges oben, Pause oben Mitte,
    // Kompass darunter, Prozent unten mittig. Nicht ziehbar und
    // mit demselben Faktor skaliert wie die Knoepfe.
    const badgeW=Math.min(320,preview.gameWidth-24)/1280*w;
    const badgeH=74/720*h, badgeY=12/720*h, badgeX=12/1280*w;
    const badgeFont=Math.max(7,17*s)+'px';
    set('.ghost-badge-left',{left:badgeX+'px',top:badgeY+'px',
      width:badgeW+'px',height:badgeH+'px',fontSize:badgeFont});
    set('.ghost-badge-right',{left:(w-badgeX-badgeW)+'px',top:badgeY+'px',
      width:badgeW+'px',height:badgeH+'px',fontSize:badgeFont});
    set('.ghost-pause',{left:(w/2-32*s)+'px',top:10*s+'px',
      width:64*s+'px',height:56*s+'px',
      fontSize:Math.max(7,20*s)+'px'});
    set('.ghost-compass',{left:(w/2-30*s)+'px',top:70*s+'px',
      width:60*s+'px',height:60*s+'px',
      fontSize:Math.max(8,34*s)+'px'});
    const pctW=196/1280*w, pctH=92/720*h, pctY=h-10/720*h-pctH;
    const pctOff=112/1280*w;
    set('.ghost-percent-left',{left:(w/2-pctOff-pctW/2)+'px',
      top:pctY+'px',width:pctW+'px',height:pctH+'px',
      fontSize:Math.max(7,30*s)+'px'});
    set('.ghost-percent-right',{left:(w/2+pctOff-pctW/2)+'px',
      top:pctY+'px',width:pctW+'px',height:pctH+'px',
      fontSize:Math.max(7,30*s)+'px'});
  }
  function fitCanvas(){
    if(!panel.contains(canvas)||panel.classList.contains('hidden')) return;
    const game=gameSize();
    const cardStyle=getComputedStyle(card);
    const panelStyle=getComputedStyle(panel);
    let reserved=parseFloat(cardStyle.paddingTop)+
      parseFloat(cardStyle.paddingBottom)+
      parseFloat(panelStyle.paddingTop)+
      parseFloat(panelStyle.paddingBottom);
    for(const child of card.children){
      if(child.classList.contains('touch-layout-main')) continue;
      const cs=getComputedStyle(child);
      reserved+=child.getBoundingClientRect().height+
        parseFloat(cs.marginTop)+parseFloat(cs.marginBottom);
    }
    const availableWidth=Math.max(160,stage.clientWidth||card.clientWidth);
    const availableHeight=Math.max(180,panel.clientHeight-reserved-8);
    preview=touchLayoutPreview(game.width,game.height,
      availableWidth,availableHeight);
    canvas.style.width=preview.width+'px';
    canvas.style.height=preview.height+'px';
    canvas.style.aspectRatio=`${game.width} / ${game.height}`;
    canvas.style.setProperty('--touch-scale',preview.scale);
    canvas.dataset.gameWidth=game.width;
    canvas.dataset.gameHeight=game.height;
    canvas.dataset.scale=preview.scale;
    canvas.dataset.previewWidth=preview.width;
    canvas.dataset.previewHeight=preview.height;
    scaleHint.textContent=
      `Vorschau exakt wie das Spielbild (${game.width}×${game.height}), `+
      `nur auf ${Math.round(preview.scale*100)}% heruntergerechnet. `+
      'Knöpfe sind relativ exakt so groß wie im Spiel – kein Raten.';
    positionGhosts();
  }
  function render(){
    panel.querySelectorAll('[data-player]').forEach(b=>
      b.classList.toggle('selected',Number(b.dataset.player)===player));
    canvas.querySelectorAll('[data-touch-layout]').forEach(el=>{
      const v=touchLayouts[player][el.dataset.touchLayout];
      // Prozentposition wie im Spiel, Pixelgroesse nur mit dem
      // Vorschau-Faktor heruntergerechnet (Leon).
      el.style.left=v[0]+'%'; el.style.top=v[1]+'%';
      const tf=touchSizeFactor(preview.gameWidth,preview.gameHeight);
      el.style.width=(v[2]*tf*preview.scale)+'px';
      el.style.height=(v[2]*tf*preview.scale)+'px';
      el.style.opacity=v[3];
      el.classList.toggle('selected',el.dataset.touchLayout===selected);
    });
    const v=touchLayouts[player][selected];
    size.value=v[2]; opacity.value=Math.round(v[3]*100);
    // Spieler-Tab markiert; Presets/Buttons sind keine Balken
    // und grauen nicht aus (Leon: nur Balken, nicht alles Anklickbare)
    panel.querySelectorAll('.menu-bar').forEach(b=>{
      const on=b.dataset.player!==undefined&&Number(b.dataset.player)===player;
      b.classList.toggle('selected',on);
      b.classList.toggle('focused',on);
      b.classList.toggle('is-focused',on);
      b.classList.remove('menu-dimmed');
      if(b.dataset) b.dataset.selected=on?'true':'false';
    });
  }
  panel.querySelectorAll('[data-player]').forEach(b=>b.addEventListener('click',()=>{
    player=Number(b.dataset.player); render();
  }));
  canvas.querySelectorAll('[data-touch-layout]').forEach(el=>{
    el.addEventListener('pointerdown',e=>{
      e.preventDefault(); selected=el.dataset.touchLayout; render();
      el.setPointerCapture?.(e.pointerId);
      const startRect=canvas.getBoundingClientRect();
      const start=touchLayouts[player][selected];
      // Griffpunkt merken, damit der Knopf nicht unter den Finger
      // springt; Editor-Prozente sind 1:1 Spiel-Prozente.
      const grabDX=start[0]-(e.clientX-startRect.left)/startRect.width*100;
      const grabDY=start[1]-(e.clientY-startRect.top)/startRect.height*100;
      const move=ev=>{
        const r=canvas.getBoundingClientRect();
        const v=touchLayouts[player][selected];
        const [x,y]=clampTouchLayoutCenter(selected,
          (ev.clientX-r.left)/r.width*100+grabDX,
          (ev.clientY-r.top)/r.height*100+grabDY,
          v[2],preview.gameWidth,preview.gameHeight);
        v[0]=x; v[1]=y;
        render(); save();
      };
      const up=()=>{
        el.removeEventListener('pointermove',move);
        el.removeEventListener('pointerup',up);
        el.removeEventListener('pointercancel',up);
      };
      el.addEventListener('pointermove',move);
      el.addEventListener('pointerup',up);
      el.addEventListener('pointercancel',up);
    });
  });
  size.addEventListener('input',()=>{
    touchLayouts[player][selected][2]=Number(size.value); render(); save();
  });
  opacity.addEventListener('input',()=>{
    touchLayouts[player][selected][3]=Number(opacity.value)/100; render(); save();
  });
  panel.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{
    touchLayouts[player]=cloneLayout(TOUCH_PRESETS[b.dataset.preset]);
    render(); save(); toast('Touch-Layout gespeichert');
  }));
  panel.querySelector('#touchLayoutReset').addEventListener('click',()=>{
    touchLayouts[player]=cloneLayout(TOUCH_PRESETS.standard);
    render(); save(); toast('Touch-Layout zurückgesetzt');
  });
  const onResize=()=>{ fitCanvas(); render(); };
  addEventListener('resize',onResize);
  addEventListener('orientationchange',onResize);
  window.visualViewport?.addEventListener('resize',onResize);
  panel._touchLayoutCleanup=()=>{
    removeEventListener('resize',onResize);
    removeEventListener('orientationchange',onResize);
    window.visualViewport?.removeEventListener('resize',onResize);
    panel._touchLayoutCleanup=null;
  };
  fitCanvas();
  render();
  requestAnimationFrame(()=>{ fitCanvas(); render(); });
  normalizeMenuSelection(panel,
    panel.querySelector('[data-player].selected')||undefined);
  updateMenuBackTop();
}
// --- Komplette Tastenbelegung wie 1.0 (Leon), angepasst auf die
// derzeitige Menge: Spieler 1-4 oben, darunter direkt die Tabelle
// Aktion | Belegung | Mehrfach | rotes X (sofort loeschen).
// Controller (GameCube/Switch Pro/Xbox/PlayStation) und Tastatur+Maus
// getrennt, Geraet als tippbares Layout in der oberen Haelfte
// eingeblendet, waehrend der Belegung als Overlay mit 5-s-Abbruch.
// Animationen wie 1.0: Dive-in, Zeilen fliegen gestaffelt ein,
// Capture-Overlay snappt von oben, Fokus neon-orange, Belegung
// blitzt kurz auf, gedrueckte Buttons leuchten im Layout. ---
const BIND_ACTIONS=['Links','Rechts','Oben','Unten','Sprung',
  'Schnellangriff','Spezialangriff','Schild','Greifen',
  'Stampfattacke','Leiter','Sprint','Pause','Chat'];
const BIND_ICONS={Links:'◀',Rechts:'▶',Oben:'▲',Unten:'▼',Sprung:'⬆',
  Schnellangriff:'⚔',Spezialangriff:'✦',Schild:'🛡',Greifen:'🤚',
  Stampfattacke:'⬇',Leiter:'🪜',Sprint:'»',Pause:'❚❚',Chat:'💬'};
const defaultKeyBinds=()=>[
  {Links:['KeyA'],Rechts:['KeyD'],Oben:['KeyW'],Unten:['KeyS'],
   Sprung:['Space','KeyW'],Schnellangriff:['KeyF'],Spezialangriff:['KeyG'],
   Schild:['KeyH'],Greifen:['KeyJ'],Stampfattacke:['KeyK'],Leiter:['KeyE'],
   Sprint:['ShiftLeft'],Pause:['KeyP'],Chat:['KeyT']},
  {Links:['ArrowLeft'],Rechts:['ArrowRight'],Oben:['ArrowUp'],
   Unten:['ArrowDown'],Sprung:['ArrowUp'],Schnellangriff:['Period'],
   Spezialangriff:['Slash'],Schild:['Comma'],Greifen:['KeyM'],
   Stampfattacke:['KeyN'],Leiter:['KeyB'],Sprint:['ShiftRight'],Pause:['Numpad0'],Chat:['KeyT']},
  {Stampfattacke:['Digit1'],Leiter:['Digit3']},{Stampfattacke:['Digit2'],Leiter:['Digit4']},
];
const defaultPadBinds=()=>Array.from({length:4},()=>({
  Links:[14],Rechts:[15],Oben:[12],Unten:[13],Sprung:[0],
  Schnellangriff:[2],
  Spezialangriff:[1],
  Schild:[6,7],Greifen:[4,5],
  Stampfattacke:[10],Leiter:[11],Sprint:[3],Pause:[9],Chat:[8]}));
  // Rechter Stick = Attack je Richtung, nur im Panel ueber
  // der Belegung umstellbar, nicht entbindbar/angezeigt.
  // Rechter Stick Klick (11) bleibt Leiter.
  // Leon: Leiter = rechter Stick (11), Stampf = linker Stick (10).
const defaultMulti=()=>Array.from({length:4},()=>({
  Sprung:true,Schild:true,Greifen:true}));
const KEY_NAMES={Space:'Leertaste',ShiftLeft:'Shift links',
  ShiftRight:'Shift rechts',ControlLeft:'Strg links',
  ControlRight:'Strg rechts',AltLeft:'Alt',AltRight:'AltGr',
  ArrowLeft:'Pfeil ←',ArrowRight:'Pfeil →',ArrowUp:'Pfeil ↑',
  ArrowDown:'Pfeil ↓',Enter:'Enter',Escape:'Esc',Tab:'Tab',
  Backspace:'⌫',Comma:'Komma',Period:'Punkt',Slash:'Schrägstrich',
  Minus:'Minus',Equal:'=',Semicolon:'Semikolon',Quote:'Apostroph',
  BracketLeft:'[',BracketRight:']',Backslash:'Backslash',
  CapsLock:'Feststelltaste',Numpad0:'Num 0',NumpadEnter:'Num Enter'};
const keyName=code=>KEY_NAMES[code]||
  (code.startsWith('Key')?code.slice(3):
   code.startsWith('Digit')?code.slice(5):
   code.startsWith('Numpad')?'Num '+code.slice(6):code);
// Controller-Typen wie 1.0: Indizes sind Standard-Mapping (physisch
// gleich), Namen/Zeichnung/Menue-Bestaetigen-Zurueck je Typ.
// Switch-2-GameCube (Leon): grosses A Mitte, B links unten, X rechts,
// Y oben, L/R analog, Z/ZL Schultern, C-Stick gelb unten rechts.
// Erkennung nur, wenn OS/Browser ihn als Gamepad bereitstellt; eine
// Webseite kann kein Bluetooth-Pairing erzwingen (iPhone-Grenze).
// Sprung = unten (Switch B / Xbox A / PS Kreuz), Schnell = links
// (Y/X/Quadrat), Spezial = rechts (A/B/Kreis), Sprint = oben
// (X/Y/Dreieck), Schild = Trigger, Greifen = Bumper, Pause = Plus/
// Menu/Options. Menue: Switch A bestaetigt, B zurueck; Xbox A/B;
// PlayStation Kreuz/Kreis.
const PAD_TYPES={
  switch:{name:'Nintendo Switch Pro',short:'Switch',confirm:1,back:0,
    stickLayout:'versetzt',touchpad:false,
    labels:{0:'B (unten)',1:'A (rechts)',2:'Y (links)',3:'X (oben)',
      4:'L',5:'R',6:'ZL',7:'ZR',8:'Minus',9:'Plus',10:'Stick L',
      11:'Stick R',12:'Kreuz ↑',13:'Kreuz ↓',14:'Kreuz ←',15:'Kreuz →'},
    glyphs:{0:'B',1:'A',2:'Y',3:'X',4:'L',5:'R',6:'ZL',7:'ZR',
      8:'−',9:'+',10:'L',11:'R'},
    layout:{face:[79,42],dpad:[43,70],stickL:[24,42],stickR:[60,70],
      menuL:[44,20],menuR:[56,20]}},
  gamecube:{name:'Nintendo Switch 2 GameCube Controller',short:'GameCube',
    confirm:0,back:1,stickLayout:'GameCube (C-Stick gelb)',touchpad:false,
    labels:{0:'A (groß, Mitte)',1:'B (links unten)',2:'X (rechts)',
      3:'Y (oben)',4:'ZL',5:'Z',6:'L (analog)',7:'R (analog)',
      8:'Minus / Capture',9:'Start / Plus',10:'Control Stick',
      11:'C-Stick',12:'Kreuz ↑',13:'Kreuz ↓',14:'Kreuz ←',15:'Kreuz →',
      16:'C-Knopf',17:'Home'},
    glyphs:{0:'A',1:'B',2:'X',3:'Y',4:'ZL',5:'Z',6:'L',7:'R',
      8:'−',9:'Start',10:'Stick',11:'C',16:'C',17:'⌂'},
    layout:{face:[79,46],dpad:[43,72],stickL:[24,42],stickR:[62,72],
      menuL:[44,20],menuR:[56,20],
      facePositions:{0:[79,48],1:[69,63],2:[90,42],3:[79,27]},
      extra:[[17,36,20],[16,64,20]]}},
  xbox:{name:'Xbox',short:'Xbox',confirm:0,back:1,
    stickLayout:'versetzt',touchpad:false,
    labels:{0:'A (unten)',1:'B (rechts)',2:'X (links)',3:'Y (oben)',
      4:'LB',5:'RB',6:'LT',7:'RT',8:'View',9:'Menu',10:'Stick L',
      11:'Stick R',12:'Kreuz ↑',13:'Kreuz ↓',14:'Kreuz ←',15:'Kreuz →'},
    glyphs:{0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',6:'LT',7:'RT',
      8:'View',9:'Menu',10:'L',11:'R'},
    layout:{face:[79,42],dpad:[43,70],stickL:[24,42],stickR:[60,70],
      menuL:[44,20],menuR:[56,20]}},
  playstation:{name:'PlayStation (DualSense)',short:'PlayStation',
    confirm:0,back:1,stickLayout:'symmetrisch unten',touchpad:true,
    labels:{0:'Kreuz ✕ (unten)',1:'Kreis ○ (rechts)',
      2:'Quadrat □ (links)',3:'Dreieck △ (oben)',4:'L1',5:'R1',
      6:'L2',7:'R2',8:'Create',9:'Options',10:'Stick L',11:'Stick R',
      12:'Kreuz ↑',13:'Kreuz ↓',14:'Kreuz ←',15:'Kreuz →'},
    glyphs:{0:'✕',1:'○',2:'□',3:'△',4:'L1',5:'R1',6:'L2',7:'R2',
      8:'Create',9:'Options',10:'L',11:'R'},
    layout:{face:[79,42],dpad:[21,42],stickL:[38,72],stickR:[62,72],
      menuL:[33,22],menuR:[67,22]}},
  generic:{name:'Generischer Controller',short:'Generisch',
    confirm:0,back:1,stickLayout:'versetzt',touchpad:false,
    labels:{0:'Button 0 (unten)',1:'Button 1 (rechts)',
      2:'Button 2 (links)',3:'Button 3 (oben)',4:'Bumper links',
      5:'Bumper rechts',6:'Trigger links',7:'Trigger rechts',
      8:'Menü links',9:'Menü rechts',10:'Stick L',11:'Stick R',
      12:'Kreuz ↑',13:'Kreuz ↓',14:'Kreuz ←',15:'Kreuz →'},
    glyphs:{0:'0',1:'1',2:'2',3:'3',4:'L',5:'R',6:'LT',7:'RT',
      8:'−',9:'+',10:'L',11:'R'},
    layout:{face:[79,42],dpad:[43,70],stickL:[24,42],stickR:[60,70],
      menuL:[44,20],menuR:[56,20]}},
};
function detectPadType(id){
  if(typeof id!=='string'||!id.trim()) return 'generic';
  const s=id.toLowerCase();
  if(/game ?cube|gc controller|8bitdo gc|nyxi warrior|battler ?gc/.test(s)||
     (/057e/.test(s)&&/2073/.test(s))) return 'gamecube';
  if(/dualsense|dualshock|playstation|sony|054c/.test(s)) return 'playstation';
  if(/xbox|microsoft|045e|xinput/.test(s)) return 'xbox';
  if(/nintendo|joy-?con|switch|pro controller|057e/.test(s)) return 'switch';
  if(/wireless controller/.test(s)) return 'playstation';
  return 'generic';
}
const connectedPads=()=>{const out=[];
  if(typeof navigator!=='undefined'&&navigator.getGamepads)
    for(const pd of navigator.getGamepads()) if(pd) out.push(pd);
  const dp=directPad(); if(dp) out.push(dp); return out;};
function loadBindings(){
  const raw=store.get('bindings',null)||{};
  const asArr=v=>Array.isArray(v)?v:(v===undefined||v===null?[]:[v]);
  const norm=(src,defaults)=>defaults.map((def,i)=>{
    const out={};
    for(const a of BIND_ACTIONS)
      out[a]=raw.version>=2
        ?(src?.[i]&&Object.hasOwn(src[i],a)?asArr(src[i][a])
          :[...(def[a]||[])]) // neue Aktion migrieren, X bleibt leer
        :[...(def[a]||[]),...asArr(src?.[i]?.[a])
            .filter(v=>!(def[a]||[]).includes(v))];
    return out;
  });
  const mouse=[0,1,2,3].map(i=>Object.fromEntries(BIND_ACTIONS.map(a=>
    [a,asArr(raw.mouse?.[i]?.[a])])));
  const multiKind=kind=>defaultMulti().map((def,i)=>
    ({...def,...(raw.multi?.[kind]?.[i]||{})}));
  const padBinds=norm(raw.pad,defaultPadBinds());
  // Online-92: Stick-Tokens raus aus der Belegung (wie
  // Stick-Movement nicht angezeigt, nicht loeschbar).
  padBinds.forEach(b=>{ for(const a of BIND_ACTIONS)
    b[a]=(b[a]||[]).filter(v=>!String(v).startsWith('rstick')); });
  padBinds.forEach((b,i)=>{ // alter Standard Stampf=RS -> LS, Leiter=RS
    const saved=raw.pad?.[i];
    if(saved&&!Object.hasOwn(saved,'Leiter')&&
       JSON.stringify(saved.Stampfattacke)==='[11]'){
      b.Stampfattacke=[10]; b.Leiter=[11];
    } else if(saved&&!Object.hasOwn(saved,'Leiter')&&
        (b.Stampfattacke||[]).includes(11)&&
        (b.Stampfattacke||[]).length>1) b.Leiter=[];
  });
  return {version:2,
    key:norm(raw.key,defaultKeyBinds()),mouse,
    pad:padBinds,
    multi:{key:multiKind('key'),pad:multiKind('pad')},
    padType:Array.from({length:4},(_,i)=>raw.padType?.[i]||'auto'),
    deadzone:Array.from({length:4},(_,i)=>({
      left:raw.deadzone?.[i]?.left??0.15,
      right:raw.deadzone?.[i]?.right??0.15})),
    calibration:Array.from({length:4},(_,i)=>({
      left:{x:raw.calibration?.[i]?.left?.x||0,
            y:raw.calibration?.[i]?.left?.y||0},
      right:{x:raw.calibration?.[i]?.right?.x||0,
             y:raw.calibration?.[i]?.right?.y||0}})),
    sprintMode:raw.sprintMode==='hold'?'hold':'toggle',
    rstickAttackDirs:Array.from({length:4},(_,i)=>{
      const base=raw.rstickAttackMode?.[i]==='heavy'
        ?'heavy':'quick'; const src=raw.rstickAttackDirs?.[i];
      const out={};
      for(const d of ['up','down','left','right'])
        out[d]=src?.[d]==='heavy'||src?.[d]==='quick'
          ?src[d]:base;
      return out; })};
}
function saveBindings(bindings){
  store.set('bindings',bindings);
  dispatchEvent(new CustomEvent('snr-bindings'));
}
function effectivePadType(bindings,player,pad){
  const sel=bindings.padType[player]||'auto';
  return sel==='auto'?detectPadType(pad?.id):sel;
}
let editorCleanup=null;
function openEditor(title){
  const panel=$('editorPanel'); if(!panel) return;
  editorCleanup?.();
  panel.classList.remove('hidden');
  document.body.classList.add('editor-open');
  const kind=title.includes('Tastatur')?'key':'pad';
  // Nur Controller-Belegung (Leon, 2026-12-29): Tabelle bewegt
  // sich, gewaehlte Zeile bleibt im Zentrum der unteren Haelfte.
  // Tastatur+Maus und Touch bleiben unveraendert.
  panel.dataset.bindKind=kind;
  panel.classList.toggle('pad-bind-center',kind==='pad');
  panel.classList.remove('pad-bind-centering');
  navPlayerRowKey='player-0';
  const bindings=loadBindings();
  let player=0,capturing=null,suppressClickUntil=0,raf=0,builtType=null;
  panel.innerHTML=`<div class="editor-card editor-fade-window dive-in">
    <div class="editor-topbar">
      <div class="profile-tabs mapping-player-tabs" role="tablist"
        aria-label="Spieler für die Belegung wählen">${[1,2,3,4].map(i=>
        `<button type="button" class="menu-item menu-bar mapping-player-tab"
          data-bind-player="${i-1}" data-focus-key="player-${i-1}"
          role="tab">Spieler ${i}</button>`).join('')}</div>
      <button type="button" class="menu-item menu-bar editor-close"
        id="editorDone">✕ Fertig</button>
    </div>
    <h2>${kind==='pad'?'🎮 Controller Setting':'⌨ Tastatur Setting'}</h2>
    <div class="editor-layout-top" id="editorLayoutTop">
      <div class="capture-head">
        <div class="capture-countdown" id="captureCountdown" role="status"></div>
        <button type="button" class="capture-cancel" id="captureCancel">✕ Abbrechen</button>
      </div>
      <div class="input-viz" id="edInputViz"
        aria-label="Controller-Layout, Buttons tippbar"></div>
      <div class="kb-layout" id="edKeyboardLayout"
        aria-label="Tastatur- und Maus-Layout, Tasten tippbar"></div>
    </div>
    <div class="editor-layout-spacer" id="editorLayoutSpacer" aria-hidden="true"></div>
    <p class="editor-status" id="edStatus" role="status"></p>
    <div class="pad-bind-spacer" aria-hidden="true"></div>
    ${kind==='pad'?`<details class="rstick-attack-settings"
        id="edRstickAttack">
      <summary data-focus-key="rstick-panel">🎮 Rechter Stick: Quick / Heavy Attacks</summary>
      <div class="rstick-cross" role="group"
        aria-label="Rechter Stick je Richtung Quick oder Heavy">
        <span></span>
        <button type="button" class="rstick-switch menu-item"
          data-rstick-dir="up" data-focus-key="rstick-up"
          role="switch"></button>
        <span></span>
        <button type="button" class="rstick-switch menu-item"
          data-rstick-dir="left" data-focus-key="rstick-left"
          role="switch"></button>
        <div class="rstick-live" aria-hidden="true">
          <span class="rstick-live-dot" id="edRstickDot">R</span>
        </div>
        <button type="button" class="rstick-switch menu-item"
          data-rstick-dir="right" data-focus-key="rstick-right"
          role="switch"></button>
        <span></span>
        <button type="button" class="rstick-switch menu-item"
          data-rstick-dir="down" data-focus-key="rstick-down"
          role="switch"></button>
        <span></span>
      </div>
    </details>`:''}
    <div class="mapping-head mapping-header-row" aria-hidden="true">
      <span class="mapping-col mapping-col-action">Aktion</span>
      <span class="mapping-col">${kind==='pad'?'🎮 Controller':'⌨ Tastatur + Maus'}</span>
    </div>
    <div id="edMapping" class="mapping-table" role="table"
      aria-label="Belegungstabelle"></div>
    <div class="editor-row">
      <button type="button" class="menu-item menu-bar" id="edSprintToggle"></button>
      <button type="button" class="menu-item menu-bar" id="edResetMapping">↺ Belegung zurücksetzen</button>
    </div>
    ${kind==='pad'?`<div class="editor-row" id="edControllerType"
        role="group" aria-label="Controller-Typ wählen"></div>
      <p class="editor-status" id="edPadNote" role="status"></p>
      <h3>GameCube direkt versuchen (Chrome/Edge am PC)</h3>
      <p class="editor-status">Theoretisch ja, praktisch nur wenn
        Reports ankommen: WebHID öffnet die USB-HID-Schnittstelle
        057e:2073, Web Bluetooth wählt ein BLE-Gerät. Kein
        Fake-Pairing, keine Nintendo-Initialisierung – bleibt der
        Controller stumm, zeigt die Diagnose genau das. iOS Safari
        kann weder WebHID noch Web Bluetooth.</p>
      <div class="editor-row">
        <button type="button" class="menu-item menu-bar"
          id="edDirectHid" data-focus-key="direct-hid">🔌 WebHID: GameCube per USB-C öffnen</button>
        <button type="button" class="menu-item menu-bar"
          id="edDirectBluetooth" data-focus-key="direct-bt">📶 Web Bluetooth versuchen</button>
        <button type="button" class="menu-item menu-bar"
          id="edDirectDisconnect" data-focus-key="direct-off">Direkt trennen</button>
      </div>
      <pre class="editor-status" id="edDirectStatus" role="status"
        style="white-space:pre-wrap;text-align:left"></pre>
      <h3>Sticks: Deadzone, Kalibrierung &amp; Live-Test</h3>
      <div class="editor-row stick-row">
        <label>Deadzone linker Stick
          <input type="range" id="edDeadzoneLeft" min="0" max="0.4" step="0.01">
          <span id="edDeadzoneLeftVal"></span></label>
        <label>Deadzone rechter Stick
          <input type="range" id="edDeadzoneRight" min="0" max="0.4" step="0.01">
          <span id="edDeadzoneRightVal"></span></label>
      </div>
      <div class="editor-row stick-row">
        <button type="button" class="menu-item menu-bar" id="edCalibrateLeft">Mitte links kalibrieren</button>
        <button type="button" class="menu-item menu-bar" id="edCalibrateRight">Mitte rechts kalibrieren</button>
        <button type="button" class="menu-item menu-bar" id="edResetCalibration">Kalibrierung zurücksetzen</button>
      </div>
      <div class="editor-row"><span id="edStickValues" class="stick-values"></span></div>
      `:''}
  </div>`;
  const status=panel.querySelector('#edStatus');
  const layoutTop=panel.querySelector('#editorLayoutTop');
  const vizEl=panel.querySelector('#edInputViz');
  const kbEl=panel.querySelector('#edKeyboardLayout');
  const countdownEl=panel.querySelector('#captureCountdown');
  const layoutHome=layoutTop.parentElement;
  const layoutSpacer=panel.querySelector('#editorLayoutSpacer');
  // Belegungs-Overlay (Leon, 2026-12-29): Das Layout muss in der
  // oberen Bildschirmhaelfte aufploppen. Als position:fixed IM
  // Editor haengt es an dessen transform/backdrop-filter und
  // landet relativ zur gescrollten Karte ausserhalb des Bildes
  // (top -1125px gemessen). Darum waehrend der Belegung als
  // Portal direkt an <body> haengen, danach exakt zurueck.
  // Ein Vollbild-Schild darunter blockiert alles andere:
  // nicht durchklickbar, nichts darunter bedienbar.
  const captureShield=document.createElement('div');
  captureShield.className='capture-shield';
  captureShield.setAttribute('aria-hidden','true');
  for(const type of ['pointerdown','pointerup','click','touchstart',
      'touchmove','wheel','contextmenu'])
    captureShield.addEventListener(type,e=>{
      e.preventDefault(); e.stopPropagation();
    },{passive:false});
  panel.querySelector('#captureCancel')
    ?.addEventListener('click',e=>{
      e.preventDefault(); e.stopPropagation();
      if(!capturing) return;
      stopCapture(); render();
      status.textContent='Belegung abgebrochen.';
    });
  // Zuordnung (Leon): erster gelisteter Controller = P2, zweiter
  // = P3, dritter = P4. P1 zeigt denselben ersten Controller
  // fuer Solo/CPU; im 2P-Modus spielt P1 Tastatur+Maus.
  const padForPlayer=()=>{ const dev=deviceAssign[player];
    return dev?.startsWith('pad')
      ?connectedPads()[Number(dev.slice(3))]||null
      :connectedPads()[0]||null; };
  const typeForPlayer=()=>effectivePadType(bindings,player,padForPlayer());
  const padLabel=(input,type=typeForPlayer())=>{
    const stick={stickLeft:'Linker Stick ←',stickRight:'Linker Stick →',
      stickUp:'Linker Stick ↑',stickDown:'Linker Stick ↓'};
    return stick[input]||PAD_TYPES[type].labels[input]||`Button ${input}`;
  };
  const inputLabel=input=>kind==='pad'?padLabel(input)
    :typeof input==='number'?mouseButtonName(input):keyName(input);
  const bindsFor=action=>kind==='pad'?bindings.pad[player][action]
    :[...bindings.key[player][action],
      ...bindings.mouse[player][action]];
  const labelFor=action=>{
    const binds=bindsFor(action);
    if(!binds.length) return '— Belegung wählen';
    const dup=binds.length>1;
    const allowed=!!bindings.multi[kind][player][action];
    return binds.map(inputLabel).join(', ')+
      (dup?(allowed?' ⧉ mehrfach':' ⚠ doppelt'):'');
  };
  function render(flashAction=null,opts={}){
    // Kein Scrollsprung (Leon): Scrollposition + Fokus der
    // Belegungsliste bleiben bei jeder Aenderung exakt stehen.
    const keepScroll=!!panel.querySelector('#edMapping')?.children.length;
    const scrollTop=panel.scrollTop,scrollLeft=panel.scrollLeft;
    const activeEl=document.activeElement;
    const activeKey=activeEl&&panel.contains(activeEl)
      ?(activeEl.dataset?.focusKey||activeEl.id||null):null;
    const focusKey=opts.focusKey||activeKey||
      (capturing?'bind-'+capturing.action:null)||
      window.__snrNavGetFocus?.()||null;
    panel.querySelectorAll('[data-bind-player]').forEach(b=>{
      const on=Number(b.dataset.bindPlayer)===player;
      b.classList.toggle('selected',on);
      b.classList.toggle('focused',on);
      b.classList.toggle('is-focused',on);
      b.setAttribute('aria-selected',on?'true':'false');
    });
    const wrap=panel.querySelector('#edMapping');
    wrap.innerHTML='';
    BIND_ACTIONS.forEach((action,i)=>{
      const row=document.createElement('div');
      row.className='mapping-row mapping-row--single'+
        (bindsFor(action).length>1&&
         !bindings.multi[kind][player][action]?' conflict':'')+
        (action===flashAction?' bind-flash':'');
      row.dataset.action=action;
      if(opts.animate) row.style.animationDelay=(i*0.035)+'s';
      else row.classList.add('no-row-anim');
      const name=document.createElement('span');
      name.className='mapping-action mapping-col-action';
      name.textContent=`${BIND_ICONS[action]} ${action}`;
      const cell=document.createElement('span');
      cell.className='mapping-cell';
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='mapping-bind'+
        (capturing?.action===action?' capturing':'');
      btn.dataset.action=action;
      btn.dataset.focusKey='bind-'+action;
      btn.title=`Neu belegen: ${action} – ein Klick startet die `+
        'Erfassung, neuer Input ersetzt (Mehrfach: kommt dazu)';
      btn.setAttribute('aria-label',
        `Neu belegen für ${action}, aktuell ${labelFor(action)}`);
      btn.textContent=capturing?.action===action
        ?'Eingabe drücken/tippen … (5 s)':labelFor(action);
      btn.addEventListener('click',()=>startCapture(action,btn));
      const label=document.createElement('label');
      label.className='multi-check mapping-multi';
      label.title='Mehrfachbelegung erlauben: Aktion darf auf mehreren '+
        'Inputs liegen und auf einen Input gestapelt werden';
      const check=document.createElement('input');
      check.type='checkbox';
      check.className='mapping-multi-check';
      check.dataset.focusKey='multi-'+action;
      check.checked=!!bindings.multi[kind][player][action];
      check.setAttribute('aria-label',
        `Mehrfachbelegung für ${action} erlauben`);
      check.addEventListener('change',()=>{
        window.__snrNavSetFocus?.('multi-'+action,false);
        bindings.multi[kind][player][action]=check.checked;
        saveBindings(bindings);
        status.textContent=check.checked
          ?`Mehrfachbelegung für „${action}“ erlaubt – neue Eingaben `+
           'kommen dazu, statt zu ersetzen.'
          :`Mehrfachbelegung für „${action}“ gesperrt – neue Eingabe `+
           'ersetzt die alte.';
        render();
      });
      const multiText=document.createElement('span');
      multiText.textContent='Mehrfach';
      label.append(check,multiText);
      const del=document.createElement('button');
      del.type='button';
      del.className='bind-delete mapping-delete';
      del.dataset.focusKey='del-'+action;
      del.textContent='✕';
      del.title=`Belegung für ${action} sofort löschen`;
      del.setAttribute('aria-label',`Belegung für ${action} löschen`);
      del.classList.toggle('is-empty',!bindsFor(action).length);
      del.addEventListener('click',()=>{ // ✕ löscht SOFORT (Leon)
        window.__snrNavSetFocus?.('del-'+action,false);
        if(!bindsFor(action).length){
          status.textContent=
            `Spieler ${player+1}: „${action}“ ist schon unbelegt.`;
          return;
        }
        stopCapture();
        if(kind==='pad') bindings.pad[player][action]=[];
        else{bindings.key[player][action]=[];
             bindings.mouse[player][action]=[];}
        saveBindings(bindings); render();
        status.textContent=
          `Spieler ${player+1}: „${action}“ ist jetzt unbelegt (—).`;
      });
      cell.append(btn,label,del);
      row.append(name,cell);
      wrap.appendChild(row);
    });
    const sprintBtn=panel.querySelector('#edSprintToggle');
    if(sprintBtn){
      const toggle=bindings.sprintMode!=='hold';
      sprintBtn.textContent=toggle
        ?'🏃 Sprint: Einmal drücken (Toggle, leuchtet)'
        :'🏃 Sprint: Gedrückt halten';
      sprintBtn.setAttribute('aria-pressed',String(toggle));
    }
    const RSTICK_ARROW={up:'↑',down:'↓',left:'←',right:'→'};
    panel.querySelectorAll('[data-rstick-dir]').forEach(b=>{
      const dir=b.dataset.rstickDir;
      const heavy=bindings.rstickAttackDirs?.[player]?.[dir]
        ==='heavy';
      b.textContent=`${RSTICK_ARROW[dir]} `+
        (heavy?'✦ Heavy':'⚔ Quick');
      b.classList.toggle('is-heavy',heavy);
      b.classList.toggle('selected',heavy);
      b.setAttribute('aria-checked',String(heavy));
      b.setAttribute('aria-label',
        `Rechter Stick ${dir}: ${heavy?'Heavy':'Quick'} – `+
        'tippen zum Umschalten');
    });
    syncDevicePanel();
    if(keepScroll){
      panel.scrollTop=scrollTop; panel.scrollLeft=scrollLeft;
      requestAnimationFrame(()=>{ if(panel.isConnected){
        panel.scrollTop=scrollTop; panel.scrollLeft=scrollLeft; }});
    }
    if(focusKey){
      const el=panel.querySelector(
        `[data-focus-key="${focusKey}"]`)||
        panel.querySelector('#'+CSS.escape(focusKey));
      if(el){
        window.__snrNavSetFocus?.(focusKey,false);
        if(activeKey===focusKey) el.focus?.({preventScroll:true});
        if(keepScroll){ panel.scrollTop=scrollTop;
          panel.scrollLeft=scrollLeft; }
      }
    }
    // Controller-Belegung: Zeile exakt zentrieren (auch nach
    // Capture-Start/Ende und Spielerwechsel), Tabelle bewegt sich.
    if(kind==='pad'&&focusKey&&/^(bind|multi|del)-/.test(focusKey)){
      const row=panel.querySelector(
        `[data-focus-key="${focusKey}"]`)?.closest?.('.mapping-row');
      if(row) centerPadBindRow(panel,row);
    }
  }
  function assign(action,input){
    if(String(input).startsWith('rstick')) return;
    const multi=!!bindings.multi[kind][player][action];
    const maps=kind==='pad'?[bindings.pad[player]]
      :[typeof input==='number'?bindings.mouse[player]
                                :bindings.key[player]];
    for(const map of maps){
      if(!multi){
        map[action]=[input];
        // Ohne Mehrfach: Eingabe von anderen Aktionen lösen
        for(const other of BIND_ACTIONS)
          if(other!==action)
            map[other]=map[other].filter(v=>v!==input);
      }else if(!map[action].includes(input)) map[action].push(input);
    }
    saveBindings(bindings); playBindingTriadSound();
    status.textContent=`Spieler ${player+1}: ${inputLabel(input)} = `+
      `${action} (gespeichert) ✓`;
    toast(`${action}: ${inputLabel(input)} übernommen ✓`);
    render(action);
  }
  function updateOverlay(){
    const on=!!capturing;
    if(on){
      if(layoutTop.parentElement!==document.body){
        document.body.append(captureShield,layoutTop);
      }
    }else{
      captureShield.remove?.();
      if(layoutTop.parentElement!==layoutHome)
        layoutHome.insertBefore(layoutTop,layoutSpacer);
    }
    if(layoutSpacer) layoutSpacer.style.display='none';
    layoutTop.classList.toggle('capture-overlay',on);
    layoutTop.classList.toggle('is-capturing',on);
    document.body.classList.toggle('binding-capture',on);
    vizEl.style.display=kind==='pad'?'block':'none';
    kbEl.style.display=kind==='key'?'block':'none';
    countdownEl.style.display=on?'block':'none';
    if(on){
      const left=Math.max(0,Math.ceil(
        (capturing.deadline-Date.now())/1000));
      countdownEl.textContent=
        `${kind==='pad'?'🎮':'⌨'} „${capturing.action}“ belegen – `+
        `Eingabe drücken oder oben tippen · noch ${left} s`;
    }
  }
  function stopCapture(done=false){
    if(!capturing) return;
    const keepTop=panel.scrollTop,keepLeft=panel.scrollLeft;
    if(done) suppressClickUntil=Date.now()+400;
    clearTimeout(capturing.timer); clearInterval(capturing.countdown);
    capturing=null; window.__snrBindingCapture=false;
    removeEventListener('keydown',onKey,true);
    removeEventListener('mousedown',onMouse,true);
    updateOverlay();
    panel.scrollTop=keepTop; panel.scrollLeft=keepLeft;
  }
  function finishCapture(input){
    if(!capturing) return;
    const action=capturing.action;
    stopCapture(true);
    assign(action,input);
  }
  function startCapture(action,btn){
    if(Date.now()<suppressClickUntil) return;
    const keepTop=panel.scrollTop,keepLeft=panel.scrollLeft;
    window.__snrNavSetFocus?.('bind-'+action,false);
    stopCapture();
    const pad=padForPlayer();
    capturing={action,deadline:Date.now()+5000,
      seedButtons:new Set((pad?.buttons||[])
        .map((b,i)=>b.pressed?i:-1).filter(i=>i>=0)),
      seedStick:stickDir(pad)};
    window.__snrBindingCapture=true; // Browser-Shortcuts sperren
    clearArm();
    status.textContent=kind==='pad'
      ?(pad?`Drücke jetzt den Controller-Button für „${action}“ `+
            'oder tippe ihn oben im Layout an …'
           :`Kein Controller verbunden – tippe oben im Layout den `+
            `Button für „${action}“ an …`)
      :`Drücke jetzt die Taste/Maustaste für „${action}“ `+
       '(Rechtsklick geht auch) oder tippe sie oben an … (Esc = Abbruch)';
    capturing.timer=setTimeout(()=>{
      if(!capturing) return;
      stopCapture(); render();
      status.textContent='⏱ Zeit um (5 Sekunden) – Belegung '+
        'automatisch abgebrochen. Tippe die Aktion erneut an.';
    },5000);
    capturing.countdown=setInterval(updateOverlay,200);
    if(kind==='key'){
      addEventListener('keydown',onKey,true);
      addEventListener('mousedown',onMouse,true);
    }
    updateOverlay(); render();
    if(kind==='pad'){
      // Controller-Belegung: Zeile unter der Anzeige zentriert
      // halten statt alten Scrollstand wiederherzustellen.
      const centerRow=()=>{ const row=panel.querySelector(
        `[data-focus-key="bind-${action}"]`)
        ?.closest?.('.mapping-row');
        if(row) centerPadBindRow(panel,row); };
      centerRow();
      requestAnimationFrame(()=>{ if(panel.isConnected) centerRow(); });
    }else{
      panel.scrollTop=keepTop; panel.scrollLeft=keepLeft;
      requestAnimationFrame(()=>{ if(panel.isConnected){
        panel.scrollTop=keepTop; panel.scrollLeft=keepLeft; }});
    }
  }
  const onKey=e=>{
    if(!capturing) return;
    e.preventDefault(); e.stopPropagation();
    if(e.code==='Escape'){
      stopCapture(); render();
      status.textContent='Tasten-Belegung abgebrochen.';
      return;
    }
    finishCapture(e.code);
  };
  const onMouse=e=>{
    if(!capturing) return;
    if(e.target?.closest?.('#editorLayoutTop')) return; // Layout-Tap
    e.preventDefault(); e.stopPropagation();
    // Jede Maustaste inkl. Rechtsklick (button 2): Kontextmenü
    // ist gesperrt, die Belegung kommt hier an (Leon).
    if(bindings.multi.key[player][capturing.action]){
      if(!bindings.mouse[player][capturing.action].includes(e.button))
        bindings.mouse[player][capturing.action].push(e.button);
    }else{
      bindings.mouse[player][capturing.action]=[e.button];
      for(const other of BIND_ACTIONS)
        if(other!==capturing.action)
          bindings.mouse[player][other]=
            bindings.mouse[player][other].filter(v=>v!==e.button);
    }
    const action=capturing.action;
    stopCapture(true); saveBindings(bindings); playBindingTriadSound();
    status.textContent=`Spieler ${player+1}: `+
      `${mouseButtonName(e.button)} = ${action} (gespeichert) ✓`;
    toast(`${action}: ${mouseButtonName(e.button)} übernommen ✓`);
    render(action);
  };
  function stickDir(pad){
    if(!pad) return null;
    const dz=bindings.deadzone[player].left;
    const ax=(pad.axes?.[0]||0)-bindings.calibration[player].left.x;
    const ay=(pad.axes?.[1]||0)-bindings.calibration[player].left.y;
    // Rechter Stick ist nicht belegbar (Attack-Panel).
    const cand=[[Math.abs(ax),'stick'+(ax<0?'Left':'Right'),ax],
      [Math.abs(ay),'stick'+(ay<0?'Up':'Down'),ay]]
      .filter(([m,,v])=>m>0.7&&Math.abs(v)>dz)
      .sort((a,b)=>b[0]-a[0])[0];
    return cand?cand[1]:null;
  }
  // --- Geraete-Layout oben: Controller schematisch je Typ bzw.
  // Tastatur+Maus, tippbar wie 1.0, gedrueckt leuchtet neon-orange.
  function buildViz(type){
    builtType=type;
    const def=PAD_TYPES[type];
    vizEl.innerHTML='';
    vizEl.dataset.controllerType=type;
    const place=(el,x,y)=>{el.style.left=x+'%';el.style.top=y+'%';
      vizEl.appendChild(el);return el;};
    const make=(index,x,y,round=false,text=null)=>{
      const el=document.createElement('button'); el.type='button';
      el.className='viz-btn viz-btn--'+type;
      el.dataset.vizButton=String(index);
      el.textContent=text??def.glyphs[index];
      el.title=def.labels[index];
      el.setAttribute('aria-label',def.labels[index]);
      if(round) el.classList.add('viz-btn--round');
      return place(el,x,y);
    };
    make(6,17,7); make(4,17,19); make(7,83,7); make(5,83,19);
    make(8,def.layout.menuL[0],def.layout.menuL[1]);
    make(9,def.layout.menuR[0],def.layout.menuR[1]);
    const [fx,fy]=def.layout.face;
    if(def.layout.facePositions){
      for(const i of [0,1,2,3]){
        const [x,y]=def.layout.facePositions[i]; make(i,x,y,true);
      }
    }else{
      make(0,fx,fy+17,true); make(1,fx+8.5,fy,true);
      make(2,fx-8.5,fy,true); make(3,fx,fy-17,true);
    }
    for(const [i,x,y] of def.layout.extra||[]) make(i,x,y,true);
    const [dx,dy]=def.layout.dpad;
    make(12,dx,dy-14,true,'↑'); make(13,dx,dy+14,true,'↓');
    make(14,dx-7,dy,true,'←'); make(15,dx+7,dy,true,'→');
    if(def.touchpad){
      const tp=document.createElement('span');
      tp.className='viz-touchpad'; tp.textContent='Touchpad';
      place(tp,50,40);
    }
    for(const [stick,index,pos] of
        [['left',10,def.layout.stickL],['right',11,def.layout.stickR]]){
      const box=document.createElement('button'); box.type='button';
      box.className='viz-stick viz-stick--'+stick;
      box.dataset.vizStick=stick; box.dataset.vizButton=String(index);
      box.title=def.labels[index];
      box.setAttribute('aria-label',def.labels[index]);
      const dot=document.createElement('span');
      dot.className='viz-stick-dot';
      dot.textContent=stick==='left'?'L':'R';
      box.appendChild(dot);
      place(box,pos[0],pos[1]);
    }
    const typeLabel=document.createElement('span');
    typeLabel.className='viz-controller-type';
    typeLabel.textContent=`${def.name} · Sticks ${def.stickLayout}`;
    place(typeLabel,50,95);
  }
  function buildKeyboard(){
    kbEl.innerHTML='';
    const rows=[
      [['Escape','Esc'],['Digit1','1'],['Digit2','2'],['Digit3','3'],
       ['Digit4','4'],['KeyQ','Q'],['KeyW','W'],['KeyE','E'],
       ['KeyR','R'],['KeyT','T'],['KeyP','P']],
      [['Tab','Tab'],['KeyA','A'],['KeyS','S'],['KeyD','D'],['KeyF','F'],
       ['KeyG','G'],['KeyH','H'],['KeyJ','J'],['KeyK','K'],['KeyL','L'],
       ['Enter','⏎']],
      [['ShiftLeft','Shift'],['KeyZ','Z'],['KeyX','X'],['KeyC','C'],
       ['KeyV','V'],['KeyB','B'],['KeyN','N'],['KeyM','M'],
       ['Comma',','],['Period','.'],['Slash','/'],
       ['ShiftRight','Shift']],
      [['ControlLeft','Strg'],['AltLeft','Alt'],['Space','Leertaste'],
       ['ArrowLeft','←'],['ArrowUp','↑'],['ArrowDown','↓'],
       ['ArrowRight','→']],
    ];
    for(const row of rows){
      const r=document.createElement('div'); r.className='kb-row';
      for(const [code,label] of row){
        const b=document.createElement('button'); b.type='button';
        b.className='kb-key'+(code==='Space'?' kb-key--space':'');
        b.dataset.keyCode=code; b.textContent=label;
        r.appendChild(b);
      }
      kbEl.appendChild(r);
    }
    const mouse=document.createElement('div'); mouse.className='kb-row';
    for(const [button,label] of [[0,'🖱 Links'],[1,'🖱 Mitte'],
        [2,'🖱 Rechts'],[3,'🖱 Taste 4'],[4,'🖱 Taste 5']]){
      const b=document.createElement('button'); b.type='button';
      b.className='kb-key mouse-btn';
      b.dataset.mouseButton=String(button); b.textContent=label;
      mouse.appendChild(b);
    }
    kbEl.appendChild(mouse);
  }
  vizEl.addEventListener('click',e=>{
    const btn=e.target.closest?.('[data-viz-button]'); if(!btn) return;
    const input=Number(btn.dataset.vizButton);
    if(capturing){ finishCapture(input); return; }
    const acts=BIND_ACTIONS.filter(a=>
      bindings.pad[player][a].includes(input));
    status.textContent=`Controller ${padLabel(input)}: `+
      (acts.length?acts.join(' + ')
        :'nicht belegt – tippe unten eine Aktion an und dann hier.');
  });
  kbEl.addEventListener('click',e=>{
    const keyBtn=e.target.closest?.('[data-key-code]');
    const mouseBtn=e.target.closest?.('[data-mouse-button]');
    if(capturing){
      if(keyBtn) finishCapture(keyBtn.dataset.keyCode);
      else if(mouseBtn) finishCapture(Number(mouseBtn.dataset.mouseButton));
      return;
    }
    if(keyBtn){
      const acts=BIND_ACTIONS.filter(a=>
        bindings.key[player][a].includes(keyBtn.dataset.keyCode));
      status.textContent=`Taste ${keyName(keyBtn.dataset.keyCode)}: `+
        (acts.length?acts.join(' + ')
          :'nicht belegt – tippe unten eine Aktion an und dann hier.');
    }else if(mouseBtn){
      const acts=BIND_ACTIONS.filter(a=>
        bindings.mouse[player][a].includes(
          Number(mouseBtn.dataset.mouseButton)));
      status.textContent=
        `${mouseButtonName(Number(mouseBtn.dataset.mouseButton))}: `+
        (acts.length?acts.join(' + ')
          :'nicht belegt – tippe unten eine Aktion an und dann hier.');
    }
  });
  function syncDevicePanel(){
    updateOverlay();
    if(kind!=='pad') return;
    const type=typeForPlayer();
    if(builtType!==type) buildViz(type);
    const typeEl=panel.querySelector('#edControllerType');
    if(typeEl&&!typeEl.children.length){
      const label=document.createElement('span');
      label.className='controller-type-label';
      typeEl.appendChild(label);
      for(const [option,text] of [['auto','Auto'],['gamecube','GameCube'],['switch','Switch'],
          ['xbox','Xbox'],['playstation','PlayStation'],
          ['generic','Generisch']]){
        const b=document.createElement('button'); b.type='button';
        b.className='controller-type-btn menu-item menu-bar';
        b.dataset.controllerTypeOption=option;
        b.dataset.focusKey='padtype-'+option;
        b.textContent=text;
        b.addEventListener('click',()=>{
          bindings.padType[player]=option;
          saveBindings(bindings); render();
          status.textContent=`Spieler ${player+1}: Controller-Typ `+
            `${option==='auto'?'Auto (erkannt: '+
              PAD_TYPES[typeForPlayer()].name+')'
              :PAD_TYPES[option].name} (gespeichert). `+
            'Deine Belegung bleibt – nur Namen und Zeichnung wechseln.';
        });
        typeEl.appendChild(b);
      }
    }
    if(typeEl){
      const pad=padForPlayer();
      typeEl.querySelector('.controller-type-label').textContent=
        `Controller-Typ Spieler ${player+1}: ${PAD_TYPES[type].name} `+
        `(${bindings.padType[player]==='auto'
          ?'automatisch erkannt':'manuell'}`+
        `${pad?' · '+(pad.id||'Controller').slice(0,42):' · kein Controller verbunden'}): `;
      typeEl.querySelectorAll('[data-controller-type-option]')
        .forEach(b=>{
          const on=b.dataset.controllerTypeOption===
            bindings.padType[player];
          b.classList.toggle('selected',on);
          b.setAttribute('aria-pressed',String(on));
        });
    }
    const note=panel.querySelector('#edPadNote');
    if(note) note.textContent='Rechter Stick: Richtung flicken = '+
      'Quick Attack in genau dieser Richtung (Luft exakt wie '+
      'Richtung+Quick, gerade hoch = 180°-Spin, diagonal hoch = 145°, diagonal runter = Spin 45° unter horizontal, gerade runter = Spike; Boden: nicht laufen = '+
      'Quick zuerst, laufen = Fast Attack). Halten feuert nicht '+
      'erneut, erst loslassen. Rechter Stick reindrücken bleibt '+
      'Leiter. Über der Belegung: je Richtung Quick/Heavy. '+
      'Seite+Quick = kurzer Überkopfhieb, Neutral Boden = '+
      'Uppercut diagonal 1 Characterlänge, Neutral Luft = '+
      'Spin-Kick Paper-Tritte mit blauen Sohlenflammen. '+
      'Stick-Attacks sind nicht löschbar. '+(type==='gamecube'
      ?'GameCube-Layout aktiv: A Sprung · X ⚔ Schnell · B ✦ Spezial · '+
       'Y Sprint · L/R Schild · Z/ZL Greifen · Start Pause. '+
       'Ehrlich: Nintendos Switch-2-GameCube-Controller ist offiziell nur '+
       'für Switch 2; Bluetooth ans iPhone kann diese Webseite nicht '+
       'erzwingen. Am PC per USB-C anschließen (ggf. Steam Input), dann '+
       'hier jeden Knopf frei belegen, sobald der Browser ihn als Gamepad zeigt.'
      :'');
    for(const stick of ['left','right']){
      const slider=panel.querySelector(
        stick==='left'?'#edDeadzoneLeft':'#edDeadzoneRight');
      const val=panel.querySelector(
        stick==='left'?'#edDeadzoneLeftVal':'#edDeadzoneRightVal');
      if(slider&&document.activeElement!==slider)
        slider.value=bindings.deadzone[player][stick];
      if(val) val.textContent=
        Math.round(bindings.deadzone[player][stick]*100)+' %';
    }
  }
  // Live-Test + Capture-Poll: gedrueckte Buttons/Sticks leuchten,
  // frischer Druck belegt (gehaltene Buttons zaehlen nicht).
  function pollEditor(){
    raf=requestAnimationFrame(pollEditor);
    if(kind==='pad'){
      const pad=padForPlayer();
      const type=typeForPlayer();
      if(builtType!==type) buildViz(type);
      vizEl.querySelectorAll('[data-viz-button]').forEach(el=>{
        const btn=pad?.buttons?.[Number(el.dataset.vizButton)];
        const pressed=!!btn?.pressed||(btn?.value||0)>0.35;
        el.classList.toggle('pressed',pressed);
        el.classList.toggle('is-active',pressed);
      });
      for(const stick of ['left','right']){
        const dot=vizEl.querySelector(
          `.viz-stick--${stick} .viz-stick-dot`);
        if(!dot) continue;
        const base=stick==='left'?0:2;
        const cal=bindings.calibration[player][stick];
        const dz=bindings.deadzone[player][stick];
        let x=(pad?.axes?.[base]||0)-cal.x;
        let y=(pad?.axes?.[base+1]||0)-cal.y;
        if(Math.abs(x)<=dz) x=0;
        if(Math.abs(y)<=dz) y=0;
        dot.style.left=(50+Math.max(-1,Math.min(1,x))*38)+'%';
        dot.style.top=(50+Math.max(-1,Math.min(1,y))*38)+'%';
      }
      const rDot=panel.querySelector('#edRstickDot');
      if(rDot){
        const cal=bindings.calibration[player].right;
        const dzR=bindings.deadzone[player].right;
        let rx=(pad?.axes?.[2]||0)-cal.x;
        let ry=(pad?.axes?.[3]||0)-cal.y;
        if(Math.abs(rx)<=dzR) rx=0;
        if(Math.abs(ry)<=dzR) ry=0;
        rDot.style.left=(50+Math.max(-1,Math.min(1,rx))*38)+'%';
        rDot.style.top=(50+Math.max(-1,Math.min(1,ry))*38)+'%';
        rDot.classList.toggle('is-active',
          Math.hypot(rx,ry)>0.62);
      }
      const values=panel.querySelector('#edStickValues');
      if(values){
        const fmt=v=>(v>=0?'+':'')+v.toFixed(2);
        values.textContent=pad
          ?`Spieler ${player+1} · ${PAD_TYPES[type].name} · `+
           `Links x=${fmt(pad.axes?.[0]||0)} y=${fmt(pad.axes?.[1]||0)} · `+
           `Rechts x=${fmt(pad.axes?.[2]||0)} y=${fmt(pad.axes?.[3]||0)}`
          :`Spieler ${player+1} · kein Controller verbunden – `+
           'Layout oben ist trotzdem tippbar.';
      }
      if(capturing&&pad){
        const down=b=>!!b?.pressed||(b?.value||0)>0.35;
        for(const i of [...capturing.seedButtons])
          if(!down(pad.buttons[i])) capturing.seedButtons.delete(i);
        const fresh=(pad.buttons||[])
          .map((b,i)=>down(b)&&!capturing.seedButtons.has(i)?i:-1)
          .filter(i=>i>=0);
        if(fresh.length){ finishCapture(fresh[0]); return; }
        const dir=stickDir(pad);
        if(dir&&dir!==capturing.seedStick){ finishCapture(dir); return; }
        if(!dir) capturing.seedStick=null;
      }
    }
  }
  const onKeyHighlight=e=>{
    if(kind!=='key') return;
    kbEl.querySelectorAll(`[data-key-code="${e.code}"]`)
      .forEach(el=>el.classList.toggle('pressed',e.type==='keydown'));
  };
  addEventListener('keydown',onKeyHighlight);
  addEventListener('keyup',onKeyHighlight);
  panel.querySelectorAll('[data-bind-player]').forEach(b=>
    b.addEventListener('click',()=>{
      stopCapture(); player=Number(b.dataset.bindPlayer);
      navPlayerRowKey='player-'+player; render();
      status.textContent=
        `Belegung für Spieler ${player+1} – Änderungen gelten nur `+
        'für diesen Spieler.';
    }));
  panel.querySelector('#editorDone')?.addEventListener('click',goBack);
  panel.querySelector('#edSprintToggle')?.addEventListener('click',()=>{
    bindings.sprintMode=bindings.sprintMode==='hold'?'toggle':'hold';
    saveBindings(bindings); render();
    status.textContent=bindings.sprintMode==='hold'
      ?'Sprint: gedrückt halten.'
      :'Sprint: einmal drücken genügt, Knopf leuchtet.';
  });
  panel.querySelector('#edResetMapping')?.addEventListener('click',()=>{
    stopCapture();
    if(kind==='pad'){
      bindings.pad[player]=defaultPadBinds()[player];
      bindings.multi.pad[player]=defaultMulti()[player];
      bindings.deadzone[player]={left:0.15,right:0.15};
      bindings.calibration[player]=
        {left:{x:0,y:0},right:{x:0,y:0}};
      if(bindings.rstickAttackDirs)
        bindings.rstickAttackDirs[player]=
          {up:'quick',down:'quick',left:'quick',right:'quick'};
    }else{
      bindings.key[player]=defaultKeyBinds()[player];
      bindings.mouse[player]=Object.fromEntries(
        BIND_ACTIONS.map(a=>[a,[]]));
      bindings.multi.key[player]=defaultMulti()[player];
    }
    saveBindings(bindings); render();
    status.textContent=`Spieler ${player+1}: `+
      `${kind==='pad'?'Controller':'Tastatur'}-Belegung auf `+
      'Standard zurückgesetzt.';
  });
  if(kind==='pad'){
    for(const stick of ['left','right']){
      panel.querySelector(stick==='left'
        ?'#edDeadzoneLeft':'#edDeadzoneRight')
        ?.addEventListener('input',e=>{
          bindings.deadzone[player][stick]=
            Math.max(0,Math.min(0.4,Number(e.target.value)));
          saveBindings(bindings); syncDevicePanel();
          status.textContent=`Spieler ${player+1}: Deadzone `+
            `${stick==='left'?'linker':'rechter'} Stick = `+
            `${Math.round(bindings.deadzone[player][stick]*100)} % `+
            '(gespeichert).';
        });
      panel.querySelector(stick==='left'
        ?'#edCalibrateLeft':'#edCalibrateRight')
        ?.addEventListener('click',()=>{
          const pad=padForPlayer();
          if(!pad){
            status.textContent='Kein Controller für diesen Spieler '+
              'verbunden – erst verbinden, dann kalibrieren.';
            return;
          }
          const base=stick==='left'?0:2;
          bindings.calibration[player][stick]=
            {x:pad.axes?.[base]||0,y:pad.axes?.[base+1]||0};
          saveBindings(bindings);
          status.textContent=`Spieler ${player+1}: Mitte `+
            `${stick==='left'?'links':'rechts'} kalibriert (gespeichert).`;
        });
    }
    panel.querySelectorAll('[data-rstick-dir]').forEach(b=>{
      b.addEventListener('click',()=>{
        if(!Array.isArray(bindings.rstickAttackDirs))
          bindings.rstickAttackDirs=Array.from({length:4},()=>
            ({up:'quick',down:'quick',left:'quick',
              right:'quick'}));
        const dir=b.dataset.rstickDir;
        const next=bindings.rstickAttackDirs[player][dir]
          ==='heavy'?'quick':'heavy';
        bindings.rstickAttackDirs[player][dir]=next;
        saveBindings(bindings); render();
        status.textContent=`Spieler ${player+1}: rechter Stick `+
          `${dir} = ${next==='heavy'?'✦ Heavy':'⚔ Quick'} `+
          '(Auto-Save ✓).';
      });
    });
    panel.querySelector('#edResetCalibration')
      ?.addEventListener('click',()=>{
        bindings.calibration[player]=
          {left:{x:0,y:0},right:{x:0,y:0}};
        saveBindings(bindings);
        status.textContent=
          `Spieler ${player+1}: Kalibrierung zurückgesetzt.`;
      });
  }
  const directStatusEl=panel.querySelector('#edDirectStatus');
  const syncDirectStatus=()=>{
    if(directStatusEl)
      directStatusEl.textContent=directControllerStatusText();
  };
  if(kind==='pad'){
    syncDirectStatus();
    addEventListener('snr-direct-controller',syncDirectStatus);
    panel.querySelector('#edDirectHid')
      ?.addEventListener('click',async()=>{
        status.textContent='WebHID: Controller im Browser-Fenster auswählen …';
        await connectDirectWebHid(); syncDirectStatus();
      });
    panel.querySelector('#edDirectBluetooth')
      ?.addEventListener('click',async()=>{
        status.textContent='Web Bluetooth: Gerät im Browser-Fenster auswählen …';
        await connectDirectWebBluetooth(); syncDirectStatus();
      });
    panel.querySelector('#edDirectDisconnect')
      ?.addEventListener('click',async()=>{
        await disconnectDirectController(); syncDirectStatus();
      });
  }
  editorCleanup=()=>{
    removeEventListener('snr-direct-controller',syncDirectStatus);
    stopCapture();
    captureShield.remove?.();
    if(layoutTop.parentElement!==layoutHome)
      layoutHome.insertBefore(layoutTop,layoutSpacer);
    cancelAnimationFrame(raf);
    removeEventListener('keydown',onKeyHighlight);
    removeEventListener('keyup',onKeyHighlight);
    editorCleanup=null;
  };
  if(kind==='pad') buildViz(typeForPlayer()); else buildKeyboard();
  render(null,{animate:true});
  status.textContent=kind==='pad'
    ?'„Neu belegen“ einmal antippen, dann Controller-Button drücken oder '+
     'oben im Layout tippen. ✕ löscht sofort, Mehrfach erlaubt '+
     'mehrere Inputs je Aktion.'
    :'„Neu belegen“ einmal antippen, dann Taste/Maustaste drücken '+
     '(Rechtsklick geht auch) oder oben im Layout tippen. '+
     '✕ löscht sofort, Mehrfach erlaubt mehrere Inputs je Aktion.';
  normalizeMenuSelection(panel);
  updateMenuBackTop();
  // Cursor startet auf dem ersten Punkt (Spieler 1, Leon).
  window.__snrNavReset?.(); navSyncFocus(false);
  raf=requestAnimationFrame(pollEditor);
}


// --- Player Card ---
function refreshProfile(keep){
  const tabs=$('profileTabs');
  if(tabs){
    tabs.innerHTML='';
    profiles.forEach((p,i)=>{
      const b=document.createElement('button');
      b.type='button'; b.className='menu-item menu-bar'+(i===activeProfile?' selected':'');
      b.textContent=`Spieler ${i+1} · ${p.name}`;
      b.addEventListener('click',()=>{activeProfile=i;saveProfiles();refreshProfile();});
      tabs.appendChild(b);
    });
  }
  const p=profiles[activeProfile];
  if($('profileName')) $('profileName').value=p.name;
  const slot=$('profileCardSlot');
  if(slot){ slot.innerHTML=`<div class="profile-card menu-card">
    <strong></strong><span>⭐ ${charName(p.fav)} · 🖼 ${p.bg} · 🚩 ${p.banner}</span></div>`;
    slot.querySelector('strong').textContent=p.name;
    slot.querySelector('.profile-card')?.prepend(
      portraitCanvas(p.fav,90,126,activeProfile)); }
  const fav=$('profileFavGrid');
  if(fav && !fav.children.length){
    for(const [id,name] of CHARACTERS){
      const b=document.createElement('button');
      b.type='button'; b.className='menu-item menu-bar';
      b.appendChild(portraitCanvas(id,44,62));
      const sp=document.createElement('span'); sp.textContent=name; b.appendChild(sp);
      b.addEventListener('click',()=>{profiles[activeProfile].fav=id;saveProfiles();const c=b.querySelector('canvas');if(c)c._confirmStart=performance.now();refreshProfile(b);});
      fav.appendChild(b);
    }
  }
  for(const [gridId,key,vals] of [['profileBgGrid','bg',MAP_NAMES],['profileBannerGrid','banner',['Sprite','Neon','Halo','Turbo']]]){
    const g=$(gridId);
    if(g && !g.children.length) for(const v of vals){
      const b=document.createElement('button');
      b.type='button'; b.className='menu-item menu-bar'; b.textContent=v;
      b.addEventListener('click',()=>{profiles[activeProfile][key]=v;saveProfiles();refreshProfile(b);});
      g.appendChild(b);
    }
  }
  const coll=$('collectionGrid');
  if(coll && !coll.children.length)
    { coll.innerHTML='';
      for(const [id,name] of CHARACTERS){
        const cell=document.createElement('div');
        cell.className='achievement-cell';
        cell.appendChild(portraitCanvas(id,56,78));
        const sp=document.createElement('span'); sp.textContent=name;
        cell.appendChild(sp); coll.appendChild(cell);
      } }
  const ach=$('achievementGrid');
  if(ach && !ach.children.length)
    ach.innerHTML=['Erster Sprung','Triple Jump','Wall Jump','Doppelsprung','Erster K.O.']
      .map(a=>`<div class="achievement-cell">🏅<span>${a}</span></div>`).join('');
  clearDimmed(screenEls.profile); // Player Card graut nicht aus
}
$('profileNameSave')?.addEventListener('click',()=>{
  profiles[activeProfile].name=($('profileName').value||'Spieler').slice(0,16);
  saveProfiles(); refreshProfile(); toast('✓ Name gespeichert');
});

// --- Online / Lobby (online-2): echte P2P-Verbindung ---
// Raum erstellen/beitreten per Code, Link oder QR, Lobby mit
// Charakter-/Map-Wahl + Bereit, Lockstep-Match, Pause fuer
// beide, Disconnect zurueck in die Lobby, Voice ueber dieselbe
// Peer-Verbindung, oeffentliche Raeume im Directory-Peer,
// Freunde lokal gespeichert. Kein Account, keine Kosten.
const onlineStatus=msg=>{
  document.querySelectorAll('.online-status-text')
    .forEach(el=>el.textContent=msg);
};
let onlineRole=null, onlineRemote=null, onlineLocalReady=false,
  onlineConfig=null, onlineVisibility='public',
  onlineForceRelay=store.get('onlineForceRelay',false)===true,
  onlineDirectory=null, onlineStatusBase='Nicht verbunden.',
  onlineJoinAnimAt=0, onlineLeaveAnimAt=0, onlineHadRemote=false,
  onlineStatusSince=0, onlineStatusTimer=null,
  onlineRemoteMuted=false, onlineLocalPlayerIdx=0,
  onlineEpoch=0, onlineResyncAt=0, onlineStallCount=0,
  onlineSnapReqAt=0,
  onlineBackgroundLobby=false, onlineLobbyOnlyPreStart=false,
  onlineRemoteLobbyOnlyPreStart=false,
  // Client-ID (online-41): Code-Nachjoinen ins laufende Spiel
  // nur auf freien P2-Platz; dritter Client stoert 2P nicht.
  onlineClientId='c'+Math.random().toString(36).slice(2,10),
  onlineRemoteClientId=null,
  selectedLobbyPlayerSlot=null;
// Snapshot-Chunking (online-130): grosse Snapshots (>16 KB)
// gehen in <=12-KB-Chunks raus, Empfaenger reassembliert;
// kleine/alte Einzel-Snapshots bleiben unveraendert.
let onlineSnapshotChunkSeq=0;
const onlineSnapshotReassembler=createSnapshotReassembler();
function sendOnlineSnapshotMessage(msg){
  const chunks=chunkSnapshotMessage(msg,{id:onlineClientId+
    '-'+(msg.epoch|0)+'-'+(++onlineSnapshotChunkSeq)});
  let ok=true;
  for(const chunk of chunks)
    ok=onlineSession?.send(chunk,true)&&ok;
  return ok;
}
// Sprech-Zustand nach Identitaet, nicht nach Namens-String
// (online-41, Leon): eigenes und fremdes Sprechen leuchtet
// direkt an Namensschild + Charakter-/Prozentanzeige.
let ownFriendCode=normalizeFriendCode(store.get('friendCode',null));
if(!ownFriendCode){
  ownFriendCode=makeFriendCode();
  store.set('friendCode',ownFriendCode);
}
const blockedFriends=()=>sanitizeFriends(store.get('blockedFriends',[]));
const friendRequests=()=>sanitizeFriends(store.get('friendRequests',[]));
let selectedFriend=null;
let voiceSpeaking={meUntil:0,remoteUntil:0,meLevel:0,
  remoteLevel:0,meAi:false,remoteAi:false};
function markSpeaking(side,level=0.5,ai=false,duration=1100){
  const now=Date.now();
  const lvl=Math.max(0.08,Math.min(1,Number(level)||0.5));
  if(side==='me'){
    voiceSpeaking.meUntil=now+duration;
    voiceSpeaking.meLevel=lvl; voiceSpeaking.meAi=!!ai;
  }else{
    voiceSpeaking.remoteUntil=now+duration;
    voiceSpeaking.remoteLevel=lvl; voiceSpeaking.remoteAi=!!ai;
  }
  renderLobbyNamePlates(); updateLobbySpeakingCards();
}
globalThis.setInterval?.(()=>{ updateLobbySpeakingCards();
  if(Date.now()<voiceSpeaking.meUntil||
     Date.now()<voiceSpeaking.remoteUntil)
    renderLobbyNamePlates(); },200);
// In der Lobby selbst leuchtet die vorhandene Spieleranzeige
// (Leon Praezisierung), keine zusaetzlichen Namensschilder.
function updateLobbySpeakingCards(){
  if(typeof screen==='undefined'||screen!=='onlineLobby') return;
  const now=Date.now(), isHost=onlineRole==='host';
  const states=isHost
    ?[{until:voiceSpeaking.meUntil,level:voiceSpeaking.meLevel},
      {until:voiceSpeaking.remoteUntil,level:voiceSpeaking.remoteLevel}]
    :[{until:voiceSpeaking.remoteUntil,level:voiceSpeaking.remoteLevel},
      {until:voiceSpeaking.meUntil,level:voiceSpeaking.meLevel}];
  states.forEach((st,i)=>{
    const el=$('onlinePlayer'+i); if(!el) return;
    el.classList.toggle('speaking',now<st.until);
    el.style.setProperty('--lvl',
      Math.round(Math.max(0,Math.min(1,st.level||0))*100)+'%');
  });
}
const ONLINE_VISIBILITIES=[
  ['public','👁️ Öffentlich','Raum steht in der Lobby-Liste'],
  ['private','👁️ Privat','Nur per Link/QR/Code, nicht in der Lobby-Liste'],
  ['friends','👁️ Nur Freunde','Nicht öffentlich gelistet, Code an Freunde geben'],
];
function onlineSound(kind){
  if(!selection.sound||selection.sfxVolume<=0) return;
  if(!['join','leave','start'].includes(kind)){
    playMenuSound(kind); return; }
  // Beitritt: leicht dumpfes Klatschen gegen etwas (Leon),
  // Verlassen: weicher dumpfer Abgang. Kein Klingelton.
  if(kind==='join'||kind==='leave'){
    try{
      menuAudioCtx=menuAudioCtx||
        new (window.AudioContext||window.webkitAudioContext)();
      if(menuAudioCtx.state==='suspended') menuAudioCtx.resume();
      const t0=menuAudioCtx.currentTime;
      const dur=kind==='join'?0.16:0.22;
      const buf=menuAudioCtx.createBuffer(1,
        Math.floor(menuAudioCtx.sampleRate*dur),menuAudioCtx.sampleRate);
      const data=buf.getChannelData(0);
      for(let i=0;i<data.length;i++)
        data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.2);
      const src=menuAudioCtx.createBufferSource(); src.buffer=buf;
      const filter=menuAudioCtx.createBiquadFilter();
      filter.type='lowpass'; filter.frequency.value=kind==='join'?900:520;
      const g=menuAudioCtx.createGain();
      g.gain.setValueAtTime(selection.sfxVolume/100*0.5,t0);
      g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
      src.connect(filter); filter.connect(g);
      g.connect(menuSfxOut()); src.start(t0);
      // Tiefer Cello-/Pizzicato-Schlag statt Sinus-Thump
      // (Sound/Map-Runde), Klatschen oben bleibt Leons Sound.
      playOrchestralMenuSound(menuAudioCtx, menuSfxOut(), kind,
        selection.sfxVolume/100*0.30);
    }catch{}
    return;
  }
  try{
    menuAudioCtx=menuAudioCtx||
      new (window.AudioContext||window.webkitAudioContext)();
    if(menuAudioCtx.state==='suspended') menuAudioCtx.resume();
    // Orchestral statt Sinus (Sound/Map-Runde): connect/
    // start/error/ready/friend-*/chat-* sind Motive in
    // music.js MENU_SOUND_SPEC, ueber den Menue-Mixer.
    playOrchestralMenuSound(menuAudioCtx, menuSfxOut(), kind,
      selection.sfxVolume/100*0.20);
  }catch{}
}
function setOnlineStep(active){
  const order=['create','share','join','connected'];
  const idx=order.indexOf(active);
  document.querySelectorAll('#onlineSteps li').forEach(li=>{
    const i=order.indexOf(li.dataset.step);
    li.classList.toggle('active',i===idx);
    li.classList.toggle('done',idx>=0&&i<idx);
  });
}
function setOnlineStatus(msg,waiting=false){
  onlineStatusBase=msg; onlineStatusSince=Date.now();
  onlineStatus(msg);
  if(onlineStatusTimer) clearInterval(onlineStatusTimer);
  onlineStatusTimer=null;
  if(waiting){
    onlineStatusTimer=setInterval(()=>{
      const sec=Math.floor((Date.now()-onlineStatusSince)/1000);
      onlineStatus(`${onlineStatusBase} (${sec} s)`);
    },500);
  }
}
const onlineMyName=()=>profiles[activeProfile]?.name||'Spieler';

// --- Chat mit /t-KI-Stimme (Leon online-41) ---
// T oeffnet den Chat immer, wenn man in einer Lobby
// connected ist (auch Hintergrund-Lobby) oder im Online-
// Spiel (auch Pause). Normaler Text = Chat an Mitspieler,
// /t <Text> = KI-Stimme spricht bei allen Verbundenen.
let chatOpen=false, chatMessages=[], chatUnread=0;
let chatCloseTimer=null, chatFading=false;
const chatIsAvailable=()=>chatAvailable({
  hasSession:!!onlineSession,state:onlineSession?.state(),
  inMatch:onlineInMatch});
function chatMessageRow(m,feed=false){
  const row=document.createElement('div');
  row.className=(feed?'chat-feed-line':'chat-message')+
    (m.me?' me':'')+(m.tts?' tts':'')+
    (m.transcript?' transcript':'');
  const who=document.createElement('strong');
  who.textContent=m.name+(m.tts?' (KI-Stimme)':'')+
    (m.transcript?' 🎙️':'')+': ';
  row.append(who,document.createTextNode(m.text));
  return row;
}
function renderChatMessages(){
  const box=$('chatMessages'); if(!box) return;
  box.textContent='';
  const visible=visibleChatMessages(chatMessages,selection);
  if(!visible.length){
    const empty=document.createElement('div');
    empty.className='chat-empty';
    empty.textContent=selection.showChatMessages===false
      ?'Chat-Nachrichten sind ausgeblendet '+
       '(Einstellungen → Audio).'
      :'Noch keine Nachrichten. Schreib etwas '+
       'oder /t Hallo zusammen für die KI-Stimme.';
    box.appendChild(empty);
  }else{
    for(const m of visible) box.appendChild(chatMessageRow(m));
  }
  box.scrollTop=box.scrollHeight;
  renderChatFeed();
}
// Feed (Leon online-41): unten links, neueste unten, aeltere
// ruecken nach oben, max. 6 Zeilen, Fade nach 5 s / Zeile 7.
function renderChatFeed(){
  const feed=$('chatFeed'); if(!feed) return;
  const now=Date.now();
  const lines=visibleChatFeed(chatMessages,now,chatOpen,selection);
  feed.textContent='';
  feed.classList.toggle('hidden',!lines.length||!chatIsAvailable());
  for(const m of lines){
    const row=chatMessageRow(m,true);
    row.style.opacity=String(chatFeedOpacity(m,now));
    feed.appendChild(row);
  }
  // Namensschilder (Hintergrund-Lobby) nicht unter dem Feed
  // begraben: ueber die Feed-Zeilen ruecken, sonst Standard.
  const plates=$('lobbyNamePlates');
  if(plates) plates.style.bottom=lines.length
    ?`calc(${feed.offsetHeight+18}px + var(--safe-b,0px))`:'';
}
globalThis.setInterval?.(()=>{ if(chatMessages.length) renderChatFeed(); },250);
// Chat-Position/Groesse/Deckkraft aus HUD-Konfiguration
// (Leon online-41, Auto-Save ueber selection.hudByPlayer).
function applyChatHud(){
  const player=typeof onlineLocalPlayerIdx==='number'
    ?onlineLocalPlayerIdx:0;
  const cfg=selection.hudByPlayer?.[player]||{};
  const feed=hudElementCenter(cfg,'chatFeed',player,selection.mode);
  const btn=hudElementCenter(cfg,'chatButton',player,selection.mode);
  const stage=$('stage');
  if(!stage) return;
  stage.style.setProperty('--chat-x',feed.x+'%');
  stage.style.setProperty('--chat-y',feed.y+'%');
  stage.style.setProperty('--chat-scale',String(feed.scale));
  stage.style.setProperty('--chat-opacity',String(feed.opacity));
  stage.style.setProperty('--chat-btn-x',btn.x+'%');
  stage.style.setProperty('--chat-btn-y',btn.y+'%');
  stage.style.setProperty('--chat-btn-scale',String(btn.scale));
  stage.style.setProperty('--chat-btn-opacity',String(btn.opacity));
  stage.classList.toggle('chat-hud-custom',!!feed.custom);
  stage.classList.toggle('chat-btn-hud-custom',!!btn.custom);
}
function addChatMessage(message,{notify=false}={}){
  const msg={...message,at:message.at||Date.now()};
  chatMessages=appendChatMessage(chatMessages,msg);
  renderChatMessages();
  if(notify&&!chatOpen&&chatMessageVisible(msg,selection)){
    chatUnread=Math.min(99,chatUnread+1);
    const badge=$('chatBadge');
    if(badge){ badge.textContent=String(chatUnread);
      badge.classList.remove('hidden'); }
    // Kein Toast mehr: die Zeile spawnt unten links im Feed.
  }
}
function applyChatVisibilitySettings(){
  if(selection.hearTts===false) stopTtsPlayback();
  if(selection.showChatMessages===false){
    chatUnread=0; $('chatBadge')?.classList.add('hidden');
  }
  renderChatMessages();
}
function updateChatAvailability(){
  const available=chatIsAvailable();
  // Knopf (Leon online-41): ausserhalb Game oben LINKS in
  // der Ecke, im Game neben Pause, bei offenem/ausfadendem
  // Chat-Fenster ausgeblendet.
  const placement=chatButtonPlacement({available,
    open:chatOpen,fading:chatFading,inGame:onlineInMatch});
  const toggle=$('chatToggle');
  toggle?.classList.toggle('hidden',placement==='hidden');
  toggle?.classList.toggle('chat-toggle--corner',
    placement==='corner');
  window.__snrChatInGame=placement==='pause';
  if(placement==='corner'&&toggle){
    toggle.style.left=''; toggle.style.top='';
    toggle.style.right=''; toggle.style.bottom='';
  }
  if(!available&&chatOpen) closeChat(false,false);
  if(!available) $('chatFeed')?.classList.add('hidden');
  else applyChatHud();
  return available;
}
function openChat(){
  if(!updateChatAvailability()) return false;
  // Geoeffneter Chat bleibt unbegrenzt stehen (Leon
  // online-41): kein 5-Sekunden-Timer wie beim Feed.
  // Er schliesst nur per X/Esc/T oder nach dem Senden.
  if(chatCloseTimer){ clearTimeout(chatCloseTimer);
    chatCloseTimer=null; }
  chatFading=false;
  chatOpen=true; window.__snrChatOpen=true;
  // Gedrueckt = Knopf ausgeblendet (Leon online-41).
  updateChatAvailability();
  chatUnread=0; $('chatBadge')?.classList.add('hidden');
  $('chatPanel')?.classList.remove('hidden','chat-fading');
  $('chatToggle')?.setAttribute('aria-expanded','true');
  applyChatHud(); renderChatMessages(); onlineSound('chat-open');
  // Fokus in der Geste: Mobile-Tastatur + Audio-Entsperrung.
  unlockVoiceAudio?.();
  setTimeout(()=>$('chatInput')?.focus({preventScroll:true}),30);
  return true;
}
function closeChat(sound=true,fade=true){
  if(!chatOpen) return;
  chatOpen=false; window.__snrChatOpen=false;
  const panel=$('chatPanel');
  if(panel&&fade){
    // X/Esc/T/Senden: sichtbar ausfaden statt hart weg.
    // Knopf kommt erst zurueck, wenn das Fenster weg ist
    // (Leon online-41).
    chatFading=true;
    panel.classList.remove('hidden');
    panel.classList.add('chat-fading');
    if(chatCloseTimer) clearTimeout(chatCloseTimer);
    chatCloseTimer=setTimeout(()=>{
      panel.classList.add('hidden');
      panel.classList.remove('chat-fading');
      chatCloseTimer=null; chatFading=false;
      renderChatFeed(); updateChatAvailability();
    },380);
  }else{
    if(chatCloseTimer){ clearTimeout(chatCloseTimer);
      chatCloseTimer=null; }
    chatFading=false;
    panel?.classList.add('hidden');
    panel?.classList.remove('chat-fading');
  }
  updateChatAvailability();
  renderChatFeed();
  $('chatToggle')?.setAttribute('aria-expanded','false');
  $('chatInput')?.blur();
  if(sound) onlineSound('chat-close');
}
async function submitChat(raw){
  const parsed=parseChatInput(raw);
  if(parsed.kind==='empty') return false;
  if(parsed.kind==='error'){
    toast('🤖 '+parsed.message); onlineSound('error');
    return false;
  }
  if(!chatIsAvailable()){
    toast('💬 Chat geht nur in einer Lobby oder im Online-Spiel.');
    onlineSound('error'); return false;
  }
  const name=onlineMyName();
  if(parsed.kind==='tts'){
    addChatMessage({name,text:parsed.text,me:true,tts:true});
    onlineSound('chat-tts');
    const connected=onlineSession?.state()==='connected';
    await sendDeviceTts(parsed.text);
    // /t spricht bei allen Verbundenen, auch beim Sender.
    if(connected) enqueueDeviceTts({id:null,text:parsed.text,
      who:name+' (KI-Stimme)'});
    return true;
  }
  const sent=onlineSession?.send({type:'chat',name,
    text:parsed.text,at:Date.now()},true);
  addChatMessage({name,text:parsed.text,me:true,tts:false});
  onlineSound('chat-send');
  if(!sent) toast('💬 Nachricht steht hier, Mitspieler ist '+
    'noch nicht verbunden.');
  return true;
}
// Feed per Touch antippen oeffnet den Chat (Leon online-41).
$('chatFeed')?.addEventListener('click',e=>{
  e.preventDefault(); e.stopPropagation(); openChat();
});
$('chatToggle')?.addEventListener('click',e=>{
  e.preventDefault(); e.stopPropagation();
  chatOpen?closeChat():openChat();
});
$('chatClose')?.addEventListener('click',e=>{
  e.preventDefault(); e.stopPropagation(); closeChat();
});
$('chatForm')?.addEventListener('submit',async e=>{
  e.preventDefault(); e.stopPropagation();
  const input=$('chatInput'); if(!input) return;
  const raw=input.value;
  if(await submitChat(raw)){
    input.value='';
    // Nach dem Abschicken fadet der Chat aus (Leon
    // online-41), nur das kleine T bleibt neben Pause.
    closeChat(false,true);
  }else input.focus({preventScroll:true});
});
// Belegte Chat-Taste (Standard T, Knopfbelegung) oeffnet,
// Esc schliesst, Chat-Taste bei leerem Feld schliesst.
// Capture + Stop: Waehrend Tippen loest keine Taste Spiel-,
// Menue-, Pause- oder Foto-Aktionen aus (Space inklusive).
const chatKeyBound=code=>{
  try{
    const b=loadBindings();
    return b.key.some(p=>(p.Chat||[]).includes(code));
  }catch{ return code==='KeyT'; }
};
document.addEventListener('keydown',e=>{
  const target=e.target;
  const editable=target&&(['INPUT','TEXTAREA','SELECT']
    .includes(target.tagName)||target.isContentEditable);
  if(chatOpen){
    if(e.code==='Escape'){
      e.preventDefault(); e.stopPropagation();
      e.stopImmediatePropagation(); closeChat(); return;
    }
    if(chatKeyBound(e.code)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
       !$('chatInput')?.value){
      e.preventDefault(); e.stopPropagation();
      e.stopImmediatePropagation(); closeChat(); return;
    }
    // Eingabe selbst darf ans Textfeld, aber nie ans Spiel.
    e.stopPropagation(); e.stopImmediatePropagation();
    return;
  }
  if(!chatKeyBound(e.code)||e.ctrlKey||e.metaKey||e.altKey||
     e.repeat||editable||window.__snrBindingCapture) return;
  if(!chatIsAvailable()) return;
  e.preventDefault(); e.stopPropagation();
  e.stopImmediatePropagation(); openChat();
},true);
window.__snrChat={open:openChat,close:closeChat,
  submit:submitChat,available:chatIsAvailable,feed:renderChatFeed,
  applyHud:applyChatHud,
  get openState(){return chatOpen;},
  get messages(){return [...chatMessages];}};
const onlineMyChar=()=>selection.characters[0];
function onlineHostConfig(){
  return { course:selection.course,
    spritesToWin:selection.starsToWin,
    roundsToWin:selection.roundsToWin, lives:selection.lives,
    coinCount:selection.coinCount, enemyCount:selection.enemyCount,
    enemyLevel:selection.enemyLevel,
    portalPairCount:selection.portalPairCount,
    rouletteRate:selection.rouletteRate,
    customMoves:selection.customMoves,
    mapPreviewMode:selection.mapPreviewMode, floorOff:selection.floorOff,
    customMap:selection.customMap,
    itemRules:selection.itemRules,
    startPercent:selection.startPercent,
    seed:Math.floor(Math.random()*1e9)+1 };
}
function syncOnlineHostConfig(){
  // Host aendert Spieleinstellungen (z. B. Portalpaare) in
  // der Lobby/im Hintergrund: Gast sieht sofort denselben
  // Stand, Start nutzt ohnehin onlineHostConfig().
  if(onlineRole==='host'&&onlineSession&&!onlineMatchRunning){
    onlineSession.send({type:'config',config:onlineHostConfig()});
    renderOnlineLobby();
  }
}
function onlineSettingsText(cfg){
  if(!cfg) return '';
  return `Spieleinstellungen vom Host: ${cfg.course} · ${cfg.spritesToWin} Sprites · `+
    `${cfg.roundsToWin} Rundensiege · `+
    `${cfg.lives>=100?'∞':cfg.lives} Leben · `+
    `${cfg.startPercent<=0?'ohne % (1 Treffer)':cfg.startPercent+' % Start'} · `+
    `${cfg.enemyCount} Gegner (Stufe ${cfg.enemyLevel ?? 4}) · ${cfg.coinCount} Münzen · `+
    `${(cfg.portalPairCount ?? 0)===0?'Portale aus':(cfg.portalPairCount ?? 0)+' Portalpaare'}`;
}
function onlineVisibilityEntry(){
  return ONLINE_VISIBILITIES.find(v=>v[0]===onlineVisibility)
    ||ONLINE_VISIBILITIES[0];
}
// Spieler in der Lobby (Leon online-41): Lobby-Karte antippen
// oeffnet Freund-Aktionen; dieselben Spieler stehen in
// Einstellungen -> Spieler in der Lobby, auch aus Pause im Spiel.
function currentLobbyPlayers(){
  const isHost=onlineRole==='host';
  const matchNames=onlineMatchInfo?.names||[];
  const matchChars=onlineMatchInfo?.chars||[];
  return [0,1,2,3].map(i=>{
    const me=(isHost&&i===0)||(!isHost&&i===1);
    if(me) return {slot:i,name:matchNames[i]||onlineMyName(),
      charId:matchChars[i]||onlineMyChar(),
      ready:onlineLocalReady,me:true,present:true,
      friendCode:typeof ownFriendCode!=='undefined'
        ?ownFriendCode:null,
      inGame:onlineMatchRunning&&onlineInMatch,
      role:isHost?'Host':'Gast'};
    if(i<2&&onlineRemote) return {slot:i,
      name:matchNames[i]||onlineRemote.name,
      charId:matchChars[i]||onlineRemote.charId,
      ready:!!onlineRemote.ready,me:false,present:true,
      friendCode:onlineRemote.friendCode||null,
      inGame:onlineMatchRunning&&!onlineRemoteLobbyOnly,
      role:isHost?'Gast':'Host'};
    return {slot:i,name:'Warten auf Spieler …',charId:null,
      ready:false,me:false,present:false,friendCode:null,
      role:i<2?(isHost?'Gast':'Host'):'Spot frei'};
  });
}
function lobbyRelationOf(pl){
  if(!pl?.present) return 'empty';
  if(pl.me) return 'self';
  return lobbyPlayerRelation({
    ownCode:typeof ownFriendCode!=='undefined'?ownFriendCode:null,
    code:pl.friendCode,friends:store.get('friends',[]),
    blocked:typeof blockedFriends==='function'
      ?blockedFriends():store.get('blockedFriends',[])});
}
function lobbyRelationText(pl,context='lobby'){
  switch(lobbyRelationOf(pl)){
    case 'self': return '⭐ Das bist du';
    case 'friend': return '⭐ Freund';
    case 'blocked': return '🚫 Blockiert';
    case 'stranger': return context==='settings'
        ?'Noch kein Freund':'👆 Antippen: Freund / Blockieren';
    case 'unknown': return '⏳ Freundescode noch nicht da';
    default: return '';
  }
}
function applyLobbyFriendAction(pl,action){
  if(!pl?.present||pl.me) return false;
  const result=lobbyFriendAction({action,name:pl.name,
    code:pl.friendCode,
    ownCode:typeof ownFriendCode!=='undefined'?ownFriendCode:null,
    friends:store.get('friends',[]),
    blocked:typeof blockedFriends==='function'
      ?blockedFriends():store.get('blockedFriends',[]),
    requests:typeof friendRequests==='function'
      ?friendRequests():store.get('friendRequests',[])});
  if(!result.ok){
    onlineSound('error');
    toast('⚠️ Freundescode fehlt noch – beide bitte '+
      'auf die neue Version aktualisieren',4200);
    return false;
  }
  store.set('friends',result.friends);
  store.set('blockedFriends',result.blocked);
  store.set('friendRequests',result.requests);
  if(typeof selectedFriend!=='undefined'&&selectedFriend&&
     action!=='add'&&
     selectedFriend.code===normalizeFriendCode(pl.friendCode)){
    selectedFriend=null;
    $('friendActions')?.classList.add('hidden');
  }
  onlineSound(action==='add'?'friend-add'
    :action==='remove'?'friend-remove'
    :action==='block'?'friend-block':'friend-unblock');
  toast(action==='add'?`⭐ ${pl.name} als Freund hinzugefügt`
    :action==='remove'?`✕ ${pl.name} als Freund entfernt`
    :action==='block'?`🚫 ${pl.name} blockiert`
    :`✓ Blockierung von ${pl.name} aufgehoben`,3400);
  if(typeof renderFriends==='function') renderFriends();
  renderOnlineLobby();
  if(screen==='lobbyPlayers') renderLobbyPlayersSettings();
  return true;
}
function renderLobbyPlayerActions(players=currentLobbyPlayers()){
  const box=$('lobbyPlayerActions'); if(!box) return;
  const pl=players.find(x=>x.slot===selectedLobbyPlayerSlot);
  if(!pl?.present||pl.me){
    selectedLobbyPlayerSlot=null;
    box.classList.add('hidden'); return;
  }
  const rel=lobbyRelationOf(pl);
  box.classList.remove('hidden');
  if($('lobbyPlayerActionsName'))
    $('lobbyPlayerActionsName').textContent=
      `P${pl.slot+1} · ${pl.name} · ${charName(pl.charId)}`;
  if($('lobbyPlayerActionsStatus'))
    $('lobbyPlayerActionsStatus').textContent=
      rel==='friend'?'⭐ Schon dein Freund'
      :rel==='blocked'?'🚫 Bei dir blockiert'
      :rel==='unknown'
        ?'⏳ Freundescode noch nicht empfangen – beide Version aktualisieren'
      :'Noch kein Freund';
  const wire=(id,action,show)=>{
    const btn=$(id); if(!btn) return;
    btn.classList.toggle('hidden',!show);
    btn.disabled=rel==='unknown';
    btn.dataset.customSound='true';
    btn.onclick=()=>applyLobbyFriendAction(pl,action);
  };
  wire('lobbyFriendAdd','add',rel==='stranger'||rel==='unknown');
  wire('lobbyFriendRemove','remove',rel==='friend');
  wire('lobbyFriendBlock','block',rel!=='blocked');
  wire('lobbyFriendUnblock','unblock',rel==='blocked');
  const close=$('lobbyPlayerActionsClose');
  if(close){ close.dataset.customSound='true';
    close.onclick=()=>{ selectedLobbyPlayerSlot=null;
      onlineSound('leave'); renderLobbyPlayerActions(players); }; }
}
function renderLobbyPlayersSettings(){
  const list=$('lobbyPlayersList'); if(!list) return;
  const players=currentLobbyPlayers();
  const connected=!!onlineSession&&
    ['waiting','connected','connecting'].includes(
      onlineSession.state());
  if($('lobbyPlayersSummary'))
    $('lobbyPlayersSummary').textContent=connected
      ?(onlineMatchRunning
        ?'Alle Lobby-Spieler – auch im Spiel.'
        :'Alle Lobby-Spieler.')
      :'Keine Lobby verbunden. Sobald du in einer Lobby bist, stehen hier alle Spieler.';
  list.innerHTML='';
  for(const pl of players){
    const card=document.createElement('div');
    const rel=lobbyRelationOf(pl);
    card.className='online-player lobby-player-card'+
      (pl.ready?' ready':'')+(pl.inGame?' in-game':'')+
      (pl.present?'':' waiting')+
      (rel==='friend'?' is-friend':'')+
      (rel==='blocked'?' is-blocked':'');
    if(pl.present) card.appendChild(
      portraitCanvas(pl.charId,90,126,pl.slot));
    else{
      const ph=document.createElement('div');
      ph.className='op-waiting'; ph.textContent='⏳';
      card.appendChild(ph);
    }
    const nm=document.createElement('div'); nm.className='op-name';
    nm.textContent=pl.present
      ?`P${pl.slot+1} · ${pl.name}${pl.me?' (Du)':''} · ${pl.role}`+
        (pl.inGame?' · 🎮 im Spiel'
          :pl.ready?' ✓ bereit':' · verbunden')
      :`P${pl.slot+1} · ${pl.name}`;
    const ch=document.createElement('div'); ch.className='op-char';
    ch.textContent=pl.present?charName(pl.charId)
      :pl.slot<2?'Platz frei':'Spot frei';
    const st=document.createElement('div');
    st.className='op-relation';
    st.textContent=connected?lobbyRelationText(pl,'settings')
      :(pl.me?'⭐ Das bist du':'');
    card.append(nm,ch,st);
    if(connected&&pl.present&&!pl.me){
      const row=document.createElement('div');
      row.className='lobby-player-action-row';
      const mk=(label,action,cls='')=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.className='menu-item menu-bar lobby-player-action '+cls;
        btn.textContent=label;
        btn.disabled=rel==='unknown';
        btn.dataset.customSound='true';
        btn.addEventListener('click',()=>
          applyLobbyFriendAction(pl,action));
        row.appendChild(btn);
      };
      if(rel==='friend') mk('✕ Als Freund entfernen','remove');
      else if(rel!=='blocked')
        mk('⭐ Als Freund hinzufügen','add','primary');
      if(rel==='blocked') mk('✓ Blockierung aufheben','unblock');
      else mk('🚫 Blockieren','block');
      card.appendChild(row);
    }
    list.appendChild(card);
  }
}
function renderOnlineLobby(){
  const lobby=$('onlineLobby'); if(!lobby) return;
  const state=onlineSession?.state();
  const connected=state==='connected';
  const waiting=state==='waiting'||state==='connecting';
  lobby.classList.remove('hidden');
  const code=onlineSession?.code();
  if($('onlineRoomCode')) $('onlineRoomCode').textContent=code||'––––––';
  const vis=onlineVisibilityEntry();
  if($('onlineRoomVisibility'))
    $('onlineRoomVisibility').textContent='Sichtbarkeit: '+
      vis[1].replace('👁️ ','');
  if($('onlineRoomVisibilityLabel'))
    $('onlineRoomVisibilityLabel').textContent=vis[1];
  if($('onlineRoomState'))
    $('onlineRoomState').textContent=onlineLobbyOnly
      ?'🏠 Du nur in der Lobby · Spiel läuft weiter – '+
       'Bereit = Reconnect · Code bleibt erreichbar'
      :onlineMatchRunning
      ?'🎮 Spiel läuft · Lobby per Code erreichbar – '+
       'freier Platz kann jederzeit nachjoinen'
      :connected
      ?'✅ 2 Spieler verbunden · 4 Spots'
      :waiting?'⏳ Warten auf Spieler … · 1/4 Spots belegt'
      :state==='error'?'⚠️ Verbindung fehlgeschlagen – erneut versuchen'
      :'Nicht verbunden';
  const isHost=onlineRole==='host';
  $('onlineRoomInvite')?.classList.toggle('hidden',!isHost||!code);
  $('onlineRoomVisibilityBtn')?.classList.toggle('hidden',!isHost);
  $('onlineRoomQr')?.classList.toggle('hidden',!isHost||!code||connected);
  if(isHost&&code&&!connected){
    const link=buildInviteLink(location.href,code);
    if(link) drawQr($('onlineRoomQr'),link);
  }
  $('onlineRoomRetry')?.classList.toggle('hidden',
    !(state==='error'&&onlineRole&&code));
  const cfg=isHost?onlineHostConfig():onlineConfig;
  if($('onlineLobbyInfo')) $('onlineLobbyInfo').textContent=connected
    ?`Verbunden mit ${onlineRemote?.name||'Mitspieler'} · `+
      (isHost?'Du bist Host (P1).':'Du bist Gast (P2).')+
      (onlineSession.pingMs()!=null
        ?` Ping ${onlineSession.pingMs()} ms.`:'')
    :isHost?'Teile Code, Link oder QR. Sobald jemand beitritt, '+
      'erscheint er hier in der Raum-Tabelle.'
    :'Verbinde mit dem Raum …';
  const remoteIdx=isHost?1:0;
  // Vier Spots P1-P4 (Leon). Netzwerkseitig verbunden sind
  // aktuell Host+Gast (P1/P2); P3/P4 ehrlich freie Spots.
  const players=currentLobbyPlayers();
  const now=Date.now();
  players.forEach((pl,i)=>{
    const el=$('onlinePlayer'+i); if(!el) return;
    el.innerHTML='';
    const speaking=pl.present&&(pl.me
      ?now<voiceSpeaking.meUntil:now<voiceSpeaking.remoteUntil);
    const rel=lobbyRelationOf(pl);
    const tappable=pl.present&&!pl.me;
    el.className='online-player'+(pl.ready?' ready':'')+
      (pl.inGame?' in-game':'')+
      (speaking?' speaking':'')+
      (pl.present?'':' waiting')+
      (tappable?' tappable':'')+
      (selectedLobbyPlayerSlot===i?' player-selected':'')+
      (rel==='friend'?' is-friend':'')+
      (rel==='blocked'?' is-blocked':'')+
      (i===remoteIdx&&onlineJoinAnimAt&&now-onlineJoinAnimAt<1400
        ?' join-pop':'')+
      (i===remoteIdx&&onlineLeaveAnimAt&&now-onlineLeaveAnimAt<900
        ?' leave-fade':'');
    el.dataset.slot=String(i);
    el.dataset.relation=rel;
    if(tappable){
      el.setAttribute('role','button');
      el.setAttribute('tabindex','0');
      el.setAttribute('aria-label',
        `${pl.name} antippen: Freund hinzufügen, entfernen oder blockieren`);
      el.title='Antippen: Freund hinzufügen / entfernen / blockieren';
      const open=()=>{
        selectedLobbyPlayerSlot=
          selectedLobbyPlayerSlot===i?null:i;
        onlineSound(selectedLobbyPlayerSlot===null
          ?'leave':'connect');
        renderOnlineLobby();
        if(selectedLobbyPlayerSlot!==null)
          requestAnimationFrame(()=>
            $('lobbyPlayerActions')?.scrollIntoView(
              {behavior:'smooth',block:'nearest'}));
      };
      el.onclick=open;
      el.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){
          e.preventDefault(); open();
        }
      };
    }else{
      el.removeAttribute('role');
      el.removeAttribute('tabindex');
      el.removeAttribute('aria-label');
      el.removeAttribute('title');
      el.onclick=null; el.onkeydown=null;
    }
    if(pl.present) el.appendChild(portraitCanvas(pl.charId,90,126,i));
    else{
      const ph=document.createElement('div');
      ph.className='op-waiting'; ph.textContent='⏳';
      el.appendChild(ph);
    }
    const nm=document.createElement('div'); nm.className='op-name';
    nm.textContent=pl.present
      ?`P${i+1} · ${pl.name}${pl.me?' (Du)':''} · ${pl.role}`+
        ((pl.me?voiceSpeaking.meAi:voiceSpeaking.remoteAi)&&speaking
          ?' (KI-Stimme)':'')+
        ((pl.me?(typeof voiceMuted!=='undefined'&&voiceMuted)
          :onlineRemoteMuted)?' 🔇':'')+
        (pl.inGame?' · 🎮 im Spiel'
          :pl.ready?' ✓ bereit':' · verbunden')
      :`P${i+1} · ${pl.name}`;
    const ch=document.createElement('div'); ch.className='op-char';
    ch.textContent=pl.present?charName(pl.charId)
      :i<2?'Platz frei – Code, Link oder QR teilen':'Spot frei';
    const st=document.createElement('div');
    st.className='op-relation';
    st.textContent=pl.present?lobbyRelationText(pl):'';
    el.append(nm,ch,st);
  });
  renderLobbyPlayerActions(players);
  if($('onlineMapName'))
    $('onlineMapName').textContent=cfg?.course||selection.course;
  const mapRow=$('onlineMapRow');
  if(mapRow) mapRow.style.opacity=isHost?'1':'.55';
  if($('onlineSettingsInfo'))
    $('onlineSettingsInfo').textContent=onlineSettingsText(cfg);
  if($('onlineReady')){
    $('onlineReady').textContent=onlineLobbyOnly&&
        onlineMatchRunning
      ?(onlineReconnectPending?'🔄 Reconnect läuft …'
        :'▶ Bereit – wieder ins Spiel')
      :onlineLocalReady
      ?'✓ Bereit (tippen = nicht bereit)':'✓ Bereit';
    $('onlineReady').disabled=!connected;
  }
  // Mikrofon einstellen (Leon-Ausnahme): erst nach Beitritt/
  // Verbindung in der Lobby, oeffnet Audio ohne Lobby zu verlassen.
  $('onlineVoiceAudio')?.classList.toggle('hidden',!connected);
  $('onlineVoiceMute')?.classList.toggle('hidden',!connected);
  const start=$('onlineStart');
  if(start){
    // Host startet jederzeit mit allen Bereiten (Leon
    // online-41): Nicht-Bereite werden NICHT gekickt, sie
    // bleiben nur in der Lobby und joinen per Bereit nach.
    const remoteReady=connected&&!!onlineRemote?.ready&&
      !onlineRemoteLobbyOnlyPreStart;
    start.classList.toggle('hidden',!isHost||onlineMatchRunning);
    start.disabled=!(connected||waiting);
    start.textContent=remoteReady?'▶ Start Game?'
      :connected?'▶ Start mit Bereiten (Rest bleibt Lobby)'
      :'▶ Start – Code bleibt zum Nachjoinen offen';
  }
}
function onlineSendHello(){
  onlineSession?.send({type:'hello',name:onlineMyName(),
    charId:onlineMyChar(),ready:onlineLocalReady,
    friendCode:typeof ownFriendCode!=='undefined'
      ?ownFriendCode:null,
    muted:typeof voiceMuted!=='undefined'&&voiceMuted,
    clientId:onlineClientId,version:'online-202'});
  if(onlineRole==='host')
    onlineSession?.send({type:'config',config:onlineHostConfig()});
}
window.__snrVoiceHud=()=>{
  const now=Date.now();
  const me=onlineLocalPlayerIdx, other=1-me;
  const out={speaking:[false,false],muted:[false,false],
    level:[0,0],ai:[false,false]};
  out.speaking[me]=now<voiceSpeaking.meUntil;
  out.speaking[other]=now<voiceSpeaking.remoteUntil;
  out.level[me]=out.speaking[me]?voiceSpeaking.meLevel:0;
  out.level[other]=out.speaking[other]
    ?voiceSpeaking.remoteLevel:0;
  out.ai[me]=out.speaking[me]&&voiceSpeaking.meAi;
  out.ai[other]=out.speaking[other]&&voiceSpeaking.remoteAi;
  out.muted[me]=typeof voiceMuted!=='undefined'&&!!voiceMuted;
  out.muted[other]=!!onlineRemoteMuted;
  return out;
};
function startOnlineMatch(cfg,chars,names,localPlayer,opts={}){
  onlineLocalPlayerIdx=localPlayer||0;
  // Online-Config kann von der lokalen Auswahl abweichen:
  // Atlas/BG der echten Match-Map/-Charaktere vorladen.
  preloadSelectionAssets(cfg.course, chars);
  // Host-Start zieht alle ins Online-Spiel, laufendes
  // Offline/Bot-Spiel wird abgebrochen (Leon online-41).
  toast('▶ Online-Spiel startet',2600);
  onlineInMatch=true; onlineLocalPaused=false;
  onlineMatchRunning=true; onlineLobbyOnly=false;
  onlineReconnectPending=false;
  onlineRemoteLobbyOnly=!!opts.absentRemote;
  onlineMatchInfo={cfg,chars,names,localPlayer};
  if(!opts.snapshot) onlineStoredSnapshot=null;
  onlineEpoch=opts.snapshot?(opts.snapshot.epoch|0):0;
  onlineInputHistory=[];
  onlineLastPacketFrame=-99; onlineLastSentMask=null;
  onlineRemotePaused=false;
  versus='online'; flow=false;
  showScreen(null);
  $('startBar')?.classList.add('hidden');
  window.__snr2?.startOnline({ localPlayer, names,
    delay:Math.max(12,Math.min(48,
      Math.round(cfg.delayFrames)||18)),
    options:{ map:cfg.course,
      randomMap:isRandomMapChoice(cfg.course),
      spritesToWin:cfg.spritesToWin,
      roundsToWin:cfg.roundsToWin, lives:cfg.lives,
      coinCount:cfg.coinCount, enemyCount:cfg.enemyCount,
      enemyLevel:cfg.enemyLevel, portalPairCount:cfg.portalPairCount,
      rouletteRate:cfg.rouletteRate, customMoves:cfg.customMoves,
      mapPreviewMode:cfg.mapPreviewMode, floorOff:cfg.floorOff,
      customMap:cfg.customMap, itemRules:cfg.itemRules,
      startPercent:cfg.startPercent, seed:cfg.seed,
      characters:chars, sound:selection.sound,
      sfxVolume:selection.sfxVolume,
      voiceVolume:selection.voiceVolume },
    // online-41: Inputs mit Redundanz-Fenster statt einzeln,
    // ein verlorenes Broker-Paket heilt sich selbst.
    sendInput:(f,m)=>{
      onlineInputHistory[f]=m;
      // online-202: Paket sofort bei Maskenwechsel (Tasten-
      // druck wartet nicht bis zu 25 ms auf die Kadenz),
      // fruehestens alle 2 Frames gegen Mash-Spam.
      const changed=m!==onlineLastSentMask;
      if(f%INPUT_PACKET_EVERY===0||
          (changed&&f-onlineLastPacketFrame>=2)){
        onlineLastPacketFrame=f; onlineLastSentMask=m;
        const pkt=inputPacketMessage(onlineInputHistory,f);
        pkt.e=onlineEpoch;
        // Kompakt nur, wenn Gegenueber online-41+ spricht;
        // Alt-Client bekommt ms[] (online-41).
        if(supportsCompactInput(onlineRemote?.version))
          delete pkt.ms;
        onlineSession?.send(pkt,true); // urgent: kein Flush-Warten
      }
    },
    sendChecksum:(f,sum)=>onlineSession?.send({type:'hash',f,sum}),
    onWaiting:waiting=>{
      if(waiting) toast('⏳ Warte auf Mitspieler …');
      else onlineStallCount=0;
    },
    onDelayIncrease:delay=>toast(
      '📶 Verbindung wackelt – Puffer erhöht ('+
      Math.round(delay*1000/120)+' ms)',2600),
    onStall:frame=>{
      // Eskalation statt Endlos-Hang (Leon online-41, >50 s):
      // Resync -> Snapshot -> Hello+Snapshot -> solo weiter
      // spielen (away) und weiter Snapshot anfordern. Snapshot
      // heilt Epoche/Zustand, sobald er ankommt.
      onlineStallCount++;
      if(onlineStallCount===1){
        toast('⏳ Warte auf Mitspieler … synchronisiere neu');
        onlineSession?.send({type:'resync',from:frame,
          epoch:onlineEpoch},true);
      }else if(onlineStallCount===2||onlineStallCount===3){
        // Erst Resync wiederholen (online-41): Snapshot ist
        // gross und wuerde Lag nur verstaerken.
        onlineSession?.send({type:'resync',from:frame,
          epoch:onlineEpoch},true);
      }else if(onlineStallCount===4){
        toast('🔄 Synchronisiere neu – Snapshot wird geholt');
        if(onlineRole==='host') sendOnlineSnapshot();
        else onlineSession?.send({type:'snapshot-request',
          epoch:onlineEpoch},true);
      }else if(onlineStallCount===5){
        onlineSendHello();
        if(onlineRole==='host') sendOnlineSnapshot();
        else onlineSession?.send({type:'snapshot-request',
          epoch:onlineEpoch},true);
      }else{
        if(!onlineRemoteLobbyOnly){
          onlineRemoteLobbyOnly=true;
          window.__snr2?.setOnlineAbsentRemote?.(true);
          toast('🎮 Verbindung hängt – du spielst weiter, '+
            'Synchronisation läuft im Hintergrund',3600);
        }
        if(onlineStallCount%4===0){
          if(onlineRole==='host') sendOnlineSnapshot();
          else onlineSession?.send({type:'snapshot-request',
            epoch:onlineEpoch},true);
        }
      }
    },
    onDesync:frame=>{
      // Recoverable Desync (Leon): Match NICHT stoppen, kein
      // Lobby-Rauswurf. Host-Snapshot uebernehmen und weiter.
      if(Date.now()-onlineResyncAt<4000) return;
      onlineResyncAt=Date.now();
      onlineSound('error');
      toast('🔄 Synchronisiere neu – Match läuft weiter …',3200);
      setOnlineStatus('🔄 Desync erkannt, synchronisiere neu '+
        '(Frame '+frame+'). Match läuft weiter.');
      if(onlineRole==='host') sendOnlineSnapshot();
      else onlineSession?.send({type:'snapshot-request'},true);
    },
  });
  if(opts.snapshot?.state){
    window.__snr2?.applyOnlineSnapshot?.(opts.snapshot,
      onlineEpoch);
    if(opts.absentRemote)
      window.__snr2?.setOnlineAbsentRemote?.(true);
  }
  // Inputs, die vor dem Start-Signal ankamen, jetzt anwenden.
  for(const msg of onlinePendingRemote)
    applyInputMessage(msg,(f,m)=>
      window.__snr2?.onlineRemoteInput(f,m));
  onlinePendingRemote=[];
  const mapId=window.__snr2?.state?.mapId ||
    MAPS.find(mp=>mp.name===cfg.course)?.id;
  // Late-Join per Snapshot laeuft schon: Musik sofort hart an.
  // Normaler Start: still bis exakt Start!/Bing.
  if(opts.snapshot?.state) setMusic(themeForCourse(mapId||'menu'));
  else waitForGameMusic(themeForCourse(mapId||'menu'));
}
// Host nur in der Lobby (Option 2, Leon online-41): Ist der
// Gast bereit, startet das Spiel OHNE den Host. Der Host
// bleibt im Hauptmenue/Offline und joint spaeter manuell per
// Bereit (Reconnect + Counter). Kein Auto-Pull.
function maybeStartWithoutHost(){
  if(onlineRole!=='host'||!onlineLobbyOnlyPreStart||
     onlineMatchRunning||!onlineRemote?.ready) return false;
  const cfg=onlineHostConfig();
  cfg.delayFrames=adaptiveDelayFrames(
    onlineSession.pingMs(),onlineSession.jitterMs?.());
  const chars=[onlineMyChar(),onlineRemote.charId];
  const names=[onlineMyName(),onlineRemote.name];
  onlineSession?.send({type:'start',config:cfg,chars,names,
    absentHost:true,absentGuest:false},true);
  onlineMatchRunning=true; onlineLobbyOnly=true;
  onlineInMatch=false; onlineLocalReady=false;
  onlineRemoteLobbyOnly=false;
  onlineMatchInfo={cfg,chars,names,localPlayer:0};
  renderOnlineLobby();
  toast('🎮 Spiel läuft ohne dich – beitreten jederzeit: '+
    'Lobby antippen, dann Bereit',4200);
  return true;
}
function sendOnlineSnapshot(reconnectIdx=null,extra={}){
  const snap=window.__snr2?.onlineSnapshot?.();
  if(!snap) return false;
  onlineEpoch++;
  sendOnlineSnapshotMessage({type:'snapshot',epoch:onlineEpoch,
    state:snap.state,reconnect:reconnectIdx,...extra,
    cfg:onlineMatchInfo?.cfg,chars:onlineMatchInfo?.chars,
    names:onlineMatchInfo?.names});
  window.__snr2?.resetOnlineEpoch?.(onlineEpoch);
  onlineInputHistory=[]; onlinePendingRemote=[];
  if(reconnectIdx==null)
    toast('✅ Synchronisiert – weiter geht es',2600);
  return true;
}
// Nur in der Lobby bleiben (Leon online-41): Session/Voice
// bleiben, Match laeuft beim Mitspieler ohne Pause weiter,
// eigener Character steht away mit Zustand/Score/Prozenten.
function goLobbyOnly(){
  if(!onlineInMatch||!onlineMatchRunning){
    showScreen('onlineLobby'); renderOnlineLobby();
    toast('🏠 Du bist in der Lobby');
    return;
  }
  // Bin ich der Letzte im Spiel, bekommt der Wartende den
  // aktuellen Snapshot, damit er per Bereit reconnecten kann.
  const snap=onlineRemoteLobbyOnly
    ?window.__snr2?.onlineAwaySnapshot?.():null;
  sendOnlineSnapshotMessage({type:'to-lobby',
    snapshot:snap?.state||null,epoch:onlineEpoch,
    cfg:onlineMatchInfo?.cfg,chars:onlineMatchInfo?.chars,
    names:onlineMatchInfo?.names});
  onlineInMatch=false; onlineLobbyOnly=true;
  onlineLocalReady=false; onlineLocalPaused=false;
  onlineReconnectPending=false;
  window.__snr2?.stopOnline(); window.__snr2?.pause();
  // Option 2 (Leon online-41): zurueck ins Hauptmenue,
  // Offline/Bots moeglich, kein Auto-Pull. Manueller
  // Beitritt jederzeit: Lobby-Indikator -> Bereit.
  showScreen('main'); renderOnlineLobby();
  setOnlineStatus('🏠 Nur in der Lobby – Spiel läuft weiter. '+
    'Lobby antippen, dann Bereit = wieder ins Spiel.');
  toast('🏠 Nur Lobby – Hauptmenü ok, Beitreten: '+
    'Lobby antippen, dann Bereit',4200);
}
// Reconnect per Bereit in der Lobby (Leon online-41).
function requestReconnect(){
  if(!onlineLobbyOnly||!onlineMatchRunning) return false;
  onlineSound('ready');
  if(!onlineRemoteLobbyOnly){
    // Mitspieler ist im Spiel: Snapshot + persoenlicher
    // Counter von ihm, Zustand/Score/Prozente bleiben.
    onlineReconnectPending=true;
    setTimeout(()=>{ if(onlineReconnectPending){
      onlineReconnectPending=false; renderOnlineLobby();
      toast('⏳ Keine Reconnect-Antwort – Mitspieler muss '+
        'die Seite neu laden (online-41)',4200);
    } },7000);
    onlineSession?.send({type:'reconnect-request'},true);
    toast('🔄 Reconnect angefragt …',2600);
    renderOnlineLobby();
    return true;
  }
  // Beide nur in der Lobby: aus gespeichertem Snapshot allein
  // wieder ins Spiel, Mitspieler bleibt Lobby (away).
  if(onlineStoredSnapshot?.state&&onlineMatchInfo){
    const state=JSON.parse(JSON.stringify(
      onlineStoredSnapshot.state));
    const me=onlineMatchInfo.localPlayer;
    const pl=state.players?.[me];
    if(pl){ pl.away=false; pl.reconnectT=2.1;
      pl.reconnectShown=3; pl.invuln=2.1; }
    state.reconnectPlayer=me;
    state.reconnectBeep=(state.reconnectBeep||0)+1;
    onlineSession?.send({type:'reconnect-solo'},true);
    startOnlineMatch(onlineMatchInfo.cfg,onlineMatchInfo.chars,
      onlineMatchInfo.names,me,
      {snapshot:{state,epoch:(onlineStoredSnapshot.epoch|0)+1},
       absentRemote:true});
    toast('🔄 Wieder im Spiel – Counter läuft',3000);
    return true;
  }
  toast('⏳ Warte auf Spielstand vom Mitspieler …');
  onlineSession?.send({type:'reconnect-request'},true);
  return true;
}
function onlineBackToLobby(msg){
  window.__snr2?.stopOnline(); window.__snr2?.pause();
  onlineInMatch=false; onlineLocalReady=false;
  onlineMatchRunning=false; onlineLobbyOnly=false;
  onlineRemoteLobbyOnly=false; onlineMatchInfo=null;
  onlineStoredSnapshot=null; onlineReconnectPending=false;
  onlineLocalPaused=false; onlineRemotePaused=false;
  if(onlineRemote) onlineRemote.ready=false;
  if(msg) setOnlineStatus(msg);
  showScreen('onlineLobby'); renderOnlineLobby();
}
function handleOnlineMessage(msg){
  // Fremder dritter Client (Code bei vollem 2P-Match): seine
  // Inputs/Chat/Leave duerfen das laufende Spiel nicht stoeren.
  if(msg.cid&&onlineRemoteClientId&&
     msg.cid!==onlineRemoteClientId&&
     msg.type!=='hello'&&msg.type!=='room-full') return;
  // Snapshot-Chunks (online-130) erst reassemblieren, dann
  // wie eine alte Einzel-Snapshot-Nachricht behandeln.
  // Unvollstaendige Assemblies verfallen per Timeout im
  // Reassembler; der naechste Snapshot/Snapshot-Request heilt.
  if(msg.type==='snapshot-chunk'){
    const full=onlineSnapshotReassembler.push(msg);
    if(full) handleOnlineMessage({...full,cid:msg.cid});
    return;
  }
  switch(msg.type){
    case 'room-full': {
      if(msg.to&&msg.to!==onlineClientId) break;
      onlineSound('error');
      setOnlineStatus('⚠️ '+(msg.message||
        'Lobby voll (aktuell 2 Spieler online).'));
      toast('⚠️ '+(msg.message||
        'Lobby voll – aktuell 2 Spieler online'),4200);
      showScreen('onlineJoin');
      break;
    }
    case 'hello': {
      const cid=typeof msg.clientId==='string'
        ?msg.clientId.slice(0,40):null;
      const isNewClient=!!cid&&cid!==onlineRemoteClientId;
      if(onlineRole==='host'&&onlineMatchRunning&&isNewClient&&
         onlineHadRemote&&!onlineRemoteLobbyOnly){
        onlineSession?.send({type:'room-full',to:cid,
          message:'Spiel läuft und beide Plätze sind besetzt '+
            '(aktuell 2 Spieler online).'},true);
        break;
      }
      if(onlineRole==='host'&&onlineMatchRunning&&
         onlineLobbyOnly&&isNewClient&&onlineHadRemote){
        onlineSession?.send({type:'room-full',to:cid,
          message:'Host-Platz ist reserviert – der Host kann '+
            'jederzeit per Bereit nachkommen.'},true);
        break;
      }
      const firstJoin=!onlineHadRemote;
      onlineRemote={name:String(msg.name||'Mitspieler').slice(0,24),
        charId:CHARACTERS.some(c=>c[0]===msg.charId)
          ?msg.charId:'leon', ready:!!msg.ready,
        friendCode:normalizeFriendCode(msg.friendCode),
        version:String(msg.version||'')};
      onlineRemoteMuted=!!msg.muted;
      if(cid) onlineRemoteClientId=cid;
      onlineHadRemote=true;
      if(firstJoin){ onlineJoinAnimAt=Date.now(); onlineSound('join'); }
      else onlineSound('connect');
      if(onlineRole==='host'&&onlineMatchRunning&&
         onlineInMatch&&onlineRemoteLobbyOnly&&isNewClient){
        // Code-Nachjoinen ins laufende Spiel (Leon online-41):
        // freier P2-Platz, Snapshot + persoenlicher Counter,
        // unverwundbar bis Counter-Ende, Score des Platzes bleibt.
        onlineRemote.ready=true;
        onlineRemoteLobbyOnly=false;
        onlineRemoteLobbyOnlyPreStart=false;
        if(onlineMatchInfo){
          onlineMatchInfo.names[1]=onlineRemote.name;
          onlineMatchInfo.chars[1]=onlineRemote.charId;
        }
        window.__snr2?.setOnlinePlayerIdentity?.(1,
          onlineRemote.name,onlineRemote.charId);
        window.__snr2?.setOnlineAbsentRemote?.(false);
        window.__snr2?.startReconnectCounter?.(1);
        onlineSendHello();
        sendOnlineSnapshot(1,{lateJoin:true,to:cid});
        onlineSound('join');
        toast('🔄 '+onlineRemote.name+
          ' ist per Code ins laufende Spiel gejoint',3600);
        renderOnlineLobby();
      }else if(!onlineInMatch){
        setOnlineStatus(`✅ Verbunden mit ${onlineRemote.name}. `+
          'Charakter wählen, dann Bereit drücken.');
        if(['online','onlineCreate','onlineJoin','onlineLobby']
            .includes(screen)||firstJoin&&screen!=='main'&&screen)
          showScreen('onlineLobby');
        else if(firstJoin)
          toast('✅ '+onlineRemote.name+' ist in der Lobby');
        renderOnlineLobby();
        maybeStartWithoutHost();
      }
      if(screen==='lobbyPlayers') renderLobbyPlayersSettings();
      break;
    }
    case 'config':
      if(onlineRole==='guest'&&msg.config){
        onlineConfig=msg.config; renderOnlineLobby();
      }
      break;
    case 'char':
      if(onlineRemote&&CHARACTERS.some(c=>c[0]===msg.charId)){
        onlineRemote.charId=msg.charId; renderOnlineLobby();
      }
      break;
    case 'ready':
      if(onlineRemote){
        onlineRemote.ready=!!msg.ready;
        if(msg.ready) onlineSound('ready');
        renderOnlineLobby();
        maybeStartWithoutHost();
      }
      break;
    case 'lobby-only-prestart':
      onlineRemoteLobbyOnlyPreStart=msg.active!==false;
      if(onlineRemoteLobbyOnlyPreStart){
        if(onlineRemote) onlineRemote.ready=false;
        toast('🏠 Mitspieler nur in der Lobby – Spiel kann '+
          'ohne ihn starten',3400);
      }
      renderOnlineLobby();
      break;
    case 'start':
      if(onlineRole==='guest'&&msg.config&&
         Array.isArray(msg.chars)&&Array.isArray(msg.names)){
        onlineConfig=msg.config;
        if(onlineLobbyOnlyPreStart||msg.absentGuest){
          // Nicht bereit beim Host-Start (Leon online-41):
          // kein Kick, nur Lobby, Bereit = jederzeit beitreten.
          // Option 2 (Leon online-41): NICHT ins Spiel
          // gezogen werden, aktueller Screen (Hauptmenue/
          // Offline-Spiel) bleibt. Beitritt nur manuell.
          onlineMatchRunning=true; onlineLobbyOnly=true;
          onlineInMatch=false; onlineLocalReady=false;
          onlineLobbyOnlyPreStart=false;
          onlineRemoteLobbyOnly=false;
          onlineMatchInfo={cfg:msg.config,chars:msg.chars,
            names:msg.names,localPlayer:1};
          renderOnlineLobby();
          toast('🎮 Spiel läuft ohne dich – nicht gekickt, '+
            'beitreten jederzeit: Lobby antippen, dann Bereit',4200);
        }else{
          // Option 1: Auto-Pull ins Online-Spiel (Leon).
          onlineBackgroundLobby=false;
          startOnlineMatch(msg.config,msg.chars,msg.names,1,
            {absentRemote:!!msg.absentHost});
          if(msg.absentHost){
            onlineRemoteLobbyOnly=true;
            window.__snr2?.setOnlineAbsentRemote?.(true);
          }
        }
      }
      break;
    case 'i':
      if(msg.e!==undefined&&msg.e!==onlineEpoch){
        // Epoche auseinander (Snapshot verloren): nicht ewig
        // Inputs verwerfen, sondern Snapshot heilt (online-41).
        if(Date.now()-onlineSnapReqAt>3000){
          onlineSnapReqAt=Date.now();
          if(msg.e>onlineEpoch)
            onlineSession?.send({type:'snapshot-request',
              epoch:onlineEpoch},true);
          else if(onlineInMatch) sendOnlineSnapshot();
        }
        break;
      }
      if(onlineInMatch)
        applyInputMessage(msg,(f,m)=>
          window.__snr2?.onlineRemoteInput(f,m));
      else if(onlinePendingRemote.length<600)
        onlinePendingRemote.push(msg);
      break;
    case 'chat': {
      const text=sanitizeChatText(msg.text);
      if(text){
        addChatMessage({name:String(msg.name||
          onlineRemote?.name||'Mitspieler').slice(0,24),
          text,me:false,tts:false},{notify:true});
        if(selection.showChatMessages!==false)
          onlineSound('chat-receive');
      }
      break;
    }
    case 'v':
      playVoiceChunk(msg);
      break;
    case 'tts':
      // online-41: /t ist nur Text, jedes Geraet spricht
      // lokal mit seiner Geraete-KI-Stimme. Kein Audio-
      // Kanal, kein Formant, kein Ersatzton.
      playTtsMessage(msg);
      break;
    case 'tts-audio':
      receiveTtsAudioChunk(msg);
      break;
    case 'tts-stop':
      stopTtsPlayback(true);
      break;
    case 'voice-state':
      onlineRemoteMuted=!!msg.muted;
      break;
    case 'transcript': {
      const text=sanitizeChatText(msg.text);
      if(text){
        lastRemoteTranscript=text;
        window.__snrLastTranscript=text;
        const name=String(msg.name||onlineRemote?.name||
          'Mitspieler').slice(0,24);
        // Mikrofon-Transkript im Chat anzeigen (Leon
        // online-41), Feed unten links statt Toast.
        addChatMessage({name,text,me:false,tts:false,
          transcript:true},{notify:true});
        const lag=msg.at?Math.max(0,Date.now()-msg.at):null;
        setVoiceStatus(chatMessageVisible(
          {transcript:true},selection)
          ?'🎙️ '+name+' sagt (Transkript'+
           (lag!=null?`, ~${(lag/1000).toFixed(1)} s verzögert`:'')+
           '): '+text
          :'🎙️ '+name+' spricht (Transkript ausgeblendet)');
        showVoiceIndicator('remote',0.8,false,1600);
      }
      break;
    }
    case 'vtest':
      playVoiceTestTone(true,msg.id);
      break;
    case 'voice-ack': {
      const what=msg.kind==='tts'?'KI-Stimme':'Testton';
      const heard=msg.result==='tts'||msg.result==='tone';
      const text=heard
        ?`✅ ${what} beim Mitspieler angekommen und abgespielt.`
        :msg.result==='fallback'||msg.result==='blocked'
          ?`⚠️ ${what}: Geräte-Stimme beim Mitspieler `+
            'blockiert – er muss einmal ins Spiel tippen '+
            'oder „KI-Stimme anhören“ drücken.'
          :msg.result==='muted'
            ?`🔇 ${what} angekommen, Mitspieler ist stumm `+
              'oder Stimmen-Lautstärke ist 0 %.'
            :msg.result==='tts-blocked'
            ?`🚫 ${what} beim Mitspieler blockiert `+
              '(Einstellungen → Audio).'
            :msg.result==='interrupted'
            ?`⏹ ${what} beim Mitspieler unterbrochen.`
            :`⚠️ ${what} angekommen, Audio beim Mitspieler `+
              'noch blockiert – er muss einmal ins Spiel tippen.';
      setVoiceStatus(text); toast(text,3200);
      break;
    }
    case 'snapshot-request':
      if(onlineInMatch) sendOnlineSnapshot();
      break;
    case 'to-lobby': {
      // Mitspieler nur noch in der Lobby (Leon online-41):
      // ohne Pause allein weiterspielen, er ist away.
      onlineRemoteLobbyOnly=true;
      if(onlineRemote) onlineRemote.ready=false;
      if(msg.cfg&&msg.chars&&msg.names)
        onlineMatchInfo={cfg:msg.cfg,chars:msg.chars,
          names:msg.names,localPlayer:onlineLocalPlayerIdx};
      if(onlineInMatch){
        onlineRemotePaused=false;
        window.__snr2?.setOnlineAbsentRemote?.(true);
        if(screen==='pause'){ showScreen(null);
          window.__snr2?.resume?.(); }
        onlineSound('leave');
        toast('🏠 Mitspieler nur in der Lobby – '+
          'du spielst ohne Pause weiter',3400);
      }else if(onlineLobbyOnly){
        if(msg.snapshot)
          onlineStoredSnapshot={state:msg.snapshot,
            epoch:msg.epoch|0};
        setOnlineStatus('🏠 Beide nur in der Lobby – '+
          'Bereit drücken = wieder ins Spiel.');
        toast('🏠 Beide in der Lobby – Bereit = Reconnect',3400);
      }
      renderOnlineLobby();
      break;
    }
    case 'reconnect-request': {
      const idx=1-onlineLocalPlayerIdx;
      if(onlineInMatch){
        // Rueckkehrer bekommt Snapshot (Zustand/Score/Prozente
        // erhalten) + persoenlichen Counter, unverwundbar bis
        // Counter-Ende; ich spiele ohne Pause weiter.
        onlineRemoteLobbyOnly=false;
        window.__snr2?.setOnlineAbsentRemote?.(false);
        window.__snr2?.startReconnectCounter?.(idx);
        onlineSound('join');
        toast('🔄 Mitspieler kommt zurück ins Spiel',3000);
        sendOnlineSnapshot(idx);
      }else if(onlineLobbyOnly&&onlineStoredSnapshot?.state){
        // Beide in Lobby, er will zuerst zurueck: gespeicherten
        // Spielstand mit Counter schicken, ich bleibe Lobby.
        const state=JSON.parse(JSON.stringify(
          onlineStoredSnapshot.state));
        const pl=state.players?.[idx];
        if(pl){ pl.away=false; pl.reconnectT=2.1;
          pl.reconnectShown=3; pl.invuln=2.1; }
        state.reconnectPlayer=idx;
        state.reconnectBeep=(state.reconnectBeep||0)+1;
        onlineEpoch=(onlineStoredSnapshot.epoch|0)+1;
        onlineRemoteLobbyOnly=false;
        sendOnlineSnapshotMessage({type:'snapshot',
          epoch:onlineEpoch,state,reconnect:idx,
          cfg:onlineMatchInfo?.cfg,chars:onlineMatchInfo?.chars,
          names:onlineMatchInfo?.names});
        renderOnlineLobby();
      }
      break;
    }
    case 'reconnect-solo':
      onlineRemoteLobbyOnly=false;
      onlineSound('join');
      toast('🎮 Mitspieler ist wieder im Spiel',3000);
      renderOnlineLobby();
      break;
    case 'snapshot': {
      if(msg.to&&msg.to!==onlineClientId) break;
      if(msg.lateJoin&&msg.state&&msg.cfg&&
         Array.isArray(msg.chars)&&Array.isArray(msg.names)){
        // Per Code ins laufende Spiel (Leon online-41).
        onlineSound('start');
        startOnlineMatch(msg.cfg,msg.chars,msg.names,1,
          {snapshot:msg});
        toast('🔄 Im laufenden Spiel – Counter läuft, '+
          'unverwundbar bis er endet',3400);
      }else if(onlineLobbyOnly&&msg.state&&
         msg.reconnect===onlineLocalPlayerIdx&&
         (onlineMatchInfo||msg.cfg)){
        // Reconnect: zurueck ins laufende Spiel, Counter
        // laeuft nur bei mir, andere ohne Pause weiter.
        const info=onlineMatchInfo||{cfg:msg.cfg,
          chars:msg.chars,names:msg.names,
          localPlayer:onlineLocalPlayerIdx};
        onlineSound('start');
        startOnlineMatch(info.cfg,info.chars,info.names,
          info.localPlayer,{snapshot:msg});
        toast('🔄 Wieder im Spiel – Counter läuft, '+
          'unverwundbar bis er endet',3400);
      }else if(onlineInMatch&&msg.state){
        onlineEpoch=msg.epoch|0;
        if(window.__snr2?.applyOnlineSnapshot?.(msg,onlineEpoch)){
          onlineStallCount=0; onlineRemoteLobbyOnly=false;
          onlineInputHistory=[]; onlinePendingRemote=[];
          toast('✅ Synchronisiert – weiter geht es',2600);
          setOnlineStatus('✅ Synchronisiert, Match läuft weiter.');
          if(screen==='pause'){ showScreen(null);
            window.__snr2?.resume?.(); }
        }else{
          onlineSession?.send({type:'snapshot-request',
            epoch:onlineEpoch},true);
        }
      }
      break;
    }
    case 'resync': {
      // Verlauf ab dort erneut senden; fehlt er (Epoche/Reset),
      // Snapshot statt leerer Antwort (online-41).
      const msgs=inputResyncMessages(onlineInputHistory,msg.from||0);
      if(!msgs.length||(msg.epoch!==undefined&&
          msg.epoch!==onlineEpoch)){
        if(onlineInMatch) sendOnlineSnapshot();
        break;
      }
      for(const pkt of msgs){
        pkt.e=onlineEpoch;
        onlineSession?.send(pkt,true);
      }
      break;
    }
    case 'hash':
      if(onlineInMatch)
        window.__snr2?.onlineRemoteChecksum(msg.f,msg.sum);
      break;
    case 'pause':
      onlineRemotePaused=true;
      if(onlineInMatch){
        window.__snr2?.pause();
        toast('⏸ Mitspieler pausiert');
        if(!screen) showScreen('pause');
      }
      break;
    case 'resume':
      onlineRemotePaused=false;
      if(onlineInMatch&&!onlineLocalPaused){
        toast('▶ Mitspieler weiter');
        showScreen(null); window.__snr2?.suppressPadJump?.();
        window.__snr2?.resume();
      }
      break;
    case 'leave-match':
      if(onlineInMatch||onlineLobbyOnly)
        onlineBackToLobby('Mitspieler hat Spiel und Lobby '+
          'verlassen.');
      break;
    case 'result-ok':
      if(onlineLobbyOnly)
        onlineBackToLobby('Match vorbei – zurück in der Lobby.');
      else toast('✓ Mitspieler ist zurück in der Lobby');
      break;
  }
}
function ensureOnlineSession(){
  if(onlineSession) return onlineSession;
  onlineSession=createOnlineSession({
    serverUrl:myServerUrl(),
    forceRelay:onlineForceRelay,
    onMessage:handleOnlineMessage,
    onCall:call=>handleVoiceCall(call),
    onStatus:(state,info)=>{
      const code=info.code||onlineSession?.code();
      if(state==='connecting'){
        setOnlineStep(onlineRole==='host'?'share':'join');
        setOnlineStatus(info.message||
          (info.step==='relay'
            ?'Verbinde über Fallback (WSS Port 443) …'
            :'Verbinde … (Fallback WSS Port 443)'),true);
      }else if(state==='waiting'){
        setOnlineStep('share');
        if($('onlineCodeBox'))
          $('onlineCodeBox').classList.remove('hidden');
        if($('onlineCode')) $('onlineCode').textContent=code;
        const link=buildInviteLink(location.href,code);
        if(link) drawQr($('onlineQr'),link);
        if($('onlineCodeHint')) $('onlineCodeHint').textContent=
          'Code, Link oder QR an den Mitspieler schicken. '+
          'Warte auf Mitspieler …';
        setOnlineStatus(`🏠 Raum ${code} offen. Warte auf `+
          'Mitspieler …',true);
        registerOnlineLobby(code);
        showScreen('onlineLobby'); renderOnlineLobby();
      }else if(state==='connected'){
        setOnlineStep('connected');
        onlineDirectory?.unregister();
        if(onlineInMatch){
          // Reconnect im Match: nicht in die Lobby werfen,
          // Inputs per Resync nachholen (online-41).
          toast('✅ Wieder verbunden – synchronisiere');
          onlineSession?.send({type:'resync',
            from:window.__snr2?.onlineSync?.lockstep?.frame()||0},true);
        }else{
          setOnlineStatus('✅ Verbunden! Charakter wählen, '+
            'dann Bereit drücken.');
          if(['online','onlineCreate','onlineJoin','onlineLobby']
              .includes(screen))
            showScreen('onlineLobby');
          onlineSendHello(); renderOnlineLobby();
          maybeStartVoiceCall();
        }
      }else if(state==='error'){
        setOnlineStep('create'); onlineSound('error');
        onlineDirectory?.unregister();
        const wasMatch=onlineInMatch;
        if(wasMatch){ window.__snr2?.stopOnline();
          window.__snr2?.pause(); onlineInMatch=false; }
        onlineRemote=null; onlineLocalReady=false; onlineHadRemote=false;
        selectedLobbyPlayerSlot=null;
        setOnlineStatus('⚠️ '+(info.message||'Verbindungsfehler.')+
          ' Schritt: '+(onlineSession.diagnostics().step||'-')+
          '. Erneut versuchen (gleicher Raum-Code) oder Diagnose kopieren.');
        if(onlineRole==='host') showScreen('onlineLobby');
        else if(wasMatch||onlineRole==='guest') showScreen('onlineJoin');
        renderOnlineLobby();
      }else if(state==='closed'){
        setOnlineStep('create');
        onlineDirectory?.unregister();
        const wasMatch=onlineInMatch;
        if(wasMatch){ window.__snr2?.stopOnline();
          window.__snr2?.pause(); onlineInMatch=false; }
        const hadRemote=!!onlineRemote;
        onlineLocalReady=false;
        if(hadRemote||wasMatch){
          onlineLeaveAnimAt=Date.now(); onlineSound('leave');
          setOnlineStatus(info.message||
            'Mitspieler hat den Raum verlassen. Warten auf Spieler …');
          showScreen('onlineLobby'); renderOnlineLobby();
          setTimeout(()=>{
            onlineRemote=null; onlineHadRemote=false;
  selectedLobbyPlayerSlot=null;
            if(onlineRole==='guest') showScreen('onlineJoin');
            renderOnlineLobby();
          },850);
        }else{
          onlineRemote=null; onlineHadRemote=false;
  selectedLobbyPlayerSlot=null;
          renderOnlineLobby();
        }
      }
    },
  });
  if(!onlineSession.__cidWrapped){
    const rawSend=onlineSession.send.bind(onlineSession);
    onlineSession.send=(msg,urgent)=>rawSend(
      msg&&typeof msg==='object'
        ?{...msg,cid:onlineClientId}:msg,urgent);
    onlineSession.__cidWrapped=true;
  }
  return onlineSession;
}
async function registerOnlineLobby(code){
  if(onlineVisibility!=='public'||!code) return;
  try{
    onlineDirectory=onlineDirectory||createDirectory(
      {serverUrl:myServerUrl(),ownerCode:myOwnerCode()});
    await onlineDirectory.start();
    const cfg=onlineHostConfig();
    await onlineDirectory.register({code,host:onlineMyName(),
      serverName:myServerName(),
      map:cfg.course,sprites:cfg.spritesToWin,lives:cfg.lives,
      rounds:cfg.roundsToWin,startPercent:cfg.startPercent,
      players:1,maxPlayers:4,friendCode:ownFriendCode});
  }catch{ /* Liste ist optional, Code geht immer */ }
}
function leaveOnline(toMain=false){
  onlineDirectory?.unregister();
  if(onlineInMatch||onlineLobbyOnly)
    onlineSession?.send({type:'leave-match'},true);
  window.__snr2?.stopOnline(); onlineInMatch=false;
  onlineMatchRunning=false; onlineLobbyOnly=false;
  onlineRemoteLobbyOnly=false; onlineMatchInfo=null;
  onlineStoredSnapshot=null; onlineReconnectPending=false;
  stopVoice();
  onlineSession?.close(); onlineSession=null;
  onlineRole=null; onlineRemote=null; onlineLocalReady=false;
  onlineHadRemote=false; onlineJoinAnimAt=0; onlineLeaveAnimAt=0;
  onlineConfig=null; onlineLocalPaused=false;
  onlineRemotePaused=false;
  $('onlineCodeBox')?.classList.add('hidden');
  $('onlineLobby')?.classList.add('hidden');
  setOnlineStep('create');
  setOnlineStatus('Nicht verbunden.');
  if(toMain) showScreen('main'); else renderOnlineLobby();
}
$('onlineHost')?.addEventListener('click',()=>{
  versus='online'; onlineRole='host'; onlineLocalReady=false;
  onlineRemote=null; onlineHadRemote=false;
  selectedLobbyPlayerSlot=null; preloadPeerJs();
  setOnlineStep('share');
  setOnlineStatus('Raum wird erstellt …',true);
  ensureOnlineSession().host();
});
$('onlineJoin')?.addEventListener('click',()=>{
  const code=normalizeRoomCode($('onlineJoinCode')?.value||'');
  if(!code){
    onlineSound('error');
    setOnlineStatus('⚠️ Code muss aus 6 Zeichen bestehen '+
      '(Buchstaben/Ziffern, ohne 0, 1, I, L, O).');
    return;
  }
  versus='online'; onlineRole='guest'; onlineLocalReady=false;
  onlineRemote=null; onlineHadRemote=false;
  selectedLobbyPlayerSlot=null; preloadPeerJs();
  setOnlineStep('join');
  setOnlineStatus(`Verbinde mit Raum ${code} …`,true);
  ensureOnlineSession().join(code);
});
$('onlineJoinCode')?.addEventListener('keydown',e=>{
  if(e.key==='Enter') $('onlineJoin')?.click();
});
$('onlineJoinCancel')?.addEventListener('click',()=>
  showLeaveOptions());
$('onlineJoinDiagnose')?.addEventListener('click',()=>{
  $('onlineDiagnose')?.click();
});
const onlineRetrySameRoom=()=>{
  if(onlineSession&&onlineRole){
    setOnlineStatus('Erneut versuchen (gleicher Raum-Code) …',true);
    onlineSession.retry();
    if(onlineRole==='host'){ showScreen('onlineLobby'); renderOnlineLobby(); }
  }else setOnlineStatus('Erst Raum erstellen oder Code eingeben.');
};
$('onlineJoinRetry')?.addEventListener('click',onlineRetrySameRoom);
$('onlineRoomRetry')?.addEventListener('click',onlineRetrySameRoom);
$('onlineRoomInvite')?.addEventListener('click',()=>{
  $('lobbyInvite')?.click();
});
$('onlineRoomVisibilityBtn')?.addEventListener('click',()=>{
  $('lobbyVisibility')?.click(); renderOnlineLobby();
});
$('lobbyInvite')?.addEventListener('click',async()=>{
  const code=onlineSession?.code();
  const link=code&&buildInviteLink(location.href,code);
  if(!link){ toast('Erst Raum erstellen'); return; }
  try{
    if(navigator.share){
      await navigator.share({title:'Sprite N Run 2.0',
        text:`Spiel mit mir! Raum-Code ${code}`,url:link});
      toast('🔗 Einladung geteilt');
    }else{
      await navigator.clipboard.writeText(link);
      toast('🔗 Einladungslink kopiert');
    }
  }catch{ /* Teilen abgebrochen */ }
});
const cycleOnlineChar=dir=>{
  if(onlineMatchRunning){
    toast('🎮 Spiel läuft – Bereit = wieder ins Spiel'); return;
  }
  const idx=CHARACTERS.findIndex(c=>c[0]===onlineMyChar());
  const next=CHARACTERS[(idx+dir+CHARACTERS.length)
    %CHARACTERS.length][0];
  selection.characters[0]=next; saveSelection();
  onlineLocalReady=false;
  onlineSession?.send({type:'char',charId:next});
  onlineSession?.send({type:'ready',ready:false});
  renderOnlineLobby();
};
$('onlineCharPrev')?.addEventListener('click',()=>cycleOnlineChar(-1));
$('onlineCharNext')?.addEventListener('click',()=>cycleOnlineChar(1));
const cycleOnlineMap=dir=>{
  if(onlineMatchRunning){
    toast('🎮 Spiel läuft – Bereit = wieder ins Spiel'); return;
  }
  if(onlineRole!=='host'){
    toast('Nur der Host wählt die Map'); return;
  }
  const idx=MAP_CHOICES.indexOf(selection.course);
  selection.course=MAP_CHOICES[(idx+dir+MAP_CHOICES.length)
    %MAP_CHOICES.length];
  saveSelection();
  onlineSession?.send({type:'config',config:onlineHostConfig()});
  if(onlineSession?.code()) registerOnlineLobby(onlineSession.code());
  renderOnlineLobby();
};
$('onlineMapPrev')?.addEventListener('click',()=>cycleOnlineMap(-1));
$('onlineMapNext')?.addEventListener('click',()=>cycleOnlineMap(1));
$('onlineReady')?.addEventListener('click',()=>{
  // Bereit in der Lobby = Reconnect ins laufende Spiel
  // (Leon online-41), jederzeit moeglich.
  if(onlineLobbyOnly&&onlineMatchRunning){
    requestReconnect(); return;
  }
  onlineLocalReady=!onlineLocalReady;
  if(onlineLocalReady&&onlineLobbyOnlyPreStart&&
     !onlineMatchRunning){
    // Manuelle Entscheidung (Leon online-41): Bereit vor
    // Start hebt Nur-Lobby auf, Start darf mich reinziehen.
    onlineLobbyOnlyPreStart=false;
    onlineSession?.send({type:'lobby-only-prestart',
      active:false},true);
  }
  onlineSession?.send({type:'ready',ready:onlineLocalReady});
  if(onlineLocalReady) onlineSound('ready');
  renderOnlineLobby();
});
$('onlineStart')?.addEventListener('click',()=>{
  // Host startet jederzeit mit allen Bereiten (Leon
  // online-41). Wer nicht bereit ist, wird nicht gekickt:
  // Nur-Lobby-Verhalten, Beitritt jederzeit per Bereit/Code.
  if(onlineRole!=='host'||onlineMatchRunning) return;
  const remoteReady=!!onlineRemote?.ready&&
    !onlineRemoteLobbyOnlyPreStart;
  const absentGuest=!remoteReady;
  onlineLocalReady=true;
  onlineLobbyOnlyPreStart=false;
  if(onlineRemote&&absentGuest)
    onlineRemoteLobbyOnlyPreStart=true;
  const cfg=onlineHostConfig();
  cfg.delayFrames=adaptiveDelayFrames(
    onlineSession.pingMs(),onlineSession.jitterMs?.());
  const chars=[onlineMyChar(),onlineRemote?.charId||'mori'];
  const names=[onlineMyName(),onlineRemote?.name||'Warten …'];
  onlineSession?.send({type:'start',config:cfg,chars,names,
    absentHost:false,absentGuest},true);
  startOnlineMatch(cfg,chars,names,0,
    {absentRemote:absentGuest});
  if(absentGuest){
    onlineRemoteLobbyOnly=true;
    window.__snr2?.setOnlineAbsentRemote?.(true);
    toast(onlineRemote
      ?'🎮 Start mit Bereiten – Mitspieler bleibt in der '+
       'Lobby (nicht gekickt) und kann per Bereit beitreten'
      :'🎮 Spiel läuft – Lobby per Code jederzeit erreichbar, '+
       'freier Platz kann nachjoinen',4200);
  }
});
$('onlineLeave')?.addEventListener('click',()=>showLeaveOptions());
$('onlineBackToGame')?.addEventListener('click',()=>
  showLeaveOptions());
$('lobbyIndicator')?.addEventListener('click',()=>{
  showScreen('onlineLobby'); renderOnlineLobby();
});
// Sichtbarer Lobby-Status, solange verbunden und nicht im
// Match/Lobby-Screen: Weg zurueck in die Lobby jederzeit.
if(typeof setInterval==='function') setInterval(()=>{
  const el=$('lobbyIndicator'); if(!el) return;
  const active=!!onlineSession&&!onlineInMatch&&
    ['waiting','connected','connecting'].includes(onlineSession.state());
  const show=active&&screen!=='onlineLobby';
  el.classList.toggle('hidden',!show);
  if(show){
    const bothReady=onlineLocalReady&&onlineRemote?.ready;
    el.textContent='🏠 Lobby '+onlineSession.code()+
      (onlineRemote?' · '+onlineRemote.name:' · warten')+
      (onlineLobbyOnly&&onlineMatchRunning
        ?' · 🎮 Spiel läuft – Bereit = Reconnect'
        :bothReady?(onlineRole==='host'?' · ▶ Start möglich':' · bereit'):'')+
      ' – antippen';
  }
  renderLobbyNamePlates(); updateLobbySpeakingCards();
  updateChatAvailability();
},250);
// Namensschilder unten links, gestapelt (Leon): alle Lobby-
// Mitglieder, Sprechender (auch man selbst) blinkt sofort
// gruen an genau diesem Schild, Pegel als Fuellbalken.
function renderLobbyNamePlates(){
  const plates=$('lobbyNamePlates'); if(!plates) return;
  // Nur ausserhalb der Lobby selbst (Leon): Menues/Hauptmenue
  // und Offline/Bot-Spiel waehrend man wartet. Nicht in der
  // Lobby-Ansicht, nicht im Online-Match (dort HUD-Anzeige).
  const inLobby=!!onlineSession&&!onlineInMatch&&
    screen!=='onlineLobby'&&screen!=='lobbyPlayers'&&
    ['waiting','connected','connecting'].includes(onlineSession.state());
  plates.classList.toggle('hidden',!inLobby);
  if(!inLobby) return;
  const now=Date.now();
  const members=[{name:onlineMyName(),ready:onlineLocalReady,
    me:true,muted:typeof voiceMuted!=='undefined'&&voiceMuted,
    inGame:onlineMatchRunning&&onlineInMatch,
    speaking:now<voiceSpeaking.meUntil,
    level:voiceSpeaking.meLevel,ai:voiceSpeaking.meAi}];
  if(onlineRemote) members.push({name:onlineRemote.name,
    ready:!!onlineRemote.ready,me:false,
    muted:onlineRemoteMuted,
    inGame:onlineMatchRunning&&!onlineRemoteLobbyOnly,
    speaking:now<voiceSpeaking.remoteUntil,
    level:voiceSpeaking.remoteLevel,ai:voiceSpeaking.remoteAi});
  const key=members.map(m=>m.name+(m.ready?'✓':'')+
    (m.inGame?'🎮':'')+
    (m.speaking?'!'+Math.round(m.level*10)+(m.ai?'a':''):'')+
    (m.muted?'m':'')).join('|');
  if(plates.dataset.key===key) return;
  plates.dataset.key=key;
  plates.textContent='';
  for(const m of members){
    const d=document.createElement('div');
    d.className='lobby-name-plate'+(m.speaking?' speaking':'')+
      (m.inGame?' in-game':'');
    d.style.setProperty('--lvl',
      Math.round(Math.max(0,Math.min(1,m.level||0))*100)+'%');
    d.textContent=((m.me&&onlineRole==='host')||
      (!m.me&&onlineRole==='guest')?'👑 ':'')+m.name+
      (m.me?' (Du)':'')+
      (m.speaking&&m.ai?' (KI-Stimme)':'')+
      (m.muted?' 🔇':'')+(m.inGame?' · 🎮 im Spiel'
        :m.ready?' ✓ bereit':'');
    plates.appendChild(d);
  }
}
$('lobbyOpen')?.addEventListener('click',()=>{
  showScreen('lobby'); refreshLobbyList();
});
$('onlineCancel')?.addEventListener('click',()=>showLeaveOptions());
$('onlineRetry')?.addEventListener('click',()=>{
  if(onlineSession&&onlineRole){
    setOnlineStatus('Erneut versuchen …',true);
    onlineSession.retry();
  }else setOnlineStatus('Erst Raum erstellen oder Code eingeben.');
});
$('onlineDiagnose')?.addEventListener('click',async()=>{
  const diag=onlineSession?.diagnostics()||
    {state:'idle',step:'keine Session'};
  const text=diagnosisText(diag,{online:navigator.onLine,
    userAgent:navigator.userAgent});
  try{ await navigator.clipboard.writeText(text);
    toast('📋 Diagnose kopiert');
  }catch{ toast(text.split('\n')[1]||'Diagnose nicht kopierbar'); }
});
function refreshVisibilityLabel(){
  const entry=ONLINE_VISIBILITIES
    .find(v=>v[0]===onlineVisibility)||ONLINE_VISIBILITIES[0];
  const l=$('lobbyVisibilityLabel');
  if(l) l.textContent=entry[1];
  const btn=$('lobbyVisibility');
  const sub=btn?.querySelector('.menu-sub');
  if(sub) sub.textContent=entry[2]+' · Tippen wechselt';
  if($('onlineRoomVisibilityLabel'))
    $('onlineRoomVisibilityLabel').textContent=entry[1];
  if($('onlineRoomVisibility'))
    $('onlineRoomVisibility').textContent='Sichtbarkeit: '+
      entry[1].replace('👁️ ','');
}
$('lobbyVisibility')?.addEventListener('click',()=>{
  const idx=ONLINE_VISIBILITIES
    .findIndex(v=>v[0]===onlineVisibility);
  onlineVisibility=ONLINE_VISIBILITIES[
    (idx+1)%ONLINE_VISIBILITIES.length][0];
  refreshVisibilityLabel();
  if(onlineVisibility==='public'&&onlineRole==='host'&&
     onlineSession?.state()==='waiting')
    registerOnlineLobby(onlineSession.code());
  else onlineDirectory?.unregister();
});
refreshVisibilityLabel();
function refreshRelayLabel(){
  const l=$('onlineRelayLabel');
  if(l) l.textContent='🛰️ Relay erzwingen: '+
    (onlineForceRelay?'An':'Aus');
}
$('onlineRelay')?.addEventListener('click',()=>{
  onlineForceRelay=!onlineForceRelay;
  store.set('onlineForceRelay',onlineForceRelay);
  refreshRelayLabel();
  onlineSession?.setForceRelay(onlineForceRelay);
  toast(onlineForceRelay?'🛰️ Relay erzwungen':'🛰️ Relay automatisch');
});
refreshRelayLabel();
$('lobbyLeaveQueue')?.addEventListener('click',goBack);
$('queueLeave')?.addEventListener('click',goBack);
$('queueLeaveLoading')?.addEventListener('click',goBack);

// --- Lobby-Liste + Freunde ---
async function refreshLobbyList(){
  const list=$('lobbyList'), status=$('lobbyStatus');
  if(!list) return;
  if(status) status.textContent='Öffentliche Räume werden geladen …';
  try{
    onlineDirectory=onlineDirectory||createDirectory(
      {serverUrl:myServerUrl(),ownerCode:myOwnerCode()});
    const role=await onlineDirectory.start();
    const entries=await onlineDirectory.list();
    if(!entries){
      if(status) status.textContent='Lobby-Liste gerade nicht '+
        'erreichbar. Per Code geht Beitreten immer.';
      list.innerHTML=''; return;
    }
    const filters={map:$('lobbyFilterMap')?.value||'any',
      sprites:$('lobbyFilterStars')?.value||'any',
      lives:$('lobbyFilterLives')?.value||'any',
      rounds:$('lobbyFilterRounds')?.value||'any'};
    let shown=filterLobbies(entries,filters)
      .filter(e=>e.code!==onlineSession?.code());
    if(lobbyFriendsOnlyOn){
      const codes=new Set(sanitizeFriends(
        store.get('friends',[])).map(f=>f.code));
      shown=shown.filter(e=>e.friendCode&&codes.has(e.friendCode));
    }
    if(status) status.textContent=shown.length
      ?`${shown.length} offene${shown.length===1?'r':' '}`+
        ' Raum/Räume – tippen zum Beitreten.'
      :'Gerade kein öffentlicher Raum offen. Erstelle einen '+
        'Raum oder tritt per Code bei.';
    list.innerHTML='';
    if(!shown.length){
      const empty=document.createElement('div');
      empty.className='menu-bar lobby-empty-row';
      empty.textContent='Keine offenen Lobbys';
      list.appendChild(empty);
    }
    for(const e of shown){
      // Lobby Liste im Balken-Stil (Leon): minimal, nur
      // Host, Map, Spots, Sichtbarkeit, Code.
      const btn=document.createElement('button');
      btn.type='button'; btn.className='menu-item menu-bar lobby-entry';
      const main=document.createElement('span');
      main.className='le-main';
      main.textContent=`${e.official?'👑':'🏠'} `+
        `${e.serverName||e.host} · ${e.map}`;
      const sub=document.createElement('span');
      sub.className='menu-sub le-sub';
      sub.textContent=`Host ${e.host} · 👥 `+
        `${e.players||1}/${e.maxPlayers||4} Spots · `+
        `Öffentlich · ${e.code}`;
      btn.append(main,sub);
      btn.addEventListener('click',()=>{
        if($('onlineJoinCode')) $('onlineJoinCode').value=e.code;
        showScreen('onlineJoin');
        $('onlineJoin')?.click();
      });
      list.appendChild(btn);
    }
  }catch{
    if(status) status.textContent='Lobby-Liste gerade nicht '+
      'erreichbar. Per Code geht Beitreten immer.';
  }
}
$('lobbyRefresh')?.addEventListener('click',()=>{
  onlineSound('connect'); refreshLobbyList();
});
$('lobbyRefreshTop')?.addEventListener('click',()=>{
  // Sichtbarer Aktualisieren-Knopf (Leon): laedt Liste immer
  // neu, auch wenn Filter eingeklappt sind.
  onlineSound('connect');
  const st=$('lobbyStatus');
  if(st) st.textContent='Lobby Liste wird neu geladen …';
  refreshLobbyList();
});
let lobbyFriendsOnlyOn=false;
$('lobbyFriendsOnly')?.addEventListener('click',e=>{
  lobbyFriendsOnlyOn=!lobbyFriendsOnlyOn;
  e.currentTarget.textContent=
    '⭐ Nur Freunde: '+(lobbyFriendsOnlyOn?'An':'Aus');
  refreshLobbyList();
});
// Filter-Symbol oben rechts unter Zurueck (Leon): eingeklappt
// nur Symbol + Tabelle, aufgeklappt alle Filter.
$('lobbyFilterToggle')?.addEventListener('click',e=>{
  const box=$('lobbyFilters');
  const open=box?.classList.toggle('hidden')===false;
  e.currentTarget.setAttribute('aria-expanded',String(open));
  e.currentTarget.textContent=open?'🔍 Filter ▾':'🔍 Filter ▸';
});
for(const id of ['lobbyFilterMap','lobbyFilterStars',
    'lobbyFilterLives','lobbyFilterRounds','lobbyFilterItems'])
  $(id)?.addEventListener('change',refreshLobbyList);
{ // Filter-Optionen fuellen
  const mapSel=$('lobbyFilterMap');
  if(mapSel&&mapSel.children.length<=1)
    for(const name of MAP_CHOICES){
      const o=document.createElement('option');
      o.value=name; o.textContent=name; mapSel.appendChild(o);
    }
  const fill=(id,values)=>{
    const sel=$(id); if(!sel||sel.children.length>1) return;
    for(const v of values){
      const o=document.createElement('option');
      o.value=String(v); o.textContent=String(v);
      sel.appendChild(o);
    }
  };
  fill('lobbyFilterStars',[1,3,5,10]);
  fill('lobbyFilterLives',[1,3,5,10,100]);
  fill('lobbyFilterRounds',[1,2,3,5]);
}
if($('ownFriendCode')) $('ownFriendCode').textContent=ownFriendCode;
let friendsTab='list', friendsOpen=false;
function setFriendsTab(tab){
  friendsTab=tab;
  for(const t of ['list','add','requests','blocked']){
    $('friendsBody'+t[0].toUpperCase()+t.slice(1))
      ?.classList.toggle('hidden',t!==tab);
    document.querySelector(`[data-friends-tab="${t}"]`)
      ?.classList.toggle('selected',t===tab);
  }
  onlineSound('connect');
}
function openFriends(tab='list'){
  friendsOpen=true;
  $('friendsPanel')?.classList.remove('hidden');
  setFriendsTab(tab); renderFriends();
  navFocusKey=null; navSyncFocus(false);
}
function closeFriends(){
  friendsOpen=false;
  $('friendsPanel')?.classList.add('hidden');
  onlineSound('leave');
}
$('friendsIcon')?.addEventListener('click',()=>openFriends('list'));
$('friendsClose')?.addEventListener('click',closeFriends);
for(const btn of document.querySelectorAll('[data-friends-tab]'))
  btn.addEventListener('click',()=>setFriendsTab(btn.dataset.friendsTab));
// Erhaltene Anfrage per Link: ?friend=CODE&fname=Name
try{
  const q=new URLSearchParams(location.search);
  const fc=normalizeFriendCode(q.get('friend'));
  if(fc&&fc!==ownFriendCode&&
     !sanitizeFriends(store.get('friends',[])).some(f=>f.code===fc)&&
     !blockedFriends().some(f=>f.code===fc)){
    const reqs=friendRequests();
    if(!reqs.some(f=>f.code===fc)){
      reqs.push({code:fc,name:(q.get('fname')||'Spieler').slice(0,24)});
      store.set('friendRequests',reqs);
    }
  }
}catch{}
$('friendCodeShare')?.addEventListener('click',async()=>{
  const link=location.origin+location.pathname+
    '?friend='+encodeURIComponent(ownFriendCode)+
    '&fname='+encodeURIComponent(onlineMyName());
  const text=`Mein Sprite N Run Freundescode: ${ownFriendCode} ${link}`;
  try{
    if(navigator.share) await navigator.share(
      {title:'Sprite N Run 2.0',text,url:link});
    else{ await navigator.clipboard.writeText(text);
      toast('🔗 Freundescode + Anfrage-Link kopiert'); }
  }catch{}
});
function renderFriends(){
  const reqs=friendRequests();
  const badge=$('friendsBadge');
  if(badge){ badge.textContent=String(reqs.length);
    badge.classList.toggle('hidden',!reqs.length); }
  const box=$('lobbyFriends'); if(!box) return;
  const blocked=new Set(blockedFriends().map(f=>f.code));
  const friends=sanitizeFriends(store.get('friends',[]))
    .filter(f=>!blocked.has(f.code));
  box.innerHTML='';
  if(!friends.length){
    const p=document.createElement('p'); p.className='hint';
    p.textContent='Noch keine Freunde. Unter „Freunde hinzufügen“ '+
      'Code eingeben oder eigenen Code teilen.';
    box.appendChild(p);
  }
  for(const f of friends){
    const btn=document.createElement('button');
    btn.type='button'; btn.className='menu-item menu-bar friend-entry'+
      (selectedFriend?.code===f.code?' selected':'');
    btn.textContent=`⭐ ${f.name} · ${f.code}`;
    btn.addEventListener('click',()=>{
      selectedFriend=f;
      $('friendActions')?.classList.remove('hidden');
      if($('friendActionsName'))
        $('friendActionsName').textContent=`⭐ ${f.name}`;
      onlineSound('connect'); renderFriends();
    });
    box.appendChild(btn);
  }
  const rbox=$('friendRequests');
  if(rbox){
    rbox.innerHTML='';
    if(!reqs.length){
      const p=document.createElement('p'); p.className='hint';
      p.textContent='Keine erhaltenen Freundschaftsanfragen.';
      rbox.appendChild(p);
    }
    for(const f of reqs){
      const row=document.createElement('div');
      row.className='menu-card friend-entry';
      const main=document.createElement('span');
      main.textContent=`⭐ ${f.name} · ${f.code}`;
      const yes=document.createElement('button');
      yes.type='button'; yes.className='menu-item menu-bar';
      yes.textContent='✓ Annehmen';
      yes.addEventListener('click',()=>{
        const {friends:fl}=addFriendLocal(store.get('friends',[]),
          f.name,f.code);
        store.set('friends',fl);
        store.set('friendRequests',
          friendRequests().filter(x=>x.code!==f.code));
        toast(`⭐ ${f.name} ist jetzt dein Freund`);
        onlineSound('join'); renderFriends();
      });
      const no=document.createElement('button');
      no.type='button'; no.className='menu-item menu-bar';
      no.textContent='✕ Ablehnen';
      no.addEventListener('click',()=>{
        store.set('friendRequests',
          friendRequests().filter(x=>x.code!==f.code));
        renderFriends();
      });
      row.append(main,yes,no); rbox.appendChild(row);
    }
  }
  const bbox=$('blockedFriends');
  if(bbox){
    bbox.innerHTML='';
    const blockedList=blockedFriends();
    if(!blockedList.length){
      const p=document.createElement('p'); p.className='hint';
      p.textContent='Niemand blockiert.';
      bbox.appendChild(p);
    }
    for(const f of blockedList){
      const row=document.createElement('div');
      row.className='menu-card friend-entry';
      const main=document.createElement('span');
      main.textContent=`🚫 ${f.name} · ${f.code}`;
      const un=document.createElement('button');
      un.type='button'; un.className='menu-item menu-bar';
      un.textContent='Blockierung aufheben';
      un.addEventListener('click',()=>{
        store.set('blockedFriends',
          blockedFriends().filter(x=>x.code!==f.code));
        renderFriends();
      });
      row.append(main,un); bbox.appendChild(row);
    }
  }
}
$('friendInvite')?.addEventListener('click',async()=>{
  if(!selectedFriend) return;
  const code=onlineSession?.code();
  if(code){
    const link=buildInviteLink(location.href,code);
    try{ await navigator.clipboard.writeText(
      `Einladung für ${selectedFriend.name}: Sprite N Run Raum ${code} ${link||''}`);
      toast(`🏠 Einladung an ${selectedFriend.name} kopiert – schicken!`);
    }catch{ toast(`🏠 Raum-Code ${code} an ${selectedFriend.name} schicken`); }
    onlineSound('join');
  }else{
    closeFriends();
    onlineVisibility='friends'; refreshVisibilityLabel();
    showScreen('onlineCreate'); $('onlineHost')?.click();
    toast(`🏠 Raum für ${selectedFriend.name} erstellt – `+
      'Code/Link aus der Raum-Ansicht schicken');
  }
});
$('friendBlock')?.addEventListener('click',()=>{
  // Blockieren nur ueber die Freundesliste (Kategorie 1, Leon).
  if(friendsTab!=='list'||!selectedFriend) return;
  const bl=blockedFriends();
  if(!bl.some(f=>f.code===selectedFriend.code)) bl.push(selectedFriend);
  store.set('blockedFriends',bl);
  store.set('friends',sanitizeFriends(store.get('friends',[]))
    .filter(x=>x.code!==selectedFriend.code));
  store.set('friendRequests',friendRequests()
    .filter(x=>x.code!==selectedFriend.code));
  toast(`🚫 ${selectedFriend.name} blockiert`);
  selectedFriend=null;
  $('friendActions')?.classList.add('hidden');
  renderFriends();
});
$('friendRemove')?.addEventListener('click',()=>{
  if(!selectedFriend) return;
  store.set('friends',sanitizeFriends(store.get('friends',[]))
    .filter(x=>x.code!==selectedFriend.code));
  toast(`✕ ${selectedFriend.name} als Freund entfernt`);
  selectedFriend=null;
  $('friendActions')?.classList.add('hidden');
  renderFriends();
});
// Benachrichtigung zur Freundschaftsanfrage (Leon): immer klar
// sagen, ob sie vorbereitet/raus ist oder warum nicht. Bleibt
// sichtbar, bis weggetippt, plus Toast und Sound.
function friendAddNotice(message,ok){
  const el=$('friendAddNotice');
  if(el){
    el.textContent=message;
    el.className='friend-add-notice '+(ok?'success':'error');
  }
  toast(message,6000);
  onlineSound(ok?'join':'error');
}
$('friendAddNotice')?.addEventListener('click',e=>{
  e.currentTarget.classList.add('hidden');
});
async function submitFriendRequest(){
  // Nur EIN Kaestchen: der ganze Code, Bindestrich optional.
  const outcome=friendRequestOutcome({
    rawCode:$('friendCode')?.value||'',
    ownCode:ownFriendCode,
    friends:store.get('friends',[]),
    blocked:blockedFriends(),
    sentRequests:store.get('sentFriendRequests',[]),
  });
  if(!outcome.ok){
    friendAddNotice(outcome.message,false);
    return;
  }
  const {friends,error}=addFriendLocal(store.get('friends',[]),
    'Freund',outcome.code);
  if(error){
    friendAddNotice('⚠️ Anfrage nicht rausgegangen: '+error,false);
    return;
  }
  store.set('friends',friends);
  const sent=sanitizeFriends(store.get('sentFriendRequests',[]));
  sent.push({code:outcome.code,name:'Freund'});
  store.set('sentFriendRequests',sent);
  if($('friendCode')) $('friendCode').value='';
  // Anfrage-Link fuer den anderen kopieren (lokal, kein Server:
  // erst wenn Leon ihn schickt und der andere oeffnet, ist die
  // Anfrage wirklich beim anderen).
  const link=location.origin+location.pathname+
    '?friend='+encodeURIComponent(ownFriendCode)+
    '&fname='+encodeURIComponent(onlineMyName());
  let copied=false;
  try{
    await navigator.clipboard.writeText(
      `Freundschaftsanfrage von ${onlineMyName()}: ${link}`);
    copied=true;
  }catch{}
  friendAddNotice(copied?outcome.message:
    `⚠️ ${outcome.code} gespeichert, aber der Anfrage-Link `+
    'konnte nicht kopiert werden. Teile stattdessen deinen '+
    'eigenen Freundescode oben mit dem Spieler.',copied);
  renderFriends();
}
$('friendAdd')?.addEventListener('click',submitFriendRequest);
$('friendCode')?.addEventListener('keydown',e=>{
  if(e.key==='Enter'){ e.preventDefault(); submitFriendRequest(); }
});
renderFriends();

// --- Voice Chat ueber 443-WSS (online-41, Leon-Test) ---
// PeerJS-ICE scheitert im Cloud-Browser (wie Spiel-Transport),
// darum Audio als mu-Law-Pakete ueber denselben Raum-Weg.
// Mikrofon nur hier in Einstellungen -> Audio, Berechtigung
// erst nach Antippen. Sprech-Indikator im Spiel, Stumm,
// Push-to-Talk, Stimmen-Lautstaerke aus Audio-Kategorie.
let voiceOn=false, voiceMuted=false, voicePtt=false,
  voicePttHeld=false, voiceStream=null, voiceCall=null,
  voiceAudio=null, voiceCtx=null, voiceSource=null,
  voiceProcessor=null, voiceGain=null, voiceNextPlay=0,
  voiceSeq=0, voiceAcc=[], voiceLastLoud=0, voiceNoiseFloor=null,
  voiceAudioUnlocked=false, voiceTtsPrimed=false,
  voiceTtsPriming=false, pendingTts=null;
function refreshAudioSession(){
  setAudioSessionType(voiceOn||voiceStream||voiceRecognition
    ?'play-and-record':youtubeParallelNow()?'ambient':'playback');
}
// Mikrofon ohne Voice-Processing (Leon online-41):
// Eingeschaltete Echo-Unterdrueckung aktiviert auf iOS die
// Voice-Processing-Einheit, die andere Audio-Ausgabe beim
// Sprechen duckt. Alle drei Verarbeitungsoptionen aus,
// damit Musik/Sounds exakt gleich laut bleiben. Falls ein
// Geraet die Kombination ablehnt, nur mit Echo-Unterdrueckung
// aus erneut versuchen (kein Rueckfall auf Ducking).
function micAudioConstraints(){
  return {echoCancellation:false,noiseSuppression:false,
    autoGainControl:false,
    ...(selection.micId&&selection.micId!=='default'
      ?{deviceId:{exact:selection.micId}}:{})};
}
async function getMicStream(){
  setAudioSessionType('play-and-record');
  try{
    return await navigator.mediaDevices.getUserMedia(
      {audio:micAudioConstraints()});
  }catch(firstError){
    try{
      const audio={echoCancellation:false,
        ...(selection.micId&&selection.micId!=='default'
          ?{deviceId:{exact:selection.micId}}:{})};
      return await navigator.mediaDevices.getUserMedia({audio});
    }catch{
      refreshAudioSession();
      throw firstError;
    }
  }
}
function setVoiceStatus(msg){
  if($('voiceStatus')) $('voiceStatus').textContent=msg;
}
function showVoiceIndicator(side,level=0.5,ai=false,duration=1100){
  // Kein separates Symbol mehr (Leon online-41): nur das
  // vorhandene Namensschild + Charakter-/Prozentanzeige
  // leuchtet gruen, fuer fremde, eigene und KI-Stimme.
  $('voiceIndicator')?.classList.add('hidden');
  markSpeaking(side,level,ai,duration);
}
function sendVoiceAck(kind,id,result){
  if(id) onlineSession?.send({type:'voice-ack',kind,id,result},true);
}
function refreshVoiceMuteLabels(){
  const label='🔇 Stumm: '+(voiceMuted?'An':'Aus');
  if($('voiceMute')) $('voiceMute').textContent=label;
  if($('onlineVoiceMute')) $('onlineVoiceMute').textContent=label;
}
function voiceSendingAllowed(){
  return voiceOn&&!voiceMuted&&(!voicePtt||voicePttHeld);
}
function applyVoiceTrack(){
  const track=voiceStream?.getAudioTracks?.()[0];
  if(track) track.enabled=voiceOn;
}
function ensureVoiceCtx(){
  if(!voiceCtx){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return null;
    voiceCtx=new AC();
    voiceGain=voiceCtx.createGain();
    voiceGain.connect(voiceCtx.destination);
    if(selection.speakerId&&selection.speakerId!=='default'&&
       typeof voiceCtx.setSinkId==='function')
      voiceCtx.setSinkId(selection.speakerId).catch(()=>{});
  }
  voiceGain.gain.value=Math.max(0,Math.min(1,
    (selection.voiceVolume??100)/100));
  if(voiceCtx.state==='suspended') voiceCtx.resume().catch(()=>{});
  return voiceCtx;
}
// iOS entsperrt Audio/TTS nur in einer Nutzer-Geste. Darum bei
// jedem Tippen/Klicken/Tastendruck (Beitritt, Bereit, Mikrofon
// einstellen, Spiel) entsperren, sonst sieht Leon den Versuch,
// hoert aber nichts (Playtest online-41).
function unlockVoiceAudio(){
  const ctx=ensureVoiceCtx(); if(!ctx) return null;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  updateSpeakerStatus();
  if(!voiceAudioUnlocked){
    try{
      const buf=ctx.createBuffer(1,1,ctx.sampleRate);
      const src=ctx.createBufferSource(); src.buffer=buf;
      const g=ctx.createGain(); g.gain.value=0;
      src.connect(g); g.connect(ctx.destination); src.start(0);
      voiceAudioUnlocked=true;
    }catch{}
  }
  if(!voiceTtsPrimed&&!voiceTtsPriming&&
     'speechSynthesis' in window){
    // iOS ignoriert eine leere/Leerzeichen-Utterance als
    // Unlock (Leon-Test: nur Ersatzton). Darum echtes
    // Mini-Wort, sehr leise+schnell, Primed erst bei
    // onstart/onend statt sofort zu behaupten.
    try{
      refreshAudioSession();
      speechSynthesis.getVoices?.();
      const u=new SpeechSynthesisUtterance('Start');
      u.volume=0.01; u.rate=8; u.lang='de-DE';
      voiceTtsPriming=true;
      u.onstart=u.onend=()=>{ voiceTtsPrimed=true;
        voiceTtsPriming=false; };
      u.onerror=()=>{ voiceTtsPriming=false; };
      speechSynthesis.speak(u);
      speechSynthesis.resume?.();
      setTimeout(()=>{ voiceTtsPriming=false; },2500);
    }catch{ voiceTtsPriming=false; }
  }
  return ctx;
}
window.__snrUnlockVoiceAudio=unlockVoiceAudio;
for(const ev of ['pointerdown','touchend','click','keydown'])
  document.addEventListener(ev,()=>unlockVoiceAudio(),
    {passive:true});
if('speechSynthesis' in window)
  speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices?.();
function startWssVoiceCapture(){
  const ctx=ensureVoiceCtx(); if(!ctx||!voiceStream) return false;
  stopVoiceCaptureNodes();
  voiceSource=ctx.createMediaStreamSource(voiceStream);
  voiceProcessor=ctx.createScriptProcessor(4096,1,1);
  voiceAcc=[];
  voiceProcessor.onaudioprocess=e=>{
    if(!voiceSendingAllowed()) return;
    const input=e.inputBuffer.getChannelData(0);
    const ratio=ctx.sampleRate/VOICE_SAMPLE_RATE;
    const outLen=Math.floor(input.length/ratio);
    for(let i=0;i<outLen;i++){
      const start=Math.floor(i*ratio);
      const end=Math.min(input.length,
        Math.max(start+1,Math.floor((i+1)*ratio)));
      let sum=0;
      for(let j=start;j<end;j++) sum+=input[j];
      voiceAcc.push(sum/(end-start));
    }
    while(voiceAcc.length>=VOICE_CHUNK_SAMPLES){
      const chunk=voiceAcc.splice(0,VOICE_CHUNK_SAMPLES);
      const {d,lvl}=voiceEncodeChunk(chunk);
      const now=Date.now();
      // Floor darf langsam steigen (online-130), sonst gilt
      // Umgebungslärm dauerhaft als Sprache.
      // online-136: Floor nur bei Nicht-Sprache anpassen,
      // sonst schliesst Dauersprechen das Gate selbst.
      const pre=speakingLevelDecision(lvl,voiceNoiseFloor??0);
      if(voiceNoiseFloor===null) voiceNoiseFloor=Math.min(lvl,0.02);
      else if(!pre.speaking)
        voiceNoiseFloor=Math.min(0.05,Math.max(0.002,
          voiceNoiseFloor*0.98+lvl*0.02));
      const decision=speakingLevelDecision(lvl,voiceNoiseFloor);
      if(decision.speaking) voiceLastLoud=now;
      // Eigenes Feedback sofort, auch leise (Leon online-41).
      if(decision.speaking) showVoiceIndicator('me',
        decision.display,false,700);
      // Gate: nur Sprache + 300 ms Nachlauf senden.
      if(now-voiceLastLoud<300&&onlineSession)
        onlineSession.send({type:'v',q:voiceSeq++,
          lvl:Math.round(lvl*100)/100,d});
    }
  };
  voiceSource.connect(voiceProcessor);
  // ScriptProcessor braucht Ziel, Gain 0 gegen Rueckkopplung.
  const mute=ctx.createGain(); mute.gain.value=0;
  voiceProcessor.connect(mute); mute.connect(ctx.destination);
  return true;
}
function stopVoiceCaptureNodes(){
  try{ voiceProcessor?.disconnect(); }catch{}
  try{ voiceSource?.disconnect(); }catch{}
  voiceProcessor=null; voiceSource=null; voiceAcc=[];
}
let voiceLastSeq=-1;
function playVoiceChunk(msg){
  if (typeof msg?.q==='number') {
    // online-136: Partner-Neustart (Seq faengt bei 0 an)
    if (msg.q<=voiceLastSeq && voiceLastSeq-msg.q>20) voiceLastSeq=-1;
    if (msg.q<=voiceLastSeq) return; voiceLastSeq=msg.q; }
  refreshAudioSession();
  const samples=voiceDecodeChunk(msg?.d);
  if(!samples) return;
  const ctx=ensureVoiceCtx(); if(!ctx) return;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  showVoiceIndicator('remote',
    Math.min(1,(Number(msg.lvl)||0.2)*3),false,700);
  const buffer=ctx.createBuffer(1,samples.length,VOICE_SAMPLE_RATE);
  buffer.copyToChannel(samples,0);
  const src=ctx.createBufferSource(); src.buffer=buffer;
  src.connect(voiceGain);
  const now=ctx.currentTime;
  if(voiceNextPlay<now+0.03||voiceNextPlay>now+0.7)
    voiceNextPlay=now+0.05;
  src.start(voiceNextPlay);
  voiceNextPlay+=samples.length/VOICE_SAMPLE_RATE;
}
function playToneSequence(freqs,gainPeak=0.5){
  const ctx=ensureVoiceCtx(); if(!ctx) return false;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  const t=ctx.currentTime+0.02;
  freqs.forEach((freq,i)=>{
    const osc=ctx.createOscillator(), g=ctx.createGain();
    osc.type='sine'; osc.frequency.value=freq;
    g.gain.setValueAtTime(0.0001,t+i*0.18);
    g.gain.exponentialRampToValueAtTime(gainPeak,t+i*0.18+0.02);
    g.gain.exponentialRampToValueAtTime(0.0001,t+i*0.18+0.16);
    osc.connect(g); g.connect(voiceGain);
    osc.start(t+i*0.18); osc.stop(t+i*0.18+0.18);
  });
  return ctx.state==='running';
}
function playVoiceTestTone(remote=false,id=null){
  showVoiceIndicator(remote?'remote':'me',0.8,false,900);
  if(remote&&(voiceMuted||(selection.voiceVolume??100)<=0)){
    toast('🔔 Testton vom Mitspieler (stumm / Stimmen 0 %)');
    sendVoiceAck('tone',id,'muted'); return;
  }
  const running=playToneSequence([880,1320]);
  if(remote){
    toast('🔔 Testton vom Mitspieler');
    // Ehrliche Bestaetigung: laeuft der Context nicht, war
    // der Ton nicht hoerbar (iOS ohne vorherige Geste).
    setTimeout(()=>sendVoiceAck('tone',id,
      voiceCtx?.state==='running'&&running?'tone':'blocked'),300);
  }
}
// Allgemeingueltiges /t (Leon online-41): /t sendet NUR
// Text an alle Verbundenen, jedes Geraet spricht lokal mit
// seiner eigenen Geraete-KI-Stimme (speechSynthesis).
// Kein Audio ueber einen Audio-Kanal, keine Formant-/
// Live-TTS-Samples, kein Ersatzton. Blockiert ein Geraet
// die Stimme, ehrlicher Status + Anhoeren-Knopf, dessen
// Tap die Stimme in der Nutzer-Geste spricht. Priming
// passiert bei jedem Tippen/Join (unlockVoiceAudio).
function showTtsPlayButton(){
  let btn=document.getElementById('ttsPlayButton');
  if(!btn){
    btn=document.createElement('button');
    btn.id='ttsPlayButton'; btn.type='button';
    btn.textContent='🤖 KI-Stimme anhören';
    btn.style.cssText='position:fixed;left:50%;'+
      'bottom:max(18px,env(safe-area-inset-bottom));'+
      'transform:translateX(-50%);z-index:9999;'+
      'padding:14px 22px;border-radius:999px;'+
      'border:2px solid #39d353;background:#10240f;'+
      'color:#fff;font-size:17px;font-weight:700;'+
      'box-shadow:0 4px 18px rgba(0,0,0,.45)';
    btn.addEventListener('click',()=>{
      const p=pendingTts; pendingTts=null;
      btn.remove();
      if(!p) return;
      unlockVoiceAudio();
      speakTtsNow(p.text,p.who,p.duration,p.ack,()=>{
        setVoiceStatus('⚠️ Geräte-Stimme auf diesem Gerät '+
          'nicht verfügbar/blockiert. Text steht im Chat: '+
          p.text);
        toast('⚠️ Geräte-Stimme blockiert – Text im Chat',3600);
        p.ack('blocked');
      });
    });
    document.body.appendChild(btn);
  }
  btn.style.display='block';
}
// Echte deutsche Geraete-Stimme (online-41): beste
// de-Stimme waehlen, Satzstuecke nacheinander sprechen,
// Ack erst nach Ende des letzten Satzes. Kein Start
// binnen 1,8 s / Fehler / keine de-Stimme -> onFail
// (Anhoeren-Knopf beim Aufrufer, kein Ersatzton).
let deviceTtsKeepAlive=null;
function speakTtsNow(text,who,duration,ack,onFail){
  if(!('speechSynthesis' in window)){ onFail(); return; }
  const voice=pickGermanVoice(
    speechSynthesis.getVoices?.()||[]);
  if(!voice){ onFail(); return; }
  const sentences=splitTtsSentences(text);
  if(!sentences.length){ onFail(); return; }
  try{
    refreshAudioSession();
    ensureVoiceCtx();
    if(voiceCtx?.state==='suspended')
      voiceCtx.resume().catch(()=>{});
    // Haengende Priming-Utterance darf die Queue nicht
    // blockieren.
    if(speechSynthesis.pending||speechSynthesis.paused)
      speechSynthesis.cancel();
    speechSynthesis.resume?.();
    let started=false, finished=false, remaining=sentences.length;
    const fail=()=>{ if(finished) return; finished=true;
      clearInterval(deviceTtsKeepAlive);
      try{ speechSynthesis.cancel(); }catch{}
      refreshAudioSession();
      onFail(); };
    // Chrome pausiert lange Utterances gern: wach halten.
    clearInterval(deviceTtsKeepAlive);
    deviceTtsKeepAlive=setInterval(()=>{
      if(speechSynthesis.speaking) speechSynthesis.resume?.();
    },5000);
    const volume=Math.max(0,Math.min(1,
      (selection.voiceVolume??100)/100));
    for(const sentence of sentences){
      const utter=new SpeechSynthesisUtterance(sentence);
      utter.lang=voice.lang||'de-DE';
      utter.voice=voice;
      utter.rate=DEVICE_TTS_RATE;
      utter.pitch=DEVICE_TTS_PITCH;
      utter.volume=volume;
      utter.onstart=()=>{ if(started) return; started=true;
        showVoiceIndicator('remote',0.9,true,duration);
        setVoiceStatus('🤖 '+who+' spricht ('+voice.name+
          '): '+text); };
      utter.onerror=e=>{ if(finished) return;
        if(!started&&e?.error!=='interrupted'&&
            e?.error!=='canceled') { fail(); return; }
        // Fehler nach Start zaehlt wie onend, sonst haengt
        // die /t-Queue fuer immer (online-125).
        if(--remaining<=0){ finished=true;
          clearInterval(deviceTtsKeepAlive);
          refreshAudioSession(); ack('tts'); } };
      utter.onend=()=>{ if(finished) return;
        if(--remaining<=0){ finished=true;
          clearInterval(deviceTtsKeepAlive);
          refreshAudioSession();
          ack('tts'); } };
      speechSynthesis.speak(utter);
    }
    setTimeout(()=>{ if(!started) fail(); },1800);
  }catch{ onFail(); }
}
// /t-Warteschlange: nur Text-Items, gesprochen wird immer
// lokal per speechSynthesis auf diesem Geraet.
let ttsQueue=[], ttsPlaying=false, ttsCurrentAck=null;
const seenLegacyTtsIds=new Set();
function stopTtsPlayback(remote=false){
  ttsQueue.length=0; pendingTts=null;
  document.getElementById('ttsPlayButton')?.remove();
  try{ speechSynthesis?.cancel(); }catch{}
  clearInterval(deviceTtsKeepAlive);
  refreshAudioSession();
  if(ttsCurrentAck){ const a=ttsCurrentAck; ttsCurrentAck=null;
    a('interrupted'); }
  ttsPlaying=false;
  if(remote) setVoiceStatus('⏹ KI-Stimme unterbrochen.');
}
function enqueueDeviceTts(item){
  const who=item.who||(onlineRemote?.name||'Mitspieler')+' (KI-Stimme)';
  // /t blockieren (Leon online-41): Text darf im Chat
  // stehen, gesprochen wird auf diesem Geraet nichts.
  if(selection.hearTts===false){
    setVoiceStatus('🚫 /t KI-Stimme blockiert '+
      '(Einstellungen → Audio).');
    sendVoiceAck('tts',item.id,'tts-blocked'); return;
  }
  if(voiceMuted||(selection.voiceVolume??100)<=0){
    toast('🤖 '+who+': '+item.text+' (stumm / Stimmen 0 %)');
    sendVoiceAck('tts',item.id,'muted'); return;
  }
  ttsQueue.push(item); while(ttsQueue.length>5) ttsQueue.shift();
  if(ttsQueue.length>1)
    setVoiceStatus('🤖 KI-Stimme Warteschlange: '+
      ttsQueue.length+' Phrasen');
  pumpTtsQueue();
}
function pumpTtsQueue(){
  if(ttsPlaying||!ttsQueue.length) return;
  ttsPlaying=true;
  const item=ttsQueue.shift();
  let acked=false;
  const ack=result=>{ if(!acked){ acked=true;
    if(ttsCurrentAck===ack) ttsCurrentAck=null;
    sendVoiceAck('tts',item.id,result);
    ttsPlaying=false; pumpTtsQueue(); } };
  ttsCurrentAck=ack;
  const who=item.who||(onlineRemote?.name||'Mitspieler')+' (KI-Stimme)';
  const estMs=Math.max(1500,item.text.length*75);
  // Einziger Weg: echte Geraete-Stimme dieses Geraets.
  // Fehlt/blockiert sie: ehrlich melden, Anhoeren-Knopf
  // fuer den Tap, KEIN Formant, KEIN Ersatzton.
  speakTtsNow(item.text,who,estMs,ack,()=>{
    pendingTts={text:item.text,who,duration:estMs,
      ack:()=>{}};
    showVoiceIndicator('remote',0.85,true,1400);
    toast('🤖 '+who+': '+item.text+' — unten „KI-Stimme '+
      'anhören“ tippen',6000);
    setVoiceStatus('⚠️ Geräte-Stimme blockiert. Einmal ins '+
      'Spiel tippen oder „KI-Stimme anhören“ drücken: '+
      item.text);
    showTtsPlayButton();
    ack('blocked');
  });
}
const seenTtsIds=new Set();
function playTtsMessage(msg){
  const text=sanitizeTtsText(msg?.text);
  if(!text) return;
  const tid=String(msg?.id||'');
  if(tid){ if(seenTtsIds.has(tid)) return; seenTtsIds.add(tid);
    if(seenTtsIds.size>50)
      seenTtsIds.delete(seenTtsIds.values().next().value); }
  addChatMessage({name:onlineRemote?.name||'Mitspieler',
    text,me:false,tts:true},{notify:true});
  if(msg?.interrupt) stopTtsPlayback();
  enqueueDeviceTts({id:msg.id,text});
}
function receiveTtsAudioChunk(msg){
  // Alt-Clients schickten Formant-Audio-Chunks: Audio wird
  // ignoriert (Leon online-41), nur der mitgeschickte Text
  // wird einmal lokal mit der Geraete-Stimme gesprochen.
  const id=String(msg?.id||'');
  if(!id||seenLegacyTtsIds.has(id)) return;
  seenLegacyTtsIds.add(id);
  if(seenLegacyTtsIds.size>50)
    seenLegacyTtsIds.delete(seenLegacyTtsIds.values().next().value);
  playTtsMessage({id:msg.id,text:msg.text,
    interrupt:msg.interrupt});
}
// Sender-Seite (online-41): nur Text an alle Verbundenen,
// jedes Geraet spricht selbst. Kein Audio-Kanal fuer /t.
async function sendDeviceTts(rawText,interrupt=false){
  const text=sanitizeTtsText(rawText);
  if(!text){ toast('🤖 Erst Nachricht eingeben'); return null; }
  unlockVoiceAudio();
  const id=Date.now()+'-'+Math.random().toString(36).slice(2,7);
  const estMs=Math.max(1500,text.length*75);
  showVoiceIndicator('me',0.9,true,estMs);
  if(onlineSession?.state()==='connected'){
    const sent=onlineSession.send({type:'tts',id,text,
      engine:'device',interrupt:!!interrupt},true);
    toast('🤖 KI-Stimme gesendet');
    setVoiceStatus('🤖 /t nur als Text gesendet – jedes '+
      'Gerät spricht mit seiner eigenen Stimme. Warte auf '+
      'Bestätigung: '+text);
    return {id,chunks:sent?1:0,engine:'device'};
  }
  enqueueDeviceTts({id:null,text});
  setVoiceStatus('🤖 KI-Stimme lokal vorgespielt '+
    '(Geräte-Stimme). Für den Mitspieler erst Raum '+
    'erstellen/beitreten.');
  return {id:null,chunks:0,engine:'device'};
}
window.__snrLiveTts={send:sendDeviceTts,
  stop:()=>{ stopTtsPlayback();
    onlineSession?.send({type:'tts-stop'},true); }};
window.__snrSendLiveTts=text=>sendDeviceTts(text);
window.__snrDeviceVoice=()=>{ const v=('speechSynthesis' in
  window)?pickGermanVoice(speechSynthesis.getVoices?.()||[])
  :null; return v?{name:v.name,lang:v.lang,
  localService:!!v.localService}:null; };

function attachRemoteVoice(stream){
  refreshAudioSession();
  voiceAudio=voiceAudio||new Audio();
  voiceAudio.srcObject=stream;
  voiceAudio.volume=Math.max(0,Math.min(1,
    (selection.voiceVolume??100)/100));
  voiceAudio.play().catch(()=>{});
}
function wireVoiceCall(call){
  voiceCall=call;
  call.on('stream',attachRemoteVoice);
  call.on('close',()=>{ voiceCall=null; });
  call.on('error',()=>{ voiceCall=null; });
}
function handleVoiceCall(call){
  // PeerJS nur noch Fallback-Annahme; gesendet wird ueber WSS.
  if(!voiceOn||!voiceStream){ try{ call.close(); }catch{} return; }
  try{ call.answer(voiceStream); wireVoiceCall(call); }catch{}
}
// Transkript-Relay (Leon Live-Time): falls Spracherkennung
// auf dem Geraet verfuegbar, erkannten Text an Mitspieler
// senden, damit Muse antworten kann. Ehrlich: Erkennung
// ist verzögert/fehleranfällig, keine Echtzeit-Garantie,
// nur bei Voice an + nicht stumm.
let voiceRecognition=null, lastRemoteTranscript='';
function startTranscriptRelay(){
  const SR=window.SpeechRecognition||
    window.webkitSpeechRecognition;
  if(!SR) return false;
  if(voiceRecognition) return true;
  try{
    setAudioSessionType('play-and-record');
    voiceRecognition=new SR();
    voiceRecognition.lang='de-DE';
    voiceRecognition.continuous=true;
    voiceRecognition.interimResults=false;
    voiceRecognition.onresult=e=>{
      if(!voiceSendingAllowed()) return;
      for(let i=e.resultIndex;i<e.results.length;i++){
        if(!e.results[i].isFinal) continue;
        const text=sanitizeChatText(
          e.results[i][0]?.transcript||'');
        if(text){
          // Eigene Mikrofon-Aussage transkribiert im Chat
          // (Leon online-41) und an Mitspieler gesendet.
          addChatMessage({name:onlineMyName(),text,me:true,
            tts:false,transcript:true});
          if(onlineSession)
            onlineSession.send({type:'transcript',
              name:onlineMyName(),text,at:Date.now()},true);
        }
      }
    };
    voiceRecognition.onend=()=>{
      if(voiceOn&&voiceRecognition){
        setAudioSessionType('play-and-record');
        try{ voiceRecognition.start(); }catch{}
      }else refreshAudioSession();
    };
    voiceRecognition.onerror=()=>{};
    voiceRecognition.start();
    return true;
  }catch{ voiceRecognition=null; refreshAudioSession();
    return false; }
}
function stopTranscriptRelay(){
  try{ voiceRecognition?.stop(); }catch{}
  voiceRecognition=null;
  refreshAudioSession();
}
function maybeStartVoiceCall(){
  if(!voiceOn) return;
  const transcriptOk=startTranscriptRelay();
  const lobby=$('onlineVoiceIndicator');
  if(lobby&&onlineSession?.state()==='connected')
    lobby.textContent='🎙️ Voice verbunden (443-WSS) – direkt reden, auch in der Lobby.';
  setVoiceStatus((onlineSession?.state()==='connected'
    ?'🎙️ Voice über 443-WSS verbunden. Sprich einfach los'+
      (voicePtt?' (Push-to-Talk-Knopf halten)':'')+'.'
    :'🎙️ Voice an – läuft über 443-WSS, sobald ihr verbunden seid.')+
    (transcriptOk
      ?' Transkript landet im Chat unten links.'
      :' ⚠️ Dieser Browser kann keine Spracherkennung – '+
        'kein Transkript im Chat, Voice läuft trotzdem.'));
}
function stopVoice(){
  stopTranscriptRelay();
  try{ voiceCall?.close(); }catch{}
  voiceCall=null;
  stopVoiceCaptureNodes();
  voiceStream?.getTracks?.().forEach(t=>t.stop());
  voiceStream=null; voiceOn=false; voicePttHeld=false;
  refreshAudioSession();
  if(voiceAudio){ voiceAudio.srcObject=null; }
  $('voiceIndicator')?.classList.add('hidden');
  setVoiceStatus('Aus. Mikrofon wird erst nach Antippen angefragt.');
}
$('voiceToggle')?.addEventListener('click',async()=>{
  unlockVoiceAudio();
  if(voiceOn){ stopVoice(); toast('🎙️ Voice aus'); return; }
  try{
    voiceStream=await getMicStream();
    voiceOn=true; applyVoiceTrack();
    if(!startWssVoiceCapture()){
      setVoiceStatus('⚠️ Voice-Audio wird von diesem Browser '+
        'nicht unterstützt.');
      stopVoice(); return;
    }
    maybeStartVoiceCall();
    toast('🎙️ Voice an (443-WSS)');
  }catch{
    voiceOn=false; refreshAudioSession();
    setVoiceStatus('⚠️ Mikrofon nicht zugelassen – iPhone: '+
      'Einstellungen > Safari > Mikrofon.');
  }
});
$('voiceMute')?.addEventListener('click',()=>{
  voiceMuted=!voiceMuted; applyVoiceTrack();
  onlineSession?.send({type:'voice-state',muted:voiceMuted});
  refreshVoiceMuteLabels(); renderLobbyNamePlates();
  toast(voiceMuted?'🔇 Stumm an':'🎙️ Stumm aus');
});
$('onlineVoiceMute')?.addEventListener('click',()=>{
  voiceMuted=!voiceMuted; applyVoiceTrack();
  onlineSession?.send({type:'voice-state',muted:voiceMuted});
  refreshVoiceMuteLabels(); renderLobbyNamePlates();
  toast(voiceMuted?'🔇 Stumm an':'🎙️ Stumm aus');
});
$('onlineVoiceAudio')?.addEventListener('click',()=>{
  unlockVoiceAudio();
  audioReturn='onlineLobby'; showScreen('audio');
});
$('voicePtt')?.addEventListener('click',e=>{
  voicePtt=!voicePtt; applyVoiceTrack();
  e.currentTarget.textContent='🎤 Push-to-Talk: '+
    (voicePtt?'An':'Aus');
  $('voicePttHold')?.classList.toggle('hidden',!voicePtt);
  if(voiceOn) setVoiceStatus(voicePtt
    ?'🎙️ Push-to-Talk an – Knopf gedrückt halten zum Sprechen.'
    :'🎙️ Voice an.');
});
{ const hold=$('voicePttHold');
  const on=e=>{ e.preventDefault(); voicePttHeld=true; };
  const off=()=>{ voicePttHeld=false; };
  hold?.addEventListener('pointerdown',on);
  hold?.addEventListener('pointerup',off);
  hold?.addEventListener('pointerleave',off);
  hold?.addEventListener('pointercancel',off);
}
$('voiceTestTone')?.addEventListener('click',()=>{
  unlockVoiceAudio();
  const id=Date.now()+'-'+Math.random().toString(36).slice(2,7);
  if(onlineSession?.send({type:'vtest',id},true)){
    showVoiceIndicator('me',0.8,false,900);
    toast('🔔 Testton gesendet');
    setVoiceStatus('🔔 Testton gesendet – warte auf '+
      'Empfangsbestätigung vom Mitspieler …');
  }else{
    playVoiceTestTone(false);
    setVoiceStatus('🔔 Testton lokal gespielt. Für den '+
      'Mitspieler erst Raum erstellen/beitreten.');
  }
});
$('voiceTtsSend')?.addEventListener('click',()=>{
  sendDeviceTts($('voiceTtsText')?.value);
});
$('voiceTtsStop')?.addEventListener('click',()=>{
  stopTtsPlayback();
  onlineSession?.send({type:'tts-stop'},true);
  setVoiceStatus('⏹ KI-Stimme unterbrochen.');
});
// Einladungslink ?join=CODE: Online oeffnen, Code vorbefuellen
{ const invite=typeof location!=='undefined'
    ?parseInviteCode(location.href):null;
  if(invite){
    versus='online';
    if($('onlineJoinCode')) $('onlineJoinCode').value=invite;
    setOnlineStep('join');
    setOnlineStatus(`Einladung zu Raum ${invite}: `+
      '„Raum beitreten“ antippen.');
    queueMicrotask(()=>showScreen('onlineJoin'));
  }
}
$('voiceAllow')?.addEventListener('click',async()=>{
  try{
    const stream=await getMicStream();
    if(onlineSession&&!voiceOn){
      // Erlaubnis allein startete keine Capture (Leon-Bug):
      // in Lobby/Session Voice direkt mit anschalten.
      voiceStream=stream; voiceOn=true; applyVoiceTrack();
      if(startWssVoiceCapture()) maybeStartVoiceCall();
    }else{ stream.getTracks().forEach(t=>t.stop());
      refreshAudioSession(); }
    if($('audioDeviceStatus')) $('audioDeviceStatus').textContent=
      voiceOn?'🎙️ Mikrofon zugelassen, Voice an – sprich los, deine Anzeige leuchtet grün.'
      :'Mikrofon zugelassen. Voice noch aus – in der Lobby „Voice an“ antippen.';
    if($('voiceStatus')) $('voiceStatus').textContent=
      voiceOn?'🎙️ Mikrofon zugelassen, Voice an.'
      :'Mikrofon zugelassen, Voice noch aus.';
    refreshAudioDevices();
  }catch{ if($('audioDeviceStatus')) $('audioDeviceStatus').textContent='Mikrofon nicht zugelassen – iPhone: Einstellungen > Safari > Mikrofon.'; }
});
$('voiceMicTest')?.addEventListener('click',async()=>{
  const bar=$('voiceLevelBar');
  try{
    const stream=await getMicStream();
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    const analyser=ctx.createAnalyser(); analyser.fftSize=256;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data=new Uint8Array(analyser.frequencyBinCount);
    const t0=performance.now();
    const tick=()=>{ analyser.getByteTimeDomainData(data);
      let peak=0; for(const v of data) peak=Math.max(peak,Math.abs(v-128)/128);
      if(bar) bar.style.width=Math.round(Math.min(1,peak*2.2)*100)+'%';
      if(peak>0.01) showVoiceIndicator('me',
        Math.min(1,peak*2.2),false,500);
      if(performance.now()-t0<5000) requestAnimationFrame(tick);
      else { stream.getTracks().forEach(t=>t.stop());
        refreshAudioSession(); ctx.close();
        if(bar) bar.style.width='0%'; } };
    tick();
    if($('audioDeviceStatus')) $('audioDeviceStatus').textContent='Mikrofon-Test läuft 5 Sekunden – sprich etwas.';
  }catch{ refreshAudioSession();
    if($('audioDeviceStatus')) $('audioDeviceStatus').textContent='Mikrofon-Test nicht möglich – Erlaubnis fehlt.'; }
});

// --- Foto-Modus Menue: Dummy auf Kugeloberflaeche ---
const photo={idx:1,yaw:0,pitch:0,roll:0,zoom:1,panX:0,panY:0};
function drawPhoto(){
  const c=$('photo3d'); if(!c) return;
  const g=c.getContext('2d'), [id,name,color]=CHARACTERS[photo.idx];
  const bg=$('photoBg')?.value||'kulisse';
  const grad=g.createLinearGradient(0,0,0,c.height);
  grad.addColorStop(0,bg==='white'?'#f8fafc':bg==='sunset'?'#7c2d12':'#0e1626');
  grad.addColorStop(1,bg==='white'?'#e2e8f0':'#1e3a5f');
  g.fillStyle=grad; g.fillRect(0,0,c.width,c.height);
  if(bg!=='none'&&bg!=='white'){
    // Kulisse rundum: Panorama-Shift modulo Periode, kein Flackern
    const shift=((photo.yaw/(Math.PI*2))*640%640+640)%640;
    for(let k=-1;k<3;k++) for(let i=0;i<8;i++){
      const x=k*640+i*80-shift, h=90+((i*53)%110);
      g.fillStyle=i%2?'#24344d':'#2d405f';
      g.fillRect(x,c.height-140-h,62,h+140);
      g.fillStyle='#ffd83d';
      for(let wy=0;wy<4;wy++) if((i+wy)%2) g.fillRect(x+10,c.height-120-h+wy*26,10,12);
    }
  }
  const pose=$('photoPose')?.value||'idle';
  const scale=3.4*photo.zoom*(1-Math.abs(photo.pitch)*0.15);
  g.save();
  g.translate(c.width/2+photo.panX,c.height/2+photo.panY);
  g.rotate(photo.roll);
  g.scale(Math.cos(photo.yaw)*scale||0.001,scale);
  g.translate(-18,-48);
  window.__snr2?.drawDummyAt(g,0,0,1,color,name,pose,id,0);
  g.restore();
  if($('photoName')) $('photoName').textContent=name;
}
// online-164: alle 19 Charaktere im Foto erreichbar (war %16,
// Detektiv/Rennfahrerin/Cyberpunk unerreichbar).
$('photoPrev')?.addEventListener('click',()=>{photo.idx=(photo.idx+CHARACTERS.length-1)%CHARACTERS.length;drawPhoto();});
$('photoNext')?.addEventListener('click',()=>{photo.idx=(photo.idx+1)%CHARACTERS.length;drawPhoto();});
// Foto neu zeichnen, sobald der Atlas da ist (kein Leerbild).
onAtlasLoad(()=>{ if(screen==='photo') drawPhoto(); });
for(const id of ['photoPose','photoBg']) $(id)?.addEventListener('change',drawPhoto);
$('photoZoom')?.addEventListener('input',e=>{photo.zoom=e.target.value/59;drawPhoto();});
$('photoRoll')?.addEventListener('input',e=>{photo.roll=e.target.value*Math.PI/180;drawPhoto();});
$('photoFov')?.addEventListener('input',drawPhoto);
$('photoReset')?.addEventListener('click',()=>{
  Object.assign(photo,{yaw:0,pitch:0,roll:0,zoom:1,panX:0,panY:0});drawPhoto();
});
$('photoShot')?.addEventListener('click',()=>{
  const a=document.createElement('a');
  a.download='sprite-n-run-foto.png';
  a.href=$('photo3d').toDataURL('image/png'); a.click();
});
$('photoScrollCue')?.addEventListener('click',()=>{
  $('photoControls')?.scrollIntoView({behavior:'smooth'});
});
// Gesten: 1 Finger X/Y, 2 Finger Kugel-Orbit + Pinch
function bindOrbit(el,onMove){
  const pointers=new Map(); let lastDist=0,lastMid=null;
  el?.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    el.setPointerCapture?.(e.pointerId);});
  el?.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    const prev=pointers.get(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const pts=[...pointers.values()];
    if(pts.length===1) onMove({panX:e.clientX-prev.x,panY:e.clientY-prev.y});
    else if(pts.length===2){
      const mid={x:(pts[0].x+pts[1].x)/2,y:(pts[0].y+pts[1].y)/2};
      const dist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(lastMid) onMove({yaw:(mid.x-lastMid.x)*0.01,pitch:(mid.y-lastMid.y)*0.01,
        zoom:lastDist?dist/lastDist:1});
      lastMid=mid; lastDist=dist;
    }
  });
  const end=e=>{pointers.delete(e.pointerId); if(pointers.size<2){lastMid=null;lastDist=0;}};
  el?.addEventListener('pointerup',end);
  el?.addEventListener('pointercancel',end);
}
bindOrbit($('photo3d'),d=>{
  if(d.panX!==undefined){photo.panX+=d.panX;photo.panY+=d.panY;}
  if(d.yaw!==undefined){photo.yaw+=d.yaw;
    photo.pitch=Math.max(-1.2,Math.min(1.2,photo.pitch+d.pitch));
    photo.zoom=Math.max(0.45,Math.min(2.2,photo.zoom*(d.zoom||1)));}
  drawPhoto();
});

// --- Pause + Foto/Einstellungen waehrend Spiel (1.0) ---
function pauseGame(){
  if(screen) return;
  if(onlineInMatch){
    onlineLocalPaused=true;
    onlineSession?.send({type:'pause'});
  }
  playMenuSound('pause');
  window.__snr2?.pause(); showScreen('pause');
  const s=window.__snr2?.state;
  if($('pauseSummary')&&s) $('pauseSummary').textContent=
    `${s.players[0].name} ${Math.ceil(s.players[0].percent ?? 500)}% · ${s.players[1].name} ${Math.ceil(s.players[1].percent ?? 500)}%`;
}
$('pauseResume')?.addEventListener('click',resumeGame);
$('pauseMainMenu')?.addEventListener('click',()=>{
  if(onlineInMatch||onlineSession)
    showLeaveOptions();
  else showScreen('main');
});
$('pauseSettings')?.addEventListener('click',()=>showScreen('pauseSettings'));
$('pauseMatchSettings')?.addEventListener('click',()=>{
  if(onlineInMatch){
    toast('Online gelten die Spieleinstellungen des Hosts – '+
      'im Match nicht änderbar (Sync).');
    return;
  }
  gameSettingsReturn='pauseSettings'; showScreen('gameSettings'); });
$('pauseAllSettings')?.addEventListener('click',()=>{
  settingsReturn='pauseSettings'; showScreen('settings'); });
$('pausePhoto')?.addEventListener('click',()=>{
  if(onlineInMatch){
    toast('Foto-Modus im Online-Match nicht möglich (Sync).');
    return;
  }
  showScreen(null);
  window.__snr2?.setPhoto(true);
  $('gamePhotoBar')?.classList.remove('hidden');
});
function exitGamePhoto(){
  window.__snr2?.setPhoto(false);
  $('gamePhotoBar')?.classList.add('hidden');
  showScreen('pause');
}
$('gamePhotoExit')?.addEventListener('click',exitGamePhoto);
$('gamePhotoShot')?.addEventListener('click',()=>{
  const bar=$('gamePhotoBar'); bar?.classList.add('hidden');
  requestAnimationFrame(()=>{
    const a=document.createElement('a');
    a.download='sprite-n-run-foto.png';
    a.href=$('game').toDataURL('image/png'); a.click();
    bar?.classList.remove('hidden');
  });
});
bindOrbit($('game'),d=>{
  const cam=window.__snr2?.photoCam; if(!cam?.active) return;
  if(d.panX!==undefined){cam.x-=d.panX/cam.zoom;cam.y-=d.panY/cam.zoom;}
  if(d.yaw!==undefined){cam.yaw+=d.yaw;
    cam.pitch=Math.max(-1.2,Math.min(1.2,cam.pitch+d.pitch));
    cam.zoom=Math.max(0.2,Math.min(2.5,cam.zoom*(d.zoom||1)));}
});
addEventListener('keydown',e=>{
  if(chatOpen) return;
  if(window.__snr2?.photoCam?.active){
    const cam=window.__snr2.photoCam, sp=28/cam.zoom;
    if(e.code==='KeyA'||e.code==='ArrowLeft') cam.x-=sp;
    if(e.code==='KeyD'||e.code==='ArrowRight') cam.x+=sp;
    if(e.code==='KeyW'||e.code==='ArrowUp') cam.y-=sp;
    if(e.code==='KeyS'||e.code==='ArrowDown') cam.y+=sp;
    if(e.code==='KeyQ') cam.zoom=Math.max(0.2,cam.zoom*0.92);
    if(e.code==='KeyE') cam.zoom=Math.min(2.5,cam.zoom*1.08);
    if(e.code==='KeyF'||e.code==='Enter') $('gamePhotoShot')?.click();
    if(e.code==='Escape') exitGamePhoto();
    return;
  }
  if(e.code==='Escape'&&screen==='character') backChar(0);
  else if(e.code==='Escape'&&screen) goBack();
});
// Toolbar wie 1.0
$('menuButton')?.addEventListener('click',()=>{
  if(onlineInMatch||onlineSession)
    showLeaveOptions();
  else if(!screen)
    confirmLeave('Spiel verlassen und ins Hauptmenü?',
      ()=>{ window.__snr2?.pause(); showScreen('main'); });
  else { window.__snr2?.pause(); showScreen('main'); }
});
$('pauseButton')?.addEventListener('click',pauseGame);
document.querySelectorAll('.game-pause-button').forEach(b=>
  b.addEventListener('click',pauseGame)); // Pause-Knopf je Spieler
$('restartButton')?.addEventListener('click',()=>{
  if(onlineInMatch)
    showLeaveOptions();
  else startMatch();
});
$('soundButton')?.addEventListener('click',()=>{selection.sound=!selection.sound;saveSelection();
  toast(selection.sound?'🔊 Sound an':'🔇 Sound aus');applyMusic();});
$('controlsButton2')?.addEventListener('click',()=>{controlsReturn=screen||'main';showScreen('controlsHub');});
$('rotateButton')?.addEventListener('click',()=>toast('Handy drehen – Querformat spielt sich am besten.'));
$('fullscreenButton')?.addEventListener('click',()=>
  document.documentElement.requestFullscreen?.().catch(()=>{}));

// --- Weiter/Beenden nach Punkt-Animation (Leon, 2026-12-29) ---
// Animation laeuft in der Sim (basic.js), danach erscheint
// dieses Balken-Menue. Weiter geht als Sprung-Eingabe durch
// den Input-Kanal (online muessen beide Weiter waehlen),
// Beenden geht sauber ins Menue bzw. online in die Lobby.
let roundMenuShownFor=null;
function pollRoundMenu(){
  const st=window.__snr2?.state;
  const im=st?.roundIntermission;
  const show=!!im&&im.phase==='menu'&&!im.matchOver&&!screen;
  if(show&&!roundMenuOpen){
    roundMenuOpen=true; roundMenuShownFor=im;
    $('roundMenu')?.classList.remove('hidden');
    if($('roundMenuTitle'))
      $('roundMenuTitle').textContent=`⭐ Punkt für ${im.winnerName}!`;
    if($('roundMenuSub'))
      $('roundMenuSub').textContent='Punktestand '+
        st.players.map((pl,i)=>`${pl.name} ${im.score[i]||0}`)
          .join(' : ')+` · Runde ${st.round} wartet`+
        (st.randomMap?` · 🎲 ${st.mapName}`:'')+
        (st.mode==='online'?' · beide wählen Weiter':'');
    window.__snrNavSetFocus?.('roundContinue',false);
    playMenuSound('confirm');
  }else if(!show&&roundMenuOpen){
    roundMenuOpen=false; roundMenuShownFor=null;
    $('roundMenu')?.classList.add('hidden');
  }
}
if(typeof setInterval==='function') setInterval(pollRoundMenu,150);
$('roundContinue')?.addEventListener('click',()=>{
  playMenuSound('confirm');
  window.__snr2?.roundContinue?.();
  if(onlineInMatch)
    toast('▶ Weiter gewählt – warte auf Mitspieler …');
});
$('roundQuit')?.addEventListener('click',()=>{
  playMenuSound('back');
  roundMenuOpen=false;
  $('roundMenu')?.classList.add('hidden');
  if(onlineInMatch){
    showLeaveOptions(()=>{ roundMenuOpen=true;
        $('roundMenu')?.classList.remove('hidden'); });
  }else{
    window.__snr2?.pause?.();
    showScreen('main');
  }
});
// --- Winner Screen wie 1.0: Stats, beide bestaetigen, Map-Wahl ---
let resultConfirms=[false,false];
function showResult(state){
  if(state.mode==='online'){ onlineMatchRunning=false;
    onlineLobbyOnly=false; onlineRemoteLobbyOnly=false;
    onlineStoredSnapshot=null; onlineReconnectPending=false; }
  resultConfirms=[false,false];
  const w=state.winner, [a,b]=state.players;
  if($('resultWinner')) $('resultWinner').textContent=`${w.name} gewinnt!`;
  if($('resultSub')) $('resultSub').textContent=state.mode==='online'
    ?`${a.name} (${charName(a.charId)}) vs. ${b.name} (${charName(b.charId)}) · ${state.mapName}`
    :`${charName(selection.characters[0])} vs. ${charName(selection.characters[1])} · ${selection.course}`;
  const hero=$('resultHero');
  if(hero){
    const g=hero.getContext('2d'); g.clearRect(0,0,hero.width,hero.height);
    const idx=state.mode==='online'?w.charId:(w.id===0?selection.characters[0]:selection.characters[1]);
    const color=(CHARACTERS.find(c=>c[0]===idx)||[])[2]||'#3b82f6';
    const drawHero=()=>{ g.clearRect(0,0,hero.width,hero.height);
      window.__snr2?.drawDummyAt(g,hero.width/2-36,40,2,color,w.name,'win',idx,w.id); };
    drawHero();
    // Winner-Held neu zeichnen, sobald sein Atlas geladen ist.
    if(!atlasReady(idx)){ const off=onAtlasLoad(done=>{
      if(done===idx||done==='idle-strip'){ off();
        if(screen==='result') drawHero(); } }); }
  }
  const stats=$('resultStats');
  if(stats) stats.innerHTML=
    `<div class="result-row"><span></span><strong>P1</strong><strong>${state.mode==='cpu'?'CPU':'P2'}</strong></div>
     <div class="result-row"><span>Rundensiege</span><span>${a.roundWins||0}/${state.roundsToWin||1}</span><span>${b.roundWins||0}/${state.roundsToWin||1}</span></div>
     <div class="result-row"><span>Sprites</span><span>${a.sprites||0}/${state.spritesToWin||5}</span><span>${b.sprites||0}/${state.spritesToWin||5}</span></div>
     <div class="result-row"><span>Leben übrig</span><span>${(state.livesSetting??a.lives)>=100?'∞':a.lives}</span><span>${(state.livesSetting??b.lives)>=100?'∞':b.lives}</span></div>
     <div class="result-row"><span>K.O.</span><span>${a.kos}</span><span>${b.kos}</span></div>
     <div class="result-row"><span>Prozent übrig</span><span>${Math.max(0,Math.ceil(a.percent ?? 500))}%</span><span>${Math.max(0,Math.ceil(b.percent ?? 500))}%</span></div>`;
  const nav=$('resultConfirms');
  if(nav){
    nav.innerHTML='';
    // Weiter/Beenden auch beim Match-Sieg (Leon): Weiter =
    // Rematch bzw. online zurueck in die Lobby zum erneuten
    // Bereit, Beenden = Hauptmenue (online sauber trennen).
    const mkBtn=(label,cls,fn)=>{
      const btn=document.createElement('button');
      btn.type='button'; btn.className='menu-item menu-bar '+cls;
      btn.textContent=label;
      btn.addEventListener('click',fn);
      nav.appendChild(btn); return btn;
    };
    if(state.mode==='online'){
      mkBtn('▶ Weiter – zurück in die Lobby','primary',()=>{
        onlineSession?.send({type:'result-ok'});
        onlineBackToLobby('Zurück in der Lobby – erneut bereit?');
      });
      mkBtn('✕ Beenden – Hauptmenü','',()=>{
        showLeaveOptions();
      });
    }else{
      mkBtn('▶ Weiter – Rematch','primary',()=>{ startMatch(); });
      mkBtn('✕ Beenden – Hauptmenü','',()=>{ showScreen('main'); });
    }
  }
  // Match-Ende-Sound (Sound/Map-Runde): Victory-Fanfare nur,
  // wenn ein lokaler Spieler gewonnen hat, sonst Defeat-
  // Thema + Moll-Jingle. Online ist Host Slot 0, Gast Slot 1;
  // lokal entscheidet das Slot-Modell (CPU-Sieg = Defeat).
  // Das Thema laeuft auf dem Winner Screen weiter (showScreen
  // ueberschreibt result nicht mit dem Main Theme), Rematch/
  // Lobby/Hauptmenue wechseln die Musik wie bisher.
  const localSlots=state.mode==='online'
    ?[onlineRole==='guest'?1:0]:slotModel().humans;
  const endKind=matchEndKindFor(w.id,localSlots);
  setMusic(endKind);
  try { if (selection.sound) {
    if(endKind==='victory') music.jingle('win');
    else music.jingle('defeat');
  } } catch {}
  showScreen('result');
}
// Sprite im Startmenue (Leon, 2026-12-29): zwischen den
// Characteren ueber dem Schriftzug, grosse Seelen-Flamme mit
// Flackern, Funken und Lichtpuls (drawSoulSprite, wie im Spiel).
{ const c=$('titleFlame');
  if(c){ const g=c.getContext('2d');
    const tick=now=>{ if(screen==='title'){
        g.clearRect(0,0,c.width,c.height);
        drawSoulSprite(g,c.width/2,c.height/2+16,76,now/1000,2.7);
      } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}
// Titel-Helden aus Portraits
preloadIdleStrip(); // alle Anzeigeorte: aktuelle Sprites, 103KB statt 19 Atlanten
for(const [id,charId] of [['titleHero1','leon'],['titleHero2','mori'],['titleHero3','can'],['titleHero4','marek'],['titleHero5','bollec'],
    ['menuHero1','leon'],['menuHero2','eduard']]){
  const c=$(id); if(!c) continue;
  const g=c.getContext('2d');
  const scale=Math.min(c.width/92,c.height/128);
  const draw=()=>{ g.clearRect(0,0,c.width,c.height);
    drawPortrait(g,charId,null,c.width/2-18*scale,c.height-100*scale,scale,
      (typeof performance!=='undefined'?performance.now():Date.now())/1000); };
  draw(); registerPortrait(c,draw);
  if(!atlasReady(charId)){ const off=onAtlasLoad(done=>{
    if(done===charId||done==='idle-strip'){ off(); draw(); } }); }
}
// Menue-Backdrop: alle 19 Figuren (Can 3., Marek 4., Bollec 5.) (Leon: Lettering + alle,
// nur neue Sprites, keine alten Portrait-Bilder mehr im HTML)
{ const host=$('menuBackdropChars');
  if(host) for(const [id] of CHARACTERS)
    host.appendChild(portraitCanvas(id,120,168)); }
$('menuBackTop')?.addEventListener('click',goBack);
// Controller + Tastatur im Menue (Leon: Controller ging im Menue
// nicht korrekt). Wie 1.0: Steuerkreuz/Stick bewegt den neon-
// orangenen Fokus, Bestaetigen/Zurueck je Controller-Typ
// (Switch A/B, Xbox A/B, PlayStation Kreuz/Kreis), Bumper wechseln
// im Editor den Spieler, Start/Plus/Menu/Options = Pause bzw.
// Start. Zurueck in jedem Menue, NICHT im Spiel; im Pause-Menue
// setzt Zurueck/Bestaetigen das Spiel fort. Waehrend einer
// Belegung navigiert nichts – der Druck belegt die Aktion.
let navBindings=loadBindings();
addEventListener('snr-bindings',()=>{navBindings=loadBindings();});
window.__snrNavReset=()=>{navFocusKey=null;navFocusIndex=0;
  navPlayerRowKey='player-0';};
let navPrev={},navFocusKey=null,navFocusIndex=0,navRepeatAt=0,
  navRepeatDir=null,navPlayerRowKey='player-0';
const navVisible=el=>!!el&&!el.disabled&&
  !el.classList?.contains('hidden')&&
  el.getClientRects?.().length>0&&
  getComputedStyle(el).visibility!=='hidden';
function navFocusList(){
  const root=friendsOpen?$('friendsPanel')
    :difficultyOpen?$('difficultyPopup')
    :roundMenuOpen?$('roundMenu')
    :editorOpen()?$('editorPanel')
    :screen?screenEls[screen]:null;
  if(!root) return [];
  return [...root.querySelectorAll(
    'button,summary[data-focus-key],.setting-row,'+
    'input[type="range"],input[type="checkbox"],select')]
    .filter(el=>navVisible(el)&&
      !el.closest?.('#editorLayoutTop')&&
      el.id!=='menuBackTop'&&
      // Innere Slider einer Einstellungs-Zeile sind kein eigener
      // Cursor-Punkt: die Zeile selbst ist der Punkt, links/rechts
      // stellt den Wert. Grafik-Schritt-Knoepfe ebenso nur Touch,
      // der FOV-Regler ist der Punkt in der Tabelle.
      !(el.type==='range'&&el.closest?.('.setting-row'))&&
      !el.classList?.contains('graphics-step'));
}
// Oben/Unten-Logik in jedem Auswahlmenue (Leon, wie in der
// Charakterwahl): Runter von einem oberen Punkt/einer oberen
// Reihe springt sofort zum ersten auswaehlbaren Punkt darunter,
// hoch von egal welchem Punkt am obersten Rand der Auswahl
// darunter sofort zum ersten Punkt darueber. Innerhalb einer
// Liste/eines Rasters geht hoch/runter zur Zeile darueber/
// darunter (Raster: gleiche Spalte), links/rechts in der Reihe.
// Gruppen = die Auswahl-Bereiche eines Menues (Balken-Liste,
// Raster, Tabelle, Tab-Reihe ...). Reine Funktion, testbar.
const NAV_GROUP_SEL='.fly-menu,.menu-list,.map-grid,.item-grid,'+
  '.profile-tabs,.profile-pick-grid,.achievement-grid,.photo-controls,'+
  '.hud-player-tabs,.hud-element-tabs,.hud-controls,.graphics-table,'+
  '.lobby-filters,.lobby-list,.lobby-friends,.online-actions,'+
  '.result-confirms,.char-panel,.mods-panel,.menu-card,.editor-topbar,'+
  '.mapping-table,.touch-layout-canvas,.touch-layout-controls,'+
  '.difficulty-levels,.voice-box';
const navGroupOf=el=>el.closest?.(NAV_GROUP_SEL)||el.parentElement||el;
function navSpatialTarget(items,current,dir){
  if(!items.length) return -1;
  const cur=items[Math.max(0,Math.min(current,items.length-1))];
  const cx=it=>it.left+it.width/2, cy=it=>it.top+it.height/2;
  const tol=it=>Math.max(8,Math.min(cur.height,it.height)*0.35);
  if(dir==='left'||dir==='right'){
    const side=dir==='right'?1:-1;
    const mates=items.map((it,i)=>({it,i}))
      .filter(({it,i})=>i!==current&&
        Math.abs(cy(it)-cy(cur))<=tol(it)&&
        (cx(it)-cx(cur))*side>4)
      .sort((a,b)=>Math.abs(cx(a.it)-cx(cur))-
        Math.abs(cx(b.it)-cx(cur))||a.i-b.i);
    if(mates.length) return mates[0].i;
    // Einzeilige Reihe (Tabs/obere Punkte): am Ende in der
    // Reihe wrappen. Raster: naechster Punkt in Leserichtung
    // (erste Spalte der naechsten Zeile), Liste: naechster Punkt.
    const groupItems=items.filter(it=>it.group===cur.group);
    const singleRow=groupItems.every(it=>
      Math.abs(cy(it)-cy(cur))<=tol(it));
    if(singleRow&&groupItems.length>1){
      const row=items.map((it,i)=>({it,i}))
        .filter(({it})=>Math.abs(cy(it)-cy(cur))<=tol(it))
        .sort((a,b)=>cx(a.it)-cx(b.it));
      return side>0?row[0].i:row[row.length-1].i;
    }
    return (current+side+items.length)%items.length;
  }
  const down=dir==='down', sign=down?1:-1;
  const inGroup=items.map((it,i)=>({it,i}))
    .filter(({it})=>it.group===cur.group);
  const beyond=inGroup.filter(({it,i})=>i!==current&&
    (cy(it)-cy(cur))*sign>tol(it));
  if(beyond.length){
    // Innerhalb der Liste/des Rasters: naechste Zeile, darin
    // die naechste Spalte zum aktuellen Punkt.
    const rowY=down?Math.min(...beyond.map(({it})=>cy(it)))
      :Math.max(...beyond.map(({it})=>cy(it)));
    const row=beyond.filter(({it})=>Math.abs(cy(it)-rowY)<=tol(it))
      .sort((a,b)=>Math.abs(cx(a.it)-cx(cur))-
        Math.abs(cx(b.it)-cx(cur))||a.i-b.i);
    return row[0].i;
  }
  // Oberster/unterster Rand der Gruppe: sofort zum ersten Punkt
  // der Gruppe darunter/darueber (wie Map -> erster Character
  // und oberste Character-Reihe -> Map), mit Wrap ans andere Ende.
  const groups=[];
  for(const it of items) if(!groups.includes(it.group)) groups.push(it.group);
  const gi=groups.indexOf(cur.group);
  const nextGroup=groups[(gi+sign+groups.length)%groups.length];
  if(nextGroup===cur.group)
    return down?inGroup[0].i:inGroup[inGroup.length-1].i;
  return items.findIndex(it=>it.group===nextGroup);
}
const navKeyOf=el=>el?.dataset?.focusKey||el?.id||
  (el?.dataset?.level?'difficulty-'+el.dataset.level:null)||
  (el?.dataset?.bindPlayer!==undefined
    ?'player-'+el.dataset.bindPlayer:null)||
  (el?.dataset?.action?'bind-'+el.dataset.action:null)||
  el?.textContent?.trim().slice(0,40)||null;
// Controller-Belegung (Leon, 2026-12-29): Der Cursor wandert
// nicht nach unten, die Tabelle bewegt sich so, dass die
// gewaehlte Zeile immer genau im Zentrum des verfuegbaren
// Bereichs unterhalb der Controller-Anzeige (obere Haelfte)
// steht und nie mit ihr ueberlappt. Nur Controller, nicht
// Maus/Touch/Tastatur.
function padBindTargetCenter(viewportHeight,overlayBottom=0){
  const availTop=Math.max(viewportHeight/2,overlayBottom||0);
  return (availTop+viewportHeight)/2;
}
function centerPadBindRow(panel,row){
  if(!panel||!row) return null;
  panel.classList.add('pad-bind-centering');
  const overlay=document.querySelector(
    '#editorLayoutTop.capture-overlay');
  const overlayBottom=overlay
    ?overlay.getBoundingClientRect().bottom+8:0;
  const target=padBindTargetCenter(window.innerHeight,overlayBottom);
  const spacer=panel.querySelector('.pad-bind-spacer');
  let rect=row.getBoundingClientRect();
  let delta=rect.top+rect.height/2-target;
  if(spacer&&panel.scrollTop+delta<0){
    // Erste Zeilen: Platz oben schaffen, damit sie trotz
    // Scroll-Anfang exakt ins Zentrum ruecken koennen.
    spacer.style.height=
      (spacer.offsetHeight-(panel.scrollTop+delta))+'px';
    rect=row.getBoundingClientRect();
    delta=rect.top+rect.height/2-target;
  }
  panel.scrollTop+=delta;
  return target;
}
function navEnsureVisible(el){
  const panel=el.closest?.('#editorPanel');
  if(panel?.classList.contains('pad-bind-center')){
    const row=el.closest?.('.mapping-row');
    if(row){ centerPadBindRow(panel,row); return; }
    if(el.closest?.('.editor-topbar')){
      // Zurueck in Spieler-Zeile/Fertig: Normalansicht oben.
      panel.classList.remove('pad-bind-centering');
      const spacer=panel.querySelector('.pad-bind-spacer');
      if(spacer) spacer.style.height='0px';
      panel.scrollTop=0;
      return;
    }
  }
  // Nur minimal nachscrollen, wenn Fokus wirklich aus dem
  // sichtbaren Bereich wandert – kein Sprung nach oben (Leon).
  if(panel){
    const pr=panel.getBoundingClientRect();
    const er=el.getBoundingClientRect();
    if(er.top<pr.top) panel.scrollTop-=pr.top-er.top+8;
    else if(er.bottom>pr.bottom) panel.scrollTop+=er.bottom-pr.bottom+8;
    return;
  }
  el.scrollIntoView?.({block:'nearest',behavior:'auto'});
}
function navPaint(list,scroll=true){
  // Genau ein Fokus im ganzen Bild (Leon): alter Fokus auf
  // anderen Screens wird entfernt, nicht nur in dieser Liste.
  const current=list[navFocusIndex];
  document.querySelectorAll('.pad-focused,.editor-focus')
    .forEach(el=>{ if(el!==current&&
      !current?.closest?.('.multi-check')?.contains(el)&&
      el!==current?.closest?.('.multi-check')){
        el.classList.remove('pad-focused','editor-focus');
      }});
  list.forEach((el,i)=>{
    const on=i===navFocusIndex;
    el.classList.toggle('pad-focused',on);
    el.classList.toggle('editor-focus',on);
    el.closest?.('.multi-check')?.classList.toggle('pad-focused',on);
    if(on){
      const key=navKeyOf(el);
      if(key==='editorDone'||/^player-[0-3]$/.test(key||''))
        navPlayerRowKey=key;
      if(scroll) navEnsureVisible(el);
      const root=el.closest?.('[data-screen]');
      const bar=isBar(el)?el:el.closest?.('.cat-bar');
      if(root&&(isDimRoot(root)||root.dataset?.screen==='main')&&bar) selectMenuPoint(bar,root);
    }
  });
}
function navSyncFocus(scroll=true){
  const list=navFocusList();
  if(!list.length){ navFocusKey=null; return list; }
  let idx=navFocusKey
    ?list.findIndex(el=>navKeyOf(el)===navFocusKey):-1;
  if(idx<0) idx=Math.min(navFocusIndex,list.length-1);
  navFocusIndex=Math.max(0,idx);
  navFocusKey=navKeyOf(list[navFocusIndex]);
  navPaint(list,scroll);
  return list;
}
window.__snrNavGetFocus=()=>navFocusKey;
window.__snrNavSetFocus=(key,scroll=false)=>{
  const list=navFocusList();
  const idx=list.findIndex(el=>navKeyOf(el)===key);
  if(idx<0) return false;
  navFocusIndex=idx; navFocusKey=key; navPaint(list,scroll);
  return true;
};
// Maus-Hover bewegt den Menue-Cursor (Leon online-41): nur echte
// Maus, kein Touch-Pen; Auswahl/Groesse folgen sofort dem Hover.
document.addEventListener('pointerover',e=>{
  if(e.pointerType&&e.pointerType!=='mouse') return;
  const el=e.target.closest?.('button,.setting-row,select');
  if(!el||el.disabled||el.id==='menuBackTop') return;
  const list=navFocusList(), idx=list.indexOf(el);
  if(idx<0||(idx===navFocusIndex&&el.classList.contains('pad-focused'))) return;
  navFocusIndex=idx; navFocusKey=navKeyOf(el); navPaint(list,false);
},true);
// Belegungstabelle (Leon, Funktionsmodell 2026-12-27):
// Oben/unten wechselt zur darueber/darunter liegenden Funktion:
// Neu belegen runter = Mehrfach derselben Aktion, Mehrfach runter
// = Neu belegen der naechsten Aktion (und hoch umgekehrt). Vom X
// aus geht oben/unten immer zum naechsten X. Links/rechts: vom X
// zur Mehrfachauswahl direkt daneben, von Neu belegen oder
// Mehrfach zum X derselben Tastenbelegung. Spieler 1-4 und Fertig
// nur links/rechts, runter von dort zum ersten Belegungs-Knopf.
const NAV_TABLE_RE=/^(bind|multi|del)-(.+)$/;
const NAV_PLAYER_ROW=['player-0','player-1','player-2','player-3',
  'editorDone'];
function navEditorTarget(key,dir,playerRowKey){
  const rowIdx=NAV_PLAYER_ROW.indexOf(key);
  if(rowIdx>=0){
    if(dir==='down') return 'bind-'+BIND_ACTIONS[0];
    if(dir==='up') return key; // in der Spieler-Zeile bleiben
    const delta=dir==='right'?1:-1;
    return NAV_PLAYER_ROW[(rowIdx+delta+NAV_PLAYER_ROW.length)%
      NAV_PLAYER_ROW.length];
  }
  const m=NAV_TABLE_RE.exec(key||''); if(!m) return null;
  const col=m[1],row=BIND_ACTIONS.indexOf(m[2]);
  if(row<0) return null;
  if(dir==='left'||dir==='right')
    return (col==='del'?'multi-':'del-')+m[2];
  const back=NAV_PLAYER_ROW.includes(playerRowKey)
    ?playerRowKey:'player-0';
  if(col==='del'){
    const next=row+(dir==='down'?1:-1);
    return next<0||next>=BIND_ACTIONS.length
      ?back:'del-'+BIND_ACTIONS[next];
  }
  if(dir==='down'){
    if(col==='bind') return 'multi-'+m[2];
    return row+1>=BIND_ACTIONS.length
      ?back:'bind-'+BIND_ACTIONS[row+1];
  }
  if(col==='multi') return 'bind-'+m[2];
  return row-1<0?back:'multi-'+BIND_ACTIONS[row-1];
}
const keyboardPlayer=()=>selection.mode==='cpu'?0
  :Math.max(0,deviceAssign.indexOf('keyboard'));
function navMove(dir,player=keyboardPlayer()){
  if(difficultyOpen){
    // Balken: links/rechts Stufe, hoch zum sichtbaren
    // Zurueckknopf oben rechts, runter zum Bestaetigen.
    // Der Controller bewegt hier nie Spieler-Cursor (Leon).
    const list=navSyncFocus(false); if(!list.length) return;
    const el=list[navFocusIndex];
    if(dir==='left'||dir==='right'){
      if(el?.dataset?.level)
        setDifficulty(currentDifficultyLevel()+(dir==='right'?1:-1));
      return;
    }
    const segmentIndex=list.findIndex(e=>e.dataset?.level===
      String(currentDifficultyLevel()));
    const target=el?.id==='difficultyBack'
      ?(dir==='down'?segmentIndex:navFocusIndex)
      :el?.id==='difficultyConfirm'
        ?(dir==='up'?segmentIndex:navFocusIndex)
        :dir==='down'
          ?list.findIndex(e=>e.id==='difficultyConfirm')
          :list.findIndex(e=>e.id==='difficultyBack');
    if(target>=0&&target!==navFocusIndex){
      navFocusIndex=target; navFocusKey=navKeyOf(list[target]);
      navPaint(list,true); playMenuSound('nav');
    }
    return;
  }
  playMenuSound('nav'); // Auswahl bewegen (Tastatur/Controller)
  if(screen==='character'&&!editorOpen()){
    moveCharCursor(player,dir); return;
  }
  const list=navSyncFocus(false); if(!list.length) return;
  const el=list[navFocusIndex];
  if(editorOpen()){
    // Stick-Panel ueber der Belegung (online-99):
    // Spielerzeile -> Panel -> Switches -> Tabelle.
    const panelEl=document.querySelector('#edRstickAttack');
    if(panelEl){
      const open=panelEl.open;
      const first='bind-'+BIND_ACTIONS[0];
      let jump=null;
      if(NAV_PLAYER_ROW.includes(navFocusKey)&&dir==='down')
        jump='rstick-panel';
      else if(navFocusKey==='rstick-panel')
        jump=dir==='down'?(open?'rstick-up':first)
          :dir==='up'?navPlayerRowKey:null;
      else if(navFocusKey==='rstick-up'&&dir==='up')
        jump='rstick-panel';
      else if(navFocusKey==='rstick-down'&&dir==='down')
        jump=first;
      else if(dir==='up'&&[first,'multi-'+BIND_ACTIONS[0],
          'del-'+BIND_ACTIONS[0]].includes(navFocusKey))
        jump=open?'rstick-down':'rstick-panel';
      if(jump){
        if(jump!==navFocusKey)
          window.__snrNavSetFocus(jump,true);
        return;
      }
    }
    const target=navEditorTarget(navFocusKey,dir,navPlayerRowKey);
    if(target){
      if(target!==navFocusKey)
        window.__snrNavSetFocus(target,true);
      return;
    }
  }
  if((dir==='left'||dir==='right')&&el){
    if(el.type==='range'){
      const step=Number(el.step)||1;
      el.value=Number(el.value)+(dir==='right'?step:-step);
      el.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    if(el.tagName==='SELECT'){
      el.selectedIndex=(el.selectedIndex+
        (dir==='right'?1:-1)+el.options.length)%el.options.length;
      el.dispatchEvent(new Event('change',{bubbles:true}));
      return;
    }
    if(el.dataset?.setting){
      // Einstellungs-Zeile: links/rechts stellt den Wert,
      // hoch/runter wechselt die Zeile (Leon-Logik).
      adjustSetting(el.dataset.setting,dir==='right'?1:-1);
      return;
    }
  }
  // Raeumliche Oben/Unten-Logik fuer jedes Auswahlmenue (Leon).
  const groupIds=new Map();
  const items=list.map(item=>{
    const r=item.getBoundingClientRect();
    const group=navGroupOf(item);
    if(!groupIds.has(group)) groupIds.set(group,groupIds.size);
    return {left:r.left,top:r.top,width:r.width,height:r.height,
      group:groupIds.get(group)};
  });
  const target=navSpatialTarget(items,navFocusIndex,dir);
  if(target>=0){
    navFocusIndex=target;
    navFocusKey=navKeyOf(list[navFocusIndex]);
    navPaint(list,true);
  }
}
function navConfirm(player=keyboardPlayer()){
  if(difficultyOpen){
    const list=navSyncFocus(false);
    const el=list[navFocusIndex];
    if(el?.id==='difficultyBack'||el?.id==='difficultyConfirm')
      el.click?.();
    else $('difficultyConfirm')?.click();
    return;
  }
  if(screen==='title'){ showScreen('main'); return; }
  if(screen==='deviceAssign'){
    // Sichtbare Reaktion beim Druecken (Leon): Indikator blitzt.
    const list=navSyncFocus(false);
    const el=list[navFocusIndex];
    if(el){ el.classList.add('nav-pressed');
      setTimeout(()=>el.classList.remove('nav-pressed'),180);
      el.click?.(); }
    return;
  }
  if(screen==='character'&&!editorOpen()){
    if($('startBar')&&!$('startBar').classList.contains('hidden')&&
       allChosenReady()&&charZone[player]==='chars'&&
       (chosen[player]||player===0)){
      // Alle gewaehlt + nochmal bestaetigen = Start
      $('startBar').click(); return;
    }
    confirmChar(player); return;
  }
  const list=navSyncFocus();
  const el=list[navFocusIndex];
  if(el){ el.click?.(); return; }
  if(screen==='pause') resumeGame();
}
function navBack(player=keyboardPlayer()){
  if(difficultyOpen){ backCharChain(); return; }
  if(friendsOpen){ closeFriends(); return; }
  if(screen==='deviceAssign'&&deviceAssignOpen>=0){
    // Zurueck schliesst Dropdown ohne Aenderung, Fokus kehrt
    // auf die Tabellenzeile zurueck (Leon).
    const rowPlayer=deviceAssignOpen; deviceAssignOpen=-1;
    renderDeviceAssign();
    const row=document.querySelector(
      `.device-assign-row[data-player="${rowPlayer}"]`);
    if(row){ selectMenuPoint(row,$('screenDeviceAssign'));
      window.__snrNavSetFocus?.('device-row-'+rowPlayer,true); }
    return;
  }
  if(screen==='character'&&!editorOpen()){ backChar(player); return; }
  if(editorOpen()||screen) goBack(); // Pause: weiter spielen
  else if(window.__snr2?.photoCam?.active) exitGamePhoto();
  // sonst Gameplay: Zurueck macht hier nichts
}
function navStart(){
  if(difficultyOpen){ $('difficultyConfirm')?.click(); return; }
  if(screen==='character'&&$('startBar')&&
     !$('startBar').classList.contains('hidden')){
    $('startBar').click(); return;
  }
  if(screen==='pause') resumeGame();
  else if(!screen&&!editorOpen()&&
          !window.__snr2?.photoCam?.active) pauseGame();
  else if(screen==='title') showScreen('main');
}
// Welcher Spieler gehoert zu diesem Controller? Im CPU-/Solo-
// Modus steuert der effektive P1-Controller P1 (auch wenn er in
// der Tabelle an P2 haengt), sonst gilt die Zuordnung exakt.
function padPlayerFor(idx,connectedCount=connectedPads().length){
  if(selection.mode==='cpu')
    return idx===effectivePadIndex(0,deviceAssign,'cpu',inputMode,
      connectedCount)?0:-1;
  return deviceAssign.indexOf('pad'+idx);
}
let pads0Cache=[];
function pollPadMenu(){
  requestAnimationFrame(pollPadMenu);
  const bindings=navBindings;
  // Chat-Aktion per Controller (Leon online-41): belegbarer
  // Knopf (Standard Minus/View/Create) oeffnet/schliesst den
  // Chat in Lobby und Spiel, auch wenn er offen ist.
  {
    const pads0=connectedPads(); pads0Cache=pads0;
    const chatPressed=pads0.some((pd,idx)=>{
      const pl=padPlayerFor(idx,pads0.length);
      return pl>=0&&(bindings.pad[pl]?.Chat||[]).some(i=>
        typeof i==='number'&&!!pd?.buttons?.[i]?.pressed); });
    if(!window.__snrBindingCapture&&chatPressed&&
       !navPrev.chatBind&&chatIsAvailable())
      chatOpen?closeChat():openChat();
    navPrev.chatBind=chatPressed;
  }
  if(chatOpen) return;
  // Erster gelisteter Controller steuert das Menue; im 2P-Modus
  // ist das P2 (P1 = Tastatur+Maus), gegen CPU ist es P1.
  const pads=pads0Cache;
  const navPlayer=selection.mode==='cpu'?0
    :Math.max(0,deviceAssign.findIndex(d=>d.startsWith('pad')));
  const navPadIndex=effectivePadIndex(navPlayer,deviceAssign,
    selection.mode,inputMode,pads.length);
  const pad=pads[navPadIndex>=0?navPadIndex:0]||null;
  const type=effectivePadType(bindings,navPlayer,pad);
  const def=PAD_TYPES[type];
  const pressed=i=>!!pad?.buttons?.[i]?.pressed;
  const ax=(pad?.axes?.[0]||0)-bindings.calibration[navPlayer].left.x;
  const ay=(pad?.axes?.[1]||0)-bindings.calibration[navPlayer].left.y;
  const stickDz=Math.max(0.55,bindings.deadzone[navPlayer].left);
  const stickDir=Math.max(Math.abs(ax),Math.abs(ay))<=stickDz?null
    :Math.abs(ax)>Math.abs(ay)?(ax<0?'left':'right')
    :(ay<0?'up':'down');
  const dirs={
    up:pressed(12)||stickDir==='up',
    down:pressed(13)||stickDir==='down',
    left:pressed(14)||stickDir==='left',
    right:pressed(15)||stickDir==='right'};
  const now=Date.now();
  const capturing=!!window.__snrBindingCapture;
  const inMenu=editorOpen()||!!screen||roundMenuOpen;
  const screenBefore=screen;
  if(!capturing&&inMenu&&screen==='character'&&!editorOpen()&&
     !difficultyOpen){
    // Jeder echte Spieler bewegt nur seinen eigenen Cursor
    // mit seinem Controller (Leon): Nur-Controller Controller
    // i = Pi, sonst Controller i = P(i+1), Tastatur/Touch = P1.
    pads.forEach((pd,idx)=>{
      const player=padPlayerFor(idx,pads.length);
      if(player>3||!charHumanPlayers().includes(player)) return;
      const ptype=effectivePadType(bindings,player,pd);
      const pdef=PAD_TYPES[ptype];
      const pax=(pd.axes?.[0]||0)-bindings.calibration[player].left.x;
      const pay=(pd.axes?.[1]||0)-bindings.calibration[player].left.y;
      const pdz=Math.max(0.55,bindings.deadzone[player].left);
      const stick=Math.max(Math.abs(pax),Math.abs(pay))<=pdz?null
        :Math.abs(pax)>Math.abs(pay)?(pax<0?'left':'right')
        :(pay<0?'up':'down');
      const pdirs={up:!!pd.buttons?.[12]?.pressed||stick==='up',
        down:!!pd.buttons?.[13]?.pressed||stick==='down',
        left:!!pd.buttons?.[14]?.pressed||stick==='left',
        right:!!pd.buttons?.[15]?.pressed||stick==='right'};
      for(const dir of ['up','down','left','right']){
        const key=`char${idx}${dir}`;
        if(pdirs[dir]&&!navPrev[key]) moveCharCursor(player,dir);
        navPrev[key]=pdirs[dir];
      }
      const cKey=`char${idx}confirm`,bKey=`char${idx}back`;
      if(pd.buttons?.[pdef.confirm]?.pressed&&!navPrev[cKey])
        navConfirm(player);
      navPrev[cKey]=!!pd.buttons?.[pdef.confirm]?.pressed;
      if(pd.buttons?.[pdef.back]?.pressed&&!navPrev[bKey]&&
         pdef.back!==pdef.confirm) navBack(player);
      navPrev[bKey]=!!pd.buttons?.[pdef.back]?.pressed;
    });
  } else if(!capturing&&inMenu){
    // Schwierigkeit offen (Leon-Bug): Controller steuert nur
    // die Stufe (navMove/navConfirm/navBack kennen difficultyOpen),
    // nie die Spieler-/Character-Cursor.
    for(const dir of ['up','down','left','right']){
      if(dirs[dir]&&!navPrev[dir]){
        navMove(dir); navRepeatDir=dir; navRepeatAt=now+380;
      }else if(dirs[dir]&&navRepeatDir===dir&&now>=navRepeatAt){
        navMove(dir); navRepeatAt=now+130;
      }
    }
    if(!Object.values(dirs).some(Boolean)) navRepeatDir=null;
    if(pressed(def.confirm)&&!navPrev.confirm) navConfirm();
    if(pressed(def.back)&&!navPrev.back&&def.back!==def.confirm)
      navBack();
    if(editorOpen()){
      // Bumper: Spieler-Tab wechseln wie 1.0 (L/R Fokus-Sprung)
      for(const [btn,delta] of [[4,-1],[5,1]]){
        const key='bumper'+btn;
        if(pressed(btn)&&!navPrev[key]){
          const tabs=[...document.querySelectorAll(
            '#editorPanel [data-bind-player]')];
          const cur=tabs.findIndex(t=>
            t.classList.contains('selected'));
          tabs[(cur+delta+tabs.length)%tabs.length]?.click();
        }
        navPrev[key]=pressed(btn);
      }
    }
  }
  // Rechter Stick reindruecken (RS/R3, Button 11) oeffnet/
  // schliesst das Freundesfenster im Menue (Leon); L1/R1
  // (4/5) wechseln darin die Kategorie.
  const rsPressed=pads.some(pd=>!!pd?.buttons?.[11]?.pressed);
  if(!capturing&&inMenu&&screen!=='character'&&rsPressed&&!navPrev.rs)
    friendsOpen?closeFriends():openFriends('list');
  if(!capturing&&friendsOpen){
    for(const [btn,delta] of [[4,-1],[5,1]]){
      const key='friendBumper'+btn;
      if(pressed(btn)&&!navPrev[key]){
        const tabs=['list','add','requests','blocked'];
        setFriendsTab(tabs[(tabs.indexOf(friendsTab)+delta+4)%4]);
      }
      navPrev[key]=pressed(btn);
    }
  }
  // Start/Pause von jedem zugeordneten Controller: 2P = erster
  // Controller P2, zweiter P3 usw.; CPU = erster Controller P1.
  const anyStart=pads.some(pd=>!!pd?.buttons?.[9]?.pressed);
  if(!capturing&&anyStart&&!navPrev.start) navStart();
  const pausePressed=pads.some((pd,idx)=>{
    const pl=padPlayerFor(idx,pads.length);
    return (bindings.pad[pl]?.Pause||[]).some(i=>
      typeof i==='number'&&!!pd?.buttons?.[i]?.pressed); });
  // Start-Druck verbrauchen (Leon): Derselbe Start-/Plus-/Menu-/
  // Options-Druck, der Start Game ausloest (oder Resume), darf
  // nicht als Pause-Druck ins gerade gestartete Spiel
  // durchschlagen. navPrev.pauseBind unten bleibt waehrend des
  // Haltens true, erst Loslassen + frisch Druecken pausiert.
  const enteredGame=!!screenBefore&&!screen&&!editorOpen();
  if(!capturing&&!enteredGame&&!screen&&!editorOpen()&&pausePressed&&
     !navPrev.pauseBind&&!window.__snr2?.photoCam?.active)
    pauseGame();
  const charPrev=Object.fromEntries(Object.entries(navPrev)
    .filter(([k])=>k.startsWith('char')));
  navPrev={...charPrev,...dirs,confirm:pressed(def.confirm),
    back:pressed(def.back),start:anyStart,pauseBind:pausePressed,
    bumper4:navPrev.bumper4,bumper5:navPrev.bumper5,
    rs:rsPressed,friendBumper4:navPrev.friendBumper4,
    friendBumper5:navPrev.friendBumper5,
    chatBind:navPrev.chatBind};
}
requestAnimationFrame(pollPadMenu);
// Tastatur im Menue wie Hilfe verspricht: Pfeile/WASD Fokus,
// Enter bestaetigt, Esc zurueck (goBack-Handler oben). Nicht in
// Textfeldern, nicht waehrend einer Belegung, nicht im Spiel.
addEventListener('keydown',e=>{
  if(chatOpen) return;
  if(window.__snrBindingCapture) return;
  if(!editorOpen()&&!screen&&!roundMenuOpen) return;
  const t=e.target;
  if(t&&(['INPUT','TEXTAREA','SELECT'].includes(t.tagName)&&
     t.type!=='range'&&t.type!=='checkbox')) return;
  const dir={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',
    ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}[e.code];
  if(e.code==='KeyF'&&screen==='main'){
    e.preventDefault(); friendsOpen?closeFriends():openFriends('list'); }
  else if(friendsOpen&&(e.code==='KeyQ'||e.code==='KeyE')){
    e.preventDefault();
    const tabs=['list','add','requests','blocked'];
    setFriendsTab(tabs[(tabs.indexOf(friendsTab)+
      (e.code==='KeyE'?1:-1)+4)%4]);
  }
  else if(dir){ e.preventDefault(); navMove(dir); }
  else if(e.code==='Enter'){
    e.preventDefault();
    const before=screen; navConfirm();
    // Enter-Druck, der Start Game/Resume ausloest, verbrauchen,
    // falls Pause auf Enter belegt ist (Leon).
    if(before&&!screen)
      window.__snrConsumedPauseKey=e.code+'@'+e.timeStamp;
  }
});
window.__snrMenus={pause:pauseGame,result:showResult,showScreen,goBack,
  selectMenuPoint,normalizeMenuSelection,isDimRoot,DIM_SCREENS,applyGraphics,refreshGraphics,
  navSpatialTarget,navMove,navFocusList,navGroupOf,
  get navFocusKey(){return navFocusKey;},
  moveCharCursor,confirmChar,backChar,charHumanPlayers,CHAR_CURSOR_COLORS,
  get charCursors(){return [...charCursors];},
  get screen(){return screen;}};
applyGraphics();
showScreen('title');
window.__snrMarkBooted?.();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js?v=online-202',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});

// Map Editor (Leon online-199): Overlay-Modul, Palette aus
// Registry, eigene Maps/Mods/Charaktere als Daten.
import('./editor.js?v=online-202').then(ed => {
  ed.initMapEditor({
    selection, saveSelection,
    onPlay: (customMap, customCharacter) => {
      selection.customMap = customMap;
      selection.customCharacter = customCharacter || null;
      selection.course = customMap.name;
      saveSelection();
      toast(`🗺 Eigene Map: ${customMap.name} – Test startet`);
      startMatch();
    },
    onClose: () => {},
  });
  const open = () => ed.openMapEditor();
  $('mapEditorButton')?.addEventListener('click', open);
  $('mapEditorSettingsButton')?.addEventListener('click', open);
  $('mapEditorMainButton')?.addEventListener('click', open);
}).catch(err => console.warn('Map Editor nicht geladen', err));
