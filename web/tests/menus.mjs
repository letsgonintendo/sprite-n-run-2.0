import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Alle Screens/Kategorien wie 1.0
for(const s of ['title','main','mode','character','map','profile','photo',
  'controlsHub','settings','gameSettings','myDefault','help','online','lobby','items','pause','pauseSettings','graphics','result'])
  ok(html.includes(`data-screen="${s}"`),'screen '+s);
for(const label of ['Versus Lokal','Versus Online','Player Card','Foto-Modus 3D',
  'Einstellungen','Gegen CPU','2 Spieler lokal','2P Touch gegenüber','3 Spieler',
  '4 Spieler','Mobile Settings','Controller Setting','Tastatur Setting',
  'Foto-Modus','Steuerung','Zurück zum Hauptmenü','Weiter','Spieleinstellungen','Grafikeinstellungen'])
  ok(html.includes(label),'kategorie '+label);
for(const id of ['titleStart','versusLocal','versusOnline','profileButton',
  'photoButton','settingsButton',
  
  'pauseResume','pausePhoto','pauseSettings',
  'pauseMatchSettings','pauseAllSettings','gameSettingsButton','graphicsList','menuBackTop','pauseMainMenu','gamePhotoBar','gamePhotoShot','gamePhotoExit',
  'resultWinner','resultStats','resultConfirms','startBar','editorPanel'])
  ok(html.includes(`id="${id}"`),'id '+id);
// Zurueck-Logik wie 1.0 + Doppelt-Tap + Winner beide bestaetigen -> Map
for(const frag of ["case 'profile': case 'photo': showScreen('main')",
  "case 'lobby': showScreen('online')","case 'help': showScreen('settings')",
  "case 'pause': resumeGame()","cat-bar","Weiter – Rematch",
  "showScreen('map')","showScreen('pauseSettings')","gameSettingsReturn='pauseSettings'","settingsReturn='pauseSettings'","setPhoto(true)"])
  ok(menus.includes(frag),'logik '+frag);
// Leon 2026-12-28: keine alten Character mehr irgendwo - alte
// Portrait-Dateien geloescht, Backdrop/Auswahl nur neue Sprites.
ok(!fs.existsSync(root+'assets/portraits-v39'),'alte Portraits geloescht');
ok(!html.includes('portraits-v39')&&html.includes('menuBackdropChars'),
  'Backdrop nur neue Sprites');
ok(html.includes('src/menus.js')&&html.includes('src/basic.js'),'scripts');
ok(html.includes('Sprite N Run 2.0'),'titel 2.0');

// Keine alten Zurueck-Menuepunkte mehr, nur Knopf oben rechts
for(const id of ['modeBack','charBack','mapBack','profileBack','photoBack',
  'controlsHubBack','settingsBack','helpBack','onlineBack','lobbyBack',
  'itemsBack','pauseSettingsBack','graphicsBack'])
  ok(!html.includes(`id="${id}"`),'kein alter Zurueckpunkt '+id);
ok(html.includes('id="menuBackTop"'),'zurueck oben rechts da');
ok(html.includes('id="difficultyBack"'),'schwierigkeit zurueck oben rechts da');
console.log(`menus tests ${n} ok`);
