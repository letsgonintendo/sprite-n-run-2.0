// V10.1: Achievement-Toast oben, Banger-Musik (Genres/Produktion/Loop),
// Achievement-Sound je Seltenheit.
// Run: node tests/v10-1.mjs
import { readFileSync } from 'node:fs';
import {
  createMusicEngine, MUSIC_THEMES, MUSIC_GENRES, ACHIEVEMENT_SOUNDS,
  themeForCourse, nextMusicStep
} from '../src/music.js';
import { COURSES } from '../src/courses.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

console.log('Toast oben + Version');
{
  const toastRule = css.match(/\.achievement-toast \{([^}]*)\}/)?.[1] || '';
  check('Toast oben (top + Safe Area), kein bottom', /top:\s*calc\(64px \+ var\(--safe-t\)\)/.test(toastRule) && !/bottom:/.test(toastRule), toastRule);
  check('Toast pointer-events none + Neon-Orange', toastRule.includes('pointer-events: none') && toastRule.includes('#ff7a00'));
  check('Ein-/Ausblend-Animation (ach-pop + ach-hide)', css.includes('@keyframes ach-pop') && css.includes('.achievement-toast.ach-hide'));
  check('Queue + Sound-Aufruf im Toast', main.includes('achToastQueue') && main.includes("music.achievement?.(ach.rarity)"));
  check('Version V10.2 in Titel/HUD/Logo', (html.match(/V10\.2/g) || []).length >= 3);
}

console.log('Genres pro Map');
{
  const courseIds = COURSES.map(c => c.id);
  check('16 Maps', courseIds.length === 16, courseIds.join(','));
  check('jede Map hat eigenes Genre (nicht generic)',
    courseIds.every(id => MUSIC_THEMES[themeForCourse(id)].genre && themeForCourse(id) !== 'generic'));
  check('Genres sind vielfältig (>=14 verschiedene Map-Genres)',
    new Set(courseIds.map(id => MUSIC_THEMES[themeForCourse(id)].genre)).size >= 14);
  check('Main Theme Banger + Settings Lounge',
    MUSIC_THEMES.menu.genre.includes('Banger') && MUSIC_THEMES.settings.genre.includes('Lounge'));
  check('Cyberpunk Synthwave, Geisterhaus Dark, Strand Tropical, Vulkan Metal',
    MUSIC_THEMES.cybercity.genre.includes('Synthwave') && MUSIC_THEMES.ghost.genre.includes('Dark') &&
    MUSIC_THEMES.beach.genre.includes('Tropical') && MUSIC_THEMES.volcano.genre.includes('Metal'));
  check('Produktions-Parameter aller Themen im Rahmen',
    Object.values(MUSIC_THEMES).every(t => t.production &&
      ['drive', 'pad', 'verb', 'delay', 'sub', 'hats'].every(k =>
        t.production[k] >= 0 && t.production[k] <= 1)));
  check('MUSIC_GENRES deckt alle Themen ab',
    Object.keys(MUSIC_THEMES).every(id => MUSIC_GENRES[id]));
}

console.log('Track-Struktur / Loop bleibt');
{
  check('alle Tracks 34 Takte, 32 Loop, Loop-Punkt nach Intro',
    Object.values(MUSIC_THEMES).every(t => t.bars === 34 && t.loopBars === 32 && t.loopStartStep === 16));
  check('Loop springt ans Loop-Start, Zeit lückenlos',
    Object.values(MUSIC_THEMES).every(t => nextMusicStep(t, t.totalSteps - 1) === t.loopStartStep));
}

console.log('Achievement-Sounds');
{
  const rarities = ['bronze', 'silber', 'gold', 'platin', 'diamant', 'legendaer'];
  check('Sound für alle 6 Seltenheiten', rarities.every(r => ACHIEVEMENT_SOUNDS[r]?.notes.length >= 2));
  const total = r => ACHIEVEMENT_SOUNDS[r].notes.reduce((a, [, l]) => a + l, 0);
  check('steigend länger/epischer mit Seltenheit',
    rarities.every((r, i) => i === 0 || total(r) >= total(rarities[i - 1])) &&
    total('legendaer') > total('bronze') * 2);
  check('Shimmer steigt mit Seltenheit',
    rarities.every((r, i) => i === 0 || ACHIEVEMENT_SOUNDS[r].shimmer >= ACHIEVEMENT_SOUNDS[rarities[i - 1]].shimmer) &&
    ACHIEVEMENT_SOUNDS.legendaer.shimmer >= 8);
}

