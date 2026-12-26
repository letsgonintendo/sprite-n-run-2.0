// Sprite N Run 2.0 — Menues exakt aus 1.0 (V71) uebernommen:
// Startbildschirm, Hauptmenue, Versus Lokal/Online, Modus, Map,
// Charakter, Player Card, Foto-Modus, Steuerungs-Hub, Einstellungen,
// Hilfe, Lobby, Items, Pause (Foto + Einstellungen im Spiel),
// Winner Screen. Kategorien + Zurueck wie 1.0, Doppelt-Tap wie V66.
// Spiel dahinter: 2.0 Movement (Crash Dummy), Hooks window.__snr2.
// charge-toggle-1: Kontextmenue aus, Rechtsklick belegbar
const mouseButtonName=b=>['Linksklick','Mittelklick','Rechtsklick','Maustaste 4 (Zurück)','Maustaste 5 (Vor)'][b]||`Maustaste ${b+1}`;
const $ = id => document.getElementById(id);
const overlay = $('overlay');
const CHARACTERS = [
  ['leon','Leon','#ffd83d'],['mori','Mori','#ff7a00'],
  ['eduard','Eduard der Eisen-Spion','#ff4757'],['astronaut','Sprite Bro Eins','#3ec6ff'],
  ['ninja','Spuraito Bruo Zuwai','#e63946'],['cowboy','Jesse der Cowboy','#c98d4e'],
  ['waldlaeuferin','Aiyana die Waldläuferin','#35d07a'],['piratin','Mara die Piratin','#2a97a3'],
  ['ritter','Bruno der Ritter','#b9c6d8'],['roboter','BOLT der Roboter','#2ed3b7'],
  ['magierin','Luna die Magierin','#9775fa'],['samurai','Kenji der Samurai','#4a72b0'],
  ['wikingerin','Freya die Wikingerin','#e2703a'],['detektiv','Emil der Detektiv','#c9b18a'],
  ['rennfahrerin','Nina die Rennfahrerin','#e63946'],['cyberpunk','Nova die Cyberpunkerin','#ff2e88'],
];
const MAPS = ['Grasland','Untergrund','Eiswelt','Portalland','Burg','Geisterhaus',
  'Festung','Wolkenhimmel','Wüste','Dschungel','Strand','Vulkan','Pilzwald',
  'Nacht','Höhle','Cyberpunk-Stadt','Weihnachtsmarkt'];
const SETTING_DEFS = [
  {key:'botLevel',label:'🤖 CPU-Stufe (Bot-Level)',numeric:[1,10],fmt:v=>v===10?'Stufe 10/10 – Unbesiegbar ⚠🔥':`Stufe ${v}/10`},
  {key:'starsToWin',label:'Sprites zum Sieg',numeric:[1,99],fmt:v=>`${v} Sprites`},
  {key:'roundsToWin',label:'Rundensiege zum Match',numeric:[1,99],fmt:v=>`${v}`},
  {key:'lives',label:'Leben pro Runde',numeric:[1,100],fmt:v=>v>=100?'∞':`${v}`},
  {key:'rouletteRate',label:'?-Block-Anzeige Tempo',values:[4.5,7,10],fmt:v=>v<=4.5?'Ruhig':v>=10?'Schnell':'Normal'},
  {key:'customMoves',label:'Custom Moves (Long Jump + Backflip)',values:[false,true],fmt:v=>v?'An':'Aus'},
  {key:'sound',label:'Sound',values:[false,true],fmt:v=>v?'An 🔊':'Aus 🔇'},
  {key:'musicVolume',label:'Musik-Lautstärke',numeric:[0,100],step:10,fmt:v=>`${v}%`},
  {key:'zoom',label:'🔍 Kamera-Zoom',values:[1,1.1,1.25,1.4,1.6],fmt:v=>`${Math.round(v*100)}%${v===1.25?' (Standard)':''}`},
  {key:'coinCount',label:'🪙 Münzen auf der Map',numeric:[0,50],fmt:v=>v===0?'Aus':`${v}`},
  {key:'enemyCount',label:'👾 Gegner auf der Map',numeric:[0,50],fmt:v=>v===0?'Aus':`${v}`},
  {key:'mapPreviewMode',label:'🗺 Map Preview (Minus/View/Create)',values:['hold','toggle'],fmt:v=>v==='toggle'?'Umschalten':'Halten'},
  {key:'graphicsQuality',label:'🖥 Grafik / Performance',values:['auto','high','balanced','lite'],
   fmt:v=>({auto:'Auto',high:'Hoch',balanced:'Ausgewogen',lite:'Sparsam'})[v]||v},
  {key:'touchVisibility',label:'Touch-Steuerung',values:['auto','on','off'],
   fmt:v=>v==='on'?'Immer an':v==='off'?'Immer aus':'Auto 🎮'},
];
const store = {
  get(k,d){ try{ const v=localStorage.getItem('snr2-'+k); return v?JSON.parse(v):d; }catch{ return d; } },
  set(k,v){ try{ localStorage.setItem('snr2-'+k,JSON.stringify(v)); }catch{} },
};
const selection = Object.assign({
  mode:'cpu', characters:['eduard','waldlaeuferin','eduard','astronaut'],
  course:'Grasland', botLevel:7, starsToWin:5, roundsToWin:2, lives:5,
  rouletteRate:7, customMoves:true, sound:true, musicVolume:70, zoom:1.25,
  coinCount:12, enemyCount:6, mapPreviewMode:'hold',
  graphicsQuality:'auto', touchVisibility:'auto',
}, store.get('selection',{}));
const saveSelection = () => store.set('selection', selection);
let profiles = store.get('profiles', null) ||
  [1,2,3,4].map(i=>({name:'Spieler '+i, fav:'astronaut', bg:'Grasland', banner:'Sprite'}));
