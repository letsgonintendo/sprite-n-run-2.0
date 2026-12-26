// Browser-Funktionen im Spiel-Tab (Leon): Rechtsklick darf kein
// Kontextmenue oeffnen (sonst nicht belegbar), Auswahl/Drag/Scroll/
// Zoom/Shortcuts waehrend des Spielens gesperrt, soweit das Web es
// erlaubt. Geprueft: Guard-Logik mit Fake-Events, Rechtsklick-
// Belegung im Editor, Maus-Belegung im Spiel, Cache-Bust.
import assert from 'node:assert'; import fs from 'node:fs';
import { installBrowserGuard, shouldBlockKeydown, isEditableTarget,
  mouseButtonName } from '../src/browser-guard.js';
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Fake-Fenster/Dokument: Handler einsammeln und Events feuern
function fakeDom(playing) {
  const handlers = { win: {}, doc: {} };
  const win = { addEventListener: (t, f) => { (handlers.win[t] ||= []).push(f); } };
  const doc = {
    body: { classList: { contains: c =>
      c === 'playing' ? playing : false } },
    addEventListener: (t, f) => { (handlers.doc[t] ||= []).push(f); },
  };
  const fire = (where, type, ev = {}) => {
    let prevented = false;
    const e = { preventDefault: () => { prevented = true; }, ...ev };
    for (const f of handlers[where][type] || []) f(e);
    return prevented;
  };
  return { win, doc, fire };
}
{
  const { win, doc, fire } = fakeDom(true);
  ok(installBrowserGuard(win, doc), 'Guard installiert');
  ok(fire('win', 'contextmenu', { button: 2 }),
     'Rechtsklick: kein Browser-Kontextmenue im Spiel');
  ok(fire('win', 'auxclick', { button: 1 }), 'Mittelklick-Autoscroll aus');
  ok(fire('doc', 'dragstart', { target: {} }), 'Bild-Drag aus');
  ok(fire('doc', 'selectstart', { target: {} }), 'Textauswahl aus');
  ok(fire('doc', 'copy', { target: {} }), 'Kopieren im Spiel aus');
  ok(fire('win', 'wheel', {}), 'Mausrad-Scrollen im Spiel aus');
  ok(fire('win', 'wheel', { ctrlKey: true }), 'Strg+Rad-Zoom aus');
  ok(fire('win', 'gesturestart', {}), 'Safari-Pinch-Zoom aus');
  ok(fire('win', 'touchmove', { target: {} }), 'Touch-Scroll im Spiel aus');
  ok(fire('win', 'keydown', { code: 'KeyR', ctrlKey: true }),
     'Strg+R Reload gesperrt');
  ok(fire('win', 'keydown', { code: 'F5' }), 'F5 Reload gesperrt');
  ok(fire('win', 'keydown', { code: 'Tab' }), 'Tab-Fokus im Spiel aus');
  ok(fire('win', 'keydown', { code: 'Slash' }), 'Quick-Find im Spiel aus');
  ok(!fire('win', 'keydown', { code: 'KeyF' }),
     'Normale Spieltaste F bleibt frei');
}
{
  // Menue: Kontextmenue trotzdem aus (Rechtsklick belegen!), aber
  // Scrollen und Textfeld-Shortcuts bleiben benutzbar.
  const { win, doc, fire } = fakeDom(false);
  installBrowserGuard(win, doc);
  ok(fire('win', 'contextmenu', { button: 2 }),
     'Rechtsklick: auch in Tastenbelegung kein Kontextmenue');
  ok(!fire('win', 'wheel', {}), 'Menue darf mit Mausrad scrollen');
  ok(fire('win', 'wheel', { ctrlKey: true }),
     'Browser-Zoom auch im Menue aus');
  const input = { tagName: 'INPUT' };
  ok(isEditableTarget(input), 'Textfeld erkannt');
  ok(!fire('doc', 'selectstart', { target: input }),
     'Textfeld-Auswahl in Menues erlaubt');
  ok(!fire('win', 'keydown', { code: 'KeyV', ctrlKey: true, target: input }),
     'Einfuegen im Textfeld erlaubt');
  ok(!fire('win', 'touchmove', { target: {} }),
     'Menue-Scrollen per Touch bleibt');
}
// Shortcut-Logik pur
ok(shouldBlockKeydown({ code: 'Equal', ctrlKey: true }, {}),
   'Strg+Plus Zoom gesperrt');
ok(shouldBlockKeydown({ code: 'Digit0', metaKey: true }, {}),
   'Cmd+0 Zoom gesperrt');
ok(shouldBlockKeydown({ code: 'KeyR', ctrlKey: true },
   { binding: true }), 'Belegung aufnehmen: Shortcut ans Spiel');
ok(!shouldBlockKeydown({ code: 'KeyA' }, { playing: true }),
   'Laufen-Taste frei');
ok(mouseButtonName(2) === 'Rechtsklick', 'Button 2 heisst Rechtsklick');
ok(mouseButtonName(0) === 'Linksklick', 'Button 0 heisst Linksklick');

// Verdrahtung: Guard geladen, Editor faengt Maus, Spiel liest Maus
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const menus = fs.readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
ok(html.includes('browser-guard.js?v=stampf-musik-gegner-1'),
   'Guard-Script im Spiel-Tab geladen');
ok(html.indexOf('browser-guard.js') < html.indexOf('basic.js'),
   'Guard laedt vor dem Spiel');
ok(html.includes('Rechtsklick') && html.includes('Kontextmenü'),
   'Hilfe erklaert Rechtsklick-Belegung + gesperrte Browser-Funktionen');
ok(menus.includes("addEventListener('mousedown',onMouse,true)"),
   'Editor nimmt Maustasten auf');
ok(menus.includes('bindings.mouse[player][capturing.action]')&&
   menus.includes('mouseButtonName(e.button)'),
   'Rechtsklick wird als Belegung gespeichert');
ok(menus.includes('__snrBindingCapture'),
   'Waehrend Belegung Shortcuts gesperrt');
ok(basic.includes('boundMouse(action,i)') &&
   basic.includes("held('Schnellangriff')") &&
   basic.includes("held('Schild')") && basic.includes("held('Sprint')"),
   'Gebundene Maustaste wirkt im Spiel');
ok(basic.includes('mouseButtons.clear()'),
   'Maus-Inputs locken nicht (clearInputs)');
ok(css.includes('-webkit-touch-callout: none'),
   'Kein iOS-Langdruck-Menue');
ok(css.includes('-webkit-user-drag: none'), 'Kein Bild-Drag per CSS');
ok(sw.includes('stampf-musik-gegner-1') &&
   sw.includes('src/browser-guard.js?v=stampf-musik-gegner-1'),
   'Cache-Bust stampf-musik-gegner-1');
console.log(`browser-guard ${n} ok`);
