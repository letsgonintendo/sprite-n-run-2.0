// online-130 (Leon, 2026-12-29): Belegungs-Overlay
// ploppt in oberer Haelfte auf + blockiert darunter, alle
// Elemente horizontal/vertikal, Foto ohne Squeeze/Hintergrund-
// Verschiebung und mit Map-Wiederholung statt Luecken,
// Einstellungen nur Kategorie-Balken, Spieleinstellungen eigene
// Hauptmenue-Kategorie (Items Unterpunkt), CPU-Schwierigkeits-
// balken mit rotem Blitz-Nebel, Standard-Start-Prozent 150 %.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, clampStartPercent, PERCENT_SPEC, giveDose,
  handleKO, resetRound } from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const html = fs.readFileSync(root + 'index.html', 'utf8');
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
const art = fs.readFileSync(root + 'src/art.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// 1) Overlay-Portal + Schild + Abbrechen + sauberes Verschwinden
ok(menus.includes("captureShield.className='capture-shield'") &&
   menus.includes('document.body.append(captureShield,layoutTop)'),
   'Overlay als Portal an body (nicht im gescrollten Editor)');
ok(menus.includes('layoutHome.insertBefore(layoutTop,layoutSpacer)'),
   'Overlay kehrt nach Belegung an seinen Platz zurueck');
ok(css.includes('.capture-shield{position:fixed;inset:0;z-index:998'),
   'Vollbild-Schild blockiert alles darunter');
ok(css.includes('.editor-layout-top{display:none}') &&
   css.includes('.editor-layout-top.capture-overlay{display:block'),
   'Layout versteckt, ploppt nur bei Belegung auf');
ok(menus.includes("id=\"captureCancel\"") &&
   menus.includes("'Belegung abgebrochen.'"),
   'Abbrechen-Knopf im Overlay');
ok(menus.includes('stopCapture();\n    captureShield.remove?.();'),
   'Cleanup entfernt Schild bei Editor-Schliessen');
ok(menus.includes("'Leiter'") && menus.includes('Leiter:[11]'),
   'Aktion Leiter in Belegung vorhanden');

// 2) Horizontal + vertikal
ok(css.includes('@media (orientation:portrait)') &&
   css.includes('.fly-menu{width:min(720px,calc(100% - 14px))'),
   'Portrait: Balken mit Reserve, kein Rechts-Clip');
ok(menus.includes('const touchSizeFactor=') &&
   menus.includes('touchSizeFactor(preview.gameWidth,preview.gameHeight)'),
   'Touch-Knoepfe vertikal skaliert, Editor exakt gleich');
ok(!art.includes('for (let y = yOff; y > -560') &&
   art.includes('ctx.drawImage(img, x, y, period, BG_LAYER_H * comp.scale)') &&
   art.includes('drawSky(ctx, map, camX, camY, view, t, sky, !!photo)') &&
   art.includes('drawBackgroundGroundPlane'),
   'Hintergrund: Himmel fuellt oben, Szene bis unten, kein Stretch/Streifen');

// 3) Foto: uniform, sichtbarer Bereich folgt Zoom, Wiederholung
ok(basic.includes('ctx.scale(photoCam.zoom, photoCam.zoom);') &&
   !basic.includes('photoCam.zoom * (1 - Math.abs(photoCam.pitch)'),
   'Foto-Zoom uniform, kein Pitch-Squeeze');
ok(basic.includes('const fovZ = photoCam.active ? photoCam.zoom'),
   'Sichtbarer Bereich folgt Foto-Zoom (keine fehlenden Bloecke)');
ok(basic.includes('drawWorld(cam, camYv, ix * WORLD.w, iy * WORLD.h)') &&
   basic.includes('const wrapTy ='),
   'Map-Wiederholung links/rechts + oben/unten statt Luecken');
ok(basic.includes('photoCam.x - bw/2 + photoCam.yaw * 140'),
   'Hintergrund mit Foto-Kamera, keine Verschiebung');
ok(menus.includes('cam.zoom=Math.max(0.2,Math.min(2.5'),
   'Foto kann weit rauszoomen (bis doppelte Map)');

// 4) Einstellungen nur Kategorien, Spieleinstellungen eigene
//    Hauptmenue-Kategorie, Items Unterpunkt, Pause konsistent
const settings = html.split('id="screenSettings"')[1]
  .split('id="screenGameSettings"')[0];
ok(!settings.includes('settingsList') &&
   !settings.includes('itemsButton') &&
   !settings.includes('setting-row'),
   'Einstellungen: keine Slider, keine Items, nur Kategorie-Balken');
for (const id of ['controlsButton','inputModeToggle','graphicsButton',
    'audioButton','hudConfigButton','helpButton','myDefaultButton'])
  ok(settings.includes(`id="${id}"`), 'Kategorie-Balken: ' + id);
ok((settings.match(/fly-item cat-bar/g) || []).length >= 9,
   'Einstellungen sind Balken wie andere Menues');
ok(html.includes('id="gameSettingsButton"') &&
   html.indexOf('id="gameSettingsButton"') <
     html.indexOf('id="settingsButton"'),
   'Spieleinstellungen eigener Balken im Hauptmenue');
const gameSettings = html.split('id="screenGameSettings"')[1]
  .split('id="screenMyDefault"')[0];
ok(gameSettings.includes('id="settingsList"') &&
   gameSettings.includes('id="itemsButton"') &&
   !gameSettings.includes('controlsButton') &&
   !gameSettings.includes('audioButton') &&
   !gameSettings.includes('graphicsButton'),
   'Spieleinstellungen: nur Spieleinstellungen + Items-Unterpunkt');
const pauseSettings = html.split('id="screenPauseSettings"')[1]
  .split('id="screenGraphics"')[0];
ok(pauseSettings.includes('id="pauseMatchSettings"') &&
   pauseSettings.includes('id="pauseAllSettings"') &&
   !pauseSettings.includes('pauseGraphics') &&
   !pauseSettings.includes('pauseBindings'),
   'Pause: Spieleinstellungen + Einstellungen, keine Doppelliste');
ok(menus.includes("gameSettingsReturn='pauseSettings'") &&
   menus.includes("case 'gameSettings':") &&
   menus.includes("else showScreen('gameSettings');"),
   'Rueckwege: Items -> Spieleinstellungen, Pause konsistent');
ok(menus.includes("DIM_SCREENS=new Set(['settings'"),
   'Dimmen nur nicht ausgewaehlte Balken in Einstellungen');

// 5) CPU-Schwierigkeitsbalken mit rotem Blitz-Nebel
ok(html.includes('id="difficultyBarWrap"') &&
   html.includes('id="difficultyFog"') &&
   html.includes('id="difficultyBarLabel"'),
   'Schwierigkeitsbalken mit Nebel im HTML');
ok(menus.includes('function openDifficulty(slot)') &&
   menus.includes('openDifficulty(cpuSlot)') &&
   menus.includes("wrap.style.setProperty('--diff',diff)"),
   'Balken erscheint nach CPU-Wahl, --diff steuert Nebel/Blitze');
ok(css.includes('.difficulty-fog{') &&
   css.includes('rgba(255,30,30,calc(var(--diff)*.5))') &&
   css.includes('transform:scale(calc(.25 + var(--diff)*1.05))'),
   'Nebel roetlicher + Blitze groesser Richtung Unbesiegbar');
ok(menus.includes('function playDifficultySound(level)') &&
   menus.includes('selection.sfxVolume') &&
   menus.includes('level>=10'),
   'Sound beim Verstellen, Stufe 10 kraeftiger, Audio-Kategorie');
ok(menus.includes('selection.botLevels[slot]=lv') &&
   menus.includes('selection.botLevel=lv') &&
   menus.includes('refreshSettings();'),
   'Stufe synchron mit Spieleinstellungen-CPU-Regler');
ok(menus.includes("if(difficultyOpen){") &&
   menus.includes('setDifficulty(currentDifficultyLevel()+'),
   'Navigation links/rechts/runter/hoch im Balken');

// 6) Standard-Start-Prozent 150 %, Migration ehrlich
ok(PERCENT_SPEC.startDefault === 150 && PERCENT_SPEC.max === 150 &&
   clampStartPercent(undefined) === 150 &&
   clampStartPercent(0) === 0 && clampStartPercent(999) === 999,
   'Standard 150 %, Bereich ohne % bis 999 % unveraendert');
ok(menus.includes('startPercent:150,') &&
   menus.includes("store.get('startPercent150Migrated',false)") &&
   menus.includes("store.get('selection',{}).startPercent===500"),
   'Migration: alter Standard 500 -> 150, bewusste Wahl bleibt');
{
  const s = makeState('2p', { map: 'Grasland' });
  ok(s.players.every(p => p.percent === 150),
     'Match startet mit 150 %');
  s.players[0].percent = 140; giveDose(s, s.players[0]);
  ok(s.players[0].percent === 150, 'Can-Heilung-Cap 150 %');
  handleKO(s, s.players[1], s.players[0]);
  ok(s.players[0].percent === 150, 'Respawn mit 150 %');
  resetRound(s);
  ok(s.players[0].percent === 150, 'Rundenstart mit 150 %');
}
ok(html.includes('150 % pro Leben') &&
   html.includes('online-151') &&
   sw.includes('online-151'),
   'Hilfe + Cache-Bust online-130');
console.log(`bind-overlay-photo tests ${n} ok`);
