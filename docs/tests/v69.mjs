// V69 (Leon): Tastenbelegung – ✕ loescht sofort, virtuelle/normale
// Eingabe sofort uebernommen, Controller/Tastatur nur waehrend der
// Belegung als Overlay in der oberen Screen-Haelfte (snapt von oben,
// nie Ueberlappung, darunter nichts bedienbar), 5 s Timeout.
import { readFileSync } from 'node:fs';
const { MAPPING_CAPTURE_TIMEOUT_MS } = await import('../src/controls.js');
let ok = 0; const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const c = readFileSync(new URL('../src/controls.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
t(html.includes('V69') && sw.includes('sprite-n-run-v69'), 'Version V69 + Cache');
// 5 Sekunden, automatisch abbrechen, Countdown sichtbar.
t(MAPPING_CAPTURE_TIMEOUT_MS === 5000, 'Timeout exakt 5 s');
t(c.includes("finishCapture({ reason: 'timeout' })"), 'Timeout bricht ab');
t(c.includes('Zeit um (5 Sekunden)'), 'Timeout-Status ehrlich');
t(c.includes('capture-countdown') && c.includes('noch ${left} s'), 'Countdown sichtbar');
t(c.includes('clearTimeout(captureTimer)'), 'Timer bei Belegen geloescht');
// ✕ sofort loeschen: eigener Handler, kein Doppel-Tap-Gate dafuer.
t(c.includes("del.dataset.deleteImmediate = 'true'"), '✕ sofort markiert');
t(c.includes('✕ druecken loescht SOFORT'), '✕ sofort dokumentiert');
t(!main.includes("contains('mapping-delete')") &&
  main.includes("contains('mapping-bind')"), 'Doppel-Tap nur Input-Auswahl, nicht ✕');
// Virtuelle + normale Eingabe sofort uebernommen.
t(c.includes("if (capture?.kind === 'pad') { finishCapture({ input }); return; }"),
  'virtueller Controller sofort');
t(c.includes("if (capture?.kind === 'key') { finishCapture({ input }); return; }"),
  'virtuelle Tastatur/Maus sofort');
t(c.includes('function onCaptureMouse') && c.includes("'MouseRight'"),
  'echte Maus-Taste sofort');
t(c.includes('finishCapture({\n          input: fresh[0]') ||
  c.includes('input: fresh[0], slot, pad'), 'echter Controller sofort');
// Overlay: nur waehrend Belegung, genau ein Geraet, verschwindet danach.
t(c.includes("const showPad = capture?.kind === 'pad'") &&
  c.includes("const showKey = capture?.kind === 'key'"), 'genau ein Geraet');
t(c.includes("viz.style.display = showPad ? 'block' : 'none'") &&
  c.includes("kb.style.display = showKey ? 'block' : 'none'"),
  'keine Ueberlappung Controller/Tastatur');
t(c.includes('updateCaptureOverlay(); // belegt/abgebrochen: Layout verschwindet'),
  'nach Belegen verschwindet Layout');
t(c.includes('updateCaptureOverlay(); // Controller/Tastatur blendet oben ein'),
  'naechste Taste blendet oben ein');
// CSS: fixed obere Haelfte, Snap von oben, darunter nichts bedienbar.
t(css.includes('.editor-layout-top{display:none}'), 'ohne Belegung versteckt');
t(css.includes('.editor-layout-top.capture-overlay{') &&
  css.includes('position:fixed') && css.includes('max-height:50dvh'),
  'obere Screen-Haelfte fixed');
t(css.includes('@keyframes captureSnap') &&
  css.includes('animation:captureSnap'), 'snapt von oben');
t(css.includes('pointer-events:auto') && css.includes('z-index:999'),
  'darunter nichts bedienbar');
console.log('v69', ok, 'ok');
