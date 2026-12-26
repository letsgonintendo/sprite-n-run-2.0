// Sprite N Run 2.0 — Browser-Funktionen im Spiel-Tab sperren (Leon):
// Rechtsklick darf ingame und in der Tastenbelegung kein Browser-
// Kontextmenue oeffnen (sonst ist Rechtsklick nicht belegbar), und
// waehrend des Spielens sollen Auswahl, Drag, Scrollen, Zoom und
// Browser-Shortcuts nicht dazwischenfunken, soweit das Web es
// erlaubt. Ehrliche Grenze: Tab-/Fenster-Shortcuts des Browsers
// (Strg+W/T/N, Alt+F4, DevTools-Kombis) kann eine Webseite nicht
// zuverlaessig abfangen - die bleiben Browser-Sache.

export const MOUSE_BUTTON_NAMES = [
  'Linksklick', 'Mittelklick', 'Rechtsklick',
  'Maustaste 4 (Zurück)', 'Maustaste 5 (Vor)',
];
export const mouseButtonName = button =>
  MOUSE_BUTTON_NAMES[button] || `Maustaste ${button + 1}`;

// Textfelder (Name, Codes) behalten ihre Eingabe-Shortcuts, damit
// Einfuegen/Loeschen in Menues weiter geht. Das Kontextmenue ist
// trotzdem ueberall im Spiel-Tab aus (Leon: Rechtsklick belegen).
export function isEditableTarget(target) {
  if (!target || typeof target !== 'object') return false;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' ||
    target.isContentEditable === true;
}

// Browser-Shortcuts, die eine Seite per preventDefault stoppen kann.
const CTRL_BLOCKED = new Set([
  'KeyR', 'KeyP', 'KeyS', 'KeyF', 'KeyG', 'KeyD', 'KeyH', 'KeyJ',
  'KeyO', 'KeyU', 'KeyA', 'KeyC', 'KeyX', 'KeyV', 'KeyZ', 'KeyY',
  'KeyL', 'KeyK', 'KeyE', 'Equal', 'Minus', 'Digit0', 'NumpadAdd',
  'NumpadSubtract', 'Numpad0',
]);
const F_BLOCKED = new Set(['F1', 'F3', 'F5', 'F6', 'F7']);

export function shouldBlockKeydown(e, { playing = false, editable = false, binding = false } = {}) {
  if (!e || !e.code) return false;
  // Waehrend eine Belegung aufgenommen wird, darf kein Shortcut
  // dazwischenfunken (auch Strg+R/F5 als Belegung geht dann ans Spiel).
  if (binding) return true;
  if (editable) return false; // Menue-Textfelder: normal tippen/einfuegen
  const mod = e.ctrlKey || e.metaKey;
  if (mod && CTRL_BLOCKED.has(e.code)) return true; // Reload/Suche/Zoom/...
  if (F_BLOCKED.has(e.code)) return true;           // Hilfe/Suche/Reload
  if (!playing) return false;
  // Nur im Spiel: Fokus-Wandern, Scroll-Tasten, Quick-Find, Verlauf.
  if (e.code === 'Tab') return true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
       'PageUp', 'PageDown', 'Home', 'End', 'Slash', 'Quote',
       'Backspace'].includes(e.code)) return true;
  if (e.altKey && (e.code === 'ArrowLeft' || e.code === 'ArrowRight'))
    return true; // Verlauf zurueck/vor per Alt+Pfeil
  return false;
}

export function installBrowserGuard(win = globalThis, doc = globalThis.document) {
  if (!win?.addEventListener || !doc?.addEventListener) return false;
  if (win.__snrBrowserGuard) return true;
  win.__snrBrowserGuard = true;
  const playing = () => doc.body?.classList?.contains('playing') &&
    !doc.body.classList.contains('menu-open');
  const stop = e => { e.preventDefault(); };

  // Rechtsklick: nie das Browser-Kontextmenue, weder ingame noch
  // in Menues/Tastenbelegung. mousedown kommt trotzdem an, also
  // ist Rechtsklick normal beleg- und spielbar.
  win.addEventListener('contextmenu', stop, true);
  // Mittelklick-Autoscroll / Link in neuem Tab, Bild-Drag, Auswahl.
  win.addEventListener('auxclick', stop, true);
  doc.addEventListener('dragstart', e => {
    if (!isEditableTarget(e.target)) stop(e);
  }, true);
  doc.addEventListener('selectstart', e => {
    if (!isEditableTarget(e.target)) stop(e);
  }, true);
  // Zwischenablage nur im Spiel sperren; in Menues (Codes) erlaubt.
  for (const type of ['copy', 'cut', 'paste'])
    doc.addEventListener(type, e => {
      if (playing() && !isEditableTarget(e.target)) stop(e);
    }, true);
  // Mausrad: Strg/Cmd+Rad = Browser-Zoom immer sperren; im Spiel
  // auch normales Rad (Scrollen). In Menues darf das Rad scrollen.
  win.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || playing()) stop(e);
  }, { capture: true, passive: false });
  // Safari-Pinch-Zoom (gesture*) und Touch-Scroll/Pull-to-Refresh
  // im Spiel; Menues behalten ihr Scrollen (touch-action: pan-y).
  for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
    win.addEventListener(type, stop, { capture: true, passive: false });
  win.addEventListener('touchmove', e => {
    if (playing() && !isEditableTarget(e.target)) stop(e);
  }, { capture: true, passive: false });
  // Browser-Shortcuts (siehe shouldBlockKeydown). preventDefault
  // stoppt nur die Browser-Aktion; das Spiel liest die Taste selbst.
  win.addEventListener('keydown', e => {
    if (shouldBlockKeydown(e, {
      playing: playing(),
      editable: isEditableTarget(e.target),
      binding: !!win.__snrBindingCapture,
    })) stop(e);
  }, true);
  return true;
}

if (typeof document !== 'undefined') installBrowserGuard();
