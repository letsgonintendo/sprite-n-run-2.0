// Dynamisches Touch-Pad (Leon): Layout im Spiel benutzbar, Character
// steuern, Pad folgt dem Finger, nie ueber die Bildschirmmitte.
import assert from 'node:assert';
import fs from 'node:fs';
import { clampTouchPadCenter, touchPadVector, makeState, step } from '../src/basic.js';
const root = new URL('../', import.meta.url).pathname;
const html = fs.readFileSync(root + 'index.html', 'utf8');
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
const basic = fs.readFileSync(root + 'src/basic.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Pad-Mitte bleibt links der Mitte, ganzes Pad in linker Haelfte
let c = clampTouchPadCenter(900, 300, 1000, 600, 58);
ok(c.x === 442 && c.x + 58 === 500, 'pad right edge at middle, not over');
c = clampTouchPadCenter(10, 9999, 1000, 600, 58);
ok(c.x === 58 && c.y === 542, 'pad clamped inside stage');
c = clampTouchPadCenter(140, 492, 1000, 600, 58);
ok(c.x === 140 && c.y === 492, 'home position kept');

// Knopf folgt Finger, Weg begrenzt, Richtung mit Deadzone
let v = touchPadVector(0, 0, 32);
ok(!v.left && !v.right && v.knobX === 0, 'center neutral');
v = touchPadVector(4, 0, 32);
ok(!v.right, 'deadzone small move');
v = touchPadVector(20, 0, 32);
ok(v.right && !v.left && v.knobX === 20, 'right follows finger');
v = touchPadVector(-200, 0, 32);
ok(v.left && v.knobX === -32, 'left knob clamped to travel');
v = touchPadVector(200, 200, 32);
ok(Math.hypot(v.knobX, v.knobY) <= 32.001 && v.right, 'diagonal clamped');

// Pad-Richtung steuert den Character wirklich
const st = makeState('2p',{enemyCount:0}); st.players[0].x = 500;
const x0 = st.players[0].x;
for (let i = 0; i < 30; i++)
  step(st, [{ left: false, right: touchPadVector(30, 0, 32).right,
    jump: false, attack: false, jumpPressed: false, attackPressed: false }], 1 / 60);
ok(st.players[0].x > x0 + 20, 'pad right moves character right');
const x1 = st.players[0].x;
for (let i = 0; i < 60; i++)
  step(st, [{ left: touchPadVector(-30, 0, 32).left, right: false,
    jump: false, attack: false, jumpPressed: false, attackPressed: false }], 1 / 60);
ok(st.players[0].x < x1, 'pad left moves character left');

// Layout im Spiel benutzbar: playing-Klasse, Pad-Zone linke Haelfte,
// Layout-Heimat/Groesse/Deckkraft angewendet, alte Layouts migriert
ok(html.includes('id="touchPad"') && html.includes('id="touchPadZone"') &&
   html.includes('id="touchPadKnob"'), 'pad markup');
ok(!html.includes('data-touch="left"'), 'no fixed left/right buttons');
ok(css.includes('.touch-pad-zone') && css.includes('width:50%'), 'zone left half');
ok(css.includes('body.playing:not(.menu-open) .touch-layer'), 'touch visible in game');
ok(menus.includes("classList.toggle('playing',!name)"), 'playing set by menus');
ok(basic.includes("classList.add('playing')"), 'playing set on start');
ok(menus.includes("['pad','◎','Touch-Pad']"), 'layout editor pad item');
ok(menus.includes('layout.pad=') && menus.includes('migrieren'), 'old layout migrated');
ok(menus.includes('pad.dataset.homeX') && menus.includes('pad.style.opacity'), 'layout applied to pad');
ok(basic.includes('clampTouchPadCenter(e.clientX') && basic.includes('padPointer'), 'finger sets pad');
ok(basic.includes('Pad folgt dem Finger'), 'pad follows finger');
ok(basic.includes("touch.left = v.left") && basic.includes('touch.right = v.right'), 'pad steers');
ok(html.includes('bot-train-marek-bg-1') && basic.includes('bot-train-marek-bg-1') &&
   menus.includes('bot-train-marek-bg-1'), 'cache bust');
console.log(`touch-pad tests ${n} ok`);
