// Oben/Unten-Logik in jedem Auswahlmenue + Balken-Hitbox (Leon):
// Runter von oben -> erster Punkt darunter, hoch vom obersten
// Rand -> erster Punkt darueber, innerhalb Liste/Raster zur
// Zeile darueber/darunter, links/rechts in der Reihe. Balken
// bleibt an seiner Stelle, wird nur groesser (Anker links).
import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

for(const [name,src] of [['html',html],['menus',menus],
  ['basic',basic],['sw',sw]])
  ok(src.includes('online-177'),'cache bust '+name);

// Reine Navigationsfunktion aus menus.js ziehen und fahren.
const fnSrc=menus.match(/function navSpatialTarget[\s\S]*?\n}\n/)[0];
const navSpatialTarget=new Function(fnSrc+';return navSpatialTarget;')();
const item=(left,top,group,width=100,height=40)=>
  ({left,top,width,height,group});
const grid=(cols,rows,group,y0=0)=>
  Array.from({length:cols*rows},(_,i)=>
    item((i%cols)*110,y0+Math.floor(i/cols)*50,group));

// Hauptmenue: eine Balken-Liste, Wrap an beiden Enden.
const main=Array.from({length:6},(_,i)=>item(0,i*60,0,400,50));
ok(navSpatialTarget(main,0,'down')===1,'main runter');
ok(navSpatialTarget(main,5,'down')===0,'main runter Wrap zum ersten');
ok(navSpatialTarget(main,0,'up')===5,'main hoch Wrap zum letzten');
ok(navSpatialTarget(main,3,'up')===2,'main hoch');
ok(navSpatialTarget(main,0,'right')===1,'main rechts = naechster');
ok(navSpatialTarget(main,0,'left')===5,'main links Wrap');

// Einstellungen: obere Reihe -> erste Einstellungs-Zeile,
// oberste Zeile hoch -> erster Punkt oben (Items).
const settings=[
  ...Array.from({length:5},(_,i)=>item(i*110,0,0)),
  ...Array.from({length:4},(_,i)=>item(0,100+i*60,1,400,50)),
  ...Array.from({length:3},(_,i)=>item(0,400+i*60,2,400,50)),
];
ok(navSpatialTarget(settings,2,'down')===5,
  'einstellungen oben runter -> erste Zeile darunter');
ok(navSpatialTarget(settings,4,'down')===5,
  'einstellungen oben rechts runter -> erste Zeile');
ok(navSpatialTarget(settings,5,'up')===0,
  'einstellungen oberste Zeile hoch -> erster Punkt oben');
ok(navSpatialTarget(settings,5,'down')===6,'zeile runter');
ok(navSpatialTarget(settings,8,'down')===9,
  'letzte Zeile runter -> erster Standard-Punkt');
ok(navSpatialTarget(settings,9,'up')===5,
  'standard hoch -> erste Einstellungs-Zeile');
ok(navSpatialTarget(settings,1,'right')===2,'obere Reihe rechts');
ok(navSpatialTarget(settings,0,'left')===4,'obere Reihe links Wrap');

// Map-Raster + Spielregeln darunter: gleiche Spalte im Raster,
// oberste Reihe hoch -> Wrap, letzte Reihe runter -> Regeln,
// Regeln hoch -> erste Map.
const map=[...grid(4,3,0),item(0,220,1,400,40)];
ok(navSpatialTarget(map,1,'down')===5,'map runter gleiche Spalte');
ok(navSpatialTarget(map,6,'up')===2,'map hoch gleiche Spalte');
ok(navSpatialTarget(map,9,'down')===12,'map letzte Reihe -> Regeln');
ok(navSpatialTarget(map,12,'up')===0,'regeln hoch -> erste Map');
ok(navSpatialTarget(map,2,'up')===12,'map oberste Reihe hoch Wrap');
ok(navSpatialTarget(map,3,'right')===4,'map rechts Reihenende');
ok(navSpatialTarget(map,4,'left')===3,'map links Reihenanfang');

// Charakterwahl-Logik als Gruppen: Map/Steuerung/Items runter ->
// erster Character, oberste Character-Reihe hoch -> Map.
const character=[
  item(0,0,0),item(110,0,0),item(220,0,0),
  ...grid(4,4,1,80),
];
ok(navSpatialTarget(character,0,'down')===3,'map runter -> erster Char');
ok(navSpatialTarget(character,2,'down')===3,'items runter -> erster Char');
ok(navSpatialTarget(character,5,'up')===0,'oberste Char-Reihe hoch -> Map');
ok(navSpatialTarget(character,4,'down')===8,'char runter gleiche Spalte');