console.log('Engine mit reicher Fake-AudioContext (Produktion)');
{
  const made = { osc: 0, comp: 0, conv: 0, delay: 0, pan: 0, noise: 0 };
  const param = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {}
  });
  const node = extra => ({ connect() {}, ...extra });
  const fakeCtx = {
    currentTime: 0, sampleRate: 44100, state: 'running', destination: {},
    createGain: () => node({ gain: param() }),
    createOscillator: () => node({
      type: 'sine', frequency: param(), detune: param(),
      start() { made.osc++; }, stop() {}
    }),
    createBiquadFilter: () => node({ type: 'lowpass', frequency: param() }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => node({ buffer: null, start() { made.noise++; }, stop() {} }),
    createDynamicsCompressor: () => { made.comp++; return node({ threshold: param(), ratio: param(), attack: param(), release: param() }); },
    createConvolver: () => { made.conv++; return node({ buffer: null }); },
    createDelay: () => { made.delay++; return node({ delayTime: param() }); },
    createStereoPanner: () => { made.pan++; return node({ pan: param() }); }
  };
  const engine = createMusicEngine({ audioContextFactory: () => fakeCtx, volume: 0.8 });
  const started = engine.start('cybercity');
  for (let i = 0; i < 36; i++) { // Zeit in kleinen Schritten: Intro + Loop
    fakeCtx.currentTime += 0.25;
    await new Promise(r => setTimeout(r, 30));
  }
  check('Start Cyberpunk plant viele Stimmen (Pad/Sub/Lead/Drums)',
    started === true && made.osc > 40, 'osc=' + made.osc);
  check('Master-Kompressor + Reverb + Delay + Stereo-Pan aktiv',
    made.comp === 1 && made.conv === 1 && made.delay === 1 && made.pan > 0);
  check('Noise-Drums (Hats/Snare/Kick-Click) geplant', made.noise > 0);
  const before = made.osc;
  check('Achievement-Sound Legendär spielt viele Noten',
    engine.achievement('legendaer') === true && made.osc - before >= 20, 'delta=' + (made.osc - before));
  check('Achievement-Sound Bronze + unbekannt (Fallback) ok',
    engine.achievement('bronze') === true && engine.achievement('gibtsnicht') === true);
  engine.setMuted(true);
  check('Mute gilt auch für Achievement-Sound (Master)', engine.isMuted() === true);
  engine.stop();
  const silent = createMusicEngine();
  check('Node ohne Audio: achievement false statt Crash', silent.achievement('gold') === false);
}