let activeProfile = store.get('activeProfile', 0);
const saveProfiles = () => { store.set('profiles',profiles); store.set('activeProfile',activeProfile); };

let screen = 'title', flow = false, versus = 'local', picking = 0;
let chosen = [false,false], panelReturn = null, controlsReturn = 'settings';
let settingsReturn = 'main', pauseReturn = false, graphicsReturn = 'pauseSettings';
const screenEls = {};
document.querySelectorAll('[data-screen]').forEach(el=>{ screenEls[el.dataset.screen]=el; });

// --- Ausgrauen NUR nicht ausgewaehlte Balken (.cat-bar) im
// Hauptmenue, Layout-Auswahlmenue (Steuerungs-Hub) und Pause-
// Settings/Grafik-Balken, Leon 25.12. Einstellungsmenue,
// Tastenbelegung/Editor und alle anderen anklickbaren Elemente
// im Bild grauen NICHT aus. ---
const DIM_SCREENS=new Set(['main','controlsHub',
  'pauseSettings','graphics']);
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
  if(!isDimRoot(root)){ clearDimmed(root); return; }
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
  const el = e.target.closest?.(MENU_POINT_SEL);
  if(!el || el.id==='menuBackTop' || e.target.closest?.('.editor-item')) return;
  const root=el.closest?.('[data-screen]')||
    el.closest?.('#editorPanel,.difficulty-popup')||overlay;
  if(isDimRoot(root)){
    selectMenuPoint(el,root); // nur dieser Balken aktiv, andere Balken grau
    queueMicrotask(()=>{
      if(el.isConnected) selectMenuPoint(el,root);
      else if(screenEls[screen]) normalizeMenuSelection(screenEls[screen]);
    });
  } else clearDimmed(root); // Map/Charakter etc.: nichts ausgrauen
  if(el.dataset?.single==='true') return; // Grafik-Balken: direkt verstellen
  if(!el.matches('.cat-bar,.mapping-bind')) return;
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
    if(isDimRoot(el)) clearMenuSelection(el);
    else clearDimmed(el); // Auswahl (Map/Charakter) bleibt, kein Ausgrauen
    el?.classList.remove('dive-in'); void el?.offsetWidth; el?.classList.add('dive-in');
    paintCatBars(el);
  }
  if(!name){ applyGraphics(); applyTouchLayout(); } // Gameplay: Touch sichtbar
  if(name==='main') refreshMain();
  if(name==='settings') refreshSettings();
  if(name==='profile') refreshProfile();
  if(name==='character') refreshCharacter();
  if(name==='map') refreshMap();
  if(name==='photo') drawPhoto();
  if(name==='graphics') refreshGraphics();
  if(name) normalizeMenuSelection(screenEls[name]);
  updateMenuBackTop();
}
function paintCatBars(root){
  if(!root) return;
  const bars=[...root.querySelectorAll('.cat-bar')];
  bars.forEach((el,i)=>{
    const dist=i; // erster Punkt gross, Rest kleiner/Fade wie 1.0
    if(isDimRoot(root)){
      el.classList.toggle('selected',i===0);
      el.dataset.selected=i===0?'true':'false';
    }
    el.dataset.distance=String(dist);
    const small=innerHeight<540||innerWidth<760;
    el.dataset.stage=small?'small':'large';
    el.style.setProperty('--fly-scale',small?(dist===0?'1':dist===1?'0.94':'0.88')
      :(dist===0?'1.13':dist===1?'0.78':'0.64'));
    el.style.setProperty('--fly-x',small?(dist===0?'4px':'-4px')
      :(dist===0?'8px':dist===1?'-14px':'-24px'));
    el.style.setProperty('--fly-opacity',small?(dist===0?'1':dist===1?'0.9':'0.8')
      :(dist===0?'1':dist===1?'0.58':'0.36'));
    el.style.setProperty('--fly-sat',dist===0?'1.15':dist===1?'0.75':'0.5');
  });
}
function toast(msg){
  const t=$('toast'); if(!t) return;
  t.textContent=msg; t.classList.remove('hidden');
  clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.add('hidden'),2200);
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
  const panel=$('editorPanel');
  panel?.classList.add('hidden');
  document.body.classList.remove('editor-open');
  showScreen('controlsHub');
}
// Kleiner Zurueckknopf oben rechts in jedem Menue (nicht Titel/Spiel)
function updateMenuBackTop(){
  const btn=$('menuBackTop'); if(!btn) return;
  const show=editorOpen()||(!!screen&&screen!=='title');
  btn.classList.toggle('hidden',!show);
  btn.dataset.screen=editorOpen()?'editor':(screen||'');
}
function goBack(){
  if(editorOpen()){ closeEditor(); return; }
  if(window.__snr2?.photoCam?.active){ exitGamePhoto(); return; }
  switch(screen){
    case 'main': showScreen('title'); break;
    case 'mode': flow=false; showScreen('main'); break;
    case 'online': flow=false; showScreen('main'); break;
    case 'lobby': showScreen('online'); break;
    case 'character':
      if(chosen.some(Boolean)){ chosen=[false,false]; refreshCharacter(); break; }
      if(versus==='online') showScreen('online');
      else if(flow) showScreen('map'); else showScreen('main');
      break;
    case 'map':
      if(panelReturn==='character'){panelReturn=null;showScreen('character');}
      else if(versus==='online') showScreen('online');
      else if(flow) showScreen('mode'); else showScreen('main');
      break;
    case 'items':
      if(panelReturn==='character'){panelReturn=null;showScreen('character');}
      else showScreen('settings');
      break;
    case 'profile': case 'photo': showScreen('main'); break;
    case 'settings': showScreen(settingsReturn||'main'); break;
    case 'controlsHub': showScreen(controlsReturn||'settings'); break;
    case 'pauseSettings': showScreen('pause'); break;
    case 'graphics': showScreen(graphicsReturn||'pauseSettings'); break;
    case 'help': showScreen('settings'); break;
    case 'pause': resumeGame(); break;
    case 'result': toast('Erst bestätigen – dann geht es zur Map-Wahl.'); break;
  }
}
function startMatch(){
  saveSelection();
  showScreen(null);
  $('startBar')?.classList.add('hidden');
  window.__snr2?.start(selection.mode);
}
function resumeGame(){ showScreen(null); window.__snr2?.suppressPadJump?.(); window.__snr2?.resume(); }