// Items: Raster -> Presets erster Punkt, Presets hoch -> erstes Item.
const items=[item(0,0,0,200),item(220,0,0,200),
  item(0,80,1),item(110,80,1),item(220,80,1)];
ok(navSpatialTarget(items,1,'down')===2,'items runter -> Alle an');
ok(navSpatialTarget(items,4,'up')===0,'presets hoch -> erstes Item');
ok(navSpatialTarget(items,0,'right')===1,'items rechts in Reihe');

// HUD: Spieler-Tabs -> Element-Tabs -> Slider -> Reset,
// hoch jeweils zum ersten Punkt darueber.
const hud=[
  ...Array.from({length:4},(_,i)=>item(i*110,0,0)),
  ...Array.from({length:3},(_,i)=>item(0,80+i*0,1)).map((it,i)=>
    item(i*110,80,1)),
  item(0,160,2,400),item(0,220,2,400),
  item(0,300,3,200),item(220,300,3,200),
];
ok(navSpatialTarget(hud,2,'down')===4,'hud spieler runter -> element 1');
ok(navSpatialTarget(hud,5,'down')===7,'hud element runter -> groesse');
ok(navSpatialTarget(hud,7,'down')===8,'hud groesse runter -> deckkraft');
ok(navSpatialTarget(hud,8,'down')===9,'hud deckkraft runter -> reset');
ok(navSpatialTarget(hud,9,'up')===7,'hud reset hoch -> erster slider');
ok(navSpatialTarget(hud,7,'up')===4,'hud slider hoch -> element 1');
ok(navSpatialTarget(hud,4,'up')===0,'hud element hoch -> spieler 1');
ok(navSpatialTarget(hud,3,'right')===0,'hud tabs rechts Wrap in Reihe');
ok(navSpatialTarget(hud,0,'left')===3,'hud tabs links Wrap in Reihe');

// Grafik-Tabelle: nur FOV-Regler, kein Sprung ins Leere.
const graphics=[item(200,0,0,300)];
ok(navSpatialTarget(graphics,0,'down')===0,'grafik runter bleibt');
ok(navSpatialTarget(graphics,0,'up')===0,'grafik hoch bleibt');

// Cursor startet auf erstem Punkt, Charakterwahl ausgenommen
// (eigene Spieler-Cursor), Editor startet auf Spieler 1.
ok(menus.includes("name!=='character'")&&
  menus.includes('navSyncFocus(false)'),'start erster punkt');
ok(menus.includes('window.__snrNavReset?.(); navSyncFocus(false);'),
  'editor start erster punkt');
// Innere Slider/Schritt-Knoepfe kein eigener Cursor-Punkt.
ok(menus.includes("el.closest?.('.setting-row')")&&
  menus.includes("contains('graphics-step')"),'cursor punkte bereinigt');
ok(menus.includes('adjustSetting(el.dataset.setting'),
  'links/rechts stellt einstellungs-wert');
// Charakter-Cursor-Regression: Farben + Panel-Logik unveraendert.
ok(menus.includes("['#ff7a00','#2563eb','#dc2626','#facc15']"),
  'char cursor farben');
ok(menus.includes('charZone[player]=\'chars\'; charCursors[player]=0'),
  'char panel runter erster character');
ok(menus.includes('charPanelIndex[player]=0'),
  'char oberste reihe hoch map');

// Balken-Hitbox: kein X-Versatz, keine Index-Skalierung,
// Anker linke Kante, ausgewaehlt nur groesser.
ok(menus.includes("setProperty('--fly-x','0px')"),'kein fly-x versatz');
ok(!menus.includes("'-14px'")&&!menus.includes("'-24px'")&&
  !menus.includes("'0.64'"),'keine index-verschiebung');
const barBlock=css.slice(css.lastIndexOf('menu-nav-1'),css.lastIndexOf('menu-nav-1')+3000);
ok(barBlock.includes('transform-origin:left center'),
  'anker linke kante');
ok(barBlock.includes('scale(1.03)')&&barBlock.includes('scale(.96)'),
  'ausgewaehlt nur groesser');
ok(!barBlock.includes('translateX'),'kein translateX im balken-fix');
ok(css.lastIndexOf('menu-nav-1')>
  css.lastIndexOf('translateX(var(--fly-x'),
  'balken-fix ueberschreibt alten versatz');
ok(barBlock.includes('border-left-width:8px'),
  'konstante rahmenbreite, keine kanten-verschiebung');

console.log(`menu-nav: ${n} checks ok`);
