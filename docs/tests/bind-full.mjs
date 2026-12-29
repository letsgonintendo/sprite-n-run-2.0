// Komplette Tastenbelegung wie 1.0 (Leon), angepasst auf die
// derzeitige Menge: Spieler 1-4, Tabelle Aktion|Belegung|Mehrfach|X,
// Xbox/PlayStation/Switch Pro konfiguriert, Geraete-Layout oben
// eingeblendet + Capture-Overlay obere Haelfte, Animationen,
// Controller funktioniert im Menue (Fokus/Bestaetigen/Zurueck je Typ).
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step } from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Alle derzeitigen Aktionen belegbar
for(const a of ['Links','Rechts','Oben','Unten','Sprung',
  'Schnellangriff','Spezialangriff','Schild','Greifen','Sprint','Pause','Chat'])
  ok(menus.includes(`'${a}'`)&&basic.includes(`'${a}'`),'aktion '+a);
// Editor wie 1.0: Tabs oben, Tabelle, Mehrfach, X sofort, 5 s
for(const frag of ['mapping-player-tab','mapping-table','mapping-bind',
  'mapping-multi-check','bind-delete','editorDone',
  'deadline:Date.now()+5000','capture-overlay','captureCountdown',
  'edSprintToggle','edResetMapping','__snrBindingCapture'])
  ok(menus.includes(frag),'editor '+frag);
ok(menus.includes('✕ löscht sofort')||menus.includes('löscht SOFORT')||
   menus.includes('sofort löschen'),'X loescht sofort');
// Controller-Typen komplett konfiguriert
for(const frag of ["switch:{name:'Nintendo Switch Pro'",
  "xbox:{name:'Xbox'","playstation:{name:'PlayStation (DualSense)'",
  'confirm:1,back:0','Kreuz ✕ (unten)','Quadrat □ (links)',
  'Dreieck △ (oben)','ZL','LT','L2','detectPadType',
  'edDeadzoneLeft','edDeadzoneRight','edCalibrateLeft',
  'edResetCalibration','edStickValues','viz-touchpad'])
  ok(menus.includes(frag),'pad typ '+frag);
// Defaults physisch: Sprung unten, Schnell links, Spezial rechts,
// Sprint oben, Schild Trigger, Greifen Bumper, Pause Start
ok(basic.includes('Sprung:[0]')&&basic.includes("Schnellangriff:[2,'rstickLeft'")&&
   basic.includes("Spezialangriff:[1,'rstickLeft'")&&basic.includes('Sprint:[3]')&&
   basic.includes('Schild:[6,7]')&&basic.includes('Greifen:[4,5]')&&
   basic.includes('Pause:[9]')&&basic.includes('Chat:[8]'),'pad defaults physisch');
// Tastatur-Defaults P1/P2 + Maus/Rechtsklick
ok(basic.includes("Schnellangriff:['KeyF']")&&
   basic.includes("Spezialangriff:['KeyG']")&&
   basic.includes("Schild:['KeyH']")&&basic.includes("Greifen:['KeyJ']")&&
   basic.includes("Schnellangriff:['Period']")&&
   basic.includes("Spezialangriff:['Slash']"),'key defaults');
ok(menus.includes("addEventListener('mousedown',onMouse,true)")&&
   menus.includes('mouseButtonName(e.button)'),'rechtsklick capture');
ok(basic.includes('assign.keyboardMouse')&&
   basic.includes('boundKey(action,i)')&&
   basic.includes('boundMouse(action,i)'),
   'tastatur+maus immer p1');
ok(basic.includes('padsNow[assign.padIndex]')&&
   basic.includes('padIndex:player === 0 ? -1 : player - 1'),
   'erster controller p2, zweiter p3');
ok(basic.includes('customBindings.deadzone[i]')&&
   basic.includes('customBindings.calibration[i]'),
   'deadzone/kalibrierung im spiel');
// Geraete-Layout oben eingeblendet, tippbar
for(const frag of ['editorLayoutTop','edInputViz','edKeyboardLayout',
  'data-viz-button','data-key-code','data-mouse-button',
  'viz-stick-dot','kb-key'])
  ok(menus.includes(frag),'layout oben '+frag);
// Animationen wie 1.0
for(const frag of ['editor-fade-window','dive-in','fly-in',
  'captureSnap','capturePulse','bindFlash','animationDelay'])
  ok(css.includes(frag)||menus.includes(frag),'animation '+frag);
ok(css.includes('.editor-layout-top.capture-overlay')&&
   css.includes('max-height:50dvh'),'overlay obere haelfte');
// Controller im Menue: Fokus, Bestaetigen/Zurueck je Typ, Bumper,
// Start/Pause, keine Navigation waehrend Belegung
for(const frag of ['navFocusList','navMove','navConfirm','navBack',
  'navStart','pad-focused','def.confirm','def.back',
  'window.__snrBindingCapture','bumper'])
  ok(menus.includes(frag),'menu nav '+frag);
ok(css.includes('.pad-focused'),'fokus neon-orange css');
// Hilfe + Cache
ok(html.includes('Komplette Tastenbelegung')&&
   html.includes('Switch Pro')&&html.includes('PlayStation'),
   'hilfe belegung');
ok(html.includes('online-88')&&sw.includes('online-88')&&
   sw.includes('src/menus.js?v=online-88'),'cache online-88');
// Sprint Halten-Modus im Sim: gehalten = sprinten, loslassen = stopp
const idle={left:false,right:true,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
let st=makeState('cpu');
for(let i=0;i<30;i++) step(st,[{...idle,sprintHeld:true,
  sprintHoldMode:true},idle],1/120);
ok(st.players[0].sprinting===true,'sprint halten: sprintet');
for(let i=0;i<5;i++) step(st,[{...idle,sprintHeld:false,
  sprintHoldMode:true},idle],1/120);
ok(st.players[0].sprinting===false,'sprint halten: loslassen stoppt');
// Toggle bleibt Standard
st=makeState('cpu');
step(st,[{...idle,sprintPressed:true},idle],1/120);
ok(st.players[0].sprinting===true,'sprint toggle an');
step(st,[idle,idle],1/120);
ok(st.players[0].sprinting===true,'sprint toggle bleibt an');
console.log(`bind-full ${n} ok`);