// --- Titel / Hauptmenue ---
$('titleStart')?.addEventListener('click',()=>showScreen('main'));
$('screenTitle')?.addEventListener('click',e=>{
  if(e.target.id!=='titleStart') showScreen('main');
});
$('versusLocal')?.addEventListener('click',()=>{versus='local';showScreen('mode');});
$('versusOnline')?.addEventListener('click',()=>{versus='online';showScreen('online');});
$('profileButton')?.addEventListener('click',()=>showScreen('profile'));
$('photoButton')?.addEventListener('click',()=>showScreen('photo'));
$('settingsButton')?.addEventListener('click',()=>{settingsReturn='main';showScreen('settings');});

// --- Modus ---
const modePick=(mode)=>{ selection.mode=mode; flow=true; picking=0;
  chosen=[false,false]; saveSelection(); showScreen('map'); };
$('flowCpu')?.addEventListener('click',()=>modePick('cpu'));
$('flowLocal')?.addEventListener('click',()=>modePick('2p'));
$('flowFace')?.addEventListener('click',()=>modePick('2p'));
$('flow3p')?.addEventListener('click',()=>modePick('2p'));
$('flow4p')?.addEventListener('click',()=>modePick('2p'));

// --- Map-Wahl (17 Maps wie 1.0) ---
const mapGrid=$('mapGrid');
if(mapGrid && !mapGrid.children.length){
  for(const name of MAPS){
    const b=document.createElement('button');
    b.type='button'; b.className='map-card menu-bar'; b.dataset.map=name;
    b.innerHTML=`<span class="map-name">${name}</span><span class="map-check hidden">✓</span>`;
    b.addEventListener('click',()=>{
      selection.course=name; saveSelection();
      if(panelReturn==='character'){panelReturn=null;toast(`Map: ${name}`);showScreen('character');}
      else if(flow){picking=0;chosen=[false,false];showScreen('character');}
      else toast(`Map: ${name} – gespeichert!`);
    });
    mapGrid.appendChild(b);
  }
}
function refreshMap(){
  const hint=$('mapHint');
  if(hint) hint.textContent=panelReturn==='character'
    ?'Map wechseln – dein Charakter bleibt ausgewählt.'
    :`${MAPS.length} Maps stehen bereit. Tippen wählt und geht zur Charakterwahl.`;
  mapGrid?.querySelectorAll('.map-card').forEach(c=>{
    const sel=c.dataset.map===selection.course;
    c.classList.toggle('selected',sel);
    c.querySelector('.map-check')?.classList.toggle('hidden',!sel);
  });
}

