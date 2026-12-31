// Menue-Auswahl (Leon): nur ein Punkt aktiv, Rest ausgegraut;
// kleiner Zurueckknopf oben rechts; Controller A = zurueck im Menue,
// nicht im Spiel, im Pause-Menue A = weiter spielen.
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
const root = new URL('../', import.meta.url).pathname;
const html = fs.readFileSync(root + 'index.html', 'utf8');
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const menusSrc = fs.readFileSync(root + 'src/menus.js', 'utf8');
const basicSrc = fs.readFileSync(root + 'src/basic.js', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Statisch: Zurueckknopf, Ausgrauen, Cache-Bust
ok(html.includes('id="menuBackTop"') && html.includes('menu-back-top'), 'back button html');
ok(css.includes('.menu-dimmed') && css.includes('grayscale'), 'dimmed css');
ok(/\.menu-back-top\{[^}]*top:[^}]*right:/s.test(css), 'back top-right css');
for (const [name, src] of [['html', html], ['menus', menusSrc], ['basic', basicSrc], ['sw', sw]])
  ok(src.includes('online-158'), 'cache bust ' + name);
ok(menusSrc.includes('selectMenuPoint') && menusSrc.includes('menu-dimmed'), 'single selection code');
ok(basicSrc.includes('suppressPadJump'), 'A nach Pause kein Sprung');

