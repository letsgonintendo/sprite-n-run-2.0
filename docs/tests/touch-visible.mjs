// Touch-Elemente im Gameplay sichtbar (Leon): Pad/Angriff/Sprung/Pause
// nicht raten muessen, gespeichertes off/unsichtbares Layout migriert.
import assert from 'node:assert'; import fs from 'node:fs';
import { touchControlsVisibleForPlayer, touchVisibilityByPlayer,
  touchDeviceAfterEvent }
  from '../src/basic.js';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(html.includes('id="touchPad"')&&html.includes('data-touch="attack"')&&
   html.includes('data-touch="special"')&&
   html.includes('data-touch="jump"')&&html.includes('id="gamePauseButton"'),
   'Pad Schnell Spezial Sprung Pause im Markup');
ok(html.includes('<small>Schnell</small>')&&html.includes('<small>Spezial</small>')&&
   html.includes('<small>Sprung</small>'),
   'Zwei Angriffsknoepfe beschriftet');
ok(css.includes('Touch-Elemente im Gameplay immer sichtbar'),'sichtbar Override');
ok(css.includes('body.playing:not(.menu-open):not(.game-photo) .touch-layer')&&
   css.includes('opacity:1!important'),'Touch-Layer im Gameplay opacity 1');
ok(css.includes('.touch-basic button{display:flex'),'Buttons stark gezeichnet');
ok(menus.includes("touchPlayerFix1")&&menus.includes("selection.touchVisibility='auto'")&&
   menus.includes('Nur Touch-Spieler'),
   'Nur Touch-Spieler: Tastatur/Controller blendet Touch-Layout aus');
ok(!touchControlsVisibleForPlayer({activeDevice:'keyboard'}),
   'Tastatur-Spieler keine Touch-Elemente');
ok(!touchControlsVisibleForPlayer({activeDevice:'controller'}),
   'Controller-Spieler keine Touch-Elemente');
ok(touchControlsVisibleForPlayer({activeDevice:'touch'}),
   'Touch-Spieler sieht seine Elemente');
ok(!touchControlsVisibleForPlayer({activeDevice:'keyboard',touchVisibility:'on'}),
   'Immer an hebelt die Regel nicht aus');
ok(JSON.stringify(touchVisibilityByPlayer(['touch','controller'],'2p'))==='[true,false]',
   'Split: nur Touch-Haelfte (P1) zeigt Elemente');
ok(JSON.stringify(touchVisibilityByPlayer(['keyboard','touch'],'2p'))==='[false,true]',
   'Split: Tastatur-Haelfte leer, Touch-Haelfte zeigt Elemente');
ok(JSON.stringify(touchVisibilityByPlayer(['controller','controller'],'2p'))==='[false,false]',
   'Split: zwei Controller, kein Touch-Overlay');
ok(JSON.stringify(touchVisibilityByPlayer(['touch','touch'],'cpu'))==='[true,false]',
   'CPU braucht keine Touch-Elemente');
// Leon 2026-12-27: Verbundener Controller blendet sofort aus,
// auch ohne Druck. Erst Touch zeigt wieder, Controller-Eingabe
// oder erneutes Verbinden blendet wieder aus. Tastatur/Maus:
// erste Verwendung blendet aus (Browser kann Tastatur nicht als
// verbunden abfragen), Touch zeigt wieder.
let device='touch';
ok(touchControlsVisibleForPlayer({activeDevice:device}),'Start Touch sichtbar');
device=touchDeviceAfterEvent(device,'start',true);
ok(device==='controller'&&!touchControlsVisibleForPlayer({activeDevice:device}),
  'Controller schon beim Start verbunden: ohne Druck ausgeblendet');
device=touchDeviceAfterEvent(device,'touch');
ok(device==='touch'&&touchControlsVisibleForPlayer({activeDevice:device}),
  'Touch blendet trotz verbundenem Controller wieder ein');
device=touchDeviceAfterEvent(device,'pad-input',true);
ok(device==='controller'&&!touchControlsVisibleForPlayer({activeDevice:device}),
  'Controller-Eingabe blendet wieder aus');