// --- Charakterwahl (16 wie 1.0, Portraits v39) ---
const charCardsEl=$('charCards');
if(charCardsEl && !charCardsEl.children.length){
  for(const [id,name,color] of CHARACTERS){
    const b=document.createElement('button');
    b.type='button'; b.className='char-card menu-bar'; b.dataset.char=id;
    b.innerHTML=`<img src="assets/portraits-v39/${id}.png" alt="" loading="lazy">
      <span class="char-name">${name}</span>`;
    b.style.setProperty('--char-color',color);
    b.addEventListener('click',()=>{
      selection.characters[picking]=id; chosen[picking]=true; saveSelection();
      if(picking===0 && !chosen[1]){ picking=1; refreshCharacter(); }
      else { refreshCharacter(); updateStartBar(); }
    });
    charCardsEl.appendChild(b);
  }
}
function refreshCharacter(){
  const title=$('charTitle'), hint=$('charHint');
  if(title) title.textContent=picking===0?'Charakter wählen'
    :selection.mode==='cpu'?'CPU-Gegner wählen':'Spieler 2 wählen';
  if(hint) hint.textContent=`${charName(selection.characters[0])} vs. ${charName(selection.characters[1])} · ${selection.course}`;
  charCardsEl?.querySelectorAll('.char-card').forEach(c=>{
    c.classList.toggle('selected',c.dataset.char===selection.characters[picking]);
  });
  updateStartBar();
}
function updateStartBar(){
  const bar=$('startBar'); if(!bar) return;
  const ready=chosen[0]&&chosen[1];
  bar.classList.toggle('hidden',!(screen==='character'&&ready));
  bar.dataset.ready=ready?'true':'false';
}
$('startBar')?.addEventListener('click',startMatch);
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
  for(const def of SETTING_DEFS){
    const el=document.createElement('div');
    el.className='menu-item menu-bar setting-row'; el.dataset.setting=def.key;
    el.setAttribute('role','button');
    const label=document.createElement('span');
    label.className='setting-label'; label.textContent=def.label; el.appendChild(label);
    let slider=null;
    if(def.numeric){
      const minus=document.createElement('span');
      minus.className='step-btn'; minus.textContent='−';
      minus.addEventListener('click',e=>{e.stopPropagation();adjustSetting(def.key,-1);});
      slider=document.createElement('input');
      slider.type='range'; slider.className='setting-slider';
      slider.min=def.numeric[0]; slider.max=def.numeric[1]; slider.step=def.step||1;
      slider.addEventListener('input',()=>setNumeric(def.key,Number(slider.value)));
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
  for(const [id,text] of [['fullscreenButton2','⛶ Vollbild an/aus'],['rotateButton2','⟳ Bildschirm drehen']]){
    const el=document.createElement('button');
    el.type='button'; el.id=id; el.className='menu-item menu-bar setting-row';
    el.innerHTML=`<span class="setting-label">${text}</span>`;
    el.addEventListener('click',()=>{
      if(id==='fullscreenButton2') document.documentElement.requestFullscreen?.().catch(()=>{});
      else toast('Handy drehen – Querformat spielt sich am besten.');
    });
    $('settingsList').appendChild(el);
  }
}
function refreshSettings(){
  for(const row of settingRows){
    const v=selection[row.def.key];
    row.value.textContent=row.def.numeric?row.def.fmt(v):`◀ ${row.def.fmt(v)} ▶`;
    if(row.slider) row.slider.value=v;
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
  saveSelection(); refreshSettings();
}
function adjustSetting(key,dir){
  const def=SETTING_DEFS.find(d=>d.key===key); if(!def) return;
  if(def.numeric) setNumeric(key,selection[key]+dir*(def.step||1));
  else{
    const i=def.values.indexOf(selection[key]);
    selection[key]=def.values[(i+dir+def.values.length)%def.values.length];
    saveSelection(); refreshSettings(); refreshGraphics();
  }
}
// Grafikeinstellungen wie 1.0 (Qualitaet/Zoom/Touch) wirklich anwenden
function applyGraphics(){
  // Leon 25.12.: Touch-Elemente muessen im Gameplay sichtbar sein.
  // Ein einmalig gespeichertes 'off' wird auf 'on' migriert; danach
  // kann er es in den Grafikeinstellungen bewusst wieder aendern.
  if(selection.touchVisibility==='off'&&!store.get('touchVisibleFix1',false)){
    selection.touchVisibility='on'; store.set('touchVisibleFix1',true); saveSelection();
  }
  document.body.dataset.graphicsQuality=selection.graphicsQuality;
  document.body.dataset.cameraZoom=String(selection.zoom);
  $('touchLayer')?.classList.toggle('touch-hidden',
    selection.touchVisibility==='off');
  window.__snr2?.setGraphics?.({quality:selection.graphicsQuality,
    zoom:selection.zoom,touchVisibility:selection.touchVisibility});
}
const GRAPHICS_KEYS=['graphicsQuality','zoom','touchVisibility'];
const graphicsRows=[];
if($('graphicsList') && !$('graphicsList').children.length){
  for(const key of GRAPHICS_KEYS){
    const def=SETTING_DEFS.find(d=>d.key===key);
    const b=document.createElement('button');
    b.type='button'; b.className='fly-item cat-bar graphics-bar';
    b.dataset.setting=key; b.dataset.single='true';
    b.innerHTML=`<span class="fly-symbol cat-symbol" aria-hidden="true">🖥</span>
      <span class="fly-label cat-label">${def.label}</span>
      <span class="fly-sub cat-sub graphics-value"></span>`;
    b.addEventListener('click',()=>adjustSetting(key,1));
    $('graphicsList').appendChild(b);
    graphicsRows.push({def,el:b,value:b.querySelector('.graphics-value')});
  }
}
function refreshGraphics(){
  for(const row of graphicsRows)
    if(row.value) row.value.textContent=`◀ ${row.def.fmt(selection[row.def.key])} ▶`;
  applyGraphics();
}
$('itemsButton')?.addEventListener('click',()=>{panelReturn=null;showScreen('items');});
$('controlsButton')?.addEventListener('click',()=>{controlsReturn='settings';showScreen('controlsHub');});
$('helpButton')?.addEventListener('click',()=>showScreen('help'));
$('saveMyDefault')?.addEventListener('click',()=>{
  store.set('myDefault',{selection,profiles,activeProfile});
  toast('⭐ Dein Standard gespeichert'); refreshSettings();
});
$('resetMyDefault')?.addEventListener('click',()=>{
  const d=store.get('myDefault',null);
  if(!d){toast('Kein Standard gespeichert');return;}
  Object.assign(selection,d.selection); profiles=d.profiles||profiles;
  activeProfile=d.activeProfile||0; saveSelection(); saveProfiles();
  refreshSettings(); toast('↩ Auf deinen Standard zurückgesetzt');
});
$('exportMyDefault')?.addEventListener('click',()=>{
  const code='SNRSET1.'+btoa(unescape(encodeURIComponent(JSON.stringify({selection,profiles,activeProfile}))));
  const ta=$('myDefaultCode'); if(ta) ta.value=code;
  navigator.clipboard?.writeText(code).catch(()=>{});
  toast('📋 Standard-Code kopiert');
});
$('importMyDefault')?.addEventListener('click',()=>{
  try{
    const raw=$('myDefaultCode').value.trim().replace(/^SNRSET1\./,'');
    const d=JSON.parse(decodeURIComponent(escape(atob(raw))));
    Object.assign(selection,d.selection||{});
    if(d.profiles) profiles=d.profiles;
    store.set('myDefault',d); saveSelection(); saveProfiles();
    refreshSettings(); toast('⬇ Standard importiert');
  }catch{ toast('Code nicht lesbar'); }
});
$('factoryReset')?.addEventListener('click',()=>{
  localStorage.removeItem('snr2-selection'); toast('⚠ Werkseinstellungen beim nächsten Start');
});

// --- Items ---
const itemGrid=$('itemGrid');
if(itemGrid && !itemGrid.children.length){
  for(const name of ['Power-Dose','Sprite-Potion','Münze','Ninja-Sterne','Gleiter']){
    const b=document.createElement('button');
    b.type='button'; b.className='item-cell menu-bar'; b.textContent=name;
    b.dataset.state='both';
    b.addEventListener('click',()=>{
      const order=['both','off','p1','p2'];
      const next=order[(order.indexOf(b.dataset.state)+1)%4];
      b.dataset.state=next;
      b.textContent=`${name} · ${{both:'Beide',off:'Aus',p1:'Nur P1',p2:'Nur P2'}[next]}`;
    });
    itemGrid.appendChild(b);
  }
}
for(const id of ['itemsAll','itemsNone','itemsClassic'])
  $(id)?.addEventListener('click',()=>toast('Item-Regeln gespeichert'));

// --- Steuerungs-Hub: Mobile nur Layout, Controller/Tastatur Belegung ---
$('mobileSettingsButton')?.addEventListener('click',()=>openTouchLayoutEditor());
$('controllerSettingsButton')?.addEventListener('click',()=>openEditor('Controller Setting'));
$('keyboardSettingsButton')?.addEventListener('click',()=>openEditor('Tastatur Setting'));

// Touch (shield-counter-1): nur ein individuell gestaltbares Layout wie vorher, keine Tabelle.
// Buttons ziehen, Groesse/Deckkraft je Button, Presets, je Spieler gespeichert.
// Zwei Angriffsknoepfe, strikt getrennt (Leon): ⚔ Schnellangriff
// und ✦ Spezialangriff, beide im Layout gestaltbar wie im Spiel.
const TOUCH_BUTTONS=[
  ['pad','◎','Touch-Pad'],['sprint','»','Sprint'],
  ['shield','🛡','Schild'],['grab','🤚','Greifen'],
  ['special','✦','Spezial'],
  ['attack','⚔','Schnell'],['jump','⬆','Sprung'],
];
const TOUCH_PRESETS={
  standard:{pad:[14,82,116,.62],sprint:[43,82,54,.72],shield:[52,82,58,.78],grab:[61,82,58,.78],special:[70,82,60,.78],attack:[80,82,64,.78],jump:[91,82,64,.72]},
  kompakt:{pad:[13,86,96,.52],sprint:[50,86,50,.6],shield:[58,86,52,.68],grab:[66,86,52,.68],special:[74,86,54,.68],attack:[83,86,56,.68],jump:[93,86,56,.6]},
  gross:{pad:[17,78,140,.72],sprint:[42,78,62,.82],shield:[51,78,68,.88],grab:[60,78,68,.88],special:[69,78,72,.88],attack:[79,78,78,.88],jump:[90,78,78,.82]},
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
function applyTouchLayout(){
  const layout=touchLayouts[0]; // Touch-Steuerung im Spiel = Spieler 1
  document.querySelectorAll('[data-touch]').forEach(btn=>{
    const v=layout[btn.dataset.touch]; if(!v) return;
    btn.style.position='absolute';
    btn.style.left=v[0]+'%'; btn.style.top=v[1]+'%';
    btn.style.width=v[2]+'px'; btn.style.height=v[2]+'px';
    btn.style.opacity=v[3];
    btn.style.transform='translate(-50%,-50%)';
  });
  // Dynamisches Pad: Heimat/Groesse/Deckkraft aus dem Layout, im Spiel
  // folgt es dem Finger (basic.js), Mitte nie ueber Bildschirmmitte.
  const pad=$('touchPad'), v=layout.pad;
  if(pad&&v){
    pad.style.width=v[2]+'px'; pad.style.height=v[2]+'px';
    pad.style.opacity=v[3];
    pad.dataset.homeX=v[0]; pad.dataset.homeY=v[1];
    const stage=$('stage');
    if(stage?.getBoundingClientRect&&!pad.classList.contains('active')){
      const r=stage.getBoundingClientRect();
      if(r.width){
        const radius=v[2]/2;
        pad.style.left=Math.max(radius,Math.min(r.width/2-radius,v[0]/100*r.width))+'px';
        pad.style.top=Math.max(radius,Math.min(r.height-radius,v[1]/100*r.height))+'px';
      }
    }
  }
}
applyTouchLayout();
function openTouchLayoutEditor(){
  const panel=$('editorPanel'); if(!panel) return;
  panel.classList.remove('hidden');
  document.body.classList.add('editor-open');
  let player=0, selected='jump';
  panel.innerHTML=`<div class="editor-card touch-layout-card">
    <h2>📱 Touch-Layout gestalten</h2><p class="hint">Pad + Buttons direkt ziehen – keine Tabelle. Pad folgt im Spiel dem Finger, bleibt links der Mitte.</p>
    <div class="profile-tabs" id="touchPlayerTabs">${[1,2,3,4].map(i=>
      `<button type="button" class="menu-item menu-bar" data-player="${i-1}">Spieler ${i}</button>`).join('')}</div>
    <div class="editor-canvas touch-layout-canvas" id="touchLayoutCanvas" aria-label="Touch-Layout gestalten">
      ${TOUCH_BUTTONS.map(([id,icon,label])=>
        `<button type="button" class="editor-item touch-layout-item touch-layout-${id}" data-touch-layout="${id}"
          aria-label="${label} verschieben" title="${label}">${id==='pad'
            ? '<span class="touch-pad-arrow left">◀</span><span class="touch-pad-arrow right">▶</span><span class="touch-pad-knob"></span>'
            : icon}</button>`).join('')}
    </div>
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
  </div>`;
  const canvas=panel.querySelector('#touchLayoutCanvas');
  const size=panel.querySelector('#touchSize');
  const opacity=panel.querySelector('#touchOpacity');
  const save=()=>{ store.set('touchLayouts',touchLayouts); applyTouchLayout(); };
  function render(){
    panel.querySelectorAll('[data-player]').forEach(b=>
      b.classList.toggle('selected',Number(b.dataset.player)===player));
    canvas.querySelectorAll('[data-touch-layout]').forEach(el=>{
      const v=touchLayouts[player][el.dataset.touchLayout];
      el.style.left=v[0]+'%'; el.style.top=v[1]+'%';
      el.style.width=v[2]+'px'; el.style.height=v[2]+'px';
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
      const move=ev=>{
        const r=canvas.getBoundingClientRect();
        const v=touchLayouts[player][selected];
        v[0]=Math.max(3,Math.min(97,(ev.clientX-r.left)/r.width*100));
        v[1]=Math.max(5,Math.min(95,(ev.clientY-r.top)/r.height*100));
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
  render();
  normalizeMenuSelection(panel,
    panel.querySelector('[data-player].selected')||undefined);
  updateMenuBackTop();
}
// Eigene Tasten-/Maus-Belegung (Tastatur Setting): gespeichert und
// im Spiel aktiv (basic.js liest 'snr2-bindings'). Rechtsklick ist
// belegbar, weil browser-guard.js das Kontextmenue im ganzen
// Spiel-Tab sperrt (Leon). Standard-Belegung bleibt daneben aktiv.
function loadBindings(){
  const b=store.get('bindings',null)||{};
  const norm=v=>Array.isArray(v)?v:[{},{},{},{}];
  return {mouse:norm(b.mouse),key:norm(b.key)};
}
function saveBindings(bindings){
  store.set('bindings',bindings);
  dispatchEvent(new CustomEvent('snr-bindings'));
}
function openEditor(title){
  const panel=$('editorPanel'); if(!panel) return;
  panel.classList.remove('hidden');
  const isKeyboard=title.includes('Tastatur');
  const actions=['Links','Rechts','Sprung','Schnellangriff','Spezialangriff','Schild','Greifen','Sprint'];
  const bindings=loadBindings();
  let player=0, capturing=null, suppressClickUntil=0;
  panel.innerHTML=`<div class="editor-card"><h2>${title}</h2>
    ${isKeyboard?'<p class="hint">Taste oder Maustaste drücken – Rechtsklick geht auch, das Browser-Menü ist im Spiel-Tab aus.</p>':''}
    <div class="profile-tabs">${[1,2,3,4].map(i=>`<button type="button" class="menu-item menu-bar" data-bind-player="${i-1}">Spieler ${i}</button>`).join('')}</div>
    ${actions.map(a=>`<div class="menu-item menu-bar"><span class="setting-label">${a}</span>
      <button type="button" class="mapping-bind menu-item menu-bar" data-action="${a}">Belegung wählen</button>
      <button type="button" class="menu-item menu-bar" data-del="${a}">✕</button></div>`).join('')}
  </div>`;
  const labelFor=a=>{
    if(!isKeyboard) return 'Belegung wählen';
    const parts=[];
    if(bindings.key[player][a]) parts.push(bindings.key[player][a]);
    if(bindings.mouse[player][a]!==undefined)
      parts.push(mouseButtonName(bindings.mouse[player][a]));
    return parts.length?parts.join(' + '):'Belegung wählen';
  };
  const render=()=>{
    panel.querySelectorAll('[data-bind-player]').forEach(b=>{
      const on=Number(b.dataset.bindPlayer)===player;
      b.classList.toggle('selected',on);
      b.classList.toggle('focused',on);
      b.classList.toggle('is-focused',on);
    });
    panel.querySelectorAll('.mapping-bind').forEach(b=>{
      if(capturing!==b) b.textContent=labelFor(b.dataset.action);
    });
  };
  const stopCapture=done=>{
    if(done&&capturing) suppressClickUntil=Date.now()+400; // Folge-Click ignorieren
    capturing=null; window.__snrBindingCapture=false;
    removeEventListener('keydown',onKey,true);
    removeEventListener('mousedown',onMouse,true);
    clearTimeout(stopCapture.t); render();
  };
  const onKey=e=>{
    if(!capturing) return;
    e.preventDefault(); e.stopPropagation();
    if(e.code!=='Escape'){
      bindings.key[player][capturing.dataset.action]=e.code;
      saveBindings(bindings);
      toast(`${capturing.dataset.action}: ${e.code} übernommen ✓`);
    }
    stopCapture(true);
  };
  const onMouse=e=>{
    if(!capturing) return;
    // Jede Maustaste inkl. Rechtsklick (button 2): Kontextmenue
    // ist gesperrt, die Belegung kommt hier an (Leon).
    e.preventDefault(); e.stopPropagation();
    bindings.mouse[player][capturing.dataset.action]=e.button;
    saveBindings(bindings);
    toast(`${capturing.dataset.action}: ${mouseButtonName(e.button)} übernommen ✓`);
    stopCapture(true);
  };
  panel.querySelectorAll('[data-bind-player]').forEach(b=>
    b.addEventListener('click',()=>{player=Number(b.dataset.bindPlayer);render();}));
  panel.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',()=>{
    delete bindings.key[player][b.dataset.del];
    delete bindings.mouse[player][b.dataset.del];
    saveBindings(bindings); render();
    toast(`${b.dataset.del}: Belegung gelöscht`);
  }));
  panel.querySelectorAll('.mapping-bind').forEach(b=>b.addEventListener('click',()=>{
    if(Date.now()<suppressClickUntil) return;
    if(!isKeyboard){ b.textContent='Belegung übernommen ✓'; return; }
    stopCapture(); capturing=b;
    window.__snrBindingCapture=true; // Browser-Shortcuts sperren
    b.textContent='Taste/Maustaste drücken … (5 s, Esc = Abbruch)';
    stopCapture.t=setTimeout(stopCapture,5000);
    addEventListener('keydown',onKey,true);
    addEventListener('mousedown',onMouse,true);
  }));
  render();
  normalizeMenuSelection(panel);
  updateMenuBackTop();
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
  if(slot) slot.innerHTML=`<div class="profile-card menu-card">
    <img src="assets/portraits-v39/${p.fav}.png" alt="" width="90">
    <strong>${p.name}</strong><span>⭐ ${charName(p.fav)} · 🖼 ${p.bg} · 🚩 ${p.banner}</span></div>`;
  const fav=$('profileFavGrid');
  if(fav && !fav.children.length){
    for(const [id,name] of CHARACTERS){
      const b=document.createElement('button');
      b.type='button'; b.className='menu-item menu-bar';
      b.innerHTML=`<img src="assets/portraits-v39/${id}.png" alt="" width="44"><span>${name}</span>`;
      b.addEventListener('click',()=>{profiles[activeProfile].fav=id;saveProfiles();refreshProfile(b);});
      fav.appendChild(b);
    }
  }
  for(const [gridId,key,vals] of [['profileBgGrid','bg',MAPS],['profileBannerGrid','banner',['Sprite','Neon','Halo','Turbo']]]){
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
    coll.innerHTML=CHARACTERS.map(([id,name])=>
      `<div class="achievement-cell"><img src="assets/portraits-v39/${id}.png" alt="" width="40"><span>${name}</span></div>`).join('');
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

// --- Online / Lobby (Screens exakt 1.0) ---
const onlineStatus=msg=>{ if($('onlineStatus')) $('onlineStatus').textContent=msg; };
$('onlineHost')?.addEventListener('click',()=>{
  const code=Array.from({length:6},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');
  $('onlineCodeBox')?.classList.remove('hidden');
  if($('onlineCode')) $('onlineCode').textContent=code;
  onlineStatus('Raum erstellt. Warte auf Mitspieler … (2.0: Online-Verbindung folgt)');
});
$('onlineJoin')?.addEventListener('click',()=>{
  const code=$('onlineJoinCode')?.value.trim();
  onlineStatus(code?`Verbinde mit Raum ${code.toUpperCase()} … (2.0: Online-Verbindung folgt)`:'Code eingeben.');
});
$('lobbyOpen')?.addEventListener('click',()=>showScreen('lobby'));
$('onlineCancel')?.addEventListener('click',()=>{onlineStatus('Nicht verbunden.');goBack();});
$('onlineRetry')?.addEventListener('click',()=>onlineStatus('Erneut versuchen …'));
$('onlineDiagnose')?.addEventListener('click',()=>{
  navigator.clipboard?.writeText('Sprite N Run 2.0 Diagnose: Menue Online, nicht verbunden.').catch(()=>{});
  toast('📋 Diagnose kopiert');
});
$('lobbyVisibility')?.addEventListener('click',e=>{
  const l=$('lobbyVisibilityLabel');
  if(l) l.textContent=l.textContent.includes('Öffentlich')?'👁️ Sichtbarkeit: Privat':'👁️ Sichtbarkeit: Öffentlich';
});
$('onlineRelay')?.addEventListener('click',()=>{
  const l=$('onlineRelayLabel');
  if(l) l.textContent=l.textContent.includes('Aus')?'🛰️ Relay erzwingen: An':'🛰️ Relay erzwingen: Aus';
});
$('lobbyLeaveQueue')?.addEventListener('click',goBack);
$('queueLeave')?.addEventListener('click',goBack);
$('queueLeaveLoading')?.addEventListener('click',goBack);
if($('ownFriendCode')) $('ownFriendCode').textContent=
  store.get('friendCode',null)||(()=>{const c='SNR2-'+Math.floor(1000+Math.random()*9000);
    store.set('friendCode',c);return c;})();
$('friendAdd')?.addEventListener('click',()=>toast('Freundschaftsanfrage gesendet'));
$('voiceAllow')?.addEventListener('click',async()=>{
  try{ await navigator.mediaDevices.getUserMedia({audio:true});
    if($('voiceStatus')) $('voiceStatus').textContent='Mikrofon zugelassen.';
  }catch{ if($('voiceStatus')) $('voiceStatus').textContent='Mikrofon nicht zugelassen – iPhone: Einstellungen > Safari > Mikrofon.'; }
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
  window.__snr2?.drawDummyAt(g,0,0,1,color,name,pose);
  g.restore();
  if($('photoName')) $('photoName').textContent=name;
}
$('photoPrev')?.addEventListener('click',()=>{photo.idx=(photo.idx+15)%16;drawPhoto();});
$('photoNext')?.addEventListener('click',()=>{photo.idx=(photo.idx+1)%16;drawPhoto();});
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
  window.__snr2?.pause(); showScreen('pause');
  const s=window.__snr2?.state;
  if($('pauseSummary')&&s) $('pauseSummary').textContent=
    `${s.players[0].name} HP ${s.players[0].hp} · ${s.players[1].name} HP ${s.players[1].hp}`;
}
$('pauseResume')?.addEventListener('click',resumeGame);
$('pauseMainMenu')?.addEventListener('click',()=>showScreen('main'));
$('pauseSettings')?.addEventListener('click',()=>showScreen('pauseSettings'));
$('pauseGraphics')?.addEventListener('click',()=>{
  graphicsReturn='pauseSettings'; showScreen('graphics');});
$('pauseBindings')?.addEventListener('click',()=>{
  controlsReturn='pauseSettings'; showScreen('controlsHub');});
$('pausePhoto')?.addEventListener('click',()=>{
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
    cam.zoom=Math.max(0.5,Math.min(2.5,cam.zoom*(d.zoom||1)));}
});
addEventListener('keydown',e=>{
  if(window.__snr2?.photoCam?.active){
    const cam=window.__snr2.photoCam, sp=28/cam.zoom;
    if(e.code==='KeyA'||e.code==='ArrowLeft') cam.x-=sp;
    if(e.code==='KeyD'||e.code==='ArrowRight') cam.x+=sp;
    if(e.code==='KeyW'||e.code==='ArrowUp') cam.y-=sp;
    if(e.code==='KeyS'||e.code==='ArrowDown') cam.y+=sp;
    if(e.code==='KeyQ') cam.zoom=Math.max(0.5,cam.zoom*0.92);
    if(e.code==='KeyE') cam.zoom=Math.min(2.5,cam.zoom*1.08);
    if(e.code==='KeyF'||e.code==='Enter') $('gamePhotoShot')?.click();
    if(e.code==='Escape') exitGamePhoto();
    return;
  }
  if(e.code==='Escape'&&screen) goBack();
});
// Toolbar wie 1.0
$('menuButton')?.addEventListener('click',()=>{window.__snr2?.pause();showScreen('main');});
$('pauseButton')?.addEventListener('click',pauseGame);
$('gamePauseButton')?.addEventListener('click',pauseGame); // Pause-Knopf im Spiel
$('restartButton')?.addEventListener('click',()=>startMatch());
$('soundButton')?.addEventListener('click',()=>{selection.sound=!selection.sound;saveSelection();
  toast(selection.sound?'🔊 Sound an':'🔇 Sound aus');});
$('controlsButton2')?.addEventListener('click',()=>{controlsReturn=screen||'main';showScreen('controlsHub');});
$('rotateButton')?.addEventListener('click',()=>toast('Handy drehen – Querformat spielt sich am besten.'));
$('fullscreenButton')?.addEventListener('click',()=>
  document.documentElement.requestFullscreen?.().catch(()=>{}));

// --- Winner Screen wie 1.0: Stats, beide bestaetigen, Map-Wahl ---
let resultConfirms=[false,false];
function showResult(state){
  resultConfirms=[false,false];
  const w=state.winner, [a,b]=state.players;
  if($('resultWinner')) $('resultWinner').textContent=`${w.name} gewinnt!`;
  if($('resultSub')) $('resultSub').textContent=
    `${charName(selection.characters[0])} vs. ${charName(selection.characters[1])} · ${selection.course}`;
  const hero=$('resultHero');
  if(hero){
    const g=hero.getContext('2d'); g.clearRect(0,0,hero.width,hero.height);
    const idx=w.id===0?selection.characters[0]:selection.characters[1];
    const color=(CHARACTERS.find(c=>c[0]===idx)||[])[2]||'#3b82f6';
    window.__snr2?.drawDummyAt(g,hero.width/2-36,40,2,color,w.name,'win');
  }
  const stats=$('resultStats');
  if(stats) stats.innerHTML=
    `<div class="result-row"><span></span><strong>P1</strong><strong>${state.mode==='cpu'?'CPU':'P2'}</strong></div>
     <div class="result-row"><span>K.O.</span><span>${a.kos}</span><span>${b.kos}</span></div>
     <div class="result-row"><span>HP übrig</span><span>${Math.max(0,a.hp)}</span><span>${Math.max(0,b.hp)}</span></div>`;
  const nav=$('resultConfirms');
  if(nav){
    nav.innerHTML='';
    ['P1 bestätigen',state.mode==='cpu'?'CPU bestätigt':'P2 bestätigen'].forEach((label,i)=>{
      const btn=document.createElement('button');
      btn.type='button'; btn.className='menu-item menu-bar primary';
      btn.textContent=label;
      btn.addEventListener('click',()=>{
        resultConfirms[i]=true; btn.textContent='✓ '+label; btn.disabled=true;
        if(state.mode==='cpu') resultConfirms[1]=true;
        if(resultConfirms.every(Boolean)){ flow=true; showScreen('map'); }
      });
      nav.appendChild(btn);
    });
  }
  showScreen('result');
}
// Titel-Helden aus Portraits
for(const [id,charId] of [['titleHero1','leon'],['titleHero2','mori'],['titleHero3','eduard'],
    ['menuHero1','leon'],['menuHero2','eduard']]){
  const c=$(id); if(!c) continue;
  const img=new Image();
  img.onload=()=>c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  img.src=`assets/portraits-v39/${charId}.png`;
}
$('menuBackTop')?.addEventListener('click',goBack);
// Controller: A druecken = zurueck in jedem Menue, NICHT im Spiel.
// Im Pause-Menue setzt A das Spiel fort (goBack 'pause' -> resumeGame).
// A ist je nach Pad buttons[1] (Switch) oder buttons[0] (Xbox/PS unten),
// deshalb beide Face-Buttons; im Spiel loest das nichts aus (Sprung bleibt).
// Start/Plus (buttons[9]) oeffnet/schliesst Pause wie die Pause-Taste.
let padPrev={a:false,start:false};
function pollPadMenu(){
  requestAnimationFrame(pollPadMenu);
  const pad=navigator.getGamepads?.()[0];
  const a=!!(pad?.buttons?.[0]?.pressed||pad?.buttons?.[1]?.pressed);
  const start=!!pad?.buttons?.[9]?.pressed;
  const capturing=!!document.querySelector('.mapping-bind')&&
    [...document.querySelectorAll('.mapping-bind')]
      .some(b=>b.textContent.includes('Eingabe drücken'));
  if(a&&!padPrev.a&&!capturing){
    if(editorOpen()||screen) goBack(); // Pause: A = weiter spielen
    else if(window.__snr2?.photoCam?.active) exitGamePhoto();
    // sonst Gameplay: A macht hier nichts
  }
  if(start&&!padPrev.start&&!capturing){
    if(screen==='pause') resumeGame();
    else if(!screen&&!window.__snr2?.photoCam?.active) pauseGame();
  }
  padPrev={a,start};
}
requestAnimationFrame(pollPadMenu);
window.__snrMenus={pause:pauseGame,result:showResult,showScreen,goBack,
  selectMenuPoint,normalizeMenuSelection,isDimRoot,DIM_SCREENS,applyGraphics,refreshGraphics,
  get screen(){return screen;}};
applyGraphics();
showScreen('title');
window.__snrMarkBooted?.();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js?v=touch-visible-1',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