// --- Verhalten mit DOM-Stub ---
class El {
  constructor(tag = 'div') {
    this.tagName = tag; this.children = []; this.dataset = {};
    this.style = { setProperty() {} }; this._cls = new Set();
    this._listeners = {}; this._points = []; this._screen = null;
    this.isConnected = true; this.textContent = ''; this.value = '';
    const cls = this._cls;
    this.classList = {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      contains: c => cls.has(c),
      toggle: (c, f) => { if (f === undefined) f = !cls.has(c); f ? cls.add(c) : cls.delete(c); return f; },
    };
  }
  set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean));
    const cls = this._cls;
    this.classList = { add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c),
      toggle: (c, f) => { if (f === undefined) f = !cls.has(c); f ? cls.add(c) : cls.delete(c); return f; } }; }
  get className() { return [...this._cls].join(' '); }
  set innerHTML(v) { this._html = v; this.children = []; }
  get innerHTML() { return this._html || ''; }
  addEventListener(t, f) { (this._listeners[t] ||= []).push(f); }
  removeEventListener() {}
  appendChild(c) { this.children.push(c); return c; }
  append(...c) { this.children.push(...c); }
  setAttribute() {} getClientRects(){return[{}];} getContext() { return new Proxy({}, { get: () => () => {} }); }
  querySelector() { return new El(); }
  querySelectorAll(sel) {
    if (sel === '.cat-bar') return this._points.filter(p => p._cls.has('cat-bar'));
    if (sel.includes('.cat-bar')||sel.includes('button')) return this._points;
    return [];
  }
  closest(sel) { if(sel.startsWith('button')&&this._isPoint) return this;
    if (sel.includes('data-screen')) return this._screen;
    if (sel.includes('editor-item')||sel.includes('editorLayoutTop')||sel.includes('multi-check')||sel.includes('setting-row')) return null;
    if (sel.includes('#editorPanel')) return null;
    return this._isPoint ? this : null;
  }
  matches(sel) { return sel.split(',').some(s => this._cls.has(s.trim().slice(1))); }
  click() { (this._listeners.click || []).forEach(f => f({ target: this, detail: 0, preventDefault() {}, stopPropagation() {} })); }
}
const byId = {};
// wie im HTML: Editor + Zurueckknopf starten versteckt
for (const id of ['editorPanel','menuBackTop','overlay']) {
  const e = new El(); e.id = id; e.className = 'hidden'; byId[id] = e;
}
const getEl = id => byId[id] ||= Object.assign(new El(), { id });
const screens = {};
for (const name of ['title', 'main', 'mode', 'pause', 'controlsHub', 'settings', 'map', 'character', 'pauseSettings', 'graphics']) {
  const s = new El('section'); s.dataset.screen = name; screens[name] = s;
}
function addPoints(screen, count, cls = 'fly-item cat-bar') {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const b = new El('button'); b.className = cls; b._isPoint = true; b._screen = screen;
    screen._points.push(b); pts.push(b);
  }
  return pts;
}
const mainPts = addPoints(screens.main, 3);
const modePts = addPoints(screens.mode, 3);
const pausePts = addPoints(screens.pause, 3); pausePts[0].id='pauseResume'; pausePts[0].addEventListener('click',()=>getEl('pauseResume').click());
const mapPts = addPoints(screens.map, 3, 'map-card menu-bar');
const charPts = addPoints(screens.character, 3, 'char-card menu-bar');
const settingsPts = addPoints(screens.settings, 3, 'fly-item cat-bar');
addPoints(screens.controlsHub, 2);
const docListeners = {};
const pad = { buttons: Array.from({ length: 16 }, () => ({ pressed: false })), axes: [0, 0] };
let rafCbs = [];
const rafCb = () => { const cbs = rafCbs; rafCbs = []; cbs.forEach(cb => cb()); };
const calls = { resume: 0, suppress: 0, pause: 0 };
const sandbox = {
  console, getComputedStyle:()=>({visibility:'visible',getPropertyValue:()=>'0px'}), setTimeout, clearTimeout, queueMicrotask, btoa, atob,
  innerWidth: 1200, innerHeight: 800,
  localStorage: { _d: {}, getItem(k) { return this._d[k] ?? null; },
    setItem(k, v) { this._d[k] = v; }, removeItem(k) { delete this._d[k]; } },
  navigator: { getGamepads: () => [pad] },
  Image: class { set src(v) {} },
  requestAnimationFrame: cb => { rafCbs.push(cb); return rafCbs.length; },
  cancelAnimationFrame: () => {},
  addEventListener: () => {}, removeEventListener: () => {},
  document: {
    body: new El('body'),
    getElementById: getEl,
    createElement: t => new El(t),
    querySelector: () => null,
    querySelectorAll: sel => sel === '[data-screen]' ? Object.values(screens) : [],
    addEventListener: (t, f) => { (docListeners[t] ||= []).push(f); },
  },
};
sandbox.window = sandbox;
sandbox.window.__snr2 = {
  resume: () => calls.resume++, pause: () => calls.pause++,
  suppressPadJump: () => calls.suppress++,
  photoCam: { active: false }, state: null,
};
vm.createContext(sandbox);
// menus.js ist ein ES-Modul (importiert maps.js); im VM-Stub
// den Import durch eine gleichwertige MAPS-Liste ersetzen.
const menusVmSrc = menusSrc
  .replace(/import \{ createOnlineSession[\s\S]*?\}\s+from '.\/online\.js\?v=online-158';/,
    'const createOnlineSession=()=>null,createDirectory=()=>null,'+
    'preloadPeerJs=()=>Promise.resolve(false),'+
    'normalizeRoomCode=()=>null,buildInviteLink=()=>null,'+
    'parseInviteCode=()=>null,diagnosisText=()=>"",drawQr=()=>false,'+
    'makeFriendCode=()=>"AAAA-2222",normalizeFriendCode=()=>null,'+
    'sanitizeFriends=()=>[],addFriendLocal=()=>({friends:[],error:null}),'+
    'filterLobbies=()=>[],OFFICIAL_SERVER_NAME="Official",OFFICIAL_ROOM_CODE="GEESUS",normalizeServerUrl=()=>null,DEFAULT_SERVER_URL="",'+
    'INPUT_PACKET_EVERY=6,inputPacketMessage=()=>({}),inputResyncMessages=()=>[],applyInputMessage=()=>0,'+
    'VOICE_SAMPLE_RATE=8000,VOICE_CHUNK_SAMPLES=800,voiceEncodeChunk=()=>({d:"",lvl:0}),'+ 
    'voiceDecodeChunk=()=>null,sanitizeTtsText=t=>t||null,chunkSnapshotMessage=m=>[m],createSnapshotReassembler=()=>({push:()=>null,prune(){}});')
  .replace(/import \{[^}]*\}\s+from '.\/autosave\.js\?v=online-158';/,
    'const restoreMissingConfig=()=>0,writeAutoSave=()=>null,'+
    'exportConfigCode=()=>"SNRSET2.e30=",applyConfigCode=()=>0,'+
    'readAutoSave=()=>null;')
  .replace(/import \{[^}]*\}\s+from '.\/art\.js\?v=online-158';/,
    "const drawPortrait=()=>{};const drawSoulSprite=()=>{};const preloadMatchAssets=()=>[];const atlasReady=()=>true;const onAtlasLoad=()=>()=>{};const preloadAllAtlases=()=>{};const preloadIdleStrip=()=>{};")
  .replace(/import \{[^}]*\}\s+from '.\/music\.js\?v=online-158';/,
    "const createMusicEngine=()=>({setVolume(){},setMuted(){},unlock(){},current:()=>null,isPaused:()=>false,start(){},resume(){},pause(){},jingle(){}});const themeForCourse=()=>'menu';const createSfxMixer=()=>({input:()=>null,ensure:()=>false});")
  .replace(/import \{[^}]*\} from '.\/basic\.js\?v=online-158';/,
    "const RANDOM_MAP_NAME='🎲 Random Map';const isRandomMapChoice=v=>v===RANDOM_MAP_NAME;const touchLayoutPreview=(gw,gh,aw,ah)=>{const scale=Math.min(aw/gw,ah/gh);return{gameWidth:gw,gameHeight:gh,scale,width:gw*scale,height:gh*scale,aspect:gw/gh}};const clampTouchLayoutCenter=(id,x,y)=>[x,y];const FOV_SPECS={landscape:{min:.5,max:1.6,step:.05,def:1.25},portrait:{min:.2,max:1.6,step:.05,def:.55}};const clampFov=(z,o='landscape')=>Math.max(FOV_SPECS[o].min,Math.min(FOV_SPECS[o].max,Number.isFinite(z)?z:FOV_SPECS[o].def));const fovOrientation=(w,h)=>h>w?'portrait':'landscape';const HUD_ELEMENTS=[{id:'badge',label:'Spieler-Anzeige'},{id:'percent',label:'Prozente'},{id:'pause',label:'Pause'}];const HUD_PLAYER_COLORS=['#2563eb','#dc2626','#16a34a','#9333ea'];const normalizeHudByPlayer=(l)=>[0,1,2,3].map(i=>({badge:{x:l?.[i]?.badge?.x??null,y:l?.[i]?.badge?.y??null,scale:l?.[i]?.badge?.scale??1,opacity:l?.[i]?.badge?.opacity??1},percent:{x:l?.[i]?.percent?.x??null,y:l?.[i]?.percent?.y??null,scale:l?.[i]?.percent?.scale??1,opacity:l?.[i]?.percent?.opacity??1},pause:{x:l?.[i]?.pause?.x??null,y:l?.[i]?.pause?.y??null,scale:l?.[i]?.pause?.scale??1,opacity:l?.[i]?.pause?.opacity??1}}));const defaultHudConfig=()=>normalizeHudByPlayer()[0];const hudElementCenter=(cfg,id,player,mode)=>({x:cfg?.[id]?.x??50,y:cfg?.[id]?.y??50,scale:cfg?.[id]?.scale??1,opacity:cfg?.[id]?.opacity??1,custom:cfg?.[id]?.x!=null});const canvasSizeForStage=(w,h)=>({width:1280,height:720,orientation:'landscape'});const splitScreenViewports=(w,h,mode)=>[{player:0,x:0,y:0,w,h}];const playerCountForMode=(mode)=>mode==='3p'?3:mode==='4p'?4:2;const normalizeDeviceAssign=(l)=>Array.isArray(l)?l:['keyboard','pad0','pad1','pad2'];const defaultDeviceAssign=()=>['keyboard','pad0','pad1','pad2'];const assignDeviceSwap=(l)=>l;const effectivePadIndex=(pl,l,mode,im,count)=>mode==='cpu'?(pl===0&&count>0?0:-1):(/^pad[0-3]$/.test(l?.[pl]||'')?Number(l[pl].slice(3)):-1);const slotModelFor=(mode,l,im,count)=>{const c=playerCountForMode(mode);const humans=[],cpus=[];for(let i=0;i<c;i++){if(mode==='cpu'){(i===0?humans:cpus).push(i);continue;}const d=l?.[i];(d==='touch'||d==='keyboard'||(/^pad[0-3]$/.test(d||'')&&Number(d.slice(3))<count)?humans:cpus).push(i);}if(!humans.length){humans.push(0);const ix=cpus.indexOf(0);if(ix>=0)cpus.splice(ix,1);}return{count:c,humans,cpus};};const characterSelectionStep=({humans,cpus,chosen,cpuCharDone,cpuDone,difficultyOpen})=>{const h=humans.find(pl=>!chosen[pl]);if(h!==undefined)return{kind:'human',player:h};if(difficultyOpen)return{kind:'difficulty'};const c=cpus.find(slot=>!cpuDone[slot]);return c===undefined?{kind:'ready'}:{kind:cpuCharDone[c]?'difficulty':'cpuChar',slot:c};};const normalizeFovByOrientation=(v={},legacy)=>({landscape:clampFov(v.landscape??legacy,'landscape'),portrait:clampFov(v.portrait,'portrait')});")
  .replace(/import \{ pickGermanVoice, splitTtsSentences,[\s\S]*?\}\s+from '.\/device-tts\.js\?v=online-158';/,
    "const pickGermanVoice=()=>null;const splitTtsSentences=t=>[t];const DEVICE_TTS_RATE=0.98;const DEVICE_TTS_PITCH=1.05;")
  .replace(/import \{ synthesizeGerman, germanPhonemes, chunkTtsAudio,[\s\S]*?\}\s+from '.\/live-tts\.js\?v=online-158';/,
    "const synthesizeGerman=()=>new Float32Array(0);const germanPhonemes=()=>[];const chunkTtsAudio=()=>[];const createTtsAssembler=()=>({push:()=>null,clear(){},prune(){}});const TTS_SAMPLE_RATE=16000;")
  .replace(/import \{ parseChatInput, sanitizeChatText, chatAvailable,[\s\S]*?\}\s+from '.\/chat\.js\?v=online-158';/,
    "const parseChatInput=t=>({kind:'chat',text:t});const sanitizeChatText=t=>String(t||'').trim();const chatAvailable=()=>false;const appendChatMessage=(a,m)=>[...a,m];")
  .replace(/import \{ directPad,[\s\S]*?\} from '.\/direct-controller\.js\?v=online-158';/,
    "const directPad=()=>null;const directControllerStatusText=()=>' ';const connectDirectWebHid=async()=>null;const connectDirectWebBluetooth=async()=>null;const disconnectDirectController=()=>{};")
  .replace(
  /import \{ MAPS \} from '.\/maps\.js\?v=online-158';/,
  "const MAPS=['Grasland','Untergrund','Eiswelt','Portalland','Burg','Geisterhaus','Festung','Wolkenhimmel','Wüste','Dschungel','Strand','Vulkan','Pilzwald','Nacht','Höhle','Cyberpunk-Stadt','Weihnachtsmarkt'].map(name=>({name,theme:{}}));");