device=touchDeviceAfterEvent('touch','pad-connected',true);
ok(device==='controller','Connect waehrend Spiel blendet sofort aus');
device=touchDeviceAfterEvent(device,'touch');
device=touchDeviceAfterEvent(device,'pad-connected',true);
ok(device==='controller','Erneutes Verbinden blendet wieder aus');
device=touchDeviceAfterEvent(device,'keyboard');
ok(device==='keyboard'&&!touchControlsVisibleForPlayer({activeDevice:device}),
  'Tastatur-Verwendung blendet aus');
device=touchDeviceAfterEvent(device,'touch');
ok(device==='touch'&&touchControlsVisibleForPlayer({activeDevice:device}),
  'Touch nach Tastatur blendet wieder ein');
device=touchDeviceAfterEvent(device,'keyboard');
ok(device==='keyboard','Naechste Tastatur-Eingabe blendet wieder aus');
ok(touchDeviceAfterEvent('touch','start',false)==='touch',
  'Start ohne Controller behaelt Touch');
ok(touchDeviceAfterEvent('keyboard','start',false)==='keyboard',
  'Start nach Tastatur-Menue behaelt Tastatur');
ok(touchDeviceAfterEvent('controller','pad-disconnected',false)==='touch',
  'Controller getrennt: Touch-Knoepfe wieder da');
ok(touchDeviceAfterEvent('keyboard','pad-disconnected',false)==='keyboard',
  'Controller getrennt hebt Tastatur nicht auf');
// Split pro Haelfte: P1 Touch sichtbar, P2 Controller verbunden
// unsichtbar; Touch rechts macht P2 zum Touch-Spieler, Controller-
// Eingabe rechts blendet P2 wieder aus, P1 bleibt unberuehrt.
let devices=['touch','controller'];
ok(JSON.stringify(touchVisibilityByPlayer(devices,'2p'))==='[true,false]',
  'Split: P1 Touch ein, P2 Controller verbunden aus');
devices[1]=touchDeviceAfterEvent(devices[1],'touch');
ok(JSON.stringify(touchVisibilityByPlayer(devices,'2p'))==='[true,true]',
  'Split: Touch auf P2-Haelfte zeigt P2 wieder');
devices[1]=touchDeviceAfterEvent(devices[1],'pad-input',true);
ok(JSON.stringify(touchVisibilityByPlayer(devices,'2p'))==='[true,false]',
  'Split: P2 Controller-Eingabe aus, P1 Touch bleibt');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
ok(basic.includes('touchVisibilityByPlayer(activeDevices')&&
   basic.includes('syncConnectedControllers({ force: true })')&&
   basic.includes("addEventListener('gamepadconnected'")&&
   basic.includes("addEventListener('gamepaddisconnected'")&&
   basic.includes('assignedPadKeys')&&
   basic.includes('touch-split-p1')&&!basic.includes('touch-pause-hidden'),
   'Browser: Connect-Zustand pro Spieler, Split-Haelfte, Pause fuer jeden');
ok(basic.includes('controllerConnectedP1')&&
   basic.includes('e.clientX >= innerWidth / 2'),
   'Browser: Connect-Dataset und Touch-Haelfte im Split');
ok(html.includes('Ist dein Controller verbunden, sind sie sofort ausgeblendet'),
   'Hilfe: verbundener Controller blendet sofort aus');
ok(css.includes('body.playing:not(.menu-open):not(.game-photo).touch-device-hidden .touch-layer')&&
   css.includes('body.touch-split-p1 .touch-layer')&&
   css.includes('width:50%!important')&&
   !css.includes('touch-pause-hidden'),
   'CSS: Split nur Touch-Haelfte, zentraler Pause-Knopf Ausnahme');
ok(menus.includes('Math.max(.55,Math.min(1'),'Deckkraft mindestens .55');
ok(menus.includes('Math.max(56,Math.min(170'),'Groesse mindestens 56');
ok(menus.includes("if(!name){ applyGraphics(); applyTouchLayout(); }"),
   'beim Gameplay-Start neu angewendet');
ok(html.includes('touch-connected-1')&&sw.includes('touch-connected-1'),'Cache-Bust');
console.log(`touch-visible tests ${n} ok`);
