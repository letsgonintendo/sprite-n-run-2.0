// V65 Foto-Modus (Leon): um den Anzeige-Screen herum nach unten
// scrollen koennen + schoeneres Design um den Screen, passend zum
// Menue darunter. Beide Foto-Modi (Hauptmenue + im Spiel).
import { readFileSync } from 'node:fs';
let ok = 0; const t = (c, m) => { if (!c) throw new Error(m); ok++; };
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const v65 = css.slice(css.indexOf('/* V65 Foto-Modus'));
t(v65.length > 500, 'V65 CSS vorhanden');
// Rahmen um Anzeige-Screen + Scroll-Hinweis + Menue-ID
t(html.includes('class="photo-frame" id="photoFrame"'), 'Design-Rahmen um Anzeige-Screen');
t(html.includes('id="photoScrollCue"'), 'Scroll-Hinweis-Button im Rahmen');
t(html.includes('class="photo-controls" id="photoControls"'), 'Menue darunter mit ID');
t(html.indexOf('photoFrame') < html.indexOf('photoControls'), 'Rahmen ueber Menue');
// Scrollen: Screen + Rahmen pan-y, Canvas behaelt Foto-Gesten
t(/\.screen--photo\{[^}]*overflow-y:auto/.test(v65), 'Foto-Screen scrollt vertikal');
t(/\.screen--photo\{[^}]*touch-action:pan-y/.test(v65), 'Foto-Screen pan-y');
t(/\.screen--photo\{[^}]*-webkit-overflow-scrolling:touch/.test(v65), 'iOS Momentum-Scroll');
t(/\.photo-frame\{[^}]*touch-action:pan-y/.test(v65), 'Rahmen um Screen ist Scroll-Flaeche');
t(/\.photo-controls\{[^}]*touch-action:pan-y/.test(v65), 'Menue-Panel scrollbar wischbar');
t(css.includes('#photo3d{width:100%;height:auto;border-radius:18px;background:#0d1220;touch-action:none'),
  'Canvas behaelt Foto-Gesten (touch-action:none)');
// Design passend zum Menue darunter: gleiche Panel-Farben/Akzent
t(v65.includes('rgba(38,52,96,.94)') && v65.includes('rgba(20,28,58,.94)'),
  'Rahmen+Menue gleiche Panel-Farben');
t((v65.match(/--indicator-glow/g) || []).length >= 3, 'Neon-Orange Glow wie Hauptmenue');
t(v65.includes('am Rahmen wischen = nach unten scrollen'), 'Scroll-Hinweis sichtbar');
// Scroll-Cue verdrahtet
t(main.includes("$('photoScrollCue')") && main.includes("scrollIntoView"), 'Scroll-Cue scrollt zum Menue');
// Ingame-Foto: gleiches Design um Screen + Leiste
t(v65.includes('body.game-photo .stage::after'), 'Ingame Design-Rahmen um Anzeige');
t(/\.game-photo-bar\{[^}]*touch-action:pan-y/.test(v65), 'Ingame-Leiste pan-y');
t(v65.includes('#gamePhotoShot'), 'Ingame Foto-Button im gleichen Stil');
// Version
t(html.includes('V65') && sw.includes('sprite-n-run-v65'), 'Version V65 + Cache');
console.log('v65', ok, 'ok');