// --- V10.1 Zusatz: Item-Hits töten, ?-Block oben nur Stampfattacke --------
import { createMatch, updateMatch, blankInput, center, terrainHeightAt } from '../src/game.js';
const DT = 1 / 120;
function runM(match, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    updateMatch(match, [blankInput(), blankInput()], DT);
  }
}
function playing() {
  const m = createMatch({ mode: 'local', course: 'grassland', seed: 42 });
  m.state = 'playing'; m.countdown = 0;
  m.enemies.forEach(e => { e.state = 'dead'; e.respawnTimer = 999; });
  m.star.active = false; m.star.respawnTimer = 999;
  return m;
}
function place(m, p, x) {
  p.x = x; p.y = terrainHeightAt(m.course, x + 22) - p.h;
  p.vx = 0; p.vy = 0; p.grounded = true; p.invulnTimer = 0;
}
function victim(m, big) {
  const [a, b] = m.players;
  place(m, a, 900); place(m, b, 1200);
  b.score = 3; b.lives = 5; b.size = big ? 'big' : 'small'; b.ability = null;
  a.score = 3;
  return [a, b];
}
console.log('Item-Hits: klein stirbt, groß verliert Schicht + Sprite');
for (const kind of ['shuriken', 'frost']) {
  for (const big of [false, true]) {
    const m = playing(); const [a, b] = victim(m, big);
    m.projectiles.push({ type: kind, x: center(b).x - 60, y: center(b).y, w: 26, h: 26,
      vx: 620, vy: kind === 'frost' ? -260 : 0, owner: 0, life: 2, bounces: 2, grounded: false });
    runM(m, 0.4);
    check(`${kind} auf ${big ? 'groß' : 'klein'}: ${big ? 'Schicht runter + Sprite weg, lebt' : 'Leben verloren + Sprite weg'}`,
      big ? (b.size === 'small' && b.score === 2 && b.lives === 5)
          : (b.lives === 4 && b.score === 2),
      `size=${b.size} score=${b.score} lives=${b.lives}`);
  }
}
for (const big of [false, true]) {
  const m = playing(); const [a, b] = victim(m, big);
  m.grenades.push({ x: center(b).x - 50, y: center(b).y, w: 24, h: 24, vx: 520, vy: 0,
    owner: 0, fuse: 5, life: 5, armTimer: 0, impactDone: false, impactVictims: [], grounded: false });
  runM(m, 0.35);
  check(`Granaten-Impact auf ${big ? 'groß' : 'klein'}: Schaden${big ? ' + Schicht runter' : ' + Tod'}`,
    big ? (b.size === 'small' && b.score === 2 && b.lives === 5)
        : (b.lives === 4 && b.score === 2),
    `size=${b.size} score=${b.score} lives=${b.lives}`);
}
for (const big of [false, true]) {
  const m = playing(); const [a, b] = victim(m, big);
  m.grenades.push({ x: center(b).x, y: center(b).y, w: 24, h: 24, vx: 0, vy: 0,
    owner: 0, fuse: 0.01, life: 0.01, armTimer: 0, impactDone: true, impactVictims: [], grounded: false });
  runM(m, 0.2);
  check(`Explosion auf ${big ? 'groß' : 'klein'}: Schaden${big ? ' + Schicht runter' : ' + Tod'}`,
    big ? (b.size === 'small' && b.score === 2 && b.lives === 5)
        : (b.lives === 4 && b.score === 2),
    `size=${b.size} score=${b.score} lives=${b.lives}`);
}
{ // Explosion schadet auch dem Schützen (keine Immunität).
  const m = playing(); const [a, b] = victim(m, false);
  m.grenades.push({ x: center(a).x, y: center(a).y, w: 24, h: 24, vx: 0, vy: 0,
    owner: 0, fuse: 0.01, life: 0.01, armTimer: 0, impactDone: true, impactVictims: [], grounded: false });
  runM(m, 0.2);
  check('Explosion: Schütze klein stirbt auch', a.lives === 4 && a.score === 2,
    `lives=${a.lives} score=${a.score}`);
}
for (const big of [false, true]) { // Kosmischer Kern-Kontakt
  const m = playing(); const [a, b] = victim(m, big);
  a.invincibleTimer = 5; place(m, a, 1172); a.y = b.y; // Kontakt mit b
  runM(m, 0.3);
  check(`Kern-Kontakt auf ${big ? 'groß' : 'klein'}: Schaden${big ? ' + Schicht runter' : ' + Tod'}`,
    big ? (b.size === 'small' && b.score === 2 && b.lives === 5)
        : (b.lives === 4 && b.score === 2),
    `size=${b.size} score=${b.score} lives=${b.lives}`);
}
for (const big of [false, true]) { // Rutschender Panzer
  const m = playing(); const [a, b] = victim(m, big);
  const e = m.enemies[0];
  Object.assign(e, { type: 'turtle', state: 'shellSlide', dir: 1, vx: 420, vy: 0,
    x: b.x - 130, y: b.y + b.h - e.h, grounded: true, frozenTimer: 0, respawnTimer: 0 });
  runM(m, 0.6);
  check(`Panzer auf ${big ? 'groß' : 'klein'}: Schaden${big ? ' + Schicht runter' : ' + Tod'}`,
    big ? (b.size === 'small' && b.score === 2 && b.lives === 5)
        : (b.lives === 4 && b.score === 2),
    `size=${b.size} score=${b.score} lives=${b.lives}`);
}
{ // Ausnahmen bleiben: Schild-Blase + Schubs-Schild negieren Item-Hit.
  const m = playing(); const [a, b] = victim(m, false);
  b.shieldTimer = 5; b.ability = 'shield';
  m.projectiles.push({ type: 'shuriken', x: center(b).x - 60, y: center(b).y, w: 26, h: 26,
    vx: 620, vy: 0, owner: 0, life: 2, bounces: 2, grounded: false });
  runM(m, 0.4);
  check('Schild-Blase negiert Shuriken (kein Tod/Sprite-Verlust)',
    b.lives === 5 && b.score === 3, `lives=${b.lives} score=${b.score}`);
  const m2 = playing(); const [c, d] = victim(m2, false);
  d.pushTimer = 0.28;
  m2.projectiles.push({ type: 'frost', x: center(d).x - 60, y: center(d).y, w: 26, h: 26,
    vx: 620, vy: 0, owner: 0, life: 2, bounces: 2, grounded: false });
  runM(m2, 0.25);
  check('Schubs-Schild negiert Frost (kein Tod/Sprite-Verlust)',
    d.lives === 5 && d.score === 3, `lives=${d.lives} score=${d.score}`);
}
console.log('?-Block: oben nur Stampfattacke');
{
  const m = playing();
  const block = m.solids.find(s => s.type === 'question');
  const p = m.players[0]; m.players[1].x = 3000;
  p.x = block.x + 4; p.y = block.y - p.h - 90; p.vy = 620; p.vx = 0; p.grounded = false;
  runM(m, 0.4);
  check('Landen oben: kein Item, Block bleibt Plattform', block.used === false && p.grounded === true);
  p.x = block.x + 4; p.y = block.y - p.h - 130; p.vy = 900; p.grounded = false;
  p.groundPounding = true;
  runM(m, 0.3);
  check('Stampfattacke oben: Item ausgelöst', block.used === true);
  const m2 = playing();
  const b2 = m2.solids.find(s => s.type === 'question');
  const q = m2.players[0]; m2.players[1].x = 3000;
  q.x = b2.x + 4; q.y = b2.y + b2.h + 6; q.vy = -700; q.grounded = false;
  runM(m2, 0.15);
  check('Sprung von unten: Item ausgelöst', b2.used === true);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