vm.runInContext(menusVmSrc, sandbox);
const menus = sandbox.window.__snrMenus;
const backTop = getEl('menuBackTop');
const selectedIn = pts => pts.filter(p => p._cls.has('selected'));
const clickCapture = el => docListeners.click.forEach(f => f({
  target: el, detail: 1, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
}));

// Titel: kein Zurueckknopf
ok(menus.screen === 'title', 'start title');
ok(backTop._cls.has('hidden'), 'back hidden on title');

// Hauptmenue: genau einer aktiv, Rest ausgegraut, Zurueckknopf sichtbar
menus.showScreen('main');
ok(selectedIn(mainPts).length === 1, 'main one selected');
ok(mainPts.every(p => !p._cls.has('menu-dimmed')), 'main others stay in colour (online-130)');
ok(css.includes('#screenMain .cat-bar{filter:none!important;opacity:1!important}'), 'main colour css');
(docListeners.pointerover||[]).forEach(f=>f({target:mainPts[1],pointerType:'mouse'}));
ok(mainPts[1]._cls.has('selected')&&selectedIn(mainPts).length===1,'mouse hover moves menu cursor');
ok(!backTop._cls.has('hidden'), 'back visible in main');

// Mehrere antippen: nie mehr als einer aktiv (Leons Fehler)
clickCapture(mainPts[1]); await Promise.resolve();
ok(selectedIn(mainPts).length === 1 && mainPts[1]._cls.has('selected'), 'tap2 only selected');
clickCapture(mainPts[2]); await Promise.resolve();
ok(selectedIn(mainPts).length === 1 && mainPts[2]._cls.has('selected'), 'tap3 only selected');
ok(!mainPts[1]._cls.has('selected') && !mainPts[1]._cls.has('focused') &&
   !mainPts[1]._cls.has('menu-dimmed'), 'tap2 stays in colour');
