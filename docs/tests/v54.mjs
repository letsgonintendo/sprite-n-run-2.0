// V54: Menues Fix (Leon) — direkt neu belegen ohne erst zu loeschen,
// Mehrfachauswahl fuegt neue Eingabe dazu, keine Beschreibungen ueber
// der Tastenbelegung, Spieler 1-4 ganz oben, darunter direkt Belegung.
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { assignBind, actionsOf } = await import('../src/controls.js');
let ok = 0;
const t = (c, m) => { if (!c) throw new Error(m); ok++; };

// Ohne Mehrfach: Knopf anklicken + neue Eingabe = alte Belegung ersetzt.
{
  const r = assignBind({ A: 'jump', B: 'run' }, 'X', 'jump', false);
  t(r.ok && r.map.X === 'jump' && r.map.A === null && r.map.B === 'run',
    'direkt neu belegen ersetzt alte Eingabe');
  t(JSON.stringify(r.replacedInputs) === '["A"]', 'ersetzte Eingabe gemeldet');
}
// Ohne Mehrfach: Aktion aus einem Stapel heraus direkt umlegen,
// die anderen Aktionen auf der alten Eingabe bleiben.
{
  const r = assignBind({ A: ['jump', 'run'], B: 'item' }, 'B', 'jump', false);
  t(r.ok && r.map.A === 'run' && r.map.B === 'jump',
    'direkt umlegen behaelt Rest des alten Stapels, Ziel ersetzt');
}
// Ohne Mehrfach: mehrere alte Eingaben werden alle ersetzt (kein
// doppeltes Loeschen noetig).
{
  const r = assignBind({ A: 'jump', X: 'jump', B: 'run' }, 'Y', 'jump', false);
  t(r.ok && r.map.Y === 'jump' && r.map.A === null && r.map.X === null,
    'alle alten Eingaben in einem Schritt ersetzt');
}
// Mit Mehrfachauswahl: andruecken + neuen Knopf druecken = kommt dazu,
// alte Belegungen und Stapel bleiben (wie vorher).
{
  const r = assignBind({ A: 'jump', B: 'run' }, 'X', 'jump', true);
  t(r.ok && r.map.A === 'jump' && r.map.X === 'jump' && r.map.B === 'run',
    'Mehrfach: neue Eingabe kommt dazu');
  const r2 = assignBind({ A: ['jump', 'run'], B: 'jump' }, 'A', 'item', true);
  t(r2.ok && JSON.stringify(actionsOf(r2.map.A)) === '["jump","run","item"]' &&
    r2.map.B === 'jump', 'Mehrfach: auf belegte Eingabe stapeln bleibt');
  const r3 = assignBind(r.map, 'Y', 'jump', true);
  t(r3.ok && r3.map.A === 'jump' && r3.map.X === 'jump' && r3.map.Y === 'jump',
    'Mehrfach: dritte Eingabe kommt ebenfalls dazu');
}
// Menue-Aufbau: Spieler 1-4 ganz oben, darunter direkt die Belegung,
// keine Beschreibungen/Legende darueber (Mobile/Controller/Tastatur
// nutzen denselben Editor mit forcedKind).
{
  const controls = readFileSync(new URL('../src/controls.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const tpl = controls.slice(controls.indexOf('panel.innerHTML = `'),
    controls.indexOf('const canvasEl'));
  const tabs = tpl.indexOf('id="edPlayerTabs"');
  const mapping = tpl.indexOf('id="edMapping"');
  const title = tpl.indexOf('id="edTitle"');
  t(tabs >= 0 && mapping > tabs, 'Spieler-Auswahl ueber der Belegung');
  t(!tpl.slice(0, mapping).includes('editor-hint') &&
    !tpl.includes('editor-hint') && !tpl.includes('mapping-legend') &&
    !tpl.includes('Belegung (Mapping)'),
    'keine Beschreibungen ueber der Tastenbelegung');
  t(tpl.slice(tabs, mapping).includes('mapping-scroll') &&
    !tpl.slice(tabs, mapping).includes('<h3') &&
    !tpl.slice(tabs, mapping).includes('<p'),
    'direkt unter Spieler 1-4 beginnt die Belegung');
  t(title > mapping, 'Titel/Beschreibung erst unter der Belegung');
  t(controls.includes("kind==='touch'?'📱 Mobile Settings") &&
    controls.includes("kind==='pad'?'🎮 Controller Setting'") &&
    controls.includes("'⌨ Tastatur Setting'"),
    'Mobile/Controller/Tastatur Settings vorhanden');
  t(html.includes('V54') && sw.includes('sprite-n-run-v54'), 'Version V54 + Cache');
}
console.log('v54', ok, 'ok');
