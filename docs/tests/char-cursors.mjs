// Charakter-Cursor je Spieler (Leon 27.12.)
import assert from 'node:assert'; import fs from 'node:fs';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
ok(menus.includes("CHAR_CURSOR_COLORS=['#ff7a00','#2563eb','#dc2626','#facc15']"),
  'Farben P1 orange P2 blau P3 rot P4 gelb');
ok(menus.includes('let charCursors=[0,0,0,0]'),'Startcursor erster Character');
ok(menus.includes('resetCharCursors()'),'Reset auf ersten Character');
ok(menus.includes("if(selection.mode==='cpu') return [0]"),'CPU kein Cursor');
ok(menus.includes('charHumanPlayers()'),'echte Spieler Cursor');
ok(menus.includes("charZone[player]='chars'; charCursors[player]=0"),
  'runter von Map/Einstellungen/Items zum ersten Character');
ok(menus.includes("if(dir==='up'&&idx<cols)"),'hoch oberste Reihe');
ok(menus.includes("charZone[player]='panel'; charPanelIndex[player]=0"),
  'hoch zu Map (erster Punkt)');
ok(menus.includes("const charPanelIds=['panelMap','panelControls','panelItems']"),
  'Panel Map/Einstellungen/Items');
ok(menus.includes('moveCharCursor(player,dir)'),'Cursor pro Spieler bewegen');
ok(menus.includes("const player=inputMode==='controller'?idx:idx+1"),
  'Controller-Zuordnung pro Cursor');
ok(menus.includes('confirmChar(player)')&&menus.includes('backChar(player)'),
  'Bestaetigen/Zurueck pro Spieler');
ok(menus.includes('chosen.slice(0,playerCountForMode(selection.mode)).every(Boolean)'),
  'Start erst alle gewaehlt');
ok(css.includes('.char-cursor')&&css.includes('--cursor-color'),'Cursor Rahmen css');
ok(menus.includes('cur.style.inset=`${-4-player*5}px`'),'Rahmen versetzt');
ok(html.includes('football-clash-1'),'cache football-clash-1');
console.log(`char-cursors: ${n} ok`);