clickCapture(mainPts[0]); await Promise.resolve();
ok(selectedIn(mainPts).length === 1 && mainPts[0]._cls.has('selected'), 'tap1 only selected');

// Zurueckknopf oben rechts: Hauptmenue -> Titel
backTop.click();
ok(menus.screen === 'title' && backTop._cls.has('hidden'), 'back button to title');

// Controller A im Menue = zurueck (Mode -> Hauptmenue)
menus.showScreen('mode');
ok(modePts.every(p => !p._cls.has('menu-dimmed')), 'mode not dimmed');
pad.buttons[1].pressed = true; rafCb(); // Switch A
ok(menus.screen === 'main', 'pad A back mode->main');
pad.buttons[1].pressed = false; rafCb();

// Pause-Menue: A = Spiel fortgesetzt
menus.showScreen('pause');
ok(pausePts.every(p => !p._cls.has('menu-dimmed')), 'pause not dimmed');
pad.buttons[0].pressed = true; rafCb(); // Xbox/PS A unten
ok(menus.screen === null, 'pad A resume leaves pause');
ok(calls.resume === 1 && calls.suppress === 1, 'resume + jump suppressed');
pad.buttons[0].pressed = false; rafCb();

// Gameplay: A macht im Menue-System nichts
pad.buttons[0].pressed = true; rafCb();
ok(menus.screen === null && calls.resume === 1, 'pad A in gameplay no menu action');
pad.buttons[0].pressed = false; rafCb();

