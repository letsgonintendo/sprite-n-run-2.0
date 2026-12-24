// Core simulation: DOM-free, deterministic fixed-step friendly.
// Rendering, input devices and audio live outside this module; the core
// emits events (sound cues / floaters) that the shell consumes.
import { PHYS, DEFAULT_OPTIONS, FORM_SIZE, VIEW_W, ROULETTE_ITEMS, ITEM_NAMES, CHARACTERS, BOT_SKILL, CHAR_LENGTH, SIGNATURE_ITEMS, SIGNATURE_COOLDOWNS, MOVEMENT_PROFILES, EDUARD_FORMS } from './config.js';
import { COURSES, getCourse, courseForPlayers } from './courses.js';

export const blankInput = () => ({
  left: false, right: false, jump: false, sneak: false, run: false,
  action: false, item: false, jumpPressed: false, actionPressed: false, itemPressed: false,
  push: false, pushPressed: false, shield: false, shieldPressed: false, // V17: Schild eigene Aktion, getrennt von Sprung/Angriff
  // V8.1: ground pound is its own mappable action (no hidden trigger).
  pound: false, poundPressed: false,
  // Climbing is steered with up/down (pad/stick/d-pad/keys, shell-provided).
  up: false, down: false,
  lookLeft: false, lookRight: false, lookUp: false, lookDown: false,
  longJump: false, longJumpPressed: false, pushToTalk: false,
  mapPreview: false, mapPreviewPressed: false, punch: false, punchPressed: false
});

// V11: per-player identity for HUD/render (index = player slot).
// P1/P2 keep the established HUD colours (styles.css .p1-text/.p2-text).
export const PLAYER_COLORS = ['#3ec6ff', '#ff6b7a', '#ffd83d', '#b388ff'];
export const PLAYER_LABELS = ['P1', 'P2', 'P3', 'P4'];

// V11 Spawn Protection (Leon: etwas weniger als die bisherigen 2s
// Respawn-Unverwundbarkeit). Dauer per Simulation feingetunt
// (tests/v11-spawn.mjs vergleicht 1,2 / 1,5 / 1,8s auf allen 16
// Maps, beide Spawns, beide Richtungen): Mit 0,35s Reaktionszeit
// (Orientierung nach dem Respawn, Fallzeit allein ~0,35s) verlassen
// nur 83% der Laeufe die 240px-Spawnzone vor Ablauf von 1,2s, aber
// 98% vor Ablauf von 1,5s. Ein campender L10-Bot (200px Abstand,
// Shuriken) trifft den fliehenden Spieler bei keiner der drei
// Dauern (0 Treffer) - laenger schuetzt also nicht besser, gibt
// aber mehr geschuetzte Reichweite (Median bei Ablauf, 0,35s
// Reaktion: 1,2s=290px, 1,5s=415px, 1,8s=550px). 1,5s ist damit
// der kleinste Wert mit praktisch sicherer Orientierung/Flucht,
// ohne dass man geschuetzt ueber 11 Tiles bis zum Camper
// durchlaufen kann.
// Regeln:
// - Nur nach Respawn (loseLife), nicht zum Rundenstart (Countdown,
//   Spawns weit auseinander, wie bisher kein Schutz).
// - Separater Timer p.spawnProtectTimer (+ p.spawnProtectBlink,
//   8Hz, fuer Render/Schild), NICHT mehr p.invulnTimer = 2.
// - Wirkt wie Unverwundbarkeit gegen Spieler-Treffer (Stomp,
//   Kontakt, Kern, Shockwave), Item-Treffer (Granate/Explosion/
//   Shuriken/Frost) und Gegner-Treffer inkl. Panzer/Portal-Wesen:
//   kein Schaden, kein Sprite-Verlust, Projektile fliegen durch.
//   Schubsen (reiner Knockback, kein Schaden) und Stomp-Knockback
//   wirken weiter, wie bisher gegen invulnTimer auch.
// - NICHT gegen Grube/Lava: Fallen bleibt Tod (loseLife direkt),
//   der Respawn danach gibt frischen Schutz.
// - Endet sofort bei eigenem Angriff: Item benutzen (gespeichertes
//   Item), Faehigkeit werfen (Granate/Shuriken/Frost, nur wenn
//   wirklich geworfen wird), Schubs starten, Stampfattacke
//   starten, Gegner/Spieler stompen (inkl. Panzer-Kick). Blosses
//   Laufen/Springen/Klettern/Sammeln (Sprite/Muenze/Power-up
//   aufnehmen) beendet ihn NICHT. Leere Eingaben (Item-Taste ohne
//   Item, Aktion ohne Faehigkeit, Schubs im Cooldown, Pound am
//   Boden) sind kein Angriff und beenden ihn ebenfalls nicht.
// - Ende meldet Event {type:'spawnProtectEnd', player, reason}
//   mit reason 'attack' | 'expired'.
export const SPAWN_PROTECTION_SEC = 1.75; // V17 Traegheit: 1.6s nur 94% raus, 1.75s >=95%, weiter <2s

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, amount) => v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);
export const center = p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
// V12.2: per-character movement profile (config.MOVEMENT_PROFILES).
export function movementProfileFor(character) {
  return MOVEMENT_PROFILES[character] || MOVEMENT_PROFILES.astronaut;
}
const moveOf = p => movementProfileFor(p.character);

// V8: seeded RNG (mulberry32) so online peers with the same seed and the
// same inputs simulate the identical match (lockstep). All randomness in
// the simulation goes through rand(match); particles included.
export function seedRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function rand(match) {
  if (!match._rng) match._rng = seedRng(match.options?.seed ?? 1);
  return match._rng();
}
// Deterministic state hash for online desync detection / tests.
export function matchHash(match) {
  const parts = [match.state, match.round, match.wins.join(','),
    match.star.active ? `${Math.round(match.star.x)},${Math.round(match.star.y)}` : 'x'];
  for (const p of match.players) {
    parts.push([Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.vx),
      Math.round(p.vy), p.score, p.coins, p.lives, p.size, p.ability || '-'].join(','));
  }
  for (const e of match.enemies) parts.push(`${e.type}:${Math.round(e.x)},${Math.round(e.y)},${e.state}`);
  const str = parts.join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function createMatch(options = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  // V8: counts adjustable 1..99 (lives may be Infinity).
  const clampCount = (v, dflt) => Number.isFinite(v) ? Math.max(1, Math.min(99, Math.round(v))) : dflt;
  opts.starsToWin = clampCount(opts.starsToWin, DEFAULT_OPTIONS.starsToWin);
  opts.roundsToWin = clampCount(opts.roundsToWin, DEFAULT_OPTIONS.roundsToWin);
  opts.lives = opts.lives === Infinity ? Infinity : clampCount(opts.lives, DEFAULT_OPTIONS.lives);
  if (!Number.isFinite(opts.seed)) opts.seed = (Math.random() * 0xffffffff) >>> 0;
  // V11: 2..4 players (default 2, clamped). The 2-player defaults are
  // unchanged in every respect (online lockstep + bot balance).
  const clamp50 = (v, d) => Number.isFinite(v) ? Math.max(0, Math.min(50, Math.round(v))) : d;
  opts.coinCount = clamp50(opts.coinCount, DEFAULT_OPTIONS.coinCount);
  opts.enemyCount = clamp50(opts.enemyCount, DEFAULT_OPTIONS.enemyCount);
  opts.playerCount = Number.isFinite(opts.playerCount)
    ? Math.max(2, Math.min(4, Math.round(opts.playerCount))) : 2;
  const playerCount = opts.playerCount;
  // Bot difficulty: botLevel 1..10 (mode 'cpu' -> player 2), optional
  // botLevels per player slot. An explicit botLevels array is
  // authoritative for every slot: a finite number 1..10 (clamped) is a
  // CPU at that level, null/undefined (incl. missing entries) is a
  // human. Without botLevels the mode decides as before: 'cpu' = P2 is
  // the bot at botLevel (P3/P4 human), 'bot' = every slot is a CPU at
  // botLevel (2P: both, self-play/tests), 'local' = all human.
  // Saved values from older versions (1..9) stay valid as-is.
  const clampLevel = v => Number.isFinite(v)
    ? Math.max(1, Math.min(10, Math.round(v))) : DEFAULT_OPTIONS.botLevel;
  opts.botLevel = clampLevel(opts.botLevel);
  opts.botLevels = Array.isArray(opts.botLevels)
    ? Array.from({ length: playerCount }, (_, i) =>
        Number.isFinite(opts.botLevels[i]) ? clampLevel(opts.botLevels[i]) : null)
    : null;
  if (!['cpu', 'local', 'bot'].includes(opts.mode)) opts.mode = 'cpu';
  // Character select: one valid character id per player, always.
  // Missing/invalid slots fall back to the default roster in order
  // (P1 astronaut, P2 ninja, P3 cowboy, P4 waldlaeuferin).
  const validChars = CHARACTERS.map(c => c.id);
  opts.characters = Array.from({ length: playerCount }, (_, i) =>
    validChars.includes(opts.characters?.[i]) ? opts.characters[i] : CHARACTERS[i].id);
  const match = {
    options: opts,
    state: 'countdown', // countdown | playing | roundEnd | matchEnd
    countdown: 3.2,
    roundEndTimer: 0,
    round: 1,
    playerCount,
    wins: Array(playerCount).fill(0),
    spawns: [],
    course: null,
    players: [],
    star: { x: 0, y: 0, active: false, respawnTimer: 0, pulse: 0 },
    looseStars: [], powerups: [], fireballs: [], enemies: [],
    grenades: [], projectiles: [], debris: [], nukes: [], chains: [], hitFx: [],
    climbables: [], ropes: [], ropeArrows: [],
    coins: [], solids: [], particles: [], floaters: [], events: [],
    elapsed: 0, contactCooldown: 0, contactCooldowns: {}, hitstopTimer: 0, shakeTimer: 0,
    shakePower: 0, slowmoTimer: 0, zoomPunch: 0, comboFx: null,
    roundWinner: null, matchWinner: null, lastStarCollector: null
  };
  startRound(match, true);
  return match;
}

function pickCourse(match) {
  const base = match.options.course === 'random'
    ? COURSES[Math.floor(rand(match) * COURSES.length)]
    : getCourse(match.options.course);
  return courseForPlayers(base, match.options.playerCount || 2);
}
export { CHAR_LENGTH };
// V12 fair distribution: deterministic, sector-balanced (equal +/-1 per
// player sector), farthest-point spread, spawn exclusion. Authored
// positions are preferred seeds; extra coins/enemies fill valid cells.
export function distributeCoins(course, count, spawns = course.spawns) {
  count = Math.max(0, Math.min(50, Math.round(count || 0)));
  if (!count) return [];
  const widthTiles = Math.round(course.width / 48);
  const candidates = [];
  const seen = new Set();
  const add = (cx, cy, authored=false) => {
    const key = cx+','+cy; if (seen.has(key)) return; seen.add(key);
    candidates.push({x:cx*48+24,y:cy*48+24,cx,cy,authored});
  };
  for (const c of course.coins) add(c.cx,c.cy,true);
  for (let cx=1;cx<widthTiles-1;cx++) {
    const ground = terrainHeightAt(course,cx*48+24);
    if (Number.isFinite(ground)) add(cx,Math.floor(ground/48)-1);
    for (const pl of course.platforms) if (cx>=pl.cx && cx<pl.cx+pl.cw) add(cx,pl.cy-1);
  }
  const valid = candidates.filter(c => !course.solids.some(s=>c.cx>=s.cx&&c.cx<s.cx+(s.cw||1)&&c.cy>=s.cy&&c.cy<s.cy+(s.ch||1)));
  const sectors = Math.max(2, spawns.length);
  const chosen=[];
  const sectorOf = c => Math.min(sectors-1, Math.floor(c.cx/widthTiles*sectors));
  for (let i=0;i<count;i++) {
    const quota = Math.ceil((i+1)/sectors);
    let best=null,bestScore=-Infinity;
    for (const c of valid) {
      if (chosen.includes(c)) continue;
      const inSector = chosen.filter(x=>sectorOf(x)===sectorOf(c)).length;
      if (inSector>=quota && chosen.length<count- (sectors-1)) continue;
      const minD = chosen.length?Math.min(...chosen.map(x=>Math.abs(x.cx-c.cx)+Math.abs(x.cy-c.cy)*0.7)):20;
      const spawnD = Math.min(...spawns.map(x=>Math.abs(x/48-c.cx)));
      if (spawnD<2) continue;
      const score=minD*10+(c.authored?18:0)+Math.min(spawnD,12);
      if(score>bestScore){bestScore=score;best=c;}
    }
    if(!best) break; chosen.push(best);
  }
  return chosen.map(({authored,...c})=>c);
}
export function distributeEnemies(course, count, spawns = course.spawns) {
  count = Math.max(0, Math.min(50, Math.round(count || 0)));
  if (!count) return [];
  const widthTiles=Math.round(course.width/48), defs=[...course.enemies];
  const types=['walker','turtle','spiky','flyer','ghost'];
  let guard=0;
  while(defs.length<count*4 && guard++<2000){
    const cx=2+((defs.length*7+guard*3)%(widthTiles-4));
    const ground=terrainHeightAt(course,cx*48+24);
    const type=types[defs.length%types.length];
    if((type==='flyer'||type==='ghost')) defs.push({type,x:cx*48+3,cx,cy:defs.length%2?6:-5});
    else if(Number.isFinite(ground)) defs.push({type,x:cx*48+3,cx});
  }
  const sectors=Math.max(2,spawns.length), chosen=[];
  for(let i=0;i<count;i++){
    let best=null,bestScore=-Infinity;
    for(const e of defs){
      if(chosen.includes(e))continue;
      const spawnD=Math.min(...spawns.map(x=>Math.abs(x/48-e.cx))); if(spawnD<6)continue;
      const minD=chosen.length?Math.min(...chosen.map(x=>Math.abs(x.cx-e.cx))):20;
      const sector=Math.min(sectors-1,Math.floor(e.cx/widthTiles*sectors));
      const inSector=chosen.filter(x=>Math.min(sectors-1,Math.floor(x.cx/widthTiles*sectors))===sector).length;
      const score=minD*10-inSector*25+Math.min(spawnD,12);
      if(score>bestScore){bestScore=score;best=e;}
    }
    if(!best)break;chosen.push(best);
  }
  return chosen;
}

export function terrainHeightAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  for (const seg of course.terrain) {
    if (wx >= seg.x1 && wx < seg.x2) {
      if (seg.pit) return Infinity;
      const t = (wx - seg.x1) / (seg.x2 - seg.x1);
      return seg.y1 + (seg.y2 - seg.y1) * t;
    }
  }
  return 624;
}
function hazardAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  return course.terrain.some(seg => seg.pit && seg.lava && wx >= seg.x1 && wx < seg.x2);
}
// Surface heights inside pits: lava sits just below ground row 13, water a
// little above the lava line so swimmers/floaters rest near ground level.
export const LAVA_Y = 656;
export const WATER_Y = 648;
function pitSegmentAt(course, x) {
  const wx = ((x % course.width) + course.width) % course.width;
  return course.terrain.find(seg => seg.pit && wx >= seg.x1 && wx < seg.x2) || null;
}
const wrapX = (match, x) => ((x % match.course.width) + match.course.width) % match.course.width;
function wrappedDx(match, a, b) {
  let dx = a - b;
  if (dx > match.course.width / 2) dx -= match.course.width;
  if (dx < -match.course.width / 2) dx += match.course.width;
  return dx;
}
export { wrappedDx };

// V11 spawns: P1/P2 keep the course spawns exactly (2P unchanged).
// P3/P4 spawn near the quarter / three-quarter points of the loop, on
// the nearest safe tile: finite, near-flat terrain, a big-form box
// (44x72) clear of solids/platforms, no enemy within 2 tiles and at
// least 8 tiles from every already-chosen spawn. Deterministic (no
// RNG), constraints relax stepwise so a spawn always exists.
function computeSpawns(match) {
  const course = match.course;
  const count = match.options.playerCount || 2;
  const spawns = [course.spawns[0], course.spawns[1]];
  if (count <= 2) return spawns.slice(0, count);
  const totalTiles = Math.round(course.width / 48);
  const wrapDist = (a, b) => Math.abs(wrappedDx(match, a, b));
  const findSafe = targetX => {
    const tiles = Array.from({ length: totalTiles }, (_, t) => t)
      .sort((a, b) => wrapDist(a * 48 + 26, targetX) - wrapDist(b * 48 + 26, targetX) || a - b);
    for (let relax = 0; relax < 4; relax++) {
      const minSpawnDist = [384, 288, 192, 96][relax];
      const minEnemyDist = [96, 96, 48, 0][relax];
      const maxSlope = [24, 48, 96, Infinity][relax];
      for (const t of tiles) {
        const x = t * 48 + 4;
        if (spawns.some(sx => wrapDist(x, sx) < minSpawnDist)) continue;
        const ground = terrainHeightAt(course, x + 22);
        if (!Number.isFinite(ground)) continue;
        const slope = Math.abs(terrainHeightAt(course, x + 40) - terrainHeightAt(course, x + 4));
        if (!(slope <= maxSlope)) continue;
        if (relax < 3) {
          const box = { x, y: ground - 72, w: 44, h: 72 };
          const overlaps = r => box.x < r.x + r.w && box.x + box.w > r.x &&
            box.y < r.y + r.h && box.y + box.h > r.y;
          if (course.solids.some(overlaps) || course.platforms.some(overlaps)) continue;
        }
        if (minEnemyDist > 0 && course.enemies.some(e =>
          wrapDist(e.x + 21, x + 22) <= minEnemyDist)) continue;
        return x;
      }
    }
    return Math.round(targetX / 48) * 48 + 4;
  };
  spawns.push(findSafe(course.width * 0.25));
  if (count >= 4) spawns.push(findSafe(course.width * 0.75));
  return spawns.slice(0, count);
}

function makePlayer(match, index) {
  const spawnX = match.spawns?.[index] ?? match.course.spawns[index];
  const groundY = terrainHeightAt(match.course, spawnX + 22);
  return {
    index, x: spawnX, y: groundY - FORM_SIZE.small.h, w: FORM_SIZE.small.w, h: FORM_SIZE.small.h, vx: 0, vy: 0,
    perfectWindow: 0, chainBoost: 0,
    // V11: eliminated = out of lives, spectator for the rest of the
    // round (no respawn, no collisions/collects/hits). spawnX, color
    // and label are for the shell/HUD.
    eliminated: false, spawnX,
    color: PLAYER_COLORS[index], label: PLAYER_LABELS[index],
    facing: [1, -1, 1, -1][index], grounded: true, crouching: false, skidding: false,
    score: 0, coins: 0, lives: match.options.lives,
    character: match.options.characters[index],
    // V6 item model: size and ability are independent layers. `form` is a
    // derived field kept in sync for the renderer (see syncForm).
    size: 'small', ability: null, prevSize: null,
    form: 'small', big: false, fire: false, formTimer: 0, shellDashTimer: 0, inWater: false,
    storedItem: null, invincibleTimer: 0, invulnTimer: 0, stun: 0,
    // V11: spawn protection (respawn only, see SPAWN_PROTECTION_SEC).
    spawnProtectTimer: 0, spawnProtectBlink: false,
    // V7: ammo (shuriken), shield bubble, smoke blink, frost slow,
    // push (Schubsen) cooldown + active shield window, item consume.
    ammo: 0, ammoType: null, shieldTimer: 0, smokeTimer: 0, slowTimer: 0,
    pushCooldown: 0, pushTimer: 0, consumeTimer: 0, consumeKind: null,
    climbing: null, climbTimer: 0, climbGrace: 0, prevPound: false,
    coyote: 0, jumpBuffer: 0, chainTimer: 0, chainStage: 0, currentJumpStage: 0,
    sneakTime: 0, prevSneak: false, prevJump: false,
    flipTimer: 0, flipDuration: 0.01, flipDirection: 1, longJumping: false,
    // V13.1 hold-instead-of-mash timers: buffered long-jump intent,
    // backflip air-control lock, auto-punch hold clock, swim stroke.
    longJumpIntent: 0, backflipTimer: 0, backflipAir: false, pushHoldTimer: 0, swimStrokeTimer: 0,
    wallDir: 0, wallTimer: 0, groundPounding: false, poundHover: 0,
    actionCooldown: 0, cameraX: spawnX - 500, cameraY: 0,
    runCycle: 0, animTime: rand(match) * 10, landTimer: 0, jumpTimer: 0,
    lean: 0, wallSliding: false, wallJumpTimer: 0, airTime: 0, camVelX: 0, camVelY: 0, fallSpeedAtLand: 0,
    skidTimer: 0, dustTimer: 0, blinkTimer: 2 + rand(match) * 3, squash: 0,
    anim: { name: 'idle', base: 'idle', frame: 0, time: 0 },
    animHitTimer: 0, animItemTimer: 0, poundCancelTimer: 0,
    botThink: index * 0.017, botJumpCooldown: 0, botInput: blankInput(), // staggered thinks
    poundCooldown: 0,
    tankHits: 0, comboCount: 0, airComboCount: 0, comboTimer: 0,
    chargeTimer: 0, chargeLevel: 0, punchTimer: 0, punchCooldown: 0,
    blockHeld: 0, perfectBlockReady: 0, parryCount: 0, grabbedTimer: 0,
    signatureCooldown: 0, nukeCooldown: 0, chainStunTimer: 0,
    heavyCd: { side:0, up:0, down:0, neutral:0 }, heavyLock:0, heavyKind:null, heavyBuffer:null,
    airJumpsUsed:0, comboSeq:[], comboSeqTimer:0, comboAttackCooldown:0, lastComboAttack:null,
    potionTimer: 0, emotion: 'neutral', emotionTimer: 0, emotionColor: '#22e6ff',
    mapPreview: false, eduardCharge: 0, eduardStage: 0, eduardBlockTimer: 0, eduardHairTimer: 0, eduardUpTimer: 0, lastAttackNearAt: -9,
    // V12.6 transformation forms: active form + remaining time, brief
    // vulnerable transform window, re-charge cooldown after reverting.
    eduardForm: 0, eduardFormTimer: 0, eduardTransformTimer: 0, eduardFormCooldown: 0, eduardFormPeak: 0,
    // V12.7 glider item: deployed wings + energy (dive builds speed,
    // climb trades speed/energy for height, stall when too slow).
    gliderOpen: false, gliderEnergy: 100, gliderSpeed: 0, gliderPitch: 0,
    swingTimer: 0, swingKind: null, attackVisual: null, hitFlashTimer: 0, hitDir: 1,
    dirAttackIntent: 0, dirAttackTimer: 0, dirAttackDir: 0
  };
}

const ENEMY_SPEED = { walker: 62, turtle: 62, spiky: 55, flyer: 88, ghost: 98, plant: 0, lavaBubble: 0 };
function makeEnemies(course, match) {
  return course.enemies.map((d, i) => {
    const e = {
      type: d.type, x: d.x, y: 0, w: 42, h: 42,
      vx: 0, vy: 0, dir: -1, state: 'walk', animTime: rand(match) * 6,
      respawnTimer: 0, shellTimer: 0, grounded: true,
      spawnX: d.x, spawnY: 0, phase: (i * 0.37) % 1,
      frozen: false, frozenTimer: 0, exposed: 1, waitTimer: 0.6 + ((i * 0.37) % 1) * 1.4,
      biteTimer: 0, biteCooldown: 0, biteHitDone: false, lungeDir: 1,
      knockTimer: 0, knockVx: 0, hp: 1, deathTimer: 0 // V13.2: jeder Gegner 1 HP
    };
    if (d.type === 'plant') {
      // cy = tile row of the pipe top; the plant is centered on the
      // 2-tile pipe and starts hidden inside it.
      e.spawnX = d.x + 24;
      e.spawnY = (d.cy ?? 11) * 48 - e.h;
      e.exposed = 0;
    } else if (d.type === 'flyer' || d.type === 'ghost') {
      e.spawnY = (d.cy ?? 7) * 48 + 3; // cy = flight row
      e.grounded = false;
    } else if (d.type === 'lavaBubble') {
      e.spawnY = LAVA_Y - e.h + 10; // submerged in the lava pit
      e.grounded = false;
    } else {
      const gy = terrainHeightAt(course, d.x + 20);
      e.spawnY = (gy === Infinity ? 624 : gy) - e.h;
    }
    e.x = e.spawnX;
    e.y = d.type === 'plant' ? e.spawnY + e.h : e.spawnY;
    e.vx = e.dir * (ENEMY_SPEED[d.type] || 0);
    return e;
  });
}
function resetEnemy(e) {
  e.x = e.spawnX; e.y = e.type === 'plant' ? e.spawnY + e.h : e.spawnY;
  e.vx = -1 * (ENEMY_SPEED[e.type] || 0); e.vy = 0; e.dir = -1;
  e.state = 'walk'; e.shellTimer = 0; e.frozen = false; e.frozenTimer = 0;
  e.biteTimer = 0; e.biteCooldown = 0; e.biteHitDone = false;
  e.knockTimer = 0; e.knockVx = 0; e.hp = 1; e.deathTimer = 0;
  e.exposed = e.type === 'plant' ? 0 : 1;
  e.grounded = !['flyer', 'ghost', 'lavaBubble'].includes(e.type);
  e.waitTimer = 0.8;
}

export function startRound(match, first = false) {
  if (first || match.options.course === 'random') match.course = pickCourse(match);
  const course = match.course;
  match.spawns = computeSpawns(match);
  match.players = Array.from({ length: match.options.playerCount || 2 },
    (_, i) => makePlayer(match, i));
  match.solids = course.solids.map((s, i) => ({
    ...s, used: false, bounceT: 0, frozenItem: null, freezeT: 0,
    // V9 destructible bricks: hp 3..1 while standing, crack 0 (intact)
    // .. 2 (about to break) for the renderer; broken bricks are removed
    // (type 'broken' filtered out). Non-bricks: hp/maxHp null, crack 0.
    hp: s.type === 'brick' ? 3 : null,
    maxHp: s.type === 'brick' ? 3 : null,
    crack: 0,
    phase: (i * 0.618) % 1 // golden-ratio offset: neighbouring displays differ
  }));
  match.coinLayout = distributeCoins(course, match.options.coinCount, match.spawns);
  match.coins = match.coinLayout.map(c => ({ ...c, taken: false }));
  match.enemies = makeEnemies({ ...course, enemies: distributeEnemies(course, match.options.enemyCount, match.spawns) }, match);
  match.looseStars = []; match.powerups = []; match.fireballs = [];
  match.grenades = []; match.projectiles = []; match.debris = []; match.nukes=[]; match.chains=[]; match.hitFx=[];
  match.ropes = []; match.ropeArrows = [];
  // Vertical extension: vines from the course ({x,y,w,h,type:'vine'} px).
  match.climbables = (course.climbables || []).map(c => ({ ...c }));
  match.particles = []; match.floaters = [];
  match.contactCooldown = 0; match.contactCooldowns = {}; match.hitstopTimer = 0; match.shakeTimer = 0;
  match.shakePower = 0; match.slowmoTimer = 0; match.zoomPunch = 0; match.comboFx = null;
  match.roundWinner = null;
  match.state = 'countdown';
  match.countdown = 3.2;
  match.players.forEach(p => { p.cameraX = wrapX(match, center(p).x - VIEW_W / 2); p.cameraY = 0; });
  spawnStar(match, true);
}

function emit(match, type, x = 0, y = 0, text = '', color = '#ffffff', extra = null) {
  match.events.push(extra ? { type, x, y, text, color, ...extra } : { type, x, y, text, color });
  if (text && match.floaters.length < 20) match.floaters.push({ x, y, text, color, life: 0.95 });
}
function dustPuff(match, x, y, dir = 0, count = 3, color = 'rgba(255,255,255,.85)') {
  if (match.particles.length > 360) count = Math.min(count, 4); // V12.2 particle budget, degrade not freeze
  for (let i = 0; i < count; i++) {
    match.particles.push({
      kind: 'dust', x: x + (rand(match) - 0.5) * 22, y: y - rand(match) * 5,
      vx: dir * (30 + rand(match) * 70) + (rand(match) - 0.5) * 40,
      vy: -18 - rand(match) * 42, life: 0.38 + rand(match) * 0.3, maxLife: 0.68,
      color, size: 5 + rand(match) * 7
    });
  }
}
function sparks(match, x, y, color = '#ffe45e', count = 10) {
  if (match.particles.length > 360) count = Math.min(count, 4); // V12.2 particle budget, degrade not freeze
  for (let i = 0; i < count; i++) {
    const a = rand(match) * Math.PI * 2;
    const sp = 120 + rand(match) * 260;
    match.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.28 + rand(match) * 0.25, maxLife: 0.53, color, size: 3 + rand(match) * 3
    });
  }
}
function shockRing(match, x, y, color = 'rgba(255,255,255,.9)', maxRadius = 0) {
  match.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: maxRadius ? 0.52 : 0.34, maxLife: maxRadius ? 0.52 : 0.34, color, size: 12, maxRadius });
}
function burst(match, x, y, color, count = 16, speed = 220) {
  if (match.particles.length > 360) count = Math.min(count, 4); // V12.2 particle budget, degrade not freeze
  for (let i = 0; i < count; i++) {
    const a = rand(match) * Math.PI * 2;
    const s = speed * (0.25 + rand(match) * 0.75);
    match.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 70,
      life: 0.45 + rand(match) * 0.45, maxLife: 0.9, color, size: 3 + rand(match) * 5
    });
  }
}

// The ?-block mini display: cycles all items at options.rouletteRate per
// second. The item visible in the hit moment is the one that comes out.
// V8 item freedom: options.itemRules maps item -> 'both'|'p1'|'p2'|'off'
// (V11 also 'p3'/'p4' = only that player; old values unchanged).
// The block display cycles the union pool; the hitting player receives
// the shown item if allowed for them, otherwise the next allowed item in
// the cycle. If a player has no item allowed at all, the block gives a
// coin instead (documented fallback, never a dead block).
export function signatureItemFor(character) { return SIGNATURE_ITEMS[character] || 'grenade'; }
export function itemPoolFor(match, playerIndex) {
  const rules = match.options.itemRules || {};
  // V12.7: can/potion/coin + Ninja-Stern + Gleiter (Leon).
  const bound = ['can', 'potion', 'coin', 'shuriken', 'glider'];
  return bound.filter(item => {
    const r = rules[item] || 'both';
    return r === 'both' || r === `p${playerIndex + 1}`;
  });
}
export function roulettePool(match) {
  const pool = [...new Set(match.players.flatMap((_,i)=>itemPoolFor(match,i)))];
  return pool.length ? pool : ['coin'];
}
export function rouletteItemAt(match, solid) {
  if (solid.frozenItem) return solid.frozenItem;
  const pool = roulettePool(match);
  const rate = match.options.rouletteRate || 7;
  const idx = Math.floor((match.elapsed * rate + solid.phase * pool.length)) % pool.length;
  return pool[(idx + pool.length) % pool.length];
}
export function rouletteItemFor(match, solid, playerIndex) {
  const shown = rouletteItemAt(match, solid);
  const pool = itemPoolFor(match, playerIndex);
  if (!pool.length) return 'coin';
  if (pool.includes(shown)) return shown;
  const display = roulettePool(match);
  const start = display.indexOf(shown);
  for (let k = 1; k <= display.length; k++) {
    const cand = display[(start + k) % display.length];
    if (pool.includes(cand)) return cand;
  }
  return pool[0];
}

function spawnStar(match, first = false) {
  let candidates = match.course.starSpawns.filter(point => match.players.filter(p => !p.eliminated).every(p => {
    const c = center(p);
    return Math.hypot(wrappedDx(match, point.x, c.x), point.y - c.y) > (first ? 260 : 420);
  }));
  if (!candidates.length) candidates = match.course.starSpawns;
  const point = candidates[Math.floor(rand(match) * candidates.length)];
  match.star = { x: point.x, y: point.y, active: true, respawnTimer: 0, pulse: 0 };
  burst(match, point.x, point.y, '#7dd7ff', 22, 220);
  emit(match, 'starSpawn', point.x, point.y);
}

// Derived form for renderer/compatibility. Ability forms (grenade /
// shuriken / frost / shield) use big measures; otherwise the size layer
// shows. Size and ability are independent: the Power-Dose (can) grows
// the size layer and never overwrites the ability, and picking up an
// ability never changes the size layer (losing the ability shrinks back
// to whatever the size layer says).
function derivedForm(p) {
  if (p.ability) return FORM_SIZE[p.ability] ? p.ability : 'big';
  return p.size === 'big' ? 'big' : 'small';
}
function syncForm(match, p, fx = false) {
  const form = derivedForm(p);
  const size = FORM_SIZE[form] || FORM_SIZE.small;
  if (!p.crouching) p.y += p.h - size.h;
  p.w = size.w; p.h = size.h; p.form = form;
  p.big = p.size === 'big' || !!p.ability;
  p.fire = false;
  if (fx) burst(match, center(p).x, center(p).y, '#ffffff', 20, 240);
}

// Smoke blink: teleport 150px in facing direction, never into a wall
// (shorter hops are tried when the full hop is blocked).
function smokeBlink(match, p) {
  const c = center(p);
  for (let dist = 150; dist >= 30; dist -= 15) {
    const nx = wrapX(match, p.x + p.facing * dist);
    const box = { x: nx, y: p.y, w: p.w, h: p.h };
    let blocked = false;
    for (const s of match.solids) {
      for (const offset of [-match.course.width, 0, match.course.width]) {
        if (overlapsSolid(match, box, s, offset)) blocked = true;
      }
    }
    if (blocked) continue;
    // Not into terrain either; a small step up onto the surface is ok.
    const gy = terrainHeightAt(match.course, nx + p.w / 2);
    if (gy !== Infinity && box.y + box.h > gy + 4) {
      if (box.y + box.h - gy <= 56) box.y = gy - box.h;
      else continue;
    }
    burst(match, c.x, c.y, 'rgba(120,130,160,.9)', 16, 170);
    p.x = nx; p.y = box.y;
    p.vx = p.facing * 260;
    burst(match, center(p).x, center(p).y, 'rgba(120,130,160,.9)', 16, 170);
    return;
  }
}

function applyItem(match, p, type) {
  const c = center(p);
  // V12.7: can / potion / coin / shuriken (6 shots, 2 bounces) /
  // glider. Other legacy types are ignored, never granted.
  if (type === 'can') {
    p.size = 'big'; p.tankHits = Math.min(5, Math.max(p.tankHits || 0, 5));
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'POWER-DOSE!', '#ffd83d', { player: p.index, item: 'can' });
  } else if (type === 'potion') {
    p.potionTimer = 3; p.consumeTimer = 0.7; p.consumeKind = 'potion';
    burst(match,c.x,c.y,'#7dd7ff',24,220);
    emit(match,'potion',c.x,p.y-30,'SPRITE-POTION!','#7dd7ff',{player:p.index,item:type,effect:'cosmetic'});
  } else if (type === 'shuriken') {
    p.ability = 'shuriken'; p.ammo = 6; p.ammoType = 'shuriken';
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'NINJA-STERNE ×6!', '#eceff1', { player: p.index, item: 'shuriken', ammo: 6 });
  } else if (type === 'glider') {
    p.ability = 'glider'; p.gliderEnergy = 100; p.gliderOpen = false;
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'GLEITER!', '#7dd7ff', { player: p.index, item: 'glider' });
  } else if (type === 'coin') {
    p.coins += 1;
    emit(match, 'coin', c.x, p.y - 24, '', '#ffd83d', { player: p.index });
    checkCoinPowerup(match, p);
  }
}

function pickupItem(match, p, type) {
  if (!['can','potion','coin','shuriken','glider'].includes(type)) return; // legacy guard
  // Stored slot: a can that would not help now (already big + full
  // tank) is stored; potion/coin always apply at once.
  const useful = type !== 'can' || p.size !== 'big' || (p.tankHits || 0) < 5;
  if (!useful && !p.storedItem) {
    p.storedItem = type;
    emit(match, 'powerup', center(p).x, p.y - 30, 'DOSE GESPEICHERT', '#bdeaff');
    return;
  }
  p.consumeTimer = 0.45;
  p.consumeKind = type;
  sparks(match, center(p).x, center(p).y, '#ffffff', 8);
  applyItem(match, p, type);
}

function spawnPowerup(match, x, y, forPlayer = null, forcedType = null, vel = null) {
  if (forcedType && !['can','potion','coin','shuriken','glider'].includes(forcedType)) forcedType = 'can';
  if (forcedType) {
    match.powerups.push({ x, y, w: 36, h: 36,
      vx: vel ? vel.vx : (forPlayer ? forPlayer.facing : 1) * 85,
      vy: vel ? vel.vy : -150,
      type: forcedType, life: 12, pulse: 0, grounded: false });
    return;
  }
  // Coin power-up: can or potion (V12.2), item rules filter.
  const pool = forPlayer ? itemPoolFor(match, forPlayer.index).filter(i=>i!=='coin') : ['can'];
  let type = pool.length ? pool[Math.floor(rand(match)*pool.length)] : 'can';
  match.powerups.push({ x, y, w: 36, h: 36, vx: (rand(match) < 0.5 ? -1 : 1) * 85, vy: 40, type, life: 12, pulse: 0, grounded: false });
}

// V9: trigger a ?-block (roulette). The item shown at the trigger
// moment comes out, exactly once per block until the next Sprite
// collect resets it. From below the item pops up out of the block as
// before; from above ONLY a ground pound triggers it (V10.1, landing
// or standing on top does nothing) and it pops out
// sideways past the player standing on the block, never inside it.
function triggerQuestion(match, s, p, fromAbove) {
  if (s.type !== 'question' || s.used) return false;
  const item = rouletteItemFor(match, s, p.index);
  s.used = true; s.frozenItem = item; s.freezeT = 0.7; s.bounceT = 0.3;
  burst(match, s.x + s.w / 2, fromAbove ? s.y : s.y + s.h, '#ffd83d', 10, 170);
  emit(match, 'question', s.x + s.w / 2, s.y - 30,
    ITEM_NAMES[item].toUpperCase() + '!', '#ffd83d',
    { item, fromAbove: !!fromAbove, player: p.index });
  if (item === 'coin') {
    p.coins += 1;
    emit(match, 'coin', s.x + s.w / 2, s.y - 24, '', '#ffd83d', { player: p.index });
    checkCoinPowerup(match, p);
  } else if (fromAbove) {
    const dir = p.facing || 1;
    spawnPowerup(match, s.x + s.w / 2 + dir * (s.w / 2 + 22), s.y - 20, p, item,
      { vx: dir * 175, vy: -275 });
  } else {
    spawnPowerup(match, s.x + s.w / 2, s.y - 26, p, item);
  }
  return true;
}

// V9 destructible bricks. Damage model (hp 3, crack = 3 - hp):
//   hit from below: small form 1 (crack stage), big form 3 (breaks,
//     as before); ground pound from above: small 1, big 2;
//   grenade explosion nearby: 2. At hp 0 the brick breaks and is
//     removed. Events: 'brickCrack' (extra: crack, hp, maxHp) and
//     'break' (extra: crack 3, hp 0); chip particles fly either way.
// Returns true when the brick broke.
function damageBrick(match, s, amount, fromAbove = false) {
  if (s.type !== 'brick') return false;
  if (!Number.isFinite(s.hp)) { s.hp = 3; s.maxHp = 3; s.crack = 0; }
  s.hp -= amount;
  s.crack = clamp((s.maxHp || 3) - s.hp, 0, 3);
  s.bounceT = 0.3;
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  for (let i = 0; i < 7 + amount * 4; i++) {
    match.particles.push({
      kind: 'chip', x: cx + (rand(match) - 0.5) * 34,
      y: (fromAbove ? s.y + 4 : s.y + s.h - 4) + (rand(match) - 0.5) * 8,
      vx: (rand(match) - 0.5) * 260,
      vy: (fromAbove ? -60 - rand(match) * 160 : 40 + rand(match) * 150),
      life: 0.5 + rand(match) * 0.4, maxLife: 0.9,
      color: rand(match) < 0.5 ? '#b85c38' : '#e8c39a', size: 4 + rand(match) * 6
    });
  }
  if (s.hp <= 0) {
    s.type = 'broken'; s.hp = 0; s.crack = 3;
    burst(match, cx, cy, '#b85c38', 18, 280);
    emit(match, 'break', cx, s.y, '', '#e8c39a',
      { crack: 3, hp: 0, maxHp: s.maxHp || 3 });
    return true;
  }
  emit(match, 'brickCrack', cx, s.y, '', '#e8c39a',
    { crack: s.crack, hp: s.hp, maxHp: s.maxHp || 3 });
  return false;
}

// --- V7 hit model -----------------------------------------------------
// EVERY hit (PvP, enemy, projectile, explosion, contact) costs exactly
// 1 Sprite when score > 0, even when an ability/size layer absorbs the
// damage. Exceptions: the shield bubble negates damage AND Sprite loss
// completely (and is consumed), invincibility negates, and the push
// window negates projectiles / grenade impact / stomp attempts (checked
// at those call sites via shieldedByPush). Death (loseLife: pit, lava,
// lethal enemy hit at small size) also drops exactly 1 Sprite.
export function shieldedByPush(p) { return p.pushTimer > 0 && !p.pendingPunch; } // V17: Angriff bricht Schild

// V11 spawn protection helpers. isDamageImmune is the gate every
// damage call site uses (post-hit invulnerability OR spawn
// protection); hitPlayer/damagePlayer also negate centrally, so a
// missed call site can never deal damage to a protected player.
export function isSpawnProtected(p) { return p.spawnProtectTimer > 0; }
function isDamageImmune(p) { return p.invulnTimer > 0 || p.spawnProtectTimer > 0; }
// Ends protection now (own attack or expiry); no-op when inactive.
// Returns true when protection was actually ended.
function endSpawnProtection(match, p, reason, force = false) {
  if (p.spawnProtectTimer <= 0 && !force) return false;
  p.spawnProtectTimer = 0;
  p.spawnProtectBlink = false;
  emit(match, 'spawnProtectEnd', center(p).x, p.y, '', '#ffffff',
    { player: p.index, reason });
  return true;
}
// Countdown + 8Hz render blink (true/false alternate every 0.125s,
// starting true right after respawn).
function tickSpawnProtection(match, p, dt) {
  if (p.spawnProtectTimer <= 0) { p.spawnProtectBlink = false; return; }
  p.spawnProtectTimer -= dt;
  if (p.spawnProtectTimer <= 0) {
    endSpawnProtection(match, p, 'expired', true); return;
  }
  p.spawnProtectBlink =
    Math.floor((SPAWN_PROTECTION_SEC - p.spawnProtectTimer) * 8) % 2 === 0;
}

// V11: living players / nearest living opponent. Ties break to the
// lowest player index (strict < while scanning in index order), so
// target choice is deterministic. In 2P this is exactly the other
// player, as before.
export function alivePlayers(match) {
  return match.players.filter(p => !p.eliminated);
}
export function nearestOpponent(match, p) {
  const c = center(p);
  let best = null, bestD = Infinity;
  for (const other of match.players) {
    if (other === p || other.eliminated) continue;
    const oc = center(other);
    const d = Math.hypot(wrappedDx(match, oc.x, c.x), oc.y - c.y);
    if (d < bestD) { bestD = d; best = other; }
  }
  return best || p;
}

// Pure head-hit classification: falling fast enough, real horizontal
// overlap, feet in the victim's head zone, centers roughly aligned.
// Side/below contact is NOT a head hit and uses the contact rule.
export function classifyHeadHit(attacker, victim) {
  if (!(attacker.vy > 180)) return false;
  const overlapX = Math.min(attacker.x + attacker.w, victim.x + victim.w) -
    Math.max(attacker.x, victim.x);
  if (overlapX < 18) return false;
  if (attacker.y + attacker.h > victim.y + victim.h * 0.42) return false;
  const dx = (attacker.x + attacker.w / 2) - (victim.x + victim.w / 2);
  return Math.abs(dx) <= 36;
}
// Wrap-aware variant used by the simulation. A ground-pound direct hit
// counts as a head hit when the feet are over the head zone, even in
// the hover moment (vy still ~0).
function isHeadHit(match, attacker, victim) {
  const shift = wrappedDx(match, center(attacker).x, center(victim).x) -
    (center(attacker).x - center(victim).x);
  const a = shift === 0 ? attacker : { ...attacker, x: attacker.x + shift };
  if (classifyHeadHit(a, victim)) return true;
  if (attacker.groundPounding || attacker.poundHover > 0) {
    const overlapX = Math.min(a.x + a.w, victim.x + victim.w) - Math.max(a.x, victim.x);
    return overlapX >= 18 &&
      a.y + a.h <= victim.y + victim.h * 0.42 &&
      Math.abs(center(a).x - center(victim).x) <= 36;
  }
  return false;
}
// Circle vs box (projectiles): closest-point test, no loose radius
// grazing. Wrap-aware in x.
function circleHitsBox(match, cx, cy, r, box) {
  const dx = wrappedDx(match, cx, box.x + box.w / 2);
  const nearX = clamp(dx, -box.w / 2, box.w / 2);
  const nearY = clamp(cy, box.y, box.y + box.h);
  const ddx = dx - nearX, ddy = cy - nearY;
  return ddx * ddx + ddy * ddy <= r * r;
}

// Nearest safe stage surface on a random side: terrain (never pit /
// lava / water), platform tops and solid tops. Returns a center point.
function safeDropTarget(match, p) {
  const c = center(p);
  const course = match.course;
  const candidates = [];
  const addCandidate = (x, surfaceY) => {
    const wx = wrapX(match, x);
    const dx = wrappedDx(match, wx, c.x);
    if (Math.abs(dx) < 90 || Math.abs(dx) > 820) return;
    const y = surfaceY - 18;
    if (y < -760 || y > 700) return;
    // Target point must not sit inside a solid.
    for (const s of match.solids) {
      for (const offset of [-course.width, 0, course.width]) {
        if (wx > s.x + offset - 6 && wx < s.x + offset + s.w + 6 &&
            y > s.y - 6 && y < s.y + s.h + 6) return;
      }
    }
    candidates.push({ x: wx, y, dx });
  };
  for (const seg of course.terrain) {
    if (seg.pit) continue; // pit / lava / water are never safe
    for (let x = seg.x1 + 26; x < seg.x2 - 10; x += 42) {
      addCandidate(x, terrainHeightAt(course, x));
    }
  }
  for (const plat of course.platforms) {
    for (let x = plat.x + 22; x < plat.x + plat.w - 6; x += 42) addCandidate(x, plat.y);
  }
  for (const s of match.solids) addCandidate(s.x + s.w / 2, s.y);
  if (!candidates.length) return { x: wrapX(match, c.x + 160), y: 606 };
  const side = rand(match) < 0.5 ? -1 : 1;
  const score = t => Math.abs(t.dx) + Math.abs(t.y - clamp(c.y, -700, 620)) * 0.35;
  const onSide = candidates.filter(t => Math.sign(t.dx) === side);
  const pool = onSide.length ? onSide : candidates;
  pool.sort((a, b) => score(a) - score(b));
  return pool[0];
}

// Drop exactly 1 Sprite: it arcs to the nearest safe surface on a
// random side, lands there and waits to be collected. Pure drop: hit
// negation (shield / invincibility / push) happens before this is
// called, so loseLife can use it directly. Returns 1 or 0.
export function dropSprites(match, p, reason = '') {
  if (p.score <= 0) return 0;
  p.score -= 1;
  const c = center(p);
  const startY = clamp(c.y - 14, -700, 618);
  const target = safeDropTarget(match, p);
  const dist = Math.abs(wrappedDx(match, target.x, c.x));
  match.looseStars.push({
    x: c.x, y: startY, vx: 0, vy: 0, w: 36, h: 36, grounded: false,
    life: 14, collectDelay: 0.6, owner: p.index, pulse: rand(match) * 6,
    startX: c.x, startY, targetX: target.x, targetY: target.y,
    flightTimer: clamp(dist / 430, 0.55, 1.15),
    flightDuration: clamp(dist / 430, 0.55, 1.15)
  });
  emit(match, 'hurt', c.x, p.y - 24, `-1 Sprite${reason ? ' ' + reason : ''}`, '#7dd7ff');
  burst(match, c.x, c.y, '#7dd7ff', 18, 260);
  return 1;
}
// Legacy alias: count is capped at 1 (V7 rule).
export function dropStars(match, p, count, reason = '') {
  if (count <= 0) return 0;
  return dropSprites(match, p, reason);
}

// One hit peels exactly one layer: ability first (size stays), then
// big shrinks to small. Returns true when a layer absorbed the damage
// (the Sprite is lost either way; see hitPlayer).
function peelLayer(match, p) {
  if ((p.tankHits || 0) > 0) {
    p.tankHits -= 1;
    emit(match, 'hurt', center(p).x, p.y - 20, `DOSE TANKT! ${p.tankHits}`, '#ffd83d');
    if (p.tankHits <= 0 && p.size === 'big') { p.size='small'; syncForm(match,p,true); }
    return true;
  }
  if (p.ability) {
    p.ability = null; p.ammo = 0; p.ammoType = null; p.shieldTimer = 0;
    syncForm(match, p, true);
    emit(match, 'hurt', center(p).x, p.y - 20, 'FÄHIGKEIT VERLOREN!', '#bdeaff');
    return true;
  }
  if (p.size === 'big') {
    p.size = 'small';
    syncForm(match, p, true);
    emit(match, 'hurt', center(p).x, p.y - 20, 'POWER-DOSE VERLOREN!', '#bdeaff');
    return true;
  }
  return false;
}
function absorbHit(match, p) { return peelLayer(match, p); }

// V12.7 hit feedback: impact starburst + ring at the victim, capped
// list (performance budget), no extra hitstop beyond the small cap.
export function spawnHitFx(match, x, y, dir = 1, color = '#ffd83d', power = 1) {
  if (!match.hitFx) match.hitFx = [];
  if (match.hitFx.length >= 24) match.hitFx.shift();
  match.hitFx.push({ x, y, dir: dir || 1, color, power,
    life: 0.28, maxLife: 0.28, seed: rand(match) * 6.28 });
  sparks(match, x, y, color, Math.min(14, 6 + power * 4));
}
// Central hit resolution. opts: { invuln, invulnExact, lethal }.
// Returns 'negated' | 'shielded' | 'absorbed' | 'hit' | 'life'.
// lethal: with no layer left the hit costs a life (enemy contact);
// loseLife drops the 1 Sprite, so it is never dropped twice.
function hitPlayer(match, p, reason = '', opts = {}) {
  if ((opts.damage || 1) > 1 && !opts._multi) {
    let status = 'negated';
    for (let i=0;i<opts.damage;i++) {
      status = hitPlayer(match,p,reason,{...opts,damage:1,_multi:true,invuln:0,invulnExact:true});
      if (status==='negated'||status==='shielded'||status==='life') break;
      p.invulnTimer = 0;
    }
    p.invulnTimer = Math.max(p.invulnTimer, opts.invuln ?? 0.9);
    return status;
  }
  if (p.eliminated) return 'negated'; // V11 spectator: untouchable
  if (p.invincibleTimer > 0) return 'negated';
  if ((p.dodgeTimer || 0) > 0) return 'negated'; // V17 Ausweichen: kurze I-Frames
  if (p.spawnProtectTimer > 0) return 'negated'; // V11 spawn protection
  p.animHitTimer = 0.34; // 'hit' animation state (then 'stun')
  p.climbing = null; // a hit while climbing knocks you off
  if(p.character==='eduard' && (p.eduardBlockTimer||0)>0 && reason!=='NUKE!'){
    p.eduardBlockTimer=0; emit(match,'eduardBlock',center(p).x,p.y,'PUMP-BLOCK!','#ffd83d',{player:p.index}); return 'shielded';
  }
  // V12.6: charging/transforming is vulnerable — a real hit interrupts
  // the charge, and a hit inside the transform window reverts the form.
  if(p.character==='eduard' && ((p.eduardCharge||0)>0.05 || (p.eduardTransformTimer||0)>0)){
    const wasTransform=(p.eduardTransformTimer||0)>0;
    p.eduardCharge=0; p.eduardTransformTimer=0;
    if(wasTransform && (p.eduardForm||0)>0){
      p.eduardFormCooldown=EDUARD_FORMS[p.eduardForm].cooldown;
      p.eduardForm=0; p.eduardFormTimer=0; p.eduardStage=0;
    } else if((p.eduardForm||0)===0) p.eduardStage=0;
    emit(match,'eduardInterrupt',center(p).x,p.y-24,'VERWANDLUNG ABGEBROCHEN!','#ff8a80',{player:p.index,transform:wasTransform});
  }
  if((p.chainStunTimer||0)>0){p.chainStunTimer=0;p.stun=0;}
  if (p.shieldTimer > 0) {
    p.shieldTimer = 0;
    if (p.ability === 'shield') { p.ability = null; syncForm(match, p, true); }
    p.invulnTimer = Math.max(p.invulnTimer, 1.0);
    burst(match, center(p).x, center(p).y, '#8fd0ff', 20, 260);
    emit(match, 'shieldBlock', center(p).x, p.y - 24, 'SCHILD HÄLT!', '#8fd0ff', { player: p.index });
    return 'shielded';
  }
  const hasLayer = !!p.ability || p.size === 'big' || (p.tankHits||0)>0;
  if (opts.lethal && !hasLayer) {
    p.hitFlashTimer = 0.3;
    spawnHitFx(match, center(p).x, center(p).y, p.hitDir || 1, '#ff4757', 2.4);
    match.hitstopTimer = Math.max(match.hitstopTimer, 0.012); // V52 kein Freeze
    match.shakePower = 1; match.shakeTimer = Math.max(match.shakeTimer, 0.3);
    match.zoomPunch = 1; match.slowmoTimer = Math.max(match.slowmoTimer || 0, 0.38); // K.O.-Slow-Mo kurz
    emit(match, 'hurt', center(p).x, p.y - 24, reason || 'AUA!', '#ff8a80');
    loseLife(match, p);
    return 'life';
  }
  p.hitFlashTimer = 0.22; p.hitDir = p.vx >= 0 ? 1 : -1;
  // V13.2 Smash-Feedback: Hitlag skaliert mit Schaden (gedeckelt,
  // kein Standbild), Trauma-Shake + Squash in Trefferrichtung.
  const dmg = opts.damage || 1;
  spawnHitFx(match, center(p).x, center(p).y, p.hitDir, '#ff7a00', Math.min(2.4, 0.9 + dmg * 0.55));
  match.hitstopTimer = Math.max(match.hitstopTimer, Math.min(0.016, 0.006 + dmg * 0.004)); // V52 kein Freeze
  match.shakePower = Math.min(1, (match.shakePower || 0) + 0.28 + dmg * 0.22);
  match.shakeTimer = Math.max(match.shakeTimer, 0.16 + dmg * 0.05);
  if (dmg >= 2) match.zoomPunch = Math.max(match.zoomPunch || 0, 0.7);
  p.squash = -0.34;
  dropSprites(match, p, reason);
  const absorbed = peelLayer(match, p);
  const invuln = opts.invuln ?? 0.9;
  p.invulnTimer = opts.invulnExact ? invuln : Math.max(p.invulnTimer, invuln);
  return absorbed ? 'absorbed' : 'hit';
}

// Enemy/hazard hit: lethal at small size with no ability, otherwise a
// layer absorbs the damage; exactly 1 Sprite is lost either way.
// Returns the hitPlayer status, or false when invulnerable/invincible.
function damagePlayer(match, p, reason = 'AUA!') {
  if (p.eliminated || p.invincibleTimer > 0 || isDamageImmune(p)) return false;
  return hitPlayer(match, p, reason, { lethal: true, invuln: 1.1 });
}

// V10.1: Item-Treffer machen IMMER Schaden und können töten (lethal:
// klein ohne Schicht = Leben verlieren, groß/Fähigkeit = Schicht runter
// + 1 Sprite). Ausnahmen nur Schild-Blase, Kosmischer Kern und
// Schubs-Schild (an den Aufrufstellen geprüft). Gilt für Granaten-
// Impact, Explosion (auch Schütze), Shuriken, Frost und Kern-Kontakt;
// Panzer läuft über damagePlayer (ebenfalls lethal).
function itemHit(match, p, reason, opts = {}) {
  return hitPlayer(match, p, reason, { lethal: true, ...opts });
}

// Round winner: first to starsToWin (awardStar) or last player alive
// (loseLife). Simultaneous events resolve in deterministic processing
// order: collects are checked in player-index order, so the lowest
// index wins a same-tick Sprite race (and is lastStarCollector);
// damage loops also run in index order and the round ends the moment
// one player remains, so a same-tick multi-elimination (e.g. one
// explosion) leaves the last remaining player in that order as winner
// and later hits that tick no longer count (guard below). Match
// winner: first to roundsToWin round wins, checked in updateMatch.
function endRound(match, winner) {
  if (match.state === 'roundEnd' || match.state === 'matchEnd') return;
  match.roundWinner = winner;
  match.wins[winner.index] += 1;
  match.state = 'roundEnd';
  match.roundEndTimer = 2.8;
  burst(match, center(winner).x, center(winner).y - 40, '#ffd83d', 70, 360);
  emit(match, 'roundWin', center(winner).x, winner.y - 60,
    match.wins[winner.index] >= match.options.roundsToWin ? 'MATCH!' : 'RUNDE GEWONNEN!', '#ffe45e',
    { player: winner.index, score: winner.score,
      // oppScore = best other score (2P: the opponent, as before);
      // scores = every player's score in slot order (V11).
      oppScore: Math.max(0, ...match.players.filter(pl => pl !== winner).map(pl => pl.score)),
      scores: match.players.map(pl => pl.score), lives: winner.lives });
}

function awardStar(match, p, x, y) {
  if (p.eliminated) return;
  p.score += 1;
  match.lastStarCollector = p.index;
  burst(match, x, y, '#7dd7ff', 34, 330);
  sparks(match, x, y, '#bfeaff', 14);
  shockRing(match, x, y, 'rgba(125,215,255,.85)');
  emit(match, 'starCollect', x, y - 44, `Sprite ${p.score}`, '#7dd7ff', { player: p.index });
  if (p.score >= match.options.starsToWin) { endRound(match, p); return; }
  if (p.score === match.options.starsToWin - 1) {
    emit(match, 'matchPoint', center(p).x, p.y - 70, 'LETZTER SPRITE!', '#7dd7ff');
  }
}

function checkCoinPowerup(match, p) {
  if (p.coins >= 8) {
    p.coins -= 8;
    spawnPowerup(match, center(p).x, Math.max(70, p.y - 190), p);
    emit(match, 'powerup', center(p).x, p.y - 46, '8 MÜNZEN: POWER-UP!', '#ffd83d');
  }
}

// Legacy V8 bot: this is difficulty level 1, behaviour unchanged.
function botControlLegacy(match, p, dt) {
  p.botThink -= dt;
  p.botJumpCooldown -= dt;
  const input = p.botInput;
  input.jumpPressed = false; input.actionPressed = false; input.itemPressed = false;
  input.pushPressed = false; input.poundPressed = false;
  // V13.1 fix: up/down used to be reset here every step, so a climbing
  // Lv1 bot only held "up" on think frames (~14px/s instead of 205).
  // They are held inputs like left/right: recomputed per think below.
  if (p.botThink > 0) return input;
  p.botThink = 0.09 + rand(match) * 0.05;
  input.up = false; input.down = false;
  const c = center(p);
  const opponent = nearestOpponent(match, p); // V11: nearest living rival
  if (p.climbing) {
    input.left = input.right = false; input.sneak = false;
    input.up = true; input.jump = false; input.jumpPressed = false; input.run = false;
    return input;
  }
  let target = null;
  for (const loose of match.looseStars) {
    const d = Math.abs(wrappedDx(match, loose.x, c.x));
    if (!target || d < target.d) target = { x: loose.x, y: loose.y, d };
  }
  if (!target && match.star.active) {
    target = { x: match.star.x, y: match.star.y, d: Math.abs(wrappedDx(match, match.star.x, c.x)) };
  }
  if (!target) {
    for (const coin of match.coins) {
      if (coin.taken) continue;
      const d = Math.abs(wrappedDx(match, coin.x, c.x));
      if (!target || d < target.d) target = { x: coin.x, y: coin.y, d };
    }
  }
  if (!target) target = { x: match.course.width / 2, y: 500, d: 9999 };
  // V13.1 anti-stuck watchdog: legacy bot has no routing, so if it
  // barely moved for ~2.5s (wall/platform lip), hop and reverse
  // briefly instead of hanging for the whole match.
  if (p.botStuckX === undefined || Math.abs(wrappedDx(match, c.x, p.botStuckX)) > 90 || Math.abs(c.y - p.botStuckY) > 90) {
    p.botStuckX = c.x; p.botStuckY = c.y; p.botStuckT = 0;
  } else p.botStuckT = (p.botStuckT || 0) + p.botThink + 0.11;
  const dx = wrappedDx(match, target.x, c.x);
  let dir = dx < -24 ? -1 : dx > 24 ? 1 : 0;
  if (p.botStuckT > 2.5 && p.grounded) {
    dir = dir === 0 ? (p.facing || 1) : -dir;
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.42; p.botJumpRelease = 0.2;
    p.botStuckT = 0; p.botStuckX = c.x; p.botStuckY = c.y;
  }
  input.left = dir < 0; input.right = dir > 0;
  input.run = Math.abs(dx) > 170;
  input.sneak = false;
  const groundAhead = terrainHeightAt(match.course, c.x + dir * 78);
  const pitAhead = groundAhead === Infinity;
  const wallAhead = dir !== 0 && match.solids.some(s =>
    Math.abs(wrappedDx(match, s.x + s.w / 2, c.x) - dir * (s.w / 2 + 34)) < 26 &&
    p.y + p.h > s.y + 16 && p.y < s.y + s.h);
  const targetAbove = c.y - target.y > 84 && Math.abs(dx) < 350;
  const blocked = dir !== 0 && Math.abs(p.vx) < 45 && p.grounded;
  if (p.grounded && p.botJumpCooldown <= 0 && (targetAbove || pitAhead || wallAhead || blocked)) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.42;
    p.botJumpRelease = 0.16 + rand(match) * 0.14;
  }
  if (p.botJumpRelease !== undefined) {
    p.botJumpRelease -= 0.1;
    if (p.botJumpRelease <= 0) { input.jump = false; p.botJumpRelease = undefined; }
  }
  const enemyAhead = dir !== 0 && match.enemies.some(e =>
    e.state !== 'dead' && (e.type !== 'plant' || e.exposed > 0.35) &&
    wrappedDx(match, e.x + e.w / 2, c.x) * dir > 30 &&
    wrappedDx(match, e.x + e.w / 2, c.x) * dir < 120 &&
    Math.abs((e.y + e.h / 2) - c.y) < 74);
  if (p.grounded && p.botJumpCooldown <= 0 && enemyAhead) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.42;
    p.botJumpRelease = 0.18;
  }
  if (p.inWater && p.botJumpCooldown <= 0) {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.45;
    p.botJumpRelease = 0.12;
  }
  const oc = center(opponent);
  const odx = wrappedDx(match, oc.x, c.x);
  const ody = oc.y - c.y;
  const odist = Math.hypot(odx, ody);
  // V7 abilities: grenade lobbed at mid range, shuriken/frost thrown
  // when the opponent is roughly level and in range.
  const sigL = signatureItemFor(p.character);
  const abilityReady = p.actionCooldown <= 0 && (p.signatureCooldown || 0) <= 0 && (
    (sigL === 'grenade' && odist > 170 && odist < 580 && Math.abs(ody) < 180) ||
    (sigL === 'shuriken' && odist < 640 && Math.abs(ody) < 90) ||
    (sigL === 'frost' && odist < 500 && Math.abs(ody) < 130) ||
    (['lasso','leafarrow','cannon','katana','axe','hack'].includes(sigL) && odist < 560 && Math.abs(ody) < 140) ||
    (sigL === 'chain' && odist < 6 * CHAR_LENGTH && odist > 60));
  if (abilityReady) {
    p.facing = odx >= 0 ? 1 : -1;
    input.action = true; input.actionPressed = true;
  } else input.action = false;
  // Push when the opponent is very close and in front. Mori/Leon
  // (V12.7) also directional up/down when opponent is above/below:
  // look + push, released next think by the else-branch.
  if ((p.character==='mori'||p.character==='leon') && p.pushCooldown <= 0 &&
      Math.abs(odx) < 70 && Math.abs(ody) > 60 && Math.abs(ody) < 150) {
    if (ody < 0) input.lookUp = true; else input.lookDown = true;
    input.push = true; input.pushPressed = true;
  } else if (p.pushCooldown <= 0 && Math.sign(odx) === p.facing &&
      Math.abs(odx) > 18 && Math.abs(odx) < 82 && Math.abs(ody) < 70) {
    input.push = true; input.pushPressed = true; input.push = true;
  } else input.push = false;
  // Climb when the target is far above and a vine/rope is close:
  // walk to it, then hold up (stepPlayer grabs and climbs).
  if (c.y - target.y > 130) {
    let climb = null, climbD = Infinity;
    for (const t of climbTargets(match)) {
      const d = Math.abs(wrappedDx(match, t.x, c.x));
      if (d < climbD && c.y > t.topY - 40 && c.y < t.bottomY + 90) { climb = t; climbD = d; }
    }
    if (climb && climbD < 110) {
      const cdx = wrappedDx(match, climb.x, c.x);
      input.left = cdx < -14; input.right = cdx > 14;
      input.run = false;
      if (climbD <= 30) { input.up = true; }
    }
  }
  // Ground pound when airborne above the opponent (CPU keeps the move
  // even if the human unbinds it).
  if (!p.grounded && !p.climbing && p.poundHover <= 0 && !p.groundPounding &&
      Math.abs(odx) < 72 && ody > 56 && ody < 270 && p.vy > -120) {
    input.pound = true; input.poundPressed = true;
  } else input.pound = false;
  if (p.ability==='shuriken' && (p.ammo||0)>0 && odist<620 && Math.abs(ody)<110 && !isDamageImmune(opponent)) {
    p.facing = odx >= 0 ? 1 : -1; input.action = true; input.actionPressed = true;
  }
  if (p.ability==='glider' && !p.grounded && p.vy>-120) {
    input.jump = true; input.down = ody>140; input.up = ody<-90 && Math.abs(p.vx)>360;
  }
  const storedUseful = p.storedItem === 'can' &&
    (p.size !== 'big' || (p.tankHits || 0) < 5);
  if (storedUseful) { input.item = true; input.itemPressed = true; }
  else input.item = false;
  return input;
}

// --- Bot brain (difficulty 1..10) -------------------------------------
// Level 1 is the legacy V8 bot (botControlLegacy, unchanged behaviour).
// Levels 2..10 use the brain below, scaled by BOT_SKILL (config.js):
// reaction cadence, mistakes/hesitation, aim noise, waypoint routing
// (platform graph + vines + rope-arrow blocks, incl. the upper tier),
// stomp/pound/push timing, item leading/timing, dodging projectiles,
// explosions, enemies and shockwaves, opportunistic coins/?-blocks.
// Fairness: the bot only ever produces legitimate inputs (the same
// blankInput shape a human produces), at a bounded decision cadence
// (level 9 ~84ms human, level 10 ~32ms "Unbesiegbar", never
// frame-perfect), with no teleports or physics cheats. Level 10
// additionally widens its dodge/intercept windows and tightens its
// timeouts (the `apex` branches below) - same moves, sharper timing.
// All randomness goes through
// rand(match), so a seeded match stays deterministic; the bot is
// local-only (online lockstep never runs it).
export function botLevelFor(match, p) {
  if (match.options.botLevels) return match.options.botLevels[p.index];
  return match.options.botLevel;
}
// V11: is this slot CPU-controlled? An explicit botLevels array decides
// per slot (number = CPU, null = human); otherwise the mode decides
// ('bot' = all CPU, 'cpu' = only P2, 'local' = none), as in 2P before.
export function isBotPlayer(match, p) {
  if (Array.isArray(match.options.botLevels)) {
    return match.options.botLevels[p.index] != null;
  }
  if (match.options.mode === 'bot') return true;
  if (match.options.mode === 'cpu') return p.index === 1;
  return false;
}

// Static waypoint graph per course: terrain samples, platform tops,
// solid tops, vine bottoms/tops. Edges model one jump/run/fall hop.
// Cached on the match; broken bricks / used blocks only make a node
// stale, which the waypoint timeout + ban then routes around.
function botGraph(match) {
  const course = match.course;
  const cached = match._botGraph;
  if (cached && cached.courseId === course.id && cached.width === course.width) return cached;
  const nodes = [];
  const add = (x, y, kind, extra = {}) => {
    nodes.push({ x: wrapX(match, x), y, kind, ...extra });
    return nodes.length - 1;
  };
  for (const seg of course.terrain) {
    if (seg.pit) continue;
    for (let x = seg.x1 + 48; x < seg.x2; x += 96) {
      const y = terrainHeightAt(course, x);
      if (y !== Infinity) add(x, y, 'ground');
    }
  }
  for (const plat of course.platforms) {
    add(plat.x + 30, plat.y, 'platform');
    if (plat.w > 150) add(plat.x + plat.w / 2, plat.y, 'platform');
    add(plat.x + plat.w - 30, plat.y, 'platform');
  }
  for (const s of match.solids) {
    add(s.x + s.w / 2, s.y, s.type === 'ropeArrow' ? 'ropeTop' : 'block',
      { solidType: s.type });
  }
  const climbEdges = [];
  for (const c of match.climbables || []) {
    const cx = c.x + (c.w || 24) / 2;
    const bottom = add(cx, c.y + (c.h || 0), 'climbBottom', { topY: c.y });
    const top = add(cx, c.y, 'climbTop', { bottomY: c.y + (c.h || 0) });
    climbEdges.push([bottom, top, (c.h || 0) * 0.55]);
    climbEdges.push([top, bottom, 60]);
  }
  const adj = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < nodes.length; j++) {
      if (i === j) continue;
      const a = nodes[i], b = nodes[j];
      const dx = wrappedDx(match, b.x, a.x);
      const dy = b.y - a.y; // positive = target lower
      if (Math.abs(dx) > 365 || dy < -158) continue;
      if (dy < -42 && Math.abs(dx) > 305) continue;
      // A rope-arrow top is only left upward via its rope (below) or
      // by dropping off; never jump from it to a higher neighbour.
      if (a.kind === 'ropeTop' && dy < -42) continue;
      const cost = Math.hypot(dx, dy * 0.7) + (dy < -42 ? 125 : 0);
      adj[i].push([j, cost]);
    }
  }
  for (const [from, to, cost] of climbEdges) adj[from].push([to, cost]);
  // Rope tops connect up to the nearest surface above the arrow.
  nodes.forEach((node, i) => {
    if (node.kind !== 'ropeTop') return;
    let best = -1, bestScore = Infinity;
    nodes.forEach((other, j) => {
      if (j === i || other.y > node.y - 110) return;
      const dx = Math.abs(wrappedDx(match, other.x, node.x));
      if (dx > 190) return;
      const score = dx + Math.abs((node.y - other.y) - 480) * 0.2;
      if (score < bestScore) { bestScore = score; best = j; }
    });
    if (best >= 0) adj[i].push([best, 260]);
  });
  const graph = { courseId: course.id, width: course.width, nodes, adj };
  match._botGraph = graph;
  return graph;
}

// Dijkstra from the player's feet to a goal point (goal.y = center).
// Returns a list of waypoint nodes, or null when nothing sensible.
function botPlanPath(match, p, goal, ban, banPenalty = 900, apex = false) {
  const graph = botGraph(match);
  const { nodes, adj } = graph;
  const c = center(p);
  const feetY = p.y + p.h;
  const goalFeetY = goal.y + 30;
  const dist = new Array(nodes.length).fill(Infinity);
  const prev = new Array(nodes.length).fill(-1);
  const done = new Array(nodes.length).fill(false);
  const banCost = node => (ban && ban[`${Math.round(node.x / 48)},${Math.round(node.y / 48)}`] > match.elapsed) ? banPenalty : 0;
  // Apex routing prefers reliable climb/rope entries over long
  // platform-hop chains (fewer missed landings, fewer loops).
  const nodeCost = node => apex &&
    (node.kind === 'platform' || node.kind === 'block') ? 70 : 0;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const dx = wrappedDx(match, node.x, c.x);
    const dy = node.y - feetY;
    if (Math.abs(dx) > 430 || dy < -175) continue;
    dist[i] = Math.hypot(dx, dy * 0.7) + banCost(node) + nodeCost(node);
  }
  let goalIdx = -1, goalScore = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const score = Math.abs(wrappedDx(match, node.x, goal.x)) +
      Math.abs(node.y - goalFeetY) * 1.6;
    if (score < goalScore) { goalScore = score; goalIdx = i; }
  }
  for (let iter = 0; iter < nodes.length; iter++) {
    let u = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    }
    if (u < 0) break;
    done[u] = true;
    if (u === goalIdx) break;
    for (const [v, cost] of adj[u]) {
      const nd = dist[u] + cost + banCost(nodes[v]) + nodeCost(nodes[v]);
      if (nd < dist[v]) { dist[v] = nd; prev[v] = u; }
    }
  }
  if (goalIdx < 0 || !Number.isFinite(dist[goalIdx])) return null;
  const path = [];
  for (let at = goalIdx; at >= 0; at = prev[at]) path.unshift(nodes[at]);
  // Drop waypoints the bot is already standing on.
  while (path.length > 1 && path[0].kind !== 'ropeTop' &&
      path[0].kind !== 'climbBottom' &&
      Math.abs(wrappedDx(match, path[0].x, c.x)) < 40 &&
      Math.abs(path[0].y - feetY) < 46) path.shift();
  return path;
}

function botControlBrain(match, p, dt) {
  const level = botLevelFor(match, p);
  if (level <= 1) return botControlLegacy(match, p, dt);
  const skill = BOT_SKILL[level] || BOT_SKILL[4];
  // V9.1 routing fixes are expert-only (levels 7-10): lower levels keep
  // their V9 behaviour exactly, level 1 stays the legacy bot.
  const expert = level >= 7;
  const apex = level >= 10; // V9.2 "Unbesiegbar": sharpened windows
  const st = p.botState || (p.botState = {
    path: null, wp: 0, goalKey: '', replan: 0, wpTime: 0, ban: {},
    hesitate: 0, wrongDir: 0, wrongTime: 0, forget: 0, mistakeCd: 0,
    stuckTime: 0, reverseTime: 0, throwCd: 0, itemCd: 0, pendingThrow: 0,
    watchX: null, watchY: 0, watchTime: 0,
    goalAgeKey: '', goalAge: 0, goalBan: {},
    wpAge: 0, deathBanCd: 0
  });
  p.botThink -= dt;
  p.botJumpCooldown -= dt;
  st.replan -= dt; st.hesitate -= dt; st.wrongTime -= dt; st.forget -= dt;
  st.mistakeCd -= dt; st.reverseTime -= dt; st.throwCd -= dt;
  st.itemCd -= dt; st.pendingThrow -= dt; st.deathBanCd -= dt;
  const input = p.botInput;
  input.jumpPressed = false; input.actionPressed = false; input.itemPressed = false;
  input.pushPressed = false; input.poundPressed = false;
  // Schild ist seit V17 eine eigene Taste: Pressed-Flag wie alle
  // anderen nur fuer den Druck-Frame (sonst Auto-Dodge bei jedem
  // Luft-Frame nach Cooldown), gehalten nur bis zum naechsten Think
  // (sonst Dauer-Schildfenster am Boden nach einem einzigen Block).
  input.shieldPressed = false;
  if (p.botJumpRelease !== undefined) {
    p.botJumpRelease -= dt;
    if (p.botJumpRelease <= 0) { input.jump = false; p.botJumpRelease = undefined; }
  }
  if (p.botThink > 0) return input;
  p.botThink = skill.think * (0.85 + rand(match) * 0.3);
  input.shield = false; // nur die Antizipation unten setzt ihn neu
  const thinkDt = skill.think;
  const c = center(p);
  const feetY = p.y + p.h;
  const opponent = nearestOpponent(match, p); // V11: nearest living rival
  const oc = center(opponent);
  const odx = wrappedDx(match, oc.x, c.x);
  const ody = oc.y - c.y;
  const odist = Math.hypot(odx, ody);
  // Expert watchdog: a death/respawn (spawnProtectTimer is set to
  // SPAWN_PROTECTION_SEC only by loseLife) means the current route
  // just killed the bot. Ban its
  // entry/waypoint node so the replan prefers the other way around
  // the loop; if it is the only route, the ban cost alone cannot
  // disconnect it and the same path is simply retried.
  if (expert && p.spawnProtectTimer > SPAWN_PROTECTION_SEC - 0.4 && st.deathBanCd <= 0 && st.path) {
    st.deathBanCd = 3;
    const entry = st.path.find((n, i) => i >= st.wp &&
      (n.kind === 'climbBottom' || n.kind === 'ropeTop')) || st.path[st.wp];
    if (entry) {
      st.ban[`${Math.round(entry.x / 48)},${Math.round(entry.y / 48)}`] =
        match.elapsed + 8;
    }
    st.path = null; st.goalKey = ''; st.wpAge = 0; st.wpBest = undefined;
  }
  const noise = () => (rand(match) - 0.5) * 2 * skill.aimErr;
  const pressJump = hold => {
    input.jump = true; input.jumpPressed = true;
    p.botJumpCooldown = 0.3;
    // V12.2: higher-jump profiles need shorter holds for same arc.
    p.botJumpRelease = hold / moveOf(p).jump;
  };
  const setMove = (dir, run) => {
    input.left = dir < 0; input.right = dir > 0;
    input.run = !!run && dir !== 0;
    input.sneak = false;
  };

  // Mistakes on lower levels: hesitate, run the wrong way briefly, or
  // forget the Sprite and go for a coin instead. Rolled at most about
  // once a second so the table chance is per-second, not per-think.
  if (st.mistakeCd <= 0 && !p.climbing) {
    st.mistakeCd = 0.9 + rand(match) * 0.4;
    if (rand(match) < skill.mistake) {
      const kind = rand(match);
      if (kind < 0.45) st.hesitate = 0.22 + rand(match) * 0.3;
      else if (kind < 0.75) { st.wrongDir = rand(match) < 0.5 ? -1 : 1; st.wrongTime = 0.2 + rand(match) * 0.25; }
      else st.forget = 1 + rand(match) * 1.4;
    }
  }
  if (st.hesitate > 0 && !p.climbing) {
    setMove(0, false);
    input.jump = false; input.action = false; input.push = false;
    input.pound = false; input.item = false; input.up = false; input.down = false;
    return input;
  }

  // Climbing: up toward the goal, jump off toward a goal below or
  // sideways near the top, drop onto an opponent below (high level).
  if (p.climbing) {
    setMove(0, false);
    input.action = false; input.push = false; input.pound = false; input.item = false;
    const goal = st.goal;
    const goalBelow = goal && goal.y > c.y + 190;
    if (level >= 7 && opponent.climbing && ody > 70 && ody < 260 &&
        Math.abs(odx) < 60 && rand(match) < skill.combat) {
      input.jumpPressed = true; input.jump = true; // leap off, pound next think
      st.pendingThrow = 0;
      input.up = false; input.down = false;
      return input;
    }
    if (goalBelow && level >= 5) {
      const dir = Math.sign(wrappedDx(match, goal.x, c.x));
      setMove(dir, false);
      input.jumpPressed = true; input.jump = true;
      input.up = false; input.down = false;
      return input;
    }
    if (apex && goal && goal.y > c.y - 40 && goal.y < c.y + 190) {
      const gdx = wrappedDx(match, goal.x, c.x);
      if (Math.abs(gdx) > 190) {
        setMove(Math.sign(gdx), true);
        input.jumpPressed = true; input.jump = true;
        input.up = false; input.down = false;
        return input;
      }
    }
    if (goal && p.y < p.climbing.topY + 36 && !expert) {
      const gdx = wrappedDx(match, goal.x, c.x);
      if (Math.abs(gdx) > 150 && Math.abs(goal.y - c.y) < 170 && level >= 6) {
        setMove(Math.sign(gdx), false);
        input.jumpPressed = true; input.jump = true;
        input.up = false; input.down = false;
        return input;
      }
    }
    // V10.1: enemy closing in while climbing (flyer swoop etc.) -
    // leap off away from it instead of taking a lethal side hit.
    if (expert) {
      for (const e of match.enemies) {
        if (e.state === 'dead' || e.frozenTimer > 0 || e.type === 'plant') continue;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const edy = (e.y + e.h / 2) - c.y;
        if (Math.hypot(edx, edy) < 135) {
          setMove(edx >= 0 ? -1 : 1, true);
          input.jumpPressed = true; input.jump = true;
          input.up = false; input.down = false;
          return input;
        }
      }
    }
    input.up = true; input.down = false; input.jump = false;
    if (expert) {
      for (const e of match.enemies) {
        if (e.type !== 'ghost' || e.state === 'dead' || e.frozenTimer > 0) continue;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const edy = (e.y + e.h / 2) - c.y;
        if (Math.abs(edx) < 300 && Math.abs(edy) < 170 && edx !== 0) {
          setMove(Math.sign(edx), false); // face it: it freezes
          break;
        }
      }
    }
    return input;
  }
  input.up = false; input.down = false;

  // V10.1: ?-blocks from above only trigger via ground pound. An
  // expert bot standing on an unused ?-block (and wanting an item:
  // small or no ability) jumps and pounds it; landing alone is not
  // enough anymore. No detours: only when already standing on it.
  st.poundBlock = Math.max(0, (st.poundBlock || 0) - thinkDt);
  if (expert && st.poundBlock > 0 && !p.grounded && !p.climbing &&
      !p.groundPounding && p.poundHover <= 0 && p.poundCooldown <= 0) {
    st.poundBlock = 0;
    input.pound = true; input.poundPressed = true;
    setMove(0, false);
    return input;
  }
  if (expert && p.grounded && (p.size !== 'big') &&
      p.poundCooldown <= 0 && p.botJumpCooldown <= 0) {
    const block = match.solids.find(sol => sol.type === 'question' && !sol.used &&
      Math.abs(wrappedDx(match, sol.x + sol.w / 2, c.x)) < 26 &&
      Math.abs(feetY - sol.y) < 6);
    if (block) {
      st.poundBlock = 0.6;
      pressJump(0.22);
      setMove(0, false);
      return input;
    }
  }

  // --- Dodging ------------------------------------------------------
  // V12.7: dodge was guaranteed at high levels (dodge+0.18 > 1).
  const dodgeRoll = () => rand(match) < Math.min(0.96, skill.dodge + 0.12);
  // Expert: never trade contact with an invincible opponent - break
  // away (jump the gap if there is room) until the core runs out.
  // V10.1: core contact is lethal, so level 7+ must flee it too.
  if (expert && !apex && opponent.invincibleTimer > 0 && odist < 300 &&
      !p.groundPounding && p.poundHover <= 0) {
    // Level 7-9: jump OVER the core opponent instead of fleeing
    // forever (a parked invincible opponent must not block the route).
    setMove(Math.sign(odx) || 1, true);
    if (p.grounded && odist < 235 && p.botJumpCooldown <= 0) pressJump(0.3);
    return input;
  }
  if (apex && opponent.invincibleTimer > 0 && odist < 380 &&
      (odist < 240 || Math.sign(opponent.vx) === -Math.sign(odx)) &&
      !p.groundPounding && p.poundHover <= 0) {
    const fleeDir = odx > 0 ? -1 : 1;
    // Never flee straight into a pit/lava: jump it or hold ground.
    if (p.grounded && terrainHeightAt(match.course, c.x + fleeDir * 120) === Infinity &&
        p.botJumpCooldown <= 0) pressJump(0.3);
    setMove(fleeDir, true);
    if (p.grounded && odist < 210 && p.botJumpCooldown <= 0) pressJump(0.26);
    return input;
  }
  // Apex spends its post-respawn spawn-protection window (or a
  // post-hit invulnerability window) sprinting through danger
  // instead of dodging inside it. Attacking ends the protection,
  // so the sprint cannot turn into a protected free hit.
  if (skill.dodge > 0 && !p.groundPounding && p.poundHover <= 0 &&
      !(apex && (p.spawnProtectTimer > 0.35 || p.invulnTimer > 0.35))) {
    // Incoming projectiles: jump / sidestep / push-deflect / duck.
    for (const pr of match.projectiles) {
      if (pr.owner === p.index) continue;
      const pdx = wrappedDx(match, pr.x, c.x);
      const approaching = Math.sign(pr.vx) !== 0 && Math.sign(pdx) !== Math.sign(pr.vx);
      if (!approaching || Math.abs(pdx) > (apex ? 400 : 300)) continue;
      const tHit = Math.abs(pdx) / Math.max(120, Math.abs(pr.vx));
      const yAt = pr.y + (pr.vy || 0) * tHit + (pr.type === 'frost' ? 620 * tHit * tHit : 0);
      if (tHit > (apex ? 0.58 : 0.42) || Math.abs(yAt - c.y) > (apex ? 60 : 52)) continue;
      if (!dodgeRoll()) break;
      if (p.pushCooldown <= 0 && Math.abs(pdx) < (apex ? 128 : 100) && level >= 6 &&
          rand(match) < skill.combat) {
        setMove(Math.sign(pdx), false);
        input.push = true; input.pushPressed = true; input.push = true;
        return input;
      }
      if (pr.type === 'shuriken' && yAt < c.y - 16 && p.grounded && level >= 7) {
        setMove(0, false); input.sneak = true; // duck under it
        return input;
      }
      setMove(pdx > 0 ? -1 : 1, true);
      if (p.grounded && p.botJumpCooldown <= 0) pressJump(0.2);
      return input;
    }
    // Grenades about to explode: flee the radius, jump late.
    for (const g of match.grenades) {
      const gdx = wrappedDx(match, c.x, g.x);
      const gd = Math.hypot(gdx, c.y - g.y);
      if (g.fuse > (apex ? 0.85 : 0.62) || gd > (apex ? 225 : 185)) continue;
      // V10.1: own grenade explosion kills too - experts always flee it.
      if (!(expert && g.owner === p.index) && !dodgeRoll()) break;
      setMove(gdx >= 0 ? 1 : -1, true);
      if (p.grounded && g.fuse < 0.38 && p.botJumpCooldown <= 0) pressJump(0.24);
      return input;
    }
    // Opponent pounding / falling onto the bot: sidestep, push, or
    // jump the shockwave as they land.
    if (ody < -40 && Math.abs(odx) < (apex ? 190 : 150) &&
        (opponent.groundPounding || opponent.poundHover > 0 || opponent.vy > 300)) {
      if (dodgeRoll()) {
        if (p.pushCooldown <= 0 && Math.abs(odx) < 84 && opponent.vy > 180 &&
            level >= 5 && rand(match) < skill.combat) {
          setMove(Math.sign(odx) || 1, false);
          input.push = true; input.pushPressed = true; input.push = true;
          return input;
        }
        setMove(odx > 0 ? -1 : 1, true);
        if (p.grounded && opponent.groundPounding && ody > -230 &&
            p.botJumpCooldown <= 0) pressJump(0.2);
        return input;
      }
    }
    // Ghosts chase through walls and kill on contact, but freeze
    // while looked at. Jump OVER a ghost ahead (it stays frozen
    // while the bot faces it during the approach); outrun one behind.
    for (const e of match.enemies) {
      if (e.type !== 'ghost' || e.state === 'dead' || e.frozenTimer > 0) continue;
      const edx = wrappedDx(match, e.x + e.w / 2, c.x);
      const edy = (e.y + e.h / 2) - c.y;
      if (Math.abs(edx) > (expert ? 380 : 250) ||
          Math.abs(edy) > (expert ? 120 : 96)) continue;
      if (!dodgeRoll()) break;
      const travel = Math.sign(p.vx) || p.facing || 1;
      if (Math.sign(edx) === travel) {
        setMove(travel, true);
        if (p.grounded && p.botJumpCooldown <= 0 &&
            (Math.abs(edx) < (expert ? 330 : 215) ||
             (expert && Math.abs(p.vx) < 60))) {
          pressJump(0.3);
        } else if (expert && !p.grounded && Math.abs(edx) < 215 &&
            p.vy > -320 && !p.inWater) {
          // Flying into the ghost: pound, then cancel into a jump
          // over it on the next think (air-combat section). While
          // the pound is on cooldown, brake and land short instead.
          if (p.poundCooldown <= 0) {
            input.pound = true; input.poundPressed = true;
          } else if (Math.abs(edx) < 160) {
            setMove(-travel, true);
          }
        }
        return input;
      }
      if (Math.abs(edx) < 125) {
        setMove(-Math.sign(edx), true); // outrun it
        if (p.grounded && Math.abs(edx) < 72 && p.botJumpCooldown <= 0) {
          pressJump(0.24);
        }
        return input;
      }
    }
    // Ghosts close by (expert, V10.1): face it (freezes) and back
    // away / jump clear instead of letting it touch from behind.
    if (expert) {
      for (const e of match.enemies) {
        if (e.type !== 'ghost' || e.state === 'dead' || e.frozenTimer > 0) continue;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const edy = (e.y + e.h / 2) - c.y;
        if (Math.hypot(edx, edy) > 175) continue;
        // Move toward it while facing it (it freezes), jump over.
        setMove(Math.sign(edx) || 1, true);
        if (p.grounded && p.botJumpCooldown <= 0) pressJump(0.26);
        return input;
      }
    }
    // Swooping flyers ahead (expert): jump past / pound-cancel over
    // them instead of running under the swoop.
    if (expert) {
      for (const e of match.enemies) {
        if (e.type !== 'flyer' || e.state === 'dead' || e.frozenTimer > 0) continue;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const edy = (e.y + e.h / 2) - c.y;
        const travel = Math.sign(p.vx) || p.facing || 1;
        if (Math.sign(edx) !== travel || Math.abs(edx) > 300 ||
            edy < -185 || edy > 60) continue;
        if (p.grounded) continue;
        if (!dodgeRoll()) break;
        setMove(travel, true);
        if (Math.abs(edx) < 190 && p.vy > -380 && !p.inWater) {
          if (p.poundCooldown <= 0) {
            input.pound = true; input.poundPressed = true;
          } else if (Math.abs(edx) < 150) {
            setMove(-travel, true); // brake, land short of the flyer
          } else continue;
          return input;
        }
        continue;
      }
    }
    if (expert && !p.grounded && p.vy > -60 && !p.inWater) {
      for (const e of match.enemies) {
        if (e.type !== 'flyer' ||
            e.state === 'dead' || e.frozenTimer > 0 ||
            e.state === 'shell' || e.state === 'shellSlide') continue;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const travel = Math.sign(p.vx) || p.facing || 1;
        if (Math.sign(edx) !== travel || Math.abs(edx) > 200) continue;
        const drop = e.y - feetY;
        if (drop < -30 || drop > 125) continue;
        const tFall = p.vy > 60 ? drop / p.vy : 0.35;
        const predDx = edx - p.vx * tFall;
        if (p.vy > 120 && Math.abs(predDx) < 30) continue; // head stomp
        if (!dodgeRoll()) break;
        if (p.poundCooldown <= 0 && Math.abs(edx) < 185) {
          setMove(travel, true);
          input.pound = true; input.poundPressed = true;
        } else {
          setMove(-travel, true);
        }
        return input;
      }
    }
    // V10.1: a small expert bot with no layer dies to any side contact,
    // so jump ground enemies ahead early instead of running into them.
    if (expert && p.grounded && p.size !== 'big' && !p.ability &&
        p.botJumpCooldown <= 0) {
      const travel = Math.sign(p.vx) || p.facing || 1;
      const threat = match.enemies.some(e => {
        if (e.state === 'dead' || e.frozenTimer > 0 || e.state === 'shell') return false;
        if (!['walker', 'turtle', 'spiky'].includes(e.type) && e.state !== 'shellSlide') return false;
        const edx = wrappedDx(match, e.x + e.w / 2, c.x);
        const edy = (e.y + e.h / 2) - c.y;
        return Math.sign(edx) === travel && Math.abs(edx) > 55 &&
          Math.abs(edx) < 175 && Math.abs(edy) < 70;
      });
      if (threat) {
        setMove(travel, true);
        pressJump(0.3);
        return input;
      }
    }
    // Dangerous enemies at body height in front: jump over / retreat.
    for (const e of match.enemies) {
      if (e.state === 'dead' || e.frozenTimer > 0) continue;
      const edx = wrappedDx(match, e.x + e.w / 2, c.x);
      const edy = (e.y + e.h / 2) - c.y;
      const dangerous = e.type === 'spiky' || e.type === 'ghost' ||
        e.state === 'shellSlide' || (e.type === 'plant' && e.exposed > 0.4);
      if (!dangerous || Math.abs(edx) > 105 + Math.abs(p.vx) * 0.2 ||
          Math.abs(edy) > 66) continue;
      if (!dodgeRoll()) break;
      if (expert && !p.grounded && feetY > 180 &&
          terrainHeightAt(match.course, c.x) === Infinity) continue;
      const travel = Math.sign(p.vx) || p.facing || 1;
      if (expert && p.grounded && Math.sign(edx) === travel &&
          e.type !== 'plant' && e.state !== 'shellSlide' &&
          p.botJumpCooldown <= 0) {
        setMove(travel, true);
        pressJump(0.28);
        return input;
      }
      if (expert && !p.grounded && Math.sign(edx) === travel &&
          Math.abs(edx) < 170 && p.vy > -380 && p.poundCooldown <= 0 &&
          !p.inWater && e.type !== 'plant') {
        setMove(travel, true);
        input.pound = true; input.poundPressed = true;
        return input;
      }
      if (e.type === 'ghost' && level >= 6 && !p.grounded) {
        p.facing = Math.sign(edx) || p.facing; // face it: it freezes
        setMove(Math.sign(edx), true);
        return input;
      }
      setMove(edx > 0 ? -1 : 1, true);
      if (p.grounded && p.botJumpCooldown <= 0 &&
          (Math.abs(edx) > 52 || (expert && Math.abs(p.vx) < 60))) pressJump(0.26);
      return input;
    }
  }

  // --- Goal selection -------------------------------------------------
  const distTo = (x, y) => Math.hypot(wrappedDx(match, x, c.x), y - c.y);
  const vertPenalty = y => (y < c.y - 150 && skill.routing < 2 ? 520 : 0);
  let goal = null;
  // Distance weighs less for the main objective (Sprite) than for
  // detours, so a nearby ?-block never beats a far Sprite unless it
  // lies right on the way there (bonus below).
  const consider = (x, y, value, kind, distWeight = 1, extra = {}) => {
    const banKey = `${kind}:${Math.round(x / 48)},${Math.round(y / 48)}`;
    if (st.goalBan[banKey] > match.elapsed) return;
    const score = value - distTo(x, y) * distWeight - vertPenalty(y);
    if (!goal || score > goal.score) goal = { x, y, kind, score, banKey, ...extra };
  };
  // A platform/solid between the bot and a point above it makes the
  // point unreachable from below (item resting on a block, etc.).
  const obstructedAbove = (x, y) => {
    if (y > c.y - 70) return false;
    const spans = [...match.solids, ...match.course.platforms];
    return spans.some(sol => {
      const dx = wrappedDx(match, x, sol.x + sol.w / 2);
      return Math.abs(dx) < sol.w / 2 + 6 && sol.y > y && sol.y < c.y;
    });
  };
  const onWayBonus = (x, y, bonus) => {
    if (!match.star.active) return bonus * 0.4;
    const toStar = distTo(match.star.x, match.star.y);
    const via = distTo(x, y) +
      Math.hypot(wrappedDx(match, match.star.x, x), match.star.y - y);
    return via < toStar + (expert ? 60 : 190) ? bonus : 0;
  };
  if (st.forget <= 0) {
    for (const loose of match.looseStars) {
      if (loose.collectDelay > 0.25 && loose.owner === p.index) continue;
      consider(loose.x, loose.y, 1050, 'loose', 0.26);
    }
    if (match.star.active) {
      let value = 980;
      // Race awareness: if the opponent is clearly closer, a strong
      // bot may intercept them instead of running a lost race.
      if (level >= 7 && distTo(match.star.x, match.star.y) >
          Math.hypot(wrappedDx(match, match.star.x, oc.x), match.star.y - oc.y) +
            (apex ? 170 : 340)) {
        value -= apex ? 150 : 70;
      }
      if (apex) value += 40; // the Sprite race is the whole game
      // Apex intercept: if the opponent will clearly reach the Sprite
      // first, hunting them (steal on arrival) beats a lost race.
      if (apex && !isDamageImmune(opponent) && opponent.invincibleTimer <= 0) {
        const myD = distTo(match.star.x, match.star.y);
        const oppD = Math.hypot(wrappedDx(match, match.star.x, oc.x),
          match.star.y - oc.y);
        if (oppD + 260 < myD && odist < 950) {
          consider(oc.x + opponent.vx * 0.35, oc.y, 1250, 'opponent', 0.55);
        }
      }
      consider(match.star.x, match.star.y, value, 'star', 0.26);
    }
    for (const power of match.powerups) {
      const pd = distTo(power.x, power.y);
      if (expert && match.star.active && pd > 180 &&
          onWayBonus(power.x, power.y, 1) <= 0) continue;
      if (pd < 480 && !obstructedAbove(power.x, power.y)) {
        consider(power.x, power.y, 360, 'powerup', 0.8);
      }
    }
    const wantsItem = !p.storedItem || p.size !== 'big';
    if (wantsItem) {
      for (const s of match.solids) {
        if (s.type !== 'question' || s.used) continue;
        const d = distTo(s.x + s.w / 2, s.y + s.h / 2);
        // Only from below (jump-hit) or falling onto its top; a block
        // under the bot's platform is not a goal.
        const fromBelow = feetY > s.y + s.h - 12;
        const dropOnto = feetY < s.y - 80 &&
          Math.abs(wrappedDx(match, s.x + s.w / 2, c.x)) < 90;
        if (d < 140 + skill.greed * 220 && (fromBelow || dropOnto)) {
          const bx = s.x + s.w / 2;
          const bonus = onWayBonus(bx, s.y, 90);
          if (expert && match.star.active && bonus <= 0) continue;
          consider(bx, s.y + s.h + 60,
            190 + skill.greed * 120 + bonus,
            'block', 1.35, { blockY: s.y });
        }
      }
    }
    // Attack the opponent when close, advantaged, or they carry a
    // Sprite worth stealing; invincibility turns contact into a hit.
    if (odist < (apex ? 400 : 310) && !isDamageImmune(opponent) &&
        (opponent.score > 0 || p.invincibleTimer > 0 || opponent.stun > 0 ||
         opponent.slowTimer > 0 || !match.star.active || odist < 175)) {
      let value = 310 + skill.combat * 270 + (apex ? 130 : 0);
      if (opponent.score > 0) value += 170;
      if (opponent.stun > 0 || opponent.slowTimer > 0) value += 280;
      if (p.invincibleTimer > 0) value += 340;
      if (p.score >= match.options.starsToWin - 1) value -= 220; // protect the lead
      consider(oc.x, oc.y, value, 'opponent', 0.9);
    }
  }
  for (const coin of match.coins) {
    if (coin.taken) continue;
    const d = distTo(coin.x, coin.y);
    if (d < 150 + skill.greed * 300) {
      const bonus = onWayBonus(coin.x, coin.y, 90);
      if (expert && match.star.active && bonus <= 0) continue;
      consider(coin.x, coin.y, 210 + bonus, 'coin', 1.15);
    }
  }
  if (!goal) goal = { x: match.course.width / 2, y: 500, kind: 'wander', score: 0 };
  // Goal timeout: a detour goal (block/powerup/coin) that does not
  // get reached in a few seconds is banned for a while; the Sprite
  // itself is never banned.
  if (goal.banKey && goal.banKey === st.goalAgeKey) st.goalAge += thinkDt;
  else { st.goalAgeKey = goal.banKey || ''; st.goalAge = 0; }
  if (st.goalAge > (apex ? 4.5 : 5.5) && ['block', 'powerup', 'coin'].includes(goal.kind)) {
    st.goalBan[goal.banKey] = match.elapsed + 9;
    st.goalAge = 0; st.goalAgeKey = '';
    goal = match.star.active
      ? { x: match.star.x, y: match.star.y, kind: 'star', score: 0 }
      : { x: match.course.width / 2, y: 500, kind: 'wander', score: 0 };
  }
  st.goal = goal;
  const gdx = wrappedDx(match, goal.x, c.x);
  const gdy = goal.y - c.y;

  // --- Air combat: stomp / pound / pound-cancel -----------------------
  input.pound = false;
  if (!p.grounded && !p.inWater) {
    const heightAbove = (opponent.y) - feetY; // feet above opponent head
    if ((p.groundPounding || p.poundHover > 0) && level >= 7 &&
        Math.abs(odx) > (apex ? 88 : 105) && rand(match) < skill.combat) {
      // Pound will miss: cancel it with a jump (V9 cancel).
      input.jump = true; input.jumpPressed = true;
      p.botJumpRelease = 0.18;
      setMove(Math.sign(odx), true);
      return input;
    }
    if (p.poundHover <= 0 && !p.groundPounding && p.poundCooldown <= 0 &&
        heightAbove > 36 && heightAbove < 330 && p.vy > -170) {
      const fallTime = Math.sqrt(2 * Math.max(1, heightAbove) / 3000);
      const predDx = odx + opponent.vx * fallTime * skill.combat +
        (apex ? (rand(match) - 0.5) * 14 : noise() * 0.5); // V12.7: apex pound prediction no longer exact
      if (Math.abs(predDx) < 30 + skill.combat * 26 + (apex ? 10 : 0) &&
          !isDamageImmune(opponent) && rand(match) < skill.combat + 0.25) {
        input.pound = true; input.poundPressed = true;
        setMove(0, false);
        return input;
      }
      // Pound a stompable/spiky enemy directly below instead.
      if (level >= 6) {
        for (const e of match.enemies) {
          if (e.state === 'dead' || e.type === 'ghost' || e.type === 'lavaBubble') continue;
          const edx = wrappedDx(match, e.x + e.w / 2, c.x);
          const eHeight = e.y - feetY;
          if (Math.abs(edx) < 34 && eHeight > 50 && eHeight < 280) {
            input.pound = true; input.poundPressed = true;
            setMove(0, false);
            return input;
          }
        }
      }
    }
  }

  // --- Routing / movement ---------------------------------------------
  let moveTarget = { x: goal.x, y: goal.y };
  let waypoint = null;
  const goalAbove = goal.y + 30 < feetY - 125;
  const useGraph = skill.routing >= 2 && goalAbove &&
    ['star', 'loose', 'powerup', 'coin', 'wander'].includes(goal.kind);
  if (useGraph) {
    const key = `${goal.kind}:${Math.round(goal.x / 48)},${Math.round(goal.y / 48)}`;
    // Keep following a valid path; replanning every think makes the
    // bot flip-flop between routes. Replan on goal change, exhausted
    // path, waypoint timeout/ban, or when knocked far off the path.
    const curWp = st.path && st.path[st.wp];
    const staleUpper = expert && curWp && p.grounded &&
      (curWp.kind === 'platform' || curWp.kind === 'block') &&
      curWp.y < feetY - 210;
    if (staleUpper) {
      st.ban[`${Math.round(curWp.x / 48)},${Math.round(curWp.y / 48)}`] =
        match.elapsed + 8;
    }
    const offPath = staleUpper || (curWp &&
      Math.hypot(wrappedDx(match, curWp.x, c.x), curWp.y - feetY) >
        (curWp.kind === 'climbBottom' || curWp.kind === 'ropeTop' ? 1700 : 900));
    if (key !== st.goalKey || !st.path || st.wp >= st.path.length || offPath) {
      st.goalKey = key;
      st.path = botPlanPath(match, p, goal, st.ban, expert ? 2500 : 900, apex);
      st.wp = 0;
      st.wpTime = 0; st.wpAge = 0;
      st.replan = skill.routing >= 3 ? 0.7 : 1.5;
    }
    if (st.path && st.wp < st.path.length) {
      // Compression: if the path leads to a vine/rope entry and all
      // intermediate nodes are near the bot's level, run straight to
      // the entry instead of hopping every platform on the way.
      const entryIdx = st.path.findIndex((n, i) => i >= st.wp &&
        (n.kind === 'climbBottom' || n.kind === 'ropeTop'));
      if (!expert && entryIdx > st.wp && feetY > 180 &&
          st.path.slice(st.wp, entryIdx).every(n => n.y >= feetY - 175)) {
        st.wp = entryIdx;
      }
      // Expert safe compression: skip intermediate nodes only when
      // the straight run to the entry is sampled clear - continuous
      // non-hazard terrain near feet level and no solid/platform
      // side blocking the run. Unsafe stretches (pits, lava, walls)
      // keep following every node, which is what fixed the stalls;
      // clear stretches stay fast, which is what outruns ghosts.
      if (expert && entryIdx > st.wp && feetY > 180 &&
          st.path.slice(st.wp, entryIdx).every(n => n.y >= feetY - 175)) {
        const entry = st.path[entryIdx];
        const dxEntry = wrappedDx(match, entry.x, c.x);
        let clear = Math.abs(dxEntry) < 1900;
        if (clear) {
          const dirE = Math.sign(dxEntry) || 1;
          for (let d = 48; d < Math.abs(dxEntry) && clear; d += 48) {
            const sx = c.x + dirE * d;
            const ty = terrainHeightAt(match.course, sx);
            if (ty === Infinity || hazardAt(match.course, sx) ||
                ty < feetY - 70 || ty > feetY + 170) clear = false;
          }
          if (clear) {
            clear = !match.solids.some(sol => {
              const sdx = wrappedDx(match, sol.x + sol.w / 2, c.x);
              return Math.sign(sdx) === dirE &&
                Math.abs(sdx) < Math.abs(dxEntry) &&
                sol.y < feetY - 10 && sol.y + sol.h > feetY - 76;
            }) && !match.course.platforms.some(plat => {
              const pdx = wrappedDx(match, plat.x + plat.w / 2, c.x);
              return Math.sign(pdx) === dirE &&
                Math.abs(pdx) < Math.abs(dxEntry) - plat.w / 2 &&
                plat.y < feetY - 10 && plat.y + plat.h > feetY - 76 &&
                plat.y > 180;
            });
          }
        }
        if (clear) st.wp = entryIdx;
      }
      waypoint = st.path[st.wp];
      // Entry waypoints are done once the bot is climbing or already
      // above them (climb dismount): advance instead of waiting at
      // the top for a bottom waypoint that will never be "reached".
      while (waypoint && (waypoint.kind === 'climbBottom' ||
             waypoint.kind === 'ropeTop') &&
             (p.climbing || feetY < waypoint.y - 380)) {
        st.wp += 1; st.wpTime = 0; st.wpBest = undefined;
        waypoint = st.path[st.wp] || null;
      }
      if (!waypoint) {
        moveTarget = { x: goal.x, y: goal.y };
      } else {
      const wdx = wrappedDx(match, waypoint.x, c.x);
      const nextWp = st.path[st.wp + 1];
      const passed = expert && nextWp &&
        waypoint.kind !== 'climbBottom' && waypoint.kind !== 'ropeTop' &&
        Math.abs(wdx) < 115 &&
        (Math.abs(waypoint.y - feetY) < 95 || waypoint.y > feetY - 40) &&
        Math.sign(wdx) !== 0 &&
        Math.sign(wrappedDx(match, nextWp.x, c.x)) === -Math.sign(wdx);
      const reached = (Math.abs(wdx) < (expert ? 64 : 36) &&
        Math.abs(waypoint.y - feetY) < (expert ? 72 : 54) &&
        waypoint.kind !== 'climbBottom' && waypoint.kind !== 'ropeTop') || passed;
      // Progress-based timeout: travelling far to an entry is not
      // being stuck. Only a close waypoint without progress, or a
      // long stretch without getting closer, counts as stuck.
      const wpDist = Math.hypot(wdx, waypoint.y - feetY);
      if (st.wpBest === undefined || wpDist < st.wpBest - 26) {
        st.wpBest = wpDist; st.wpTime = 0;
      } else st.wpTime += thinkDt;
      const wpTimeout = skill.routing >= 3 ? 2.4 : 3.6;
      st.wpAge += thinkDt;
      if (reached) {
        st.wp += 1; st.wpTime = 0; st.wpAge = 0; st.wpBest = undefined;
        waypoint = st.path[st.wp] || null;
      } else if ((st.wpTime > wpTimeout && (wpDist < 430 || st.wpTime > 7)) ||
          (expert && st.wpAge > 7)) {
        // Expert age cap: oscillating in a local trap keeps making
        // small "progress" toward a far entry and reset wpTime, so a
        // waypoint that is not reached in 7s is banned and replanned.
        if (skill.routing >= 3) {
          st.ban[`${Math.round(waypoint.x / 48)},${Math.round(waypoint.y / 48)}`] =
            match.elapsed + (expert ? 8 : 5);
        }
        st.path = null; st.replan = 0; st.wpTime = 0; st.wpAge = 0;
        st.wpBest = undefined;
        waypoint = null;
      }
      if (waypoint) moveTarget = { x: waypoint.x, y: waypoint.y - 30 };
      }
    }
  } else if (!goalAbove) {
    st.path = null; st.goalKey = ''; // stale path must not steer later
  }
  if (skill.routing === 1 && goalAbove) {
    // Low routing: climb only when a vine/rope entry is already close.
    let entry = null, entryD = Infinity;
    for (const t of climbTargets(match)) {
      const d = Math.abs(wrappedDx(match, t.x, c.x));
      if (d < entryD && c.y > t.topY - 40 && c.y < t.bottomY + 90) { entry = t; entryD = d; }
    }
    if (entry && entryD < 130) moveTarget = { x: entry.x, y: entry.bottomY - 30, climb: entry };
  }

  const tdx = wrappedDx(match, moveTarget.x, c.x);
  const dead = apex ? 9 : 16;
  let dir = tdx < -dead ? -1 : tdx > dead ? 1 : 0;
  if (st.wrongTime > 0) dir = st.wrongDir;
  if (st.reverseTime > 0 && dir !== 0) dir = -dir;
  // Falling over a pit/lava: steer to the nearest solid edge and
  // wall-jump out instead of dropping in.
  if (!p.grounded && p.vy > 120 &&
      terrainHeightAt(match.course, c.x) === Infinity) {
    const leftSafe = terrainHeightAt(match.course, c.x - 175) !== Infinity;
    const rightSafe = terrainHeightAt(match.course, c.x + 175) !== Infinity;
    if (leftSafe !== rightSafe) dir = rightSafe ? 1 : -1;
    else if (leftSafe && rightSafe) dir = Math.sign(p.vx) || dir;
  }
  // Airborne over an enemy: steer onto its head (stomp) instead of
  // landing beside it, which is lethal in small form.
  if (!p.grounded && p.vy > -60 && level >= 4) {
    for (const e of match.enemies) {
      if (e.state === 'dead' || e.frozenTimer > 0 || e.type === 'ghost' ||
          e.type === 'lavaBubble' || e.type === 'spiky' || e.type === 'plant') continue;
      const edx = wrappedDx(match, e.x + e.w / 2, c.x);
      const eHeight = e.y - feetY;
      if (Math.abs(edx) < 105 && eHeight > -16 && eHeight < 150) {
        // V11: stomping ends spawn protection. With a dangerous
        // enemy (ghost/spiky/sliding shell) nearby that trade is
        // lethal, so an expert bot steers past instead of onto
        // the head; otherwise clearing the enemy stays worth it.
        const dangerNear = expert && p.spawnProtectTimer > 0.35 &&
          match.enemies.some(o => o.state !== 'dead' &&
            (o.type === 'ghost' || o.type === 'spiky' ||
             o.state === 'shellSlide') &&
            Math.abs(wrappedDx(match, o.x + o.w / 2, c.x)) < 420 &&
            Math.abs((o.y + o.h / 2) - c.y) < 220);
        dir = dangerNear
          ? (Math.sign(p.vx) || p.facing || 1)
          : edx < -10 ? -1 : edx > 10 ? 1 : 0;
        break;
      }
    }
  }
  // Apex air control: falling near the opponent, steer onto their
  // head (predicted) instead of landing beside them.
  if (apex && !p.grounded && p.vy > -140 && !p.inWater &&
      !isDamageImmune(opponent) && opponent.invincibleTimer <= 0) {
    const heightAbove = opponent.y - feetY;
    if (heightAbove > -10 && heightAbove < 300 && Math.abs(odx) < 240) {
      const tFall = Math.sqrt(2 * Math.max(1, heightAbove) / 3000);
      const predDx = odx + opponent.vx * tFall - p.vx * tFall * 0.55;
      dir = predDx < -12 ? -1 : predDx > 12 ? 1 : 0;
    }
  }
  // Brake over a close goal so the bot drops onto it instead of
  // overshooting (precision grows with level).
  if (!p.grounded && Math.abs(gdx) < 44 && Math.abs(gdy) < 130 && level >= 5) {
    dir = Math.abs(p.vx) > 130 ? -Math.sign(p.vx) : 0;
  }
  // Goal far below but almost straight under the bot: walk to the
  // platform edge and drop (prefer the side with safe ground below).
  if (p.grounded && gdy > 130 && Math.abs(gdx) < 74 && !waypoint) {
    const safe = side => terrainHeightAt(match.course, c.x + side * 135) !== Infinity;
    const pref = Math.sign(gdx) || p.facing || 1;
    dir = safe(pref) ? pref : (safe(-pref) ? -pref : pref);
  }
  if (expert && p.grounded && waypoint && waypoint.y > feetY + 130 &&
      Math.abs(wrappedDx(match, waypoint.x, c.x)) < 90) {
    const safe = side => terrainHeightAt(match.course, c.x + side * 135) !== Infinity;
    const nextWp = st.path && st.path[st.wp + 1];
    const pref = Math.sign(nextWp ? wrappedDx(match, nextWp.x, c.x) : gdx) ||
      p.facing || 1;
    dir = safe(pref) ? pref : (safe(-pref) ? -pref : pref);
  }
  const farGoal = Math.abs(gdx) > 240 || Math.abs(tdx) > 240;
  // Precision on platform chains: no full run speed for a close,
  // elevated waypoint (overshoot / ice slide off the edge).
  const preciseWp = waypoint && Math.abs(tdx) < 350 * moveOf(p).speed * moveOf(p).air &&
    waypoint.y < feetY - 30; // V12.2 fast profiles overshoot sooner
  setMove(dir, (farGoal || level >= 7) && !preciseWp);
  input.action = false; input.push = false; input.item = false;

  let suppressJump = false;
  // Climb entry handling (waypoint or low-routing entry).
  const climbEntry = moveTarget.climb ||
    (waypoint && waypoint.kind === 'climbBottom' ? waypoint : null) ||
    // Knocked off a vine: waypoint is already the climb top, but the
    // bot is far below it — grab the vine again from here.
    (waypoint && waypoint.kind === 'climbTop' && feetY > waypoint.y + 200
      ? waypoint : null);
  if (climbEntry) {
    const cdx = wrappedDx(match, climbEntry.x, c.x);
    // Expert: only the final approach is walked; a distant entry is
    // run to (the override used to cap the whole route at walk speed).
    setMove(cdx < -14 ? -1 : cdx > 14 ? 1 : 0,
      expert && Math.abs(cdx) > 170);
    if (Math.abs(cdx) <= 32) {
      input.up = true;
      if (p.grounded && climbEntry.y !== undefined &&
          climbEntry.y < feetY - 46 && p.botJumpCooldown <= 0) pressJump(0.22);
    }
  }
  // Rope-arrow waypoint: hit the block from below, then climb the rope.
  if (waypoint && waypoint.kind === 'ropeTop') {
    const block = match.solids.find(s => s.type === 'ropeArrow' &&
      Math.abs(wrappedDx(match, s.x + s.w / 2, waypoint.x)) < 30 &&
      Math.abs(s.y - waypoint.y) < 30);
    const rope = (match.ropes || []).find(r =>
      Math.abs(wrappedDx(match, r.x, waypoint.x)) < 30);
    const ropeDx = wrappedDx(match, waypoint.x, c.x);
    if (expert && Math.abs(ropeDx) > 190) {
      setMove(ropeDx < 0 ? -1 : 1, true);
    } else if (rope) {
      const rdx = wrappedDx(match, rope.x, c.x);
      input.up = true;
      if (Math.abs(feetY - waypoint.y) < 26) {
        // Standing on the block top: jump and grab the rope.
        setMove(rdx < -14 ? -1 : rdx > 14 ? 1 : 0, false);
        if (p.grounded && p.botJumpCooldown <= 0) pressJump(0.26);
      } else if (feetY > waypoint.y + 40) {
        // Below the block: grabbing from directly underneath is
        // impossible (the head bonks the block), so jump up beside
        // the block and grab the rope in mid-air. Expert picks the
        // side without a ceiling over the jump (a block row beside
        // the rope block otherwise bonks every attempt).
        let side = rdx > 0 ? -1 : 1;
        if (expert) {
          const clear = sd => {
            const sx = rope.x + sd * 42;
            return !match.solids.some(sol =>
              Math.abs(wrappedDx(match, sx, sol.x + sol.w / 2)) < sol.w / 2 + 16 &&
              sol.y + sol.h < feetY - 8 && sol.y > feetY - 280);
          };
          if (!clear(side) && clear(-side)) side = -side;
        }
        const sideX = rope.x + side * 42;
        const sdx = wrappedDx(match, sideX, c.x);
        if (p.grounded) {
          setMove(sdx < -12 ? -1 : sdx > 12 ? 1 : 0, false);
          if (Math.abs(sdx) <= 26 && p.botJumpCooldown <= 0) pressJump(0.3);
        } else if (p.y < waypoint.y + 8) {
          // Head above the block top: steer in and grab the rope.
          setMove(rdx < -8 ? -1 : rdx > 8 ? 1 : 0, false);
        } else {
          // Still rising beside the block: steering in now would
          // side-collide with the block and kill the jump.
          setMove(0, false);
        }
      } else {
        setMove(rdx < -14 ? -1 : rdx > 14 ? 1 : 0, false);
      }
      if (feetY < waypoint.y - 190) { st.wp += 1; st.wpTime = 0; }
    } else if (block && !block.used && expert) {
      const bdx = wrappedDx(match, block.x + block.w / 2, c.x);
      if (feetY <= block.y + block.h + 34 && Math.abs(bdx) > 70) {
        // Beside the block at its level (e.g. on a contiguous block
        // row): walk across to the block top first. Stepping away
        // toward a platform only loops back here.
        setMove(bdx < 0 ? -1 : 1, false);
        input.jump = false;
        suppressJump = true;
      } else if (feetY <= block.y + block.h + 34) {
        // On the block: step off the side without a contiguous
        // solid at block level (that drop lands under the block),
        // otherwise toward the higher support beside it.
        const supportY = side => {
          const sx = block.x + block.w / 2 + side * 78;
          let best = terrainHeightAt(match.course, sx);
          for (const plat of match.course.platforms) {
            if (Math.abs(wrappedDx(match, sx, plat.x + plat.w / 2)) < plat.w / 2 &&
                plat.y > block.y && plat.y < best) best = plat.y;
          }
          return best;
        };
        const contiguous = side => match.solids.some(sol => sol !== block &&
          Math.abs(wrappedDx(match, sol.x + sol.w / 2,
            block.x + block.w / 2 + side * 48)) < 30 &&
          Math.abs(sol.y - block.y) < 30);
        let side = supportY(-1) <= supportY(1) ? -1 : 1;
        if (contiguous(side) && !contiguous(-side)) side = -side;
        setMove(side, false);
        input.jump = false;
        suppressJump = true;
      } else if ((feetY < block.y + block.h + 78 ||
          p.y < block.y + block.h + 44) && Math.abs(bdx) > 26) {
        setMove(bdx < 0 ? -1 : 1, false);
        input.sneak = true;
        suppressJump = true;
      } else if (Math.abs(bdx) > 24) {
        setMove(bdx < 0 ? -1 : 1, Math.abs(bdx) > 230);
        if (Math.abs(bdx) < 190) suppressJump = true;
      } else {
        // Aligned under the block: brake, then a vertical jump-hit.
        setMove(p.vx > 95 ? -1 : p.vx < -95 ? 1 : 0, false);
        suppressJump = true;
        if (p.grounded && Math.abs(p.vx) <= 135 &&
            feetY > block.y + block.h + 54 && p.botJumpCooldown <= 0) {
          pressJump(0.3);
        }
      }
    } else if (block && !block.used) {
      const bdx = wrappedDx(match, block.x + block.w / 2, c.x);
      if (feetY <= block.y + block.h + 34) {
        // Standing on / level with the block: the arrow must be hit
        // from below, so step off sideways and drop under it first.
        const away = bdx > 6 ? -1 : bdx < -6 ? 1 : (p.facing || 1);
        setMove(away, false);
        input.jump = false;
        suppressJump = true;
      } else if (feetY < block.y + block.h + 78 && Math.abs(bdx) > 26) {
        // Beside the block on a platform with low clearance: sneak
        // under the block (crouched height fits), then jump-hit it.
        setMove(bdx < 0 ? -1 : 1, false);
        input.sneak = true;
        suppressJump = true;
      } else {
        setMove(bdx < -16 ? -1 : bdx > 16 ? 1 : 0, Math.abs(bdx) > 200);
        if (p.grounded && Math.abs(bdx) <= 30 && p.botJumpCooldown <= 0) {
          pressJump(0.3);
        }
      }
    } else {
      // Arrow flying / block used: wait under the rope line, hold up.
      const bdx = wrappedDx(match, waypoint.x, c.x);
      setMove(bdx < -14 ? -1 : bdx > 14 ? 1 : 0, false);
      input.up = true;
      if (p.grounded && Math.abs(bdx) <= 30 && p.botJumpCooldown <= 0) pressJump(0.26);
    }
  }

  // --- Jump triggers ----------------------------------------------------
  const grounded = p.grounded;
  // Expert: falling beside a platform/pipe side on the lower tier
  // with safe ground below, a wall jump only throws the bot back
  // where it came from (platform-edge loop). Drop past the side and
  // continue on the ground instead. Over a pit/lava, or on the upper
  // tier where the wall jump is the way up, it still fires.
  const dropInstead = expert && !grounded && p.vy > 40 && feetY > 180 &&
    terrainHeightAt(match.course, c.x) !== Infinity &&
    !hazardAt(match.course, c.x) &&
    !(waypoint && waypoint.y < feetY - 190 &&
      Math.abs(wrappedDx(match, waypoint.x, c.x)) < 220);
  if (p.inWater && p.botJumpCooldown <= 0) {
    pressJump(0.14);
  } else if (!grounded && p.wallTimer > 0 && p.wallDir !== 0 && level >= 4 &&
      !dropInstead &&
      (goalAbove || waypoint || (expert && feetY < 180) ||
       terrainHeightAt(match.course, c.x) === Infinity) &&
      p.botJumpCooldown <= 0) {
    // Wall jump: out of pits, up walls toward the goal.
    setMove(-p.wallDir, true);
    pressJump(0.24);
  } else if (grounded && p.botJumpCooldown <= 0 && !suppressJump &&
      (dir !== 0 || goal.kind === 'block' ||
       (gdy < -84 && Math.abs(gdx) < 185) ||
       (expert && waypoint && waypoint.y < feetY - 46 &&
        Math.abs(wrappedDx(match, waypoint.x, c.x)) < 110))) {
    const look = 52 + Math.abs(p.vx) * 0.13 + noise() * 0.6;
    const groundAhead = terrainHeightAt(match.course, c.x + dir * look);
    const pitAhead = groundAhead === Infinity &&
      (goal.y > c.y - 170 || (expert && feetY > 180));
    const wallAhead = match.solids.some(s =>
      Math.abs(wrappedDx(match, s.x + s.w / 2, c.x) - dir * (s.w / 2 + 36)) < 28 &&
      feetY > s.y + 18 && p.y < s.y + s.h - 6);
    const platWall = match.course.platforms.some(plat =>
      Math.abs(wrappedDx(match, plat.x + plat.w / 2, c.x) - dir * (plat.w / 2 + 36)) < 40 &&
      ((feetY > plat.y + 20 && p.y < plat.y + plat.h) ||
       // Expert: a platform side the jump arc would hit (bottom within
       // jump rise above the head, top above the feet) also counts,
       // while the bot is still approaching it from the side.
       (expert && plat.y < feetY - 24 && plat.y + plat.h > p.y - 175 &&
        wrappedDx(match, c.x, plat.x + plat.w / 2) * dir < -plat.w / 2 + 12)));
    const enemyLook = 105 + Math.abs(p.vx) * 0.24 + skill.combat * 36;
    const enemyAhead = match.enemies.some(e =>
      e.state !== 'dead' && e.frozenTimer <= 0 &&
      (e.type !== 'plant' || e.exposed > 0.35) &&
      wrappedDx(match, e.x + e.w / 2, c.x) * dir > 30 &&
      wrappedDx(match, e.x + e.w / 2, c.x) * dir < enemyLook &&
      Math.abs((e.y + e.h / 2) - c.y) < (expert ? 102 : 72));
    // Sequence waypoints (rope block / vine entry) handle their own
    // jumping; a generic jump here would stop the bot dropping under
    // the rope block to hit it from below.
    const wpAbove = waypoint && waypoint.y < feetY - 46 &&
      waypoint.kind !== 'ropeTop' && waypoint.kind !== 'climbBottom' &&
      Math.abs(wrappedDx(match, waypoint.x, c.x)) < 255;
    const goalAboveClose = gdy < -84 && Math.abs(gdx) < 185 && !waypoint;
    let blockJump = goal.kind === 'block' && Math.abs(gdx) < 36 &&
      goal.blockY !== undefined && feetY > goal.blockY + 52;
    if (apex && blockJump && odist > 300) {
      const block = match.solids.find(sol => sol.type === 'question' &&
        !sol.used && Math.abs(sol.y - goal.blockY) < 4 &&
        Math.abs(wrappedDx(match, sol.x + sol.w / 2, goal.x)) < 40);
      if (block) {
        const wanted = ['potion','shuriken','glider',
          ...(p.size !== 'big' || (p.tankHits || 0) < 5 ? ['can'] : [])];
        const pool = roulettePool(match);
        const rate = match.options.rouletteRate || 7;
        // Head reaches the block bottom almost immediately (gap is
        // small); predict the shown item at that moment.
        const gap = Math.max(4, p.y - (block.y + block.h));
        const tHit = Math.min(0.3, gap / 760);
        const idx = Math.floor(((match.elapsed + tHit) * rate +
          block.phase * pool.length)) % pool.length;
        const shown = pool[(idx + pool.length) % pool.length];
        // V12.7: roulette timing is strong but not frame-exact.
        if (!wanted.includes(shown) && rand(match) < 0.85) blockJump = false; // wait a beat
      }
    }
    // Chain jumps build speed only on clear flat ground: never on
    // ice, never toward a pit/enemy/wall (that is how bots die).
    const clearAhead = !match.course.ice &&
      terrainHeightAt(match.course, c.x + dir * 210) !== Infinity &&
      terrainHeightAt(match.course, c.x + dir * 390) !== Infinity &&
      !match.enemies.some(e => e.state !== 'dead' &&
        wrappedDx(match, e.x + e.w / 2, c.x) * dir > 0 &&
        wrappedDx(match, e.x + e.w / 2, c.x) * dir < 400 &&
        Math.abs((e.y + e.h / 2) - c.y) < 90);
    const chainJump = level >= 8 && !(expert && feetY < 180) &&
      (p.chainTimer > 0 || (apex && feetY > 420 && Math.abs(p.vx) > 390)) &&
      Math.abs(p.vx) > (apex ? 295 : 320) &&
      Math.abs(gdx) > (apex ? 430 : 620) && !pitAhead && clearAhead && !wallAhead;
    // On an elevated platform/block with no support ahead at feet
    // level: jump the gap instead of running off the edge.
    let edgeJump = false;
    if (terrainHeightAt(match.course, c.x) > feetY + 70) {
      const aheadX = c.x + dir * (58 + Math.abs(p.vx) * 0.1);
      const support = match.course.platforms.some(plat =>
        Math.abs(plat.y - feetY) < 64 &&
        wrappedDx(match, aheadX, plat.x + plat.w / 2) > -plat.w / 2 &&
        wrappedDx(match, aheadX, plat.x + plat.w / 2) < plat.w / 2) ||
        match.solids.some(sol => Math.abs(sol.y - feetY) < 64 &&
          Math.abs(wrappedDx(match, aheadX, sol.x + sol.w / 2)) < sol.w / 2);
      // Only chain-jump on the upper tier / toward a platform
      // waypoint; on a lower platform heading for a far entry the
      // bot should drop to the ground and run instead. Expert also
      // jumps when the entry waypoint is at/above feet level or the
      // ground ahead is a pit: running off the edge there means
      // falling beside the next platform (wall-jump loop) or into
      // the pit, while a jump clears the gap / lands on it.
      edgeJump = !support && (feetY < 180 ||
        (waypoint && ['platform', 'block', 'climbTop'].includes(waypoint.kind)) ||
        (expert && dir !== 0 &&
          ((waypoint && waypoint.y <= feetY + 70) ||
           terrainHeightAt(match.course, aheadX) === Infinity)));
    }
    const stompJump = goal.kind === 'opponent' && Math.abs(odx) > 52 &&
      Math.abs(odx) < (apex ? 185 : 150) && Math.abs(ody) < (apex ? 95 : 80) &&
      opponent.grounded &&
      rand(match) < skill.combat + 0.3;
    if (pitAhead || wallAhead || platWall || enemyAhead || wpAbove ||
        goalAboveClose || blockJump || chainJump || stompJump || edgeJump) {
      // A platform over a pit: a full jump bonks its underside and
      // drops the bot in the pit/lava. Short-hop under it instead.
      const overheadPlat = match.course.platforms.find(plat =>
        plat.y + plat.h < p.y && plat.y + plat.h > p.y - 190 &&
        Math.abs(wrappedDx(match, c.x + dir * 130, plat.x + plat.w / 2)) < plat.w / 2 + 30);
      // Platform over the pit and bot not under it yet: full jump
      // onto the platform (stepping stone). Already under it:
      // short-hop across underneath.
      const underPlat = overheadPlat &&
        Math.abs(wrappedDx(match, c.x, overheadPlat.x + overheadPlat.w / 2)) <
          overheadPlat.w / 2;
      const hold = pitAhead && overheadPlat && underPlat && !expert ? 0.1
        : pitAhead && overheadPlat ? 0.3
        : enemyAhead && !pitAhead ? 0.17 + skill.combat * 0.1
        : 0.24 + rand(match) * 0.1;
      pressJump(hold);
    }
  } else if (!grounded && level >= 8 && !match.course.ice &&
      p.vy > (apex ? 430 : 520) &&
      Math.abs(gdx) > (apex ? 400 : 660) && p.botJumpCooldown <= 0) {
    // Buffered chain jump just before landing keeps built-up speed.
    const gy = terrainHeightAt(match.course, c.x + p.vx * 0.09);
    if (gy !== Infinity && gy - feetY > 0 && gy - feetY < 78) pressJump(0.26);
  }
  // Stuck detection: jump, then briefly reverse / replan.
  if (grounded && dir !== 0 && Math.abs(p.vx) < 38 && !climbEntry && !suppressJump) {
    st.stuckTime += thinkDt;
    if (st.stuckTime > 0.45 && p.botJumpCooldown <= 0) {
      pressJump(0.26);
      st.stuckTime = 0;
      if (level >= 5) { st.reverseTime = 0.32; st.path = null; st.replan = 0; }
    }
  } else st.stuckTime = Math.max(0, st.stuckTime - thinkDt * 2);

  // No-progress watchdog: whatever the cause (unreachable waypoint,
  // platform edge, bonking a ceiling), a bot that has barely moved
  // for a while jumps, reverses briefly and replans. Stronger bots
  // notice sooner. This is the anti-hang guarantee.
  if (st.watchX === null || Math.hypot(wrappedDx(match, c.x, st.watchX), c.y - st.watchY) > 64) {
    st.watchX = c.x; st.watchY = c.y; st.watchTime = 0;
  } else {
    st.watchTime += thinkDt;
    const limit = 2.7 - skill.combat * 1.3;
    if (st.watchTime > limit && p.grounded) {
      st.watchTime = 0; st.watchX = c.x; st.watchY = c.y;
      st.reverseTime = 0.45;
      if (expert && waypoint) {
        st.ban[`${Math.round(waypoint.x / 48)},${Math.round(waypoint.y / 48)}`] =
          match.elapsed + 8;
      }
      st.path = null; st.replan = 0; st.wpAge = 0; st.wpBest = undefined;
      if (p.botJumpCooldown <= 0) pressJump(0.28);
    }
  }

  // --- Push (offensive) -------------------------------------------------
  if (p.pushCooldown <= 0 && Math.sign(odx) === p.facing &&
      Math.abs(odx) > 16 && Math.abs(odx) < (apex ? 96 : 84) &&
      Math.abs(ody) < (apex ? 84 : 72) &&
      rand(match) < skill.combat) {
    input.push = true; input.pushPressed = true; input.push = true;
  }

  // V13.2 Gegner-Abwehr: Gegner haben 1 HP - Bot puncht sie weg,
  // statt seitlich reinzulaufen und zu sterben (Training zeigte
  // ~9 Tode/Match-Minute, groesstenteils Gegnerkontakt).
  if (!input.push && p.pushCooldown <= 0 && p.grounded) {
    for (const e of match.enemies) {
      if (e.state === 'dead' || (e.type === 'plant' && e.exposed <= 0.1)) continue;
      const edx = wrappedDx(match, e.x + e.w / 2, c.x);
      const edy = (e.y + e.h / 2) - c.y;
      if (Math.sign(edx) === p.facing && Math.abs(edx) > 14 && Math.abs(edx) < 88 &&
          Math.abs(edy) < 66 && rand(match) < 0.35 + skill.combat * 0.65) {
        input.push = true; input.pushPressed = true;
        break;
      }
    }
  }

  // --- Ability throws (led by skill, aim noise by level) ----------------
  const sigB = signatureItemFor(p.character);
  if (expert && p.actionCooldown <= 0 && (p.signatureCooldown || 0) <= 0 && st.throwCd <= 0 &&
      (sigB === 'frost' || sigB === 'shuriken')) {
    const travel = Math.sign(p.vx) || p.facing || 1;
    for (const e of match.enemies) {
      if (!['ghost', 'flyer', 'spiky'].includes(e.type) ||
          e.state === 'dead' || e.frozenTimer > 0) continue;
      if (sigB === 'shuriken' && e.type === 'ghost') continue;
      const edx = wrappedDx(match, e.x + e.w / 2, c.x);
      const edy = (e.y + e.h / 2) - c.y;
      if (Math.sign(edx) !== travel || Math.abs(edx) < 130 ||
          Math.abs(edx) > 430 || edy < -150 || edy > 95) continue;
      setMove(travel, false);
      input.action = true; input.actionPressed = true;
      st.throwCd = 0.55;
      break;
    }
  }
  if (p.actionCooldown <= 0 && (p.signatureCooldown || 0) <= 0 && st.throwCd <= 0 && !isDamageImmune(opponent)) {
    const lead = 0.3 + skill.itemSkill * 0.7;
    const throwAt = () => {
      if (rand(match) > 0.3 + skill.itemSkill * 0.65) { st.throwCd = 0.5; return; }
      setMove(Math.sign(odx) || p.facing, false);
      input.action = true; input.actionPressed = true;
      st.throwCd = apex ? 0.12 + rand(match) * 0.08 // V12.7: no instant re-throw
        : (1 - skill.itemSkill) * 0.8 + rand(match) * 0.15;
    };
    if (sigB === 'grenade' && odist > 185 && odist < (apex ? 640 : 570) && Math.abs(ody) < 205) {
      const flight = 0.85;
      const predDx = odx + opponent.vx * flight * lead + noise();
      if (Math.sign(predDx) === Math.sign(odx) &&
          Math.abs(predDx) > 150 && Math.abs(predDx) < 610) throwAt();
    } else if (sigB === 'shuriken' && odist < (apex ? 740 : 660)) {
      const tHit = Math.abs(odx) / 825;
      const predDy = ody + opponent.vy * tHit * lead + noise() * 0.6;
      if (Math.abs(predDy) < 40 + (1 - skill.itemSkill) * 46) throwAt();
      else if (level >= 7 && ody < -68 && ody > -185 && p.grounded &&
          Math.abs(odx) < 430 && p.botJumpCooldown <= 0) {
        pressJump(0.2); // jump to line the throw up with their height
        st.pendingThrow = 0.34;
      }
    } else if (sigB === 'frost' && odist > 140 && odist < (apex ? 600 : 530) && Math.abs(ody) < 165) {
      const predDx = odx + opponent.vx * 0.7 * lead + noise();
      if (Math.sign(predDx) === Math.sign(odx)) throwAt();
    }
    if (st.pendingThrow > 0 && sigB === 'shuriken' &&
        Math.abs(ody) < 62 && odist < 660) {
      st.pendingThrow = 0;
      throwAt();
    }
  }

  // V12.2 generic signatures: projectile chars throw in range, Leon
  // chains at 3 lengths, Mori launches nuke from far + steers, Bruno/
  // BOLT/Emil/Nina use shield/core/smoke/turbo under threat.
  if (p.actionCooldown <= 0 && (p.signatureCooldown || 0) <= 0 && st.throwCd <= 0 &&
      !isDamageImmune(opponent)) {
    const threatB = odist < 300 || match.projectiles.some(pr => pr.owner !== p.index &&
      Math.abs(wrappedDx(match, pr.x, c.x)) < 260);
    let useSig = false;
    if (['lasso','leafarrow','cannon','katana','axe','hack'].includes(sigB))
      useSig = odist > 120 && odist < (apex ? 640 : 540) && Math.abs(ody) < 150 &&
        rand(match) < skill.itemSkill + 0.3;
    else if (sigB === 'chain')
      useSig = odist < 6 * CHAR_LENGTH && odist > 60; // V12.7 Auto-Aim nächster Spieler
    else if (sigB === 'nuke')
      useSig = odist > 680 && p.grounded && match.elapsed > 6 && rand(match) < skill.itemSkill * 0.5;
    else if (sigB === 'shield') useSig = threatB && p.shieldTimer <= 0;
    else if (sigB === 'core') useSig = odist < 380 && p.invincibleTimer <= 0;
    else if (sigB === 'smoke') useSig = odist < 210 && (p.score > 0 || level >= 6);
    else if (sigB === 'turbo') useSig = Math.abs(odx) > 260 && Math.abs(ody) < 120 &&
      Math.sign(odx) === p.facing;
    if (useSig) {
      if (sigB !== 'shield' && sigB !== 'core') setMove(Math.sign(odx) || p.facing, false);
      input.action = true; input.actionPressed = true;
      st.throwCd = 0.6;
    }
  }
  if (sigB === 'nuke' && match.nukes?.some(n => n.owner === p.index)) {
    const nk = match.nukes.find(n => n.owner === p.index);
    const ndx = wrappedDx(match, oc.x, nk.x), ndy = oc.y - nk.y;
    input.lookRight = ndx > 30; input.lookLeft = ndx < -30;
    input.lookDown = ndy > 30; input.lookUp = ndy < -30;
    if (Math.hypot(ndx, ndy) < 2.4 * CHAR_LENGTH) input.itemPressed = true;
  }
  // V12.7 Mori/Leon-Bot: Richtungsangriff, wenn Gegner fast direkt
  // über/unter ihm ist (Look + Angriff, dann loslassen wie Eduard).
  if((p.character==='mori'||p.character==='leon') && Math.abs(odx)<70 &&
      Math.abs(ody)>60 && Math.abs(ody)<150 && p.pushCooldown<=0 &&
      !isDamageImmune(opponent) &&
      rand(match)<0.35+skill.combat*0.6){
    if(ody<0)input.lookUp=true; else input.lookDown=true;
    input.push=true; input.pushPressed=true; st.dirRelease=true; return input;
  }
  if(st.dirRelease){st.dirRelease=false;
    if(ody<0)input.lookUp=true; else input.lookDown=true;
    input.push=false; return input;}
  // Eduard bot: charge dumbbell standing, aim, pump-block, pound-cancel.
  // V12.6: once charging, keep holding until the form target is reached
  // (releasing early threw stage-0 dumbbells and never transformed).
  if(p.character==='eduard' && (p.eduardCharge||0)>0 && odist>170){
    const target=(p.eduardFormCooldown||0)>0?0.08:((p.eduardForm||0)>=3?0.08:((p.eduardForm||0)===2?(odist>520?2.15:1.45):1.45)); // V13.4 naechste Stufe, nie zurueckstufen
    if(p.eduardCharge<target){setMove(0,false);input.action=true;input.actionPressed=false;input.jump=false;input.jumpPressed=false;input.pound=false;input.push=false;return input;}
    input.action=false;input.lookRight=odx>0;input.lookLeft=odx<0;
    input.lookUp=ody<-70;input.lookDown=ody>70;return input;
  }
  if(p.character==='eduard'){
    if((p.groundPounding||p.poundHover>0)&&Math.abs(odx)>130&&rand(match)<skill.combat){
      input.pound=true;input.poundPressed=true;return input;
    }
    if(ody<-60&&ody>-150&&Math.abs(odx)<70&&p.pushCooldown<=0){input.lookUp=true;input.push=true;input.pushPressed=true;st.eduardUpRelease=true;return input;}
    if(st.eduardUpRelease){st.eduardUpRelease=false;input.lookUp=true;input.push=false;return input;}
    const threat=opponent.punchTimer>0&&odist<180||match.projectiles.some(pr=>pr.owner!==p.index&&Math.abs(wrappedDx(match,pr.x,c.x))<150);
    if(threat&&p.poundCooldown<=0&&rand(match)<0.35+skill.combat*0.6){
      input.pound=true;input.poundPressed=true;return input;
    }
    // V13.2: auch aus grosser Entfernung laden, wenn keine Form aktiv
    // ist (Bot hing sonst im Routing und transformierte nie).
    if(p.grounded&&odist>300&&Math.abs(ody)<260&&(p.signatureCooldown||0)<=0){
      const chargeTarget=(p.eduardFormCooldown||0)>0?0.08:((p.eduardForm||0)>=3?0.08:((p.eduardForm||0)===2?(odist>520?2.15:1.45):1.45));
      if((p.eduardCharge||0)<chargeTarget&&odist>300){setMove(0,false);input.action=true;input.actionPressed=(p.eduardCharge||0)===0;input.jump=false;input.jumpPressed=false;input.pound=false;input.push=false;return input;}
      if((p.eduardCharge||0)>0){input.action=false;input.lookRight=odx>0;input.lookLeft=odx<0;input.lookUp=ody<-70;input.lookDown=ody>70;return input;}
    }
  }
  // V17: Antizipation lesen — Gegner im Angriffs-Startup (pendingPunch)
  // wird geblockt, hohe Stufen reagieren zuverlaessiger; Recovery des
  // Gegners (Whiff) wird bestraft. Menschliche Reaktionszeit bleibt.
  if (opponent.pendingPunch && odist < 2.2*CHAR_LENGTH && level >= 3 && p.grounded &&
      rand(match) < (level >= 10 ? 1 : skill.dodge * 0.75)) {
    input.shield = true; input.shieldPressed = true; // Schild-Taste, Luft = Dodge
  }
  if (opponent.punchCooldown > 0.30 && !opponent.pendingPunch &&
      odist < 1.6*CHAR_LENGTH && level >= 6 && rand(match) < skill.combat * 0.7) {
    input.push = true; input.pushPressed = true; st.dirRelease = true;
  }
  // V12.7: Schild-Reaktion gegen Leons Auto-Aim-Kette (Stufe skaliert).
  if (opponent.character==='leon' && (opponent.signatureCooldown||0)<=0.4 &&
      odist < 6*CHAR_LENGTH && level>=4 && rand(match) < skill.combat*0.55) {
    input.push=true; input.pushPressed=true;
  }
  // V12.7: Ninja-Stern-Item werfen / Gleiter nutzen.
  if (p.ability==='shuriken' && (p.ammo||0)>0 && odist<680 && Math.abs(ody)<130 &&
      !isDamageImmune(opponent) && rand(match) < skill.itemSkill+0.35) {
    setMove(Math.sign(odx)||p.facing,false);
    input.action=true; input.actionPressed=true;
  }
  if (p.ability==='glider' && !p.grounded && p.vy>-120) {
    input.jump=true; input.jumpPressed=false; // ausklappen
    const wantDive = ody>120 || (p.gliderEnergy??100)<35;
    const wantClimb = ody<-90 && Math.abs(p.vx)>360;
    input.down=!!wantDive; input.lookDown=!!wantDive;
    input.up=!!wantClimb; input.lookUp=!!wantClimb;
    if (Math.abs(odx)>40) setMove(Math.sign(odx),true);
  }
  // --- Stored item timing -------------------------------------------------
  if (p.storedItem && st.itemCd <= 0) {
    const threat = odist < 260 || match.projectiles.some(pr => pr.owner !== p.index &&
      Math.abs(wrappedDx(match, pr.x, c.x)) < 300) ||
      match.grenades.some(g => g.owner !== p.index && g.fuse < 0.7 &&
        Math.hypot(wrappedDx(match, c.x, g.x), c.y - g.y) < 220);
    let use = false;
    if (p.storedItem === 'can' && (p.size !== 'big' || (p.tankHits || 0) < 5))
      use = rand(match) < skill.itemSkill + 0.35;
    else if (p.storedItem === 'potion') use = !threat;
    if (use) {
      input.item = true; input.itemPressed = true;
      st.itemCd = 0.8;
    }
  }
  return input;
}

// V11 spawn protection: attacking ends it, so an expert bot does
// not trade the whole window for a pound/push/throw/item while
// more than 0.15s of protection remain - it repositions instead
// (movement, jumps and enemy stomps that clear the route stay).
// Near expiry the trade is cheap again. Lower levels keep wasting
// the window like a human might; level 1 stays legacy.

// V13.2 menschliche Input-Grenzen fuer Bots (Leon: keine
// menschenunmoeglichen Kombos). Der Bot darf nur, was Haende koennen:
// max. 4 Aktions-Buttons (Daumen 2 + Trigger 2) gleichzeitig, max. 2 neue Druecke pro Schritt
// (Rest wird verzoegert, nicht frame-perfekt gestapelt), gleicher
// Button max. alle 90 ms neu (Mash-Limit), Richtungswechsel nur mit
// menschlicher Stick-Geschwindigkeit je Stufe, nie links+rechts oder
// oben+unten gleichzeitig. Audit-Zaehler protokollieren das Ergebnis.
export const HUMAN_LIMITS = {
  maxButtons: 4, maxNewPresses: 2, repressMs: 70,
  dirFlipMs: level => level >= 10 ? 60 : level >= 7 ? 75 : level >= 4 ? 100 : 140
};
// Schild zaehlt mit: eigene Taste seit V17, sonst umgeht der Bot
// Max-Buttons/Max-Neudruecke/Repress-Limit mit einem 5. Button.
const BOT_BUTTONS = ['jump', 'shield', 'push', 'action', 'pound', 'item', 'run', 'longJump'];
const BOT_PRESSED = { jump: 'jumpPressed', shield: 'shieldPressed', push: 'pushPressed', action: 'actionPressed',
  pound: 'poundPressed', item: 'itemPressed', longJump: 'longJumpPressed' };
export function limitBotInput(match, p, input, dt) {
  const level = botLevelFor(match, p) || 4;
  const st = p.botLimit || (p.botLimit = { prev: {}, lastPress: {}, lastDir: 0, lastFlipAt: -9, pending: [] });
  const audit = p.botAudit || (p.botAudit = { steps: 0, maxButtons: 0, maxNewPresses: 0,
    minDirFlipMs: Infinity, contradictions: 0, deferred: 0, dropped: 0 });
  const now = match.elapsed;
  audit.steps++;
  // Widerspruechliche Richtungen: Stick kann nicht beides - neutral.
  if (input.left && input.right) { input.left = input.right = false; audit.contradictions++; }
  if (input.up && input.down) { input.up = input.down = false; audit.contradictions++; }
  if (input.lookUp && input.lookDown) { input.lookUp = input.lookDown = false; audit.contradictions++; }
  if (input.lookLeft && input.lookRight) { input.lookLeft = input.lookRight = false; audit.contradictions++; }
  // Stick-Richtungswechsel mit menschlicher Geschwindigkeit.
  const dir = input.left ? -1 : input.right ? 1 : 0;
  if (dir !== 0 && st.lastDir !== 0 && dir !== st.lastDir) {
    const flipMs = (now - st.lastFlipAt) * 1000;
    if (flipMs < HUMAN_LIMITS.dirFlipMs(level)) {
      // Stick braucht Reisezeit: alte Richtung kurz halten statt
      // Instant-Flip (neutral wuerde Momentum/Routing zerstoeren).
      input.left = st.lastDir < 0; input.right = st.lastDir > 0;
    } else {
      audit.minDirFlipMs = Math.min(audit.minDirFlipMs, flipMs);
      st.lastFlipAt = now;
    }
  }
  if (dir !== 0 && (input.left || input.right)) st.lastDir = dir;
  // Verzoegerte Druecke aus dem letzten Schritt zuerst einspielen.
  for (const b of st.pending.splice(0)) {
    input[b] = true;
    if (BOT_PRESSED[b]) input[BOT_PRESSED[b]] = true;
  }
  // Neue Druecke zaehlen + Repress-/Stapel-Limit.
  let newPresses = 0;
  for (const b of BOT_BUTTONS) {
    const pressedKey = BOT_PRESSED[b];
    const isNew = input[b] && !st.prev[b];
    if (!isNew) continue;
    const sinceMs = (now - (st.lastPress[b] ?? -9)) * 1000;
    if (sinceMs < HUMAN_LIMITS.repressMs) {
      input[b] = false; if (pressedKey) input[pressedKey] = false; audit.dropped++;
      continue;
    }
    if (newPresses >= HUMAN_LIMITS.maxNewPresses) {
      input[b] = false; if (pressedKey) input[pressedKey] = false;
      st.pending.push(b); audit.deferred++;
      continue;
    }
    newPresses++;
    st.lastPress[b] = now;
  }
  audit.maxNewPresses = Math.max(audit.maxNewPresses, newPresses);
  // Max. gleichzeitig gehaltene Aktions-Buttons (Prioritaet = Liste).
  let held = 0;
  for (const b of BOT_BUTTONS) {
    if (!input[b]) continue;
    held++;
    if (held > HUMAN_LIMITS.maxButtons) {
      input[b] = false;
      if (BOT_PRESSED[b]) input[BOT_PRESSED[b]] = false;
      audit.dropped++; held--;
    }
  }
  audit.maxButtons = Math.max(audit.maxButtons, held);
  for (const b of BOT_BUTTONS) st.prev[b] = !!input[b];
  return input;
}

function botControl(match, p, dt) {
  const input = botControlBrain(match, p, dt);
  if (botLevelFor(match, p) >= 7 && p.spawnProtectTimer > 0.15) {
    input.pound = false; input.poundPressed = false;
    input.push = false; input.pushPressed = false;
    input.action = false; input.actionPressed = false;
    input.item = false; input.itemPressed = false;
  }
  return limitBotInput(match, p, input, dt);
}

function startFlip(p, direction, duration = 0.52) {
  p.flipTimer = duration; p.flipDuration = duration; p.flipDirection = direction;
}

function stageDust(p) { return Math.abs(p.vx) > 380 ? 5 : 3; }
function tryJump(match, p, input) {
  if (p.jumpBuffer <= 0 || p.stun > 0) return false;
  if (!p.grounded && p.wallTimer > 0 && p.wallDir !== 0) {
    p.jumpBuffer = 0;
    p.vx = -p.wallDir * PHYS.wallJumpVelocityX * moveOf(p).air;
    p.vy = -PHYS.wallJumpVelocity * moveOf(p).jump;
    p.facing = -p.wallDir;
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0; p.wallTimer = 0;
    p.jumpTimer = 0.22; p.wallJumpTimer = 0.24; p.squash = -0.24; p.wallSliding = false;
    dustPuff(match, center(p).x + p.wallDir * 20, center(p).y, -p.wallDir, 5);
    emit(match, 'jump', center(p).x, p.y - 14, 'WALL JUMP!', '#ffffff');
    return true;
  }
  // V53 zweiter Sprung in der Luft (1x pro Luftphase, Reset am Boden).
  if (!p.grounded && p.coyote <= 0) {
    if ((p.airJumpsUsed||0) >= 1 || p.inWater || p.climbing || p.groundPounding || p.poundHover > 0) return false;
    p.airJumpsUsed = (p.airJumpsUsed||0) + 1;
    p.jumpBuffer = 0; p.vy = -PHYS.doubleJumpVelocity * 0.92 * moveOf(p).jump;
    p.grounded = false; p.longJumping = false; p.jumpTimer = 0.22; p.squash = -0.24;
    startFlip(p, p.facing, 0.42);
    dustPuff(match, center(p).x, center(p).y + 24, -p.facing, 5);
    emit(match, 'airJump', center(p).x, p.y - 16, 'ZWEITER SPRUNG!', '#7dd7ff', { player:p.index, airJumpsUsed:p.airJumpsUsed });
    return true;
  }
  if (!(p.grounded || p.coyote > 0)) return false;
  const speed = Math.abs(p.vx);
  p.jumpBuffer = 0; p.coyote = 0; p.grounded = false;
  p.longJumping = false; p.groundPounding = false; p.squash = -0.26; p.jumpTimer = 0.22;
  dustPuff(match, center(p).x, p.y + p.h - 2, -p.facing, stageDust(p));
  characterParticles(match, p, center(p).x, p.y + p.h - 2, -p.facing, 3);
  const jumpScale = moveOf(p).jump; // V12.2 character profile

  // V13.1: the long-jump combo (Leon's Y+B+R mapping, input.longJump)
  // works always, not only with customMoves - it was never read before.
  // Buffered intent counts too, so pressing it just before landing
  // still long-jumps. Sneak+jump stays the customMoves variant.
  const wantLongJump = input.longJump || input.longJumpPressed || (p.longJumpIntent || 0) > 0;
  p.longJumpIntent = 0;
  if ((wantLongJump && speed >= 200) ||
      (match.options.customMoves && input.sneak && speed >= PHYS.longJumpMinSpeed)) {
    const dirSign = Math.sign(p.vx) || p.facing;
    p.facing = dirSign;
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0;
    p.vx = dirSign * PHYS.longJumpVelocityX * moveOf(p).speed;
    p.vy = -PHYS.longJumpVelocityY * jumpScale;
    p.longJumping = true;
    p.chainBoost = Math.abs(p.vx); // landing keeps this cap (see landing)
    startFlip(p, dirSign, 0.42);
    emit(match, 'jump', center(p).x, p.y - 18, 'LONG JUMP!', '#bdeaff');
    return true;
  }
  if (match.options.customMoves && input.sneak && speed < PHYS.longJumpMinSpeed) {
    p.currentJumpStage = 3; p.chainStage = 0; p.chainTimer = 0;
    p.vx = -p.facing * 272;
    p.vy = -PHYS.backflipVelocity * jumpScale;
    // V13.1: air control is strongly reduced for 0.35s, so holding
    // forward no longer turns the backflip into a +8-tile forward
    // jump; it stays a backward/high move (net forward <= ~2 tiles).
    p.backflipTimer = 0.35; p.backflipAir = true; // reduced until landing
    startFlip(p, -p.facing, 0.62);
    emit(match, 'jump', center(p).x, p.y - 18, 'BACKFLIP!', '#ffd1dc');
    return true;
  }

  let stage = 1;
  if (p.chainTimer > 0 && speed >= PHYS.tripleMinSpeed && p.chainStage >= 1 && p.chainStage < 3) {
    stage = p.chainStage + 1;
  }
  p.currentJumpStage = stage;
  p.chainTimer = 0;
  // Momentum: chained jumps build speed. A jump pressed right at landing
  // (buffered / perfect window) keeps and slightly grows the speed.
  const bonus = PHYS.chainSpeedBonus[stage] || 0;
  if (stage >= 2 && Math.sign(p.vx) === p.facing) {
    let boost = bonus;
    if (p.perfectWindow > 0) boost += PHYS.perfectLandingBoost;
    p.vx = clamp(p.vx + p.facing * boost, -PHYS.maxChainSpeed, PHYS.maxChainSpeed);
    p.chainBoost = Math.abs(p.vx);
    if (p.perfectWindow > 0) emit(match, 'perfect', center(p).x, p.y - 30, 'PERFEKT!', '#7dd7ff', { player: p.index });
  }
  p.perfectWindow = 0;
  p.vy = -[PHYS.jumpVelocity, PHYS.doubleJumpVelocity, PHYS.tripleJumpVelocity][stage - 1] * jumpScale;
  if (stage === 3) {
    startFlip(p, p.facing, 0.62);
    emit(match, 'tripleJump', center(p).x, p.y - 18, 'TRIPLE JUMP!', '#ffe45e', { player: p.index });
  } else if (stage === 2) {
    emit(match, 'doubleJump', center(p).x, p.y - 14, 'DOUBLE!', '#ffffff');
  } else {
    emit(match, 'jump', center(p).x, p.y);
  }
  return true;
}

function overlapsSolid(match, p, s, offset) {
  const sx = s.x + offset;
  return p.x + p.w > sx && p.x < sx + s.w && p.y + p.h > s.y && p.y < s.y + s.h;
}

// Shared AABB tile collision for every moving body that is not a player:
// power-ups, loose Sprites, fireballs, kicked shells and ground enemies.
// A body is {x, y, w, h, vx, vy, grounded} (top-left). It bounces off
// walls (solids, platform sides, pit/cliff terrain faces), lands on
// terrain/platforms/pipes/blocks, bonks on ceilings, floats in water
// pits and reports lava contact via body.inLava. Nothing falls through.
// opts: gravity, maxFall, wallBounce, bounce (ground restitution),
// minBounce (impact speed needed to bounce), step (ledge step-up px),
// floats (buoyancy in water), groundFriction.
function moveBody(match, body, dt, opts = {}) {
  const course = match.course;
  const gravity = opts.gravity ?? 1600;
  body.hitWall = 0; body.hitCeiling = false; body.impactVy = 0;
  const cx = () => body.x + body.w / 2;
  let seg = pitSegmentAt(course, cx());
  body.inWater = !!(seg && seg.water && body.y + body.h > WATER_Y);
  body.inLava = !!(seg && seg.lava && body.y + body.h > LAVA_Y - 4);
  if (body.inWater) {
    // Water brakes everything; floaters rise back to the surface.
    body.vy = approach(body.vy, opts.floats ? -170 : 130, 1500 * dt);
    body.vx *= Math.max(0, 1 - 1.9 * dt);
  } else if (gravity) {
    body.vy = Math.min(opts.maxFall ?? 900, body.vy + gravity * dt);
  }

  // --- horizontal ---
  const prevLeft = body.x, prevRight = body.x + body.w;
  const startVx = body.vx;
  body.x = wrapX(match, body.x + body.vx * dt);
  if (startVx !== 0) {
    const dir = Math.sign(startVx);
    const resolveWall = (newX) => {
      body.x = wrapX(match, newX);
      body.hitWall = dir;
      body.vx = opts.wallBounce ? -startVx : 0;
    };
    outer:
    for (const s of match.solids) {
      for (const offset of [-course.width, 0, course.width]) {
        if (!overlapsSolid(match, body, s, offset)) continue;
        if (body.y + body.h <= s.y + 10 || body.y >= s.y + s.h - 6) continue;
        if (opts.step && body.vy >= -60 && body.y + body.h - s.y <= opts.step) {
          body.y = s.y - body.h; continue;
        }
        resolveWall(dir > 0 ? s.x + offset - body.w : s.x + offset + s.w);
        break outer;
      }
    }
    if (!body.hitWall) {
      for (const plat of course.platforms) {
        for (const offset of [-course.width, 0, course.width]) {
          const px = plat.x + offset;
          const overlap = body.x + body.w > px && body.x < px + plat.w &&
            body.y + body.h > plat.y + 8 && body.y < plat.y + plat.h - 2;
          if (!overlap) continue;
          // Only a side approach collides; rising through from below or
          // landing on top stays free (one-way platform).
          if (dir > 0 && prevRight <= px + 3) { resolveWall(px - body.w); break; }
          if (dir < 0 && prevLeft >= px + plat.w - 3) { resolveWall(px + plat.w); break; }
        }
        if (body.hitWall) break;
      }
    }
    if (!body.hitWall) {
      // Terrain face: pit walls and island cliffs. Slopes stay walkable
      // because the surface ahead is never 28px above the feet there.
      const edge = dir > 0 ? body.x + body.w + 2 : body.x - 2;
      const gy = terrainHeightAt(course, edge);
      if (gy !== Infinity && body.y + body.h > gy + 28) {
        resolveWall(prevLeft);
      }
    }
  }

  // --- vertical ---
  const wasGrounded = body.grounded;
  const prevBottom = body.y + body.h, prevTop = body.y;
  body.y += body.vy * dt;
  body.grounded = false;
  const land = (surfaceY) => {
    body.y = surfaceY - body.h;
    body.impactVy = body.vy;
    if (opts.bounce && body.vy > (opts.minBounce ?? 240)) {
      body.vy = -body.vy * opts.bounce;
      body.vx *= opts.bounceFriction ?? 1;
    } else {
      body.vy = 0;
      body.grounded = true;
    }
  };
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, body, s, offset)) continue;
      if (body.vy >= 0 && prevBottom <= s.y + 14) land(s.y);
      else if (body.vy < 0 && prevTop >= s.y + s.h - 14) {
        body.y = s.y + s.h;
        body.vy = Math.abs(body.vy) * (opts.ceilingBounce ?? 0.25) + 20;
        body.hitCeiling = true;
      } else if (body.y + body.h / 2 < s.y + s.h / 2) land(s.y);
      else { body.y = s.y + s.h; if (body.vy < 0) body.vy = 30; body.hitCeiling = true; }
    }
  }
  if (body.vy >= 0) {
    for (const plat of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = plat.x + offset;
        if (body.x + body.w > px + 4 && body.x < px + plat.w - 4 &&
            prevBottom <= plat.y + 12 && body.y + body.h >= plat.y) {
          land(plat.y);
        }
      }
    }
    const gy = terrainHeightAt(course, cx());
    if (gy !== Infinity && body.y + body.h >= gy &&
        (prevBottom <= gy + 30 || (wasGrounded && body.y + body.h - gy <= 30))) {
      land(gy);
    }
  }
  seg = pitSegmentAt(course, cx());
  body.inWater = !!(seg && seg.water && body.y + body.h > WATER_Y);
  body.inLava = !!(seg && seg.lava && body.y + body.h > LAVA_Y - 4);
  if (body.inWater && opts.floats && body.vy <= 0 && body.vy > -230 &&
      body.y + body.h <= WATER_Y + 10) {
    body.y = WATER_Y + 8 - body.h;
    body.vy = 0;
    body.grounded = true; // resting on the water surface
  }
  if (body.grounded && opts.groundFriction) {
    body.vx = approach(body.vx, 0, opts.groundFriction * dt);
  }
  return body;
}

// Adapter for center-based entities (power-ups, loose Sprites, fireballs).
function moveCentered(match, e, dt, opts = {}) {
  const box = e._box || (e._box = { x: 0, y: 0, w: e.w || 36, h: e.h || 36, vx: 0, vy: 0, grounded: false });
  box.w = e.w || 36; box.h = e.h || 36;
  box.x = e.x - box.w / 2; box.y = e.y - box.h / 2;
  box.vx = e.vx; box.vy = e.vy; box.grounded = !!e.grounded;
  moveBody(match, box, dt, opts);
  e.x = wrapX(match, box.x + box.w / 2);
  e.y = box.y + box.h / 2;
  e.vx = box.vx; e.vy = box.vy; e.grounded = box.grounded;
  e.hitWall = box.hitWall; e.hitCeiling = box.hitCeiling;
  e.inWater = box.inWater; e.inLava = box.inLava;
  return box;
}

function loseLife(match, p) {
  if (p.eliminated) return;
  match.slowmoTimer = Math.max(match.slowmoTimer || 0, 0.32);
  match.zoomPunch = Math.max(match.zoomPunch || 0, 0.85);
  match.shakePower = Math.max(match.shakePower || 0, 0.8);
  match.shakeTimer = Math.max(match.shakeTimer, 0.28);
  emit(match, 'death', center(p).x, p.y, '', '#ff8a80', { player: p.index });
  // Death (pit / lava / lethal hit) drops exactly 1 Sprite, which arcs
  // to a safe surface like every other drop.
  dropSprites(match, p, 'VERLOREN!');
  p.climbing = null;
  if (Number.isFinite(p.lives)) {
    p.lives -= 1;
    if (p.lives <= 0) {
      // V11 elimination: out of lives = spectator for the rest of the
      // round (no respawn; collisions, collects and hits skip them).
      // The round ends when only one player remains alive - in 2P
      // that is the other player, exactly as before (same position,
      // same events; the eliminated flag/event only add information).
      p.eliminated = true;
      emit(match, 'hurt', center(p).x, 560, 'KEINE LEBEN MEHR!', '#ff8a80');
      const alive = alivePlayers(match);
      if (match.players.length > 2) {
        emit(match, 'eliminated', center(p).x, p.y - 40, 'AUSGESCHIEDEN!', '#ff8a80',
          { player: p.index, alive: alive.map(pl => pl.index) });
      }
      if (alive.length === 1) { endRound(match, alive[0]); return; }
      if (alive.length === 0) {
        // Defensive only (sequential processing ends the round at one
        // survivor first): lowest index wins the tie.
        endRound(match, match.players[0]);
        return;
      }
      // Spectator parking: stand at the own spawn, small and idle, so
      // the shell can grey/hide them there while the round continues.
      // (Only here: a round-ending elimination keeps the death state,
      // exactly like 2P before.)
      p.vx = 0; p.vy = 0; p.groundPounding = false; p.poundHover = 0;
      p.ability = null; p.ammo = 0; p.ammoType = null;
      p.shieldTimer = 0; p.smokeTimer = 0; p.slowTimer = 0; p.pushTimer = 0;
      p.size = 'small'; p.prevSize = null; p.formTimer = 0;
      p.consumeTimer = 0; p.consumeKind = null; p.storedItem = null;
      p.stun = 0; p.invulnTimer = 0; p.invincibleTimer = 0; p.grounded = true;
      p.spawnProtectTimer = 0; p.spawnProtectBlink = false;
      syncForm(match, p);
      p.x = match.spawns?.[p.index] ?? match.course.spawns[p.index];
      p.y = terrainHeightAt(match.course, p.x + 22) - p.h;
      return;
    }
  }
  const spawnX = match.spawns?.[p.index] ?? match.course.spawns[p.index];
  p.x = spawnX;
  p.y = terrainHeightAt(match.course, spawnX + 22) - p.h - 150;
  p.vx = 0; p.vy = 0; p.invulnTimer = 0; p.groundPounding = false; p.poundHover = 0;
  // V11: spawn protection instead of the old 2s invulnTimer.
  p.spawnProtectTimer = SPAWN_PROTECTION_SEC; p.spawnProtectBlink = true;
  p.size = 'small'; p.ability = null; p.prevSize = null; p.formTimer = 0;
  p.ammo = 0; p.ammoType = null; p.shieldTimer = 0; p.smokeTimer = 0; p.slowTimer = 0;
  p.pushTimer = 0; p.consumeTimer = 0; p.consumeKind = null;
  syncForm(match, p);
  emit(match, 'hurt', center(p).x, 560, 'RESPAWN!', '#ff8a80');
}

// --- Climbing (vertical extension) ------------------------------------
// Targets: course vines (match.climbables {x,y,w,h,type:'vine'} px) and
// dynamic ropes (match.ropes {x, topY, bottomY, life}). Normalized to
// {x: centerX, topY, bottomY}; player.climbing stores that shape.
function climbTargets(match) {
  const targets = [];
  for (const c of match.climbables || []) {
    targets.push({ x: c.x + (c.w || 24) / 2, topY: c.y, bottomY: c.y + (c.h || 0) });
  }
  for (const r of match.ropes || []) {
    targets.push({ x: r.x, topY: r.topY, bottomY: r.bottomY });
  }
  return targets;
}
function tryStartClimb(match, p, input) {
  if (p.stun > 0 || p.climbing || p.climbGrace > 0) return false;
  const wantUp = input.up;
  const wantDown = input.down;
  if (!wantUp && !wantDown) return false;
  const c = center(p);
  for (const t of climbTargets(match)) {
    if (Math.abs(wrappedDx(match, t.x, c.x)) > 34) continue;
    if (p.y + p.h < t.topY - 26 || p.y > t.bottomY + 12) continue;
    if (wantDown && !wantUp && p.y + p.h >= t.bottomY - 6 && p.y > t.topY) continue;
    if (wantUp && !wantDown && p.y <= t.topY + 4) continue;
    p.climbing = { x: t.x, topY: t.topY, bottomY: t.bottomY };
    emit(match, 'climb', center(p).x, p.y, '', '#ffffff', { player: p.index });
    p.climbTimer = 0;
    p.vx = 0; p.vy = 0; p.grounded = false;
    p.groundPounding = false; p.poundHover = 0;
    p.x = wrapX(match, t.x - p.w / 2);
    return true;
  }
  return false;
}
// Landing surface near a climb top (platform / solid / terrain top).
function climbTopSurface(match, x, topY) {
  let best = null;
  const consider = (surfaceY, left, right) => {
    if (surfaceY > topY + 10 || surfaceY < topY - 110) return;
    const dx = wrappedDx(match, clamp(x, left, right), x);
    if (Math.abs(dx) > 84) return;
    const score = Math.abs(surfaceY - topY) + Math.abs(dx) * 0.5;
    if (!best || score < best.score) best = { y: surfaceY, left, right, score };
  };
  for (const plat of match.course.platforms) consider(plat.y, plat.x, plat.x + plat.w);
  for (const s of match.solids) consider(s.y, s.x, s.x + s.w);
  const gy = terrainHeightAt(match.course, x);
  if (gy !== Infinity) consider(gy, x - 30, x + 30);
  return best;
}
function stepClimbing(match, p, input, dt) {
  const climb = p.climbing;
  p.climbTimer += dt;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  // V8.1: jump button leaps off anywhere on the vine/rope, steered by
  // left/right (neutral = straight up). Grace period prevents instantly
  // re-grabbing the same vine/rope while still overlapping it.
  if (input.jumpPressed) {
    p.climbing = null;
    p.climbGrace = 0.38;
    if (dir !== 0) p.facing = dir;
    p.vx = dir * 435 * moveOf(p).air; p.vy = (dir !== 0 ? -725 : -775) * moveOf(p).jump; p.grounded = false;
    p.jumpBuffer = 0; p.squash = -0.22;
    emit(match, 'jump', center(p).x, p.y);
    updateAnimation(p, dt, match);
    return;
  }
  if (dir !== 0) p.facing = dir;
  const wantUp = input.up;
  const wantDown = input.down;
  p.vy = (wantUp && !wantDown ? -205 : wantDown && !wantUp ? 240 : 0) * moveOf(p).climb; // V12.7 climb snappier
  p.vx = 0;
  p.x = wrapX(match, climb.x - p.w / 2);
  p.y += p.vy * dt;
  p.grounded = false;
  p.wallSliding = false;
  if (p.vy < 0 && p.y <= climb.topY + 4) {
    // Top reached: step onto the platform/surface there.
    const surface = climbTopSurface(match, climb.x, climb.topY);
    p.climbing = null;
    p.vy = 0; p.vx = 0; p.grounded = true;
    if (surface) {
      p.y = surface.y - p.h;
      const cx = clamp(center(p).x, surface.left + p.w / 2, surface.right - p.w / 2);
      if (surface.right - surface.left >= p.w) p.x = wrapX(match, cx - p.w / 2);
    } else {
      p.y = climb.topY - p.h;
    }
    p.squash = 0.14;
  } else if (p.vy > 0 && p.y + p.h >= climb.bottomY) {
    // Bottom reached: land if a surface is there, otherwise let go.
    const gy = terrainHeightAt(match.course, climb.x);
    p.climbing = null;
    if (gy !== Infinity && Math.abs(gy - climb.bottomY) <= 34) {
      p.y = gy - p.h; p.vy = 0; p.grounded = true;
    } else {
      p.vy = 130; p.grounded = false;
    }
  }
  p.lean += (0 - p.lean) * Math.min(1, dt * 11);
  updateAnimation(p, dt, match);
}

// Character-flavoured particles: astronaut jetpack flames, ninja smoke.
function characterParticles(match, p, x, y, dir = 0, count = 2) {
  if (match.particles.length > 360) return;
  for (let i = 0; i < count; i++) {
    if (p.character === 'ninja') {
      match.particles.push({
        kind: 'smoke', x: x + (rand(match) - 0.5) * 18, y: y - rand(match) * 8,
        vx: dir * (20 + rand(match) * 50) + (rand(match) - 0.5) * 30,
        vy: -24 - rand(match) * 36, life: 0.42 + rand(match) * 0.3, maxLife: 0.72,
        color: 'rgba(43,51,80,.72)', size: 7 + rand(match) * 8
      });
    } else {
      match.particles.push({
        kind: 'flame', x: x + (rand(match) - 0.5) * 14, y: y - rand(match) * 5,
        vx: dir * (30 + rand(match) * 60) + (rand(match) - 0.5) * 26,
        vy: 46 + rand(match) * 70, life: 0.2 + rand(match) * 0.16, maxLife: 0.36,
        color: rand(match) < 0.5 ? '#ffb74d' : '#7dd7ff', size: 4 + rand(match) * 5
      });
    }
  }
}


// V51 (Leon): Schlag-Animationen sind laenger und Arm/Objekt reicht
// exakt bis zur echten Hitbox-Grenze. Eine gemeinsame Quelle fuer
// Simulation + Renderer, damit Visual und Trefferbereich nie wieder
// auseinanderlaufen. Reichweiten sind Center-zu-Center wie bisher
// (Gameplay/Fairness unveraendert), nur die Darstellung ist ehrlich.
export const HIT_VISUAL_V51 = {
  style: 'arm-object-matches-hitbox-v51',
  quickDuration: 0.38, quickActiveAt: 0.055,
  heavyDuration: 0.68, heavyActiveAt: 0.16,
  signatureDuration: 0.52, signatureActiveAt: 0.10,
  grabDuration: 0.44, grabActiveAt: 0.05,
  holdUntil: 0.62,
};
export function attackHitSpec(character, kind) {
  const front = (character === 'mori' ? 1.5 : character === 'eduard' ? 1.45 : 1.35) * CHAR_LENGTH;
  const vertical = (character === 'mori' ? 1.5 : 1.35) * CHAR_LENGTH;
  switch (kind) {
    case 'quickFront': return { kind, range: front, halfCross: 1.25 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.quickDuration, activeAt: HIT_VISUAL_V51.quickActiveAt };
    case 'quickBack': return { kind, range: 1.3 * CHAR_LENGTH, halfCross: 1.25 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.quickDuration, activeAt: HIT_VISUAL_V51.quickActiveAt };
    case 'quickUp': case 'quickDown': return { kind, range: vertical, halfCross: 0.8 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.quickDuration, activeAt: HIT_VISUAL_V51.quickActiveAt };
    case 'eduardUp': return { kind, range: 1.25 * CHAR_LENGTH, halfCross: 0.75 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.quickDuration, activeAt: HIT_VISUAL_V51.quickActiveAt };
    case 'heavyUp': case 'heavyDown': return { kind, range: 1.6 * CHAR_LENGTH, halfCross: 0.9 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.heavyDuration, activeAt: HIT_VISUAL_V51.heavyActiveAt };
    case 'heavyWave': return { kind, range: (character === 'leon' ? 2.6 : 2.2) * CHAR_LENGTH, halfCross: 100,
      duration: HIT_VISUAL_V51.heavyDuration, activeAt: HIT_VISUAL_V51.heavyActiveAt };
    case 'heavySide': return { kind, range: 1.62 * CHAR_LENGTH, halfCross: 0.9 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.signatureDuration, activeAt: HIT_VISUAL_V51.signatureActiveAt };
    case 'heavyNeutral': return { kind, range: 1.25 * CHAR_LENGTH, halfCross: 0.8 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.signatureDuration, activeAt: HIT_VISUAL_V51.signatureActiveAt };
    case 'heavyKick': return { kind, range: 1.55 * CHAR_LENGTH, halfCross: 0.85 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.heavyDuration, activeAt: HIT_VISUAL_V51.heavyActiveAt };
    case 'grab': {
      const def = CHARACTERS.find(c => c.id === character) || CHARACTERS[0];
      return { kind, range: (def.grabRange || 1.8) * CHAR_LENGTH, halfCross: 1.25 * CHAR_LENGTH,
        duration: HIT_VISUAL_V51.grabDuration, activeAt: HIT_VISUAL_V51.grabActiveAt };
    }
    default: return { kind: kind || 'quickFront', range: front, halfCross: 1.25 * CHAR_LENGTH,
      duration: HIT_VISUAL_V51.quickDuration, activeAt: HIT_VISUAL_V51.quickActiveAt };
  }
}
export function startAttackVisual(p, kind, dir = 0) {
  const spec = attackHitSpec(p.character, kind);
  p.attackVisual = { ...spec, dir, facing: p.facing || 1,
    timer: spec.duration, character: p.character };
  return p.attackVisual;
}
// reach01: 0 = Guard, 1 = Arm/Objekt exakt an der Hitbox-Grenze.
// Erreicht 1 genau im aktiven Treffer-Frame, haelt lesbar, dann Recovery.
export function attackVisualState(p) {
  const v = p?.attackVisual;
  if (!v || !(v.timer > 0)) return null;
  const elapsed = Math.max(0, v.duration - v.timer);
  const phase = Math.max(0, Math.min(1, elapsed / v.duration));
  const activePhase = v.activeAt / v.duration;
  let reach01;
  if (phase < activePhase) {
    const t = activePhase > 0 ? phase / activePhase : 1;
    reach01 = t * t * (3 - 2 * t);
  } else if (phase <= HIT_VISUAL_V51.holdUntil) reach01 = 1;
  else {
    const t = (phase - HIT_VISUAL_V51.holdUntil) / (1 - HIT_VISUAL_V51.holdUntil);
    reach01 = 1 - t * t * (3 - 2 * t);
  }
  return { ...v, elapsed, phase, activePhase, reach01,
    active: Math.abs(elapsed - v.activeAt) < 1 / 60 };
}
// V51 Projektile: sichtbarer Durchmesser = 2 * Hit-Radius.
export const PROJECTILE_HIT_RADIUS_V51 = {
  shuriken: 14, frost: 16, dumbbell: 17, lasso: 18, leafarrow: 15,
  cannon: 18, katana: 16, axe: 17, hack: 15, shield: 18, core: 17, smoke: 16, turbo: 16,
};
export function projectileHitRadius(type) {
  return PROJECTILE_HIT_RADIUS_V51[type] ?? 16;
}
export const GRENADE_HIT_RADIUS_V51 = 15;
export const GRENADE_BLAST_RADIUS_V51 = 125;
export const NUKE_BLAST_RADIUS_V51 = 3 * CHAR_LENGTH;
// V52 Combat (Leon): Heavy = Seite Move / oben Recovery / neutral
// Projektil / unten Tritt. Keine Heavy-Kombos. Dieselbe Heavy hat
// eigenen Cooldown, eine andere Heavy darf direkt danach kommen
// (gepuffert, sie cancelt die laufende Heavy nicht). Quick ist
// schneller spam-/kombobar. Recovery-Hoehe = 3x V51, je Charakter
// individuell (V51 Luft vy -800 -> Faktor sqrt(3) fuer 3x Hoehe).
export const HEAVY_V52 = {
  lock: { side:0.52, up:0.62, down:0.62, neutral:0.48 },
  cooldown: { side:1.25, up:1.5, down:1.25, neutral:1.5 },
  quickCooldown: 0.24, quickChargeCooldown: 0.38, quickHitRefund: 0.15,
  quickHoldInterval: 0.22, hitstopMax: 0.016, modelArm: true,
};
export const HEAVY_UP_VY_V52 = {
  leon:-1460, mori:-1240, eduard:-1320, astronaut:-1420, ninja:-1500,
  cowboy:-1330, waldlaeuferin:-1480, piratin:-1370, ritter:-1260,
  roboter:-1300, magierin:-1520, samurai:-1470, wikingerin:-1340,
  detektiv:-1390, rennfahrerin:-1410, cyberpunk:-1450,
};
export function heavyUpVelocity(character){ return HEAVY_UP_VY_V52[character] ?? -1385; }
// V53 Kombi-Angriffe (Leon): Q=Quick-Knopf, H=Heavy-Knopf. Heavy wird
// NIE ueber den Quick-Knopf ausgeloest und ist kein Teil der normalen
// Quick-Kombo; erst die vollstaendige Input-Folge (max. 4 Inputs)
// loest einen eigenen Kombi-Angriff je Charakter aus. Beispiele:
// Q-H, Q-Q-H, Q-Q-Q-H, H-Q-Q. Dazu alle 4er-Folgen, die nicht schon
// durch eine kuerzere Beispiel-Folge vorzeitig ausgeloest wuerden.
export const COMBO_SEQUENCES_V53=['QH','QQH','HQQ','QQQH','HHQQ','HQHQ','HQQH','HHHQ','HHHH','HHQH','HQHH'];
const COMBO_BASE_V53={
 leon:['Halo-Ketten','Portal-Morgenstern','Heiligenschein','Ketten-Wirbel'],mori:['Maus-Klick','Stuhl-Roll','Monitor-Blitz','Tastatur-Salve'],
 eduard:['Pump-Schlag','Hantel-Wirbel','Posing-Hieb','Max-Pump'],astronaut:['Jetpack-Schlag','Sternen-Punch','Orbit-Kick','Nova-Ramm'],
 ninja:['Schatten-Schnitt','Shuriken-Tanz','Rauch-Klinge','Spuraito-Finale'],cowboy:['Lasso-Zug','Sporen-Kick','Revolver-Wirbel','Rodeo-Finale'],
 waldlaeuferin:['Blatt-Schnitt','Pfeil-Tanz','Wald-Wirbel','Blattsturm'],piratin:['Saebel-Hieb','Enter-Kick','Kanonen-Wirbel','Beute-Finale'],
 ritter:['Wappen-Stoss','Schwert-Bogen','Schild-Ramm','Ritter-Finale'],roboter:['Volt-Punch','Kern-Puls','Servo-Kick','Ueberladung'],
 magierin:['Mana-Schlag','Sternen-Wirbel','Frost-Bogen','Nova-Zauber'],samurai:['Katana-Schnitt','Ehren-Bogen','Blitz-Zug','Kirschblueten-Finale'],
 wikingerin:['Axt-Hieb','Runen-Kick','Schild-Wirbel','Sturm-Finale'],detektiv:['Lupen-Schlag','Spuren-Kick','Rauch-Wirbel','Fall-geloest'],
 rennfahrerin:['Turbo-Punch','Drift-Kick','Speed-Wirbel','Zielflaggen-Finale'],cyberpunk:['Neon-Schnitt','Hack-Puls','Chrom-Kick','Glitch-Finale']};
export const COMBO_ATTACKS_V53=Object.fromEntries(Object.entries(COMBO_BASE_V53).map(([id,names])=>[
 id,Object.fromEntries(COMBO_SEQUENCES_V53.map((seq,i)=>[seq,{
   sequence:seq,name:`${names[i%names.length]} ${seq.split('').join('-')}!`,
   damage:seq.length>=4?3:2,knock:300+seq.length*55,range:(1.55+seq.length*0.18)*CHAR_LENGTH,
   heavyFinisher:seq.endsWith('H')}]))]));
export function comboAttackFor(character,sequence){return COMBO_ATTACKS_V53[character]?.[sequence]||null;}
function executeComboAttack(match,p,seq,input={}){
  const spec=comboAttackFor(p.character,seq); if(!spec)return false;
  const c=center(p); const dirY=input.lookUp||input.up?-1:input.lookDown||input.down?1:0;
  p.comboSeq=[];p.comboSeqTimer=0;p.comboAttackCooldown=0.9;p.lastComboAttack={sequence:seq,name:spec.name,at:match.time||0};
  p.swingTimer=HIT_VISUAL_V51.heavyDuration;p.swingKind='combo'+seq;
  startAttackVisual(p,spec.heavyFinisher?'heavySide':'quickFront',dirY);
  if(spec.heavyFinisher){p.heavyLock=Math.max(p.heavyLock||0,0.45);p.heavyKind='combo';}
  else p.punchCooldown=Math.max(p.punchCooldown||0,0.34);
  p.pushTimer=0;p.blockHeld=0;p.vx+=p.facing*(90+seq.length*25);
  if(dirY<0&&!p.grounded)p.vy=Math.min(p.vy,-320);
  emit(match,'comboAttack',c.x+p.facing*spec.range*0.6,c.y+dirY*40,spec.name,'#ffd83d',
    {player:p.index,sequence:seq,character:p.character,damage:spec.damage,range:spec.range/CHAR_LENGTH});
  const inBox=(ex,ey)=>{const dx=wrappedDx(match,ex,c.x);
    return Math.sign(dx||p.facing)===p.facing&&Math.abs(dx)<=spec.range&&Math.abs(ey-c.y-dirY*36)<=92;};
  punchEnemies(match,p,inBox);
  const targets=match.players.filter(o=>o!==p&&!o.eliminated&&inBox(center(o).x,center(o).y));
  if(targets.length){const v=targets[0];
    const st=combatHit(match,p,v,spec.damage,spec.knock,spec.name,{combo:!spec.heavyFinisher});
    if(['hit','absorbed','life'].includes(st)){v.vx=p.facing*spec.knock/moveOf(v).weight;
      v.vy=dirY<0?-720:dirY>0?620:-260;v.grounded=false;}}
  return true;
}
// Registriert einen frischen Q/H-Input. true = Kombi-Angriff wurde
// statt des normalen Angriffs ausgefuehrt.
export function registerComboInput(match,p,token,input={}){
  if(!p.comboSeq)p.comboSeq=[];
  if((p.comboAttackCooldown||0)>0){p.comboSeq=[];return false;}
  const seq=[...p.comboSeq,token].slice(-4);
  for(let len=Math.min(4,seq.length);len>=2;len--){
    const cand=seq.slice(-len).join('');
    if(comboAttackFor(p.character,cand)) return executeComboAttack(match,p,cand,input);
  }
  p.comboSeq=seq;p.comboSeqTimer=0.95;return false;
}

export function ensureHeavyState(p){
  if(!p.heavyCd) p.heavyCd={side:0,up:0,down:0,neutral:0};
  if(p.heavyLock==null)p.heavyLock=0;
  return p;
}
export function heavyReady(p,kind){ ensureHeavyState(p); return (p.heavyCd[kind]||0)<=0; }

// V12 combat + signature abilities. 1 character length = CHAR_LENGTH.
export function characterDef(p){ return CHARACTERS.find(c=>c.id===p.character)||CHARACTERS[0]; }
function opponentsInFront(match,p,range){
  return match.players.filter(o=>o!==p&&!o.eliminated).filter(o=>{
    const dx=wrappedDx(match,center(o).x,center(p).x);
    return Math.sign(dx||p.facing)===p.facing && Math.abs(dx)<=range &&
      Math.abs(center(o).y-center(p).y)<=CHAR_LENGTH*1.25;
  }).sort((a,b)=>Math.abs(wrappedDx(match,center(a).x,center(p).x))-Math.abs(wrappedDx(match,center(b).x,center(p).x)));
}
function combatHit(match,attacker,victim,damage=1,knock=260,reason='PUNCH!',opts={}){
  if(shieldedByPush(victim)){
    victim.perfectBlockReady=0.45; victim.parryCount=(victim.parryCount||0)+1;
    attacker.vx=-attacker.facing*(240+victim.parryCount*90);
    attacker.vy=Math.min(attacker.vy,-(220+victim.parryCount*70)); attacker.grounded=false;
    emit(match,'parry',center(victim).x,victim.y,'PARRY!','#ff7a00',{player:victim.index,parries:victim.parryCount});
    return 'parried';
  }
  // V17 Whiff-Punish: wer in der Recovery des Gegners trifft (er hat
  // zu Ende geschlagen und ist offen), macht +1 Schaden, mehr Knockback.
  const whiffPunish = (victim.punchCooldown||0) > 0.24 && !victim.pendingPunch;
  if (whiffPunish) { damage = Math.min(3, damage + 1); knock *= 1.35;
    emit(match,'whiffPunish',center(victim).x,victim.y-52,'WHIFF-PUNISH!','#ffe45e',{player:attacker.index}); }
  const status=hitPlayer(match,victim,reason,{lethal:true,damage,invuln:0.55});
  if(['hit','absorbed','life'].includes(status)){
    victim.stun=Math.max(victim.stun,0.42);
    victim.vx=attacker.facing*knock/moveOf(victim).weight; victim.vy=Math.min(victim.vy,-150/moveOf(victim).weight); victim.grounded=false;
    // V13.2 Combo-Zähler: Treffer im Fenster zählen hoch, Feedback
    // eskaliert (Hitlag/Shake/Zoom), Zähler-Anzeige oben im Bild.
    if(opts.combo===false){ attacker.comboHits=0; attacker.comboWindow=0; } // V52 Heavy keine Kombos
    else {
    attacker.comboHits = (attacker.comboWindow > 0 ? (attacker.comboHits || 0) : 0) + 1;
    attacker.comboWindow = 1.15;
    }
    if (opts.combo!==false && attacker.comboHits >= 2) {
      match.comboFx = { player: attacker.index, count: attacker.comboHits, life: 1.15, maxLife: 1.15 };
      match.hitstopTimer = Math.max(match.hitstopTimer, Math.min(HEAVY_V52.hitstopMax, 0.008 + attacker.comboHits * 0.002));
      if (attacker.comboHits >= 3) match.zoomPunch = Math.max(match.zoomPunch || 0, 0.55);
      emit(match,'comboHit',center(victim).x,victim.y-46,attacker.comboHits+'x KOMBO!','#ffd83d',{player:attacker.index,count:attacker.comboHits});
    }
    // V14.1 Hit-Confirm: Treffer verkuerzt die Punch-Erholung
    // (0.32 -> max 0.20s), Whiff bleibt bestrafbar. Kombos fliessen,
    // Button-Mashing ins Leere lohnt sich nicht.
    if (opts.combo!==false && attacker.punchCooldown > HEAVY_V52.quickHitRefund) attacker.punchCooldown = HEAVY_V52.quickHitRefund;
    attacker.squash = Math.min(attacker.squash || 0, -0.12);
    emit(match,'punchHit',center(victim).x,victim.y,'', '#ff7a00',{player:attacker.index,victim:victim.index,damage,combo:attacker.comboHits});
  }
  return status;
}

// V13.2 (Leon): Gegner haben 1 HP - jeder Treffer toetet. Punch/
// Richtungsangriff trifft Gegner in derselben Box wie Spieler.
function punchEnemies(match, p, inBox) {
  let killed = 0;
  for (const e of match.enemies) {
    if (e.state === 'dead') continue;
    if (e.type === 'plant' && e.exposed <= 0.1) continue; // versteckt im Portal
    if (!inBox(e.x + e.w / 2, e.y + e.h / 2)) continue;
    killEnemy(match, e, p);
    killed++;
  }
  if (killed) emit(match, 'enemyDown', center(p).x + p.facing * 60, center(p).y, '', '#ffd83d', { player: p.index, count: killed });
  return killed;
}
// V17 Spielgefuehl: Angriff hat lesbaren Startup (Antizipation 70ms,
// Windup-Frame + Sound/Flash-Event), dann Schlag, dann Recovery
// (Cooldown 0.42s, Whiff bestrafbar; Treffer refundet auf 0.26s).
// Perfekter Moment: Gegner kann in der Antizipation blocken/ausweichen.
function doPunch(match,p,charge=0){
  ensureHeavyState(p); if(p.punchCooldown>0 || p.heavyLock>0) return false; // Quick cancelt Heavy nicht
  const air=!p.grounded;
  if(air && p.airComboCount>=2 && !p.perfectShieldAir){ emit(match,'comboLimit',center(p).x,p.y,'LUFT-KOMBO MAX','#ffffff'); return false; }
  p.punchCooldown=charge>0.25?HEAVY_V52.quickChargeCooldown:HEAVY_V52.quickCooldown; p.punchTimer=HIT_VISUAL_V51.quickDuration; p.swingTimer=HIT_VISUAL_V51.quickDuration;
  startAttackVisual(p, p.backAttackIntent ? 'quickBack' : p.dirAttackIntent ? (p.dirAttackIntent<0?'quickUp':'quickDown') : (p.character==='eduard'&&p.eduardUpIntent)?'eduardUp':'quickFront', p.dirAttackIntent||0); p.swingKind=p.character==='mori'?'wand':'punch'; if(p.character==='eduard')p.eduardHairTimer=0.45; p.comboTimer=0.8;
  p.comboCount=(p.comboCount||0)+1; if(air)p.airComboCount=(p.airComboCount||0)+1;
  p.perfectShieldAir=false;
  p.pushTimer=0; p.blockHeld=0; // Angriff bricht Schild (nur verteidigend)
  p.pendingPunch={timer:0.07,charge};
  emit(match,'punchWindup',center(p).x+p.facing*30,center(p).y-30,'','#ffffff',{player:p.index,charge});
  return true;
}
function resolvePunch(match,p,charge=0){
  // V12.7 Richtungsangriffe Mori/Leon (wie Eduard nach oben, hier
  // oben UND unten): rechter Stick/Look-Up/Down NUR zusammen mit der
  // Angriffs-(Push-)Taste; Look allein bleibt Kamera. Mori schwingt
  // die Zauberstab-Maus, Leon den Heiligenschein. Faire Hitbox:
  // 1,35 (Mori 1,5) Charakterlängen vertikal, 0,8 horizontal, 1 Schaden
  // (Charge 2), gleicher Cooldown/Luft-Kombo-Zähler wie der Punch.
  if(p.dirAttackIntent && !(p.character==='eduard' && p.dirAttackIntent<0)){ // Eduard oben = Uppercut unten
    const dir=p.dirAttackIntent; p.dirAttackIntent=0;
    p.dirAttackTimer=0.42; p.dirAttackDir=dir;
    p.swingKind=(p.character==='mori'?'wand':'halo')+(dir<0?'Up':'Down');
    const spec=attackHitSpec(p.character,dir<0?'quickUp':'quickDown'); const vRange=spec.range;
    const targets=match.players.filter(o=>o!==p&&!o.eliminated&&
      Math.abs(wrappedDx(match,center(o).x,center(p).x))<=spec.halfCross &&
      (center(o).y-center(p).y)*dir>0 &&
      Math.abs(center(o).y-center(p).y)<=vRange)
      .sort((a,b)=>Math.abs(center(a).y-center(p).y)-Math.abs(center(b).y-center(p).y));
    const airQuick=!p.grounded;
    const label=p.character==='mori'
      ?(dir<0?'MAUS NACH OBEN!':'MAUS NACH UNTEN!')
      :p.character==='leon'
      ?(dir<0?'HEILIGENSCHEIN NACH OBEN!':'HEILIGENSCHEIN NACH UNTEN!')
      :(dir<0?(airQuick?'LUFT-QUICK OBEN!':'QUICK OBEN!'):(airQuick?'LUFT-QUICK UNTEN!':'QUICK UNTEN!'));
    // Luft-Quick variiert: oben steigt mit, unten spiket + bremst Fall
    if(airQuick && dir<0) p.vy=Math.min(p.vy,-260);
    if(airQuick && dir>0) p.vy=Math.max(p.vy,180);
    emit(match,'dirAttack',center(p).x,center(p).y+dir*vRange*0.7,label,
      p.character==='mori'?'#22e6ff':'#ffd83d',
      {player:p.index,dir,character:p.character,range:vRange/CHAR_LENGTH});
    punchEnemies(match,p,(ex,ey)=>Math.abs(wrappedDx(match,ex,center(p).x))<=spec.halfCross &&
      (ey-center(p).y)*dir>0 && Math.abs(ey-center(p).y)<=vRange);
    if(targets.length){
      const victim=targets[0];
      const status=combatHit(match,p,victim,charge>0.25?2:1,140,label);
      if(['hit','absorbed','life'].includes(status)){
        victim.vx*=0.35; victim.grounded=false;
        // Oben: Launch nach oben. Unten: Spike nach unten (am Boden
        // kleiner Bounce statt durch den Boden).
        victim.vy=dir<0?-740:(victim.y+p.h>=match.course.height-8?-300:820);
      }
    }
    return true;
  }
  if(p.character==='eduard' && p.eduardUpIntent){
    p.eduardUpIntent=false; p.eduardUpTimer=0.42; p.eduardHairTimer=0;
    const upSpec=attackHitSpec(p.character,'eduardUp'); const upRange=upSpec.range;
    const targets=match.players.filter(o=>o!==p&&!o.eliminated&&
      Math.abs(wrappedDx(match,center(o).x,center(p).x))<=upSpec.halfCross &&
      center(p).y-center(o).y>0 && center(p).y-center(o).y<=upRange);
    emit(match,'eduardUpPunch',center(p).x,p.y-40,'FAUST NACH OBEN!','#ffd83d',{player:p.index,range:1.25});
    punchEnemies(match,p,(ex,ey)=>Math.abs(wrappedDx(match,ex,center(p).x))<=upSpec.halfCross &&
      center(p).y-ey>0 && center(p).y-ey<=upRange);
    if(targets.length){
      const victim=targets[0];
      const status=combatHit(match,p,victim,(p.eduardForm||0)>=3?2:1,120*(1+(p.eduardForm||0)*0.2),'UPPERCUT!');
      if(['hit','absorbed','life'].includes(status)){victim.vy=-780-(p.eduardForm||0)*70;victim.vx*=0.35;victim.grounded=false;}
    }
    return true;
  }
  // V17 Quick nach hinten: Ellbogen/Rueckhandschlag, trifft hinter
  // dem Charakter, Knockback nach hinten, Luft = Rueckstoss vorwaerts.
  if(p.backAttackIntent){
    p.backAttackIntent=false; p.dirAttackTimer=0.42; p.dirAttackDir=0;
    const bSpec=attackHitSpec(p.character,'quickBack'); const bRange=bSpec.range, back=-p.facing;
    const bTargets=match.players.filter(o=>o!==p&&!o.eliminated&&
      Math.sign(wrappedDx(match,center(o).x,center(p).x)||back)===back &&
      Math.abs(wrappedDx(match,center(o).x,center(p).x))<=bRange &&
      Math.abs(center(o).y-center(p).y)<=bSpec.halfCross);
    emit(match,'dirAttack',center(p).x+back*bRange*0.6,center(p).y,
      p.grounded?'QUICK HINTEN!':'LUFT-QUICK HINTEN!','#ffd83d',{player:p.index,dir:0,back:true});
    punchEnemies(match,p,(ex,ey)=>Math.sign(wrappedDx(match,ex,center(p).x))===back &&
      Math.abs(wrappedDx(match,ex,center(p).x))<=bRange && Math.abs(ey-center(p).y)<=72);
    if(bTargets.length){
      const v=bTargets[0]; const st=combatHit(match,p,v,charge>0.25?2:1,240,'QUICK HINTEN!');
      if(['hit','absorbed','life'].includes(st)){ v.vx=back*300/moveOf(v).weight; v.grounded=false; }
    }
    if(!p.grounded) p.vx+=p.facing*140; // Luft: Rueckstoss
    return true;
  }
  // Luft-Quick vorne: kleiner Lunge (anders als Boden-Quick)
  if(!p.grounded) p.vx+=p.facing*110;
  const range=attackHitSpec(p.character,'quickFront').range; // V51 Visual = Hitbox
  const targets=opponentsInFront(match,p,range);
  emit(match,'punch',center(p).x+p.facing*range*0.6,center(p).y,'','#ff7a00',{player:p.index,combo:p.comboCount,charge});
  punchEnemies(match,p,(ex,ey)=>{
    const dx=wrappedDx(match,ex,center(p).x);
    return Math.sign(dx)===p.facing && Math.abs(dx)<=range && Math.abs(ey-center(p).y)<=72;
  });
  if(!targets.length) return true;
  const victim=targets[0];
  const dist=Math.abs(wrappedDx(match,center(victim).x,center(p).x));
  const formBonus=p.character==='eduard'?EDUARD_FORMS[p.eduardForm||0].damageBonus:0;
  const damage=Math.min(3,(charge>0.25?Math.max(1,Math.ceil(3*(1-dist/(range*1.25)))):1)+formBonus);
  const knock=(150+damage*55)/(1+p.comboCount*0.18)*(p.character==='eduard'?EDUARD_FORMS[p.eduardForm||0].knock:1);
  combatHit(match,p,victim,damage,knock,charge>0.25?'CHARGE-PUNCH!':'PUNCH!');
  p.vx*=0.92; // minimal movement influence
  return true;
}
// V13.1: same target box as doPunch (incl. Mori/Leon directional and
// Eduard up-punch), used to decide whether holding push auto-punches.
function punchTargetInRange(match,p){
  if(p.dirAttackIntent && !(p.character==='eduard' && p.dirAttackIntent<0)){ // Eduard oben = Uppercut unten
    const dir=p.dirAttackIntent;
    const vRange=attackHitSpec(p.character,dir<0?'quickUp':'quickDown').range;
    return match.players.some(o=>o!==p&&!o.eliminated&&
      Math.abs(wrappedDx(match,center(o).x,center(p).x))<=0.8*CHAR_LENGTH &&
      (center(o).y-center(p).y)*dir>0 &&
      Math.abs(center(o).y-center(p).y)<=vRange);
  }
  if(p.character==='eduard' && p.eduardUpIntent){
    return match.players.some(o=>o!==p&&!o.eliminated&&
      Math.abs(wrappedDx(match,center(o).x,center(p).x))<=attackHitSpec(p.character,'eduardUp').halfCross &&
      center(p).y-center(o).y>0 && center(p).y-center(o).y<=1.25*CHAR_LENGTH);
  }
  const range=attackHitSpec(p.character,'quickFront').range;
  return opponentsInFront(match,p,range).length>0;
}
function doGrab(match,p){
  const range=attackHitSpec(p.character,'grab').range; startAttackVisual(p,'grab',0); p.swingTimer=HIT_VISUAL_V51.grabDuration; p.swingKind='grab';
  const targets=opponentsInFront(match,p,range);
  if(!targets.length)return false;
  const victim=targets[0];
  victim.x=wrapX(match,center(p).x+p.facing*52-victim.w/2); victim.y=p.y;
  victim.vx=p.facing*180; victim.grabbedTimer=0.35; victim.stun=Math.max(victim.stun,0.35);
  emit(match,'grab',center(victim).x,victim.y,'GRAB!','#ff7a00',{player:p.index,victim:victim.index,range:range/CHAR_LENGTH});
  combatHit(match,p,victim,1,300,'GRAB-HIT!');
  return true;
}
function explodeNuke(match,nuke){
  burst(match,nuke.x,nuke.y,'#ff7a00',70,520); shockRing(match,nuke.x,nuke.y,'rgba(255,122,0,.95)',NUKE_BLAST_RADIUS_V51);
  match.shakeTimer=Math.max(match.shakeTimer,0.5);
  emit(match,'nukeExplode',nuke.x,nuke.y,'NUKE!','#ff7a00',{player:nuke.owner,radius:NUKE_BLAST_RADIUS_V51});
  for(const victim of match.players){
    if(victim.eliminated)continue;
    const d=Math.hypot(wrappedDx(match,center(victim).x,nuke.x),center(victim).y-nuke.y);
    if(d<=NUKE_BLAST_RADIUS_V51){
      // Insta-kill: bypass tank/ability/size layers, shield/core/spawn still negate via hitPlayer checks first
      if(victim.shieldTimer>0||victim.invincibleTimer>0||victim.spawnProtectTimer>0){ hitPlayer(match,victim,'NUKE!',{lethal:true}); continue; }
      dropSprites(match,victim,'NUKE!'); loseLife(match,victim);
    }
  }
  for(const e of match.enemies){
    const d=Math.hypot(wrappedDx(match,e.x+e.w/2,nuke.x),e.y+e.h/2-nuke.y);
    if(d<=NUKE_BLAST_RADIUS_V51 && e.state!=='dead') killEnemy(match,e,match.players[nuke.owner]);
  }
}
// V13.1: thresholds eased 0.8/1.6/2.4 -> 0.7/1.4/2.1 (charge was slow).
export function eduardStageFor(charge){ return charge>=2.1?3:charge>=1.4?2:charge>=0.7?1:0; }
export function eduardFormStats(form){ return EDUARD_FORMS[Math.max(0,Math.min(3,form||0))]; }
// V12.6: release of a charged throw activates the visible form. The
// transform window is brief and vulnerable (hitPlayer interrupts it);
// afterwards the form persists, then visibly reverts into cooldown.
function activateEduardForm(match,p,stage){
  if(stage<=0) return;
  const stats=EDUARD_FORMS[stage];
  p.eduardForm=stage; p.eduardStage=stage; p.eduardFormPeak=stage;
  p.eduardFormTimer=stats.duration; p.eduardTransformTimer=0.45; p.eduardFormCooldown=0;
  if(stage>=3) match.shakeTimer=Math.max(match.shakeTimer,0.35);
  burst(match,center(p).x,center(p).y,'#ffd83d',22+stage*10,300+stage*60);
  shockRing(match,center(p).x,center(p).y,'rgba(255,216,61,.9)');
  emit(match,'eduardTransform',center(p).x,p.y-30,stage>=3?'MAX-PUMP-FORM!':`PUMP-FORM ${stage}!`,'#ffd83d',{player:p.index,stage,duration:stats.duration});
}
function throwDumbbell(match,p,input={}){
  const c=center(p), stage=p.eduardStage||0;
  let dx=(input.lookRight||input.right?1:0)-(input.lookLeft||input.left?1:0);
  let dy=(input.lookDown||input.down?1:0)-(input.lookUp||input.up?1:0);
  if(!dx&&!dy)dx=p.facing;
  const len=Math.hypot(dx,dy);dx/=len;dy/=len;
  const speed=640+stage*90; // V13: Eduard war Schwächling (35%)
  match.projectiles.push({type:'dumbbell',x:c.x+dx*38,y:c.y+dy*38-8,w:34,h:34,vx:dx*speed,vy:dy*speed,owner:p.index,life:2.2,bounces:stage>=1?1:0,grounded:false,rot:0,gravity:dy===0?420:120,damage:1+stage,stage});
  emit(match,'dumbbell',c.x,c.y,stage?`POWER-STUFE ${stage}!`:'HANTEL!','#ffd83d',{player:p.index,stage,damage:1+stage,dx,dy});
  p.eduardCharge=0;p.animItemTimer=0.3;setNeutralCd(p,1.5);
  if(stage>0) activateEduardForm(match,p,stage); else if((p.eduardForm||0)===0)p.eduardStage=0;
  return true;
}
// V52 Heavy: oben Recovery (3x Hoehe, individuell), unten Tritt,
// Seite Move, neutral Projektil (signatureAction). Keine Kombos.
function heavyDirectional(match,p,dir){
  p.pushTimer=0; p.blockHeld=0;
  p.pendingHeavy={timer:0.14,dir};
  p.swingTimer=HIT_VISUAL_V51.heavyDuration; p.swingKind='heavy'+(dir<0?'Up':'Down');
  startAttackVisual(p, dir<0?'heavyUp':'heavyKick', dir);
  emit(match,'heavyWindup',center(p).x,center(p).y+dir*40,'','#ffffff',{player:p.index,dir});
  return true;
}
function resolveHeavy(match,p,dir){
  const c=center(p);
  if(dir<0){
    const vy=heavyUpVelocity(p.character);
    if(!p.grounded && p.heavyUpUsed){ /* Recovery nur 1x pro Luftphase */ }
    else { if(!p.grounded)p.heavyUpUsed=true; p.vy=vy; p.grounded=false; }
    const vRange=attackHitSpec(p.character,'heavyUp').range;
    emit(match,'heavyAttack',c.x,c.y-vRange*0.6,'RECOVERY!','#ff7a00',{player:p.index,dir,vy});
    punchEnemies(match,p,(ex,ey)=>Math.abs(wrappedDx(match,ex,c.x))<=0.9*CHAR_LENGTH && c.y-ey>0 && c.y-ey<=vRange);
    const t=match.players.filter(o=>o!==p&&!o.eliminated&&
      Math.abs(wrappedDx(match,center(o).x,c.x))<=0.9*CHAR_LENGTH &&
      c.y-center(o).y>0 && c.y-center(o).y<=vRange);
    if(t.length){ const v=t[0]; const st=combatHit(match,p,v,2,200,'HEAVY OBEN!',{combo:false});
      if(['hit','absorbed','life'].includes(st)){v.vy=-860;v.vx*=0.3;v.grounded=false;} }
    return true;
  }
  // Heavy unten = Tritt: Boden Sweep-Kick vorwaerts, Luft Dive-Kick.
  const spec=attackHitSpec(p.character,'heavyKick'), range=spec.range;
  if(!p.grounded){ p.vy=Math.max(p.vy,520); p.vx+=p.facing*180; }
  else p.vx+=p.facing*160;
  emit(match,'heavyAttack',c.x+p.facing*range*0.6,c.y+34,'HEAVY-TRITT!','#ffd83d',{player:p.index,dir,kick:true});
  const inKick=(ex,ey)=>{const dx=wrappedDx(match,ex,c.x);
    return Math.sign(dx||p.facing)===p.facing && Math.abs(dx)<=range &&
      ey-c.y>-20 && ey-c.y<=spec.halfCross+42;};
  punchEnemies(match,p,inKick);
  const t=match.players.filter(o=>o!==p&&!o.eliminated&&inKick(center(o).x,center(o).y));
  if(t.length){ const v=t[0]; const st=combatHit(match,p,v,2,320,'HEAVY-TRITT!',{combo:false});
    if(['hit','absorbed','life'].includes(st)){
      v.vx=p.facing*460/moveOf(v).weight;
      v.vy=p.grounded?-260:760; v.grounded=false; } }
  return true;
}
const HEAVY_SIDE_NAMES={leon:'KETTEN-WHIP!',mori:'MAUS-SWEEP!',eduard:'HANTEL-SWING!',
  astronaut:'JETPACK-RAMM!',ninja:'SHURIKEN-SCHNITT!',cowboy:'LASSO-SCHWUNG!',
  waldlaeuferin:'BOGEN-SCHLAG!',piratin:'SAEBEL-HIEB!',ritter:'SCHILD-STOSS!',
  roboter:'KERN-PULS!',magierin:'STAB-SCHWUNG!',samurai:'KATANA-HIEB!',
  wikingerin:'AXT-HIEB!',detektiv:'LUPEN-SCHLAG!',rennfahrerin:'TURBO-RAMM!',
  cyberpunk:'CHROM-SCHNITT!'};
function heavySideMove(match,p,input={}){
  p.pushTimer=0; p.blockHeld=0;
  const side=input.lookLeft?-1:input.lookRight?1:p.facing;
  p.facing=side;
  const c=center(p), spec=attackHitSpec(p.character,'heavySide'), range=spec.range;
  p.swingTimer=HIT_VISUAL_V51.signatureDuration; p.swingKind='heavySide';
  startAttackVisual(p,'heavySide',0);
  p.vx+=side*(p.character==='rennfahrerin'?430:p.character==='astronaut'?300:190);
  if(p.character==='ritter')p.shieldTimer=Math.max(p.shieldTimer||0,0.55);
  if(p.character==='detektiv'){p.smokeTimer=Math.max(p.smokeTimer||0,0.7);}
  const label=HEAVY_SIDE_NAMES[p.character]||'HEAVY SEITE!';
  emit(match,'heavyAttack',c.x+side*range*0.6,c.y,label,'#ff7a00',{player:p.index,dir:0,side:true});
  const inBox=(ex,ey)=>{const dx=wrappedDx(match,ex,c.x);
    return Math.sign(dx||side)===side && Math.abs(dx)<=range && Math.abs(ey-c.y)<=spec.halfCross;};
  punchEnemies(match,p,inBox);
  const t=match.players.filter(o=>o!==p&&!o.eliminated&&inBox(center(o).x,center(o).y));
  if(t.length){const v=t[0];const st=combatHit(match,p,v,2,340,label,{combo:false});
    if(['hit','absorbed','life'].includes(st)){v.vx=side*480/moveOf(v).weight;v.vy=Math.min(v.vy,-240);v.grounded=false;}}
  return true;
}
function setNeutralCd(p,sec){ensureHeavyState(p);p.heavyCd.neutral=Math.max(p.heavyCd.neutral||0,sec);p.signatureCooldown=p.heavyCd.neutral;}
// Neutral Heavy = Projektil werfen (Signatur-Projektil je Charakter).
function signatureAction(match,p,input={}){
  p.pushTimer=0; p.blockHeld=0;
  const c=center(p), sig=signatureItemFor(p.character);
  p.swingTimer=HIT_VISUAL_V51.signatureDuration; p.swingKind=sig; startAttackVisual(p,'heavyNeutral',0);
  if(p.character==='leon'){
    p.animItemTimer=0.35;
    const RANGE=6*CHAR_LENGTH;
    let victim=null, best=Infinity;
    for(const o of match.players){
      if(o===p||o.eliminated)continue;
      const d=Math.hypot(wrappedDx(match,center(o).x,c.x),center(o).y-c.y);
      if(d<best){best=d;victim=o;}
    }
    if(!victim||best>RANGE){
      let foe=null, foeD=Infinity;
      for(const e of match.enemies){
        if(e.state==='dead')continue;
        if(e.type==='plant'&&e.exposed<=0.1)continue;
        const d=Math.hypot(wrappedDx(match,e.x+e.w/2,c.x),e.y+e.h/2-c.y);
        if(d<foeD){foeD=d;foe=e;}
      }
      if(foe&&foeD<=RANGE){
        setNeutralCd(p,2.4);
        p.facing=wrappedDx(match,foe.x+foe.w/2,c.x)>=0?1:-1;
        match.chains.push({x:foe.x+foe.w/2,y:foe.y+foe.h/2,fromX:c.x+p.facing*40,fromY:c.y-6,facing:p.facing,
          owner:p.index,life:0.7,maxLife:0.7,hit:true,victim:-1,morningstar:true,autoAim:true});
        emit(match,'chainStun',foe.x+foe.w/2,foe.y+foe.h/2,'MORGENSTERN-KETTE!','#ffd83d',{player:p.index,range:6,morningstar:true,autoAim:true,enemy:foe.type});
        killEnemy(match,foe,p);
        return true;
      }
      setNeutralCd(p,1.5);
      const tx=wrapX(match,c.x+p.facing*3*CHAR_LENGTH);
      match.chains.push({x:tx,y:c.y,fromX:c.x+p.facing*40,fromY:c.y-6,facing:p.facing,
        owner:p.index,life:0.55,maxLife:0.55,hit:false,victim:-1,morningstar:true,autoAim:true});
      emit(match,'chainStun',tx,c.y,'KETTE DANEBEN!','#b388ff',{player:p.index,range:6,morningstar:true,autoAim:true,hit:false});
      return true;
    }
    setNeutralCd(p,2.4);
    p.facing=wrappedDx(match,center(victim).x,c.x)>=0?1:-1;
    const vc=center(victim);
    const chain={x:vc.x,y:vc.y,fromX:c.x+p.facing*40,fromY:c.y-6,facing:p.facing,
      owner:p.index,life:0.7,maxLife:0.7,hit:false,victim:victim.index,morningstar:true,autoAim:true};
    match.chains.push(chain);
    emit(match,'chainStun',vc.x,vc.y,'MORGENSTERN-KETTE!','#ffd83d',{player:p.index,range:6,morningstar:true,autoAim:true,victim:victim.index});
    const shielded=shieldedByPush(victim)||(victim.blockHeld||0)>0||
      victim.shieldTimer>0||victim.invincibleTimer>0||victim.spawnProtectTimer>0;
    if(shielded){
      victim.perfectBlockReady=0.45;
      emit(match,'chainBlocked',vc.x,victim.y,'KETTE GEBLOCKT!','#8fd0ff',{player:p.index,victim:victim.index});
      return true;
    }
    victim.chainStunTimer=2; victim.stun=Math.max(victim.stun,2);
    victim.vx=0; if(victim.grounded)victim.vy=0; victim.gliderOpen=false;
    chain.hit=true; chain.life=2.25; chain.maxLife=2.25;
    const nuke=match.nukes?.find(n=>n.owner===victim.index);
    if(nuke){nuke.uncontrolled=true;
      emit(match,'nukeUncontrolled',nuke.x,nuke.y,'NUKE UNKONTROLLIERT!','#ff7a00',{player:p.index,victim:victim.index});}
    emit(match,'stunned',vc.x,victim.y,'2s GESTUNNT!','#b388ff',{player:p.index,victim:victim.index,duration:2});
    return true;
  }
  if(p.character==='mori'){
    const active=match.nukes.find(n=>n.owner===p.index);
    if(active){ detonateNuke(match,p,active); return true; }
    if(p.nukeCooldown>0)return false;
    p.nukeCooldown=4; p.animItemTimer=0.35; setNeutralCd(p,4);
    match.nukes.push({x:c.x+p.facing*60,y:c.y-30,vx:p.facing*190,vy:-40,owner:p.index,fuse:10,life:10,rot:0});
    emit(match,'nukeLaunch',c.x,c.y,'NUKE!','#ff7a00',{player:p.index,cooldown:4});
    return true;
  }
  if(p.character==='eduard') return throwDumbbell(match,p,input);
  const cd = SIGNATURE_COOLDOWNS[sig] ?? 1;
  if (sig === 'grenade') {
    if (match.grenades.filter(g => g.owner === p.index).length >= 2) return false;
    match.grenades.push({ x: c.x + p.facing * 34, y: c.y - 14, w: 28, h: 28,
      vx: p.facing * 520 + p.vx * 0.35, vy: -385, owner: p.index,
      fuse: 1.6, life: 1.6, grounded: false, impactDone: false,
      impactVictims: [], armTimer: 0.25, rot: 0 });
    emit(match, 'grenade', c.x, c.y, '', '#ffffff', { player: p.index });
  } else if (sig === 'shuriken') {
    match.projectiles.push({ type: 'shuriken', x: c.x + p.facing * 32, y: c.y - 6,
      w: 26, h: 26, vx: p.facing * 825, vy: 0, owner: p.index, life: 2.4,
      bounces: 2, grounded: false, rot: 0, gravity:0 });
    emit(match, 'shuriken', c.x, c.y, '', '#ffffff', { player: p.index });
  } else if (sig === 'frost') {
    if (match.projectiles.filter(pr => pr.owner === p.index && pr.type === 'frost').length >= 2) return false;
    match.projectiles.push({ type: 'frost', x: c.x + p.facing * 32, y: c.y - 12,
      w: 30, h: 30, vx: p.facing * 465 + p.vx * 0.25, vy: -265, owner: p.index,
      life: 2.6, bounces: 0, grounded: false, rot: 0, gravity:1250 });
    emit(match, 'frost', c.x, c.y, '', '#ffffff', { player: p.index });
  } else if (['lasso','leafarrow','cannon','katana','axe','hack','shield','core','smoke','turbo'].includes(sig)) {
    if (!genericProjectile(match, p, sig)) return false;
  } else return false;
  setNeutralCd(p, Math.max(HEAVY_V52.cooldown.neutral, Math.min(cd, 2.4)));
  p.actionCooldown = 0.3;
  p.animItemTimer = 0.24;
  return true;
}
function detonateNuke(match,p,nuke){
  // V52: Zuenden spawnt NIE direkt eine neue Rakete. Neutral-Heavy
  // bekommt frischen Cooldown + Lock, erst danach darf neu gestartet
  // werden (frischer Druck, kein Halten/Auto-Retrigger).
  nuke.fuse=0; ensureHeavyState(p);
  p.nukeCooldown=2.4;
  p.heavyCd.neutral=2.4; p.signatureCooldown=2.4; p.heavyLock=Math.max(p.heavyLock||0,0.4); p.heavyKind='neutral';
  emit(match,'nukeDetonate',nuke.x,nuke.y,'NUKE GEZUENDET!','#ff7a00',{player:p.index});
  return true;
}
// V52 Heavy-Router: gleiche Heavy = eigener Cooldown (nicht spam-bar),
// andere Heavy = direkt danach (Buffer, kein Cancel der laufenden).
export function startHeavy(match,p,kind,input={}){
  ensureHeavyState(p);
  const activeNuke = kind==='neutral' && p.character==='mori' &&
    match.nukes?.some(n=>n.owner===p.index);
  if(!activeNuke && (p.heavyCd[kind]||0)>0) return false;
  const quickActive=p.attackVisual && String(p.attackVisual.kind).startsWith('quick') &&
    p.attackVisual.timer>p.attackVisual.duration*0.38;
  if(p.heavyLock>0 || quickActive){
    if(kind!==p.heavyKind) p.heavyBuffer={kind,input:{...input}};
    return 'buffered';
  }
  p.heavyKind=kind; p.heavyLock=HEAVY_V52.lock[kind]||0.5;
  if(kind!=='neutral') p.heavyCd[kind]=HEAVY_V52.cooldown[kind];
  let ok=false;
  if(kind==='up') ok=heavyDirectional(match,p,-1);
  else if(kind==='down') ok=heavyDirectional(match,p,1);
  else if(kind==='side') ok=heavySideMove(match,p,input);
  else ok=signatureAction(match,p,input);
  if(!ok){p.heavyLock=0;p.heavyKind=null;if(kind!=='neutral')p.heavyCd[kind]=0;}
  return ok;
}
function genericProjectile(match,p,type){
  const c=center(p);
  const specs={
    lasso:{vx:620,vy:-80,gravity:300,life:1.2}, leafarrow:{vx:760,vy:-120,gravity:500,life:1.6},
    cannon:{vx:560,vy:-260,gravity:900,life:2}, katana:{vx:720,vy:0,gravity:0,life:0.55},
    axe:{vx:600,vy:-420,gravity:1100,life:2}, hack:{vx:680,vy:0,gravity:0,life:1.4},
    shield:{vx:540,vy:-160,gravity:500,life:1.8}, core:{vx:600,vy:-120,gravity:250,life:1.8},
    smoke:{vx:520,vy:-300,gravity:800,life:1.8}, turbo:{vx:760,vy:-60,gravity:150,life:1.4}
  };
  const sp=specs[type]; if(!sp)return false;
  match.projectiles.push({type,x:c.x+p.facing*34,y:c.y-8,w:28,h:28,vx:p.facing*sp.vx+p.vx*0.2,vy:sp.vy,owner:p.index,life:sp.life,bounces:type==='axe'||type==='shield'?1:0,grounded:false,rot:0,gravity:sp.gravity});
  emit(match,type,c.x,c.y,'','#ff7a00',{player:p.index});
  return true;
}

function stepPlayer(match, p, input, dt) {
  const course = match.course;
  p.coyote = Math.max(0, p.coyote - dt);
  p.perfectWindow = Math.max(0, p.perfectWindow - dt);
  // A jump pressed during the short ground-pound landing stun stays
  // buffered and fires the moment the stun ends (input buffering).
  if (!(p.stun > 0 && p.grounded)) p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.poundCooldown = Math.max(0, (p.poundCooldown || 0) - dt);
  p.animHitTimer = Math.max(0, (p.animHitTimer || 0) - dt);
  p.swingTimer = Math.max(0, (p.swingTimer || 0) - dt);
  if (p.attackVisual) { p.attackVisual.timer -= dt; if (p.attackVisual.timer <= 0 || (p.stun > 0 && p.attackVisual.duration - p.attackVisual.timer < p.attackVisual.activeAt)) p.attackVisual = null; }
  p.hitFlashTimer = Math.max(0, (p.hitFlashTimer || 0) - dt);
  p.animItemTimer = Math.max(0, (p.animItemTimer || 0) - dt);
  p.poundCancelTimer = Math.max(0, (p.poundCancelTimer || 0) - dt);
  p.wallTimer = Math.max(0, p.wallTimer - dt);
  p.longJumpIntent = Math.max(0, (p.longJumpIntent || 0) - dt);
  p.backflipTimer = Math.max(0, (p.backflipTimer || 0) - dt);
  p.swimStrokeTimer = Math.max(0, (p.swimStrokeTimer || 0) - dt);
  p.squash = approach(p.squash, 0, dt * 3.4); // V12.7 squash recovers faster
  p.flipTimer = Math.max(0, p.flipTimer - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  tickSpawnProtection(match, p, dt);
  p.actionCooldown = Math.max(0, p.actionCooldown - dt);
  p.landTimer = Math.max(0, p.landTimer - dt);
  p.jumpTimer = Math.max(0, p.jumpTimer - dt);
  p.skidTimer = Math.max(0, p.skidTimer - dt);
  p.wallJumpTimer = Math.max(0, p.wallJumpTimer - dt);
  p.airTime = p.grounded ? 0 : p.airTime + dt;
  p.shellDashTimer = Math.max(0, p.shellDashTimer - dt);
  p.smokeTimer = Math.max(0, p.smokeTimer - dt);
  p.slowTimer = Math.max(0, p.slowTimer - dt);
  p.pushCooldown = Math.max(0, p.pushCooldown - dt);
  p.pushTimer = Math.max(0, p.pushTimer - dt);
  if (p.shieldTimer > 0) {
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.shieldTimer <= 0 && p.ability === 'shield') {
      p.ability = null;
      syncForm(match, p, true);
      emit(match, 'powerup', center(p).x, p.y - 24, 'SCHILD VORBEI', '#8fd0ff');
    }
  }
  if (p.consumeTimer > 0) {
    p.consumeTimer = Math.max(0, p.consumeTimer - dt);
    if (p.consumeTimer <= 0) {
      // Finished drinking: toss the empty can as physics debris
      // (lies around ~4s, no collision, then fades via life).
      if (p.consumeKind === 'can') {
        match.debris.push({
          kind: 'can', x: center(p).x + p.facing * 18, y: center(p).y - 8,
          w: 22, h: 28, vx: p.facing * 265 + p.vx * 0.3, vy: -250,
          life: 4, grounded: false, rot: 0, vr: p.facing * 9
        });
        emit(match, 'kick', center(p).x, center(p).y);
      }
      p.consumeKind = null;
    }
  }
  p.blinkTimer -= dt;
  if (p.blinkTimer < -0.13) p.blinkTimer = 2.2 + rand(match) * 3.2;
  p.inWater = (() => {
    const seg = pitSegmentAt(course, center(p).x);
    return !!(seg && seg.water && p.y + p.h > WATER_Y);
  })();
  if (p.inWater) { p.groundPounding = false; p.poundHover = 0; }
  if (input.jumpPressed) p.jumpBuffer = PHYS.jumpBufferTime;
  // V13.1: long-jump combo press buffers like a jump press.
  if (input.longJumpPressed) { p.jumpBuffer = PHYS.jumpBufferTime; p.longJumpIntent = PHYS.jumpBufferTime; }

  if (p.grounded) {
    p.coyote = PHYS.coyoteTime;
    if (p.chainTimer > 0) {
      p.chainTimer -= dt;
      if (p.chainTimer <= 0 || Math.abs(p.vx) < 255) { p.chainTimer = 0; p.chainStage = 0; }
    }
  }

  { ensureHeavyState(p);
    if((p.signatureCooldown||0)>(p.heavyCd.neutral||0))p.heavyCd.neutral=p.signatureCooldown;
    const prevCd=p.heavyCd.neutral||0;
    if(prevCd>=0.9) p._cdWasLong=true;
    for(const k of ['side','up','down','neutral']) p.heavyCd[k]=Math.max(0,(p.heavyCd[k]||0)-dt);
    p.signatureCooldown=p.heavyCd.neutral; // HUD zeigt Neutral-Heavy
    if(prevCd>0&&p.heavyCd.neutral<=0&&p._cdWasLong&&match.state==='playing'){
      p._cdWasLong=false;
      emit(match,'cooldownReady',center(p).x,p.y-26,'BEREIT!','#8dff6b',{player:p.index,character:p.character});
    }
    if(p.heavyLock>0){ p.heavyLock=Math.max(0,p.heavyLock-dt);
      if(p.heavyLock<=0){ const buf=p.heavyBuffer; p.heavyBuffer=null; p.heavyKind=null;
        if(buf && p.stun<=0 && !p.eliminated) startHeavy(match,p,buf.kind,buf.input); } }
  }
  p.nukeCooldown=Math.max(0,(p.nukeCooldown||0)-dt);
  p.punchCooldown=Math.max(0,(p.punchCooldown||0)-dt);
  p.punchTimer=Math.max(0,(p.punchTimer||0)-dt);
  if(p.grounded){p.heavyUpUsed=false;p.airJumpsUsed=0;}
  p.comboAttackCooldown=Math.max(0,(p.comboAttackCooldown||0)-dt);
  if(p.comboSeqTimer>0){p.comboSeqTimer-=dt;if(p.comboSeqTimer<=0)p.comboSeq=[];}
  if(p.pendingHeavy){
    if(p.stun>0||p.eliminated) p.pendingHeavy=null;
    else { p.pendingHeavy.timer-=dt;
      if(p.pendingHeavy.timer<=0){ const d=p.pendingHeavy.dir; p.pendingHeavy=null; resolveHeavy(match,p,d); } }
  }
  if(p.pendingPunch){
    if(p.stun>0||p.eliminated) p.pendingPunch=null; // Antizipation unterbrochen
    else { p.pendingPunch.timer-=dt;
      if(p.pendingPunch.timer<=0){ const ch=p.pendingPunch.charge; p.pendingPunch=null; resolvePunch(match,p,ch); } }
  }
  p.perfectBlockReady=Math.max(0,(p.perfectBlockReady||0)-dt);
  p.potionTimer=Math.max(0,(p.potionTimer||0)-dt);
  p.comboTimer=Math.max(0,(p.comboTimer||0)-dt); if(p.comboTimer<=0){p.comboCount=0;if(p.grounded)p.airComboCount=0;}
  if(p.grounded)p.airComboCount=0;
  if(p.chainStunTimer>0){p.chainStunTimer-=dt; if(p.chainStunTimer<=0)p.stun=Math.min(p.stun,0);}
  if(p.character==='mori'){
    p.emotionTimer-=dt;
    if(p.emotionTimer<=0){p.emotionTimer=1.4+rand(match)*2.2;
      const emotions=[['wuetend','#ff4757'],['sauer','#ff7a00'],['traurig','#45d2ff'],['beschaemt','#ff9db0'],['verliebt','#ff2e88'],['neutral','#22e6ff']];
      const e=emotions[Math.floor(rand(match)*emotions.length)];p.emotion=e[0];p.emotionColor=e[1];}
  }
  p.eduardBlockTimer=Math.max(0,(p.eduardBlockTimer||0)-dt);
  // V12.6 form timers: transform window, active form, revert + cooldown.
  if(p.character==='eduard'){
    p.eduardTransformTimer=Math.max(0,(p.eduardTransformTimer||0)-dt);
    p.eduardFormCooldown=Math.max(0,(p.eduardFormCooldown||0)-dt);
    if((p.eduardForm||0)>0){
      p.eduardFormTimer-=dt;
      if(p.eduardFormTimer<=0){
        const peak=p.eduardForm;
        p.eduardForm=0;p.eduardStage=0;p.eduardFormTimer=0;
        p.eduardFormCooldown=EDUARD_FORMS[peak].cooldown;
        burst(match,center(p).x,center(p).y,'#c8ccd4',14,180);
        emit(match,'eduardFormEnd',center(p).x,p.y-24,'BASISFORM','#c8ccd4',{player:p.index,stage:peak,cooldown:p.eduardFormCooldown});
      }
    }
  }
  p.eduardHairTimer=Math.max(0,(p.eduardHairTimer||0)-dt); p.eduardUpTimer=Math.max(0,(p.eduardUpTimer||0)-dt); p.dirAttackTimer=Math.max(0,(p.dirAttackTimer||0)-dt);
  // V13.1: Eduard may crawl-charge at sneak speed (was: stand still,
  // |vx|<30 and vx forced to 0). Crawl direction is limited to his
  // facing - sliding/knocked backward does not charge.
  if(p.character==='eduard' && input.action && !input.lookUp && !input.up && !input.lookDown && !input.down && !input.lookLeft && !input.lookRight && p.grounded && Math.abs(p.vx)<140 &&
      (p.vx===0 || Math.sign(p.vx)===p.facing) && p.stun<=0){
    const cap=(p.eduardFormCooldown||0)>0?0.69:3; // cooldown: stage-0 throw only (<0.7)
    p.eduardCharge=Math.min(cap,(p.eduardCharge||0)+dt);
    const st=eduardStageFor(p.eduardCharge);
    if(st>(p.eduardStage||0)){p.eduardStage=st;emit(match,'eduardStage',center(p).x,p.y,`PUMP-FORM ${st} LÄDT …`,'#ffd83d',{player:p.index,stage:st});burst(match,center(p).x,center(p).y,'#ffd83d',18,260);if(st>=2)match.shakeTimer=Math.max(match.shakeTimer,0.12+st*0.06);}
    if(Math.abs(p.vx)<=30 && !input.sneak) p.vx=0; // standing charge stays planted
  }
  if(p.character==='eduard' && !input.action && p.prevAction && p.eduardCharge>0){
    if(registerComboInput(match,p,'H',input)) p.eduardCharge=0;
    else if(heavyReady(p,'neutral')) startHeavy(match,p,'neutral',input); else p.eduardCharge=0;
  }
  p.prevAction=!!input.action;
  const activeNuke=match.nukes?.find(n=>n.owner===p.index);
  // V12.7: gestunt / unkontrolliert = kein Steuern, kein Zünden,
  // Mori ist nicht mehr eingefroren, Nuke fliegt geradeaus weiter.
  if(activeNuke && !activeNuke.uncontrolled && p.stun<=0){
    p.vx=0;p.vy=0;p.grounded=true;
    const sx=(input.lookRight||input.right?1:0)-(input.lookLeft||input.left?1:0);
    const sy=(input.lookDown||input.down?1:0)-(input.lookUp||input.up?1:0);
    if(sx||sy){const len=Math.hypot(sx,sy);activeNuke.vx=sx/len*230;activeNuke.vy=sy/len*230;}
    if(input.itemPressed||input.actionPressed)detonateNuke(match,p,activeNuke);
    updateAnimation(p,dt,match); return;
  }
  const stunned = p.stun > 0;
  const dir = stunned ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);

  if (p.climbGrace > 0) p.climbGrace -= dt;
  // Climbing replaces normal movement (no gravity, x locked to the
  // vine/rope), steered with up/down; jump leaps off anywhere.
  if (p.climbing) { p.prevPound = input.pound; stepClimbing(match, p, input, dt); return; }
  if (!stunned && tryStartClimb(match, p, input)) {
    stepClimbing(match, p, input, dt);
    return;
  }
  p.climbTimer = 0;

  // V9 animation cancel: pressing jump again before landing cancels
  // the ground pound in both phases (hover and fall) into a clean
  // jump/fall. Against a wall it becomes a wall jump. The cancel
  // consumes the jump press (no double jump afterwards) and starts a
  // short pound cooldown, so pound -> cancel -> pound cannot loop.
  // Input-level rule: identical for touch, controller and keyboard.
  if (!stunned && input.jumpPressed && !p.grounded &&
      (p.poundHover > 0 || p.groundPounding)) {
    const wasHover = p.poundHover > 0;
    p.poundHover = 0; p.groundPounding = false;
    p.poundCooldown = 0.35; p.poundCancelTimer = 0.32;
    p.jumpBuffer = 0; p.flipTimer = 0; p.squash = -0.22;
    if (p.wallTimer > 0 && p.wallDir !== 0) {
      p.vx = -p.wallDir * PHYS.wallJumpVelocityX;
      p.vy = -PHYS.wallJumpVelocity;
      p.facing = -p.wallDir; p.wallTimer = 0; p.wallSliding = false;
      p.wallJumpTimer = 0.24;
    } else {
      if (dir !== 0) { p.facing = dir; p.vx = dir * 285; }
      p.vy = wasHover ? -735 : -640;
    }
    p.jumpTimer = 0.22;
    dustPuff(match, center(p).x, center(p).y + 16, -p.facing, 4);
    emit(match, 'poundCancel', center(p).x, p.y, 'CANCEL!', '#bdeaff',
      { player: p.index, hover: wasHover });
  }
  // V8.1: pound only via its own (mappable, deletable) action — sneak/down
  // alone never triggers it unless the player bound pound there.
  if (!stunned && p.character==='eduard' && (input.poundPressed || (input.pound && !p.prevPound)) &&
      (p.poundHover > 0 || p.groundPounding)) {
    // Eduard cancels his own pump pound by pressing pound again.
    p.poundHover=0;p.groundPounding=false;p.vy=-420;p.poundCooldown=0.35;
    emit(match,'eduardPoundCancel',center(p).x,p.y,'PUMP-CANCEL!','#ffd83d',{player:p.index});
  } else if (!stunned && (input.poundPressed || (input.pound && !p.prevPound)) &&
      (!p.grounded || p.character==='eduard') && !p.longJumping && p.poundHover <= 0 && !p.groundPounding &&
      p.poundCooldown <= 0) {
    if(p.character==='eduard'){
      // Precise timing: 180ms block window (V13.1, was 120ms), pound continues regardless.
      p.eduardBlockTimer=0.18; p.eduardHairTimer=0.3;
      if(p.grounded){p.vy=-520;p.grounded=false;}
      emit(match,'eduardPump',center(p).x,p.y,'AUF PUMP!','#ffd83d',{player:p.index,blockWindow:0.18});
    }
    endSpawnProtection(match, p, 'attack'); // pound start = attack
    p.poundHover = PHYS.groundPoundHover;
    p.vx = 0; p.vy = 0; p.squash = -0.2;
    startFlip(p, p.facing, PHYS.groundPoundHover + 0.06);
    emit(match, 'groundPound', center(p).x, p.y, '', '#ffffff', { player: p.index });
  }
  p.prevSneak = input.sneak;
  p.prevPound = input.pound;

  p.crouching = !stunned && input.sneak && p.grounded;
  p.sneakTime = p.crouching ? p.sneakTime + dt : 0;
  const baseH = (FORM_SIZE[p.form] || FORM_SIZE.small).h;
  // V15 ducken ohne Schrumpfen: fair duck hitbox 75% of standing
  // height (was 68%): small 56->42 (was 38), big 72->54 (was 49).
  // Same for every character; width unchanged, no tiny-target exploit.
  const targetHeight = p.crouching ? Math.round(baseH * 0.75) : baseH;
  if (targetHeight !== p.h) { p.y += p.h - targetHeight; p.h = targetHeight; }

  if (dir !== 0 && !p.longJumping && p.poundHover <= 0) p.facing = dir;

  const mv = moveOf(p);
  const speedCap = (input.run ? PHYS.runSpeed : PHYS.walkSpeed) * mv.speed *
    (p.character==='eduard'?EDUARD_FORMS[p.eduardForm||0].speed:1) *
    (p.invincibleTimer > 0 ? 1.18 : 1) * (p.slowTimer > 0 ? 0.55 : 1);
  if(input.push && !stunned){p.chargeTimer=(p.chargeTimer||0)+dt;p.chargeLevel=clamp(p.chargeTimer/0.8,0,1);if(!p.grounded)p.vx*=Math.max(0.2,1-dt*3.2);} 
  const maxSpeed = p.crouching
    ? (Math.abs(p.vx) > PHYS.sneakSpeed + 30 ? Math.abs(p.vx) : PHYS.sneakSpeed)
    : speedCap;

  if (p.poundHover > 0) {
    p.poundHover -= dt;
    p.vx = 0; p.vy = 0;
    if (p.poundHover <= 0) { p.groundPounding = true; p.vy = PHYS.groundPoundSpeed; }
  } else if (p.grounded) {
    const slope = (terrainHeightAt(course, center(p).x + 24) - terrainHeightAt(course, center(p).x - 24)) / 48;
    if (Number.isFinite(slope)) p.vx += slope * 620 * dt;
    if (dir !== 0) {
      const turning = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== dir && Math.abs(p.vx) > PHYS.skidMinSpeed;
      p.skidding = turning;
      if (turning) {
        p.skidTimer = 0.18;
        dustPuff(match, center(p).x + dir * 18, p.y + p.h - 2, dir, 2);
        characterParticles(match, p, center(p).x + dir * 14, p.y + p.h - 4, dir, 1);
      }
      const ratio = clamp(Math.abs(p.vx) / PHYS.runSpeed, 0, 1);
      const baseAccel = course.ice ? PHYS.iceAcceleration : PHYS.groundAcceleration;
      let accel = (turning ? PHYS.skidAcceleration : baseAccel * (1.32 - ratio * 0.62)) * mv.accel;
      // Chain-built overspeed bleeds off slowly while you keep running,
      // so a good jump chain carries its speed into the next jump.
      const chainCap = p.chainTimer > 0 ? Math.max(maxSpeed, p.chainBoost) : maxSpeed;
      // V13.1 momentum: chain/long-jump overspeed bleeds off at only
      // ~180px/s^2 while running forward (was ~770: 575->458 in 0.34s).
      // Turning/skidding and stopping (no dir) keep full friction.
      if (!turning && Math.abs(p.vx) > chainCap) accel = Math.min(accel * 0.32, 180);
      p.vx = approach(p.vx, dir * chainCap, accel * dt);
    } else {
      p.skidding = false;
      const friction = p.crouching && Math.abs(p.vx) > PHYS.sneakSpeed
        ? 520 : (course.ice ? PHYS.iceFriction : PHYS.groundFriction);
      p.vx = approach(p.vx, 0, friction * dt);
    }
    p.dustTimer -= dt;
    if (Math.abs(p.vx) > 330 && p.dustTimer <= 0) {
      p.dustTimer = Math.abs(p.vx) > 500 ? 0.045 : 0.08;
      dustPuff(match, center(p).x - Math.sign(p.vx) * 16, p.y + p.h - 2, -Math.sign(p.vx), 1);
      characterParticles(match, p, center(p).x - Math.sign(p.vx) * 14, p.y + p.h - 4, -Math.sign(p.vx), 1);
      if (Math.abs(p.vx) > 505) {
        match.particles.push({ kind: 'line', x: center(p).x - Math.sign(p.vx) * 34, y: center(p).y + (rand(match) - 0.5) * 44,
          vx: -p.vx * 0.55, vy: 0, life: 0.22, maxLife: 0.22, color: 'rgba(255,255,255,.75)', size: 26 + rand(match) * 22 });
      }
    }
  } else if (dir !== 0 && !p.groundPounding) {
    p.skidding = false;
    const reversing = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== dir;
    let accel = (p.longJumping ? PHYS.airAcceleration * 0.28
      : reversing ? PHYS.airTurnAcceleration : PHYS.airAcceleration) * mv.air;
    // V13.1 backflip lock: near-zero air control for 0.35s, then
    // still reduced until landing - otherwise full air accel for
    // the rest of the long flight re-creates the forward exploit.
    if ((p.backflipTimer || 0) > 0) accel *= 0.05;
    else if (p.backflipAir) accel *= 0.30;
    // Gentle curve: strong at first, softer near top speed (Wonder-like).
    accel *= 1.18 - clamp(Math.abs(p.vx) / PHYS.runSpeed, 0, 1) * 0.38;
    const airMax = Math.max(maxSpeed, Math.abs(p.vx));
    p.vx = approach(p.vx, dir * airMax, accel * dt);
    if (!p.longJumping) p.vx = clamp(p.vx, -PHYS.maxChainSpeed, PHYS.maxChainSpeed); // absolute cap: bot routing tuned to it
  }

  if (!stunned && input.itemPressed && p.storedItem) {
    endSpawnProtection(match, p, 'attack'); // using an item = attack
    const type = p.storedItem;
    p.storedItem = null;
    p.consumeTimer = 0.45;
    p.consumeKind = type;
    sparks(match, center(p).x, center(p).y, '#ffffff', 8);
    applyItem(match, p, type);
  }
  // V17 Schild eigene Taste (getrennt von Sprung/Angriff): am Boden
  // halten = Schildfenster, in der Luft druecken = Ausweichen (Dash
  // mit kurzen I-Frames, 0.9s Cooldown, nicht spam-bar/unangreifbar).
  p.dodgeTimer=Math.max(0,(p.dodgeTimer||0)-dt);
  p.dodgeCooldown=Math.max(0,(p.dodgeCooldown||0)-dt);
  if (!stunned && input.shieldPressed && !p.grounded && !p.inWater &&
      (p.dodgeCooldown||0)<=0 && !p.pendingPunch) {
    const dd = dir !== 0 ? dir : p.facing;
    p.dodgeTimer=0.18; p.dodgeCooldown=0.9; p.facing=dd;
    p.vx=dd*640; p.vy=Math.min(p.vy,-60); p.pushTimer=0; p.blockHeld=0;
    emit(match,'dodge',center(p).x,center(p).y,'AUSWEICHEN!','#8fd0ff',{player:p.index});
    dustPuff(match,center(p).x-dd*16,center(p).y,-dd,2);
  }
  if (!stunned && input.shield && p.grounded) {
    p.blockHeld=(p.blockHeld||0)+dt;
    if(p.blockHeld>0.05 && !p.pendingPunch) p.pushTimer=Math.max(p.pushTimer,0.12);
  }
  // V12 punch/combo/charge/block: push button taps = punch, hold =
  // charge + shield window, release after perfect timing = grab.
  if (!stunned && input.pushPressed && p.punchCooldown<=0 && p.pushCooldown<=0) {
    endSpawnProtection(match,p,'attack');
    p.pushTimer=0.28; p.pushCooldown=0.32; p.blockHeld=0;
    p.parryCount=0;
    emit(match,'push',center(p).x+p.facing*30,center(p).y,'','#ff7a00',{player:p.index});
  }
  if (!stunned && input.push) {
    p.blockHeld=(p.blockHeld||0)+dt;
    if(p.blockHeld>0.18)p.pushTimer=Math.max(p.pushTimer,0.12); // held shield
  }
  // Richtungsangriff-Intent: nur solange die Angriffstaste gehalten
  // wird (rechter Stick/Look oder Touch/Tastatur-Look, Mapping aus
  // controls.js). Ohne Angriffstaste bleibt Look reine Kamera.
  // V17 Quick Attack Richtungen fuer ALLE: oben/unten/vorne/hinten
  // (Look entgegen Blickrichtung = Quick nach hinten, Move variiert).
  if(!stunned && input.push){
    if(input.lookUp||input.up) p.dirAttackIntent=-1;
    else if(input.lookDown||input.down) p.dirAttackIntent=1;
    else if((input.lookLeft && p.facing>0)||(input.lookRight && p.facing<0)) p.backAttackIntent=true;
  }
  if(!stunned && input.push && p.character==='eduard') p.eduardUpIntent=!!(input.lookUp||input.up);
  // V13.1 hold instead of mash (design decision): holding push with an
  // opponent inside punch range auto-punches every 0.34s (~176/min,
  // the old mash rate) instead of needing 174-180 presses/min.
  // Preserved mechanics:
  // - Tap = release punch, exactly as before (auto needs 0.34s hold).
  // - Charge/shield: with NO opponent in range, holding still builds
  //   charge + shield window; release fires the charged punch. If an
  //   opponent steps in after a long charge (>0.6s), the first auto
  //   punch carries that charge, later autos are plain punches.
  // - Perfect-block: while perfectBlockReady>0 auto-punch is paused,
  //   so release still grabs.
  // - Tradeoff: holding push next to an opponent is offense now, not
  //   a permanent shield - each auto punch drops the shield window.
  if (!stunned && input.push) {
    p.pushHoldTimer=(p.pushHoldTimer||0)+dt;
    const airCapped=!p.grounded && p.airComboCount>=2 && !p.perfectShieldAir;
    if (p.pushHoldTimer>=HEAVY_V52.quickHoldInterval && p.punchCooldown<=0 && p.perfectBlockReady<=0 &&
        !airCapped && punchTargetInRange(match,p)) {
      const charge=(p.chargeTimer||0)>0.6 ? (p.chargeLevel||0) : 0;
      if (registerComboInput(match,p,'Q',input) || doPunch(match,p,charge)) {
        endSpawnProtection(match,p,'attack');
        p.pushHoldTimer=0; p.chargeTimer=0; p.chargeLevel=0; p.blockHeld=0;
        p.pushTimer=0; p.pushCooldown=0.32;
      }
    }
  } else p.pushHoldTimer=0;
  if (!stunned && !input.push && p.prevPush) {
    const charge=p.chargeLevel||0;
    p.eduardUpIntent=!!(input.lookUp||input.up);
    if(!p.dirAttackIntent){
      if(input.lookUp||input.up) p.dirAttackIntent=-1;
      else if(input.lookDown||input.down) p.dirAttackIntent=1;
      else if((input.lookLeft && p.facing>0)||(input.lookRight && p.facing<0)) p.backAttackIntent=true;
    }
    if(p.perfectBlockReady>0){ p.perfectBlockReady=0; if(!doGrab(match,p)) doPunch(match,p,charge); }
    else if(!registerComboInput(match,p,'Q',input)) doPunch(match,p,charge);
    p.chargeTimer=0;p.chargeLevel=0;p.blockHeld=0;p.pushHoldTimer=0;
  }
  p.prevPush=!!input.push;
  if (p.pushTimer > 0) {
    for (const e of match.enemies) {
      if (e.state==='dead'||e.type==='plant'||e.type==='lavaBubble') continue;
      const edx=wrappedDx(match,e.x+e.w/2,center(p).x);
      if(Math.sign(edx)===p.facing&&Math.abs(edx)<1.5*CHAR_LENGTH&&Math.abs(e.y+e.h/2-center(p).y)<70){
        e.knockTimer=0.32;e.knockVx=p.facing*540;e.dir=p.facing;
      }
    }
  }
  // V12.7 Ninja-Stern-Item: 6 Schuss, prallt zweimal ab (Projektile
  // unten), verbraucht sich vor der Signatur-Fähigkeit.
  // V13.1: holding action refires every 0.30s (200/min vs 216 mash).
  if (!stunned && (input.action || input.actionPressed) && p.ability==='shuriken' && (p.ammo||0)>0 &&
      p.actionCooldown<=0) {
    endSpawnProtection(match,p,'attack');
    p.ammo-=1; p.actionCooldown=0.30; p.animItemTimer=0.24;
    const c=center(p);
    match.projectiles.push({type:'shuriken',x:c.x+p.facing*32,y:c.y-6,w:26,h:26,
      vx:p.facing*825,vy:0,owner:p.index,life:2.4,bounces:2,grounded:false,rot:0,item:true});
    emit(match,'shuriken',c.x,c.y,'NINJA-STERN!','#eceff1',{player:p.index,ammo:p.ammo,item:true});
    if(p.ammo<=0){p.ability=null;p.ammoType=null;syncForm(match,p);}
  }
  // V52 Heavy (Action-Taste): oben Recovery, unten Tritt, Seite
  // (Look/Move links/rechts) Move, neutral Projektil. Nur frischer
  // Druck (actionPressed), Halten triggert nie neu (Mori-Fix).
  // Eduard neutral = Charge halten + loslassen (oben in stepPlayer).
  if (!stunned && input.actionPressed) {
    const up=input.lookUp||input.up, down=input.lookDown||input.down;
    const side=(input.lookLeft||input.lookRight); // Seite = Stick/Look, Laufen allein bleibt neutral
    const kind=up?'up':down?'down':side?'side':'neutral';
    if(!(p.character==='eduard' && kind==='neutral' && p.grounded)){
      const moriDetonate=p.character==='mori'&&kind==='neutral'&&match.nukes?.some(n=>n.owner===p.index);
      const r=(!moriDetonate&&registerComboInput(match,p,'H',input))||startHeavy(match,p,kind,input);
      if(r) endSpawnProtection(match,p,'attack');
    }
  }
  // V13.1: holding jump auto-strokes every 0.42s (was: mash 120-240
  // presses/min, holding did nothing after the first stroke). Stroke
  // eased -585 -> -470*swim so the steady cadence stays fair; a fresh
  // press still strokes immediately. Exiting the water sideways /
  // wall-jumping out works as before.
  if (p.inWater && (p.jumpBuffer > 0 || (input.jump && (p.swimStrokeTimer || 0) <= 0)) && !stunned &&
      !(p.wallTimer > 0 && p.wallDir !== 0 && dir === -p.wallDir)) {
    // Swim stroke: jump in water pushes up; pressing away from a wall
    // plus jump still does a real wall jump out of the pit.
    p.jumpBuffer = 0;
    p.swimStrokeTimer = 0.42;
    p.vy = -470 * mv.swim; // V13.1 auto-stroke cadence
    p.grounded = false;
    p.squash = -0.18;
    dustPuff(match, center(p).x, WATER_Y, 0, 4, 'rgba(160,225,255,.9)');
    emit(match, 'jump', center(p).x, p.y);
  }
  tryJump(match, p, input);

  if (!input.jump && p.prevJump && p.vy < PHYS.jumpCutMinSpeed && !p.longJumping) {
    p.vy = Math.max(p.vy * PHYS.jumpCutFactor, PHYS.jumpCutMinSpeed);
  }
  p.prevJump = input.jump;

  if (p.inWater && p.poundHover <= 0) {
    // Buoyancy spring: idle players float with their head above water,
    // strokes (jump) push up, diving down is slow.
    const floatVy = clamp((WATER_Y + 34 - (p.y + p.h)) * 2.4, -150, 118) * mv.swim;
    p.vy = approach(p.vy, floatVy, 1650 * mv.swim * dt);
    p.vx = clamp(p.vx, -275 * mv.swim * mv.speed, 275 * mv.swim * mv.speed);
    if (rand(match) < 0.3) {
      dustPuff(match, center(p).x, Math.min(p.y + p.h, WATER_Y + 16), 0, 1, 'rgba(160,225,255,.8)');
    }
  } else if (p.ability==='glider' && !p.grounded && !stunned && input.jump &&
      (p.gliderOpen || p.vy > -170) && (p.gliderEnergy ?? 100) > 0 && p.poundHover <= 0) {
    // V13.1 gate fix: an open glider stays open while climbing
    // (vy -260); the old vy>-170 gate closed it mid-climb, which made
    // climbing worse than neutral gliding.
    // V12.7 Gleiter: Sprung halten = ausklappen. Runter = Sturzflug
    // (Speed + Energie aufbauen), Hoch = steigen (Speed/Energie in
    // Höhe umwandeln), neutral = sanft sinken. Energie + Sinkrate
    // begrenzen endloses Fliegen fair; zu langsam = Stall.
    if(!p.gliderOpen){p.gliderOpen=true;p.gliderSpeed=Math.max(260,Math.abs(p.vx));
      emit(match,'glider',center(p).x,p.y-24,'GLEITER AUF!','#7dd7ff',{player:p.index});}
    const dive = input.down||input.lookDown||input.sneak;
    const climb = input.up||input.lookUp;
    p.gliderPitch = dive?1:climb?-1:0;
    let speed=Math.max(p.gliderSpeed||260,Math.abs(p.vx));
    // V13.1 retune: dive recharges 35/s, climb vy -260 above 380
    // speed (scaled in from the 280 stall), speed bleeds 220/s while
    // climbing, neutral sink 80. A dive->climb cycle now covers at
    // least the neutral-glide distance. Climb drain is 16/s on top
    // of the 9/s base drain (25/s total): at a flat 16/s the cycle
    // was energy-positive and flew forever (measured 60s+).
    if(dive){
      speed=Math.min(760,speed+620*dt);
      p.vy=approach(p.vy,440,1500*dt);
      p.gliderEnergy=Math.min(100,(p.gliderEnergy??100)+35*dt);
    } else if(climb && speed>280){
      const lift=Math.min(1,(speed-280)/100); // full -260 above 380
      p.vy=approach(p.vy,-260*lift,1300*dt);
      speed=Math.max(280,speed-220*dt);
      p.gliderEnergy=Math.max(0,(p.gliderEnergy??100)-25*dt); // 16 climb + 9 base
    } else if(climb){
      p.vy=approach(p.vy,190,1100*dt); // Stall (<=280): sink, regain speed
      speed=Math.min(430,speed+300*dt);
      p.gliderEnergy=Math.max(0,(p.gliderEnergy??100)-10*dt);
    } else {
      p.vy=approach(p.vy,80,900*dt); // sanftes Sinken
      speed=approach(speed,345,240*dt);
      p.gliderEnergy=Math.max(0,(p.gliderEnergy??100)-9*dt);
    }
    p.gliderSpeed=speed;
    const steer=dir!==0?dir:p.facing;
    p.vx=approach(p.vx,steer*speed,950*dt);
    p.vx=clamp(p.vx,-760,760);
    if(rand(match)<0.5)dustPuff(match,center(p).x-p.facing*26,center(p).y-18,-p.facing,1,'rgba(160,225,255,.8)');
  } else if (p.poundHover <= 0) {
    if(p.ability==='glider'){p.gliderOpen=false;
      if(p.grounded){p.gliderEnergy=100;p.gliderSpeed=0;}}
    let gravity;
    if (p.vy < 0) gravity = PHYS.gravity * mv.gravity * (Math.abs(p.vy) < PHYS.apexWindow ? PHYS.apexGravityMultiplier : 1);
    else gravity = PHYS.gravity * mv.gravity * PHYS.fallGravityMultiplier * (Math.abs(p.vy) < PHYS.apexWindow ? 0.58 : 1);
    p.vy += gravity * dt;
    const fallCap = p.groundPounding ? 1240 : PHYS.maxFallSpeed * mv.fall;
    if (p.vy > fallCap) p.vy = approach(p.vy, fallCap, 2600 * dt); // soft cap, no hard clamp
    p.wallSliding = !p.grounded && p.wallTimer > 0 && p.wallDir !== 0 && dir === p.wallDir && p.vy > 40;
    if (p.wallSliding) {
      const slideCap = PHYS.wallSlideSpeed * mv.wall;
      if (p.vy > Math.max(220, slideCap)) p.vy = Math.max(220, slideCap);
      if (p.vy > slideCap) p.vy = approach(p.vy, slideCap, 7200 * dt);
      if (rand(match) < 0.5) {
        // Astronaut kicks up dust, ninja leaves shadow-smoke.
        characterParticles(match, p, center(p).x + p.wallDir * 20, center(p).y + 14, -p.wallDir, 1);
      }
    }
  }

  const wasGrounded = p.grounded;
  p.vyBeforeLand = p.vy;
  const prevBottom = p.y + p.h;
  const prevTop = p.y;
  const prevLeft = p.x, prevRight = p.x + p.w;

  p.x = wrapX(match, p.x + p.vx * dt);
  p.wallDir = 0;
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      if (p.y + p.h <= s.y + 10 || p.y >= s.y + s.h - 8) continue;
      // Step assist: feet glide up small ledges instead of stopping dead.
      if (p.vy >= -40 && p.y + p.h - s.y <= PHYS.stepAssist) { p.y = s.y - p.h; continue; }
      // Corner forgiveness while rising past a block edge — only for a
      // shallow graze; deeper overlap is a real wall, never embed.
      const overlapX = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
      if (p.vy < 0 && p.y + p.h - s.y <= PHYS.cornerCorrection + 14 &&
          overlapX <= PHYS.cornerCorrection) continue;
      if (p.vx > 0) { p.x = wrapX(match, s.x + offset - p.w); p.wallDir = 1; }
      else if (p.vx < 0) { p.x = wrapX(match, s.x + offset + s.w); p.wallDir = -1; }
      else continue;
      p.wallTimer = 0.16;
      p.vx = 0;
    }
  }
  if (match.solids.some(s => s.type === 'broken')) match.solids = match.solids.filter(s => s.type !== 'broken');

  // Every wall is wall-jumpable: platform sides and terrain faces (pit
  // walls, island cliffs) set wallDir exactly like pipe/block sides.
  if (p.wallDir === 0 && p.vx !== 0) {
    const dirX = Math.sign(p.vx);
    for (const plat of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = plat.x + offset;
        const overlap = p.x + p.w > px && p.x < px + plat.w &&
          p.y + p.h > plat.y + 8 && p.y < plat.y + plat.h - 2;
        if (!overlap) continue;
        // Side approach only: jumping up through the platform stays free.
        if (dirX > 0 && prevRight <= px + 3) { p.x = wrapX(match, px - p.w); p.wallDir = 1; }
        else if (dirX < 0 && prevLeft >= px + plat.w - 3) { p.x = wrapX(match, px + plat.w); p.wallDir = -1; }
        if (p.wallDir !== 0) { p.wallTimer = 0.16; p.vx = 0; break; }
      }
      if (p.wallDir !== 0) break;
    }
  }
  if (p.wallDir === 0 && p.vx !== 0) {
    const dirX = Math.sign(p.vx);
    const edge = dirX > 0 ? p.x + p.w + 2 : p.x - 2;
    const gy = terrainHeightAt(course, edge);
    // Feet more than 28px below the surface ahead = a real wall face.
    // Slopes never trigger this (surface ahead is <20px above the feet),
    // so running uphill and step assist keep working, nobody gets stuck.
    if (gy !== Infinity && p.y + p.h > gy + 28) {
      p.x = wrapX(match, prevLeft);
      p.wallDir = dirX;
      p.wallTimer = 0.16;
      p.vx = 0;
    }
  }

  p.y += p.vy * dt;
  p.grounded = false;

  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      if (p.vy >= 0 && prevBottom <= s.y + 14) {
        // V10.1: ?-Block von oben NUR durch Stampfattacke auslösbar.
        // Normales Landen/Daraufstehen löst nichts aus, der Block
        // bleibt Plattform. Von unten wie bisher Dagegenspringen.
        // A pound on a brick cracks/breaks it; if it breaks, the
        // player falls through instead of landing on air.
        if (s.type === 'question' && !s.used && p.groundPounding) {
          triggerQuestion(match, s, p, true);
        }
        if (s.type === 'brick' && p.groundPounding) {
          const broke = damageBrick(match, s, (p.big || p.size === 'big' || p.ability) ? 2 : 1, true);
          if (broke) continue; // fall through the broken brick
        }
        p.y = s.y - p.h; p.vy = 0; p.grounded = true;
      } else if (p.vy < 0 && prevTop >= s.y + s.h - 14) {
        // Corner correction: grazing a block edge nudges you around it
        // instead of bonking, so jumps never clip on corners.
        const overlapX = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
        if (overlapX <= PHYS.cornerCorrection && s.type !== 'pipe') {
          p.x = wrapX(match, p.x + (center(p).x < s.x + offset + s.w / 2 ? -overlapX - 1 : overlapX + 1));
          continue;
        }
        p.y = s.y + s.h; p.vy = 30; p.squash = 0.16;
        if (s.type === 'question' && !s.used) {
          // The display freezes on the shown item; exactly that item comes out.
          triggerQuestion(match, s, p, false);
        } else if (s.type === 'ropeArrow' && !s.used) {
          // Seilpfeil-Block: arrow shoots up to the nearest ceiling /
          // platform underside / map top (max 12 tiles); the rope is
          // climbable once the arrow arrives and stays for the round
          // (reset on Sprite collect, like ?-blocks).
          s.used = true; s.bounceT = 0.3;
          const arrowX = s.x + s.w / 2;
          const mapTop = course.heightPx ? 720 - course.heightPx
            : course.heightTiles ? 720 - course.heightTiles * 48 : -720;
          let targetY = Math.max(s.y - 12 * 48, mapTop);
          for (const other of match.solids) {
            if (other === s) continue;
            const bottom = other.y + other.h;
            if (arrowX > other.x && arrowX < other.x + other.w &&
                bottom < s.y && bottom > targetY) targetY = bottom;
          }
          for (const plat of course.platforms) {
            const bottom = plat.y + plat.h;
            if (arrowX > plat.x && arrowX < plat.x + plat.w &&
                bottom < s.y && bottom > targetY) targetY = bottom;
          }
          match.ropeArrows.push({ x: arrowX, y: s.y, vy: -980, targetY, bottomY: s.y });
          emit(match, 'rope', arrowX, s.y - 30, 'SEIL!', '#d7b98a');
        } else if (s.type === 'brick') {
          // V9: big form breaks the brick from below (as before);
          // small form cracks it one stage per hit (hp 3 -> break).
          const broke = damageBrick(match, s, (p.big || p.size === 'big' || p.ability) ? 3 : 1, false);
          if (broke) p.vy = -140;
          else emit(match, 'bump', s.x + s.w / 2, s.y);
        } else if ((s.type === 'question' || s.type === 'ropeArrow') && s.used) {
          s.bounceT = 0.22;
          emit(match, 'bump', s.x + s.w / 2, s.y);
        }
      }
    }
  }

  if (match.solids.some(s => s.type === 'broken')) match.solids = match.solids.filter(s => s.type !== 'broken');
  // Safety net: never end a frame embedded in a solid (e.g. growing into
  // a block). Push out along the smallest overlap axis.
  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      const ox = Math.min(p.x + p.w - (s.x + offset), s.x + offset + s.w - p.x);
      const oy = Math.min(p.y + p.h - s.y, s.y + s.h - p.y);
      if (ox <= 2 || oy <= 2) continue;
      if (oy <= ox && p.y + p.h - s.y <= s.y + s.h - p.y) { p.y = s.y - p.h; if (p.vy > 0) p.vy = 0; p.grounded = true; }
      else if (oy <= ox) { p.y = s.y + s.h; if (p.vy < 0) p.vy = 30; }
      else if (center(p).x < s.x + offset + s.w / 2) { p.x = wrapX(match, s.x + offset - p.w); p.wallDir = 1; p.wallTimer = 0.16; }
      else { p.x = wrapX(match, s.x + offset + s.w); p.wallDir = -1; p.wallTimer = 0.16; }
    }
  }
  if (p.vy >= 0) {
    for (const platform of course.platforms) {
      for (const offset of [-course.width, 0, course.width]) {
        const px = platform.x + offset;
        if (p.x + p.w > px + 4 && p.x < px + platform.w - 4 &&
            prevBottom <= platform.y + 12 && p.y + p.h >= platform.y) {
          p.y = platform.y - p.h; p.vy = 0; p.grounded = true;
        }
      }
    }
    const ty = terrainHeightAt(course, center(p).x);
    if (ty !== Infinity && prevBottom <= ty + 30 && p.y + p.h >= ty) {
      p.y = ty - p.h; p.vy = 0; p.grounded = true;
    } else if (wasGrounded && ty !== Infinity && p.y + p.h < ty && ty - (p.y + p.h) <= 26 && p.vy >= 0) {
      p.y = ty - p.h; p.vy = 0; p.grounded = true;
    }
  }

  if (p.grounded && !wasGrounded) {
    p.fallSpeedAtLand = Math.max(0, p.vyBeforeLand || 0);
    p.squash = clamp(0.14 + p.fallSpeedAtLand / 2600, 0.14, 0.42);
    p.landTimer = p.fallSpeedAtLand > 620 ? 0.2 : 0.13;
    if (p.fallSpeedAtLand > 560) dustPuff(match, center(p).x, p.y + p.h - 2, 0, 6);
    p.perfectWindow = PHYS.perfectLandingWindow;
    p.chainStage = p.currentJumpStage;
    p.chainTimer = p.currentJumpStage >= 1 && p.currentJumpStage < 3 ? PHYS.chainWindow : 0;
    p.currentJumpStage = 0;
    // V13.1: long-jump landing keeps its speed cap for 0.5s, so the
    // momentum carries into the run / next jump instead of bleeding.
    p.backflipAir = false;
    if (p.longJumping) {
      p.chainBoost = Math.max(p.chainBoost || 0, Math.abs(p.vx));
      p.chainTimer = Math.max(p.chainTimer, 0.5);
    }
    p.longJumping = false;
    burst(match, center(p).x, p.y + p.h - 2, 'rgba(255,255,255,.9)', 5, 90);
    if (p.groundPounding) {
      p.groundPounding = false;
      p.stun = Math.max(p.stun, 0.24);
      match.shakeTimer = 0.28;
      match.hitstopTimer = Math.max(match.hitstopTimer, 0.010);
      burst(match, center(p).x, p.y + p.h - 4, '#ffffff', 26, 340);
      shockRing(match, center(p).x, p.y + p.h - 6);
      sparks(match, center(p).x, p.y + p.h - 8, '#ffd83d', 12);
      dustPuff(match, center(p).x, p.y + p.h - 2, 0, 8);
      emit(match, 'groundPound', center(p).x, p.y + p.h);
      // V11: shockwave hits every living opponent in radius (2P: the one).
      for (const opponent of match.players) {
        if (opponent === p || opponent.eliminated) continue;
        if (match.state !== 'playing') break;
        const oc = center(opponent);
        if (opponent.grounded && !isDamageImmune(opponent) &&
            Math.abs(wrappedDx(match, oc.x, center(p).x)) <= 150 &&
            Math.abs(oc.y - center(p).y) < 90) {
          const status = hitPlayer(match, opponent, 'SHOCKWAVE!');
          if (status === 'hit' || status === 'absorbed') {
            opponent.stun = Math.max(opponent.stun, 0.8);
            opponent.vy = -330; opponent.grounded = false;
          }
        }
      }
    }
  }

  if (!p.grounded) {
    let probe = 0;
    for (const side of [1, -1]) {
      const edgeX = side > 0 ? p.x + p.w : p.x;
      const gy = terrainHeightAt(course, edgeX + side * 3);
      if (gy !== Infinity && p.y + p.h > gy + 28) { probe = side; break; }
      for (const s of match.solids) {
        for (const offset of [-course.width, 0, course.width]) {
          const sx = s.x + offset;
          const gap = side > 0 ? sx - edgeX : edgeX - (sx + s.w);
          if (gap >= -2 && gap <= 4 && p.y + p.h > s.y + 10 && p.y < s.y + s.h - 8) probe = side;
        }
        if (probe) break;
      }
      if (probe) break;
      for (const plat of course.platforms) {
        for (const offset of [-course.width, 0, course.width]) {
          const px = plat.x + offset;
          const gap = side > 0 ? px - edgeX : edgeX - (px + plat.w);
          if (gap >= -2 && gap <= 4 && p.y + p.h > plat.y + 8 && p.y < plat.y + plat.h - 2) probe = side;
        }
        if (probe) break;
      }
      if (probe) break;
    }
    if (probe !== 0 && (p.wallDir === 0 || dir === probe || dir === 0)) {
      p.wallDir = probe;
      p.wallTimer = Math.max(p.wallTimer, 0.16);
    }
  }

  if (p.grounded && Math.abs(p.vx) > 25) p.runCycle += dt * Math.abs(p.vx) * 0.045;
  p.animTime += dt * (p.grounded ? clamp(Math.abs(p.vx) / 150, 0.35, 3.4) : 1.6);
  if (p.invincibleTimer > 0 && rand(match) < 0.55) {
    burst(match, center(p).x, center(p).y, ['#ffd83d', '#ff6b9d', '#6be0ff'][Math.floor(rand(match) * 3)], 1, 60);
  }

  if ((p.y > 800 && !p.inWater) || (hazardAt(course, center(p).x) && p.y + p.h > 700)) {
    emit(match, 'hurt', center(p).x, 620, hazardAt(course, center(p).x) ? 'LAVA!' : 'IN DIE GRUBE!', '#ff8a80');
    loseLife(match, p);
  }

  const leanTarget = p.groundPounding || p.poundHover > 0 ? 0
    : p.skidding ? -p.facing * 0.22
    : p.wallSliding ? p.wallDir * 0.12
    : clamp(p.vx / PHYS.runSpeed, -1.25, 1.25) * (p.grounded ? 0.17 : 0.13)
      + (p.grounded ? 0 : clamp(p.vy / 2400, -0.1, 0.14) * p.facing);
  p.lean += (leanTarget - p.lean) * Math.min(1, dt * 13); // V12.7 lean follows input sooner
  updateAnimation(p, dt, match);
}

// V9 animation states, delivered by the simulation for every
// situation: idle, walk, run, skid, crouch, sneak, jump, apex, fall,
// land, wall (wall-slide), wallJump, climb, pound, poundCancel,
// push, hit, stun, drink (Power-Dose), item (throw/use), swim,
// spin/flip, win. p.anim.base is a fallback name older renderers
// already know (apex->jump, wallJump->jump, poundCancel->jump,
// hit->stun, item->drink, swim->fall). Hysteresis on apex and
// walk/run thresholds prevents state flicker at the boundaries.
const ANIM_DEFS = {
  idle: { frames: [0, 0], fps: 3, loop: true },
  walk: { frames: [0, 1, 0, 1], fps: 10, loop: true },
  run: { frames: [0, 1, 0, 1], fps: 18, loop: true },
  skid: { frames: [0], fps: 1, loop: false },
  wall: { frames: [0], fps: 1, loop: false },
  wallJump: { frames: [0], fps: 1, loop: false },
  land: { frames: [0], fps: 1, loop: false },
  spin: { frames: [0, 1], fps: 20, loop: true },
  flip: { frames: [0, 1], fps: 18, loop: true },
  jump: { frames: [0], fps: 1, loop: false },
  apex: { frames: [0], fps: 1, loop: false },
  fall: { frames: [0], fps: 1, loop: false },
  crouch: { frames: [0], fps: 1, loop: false },
  sneak: { frames: [0, 1], fps: 6, loop: true },
  pound: { frames: [0], fps: 1, loop: false },
  poundCancel: { frames: [0, 1], fps: 12, loop: false },
  stun: { frames: [0], fps: 1, loop: false },
  hit: { frames: [0], fps: 1, loop: false },
  push: { frames: [0, 1], fps: 14, loop: false },
  drink: { frames: [0, 1], fps: 8, loop: true },
  item: { frames: [0, 1], fps: 10, loop: false },
  swim: { frames: [0, 1], fps: 7, loop: true },
  climb: { frames: [0, 1], fps: 7, loop: true },
  win: { frames: [0, 1], fps: 6, loop: true }
};
const ANIM_BASE = {
  apex: 'jump', wallJump: 'jump', poundCancel: 'jump',
  hit: 'stun', item: 'drink', swim: 'fall'
};
export const ANIM_STATES = Object.keys(ANIM_DEFS);
function updateAnimation(p, dt, match = null) {
  const st = p._animState || (p._animState = { apex: false, move: 'idle' });
  // Apex hysteresis: enter |vy|<150, leave |vy|>215 or grounded.
  if (p.grounded || p.climbing) st.apex = false;
  else if (!st.apex && Math.abs(p.vy) < 150 && p.airTime > 0.12) st.apex = true;
  else if (st.apex && Math.abs(p.vy) > 215) st.apex = false;
  // Walk/run hysteresis.
  const speed = Math.abs(p.vx);
  if (st.move === 'run' && speed < 308) st.move = speed > 20 ? 'walk' : 'idle';
  else if (st.move !== 'run' && speed > 352) st.move = 'run';
  else if (st.move === 'idle' && speed > 30) st.move = 'walk';
  else if (st.move === 'walk' && speed < 17) st.move = 'idle';

  let name = 'idle';
  const winner = match && (match.state === 'roundEnd' || match.state === 'matchEnd')
    ? (match.matchWinner || match.roundWinner) : null;
  if (winner && winner.index === p.index) name = 'win';
  else if (p.animHitTimer > 0) name = 'hit';
  else if (p.stun > 0) name = 'stun';
  else if (p.groundPounding || p.poundHover > 0) name = 'pound';
  else if (p.poundCancelTimer > 0 && !p.grounded) name = 'poundCancel';
  else if (p.pushTimer > 0) name = 'push';
  else if (p.consumeTimer > 0) name = p.consumeKind === 'can' ? 'drink' : 'item';
  else if (p.animItemTimer > 0) name = 'item';
  else if (p.climbing) name = 'climb';
  else if (p.inWater && !p.grounded) name = 'swim';
  else if (p.flipTimer > 0) name = p.longJumping || p.currentJumpStage === 3 ? 'flip' : 'spin';
  else if (!p.grounded && p.wallJumpTimer > 0.1) name = 'wallJump';
  else if (p.wallSliding) name = 'wall';
  else if (!p.grounded) name = st.apex ? 'apex' : (p.vy < -40 ? 'jump' : 'fall');
  else if (p.skidding || p.skidTimer > 0.05) name = 'skid';
  else if (p.landTimer > 0.06 && speed < 300) name = 'land';
  else if (p.crouching) name = speed > 24 ? 'sneak' : 'crouch';
  else name = st.move;
  const def = ANIM_DEFS[name] || ANIM_DEFS.idle;
  if (p.anim.name !== name) { p.anim.name = name; p.anim.time = 0; p.anim.frame = 0; }
  p.anim.base = ANIM_BASE[name] || name;
  p.anim.time += dt;
  const frameDuration = 1 / def.fps;
  while (p.anim.time >= frameDuration) {
    p.anim.time -= frameDuration;
    p.anim.frame += 1;
    if (p.anim.frame >= def.frames.length) p.anim.frame = def.loop ? 0 : def.frames.length - 1;
  }
  p.anim.spriteFrame = def.frames[p.anim.frame];
}

// Pairwise player interaction (stomp / ground pound / contact / core),
// called for every living pair in index order: (0,1), (0,2), (0,3),
// (1,2), (1,3), (2,3). 2P is the single pair (0,1), as before.
function handlePlayerCollision(match, a, b) {
  if (a.eliminated || b.eliminated) return;
  const ac = center(a), bc = center(b);
  const dx = wrappedDx(match, ac.x, bc.x);
  const dy = ac.y - bc.y;
  // Strict AABB overlap gate (no phantom contact); the head-hit
  // classification below decides stomp vs. contact rule.
  if (Math.abs(dx) >= (a.w + b.w) / 2) return;
  if (a.y >= b.y + b.h || b.y >= a.y + a.h) return;
  const aHead = isHeadHit(match, a, b);
  const bHead = !aHead && isHeadHit(match, b, a);
  if (aHead || bHead) {
    const attacker = aHead ? a : b;
    const victim = aHead ? b : a;
    // Stomping a player is an attack: the attacker's own spawn
    // protection ends, even if the victim negates the hit.
    endSpawnProtection(match, attacker, 'attack');
    if (shieldedByPush(victim)) {
      // Push window negates the stomp attempt: attacker bounces off.
      attacker.vy = -680;
      attacker.vx = (center(attacker).x < center(victim).x ? -1 : 1) * 360;
      attacker.grounded = false;
      sparks(match, center(victim).x, victim.y + 8, '#ffffff', 10);
      emit(match, 'push', center(victim).x, victim.y);
      return;
    }
    if (!isDamageImmune(victim)) {
      const status = hitPlayer(match, victim,
        attacker.groundPounding ? 'GROUND POUND!' : 'STOMP!');
      if (status === 'hit' || status === 'absorbed') {
        victim.stun = Math.max(victim.stun, 0.85);
      }
    }
    victim.vx = (wrappedDx(match, center(victim).x, center(attacker).x) < 0 ? -1 : 1) * 270;
    attacker.vy = attacker.groundPounding ? attacker.vy : -795;
    attacker.grounded = false;
    spawnHitFx(match, center(victim).x, victim.y + 10, attacker.facing, '#ffe45e', attacker.groundPounding ? 2 : 1);
    burst(match, center(victim).x, victim.y + 8, '#ffe45e', 20, 260);
    sparks(match, center(victim).x, victim.y + 8, '#ffe45e', 12);
    match.hitstopTimer = Math.max(match.hitstopTimer, 0.008);
    emit(match, 'stomp', center(victim).x, victim.y, '', '#ffe45e',
      { player: attacker.index, victim: victim.index, pound: !!attacker.groundPounding });
    return;
  }
  // Contact rule: no head hit -> both lose 1 Sprite (invincibility
  // turns it one-sided). Layers absorb damage, never the Sprite loss.
  // V11: the cooldown is per pair, so one brawl pair cannot block the
  // others; match.contactCooldown mirrors it for compatibility and is
  // the gate in 2P (single pair, unchanged behaviour).
  const pairKey = `${a.index}-${b.index}`;
  const pairCooldown = match.players.length === 2
    ? match.contactCooldown : (match.contactCooldowns?.[pairKey] || 0);
  if (pairCooldown > 0) return;
  match.contactCooldown = 1.15;
  if (!match.contactCooldowns) match.contactCooldowns = {};
  match.contactCooldowns[pairKey] = 1.15;
  const direction = dx === 0 ? 1 : Math.sign(dx);
  const aPowered = a.invincibleTimer > 0;
  const bPowered = b.invincibleTimer > 0;
  if (aPowered && !bPowered) {
    if (!isDamageImmune(b)) {
      const status = itemHit(match, b, 'KOSMISCHER KERN!');
      if (status === 'hit' || status === 'absorbed' || status === 'life') {
        b.stun = Math.max(b.stun, 0.8);
        emit(match, 'coreHit', bc.x, bc.y, '', '#c39bff', { player: a.index });
      }
    }
  } else if (bPowered && !aPowered) {
    if (!isDamageImmune(a)) {
      const status = itemHit(match, a, 'KOSMISCHER KERN!');
      if (status === 'hit' || status === 'absorbed' || status === 'life') {
        a.stun = Math.max(a.stun, 0.8);
        emit(match, 'coreHit', ac.x, ac.y, '', '#c39bff', { player: b.index });
      }
    }
  } else if (!isDamageImmune(a) && !isDamageImmune(b)) {
    hitPlayer(match, a);
    // A round-ending elimination stops further hits this tick.
    if (match.state === 'playing') hitPlayer(match, b);
  }
  a.vx = direction * 330; b.vx = -direction * 330;
  a.vy = Math.min(a.vy, -240); b.vy = Math.min(b.vy, -240);
  a.grounded = b.grounded = false;
  emit(match, 'hurt', ac.x, ac.y);
}

function collectChecks(match, p) {
  if (p.eliminated) return; // spectators collect nothing
  const c = center(p);
  if (match.star.active && Math.hypot(wrappedDx(match, match.star.x, c.x), match.star.y - c.y) <= 60) {
    match.star.active = false;
    match.star.respawnTimer = match.options.starRespawnDelay;
    match.coins = (match.coinLayout || match.course.coins).map(coin => ({ ...coin, taken: false }));
    match.solids.forEach(s => {
      if (s.type === 'question' || s.type === 'ropeArrow') { s.used = false; s.frozenItem = null; s.freezeT = 0; }
    });
    match.ropes = []; match.ropeArrows = [];
    match.players.forEach(pl => { if (pl.climbing && !match.climbables.length) pl.climbing = null; });
    awardStar(match, p, match.star.x, match.star.y);
    if (match.state !== 'playing') return;
  }
  for (const loose of match.looseStars) {
    if (loose.collectDelay > 0) continue;
    if (Math.hypot(wrappedDx(match, loose.x, c.x), loose.y - c.y) <= 54) {
      loose.life = 0;
      awardStar(match, p, loose.x, loose.y);
      if (match.state !== 'playing') return;
    }
  }
  for (const coin of match.coins) {
    if (!coin.taken && Math.hypot(wrappedDx(match, coin.x, c.x), coin.y - c.y) <= 46) {
      coin.taken = true;
      p.coins += 1;
      burst(match, coin.x, coin.y, '#ffd83d', 6, 130);
      emit(match, 'coin', coin.x, coin.y, '', '#ffd83d', { player: p.index });
      checkCoinPowerup(match, p);
    }
  }
  for (const power of match.powerups) {
    if (power.life > 0 && Math.hypot(wrappedDx(match, power.x, c.x), power.y - c.y) <= 54) {
      power.life = 0;
      pickupItem(match, p, power.type);
      burst(match, power.x, power.y, '#ffffff', 22, 260);
    }
  }
}

// Enemy behaviour (V7, V13.2: alle Gegner 1 HP, jeder Treffer
// toetet - Stomp/Pound/Punch/Projektil/Signatur). Ground types patrol with
// full tile collision. Head hits
// use classifyHeadHit only; side/below contact hurts (1 Sprite + layer
// or life). Spiky cannot be stomped (ground pound bounces off).
// Flyer patrols on a sine wave, stompable. 'plant' is the Portal-Wesen:
// rises from its portal on a cycle, waits while a player is right at
// the portal (<76px), snaps/lunges when fully out and a player is near
// (<150px); stomping it hurts (mouth), pound bounces off, grenade /
// shuriken kill it, frost freezes it. Ghost chases slowly, freezes
// while looked at, immune to shuriken/grenade, stomps hurt.
// LavaBubble leaps from lava, contact hurts. Frost (e.frozenTimer)
// freezes any enemy for 3s: no movement, no contact damage.
const ENEMY_COLORS = {
  walker: '#c98a5a', turtle: '#8dff6b', ghost: '#e8f4ff', spiky: '#5a6b8a',
  flyer: '#ffb74d', plant: '#66bb6a', lavaBubble: '#ff7043'
};
function killEnemy(match, e, coinFor = null) {
  if (e.state === 'dead') return;
  e.state = 'dead';
  e.hp = 0;
  e.deathTimer = 0.45; // V13.2: kurze Tod-Animation (Squash/Flip/Fade)
  e.respawnTimer = 8;
  e.vx = 0; e.vy = 0;
  burst(match, e.x + e.w / 2, e.y + e.h / 2, ENEMY_COLORS[e.type] || '#ffffff', 16, 240);
  shockRing(match, e.x + e.w / 2, e.y + e.h / 2, 'rgba(255,216,61,.85)');
  sparks(match, e.x + e.w / 2, e.y + e.h / 2, '#ffd83d', 8);
  emit(match, 'enemyDown', e.x + e.w / 2, e.y - 10, '', ENEMY_COLORS[e.type] || '#ffffff',
    { player: coinFor ? coinFor.index : -1, enemy: e.type });
  if (coinFor) {
    coinFor.coins += 1;
    emit(match, 'coin', e.x + 21, e.y - 16, '● +1', '#ffd83d');
    checkCoinPowerup(match, coinFor);
  }
}

function updateEnemies(match, dt) {
  const course = match.course;
  for (const e of match.enemies) {
    e.animTime += dt * (e.state === 'shellSlide' ? 6 : 2.2);
    e.phase = (e.phase + dt / 3.8) % 1;
    if (e.state === 'dead') {
      e.deathTimer = Math.max(0, (e.deathTimer || 0) - dt);
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) resetEnemy(e);
      continue;
    }

    // --- movement per type ---
    if (e.frozenTimer > 0) {
      e.frozenTimer = Math.max(0, e.frozenTimer - dt);
      e.frozen = e.frozenTimer > 0;
      e.vx = 0; e.vy = 0;
      if (e.type === 'plant') { e.x = e.spawnX; }
    } else if (e.knockTimer > 0 && e.type !== 'plant' && e.type !== 'lavaBubble') {
      // Pushed (Schubsen): slide with the knockback, then resume.
      e.knockTimer = Math.max(0, e.knockTimer - dt);
      e.vx = e.knockVx;
      e.knockVx = approach(e.knockVx, 0, 1500 * dt);
      if (e.type === 'flyer' || e.type === 'ghost') {
        e.x = wrapX(match, e.x + e.vx * dt);
      } else {
        moveBody(match, e, dt, { gravity: 1900, floats: e.type === 'turtle' });
        if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
      }
    } else if (e.state === 'shell') {
      e.shellTimer -= dt;
      e.vx = 0;
      moveBody(match, e, dt, { gravity: 1900, floats: true });
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
      if (e.shellTimer <= 0) { e.state = 'walk'; e.vx = e.dir * ENEMY_SPEED[e.type]; }
    } else if (e.state === 'shellSlide') {
      e.vx = e.dir * 645;
      moveBody(match, e, dt, { gravity: 1900, wallBounce: true });
      if (e.hitWall) { e.dir = Math.sign(e.vx) || e.dir; emit(match, 'kick', e.x, e.y); }
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
    } else if (e.type === 'flyer') {
      e.vx = e.dir * ENEMY_SPEED.flyer;
      e.x = wrapX(match, e.x + e.vx * dt);
      e.y = e.spawnY + Math.sin(e.phase * Math.PI * 2 * 1.6) * 22;
      e.vy = Math.cos(e.phase * Math.PI * 2 * 1.6) * 60;
      e.grounded = false;
      const fromSpawn = wrappedDx(match, e.x, e.spawnX);
      const wallAhead = match.solids.some(sol =>
        Math.abs(wrappedDx(match, sol.x + sol.w / 2, e.x + e.w / 2) - e.dir * (sol.w / 2 + 26)) < 16 &&
        e.y + e.h > sol.y + 8 && e.y < sol.y + sol.h - 8);
      if ((fromSpawn > 130 && e.dir > 0) || (fromSpawn < -130 && e.dir < 0) || wallAhead) e.dir *= -1;
    } else if (e.type === 'ghost') {
      const ec = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      let nearest = null, nearestD = Infinity;
      for (const p of match.players) {
        if (p.eliminated) continue;
        const c = center(p);
        const d = Math.hypot(wrappedDx(match, c.x, ec.x), c.y - ec.y);
        if (d < nearestD) { nearestD = d; nearest = p; }
      }
      const looker = match.players.find(p => {
        if (p.eliminated) return false;
        const c = center(p);
        const dx = wrappedDx(match, ec.x, c.x);
        return Math.sign(dx) === p.facing && Math.abs(dx) < 560 && Math.abs(ec.y - c.y) < 170;
      });
      e.frozen = !!looker || e.frozenTimer > 0;
      if (looker) {
        // Looked at: freeze and look away from that player.
        e.vx = approach(e.vx, 0, 500 * dt);
        e.vy = approach(e.vy, 0, 500 * dt);
        e.dir = -looker.facing;
      } else if (nearest) {
        const c = center(nearest);
        const dx = wrappedDx(match, c.x, ec.x);
        const dy = (c.y - 10) - ec.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const speed = ENEMY_SPEED.ghost;
        e.vx = approach(e.vx, dx / d * speed, 260 * dt);
        e.vy = approach(e.vy, dy / d * speed * 0.72, 260 * dt);
        if (Math.abs(e.vx) > 8) e.dir = Math.sign(e.vx);
      }
      e.x = wrapX(match, e.x + e.vx * dt);
      e.y = clamp(e.y + e.vy * dt, -684, 648);
      e.grounded = false;
    } else if (e.type === 'plant') {
      // Portal-Wesen cycle via phase: hidden -> rise -> out -> sink.
      // Rising waits while a player stands right at the portal (<76px).
      const pipeTop = e.spawnY + e.h;
      const playerNear = match.players.some(pl => !pl.eliminated &&
        Math.abs(wrappedDx(match, center(pl).x, e.spawnX + e.w / 2)) < 76 &&
        Math.abs((pl.y + pl.h) - pipeTop) < 120);
      if (playerNear && e.phase > 0.24 && e.phase < 0.45) {
        e.phase = 0.24; // hold inside the portal
      }
      const t = e.phase;
      e.exposed = t < 0.28 ? 0
        : t < 0.45 ? (t - 0.28) / 0.17
        : t < 0.78 ? 1
        : t < 0.95 ? 1 - (t - 0.78) / 0.17
        : 0;
      e.y = e.spawnY + (1 - e.exposed) * (e.h - 2);
      e.vx = 0; e.vy = 0; e.grounded = true;
      const living = alivePlayers(match);
      const nearest = (living.length ? living : match.players).reduce((a, b) =>
        Math.abs(wrappedDx(match, center(a).x, e.spawnX)) < Math.abs(wrappedDx(match, center(b).x, e.spawnX)) ? a : b);
      e.dir = wrappedDx(match, center(nearest).x, e.spawnX + e.w / 2) >= 0 ? 1 : -1;
      // Snap phase: fully out + player near (<150px) -> short lunge.
      // Damage only if the player is actually in bite range.
      e.biteCooldown = Math.max(0, e.biteCooldown - dt);
      if (e.biteTimer > 0) {
        e.biteTimer = Math.max(0, e.biteTimer - dt);
        const progress = 1 - e.biteTimer / 0.32;
        const lunge = Math.sin(progress * Math.PI) * 46 * e.lungeDir;
        e.x = wrapX(match, e.spawnX + lunge);
        if (!e.biteHitDone && progress > 0.3 && match.state === 'playing') {
          for (const pl of match.players) {
            if (pl.eliminated) continue;
            const dx = wrappedDx(match, center(pl).x, e.x + e.w / 2);
            const dy = center(pl).y - (e.y + e.h / 2);
            // Horizontal lunge: a player bouncing off the mouth from
            // above (pound/stomp) is not in bite range.
            if (Math.abs(dx) < 72 && dy > -18 && dy < 78 && !isDamageImmune(pl)) {
              const result = damagePlayer(match, pl, 'PORTAL-WESEN!');
              if (result) {
                e.biteHitDone = true;
                pl.vx = (dx >= 0 ? 1 : -1) * 340;
                pl.vy = Math.min(pl.vy, -300);
                pl.grounded = false;
                if (result === 'absorbed') pl.stun = Math.max(pl.stun, 0.65);
              }
            }
          }
        }
        if (e.biteTimer <= 0) e.x = e.spawnX;
      } else {
        e.x = e.spawnX;
        const ndx = wrappedDx(match, center(nearest).x, e.spawnX + e.w / 2);
        const ndy = center(nearest).y - (e.y + e.h / 2);
        if (e.exposed >= 0.95 && e.biteCooldown <= 0 &&
            Math.abs(ndx) < 150 && ndy > -60 && ndy < 130 && match.state === 'playing') {
          e.biteTimer = 0.32;
          e.biteCooldown = 1.15;
          e.biteHitDone = false;
          e.lungeDir = ndx >= 0 ? 1 : -1;
          e.dir = e.lungeDir;
          emit(match, 'bite', e.x + e.w / 2, e.y);
        }
      }
    } else if (e.type === 'lavaBubble') {
      if (e.y >= e.spawnY && e.vy >= 0) {
        e.y = e.spawnY; e.vy = 0; e.grounded = false;
        e.waitTimer -= dt;
        if (e.waitTimer <= 0) {
          e.vy = -(780 + (e.phase * 140));
          e.waitTimer = 1.15 + e.phase * 0.9;
          burst(match, e.x + e.w / 2, LAVA_Y, '#ff9800', 8, 160);
        }
      } else {
        e.vy += 1520 * dt;
        e.y += e.vy * dt;
        if (e.y >= e.spawnY && e.vy > 0) {
          e.y = e.spawnY; e.vy = 0;
          burst(match, e.x + e.w / 2, LAVA_Y, '#ff9800', 10, 180);
        }
      }
      e.vx = 0;
    } else {
      // walker / turtle / spiky patrol
      if (e.grounded) {
        const aheadX = e.x + e.w / 2 + e.dir * (e.w / 2 + 12);
        const ahead = terrainHeightAt(course, aheadX);
        const here = terrainHeightAt(course, e.x + e.w / 2);
        const onPlatform = here === Infinity || (e.y + e.h < here - 30);
        if (!onPlatform && (ahead === Infinity || ahead > here + 72 || ahead < here - 72)) {
          e.dir *= -1; // pit edge or cliff: turn around
        }
      }
      e.vx = e.dir * ENEMY_SPEED[e.type];
      // Turtles swim: they float and patrol across water pits.
      moveBody(match, e, dt, { gravity: 1900, floats: e.type === 'turtle' });
      if (e.hitWall) e.dir = -e.hitWall;
      if (e.inLava || e.y > 820) { e.state = 'dead'; e.respawnTimer = 6; continue; }
    }

    if (match.state !== 'playing') continue;
    if (e.type === 'plant' && e.exposed <= 0.35) continue;
    if (e.type === 'lavaBubble' && e.y >= e.spawnY - 4) continue; // submerged

    // --- player contact (every living player; shell/Panzer included) ---
    for (const p of match.players) {
      if (e.state === 'dead') break;
      if (p.eliminated) continue;
      const c = center(p);
      const dx = wrappedDx(match, c.x, e.x + e.w / 2);
      const dy = c.y - (e.y + e.h / 2);
      if (Math.abs(dx) >= (p.w + e.w) / 2) continue;
      if (p.y >= e.y + e.h || e.y >= p.y + p.h) continue;
      const headHit = isHeadHit(match, p, e);
      const powered = p.invincibleTimer > 0;
      const hurt = (reason) => {
        const result = damagePlayer(match, p, reason);
        if (result === 'absorbed') {
          p.stun = Math.max(p.stun, 0.65);
          p.vx = (dx >= 0 ? 1 : -1) * 320;
          p.vy = -300; p.grounded = false;
        }
        return result;
      };
      // V13.2 (Leon): ALLE Gegner haben 1 HP. Kopf-Treffer (Stomp/
      // Pound) toetet jeden Typ - auch Schildkroete (kein Panzer
      // mehr), Stachler, Portal-Wesen, Geist und Lava-Blase.
      // Seitenkontakt bleibt gefaehrlich (Gegner trifft Spieler).
      if (headHit) {
        endSpawnProtection(match, p, 'attack'); // stomping an enemy
        killEnemy(match, e, p);
        if (p.groundPounding) { p.groundPounding = false; p.vy = -820; }
        else p.vy = -760;
        p.grounded = false;
        match.hitstopTimer = Math.max(match.hitstopTimer, 0.008);
        emit(match, 'stomp', e.x, e.y);
        continue;
      }
      if (e.frozenTimer > 0) continue; // eingefroren: harmlos, Punch/Projektil zerschmettert
      if (e.state === 'shell') {
        endSpawnProtection(match, p, 'attack'); // kicking the shell
        e.state = 'shellSlide';
        e.dir = dx >= 0 ? -1 : 1; // away from the kicking player
        e.x = wrapX(match, e.x + e.dir * 30);
        emit(match, 'kick', e.x, e.y);
        continue;
      }
      if (powered) {
        killEnemy(match, e, p); // Kern/Turbo: Kontakt toetet jeden Typ
        continue;
      }
      if (!isDamageImmune(p)) {
        // Side/below contact hurts (head hits already killed above).
        const reason = e.state === 'shellSlide' ? 'PANZER!'
          : e.type === 'spiky' ? 'STACHELN!'
          : e.type === 'ghost' ? 'GEIST!'
          : e.type === 'plant' ? 'PORTAL-WESEN!'
          : e.type === 'lavaBubble' ? 'LAVA!' : 'AUA!';
        if (hurt(reason) && headHit) {
          p.groundPounding = false;
          p.vy = Math.min(p.vy, -560);
          p.grounded = false;
        }
        if (e.state === 'shellSlide') { e.state = 'shell'; e.shellTimer = 5; }
      }
    }
    if (e.state === 'shellSlide') {
      for (const other of match.enemies) {
        if (other === e || other.state === 'dead') continue;
        if (other.type === 'plant' && other.exposed <= 0.1) continue;
        if (Math.abs(wrappedDx(match, other.x, e.x)) < 44 && Math.abs(other.y - e.y) < 46) {
          killEnemy(match, other);
        }
      }
    }
  }
}

// Grenade explosion (fuse end only): radius 125, knockback falloff.
// Victims lose 1 Sprite + layer and can die (V10.1: auch der Schütze
// nimmt Schaden, keine Immunität außer Schild/Kern/Schubs).
// A player who took the direct impact from this grenade can be hit
// again by its explosion (double hit), bypassing the short 0.35s
// impact invulnerability. Shield/invincibility still negate.
function explodeGrenade(match, g) {
  burst(match, g.x, g.y, '#ffb74d', 30, 380);
  burst(match, g.x, g.y, '#ff7043', 18, 260);
  shockRing(match, g.x, g.y, 'rgba(255,183,77,.9)', GRENADE_BLAST_RADIUS_V51);
  sparks(match, g.x, g.y, '#ffd83d', 14);
  match.shakeTimer = Math.max(match.shakeTimer, 0.22);
  const doubleHit = [];
  if (match.state !== 'playing') { emit(match, 'explosion', g.x, g.y, '', '#ffb74d', { player: g.owner, doubleHit }); return; }
  for (const p of match.players) {
    if (p.eliminated) continue;
    if (match.state !== 'playing') break; // round decided mid-blast
    const c = center(p);
    const dx = wrappedDx(match, c.x, g.x);
    const dy = c.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d > GRENADE_BLAST_RADIUS_V51) continue;
    const falloff = 1 - d / 160;
    const dir = dx === 0 ? (p.facing || 1) : Math.sign(dx);
    const impactVictim = g.impactVictims.includes(p.index);
    // Spawn protection negates even the impact+explosion double hit.
    if (p.spawnProtectTimer > 0) continue;
    if (p.invulnTimer > 0 && !impactVictim) continue;
    const status = itemHit(match, p, 'EXPLOSION!');
    if (impactVictim && (status === 'hit' || status === 'absorbed' || status === 'life')) doubleHit.push(p.index);
    if (status === 'hit' || status === 'absorbed' || status === 'life') {
      p.stun = Math.max(p.stun, 0.7);
      p.vx = dir * (330 + 380 * falloff);
      p.vy = Math.min(p.vy, -(260 + 280 * falloff));
      p.grounded = false;
    }
  }
  for (const e of match.enemies) {
    if (e.state === 'dead') continue;
    if (e.type === 'plant' && e.exposed <= 0.1) continue;
    const d = Math.hypot(wrappedDx(match, e.x + e.w / 2, g.x), (e.y + e.h / 2) - g.y);
    if (d <= GRENADE_BLAST_RADIUS_V51) killEnemy(match, e, match.players[g.owner]);
  }
  // V9: explosions crack destructible bricks (2 damage in radius).
  for (const s of match.solids) {
    if (s.type !== 'brick') continue;
    const d = Math.hypot(wrappedDx(match, s.x + s.w / 2, g.x), (s.y + s.h / 2) - g.y);
    if (d <= 110) damageBrick(match, s, 2, g.y < s.y);
  }
  if (match.solids.some(s => s.type === 'broken')) match.solids = match.solids.filter(s => s.type !== 'broken');
  emit(match, 'explosion', g.x, g.y, '', '#ffb74d', { player: g.owner, doubleHit });
}

function updateEntities(match, dt) {
  for(const fx of match.hitFx||[]) fx.life-=dt;
  match.hitFx=(match.hitFx||[]).filter(fx=>fx.life>0);
  for(const chain of match.chains||[]) chain.life-=dt;
  match.chains=(match.chains||[]).filter(c=>c.life>0);
  for(const nuke of match.nukes||[]){nuke.fuse-=dt;nuke.life-=dt;nuke.x=wrapX(match,nuke.x+nuke.vx*dt);nuke.y+=nuke.vy*dt;nuke.rot=Math.atan2(nuke.vy,nuke.vx);
    if(nuke.fuse<=0)explodeNuke(match,nuke);}
  match.nukes=(match.nukes||[]).filter(n=>n.fuse>0);
  for (const s of match.solids) {
    s.bounceT = Math.max(0, (s.bounceT || 0) - dt);
    if (s.freezeT > 0) { s.freezeT -= dt; if (s.freezeT <= 0 && s.used) s.frozenItem = null; }
  }
  if (!match.star.active && match.state === 'playing') {
    match.star.respawnTimer -= dt;
    if (match.star.respawnTimer <= 0) spawnStar(match);
  }
  match.star.pulse += dt;
  // Rope arrows fly up; on arrival the rope becomes climbable.
  match.ropeArrows = (match.ropeArrows || []).filter(arrow => {
    arrow.y += arrow.vy * dt;
    if (arrow.y <= arrow.targetY) {
      match.ropes.push({
        x: arrow.x, topY: arrow.targetY, bottomY: arrow.bottomY, life: Infinity
      });
      emit(match, 'rope', arrow.x, arrow.targetY);
      return false;
    }
    return true;
  });
  match.ropes = (match.ropes || []).filter(r => {
    if (Number.isFinite(r.life)) r.life -= dt;
    return r.life > 0;
  });
  // Loose Sprites arc to their safe target surface, land and wait.
  match.looseStars = match.looseStars.filter(s => {
    s.life -= dt; s.collectDelay -= dt; s.pulse += dt;
    if (s.flightTimer > 0) {
      s.flightTimer = Math.max(0, s.flightTimer - dt);
      const t = 1 - s.flightTimer / s.flightDuration;
      const dx = wrappedDx(match, s.targetX, s.startX);
      s.x = wrapX(match, s.startX + dx * t);
      const arc = Math.sin(t * Math.PI) * clamp(Math.abs(dx) * 0.42, 70, 230);
      s.y = s.startY + (s.targetY - s.startY) * t - arc;
      s.vx = dx / s.flightDuration;
      s.vy = 0;
      if (s.flightTimer <= 0) {
        s.x = s.targetX; s.y = s.targetY;
        s.vx = 0; s.vy = 0; s.grounded = true;
        burst(match, s.x, s.y + 14, '#7dd7ff', 8, 140);
      }
    } else if (!s.grounded) {
      // Knocked loose without a flight plan: normal physics, floats.
      moveCentered(match, s, dt, {
        gravity: 1500, maxFall: 900, wallBounce: true,
        bounce: 0.58, minBounce: 270, bounceFriction: 0.82,
        floats: true, groundFriction: 420
      });
      if (s.inLava) { burst(match, s.x, LAVA_Y, '#ff9800', 12, 200); s.life = 0; }
      if (s.y > 820) s.life = 0;
    }
    return s.life > 0;
  });
  match.powerups = match.powerups.filter(power => {
    power.life -= dt; power.pulse += dt;
    // Magnet: items within 140px accelerate toward the nearest player.
    let magnet = null, magnetD = 140;
    for (const p of match.players) {
      if (p.eliminated) continue;
      const c = center(p);
      const d = Math.hypot(wrappedDx(match, c.x, power.x), c.y - power.y);
      if (d < magnetD) { magnetD = d; magnet = p; }
    }
    if (magnet && match.state === 'playing') {
      const c = center(magnet);
      const dx = wrappedDx(match, c.x, power.x);
      const dy = c.y - power.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const accel = 1500 + 1900 * (1 - d / 140);
      power.vx = clamp(power.vx + dx / d * accel * dt, -560, 560);
      power.vy = clamp(power.vy + dy / d * accel * dt, -560, 560);
    }
    const bouncy = power.type === 'core' || power.type === 'smoke';
    moveCentered(match, power, dt, {
      gravity: magnet ? 260 : 1150, maxFall: 460, wallBounce: true,
      bounce: bouncy ? 0.6 : 0, minBounce: 230, floats: true
    });
    if (power.inLava) {
      burst(match, power.x, LAVA_Y, '#ff9800', 14, 220);
      emit(match, 'hurt', power.x, LAVA_Y - 30, 'VERBRANNT!', '#ffab91');
      power.life = 0;
    }
    // Walking items keep their pace on the ground when not magnetized.
    if (!magnet && power.grounded && !power.inWater && Math.abs(power.vx) < 80) {
      power.vx = (power.vx < 0 ? -1 : 1) * 85;
    }
    if (power.y > 820) power.life = 0;
    return power.life > 0;
  });
  // Grenades: tile collision + bounce, one direct-impact hit, explosion
  // only when the fuse ends (grenade.fuse drives the blink in render).
  match.grenades = (match.grenades || []).filter(g => {
    g.fuse -= dt;
    g.life = g.fuse;
    g.armTimer = Math.max(0, (g.armTimer || 0) - dt);
    g.rot = (g.rot || 0) + g.vx * dt * 0.02;
    moveCentered(match, g, dt, {
      gravity: 1500, maxFall: 920, wallBounce: true,
      bounce: 0.48, minBounce: 165, bounceFriction: 0.78,
      ceilingBounce: 0.4, groundFriction: 520
    });
    if (g.hitWall) g.vx *= 0.55;
    if (g.inLava || g.y > 820) { explodeGrenade(match, g); return false; }
    if (match.state === 'playing' && !g.impactDone) {
      // Direct impact on a player: damage + 1 Sprite, NO explosion,
      // only 0.35s invulnerability so the fuse explosion can follow up.
      for (const p of match.players) {
        if (p.eliminated) continue;
        if (p.index === g.owner && g.armTimer > 0) continue;
        if (!circleHitsBox(match, g.x, g.y, GRENADE_HIT_RADIUS_V51, p)) continue;
        if (shieldedByPush(p)) {
          g.vx = p.facing * 430; g.vy = -330; g.grounded = false;
          sparks(match, g.x, g.y, '#ffffff', 8);
          emit(match, 'push', g.x, g.y);
          break;
        }
        if (isDamageImmune(p)) continue; // protected: grenade passes
        g.impactDone = true;
        g.impactVictims.push(p.index);
        const status = itemHit(match, p, 'GRANATE!', { invuln: 0.35, invulnExact: true });
        if (status === 'hit' || status === 'absorbed' || status === 'life') {
          emit(match, 'grenadeHit', g.x, g.y, '', '#a5d6a7', { player: g.owner, victim: p.index });
        }
        if (status === 'hit' || status === 'absorbed') {
          p.stun = Math.max(p.stun, 0.5);
          p.vx = (wrappedDx(match, center(p).x, g.x) >= 0 ? 1 : -1) * 380;
          p.vy = Math.min(p.vy, -260);
          p.grounded = false;
        }
        g.vx *= -0.25; g.vy = Math.min(g.vy, -140);
        burst(match, g.x, g.y, '#a5d6a7', 12, 220);
        break;
      }
      if (!g.impactDone) {
        for (const e of match.enemies) {
          if (e.state === 'dead') continue;
          if (e.type === 'plant' && e.exposed <= 0.1) continue;
          if (!circleHitsBox(match, g.x, g.y, GRENADE_HIT_RADIUS_V51, e)) continue;
          g.impactDone = true;
          killEnemy(match, e, match.players[g.owner]);
          g.vx *= -0.25; g.vy = Math.min(g.vy, -140);
          break;
        }
      }
    }
    if (g.fuse <= 0) { explodeGrenade(match, g); return false; }
    return true;
  });
  // Projectiles: shuriken (fast, 2 wall bounces, ghost immune) and
  // frost orbs (gravity, freeze enemies 3s, slow players + 1 Sprite).
  match.projectiles = (match.projectiles || []).filter(pr => {
    pr.life -= dt;
    pr.rot = (pr.rot || 0) + dt * 22 * Math.sign(pr.vx || 1);
    if (pr.type === 'shuriken') {
      moveCentered(match, pr, dt, { gravity: 0, wallBounce: true, ceilingBounce: 0.9 });
      if (pr.hitWall || pr.hitCeiling || pr.grounded) {
        pr.bounces -= 1;
        if (pr.bounces < 0) { sparks(match, pr.x, pr.y, '#b0bec5', 6); return false; }
        if (pr.grounded) { pr.vy = -240; pr.grounded = false; }
        if (pr.hitCeiling) pr.vy = Math.abs(pr.vy) || 160;
        emit(match, 'kick', pr.x, pr.y);
      }
      pr.vy = approach(pr.vy, 0, 900 * dt);
    } else { // V52 alle Neutral-Projektile mit eigener Gravitation
      moveCentered(match, pr, dt, {
        gravity: pr.gravity ?? (pr.type==='frost'?1250:0), maxFall: 880,
        wallBounce: (pr.bounces||0)>0, ceilingBounce: 0.2
      });
      if ((pr.hitWall || pr.hitCeiling || pr.grounded) && (pr.bounces||0)>0) {
        pr.bounces-=1; pr.vy=Math.min(pr.vy,-220); pr.grounded=false;
      } else if (pr.hitWall || pr.hitCeiling || pr.grounded) {
        burst(match, pr.x, pr.y, pr.type==='frost'?'#9fe8ff':'#ffd83d', 14, 220);
        return false;
      }
      if (pr.type==='frost' && rand(match) < 0.7) {
        match.particles.push({ kind: 'spark', x: pr.x, y: pr.y, vx: -pr.vx * 0.15,
          vy: 30, life: 0.3, maxLife: 0.3, color: '#9fe8ff', size: 3 });
      }
    }
    if (pr.inLava || pr.y > 820 || pr.life <= 0) return false;
    if (match.state !== 'playing') return true;
    const radius = projectileHitRadius(pr.type); // V51 = sichtbarer Radius
    for (const e of match.enemies) {
      // V13.2: 1 HP - jedes Projektil toetet jeden Gegner (Frost
      // zerschmettert statt einzufrieren, Geist/Lava nicht immun).
      if (e.state === 'dead') continue;
      if (e.type === 'plant' && e.exposed <= 0.1) continue;
      if (!circleHitsBox(match, pr.x, pr.y, radius, e)) continue;
      killEnemy(match, e, match.players[pr.owner]);
      emit(match, 'projectileHit', pr.x, pr.y, '', pr.type === 'frost' ? '#9fe8ff' : '#eceff1',
        { player: pr.owner, kind: pr.type });
      burst(match, pr.x, pr.y, pr.type === 'frost' ? '#9fe8ff' : '#eceff1', 14, 230);
      return false;
    }
    // V11: any living non-owner can be hit (first in index order);
    // an invulnerable player is passed through, as in 2P before.
    for (const victim of match.players) {
      if (victim.index === pr.owner || victim.eliminated) continue;
      if (!circleHitsBox(match, pr.x, pr.y, radius, victim)) continue;
      if (shieldedByPush(victim)) {
        // Deflected back at the thrower.
        pr.owner = victim.index;
        pr.vx = victim.facing * Math.abs(pr.vx);
        pr.vy = pr.type === 'frost' ? -240 : 0;
        sparks(match, pr.x, pr.y, '#ffffff', 10);
        emit(match, 'push', pr.x, pr.y);
        return true;
      }
      if (isDamageImmune(victim)) continue; // passes through
      const status = itemHit(match, victim,
        ({frost:'FROST!',shuriken:'SHURIKEN!',dumbbell:'HANTEL!',lasso:'LASSO!',leafarrow:'BLATTPFEIL!',cannon:'KANONE!',katana:'KATANA!',axe:'AXT!',hack:'HACK!',shield:'WAPPEN!',core:'KERN!',smoke:'RAUCHBOMBE!',turbo:'TURBO!'})[pr.type]||'PROJEKTIL!');
      if (status === 'life') {
        emit(match, 'projectileHit', pr.x, pr.y, '', '#ffffff', { player: pr.owner, kind: pr.type });
      } else if (status === 'hit' || status === 'absorbed') {
        emit(match, 'projectileHit', pr.x, pr.y, '', '#ffffff', { player: pr.owner, kind: pr.type });
        victim.stun = Math.max(victim.stun, pr.type === 'frost' ? 0.45 : 0.6);
        victim.vx = (wrappedDx(match, center(victim).x, pr.x) >= 0 ? 1 : -1) * 330;
        victim.vy = Math.min(victim.vy, -240);
        victim.grounded = false;
        if (pr.type === 'frost') victim.slowTimer = 2.5;
        if (pr.type === 'smoke') victim.smokeTimer = Math.max(victim.smokeTimer||0,1.2);
      }
      burst(match, pr.x, pr.y, pr.type === 'frost' ? '#9fe8ff' : '#eceff1', 16, 250);
      return false;
    }
    return true;
  });
  // Empty cans: pure physics debris, no collision, fade after ~4s.
  match.debris = (match.debris || []).filter(d => {
    d.life -= dt;
    d.rot = (d.rot || 0) + (d.vr || 0) * dt;
    moveCentered(match, d, dt, {
      gravity: 1450, maxFall: 900, wallBounce: true,
      bounce: 0.42, minBounce: 145, bounceFriction: 0.7,
      ceilingBounce: 0.35, groundFriction: 640
    });
    if (d.hitWall) d.vx *= 0.5;
    if (d.grounded) d.vr = approach(d.vr || 0, 0, 14 * dt);
    if (d.inLava || d.y > 820) return false;
    return d.life > 0;
  });
  match.fireballs = [];
  // V12.2: in-place compaction instead of filter() allocations at 120Hz.
  {
    const arr = match.particles; let w = 0;
    for (let r = 0; r < arr.length; r++) {
      const p = arr[r];
      p.life -= dt;
      p.x = wrapX(match, p.x + p.vx * dt);
      p.y += p.vy * dt;
      if (p.kind === 'ring') p.size = p.maxRadius ? p.maxRadius * Math.min(1, (p.maxLife - p.life) / 0.18) : p.size + 620 * dt;
      else if (p.kind === 'dust') { p.vy -= 60 * dt; p.vx *= (1 - 2.4 * dt); p.size += 14 * dt; }
      else if (p.kind === 'smoke') { p.vy -= 42 * dt; p.vx *= (1 - 2.0 * dt); p.size += 20 * dt; }
      else if (p.kind === 'flame') { p.vy -= 260 * dt; p.vx *= (1 - 3.2 * dt); p.size = Math.max(1, p.size - 12 * dt); }
      else if (p.kind === 'line') { /* straight speed lines */ }
      else p.vy += 520 * dt;
      if (p.life > 0) arr[w++] = p;
    }
    arr.length = w;
    const fl = match.floaters; let fw = 0;
    for (let r = 0; r < fl.length; r++) {
      const f = fl[r]; f.life -= dt; f.y -= 48 * dt;
      if (f.life > 0) fl[fw++] = f;
    }
    fl.length = fw;
  }
}

function updateCameras(match, dt) {
  // Vertical extension: view height 720, maps up to 1440 tall
  // (course.heightPx / heightTiles, max 30 tiles), so cameraY ranges
  // over [720 - heightPx, 0] (default [-720, 0]) and player y may go
  // negative down to -720. Deadzone + lookahead mirror the x axis.
  const course = match.course;
  const heightPx = course.heightPx || (course.heightTiles ? course.heightTiles * 48 : 1440);
  const minCamY = Math.min(0, (match.options.viewH || 720) - heightPx);
  for (const p of match.players) {
    const c = center(p);
    const baseViewW = match.options.viewW || VIEW_W;
    const viewW = match.options.mode === 'local' ? (baseViewW / 2) / 0.72 : baseViewW;
    const screenX = wrappedDx(match, c.x, p.cameraX + viewW / 2);
    const lookahead = p.facing * 86 + p.vx * 0.21;
    let desired = p.cameraX;
    if (Math.abs(screenX - lookahead) > 52) {
      desired = c.x + lookahead - viewW / 2 - Math.sign(screenX - lookahead) * 52;
    }
    // Critically-damped-ish spring: smooth follow with a hint of settle,
    // never jittery, never lagging behind at chain speed.
    const dx = wrappedDx(match, desired, p.cameraX);
    p.camVelX += (dx * 26 - p.camVelX * 9.5) * dt;
    p.cameraX = wrapX(match, p.cameraX + p.camVelX * dt);
    const viewH = match.options.viewH || 720;
    const anchor = match.options.mode === 'local' ? 272 : viewH / 2;
    const screenY = c.y - (p.cameraY + anchor);
    const lookaheadY = clamp(p.vy * 0.16, -92, 92);
    let desiredY = p.cameraY;
    if (Math.abs(screenY - lookaheadY) > 68) {
      desiredY = c.y - lookaheadY - anchor - Math.sign(screenY - lookaheadY) * 68;
    }
    desiredY = clamp(desiredY, minCamY, 0);
    p.camVelY += ((desiredY - p.cameraY) * 22 - p.camVelY * 9) * dt;
    p.cameraY = clamp(p.cameraY + p.camVelY * dt, minCamY, 0);
  }
}

export function updateMatch(match, inputs, dt) {
  match.elapsed += dt;
  match.contactCooldown = Math.max(0, match.contactCooldown - dt);
  if (match.contactCooldowns) {
    for (const key of Object.keys(match.contactCooldowns)) {
      match.contactCooldowns[key] = Math.max(0, match.contactCooldowns[key] - dt);
    }
  }
  match.shakeTimer = Math.max(0, match.shakeTimer - dt);
  match.shakePower = Math.max(0, (match.shakePower || 0) - dt * 3.2);
  match.zoomPunch = Math.max(0, (match.zoomPunch || 0) - dt * 3.4);
  if (match.comboFx) { match.comboFx.life -= dt; if (match.comboFx.life <= 0) match.comboFx = null; }
  for (const p of match.players) {
    if ((p.comboWindow || 0) > 0) { p.comboWindow -= dt; if (p.comboWindow <= 0) p.comboHits = 0; }
  }

  if (match.state === 'countdown') {
    const before = Math.ceil(match.countdown);
    match.countdown -= dt;
    if (Math.ceil(match.countdown) !== before && match.countdown > 0.2) emit(match, 'countdown');
    if (match.countdown <= 0) { match.state = 'playing'; emit(match, 'go'); }
    match.star.pulse += dt;
    updateCameras(match, dt);
    return;
  }
  if (match.state === 'roundEnd') {
    match.roundEndTimer -= dt;
    for (const p of match.players) updateAnimation(p, dt, match);
    updateEntities(match, dt);
    if (match.roundEndTimer <= 0) {
      if (match.wins[match.roundWinner.index] >= match.options.roundsToWin) {
        match.state = 'matchEnd';
        match.matchWinner = match.roundWinner;
        emit(match, 'matchWin', center(match.matchWinner).x, match.matchWinner.y - 70, '', '#ffe45e',
          { player: match.matchWinner.index });
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return;
  }
  if (match.state === 'matchEnd') {
    for (const p of match.players) updateAnimation(p, dt, match);
    return;
  }
  if (match.state !== 'playing') return;

  // V11: inputs is an array of length playerCount; missing entries
  // (or a missing array) mean blankInput. CPU slots (isBotPlayer:
  // explicit botLevels, else mode 'cpu' = P2 / 'bot' = all) ignore
  // their shell input and run the bot brain; eliminated spectators
  // produce no input and are not stepped. Inputs are generated for
  // every slot in index order before anyone steps, then players step,
  // collide pairwise and collect - all in index order, stopping as
  // soon as the round ends. For 2P this is exactly the old sequence
  // (same bot RNG order, same step/collision/collect order).
  const shellInputs = Array.isArray(inputs) ? inputs : [];
  const effectiveInputs = match.players.map((p, i) => {
    if (p.eliminated) return blankInput();
    return isBotPlayer(match, p) ? botControl(match, p, dt)
      : (shellInputs[i] || blankInput());
  });
  for (let i = 0; i < match.players.length; i++) {
    if (match.state !== 'playing') break;
    const p = match.players[i];
    if (p.eliminated) {
      p.vx = 0; p.vy = 0; // parked spectator: idle, no run-in-place
      updateAnimation(p, dt, match);
      continue;
    }
    stepPlayer(match, p, effectiveInputs[i], dt);
  }
  if (match.state === 'playing') {
    for (let i = 0; i < match.players.length && match.state === 'playing'; i++) {
      for (let j = i + 1; j < match.players.length && match.state === 'playing'; j++) {
        handlePlayerCollision(match, match.players[i], match.players[j]);
      }
    }
    for (const p of match.players) {
      if (match.state !== 'playing') break;
      collectChecks(match, p);
    }
  }
  updateEntities(match, dt);
  updateEnemies(match, dt);
  updateCameras(match, dt);
}