// Map-/Charakterwahl grauen NICHT aus (Leon), Einstellungen schon
for (const [name, pts] of [['map', mapPts], ['character', charPts]]) {
  menus.showScreen(name);
  clickCapture(pts[1]); await Promise.resolve();
  clickCapture(pts[2]); await Promise.resolve();
  ok(pts.every(p => !p._cls.has('menu-dimmed')), name + ' never dimmed');
}
// Einstellungen/Tastenbelegung: KEIN Ausgrauen (Leon: nur Balken,
// nicht alle anklickbaren Elemente im Bild)
menus.showScreen('settings');
ok(settingsPts.filter(p => p._cls.has('menu-dimmed')).length ===
     settingsPts.length - 1,
  'settings Kategorie-Balken: nur nicht ausgewaehlte gedimmt');
clickCapture(settingsPts[2]); await Promise.resolve();
clickCapture(settingsPts[1]); await Promise.resolve();
ok(selectedIn(settingsPts).length === 1,
  'settings tap: genau ein Balken ausgewaehlt');
ok(!menus.isDimRoot(screens.main) && menus.isDimRoot(screens.settings) &&
   menus.isDimRoot(screens.controlsHub) && menus.isDimRoot(screens.pauseSettings) &&
   !menus.isDimRoot(screens.graphics) && !menus.isDimRoot(screens.map) &&
   !menus.isDimRoot(screens.character) && !menus.isDimRoot(screens.pause) &&
   !menus.isDimRoot({ id: 'editorPanel', dataset: {} }),
  'dim scope bars main/settings/layout/pause-settings, no editor');
ok(menusSrc.includes("isBar(other)") && css.includes('.cat-bar.menu-dimmed') &&
   css.includes('#screenSettings .menu-dimmed') &&
   css.includes('#editorPanel .menu-bar.menu-dimmed'),
  'dim only cat-bar, settings/editor exempt in css');

// Editor: Zurueckknopf sichtbar, A schliesst Editor -> Steuerungs-Hub
menus.showScreen('controlsHub');
getEl('controllerSettingsButton').click();
ok(!getEl('editorPanel')._cls.has('hidden'), 'editor open');
ok(!backTop._cls.has('hidden') && backTop.dataset.screen === 'editor', 'back visible in editor');
pad.buttons[1].pressed = true; rafCb();
ok(menus.screen === 'controlsHub' && getEl('editorPanel')._cls.has('hidden'), 'pad A closes editor');
pad.buttons[1].pressed = false; rafCb();

console.log(`menu-single tests ${n} ok`);
