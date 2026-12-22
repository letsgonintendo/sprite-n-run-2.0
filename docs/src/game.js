// Core simulation: DOM-free, deterministic fixed-step friendly.
// Rendering, input devices and audio live outside this module; the core
// emits events (sound cues / floaters) that the shell consumes.
import { PHYS, DEFAULT_OPTIONS, FORM_SIZE, VIEW_W, ROULETTE_ITEMS, ITEM_NAMES, CHARACTERS } from './config.js';
import { COURSES, getCourse } from './courses.js';

export const blankInput = () => ({
  left: false, right: false, jump: false, sneak: false, run: false,
  action: false, item: false, jumpPressed: false, actionPressed: false, itemPressed: false,
  push: false, pushPressed: false,
  // V8.1: ground pound is its own mappable action (no hidden trigger).
  pound: false, poundPressed: false,
  // Climbing is steered with up/down (pad/stick/d-pad/keys, shell-provided).
  up: false, down: false
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const approach = (v, target, amount) => v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);
export const center = p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });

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
  // Character select: one valid character id per player, always.
  const validChars = CHARACTERS.map(c => c.id);
  opts.characters = [0, 1].map(i =>
    validChars.includes(opts.characters?.[i]) ? opts.characters[i] : DEFAULT_OPTIONS.characters[i]);
  const match = {
    options: opts,
    state: 'countdown', // countdown | playing | roundEnd | matchEnd
    countdown: 3.2,
    roundEndTimer: 0,
    round: 1,
    wins: [0, 0],
    course: null,
    players: [],
    star: { x: 0, y: 0, active: false, respawnTimer: 0, pulse: 0 },
    looseStars: [], powerups: [], fireballs: [], enemies: [],
    grenades: [], projectiles: [], debris: [],
    climbables: [], ropes: [], ropeArrows: [],
    coins: [], solids: [], particles: [], floaters: [], events: [],
    elapsed: 0, contactCooldown: 0, hitstopTimer: 0, shakeTimer: 0,
    roundWinner: null, matchWinner: null, lastStarCollector: null
  };
  startRound(match, true);
  return match;
}

function pickCourse(match) {
  if (match.options.course === 'random') {
    return COURSES[Math.floor(rand(match) * COURSES.length)];
  }
  return getCourse(match.options.course);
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

function makePlayer(match, index) {
  const spawnX = match.course.spawns[index];
  const groundY = terrainHeightAt(match.course, spawnX + 22);
  return {
    index, x: spawnX, y: groundY - FORM_SIZE.small.h, w: FORM_SIZE.small.w, h: FORM_SIZE.small.h, vx: 0, vy: 0,
    perfectWindow: 0, chainBoost: 0,
    facing: index === 0 ? 1 : -1, grounded: true, crouching: false, skidding: false,
    score: 0, coins: 0, lives: match.options.lives,
    character: match.options.characters[index],
    // V6 item model: size and ability are independent layers. `form` is a
    // derived field kept in sync for the renderer (see syncForm).
    size: 'small', ability: null, prevSize: null,
    form: 'small', big: false, fire: false, formTimer: 0, shellDashTimer: 0, inWater: false,
    storedItem: null, invincibleTimer: 0, invulnTimer: 0, stun: 0,
    // V7: ammo (shuriken), shield bubble, smoke blink, frost slow,
    // push (Schubsen) cooldown + active shield window, item consume.
    ammo: 0, ammoType: null, shieldTimer: 0, smokeTimer: 0, slowTimer: 0,
    pushCooldown: 0, pushTimer: 0, consumeTimer: 0, consumeKind: null,
    climbing: null, climbTimer: 0, climbGrace: 0, prevPound: false,
    coyote: 0, jumpBuffer: 0, chainTimer: 0, chainStage: 0, currentJumpStage: 0,
    sneakTime: 0, prevSneak: false, prevJump: false,
    flipTimer: 0, flipDuration: 0.01, flipDirection: 1, longJumping: false,
    wallDir: 0, wallTimer: 0, groundPounding: false, poundHover: 0,
    actionCooldown: 0, cameraX: spawnX - 500, cameraY: 0,
    runCycle: 0, animTime: rand(match) * 10, landTimer: 0, jumpTimer: 0,
    lean: 0, wallSliding: false, wallJumpTimer: 0, airTime: 0, camVelX: 0, camVelY: 0, fallSpeedAtLand: 0,
    skidTimer: 0, dustTimer: 0, blinkTimer: 2 + rand(match) * 3, squash: 0,
    anim: { name: 'idle', frame: 0, time: 0 },
    botThink: 0, botJumpCooldown: 0, botInput: blankInput()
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
      knockTimer: 0, knockVx: 0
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
  e.knockTimer = 0; e.knockVx = 0;
  e.exposed = e.type === 'plant' ? 0 : 1;
  e.grounded = !['flyer', 'ghost', 'lavaBubble'].includes(e.type);
  e.waitTimer = 0.8;
}

export function startRound(match, first = false) {
  if (first || match.options.course === 'random') match.course = pickCourse(match);
  const course = match.course;
  match.players = [makePlayer(match, 0), makePlayer(match, 1)];
  match.solids = course.solids.map((s, i) => ({
    ...s, used: false, bounceT: 0, frozenItem: null, freezeT: 0,
    phase: (i * 0.618) % 1 // golden-ratio offset: neighbouring displays differ
  }));
  match.coins = course.coins.map(c => ({ ...c, taken: false }));
  match.enemies = makeEnemies(course, match);
  match.looseStars = []; match.powerups = []; match.fireballs = [];
  match.grenades = []; match.projectiles = []; match.debris = [];
  match.ropes = []; match.ropeArrows = [];
  // Vertical extension: vines from the course ({x,y,w,h,type:'vine'} px).
  match.climbables = (course.climbables || []).map(c => ({ ...c }));
  match.particles = []; match.floaters = [];
  match.contactCooldown = 0; match.hitstopTimer = 0; match.shakeTimer = 0;
  match.roundWinner = null;
  match.state = 'countdown';
  match.countdown = 3.2;
  match.players.forEach(p => { p.cameraX = wrapX(match, center(p).x - VIEW_W / 2); p.cameraY = 0; });
  spawnStar(match, true);
}

function emit(match, type, x = 0, y = 0, text = '', color = '#ffffff') {
  match.events.push({ type, x, y, text, color });
  if (text) match.floaters.push({ x, y, text, color, life: 0.95 });
}
function dustPuff(match, x, y, dir = 0, count = 3, color = 'rgba(255,255,255,.85)') {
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
  for (let i = 0; i < count; i++) {
    const a = rand(match) * Math.PI * 2;
    const sp = 120 + rand(match) * 260;
    match.particles.push({
      kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.28 + rand(match) * 0.25, maxLife: 0.53, color, size: 3 + rand(match) * 3
    });
  }
}
function shockRing(match, x, y, color = 'rgba(255,255,255,.9)') {
  match.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.34, maxLife: 0.34, color, size: 12 });
}
function burst(match, x, y, color, count = 16, speed = 220) {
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
// V8 item freedom: options.itemRules maps item -> 'both'|'p1'|'p2'|'off'.
// The block display cycles the union pool; the hitting player receives
// the shown item if allowed for them, otherwise the next allowed item in
// the cycle. If a player has no item allowed at all, the block gives a
// coin instead (documented fallback, never a dead block).
export function itemPoolFor(match, playerIndex) {
  const rules = match.options.itemRules || {};
  return ROULETTE_ITEMS.filter(item => {
    const r = rules[item] || 'both';
    return r === 'both' || r === (playerIndex === 0 ? 'p1' : 'p2');
  });
}
export function roulettePool(match) {
  const rules = match.options.itemRules || {};
  const pool = ROULETTE_ITEMS.filter(item => (rules[item] || 'both') !== 'off');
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
  let candidates = match.course.starSpawns.filter(point => match.players.every(p => {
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
  if (p.ability && FORM_SIZE[p.ability]) return p.ability;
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

function setAbility(match, p, type) {
  if (p.ability === 'shield' && type !== 'shield') p.shieldTimer = 0;
  p.ability = type;
  p.ammo = type === 'shuriken' ? 6 : 0;
  p.ammoType = type === 'shuriken' ? 'shuriken' : null;
  if (type === 'shield') p.shieldTimer = 20;
  syncForm(match, p, true);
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
  if (type === 'can') {
    p.size = 'big';
    syncForm(match, p, true);
    emit(match, 'powerup', c.x, p.y - 30, 'POWER-DOSE!', '#ffd83d');
  } else if (type === 'grenade' || type === 'shuriken' || type === 'frost' || type === 'shield') {
    setAbility(match, p, type);
    const label = { grenade: 'GRANATENWERFER!', shuriken: 'NINJA-STERNE!', frost: 'FROST-ORB!', shield: 'SCHILD-BLASE!' }[type];
    const color = { grenade: '#a5d6a7', shuriken: '#b0bec5', frost: '#9fe8ff', shield: '#8fd0ff' }[type];
    emit(match, 'powerup', c.x, p.y - 30, label, color);
  } else if (type === 'core') {
    p.invincibleTimer = 8;
    emit(match, 'powerup', c.x, p.y - 30, 'KOSMISCHER KERN!', '#c39bff');
  } else if (type === 'smoke') {
    p.smokeTimer = 1.2;
    smokeBlink(match, p);
    emit(match, 'powerup', center(p).x, p.y - 30, 'RAUCHBOMBE!', '#b0bec5');
  }
}

function pickupItem(match, p, type) {
  // Stored-item slot: an item that gives no immediate benefit (already
  // big, same ability with full ammo, shield already up, already
  // invincible) is stored instead of wasted; anything that helps now
  // applies at once. Smoke always helps (blink), so it never stores.
  let useful = true;
  if (type === 'can') useful = p.size !== 'big';
  else if (type === 'grenade' || type === 'frost') useful = p.ability !== type;
  else if (type === 'shuriken') useful = p.ability !== 'shuriken' || p.ammo < 6;
  else if (type === 'shield') useful = p.shieldTimer <= 0;
  else if (type === 'core') useful = p.invincibleTimer <= 0;
  if (!useful && type !== 'smoke' && !p.storedItem) {
    p.storedItem = type;
    emit(match, 'powerup', center(p).x, p.y - 30, 'ITEM GESPEICHERT', '#bdeaff');
    return;
  }
  // Consume animation (drink for the can); the empty can is tossed as
  // debris when consumeTimer runs out (stepPlayer).
  p.consumeTimer = 0.45;
  p.consumeKind = type;
  sparks(match, center(p).x, center(p).y, '#ffffff', 8);
  applyItem(match, p, type);
}

function spawnPowerup(match, x, y, forPlayer = null, forcedType = null) {
  if (forcedType) {
    match.powerups.push({ x, y, w: 36, h: 36, vx: (forPlayer ? forPlayer.facing : 1) * 85, vy: -150, type: forcedType, life: 12, pulse: 0, grounded: false });
    return;
  }
  // Coin power-up pool (8 coins): all V7 items except the coin itself.
  const roll = rand(match);
  const losing = forPlayer && match.players[1 - forPlayer.index].score - forPlayer.score >= 2;
  let type;
  if (losing && roll < 0.18) type = 'core';
  else if (roll < 0.24) type = 'can';
  else if (roll < 0.42) type = 'grenade';
  else if (roll < 0.58) type = 'shuriken';
  else if (roll < 0.72) type = 'frost';
  else if (roll < 0.84) type = 'shield';
  else if (roll < 0.92) type = 'smoke';
  else type = 'core';
  match.powerups.push({ x, y, w: 36, h: 36, vx: (rand(match) < 0.5 ? -1 : 1) * 85, vy: 40, type, life: 12, pulse: 0, grounded: false });
}

// --- V7 hit model -----------------------------------------------------
// EVERY hit (PvP, enemy, projectile, explosion, contact) costs exactly
// 1 Sprite when score > 0, even when an ability/size layer absorbs the
// damage. Exceptions: the shield bubble negates damage AND Sprite loss
// completely (and is consumed), invincibility negates, and the push
// window negates projectiles / grenade impact / stomp attempts (checked
// at those call sites via shieldedByPush). Death (loseLife: pit, lava,
// lethal enemy hit at small size) also drops exactly 1 Sprite.
export function shieldedByPush(p) { return p.pushTimer > 0; }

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

// Central hit resolution. opts: { invuln, invulnExact, lethal }.
// Returns 'negated' | 'shielded' | 'absorbed' | 'hit' | 'life'.
// lethal: with no layer left the hit costs a life (enemy contact);
// loseLife drops the 1 Sprite, so it is never dropped twice.
function hitPlayer(match, p, reason = '', opts = {}) {
  if (p.invincibleTimer > 0) return 'negated';
  p.climbing = null; // a hit while climbing knocks you off
  if (p.shieldTimer > 0) {
    p.shieldTimer = 0;
    if (p.ability === 'shield') { p.ability = null; syncForm(match, p, true); }
    p.invulnTimer = Math.max(p.invulnTimer, 1.0);
    burst(match, center(p).x, center(p).y, '#8fd0ff', 20, 260);
    emit(match, 'hurt', center(p).x, p.y - 24, 'SCHILD HÄLT!', '#8fd0ff');
    return 'shielded';
  }
  const hasLayer = !!p.ability || p.size === 'big';
  if (opts.lethal && !hasLayer) {
    emit(match, 'hurt', center(p).x, p.y - 24, reason || 'AUA!', '#ff8a80');
    loseLife(match, p);
    return 'life';
  }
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
  if (p.invincibleTimer > 0 || p.invulnTimer > 0) return false;
  return hitPlayer(match, p, reason, { lethal: true, invuln: 1.1 });
}

function endRound(match, winner) {
  match.roundWinner = winner;
  match.wins[winner.index] += 1;
  match.state = 'roundEnd';
  match.roundEndTimer = 2.8;
  burst(match, center(winner).x, center(winner).y - 40, '#ffd83d', 70, 360);
  emit(match, 'roundWin', center(winner).x, winner.y - 60,
    match.wins[winner.index] >= match.options.roundsToWin ? 'MATCH!' : 'RUNDE GEWONNEN!', '#ffe45e');
}

function awardStar(match, p, x, y) {
  p.score += 1;
  match.lastStarCollector = p.index;
  burst(match, x, y, '#7dd7ff', 34, 330);
  sparks(match, x, y, '#bfeaff', 14);
  shockRing(match, x, y, 'rgba(125,215,255,.85)');
  emit(match, 'starCollect', x, y - 44, `Sprite ${p.score}`, '#7dd7ff');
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

function botControl(match, p, dt) {
  p.botThink -= dt;
  p.botJumpCooldown -= dt;
  const input = p.botInput;
  input.jumpPressed = false; input.actionPressed = false; input.itemPressed = false;
  input.pushPressed = false; input.poundPressed = false; input.up = false; input.down = false;
  if (p.botThink > 0) return input;
  p.botThink = 0.09 + rand(match) * 0.05;
  const c = center(p);
  const opponent = match.players[1 - p.index];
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
  const dx = wrappedDx(match, target.x, c.x);
  const dir = dx < -24 ? -1 : dx > 24 ? 1 : 0;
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
  const abilityReady = p.actionCooldown <= 0 && (
    (p.ability === 'grenade' && odist > 170 && odist < 580 && Math.abs(ody) < 180) ||
    (p.ability === 'shuriken' && p.ammo > 0 && odist < 640 && Math.abs(ody) < 90) ||
    (p.ability === 'frost' && odist < 500 && Math.abs(ody) < 130));
  if (abilityReady) {
    p.facing = odx >= 0 ? 1 : -1;
    input.action = true; input.actionPressed = true;
  } else input.action = false;
  // Push when the opponent is very close and in front.
  if (p.pushCooldown <= 0 && Math.sign(odx) === p.facing &&
      Math.abs(odx) > 18 && Math.abs(odx) < 82 && Math.abs(ody) < 70) {
    input.push = true; input.pushPressed = true;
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
  const storedUseful = p.storedItem && (
    (p.storedItem === 'can' && p.size !== 'big') ||
    ((p.storedItem === 'grenade' || p.storedItem === 'frost') && p.ability !== p.storedItem) ||
    (p.storedItem === 'shuriken' && (p.ability !== 'shuriken' || p.ammo < 3)) ||
    (p.storedItem === 'shield' && p.shieldTimer <= 0) ||
    (p.storedItem === 'core' && odist < 420) ||
    (p.storedItem === 'smoke' && odist < 200));
  if (storedUseful) { input.item = true; input.itemPressed = true; }
  else input.item = false;
  return input;
}

function startFlip(p, direction, duration = 0.52) {
  p.flipTimer = duration; p.flipDuration = duration; p.flipDirection = direction;
}

function stageDust(p) { return Math.abs(p.vx) > 380 ? 5 : 3; }
function tryJump(match, p, input) {
  if (p.jumpBuffer <= 0 || p.stun > 0) return false;
  if (!p.grounded && p.wallTimer > 0 && p.wallDir !== 0) {
    p.jumpBuffer = 0;
    p.vx = -p.wallDir * PHYS.wallJumpVelocityX;
    p.vy = -PHYS.wallJumpVelocity;
    p.facing = -p.wallDir;
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0; p.wallTimer = 0;
    p.jumpTimer = 0.22; p.wallJumpTimer = 0.24; p.squash = -0.24; p.wallSliding = false;
    dustPuff(match, center(p).x + p.wallDir * 20, center(p).y, -p.wallDir, 5);
    emit(match, 'jump', center(p).x, p.y - 14, 'WALL JUMP!', '#ffffff');
    return true;
  }
  if (!(p.grounded || p.coyote > 0)) return false;
  const speed = Math.abs(p.vx);
  p.jumpBuffer = 0; p.coyote = 0; p.grounded = false;
  p.longJumping = false; p.groundPounding = false; p.squash = -0.26; p.jumpTimer = 0.22;
  dustPuff(match, center(p).x, p.y + p.h - 2, -p.facing, stageDust(p));
  characterParticles(match, p, center(p).x, p.y + p.h - 2, -p.facing, 3);
  const jumpScale = 1;

  if (match.options.customMoves && input.sneak && speed >= PHYS.longJumpMinSpeed) {
    p.currentJumpStage = 0; p.chainStage = 0; p.chainTimer = 0;
    p.vx = p.facing * PHYS.longJumpVelocityX;
    p.vy = -PHYS.longJumpVelocityY;
    p.longJumping = true;
    startFlip(p, p.facing, 0.42);
    emit(match, 'jump', center(p).x, p.y - 18, 'LONG JUMP!', '#bdeaff');
    return true;
  }
  if (match.options.customMoves && input.sneak && speed < PHYS.longJumpMinSpeed) {
    p.currentJumpStage = 3; p.chainStage = 0; p.chainTimer = 0;
    p.vx = -p.facing * 272;
    p.vy = -PHYS.backflipVelocity * jumpScale;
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
    if (p.perfectWindow > 0) emit(match, 'perfect', center(p).x, p.y - 30, 'PERFEKT!', '#7dd7ff');
  }
  p.perfectWindow = 0;
  p.vy = -[PHYS.jumpVelocity, PHYS.doubleJumpVelocity, PHYS.tripleJumpVelocity][stage - 1] * jumpScale;
  if (stage === 3) {
    startFlip(p, p.facing, 0.62);
    emit(match, 'tripleJump', center(p).x, p.y - 18, 'TRIPLE JUMP!', '#ffe45e');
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
  // Death (pit / lava / lethal hit) drops exactly 1 Sprite, which arcs
  // to a safe surface like every other drop.
  dropSprites(match, p, 'VERLOREN!');
  p.climbing = null;
  if (Number.isFinite(p.lives)) {
    p.lives -= 1;
    if (p.lives <= 0) {
      emit(match, 'hurt', center(p).x, 560, 'KEINE LEBEN MEHR!', '#ff8a80');
      endRound(match, match.players[1 - p.index]);
      return;
    }
  }
  const spawnX = match.course.spawns[p.index];
  p.x = spawnX;
  p.y = terrainHeightAt(match.course, spawnX + 22) - p.h - 150;
  p.vx = 0; p.vy = 0; p.invulnTimer = 2; p.groundPounding = false; p.poundHover = 0;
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
    p.vx = dir * 435; p.vy = dir !== 0 ? -725 : -775; p.grounded = false;
    p.jumpBuffer = 0; p.squash = -0.22;
    emit(match, 'jump', center(p).x, p.y);
    updateAnimation(p, dt);
    return;
  }
  if (dir !== 0) p.facing = dir;
  const wantUp = input.up;
  const wantDown = input.down;
  p.vy = wantUp && !wantDown ? -190 : wantDown && !wantUp ? 230 : 0;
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
  updateAnimation(p, dt);
}

// Character-flavoured particles: astronaut jetpack flames, ninja smoke.
function characterParticles(match, p, x, y, dir = 0, count = 2) {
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

function stepPlayer(match, p, input, dt) {
  const course = match.course;
  p.coyote = Math.max(0, p.coyote - dt);
  p.perfectWindow = Math.max(0, p.perfectWindow - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.wallTimer = Math.max(0, p.wallTimer - dt);
  p.squash = approach(p.squash, 0, dt * 2.8);
  p.flipTimer = Math.max(0, p.flipTimer - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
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

  if (p.grounded) {
    p.coyote = PHYS.coyoteTime;
    if (p.chainTimer > 0) {
      p.chainTimer -= dt;
      if (p.chainTimer <= 0 || Math.abs(p.vx) < 255) { p.chainTimer = 0; p.chainStage = 0; }
    }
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

  // V8.1: pound only via its own (mappable, deletable) action — sneak/down
  // alone never triggers it unless the player bound pound there.
  if (!stunned && (input.poundPressed || (input.pound && !p.prevPound)) &&
      !p.grounded && !p.longJumping && p.poundHover <= 0 && !p.groundPounding) {
    p.poundHover = PHYS.groundPoundHover;
    p.vx = 0; p.vy = 0; p.squash = -0.2;
    startFlip(p, p.facing, PHYS.groundPoundHover + 0.06);
    emit(match, 'groundPound', center(p).x, p.y);
  }
  p.prevSneak = input.sneak;
  p.prevPound = input.pound;

  p.crouching = !stunned && input.sneak && p.grounded;
  p.sneakTime = p.crouching ? p.sneakTime + dt : 0;
  const baseH = (FORM_SIZE[p.form] || FORM_SIZE.small).h;
  const targetHeight = p.crouching ? Math.round(baseH * 0.68) : baseH;
  if (targetHeight !== p.h) { p.y += p.h - targetHeight; p.h = targetHeight; }

  if (dir !== 0 && !p.longJumping && p.poundHover <= 0) p.facing = dir;

  const speedCap = (input.run ? PHYS.runSpeed : PHYS.walkSpeed) *
    (p.invincibleTimer > 0 ? 1.18 : 1) * (p.slowTimer > 0 ? 0.55 : 1);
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
      let accel = turning ? PHYS.skidAcceleration : baseAccel * (1.32 - ratio * 0.62);
      // Chain-built overspeed bleeds off slowly while you keep running,
      // so a good jump chain carries its speed into the next jump.
      const chainCap = p.chainTimer > 0 ? Math.max(maxSpeed, p.chainBoost) : maxSpeed;
      if (!turning && Math.abs(p.vx) > chainCap) accel *= 0.32;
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
    let accel = p.longJumping ? PHYS.airAcceleration * 0.28
      : reversing ? PHYS.airTurnAcceleration : PHYS.airAcceleration;
    // Gentle curve: strong at first, softer near top speed (Wonder-like).
    accel *= 1.18 - clamp(Math.abs(p.vx) / PHYS.runSpeed, 0, 1) * 0.38;
    const airMax = Math.max(maxSpeed, Math.abs(p.vx));
    p.vx = approach(p.vx, dir * airMax, accel * dt);
    if (!p.longJumping) p.vx = clamp(p.vx, -PHYS.maxChainSpeed, PHYS.maxChainSpeed);
  }

  if (!stunned && input.itemPressed && p.storedItem) {
    const type = p.storedItem;
    p.storedItem = null;
    p.consumeTimer = 0.45;
    p.consumeKind = type;
    sparks(match, center(p).x, center(p).y, '#ffffff', 8);
    applyItem(match, p, type);
  }
  // Schubsen (push): 0.28s active window, 1.1s cooldown. Opponents /
  // enemies in front get knocked back without damage; during the
  // window incoming projectiles, grenade impact and stomp attempts
  // are negated (shieldedByPush checks at those call sites).
  if (!stunned && input.pushPressed && p.pushCooldown <= 0) {
    p.pushTimer = 0.28;
    p.pushCooldown = 1.1;
    emit(match, 'push', center(p).x + p.facing * 30, center(p).y);
    characterParticles(match, p, center(p).x + p.facing * 24, center(p).y, p.facing, 2);
  }
  if (p.pushTimer > 0) {
    const opponent = match.players[1 - p.index];
    const odx = wrappedDx(match, center(opponent).x, center(p).x);
    if (Math.sign(odx) === p.facing && Math.abs(odx) < 85 &&
        Math.abs(center(opponent).y - center(p).y) < 70) {
      opponent.climbing = null;
      opponent.vx = p.facing * 540;
      opponent.vy = Math.min(opponent.vy, -170);
      opponent.grounded = false;
    }
    for (const e of match.enemies) {
      if (e.state === 'dead' || e.type === 'plant' || e.type === 'lavaBubble') continue;
      const edx = wrappedDx(match, e.x + e.w / 2, center(p).x);
      if (Math.sign(edx) === p.facing && Math.abs(edx) < 85 &&
          Math.abs((e.y + e.h / 2) - center(p).y) < 70) {
        e.knockTimer = 0.32;
        e.knockVx = p.facing * 540;
        e.dir = p.facing;
      }
    }
  }
  // Ability action (held or pressed; cooldown gates the rate).
  if (!stunned && (input.action || input.actionPressed) && p.actionCooldown <= 0) {
    const c = center(p);
    if (p.ability === 'grenade' &&
        match.grenades.filter(g => g.owner === p.index).length < 2) {
      p.actionCooldown = 0.55;
      match.grenades.push({
        x: c.x + p.facing * 34, y: c.y - 14, w: 28, h: 28,
        vx: p.facing * 520 + p.vx * 0.35, vy: -385,
        owner: p.index, fuse: 1.6, life: 1.6, grounded: false,
        impactDone: false, impactVictims: [], armTimer: 0.25, rot: 0
      });
      emit(match, 'grenade', c.x, c.y);
    } else if (p.ability === 'shuriken' && p.ammo > 0) {
      p.actionCooldown = 0.32;
      p.ammo -= 1;
      match.projectiles.push({
        type: 'shuriken', x: c.x + p.facing * 32, y: c.y - 6, w: 26, h: 26,
        vx: p.facing * 825, vy: 0, owner: p.index, life: 2.4,
        bounces: 2, grounded: false, rot: 0
      });
      emit(match, 'shuriken', c.x, c.y);
      if (p.ammo <= 0) { p.ability = null; p.ammoType = null; syncForm(match, p, true); }
    } else if (p.ability === 'frost' &&
        match.projectiles.filter(pr => pr.owner === p.index && pr.type === 'frost').length < 2) {
      p.actionCooldown = 0.8;
      match.projectiles.push({
        type: 'frost', x: c.x + p.facing * 32, y: c.y - 12, w: 30, h: 30,
        vx: p.facing * 465 + p.vx * 0.25, vy: -265, owner: p.index,
        life: 2.6, bounces: 0, grounded: false, rot: 0
      });
      emit(match, 'frost', c.x, c.y);
    }
  }

  if (p.inWater && p.jumpBuffer > 0 && !stunned &&
      !(p.wallTimer > 0 && p.wallDir !== 0 && dir === -p.wallDir)) {
    // Swim stroke: jump in water pushes up; pressing away from a wall
    // plus jump still does a real wall jump out of the pit.
    p.jumpBuffer = 0;
    p.vy = -565;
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
    const floatVy = clamp((WATER_Y + 34 - (p.y + p.h)) * 2.4, -150, 118);
    p.vy = approach(p.vy, floatVy, 1650 * dt);
    p.vx = clamp(p.vx, -275, 275);
    if (rand(match) < 0.3) {
      dustPuff(match, center(p).x, Math.min(p.y + p.h, WATER_Y + 16), 0, 1, 'rgba(160,225,255,.8)');
    }
  } else if (p.poundHover <= 0) {
    let gravity;
    if (p.vy < 0) gravity = PHYS.gravity * (Math.abs(p.vy) < PHYS.apexWindow ? PHYS.apexGravityMultiplier : 1);
    else gravity = PHYS.gravity * PHYS.fallGravityMultiplier * (Math.abs(p.vy) < PHYS.apexWindow ? 0.58 : 1);
    p.vy += gravity * dt;
    const fallCap = p.groundPounding ? 1240 : PHYS.maxFallSpeed;
    if (p.vy > fallCap) p.vy = approach(p.vy, fallCap, 2600 * dt); // soft cap, no hard clamp
    p.wallSliding = !p.grounded && p.wallTimer > 0 && p.wallDir !== 0 && dir === p.wallDir && p.vy > 40;
    if (p.wallSliding) {
      if (p.vy > 220) p.vy = 220; // wall grab catches the fall
      if (p.vy > PHYS.wallSlideSpeed) p.vy = approach(p.vy, PHYS.wallSlideSpeed, 7200 * dt);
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
      p.wallTimer = 0.13;
      p.vx = 0;
    }
  }
  match.solids = match.solids.filter(s => s.type !== 'broken');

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
        if (p.wallDir !== 0) { p.wallTimer = 0.13; p.vx = 0; break; }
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
      p.wallTimer = 0.13;
      p.vx = 0;
    }
  }

  p.y += p.vy * dt;
  p.grounded = false;

  for (const s of match.solids) {
    for (const offset of [-course.width, 0, course.width]) {
      if (!overlapsSolid(match, p, s, offset)) continue;
      if (p.vy >= 0 && prevBottom <= s.y + 14) {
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
          const item = rouletteItemFor(match, s, p.index);
          s.used = true; s.frozenItem = item; s.freezeT = 0.7; s.bounceT = 0.3;
          burst(match, s.x + s.w / 2, s.y, '#ffd83d', 10, 170);
          emit(match, 'question', s.x + s.w / 2, s.y - 30, ITEM_NAMES[item].toUpperCase() + '!', '#ffd83d');
          if (item === 'coin') {
            p.coins += 1;
            emit(match, 'coin', s.x + s.w / 2, s.y - 24);
            checkCoinPowerup(match, p);
          } else {
            spawnPowerup(match, s.x + s.w / 2, s.y - 26, p, item);
          }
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
          if (p.big) {
            s.type = 'broken';
            burst(match, s.x + 24, s.y + 24, '#b85c38', 18, 280);
            emit(match, 'break', s.x + 24, s.y);
            p.vy = -140;
          } else {
            s.bounceT = 0.3;
            burst(match, s.x + s.w / 2, s.y, '#e8c39a', 6, 120);
            emit(match, 'bump', s.x + s.w / 2, s.y);
          }
        } else if ((s.type === 'question' || s.type === 'ropeArrow') && s.used) {
          s.bounceT = 0.22;
          emit(match, 'bump', s.x + s.w / 2, s.y);
        }
      }
    }
  }

  match.solids = match.solids.filter(s => s.type !== 'broken');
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
      else if (center(p).x < s.x + offset + s.w / 2) { p.x = wrapX(match, s.x + offset - p.w); p.wallDir = 1; p.wallTimer = 0.13; }
      else { p.x = wrapX(match, s.x + offset + s.w); p.wallDir = -1; p.wallTimer = 0.13; }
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
    p.longJumping = false;
    burst(match, center(p).x, p.y + p.h - 2, 'rgba(255,255,255,.9)', 5, 90);
    if (p.groundPounding) {
      p.groundPounding = false;
      p.stun = Math.max(p.stun, 0.24);
      match.shakeTimer = 0.28;
      match.hitstopTimer = Math.max(match.hitstopTimer, 0.055);
      burst(match, center(p).x, p.y + p.h - 4, '#ffffff', 26, 340);
      shockRing(match, center(p).x, p.y + p.h - 6);
      sparks(match, center(p).x, p.y + p.h - 8, '#ffd83d', 12);
      dustPuff(match, center(p).x, p.y + p.h - 2, 0, 8);
      emit(match, 'groundPound', center(p).x, p.y + p.h);
      const opponent = match.players[1 - p.index];
      const oc = center(opponent);
      if (opponent.grounded && opponent.invulnTimer <= 0 &&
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
      p.wallTimer = Math.max(p.wallTimer, 0.13);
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
  p.lean += (leanTarget - p.lean) * Math.min(1, dt * 11);
  updateAnimation(p, dt);
}

const ANIM_DEFS = {
  idle: { frames: [0, 0], fps: 3, loop: true },
  walk: { frames: [0, 1, 0, 1], fps: 10, loop: true },
  run: { frames: [0, 1, 0, 1], fps: 18, loop: true },
  skid: { frames: [0], fps: 1, loop: false },
  wall: { frames: [0], fps: 1, loop: false },
  land: { frames: [0], fps: 1, loop: false },
  spin: { frames: [0, 1], fps: 20, loop: true },
  jump: { frames: [0], fps: 1, loop: false },
  fall: { frames: [0], fps: 1, loop: false },
  crouch: { frames: [0], fps: 1, loop: false },
  sneak: { frames: [0, 1], fps: 6, loop: true },
  pound: { frames: [0], fps: 1, loop: false },
  flip: { frames: [0, 1], fps: 18, loop: true },
  stun: { frames: [0], fps: 1, loop: false },
  push: { frames: [0, 1], fps: 14, loop: false },
  drink: { frames: [0, 1], fps: 8, loop: true },
  climb: { frames: [0, 1], fps: 7, loop: true },
  win: { frames: [0, 1], fps: 6, loop: true }
};
function updateAnimation(p, dt) {
  let name = 'idle';
  if (p.stun > 0) name = 'stun';
  else if (p.pushTimer > 0) name = 'push';
  else if (p.climbing) name = 'climb';
  else if (p.consumeTimer > 0) name = 'drink';
  else if (p.flipTimer > 0) name = 'spin';
  else if (p.groundPounding || p.poundHover > 0) name = 'pound';
  else if (p.wallSliding) name = 'wall';
  else if (!p.grounded) name = p.vy < -60 ? 'jump' : 'fall';
  else if (p.landTimer > 0.06 && Math.abs(p.vx) < 300) name = 'land';
  else if (p.skidding) name = 'skid';
  else if (p.crouching) name = Math.abs(p.vx) > 24 ? 'sneak' : 'crouch';
  else if (Math.abs(p.vx) > 350) name = 'run';
  else if (Math.abs(p.vx) > 28) name = 'walk';
  const def = ANIM_DEFS[name] || ANIM_DEFS.idle;
  if (p.anim.name !== name) { p.anim.name = name; p.anim.time = 0; p.anim.frame = 0; }
  p.anim.time += dt;
  const frameDuration = 1 / def.fps;
  while (p.anim.time >= frameDuration) {
    p.anim.time -= frameDuration;
    p.anim.frame += 1;
    if (p.anim.frame >= def.frames.length) p.anim.frame = def.loop ? 0 : def.frames.length - 1;
  }
  p.anim.spriteFrame = def.frames[p.anim.frame];
}

function handlePlayerCollision(match, a, b) {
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
    if (shieldedByPush(victim)) {
      // Push window negates the stomp attempt: attacker bounces off.
      attacker.vy = -680;
      attacker.vx = (center(attacker).x < center(victim).x ? -1 : 1) * 360;
      attacker.grounded = false;
      sparks(match, center(victim).x, victim.y + 8, '#ffffff', 10);
      emit(match, 'push', center(victim).x, victim.y);
      return;
    }
    if (victim.invulnTimer <= 0) {
      const status = hitPlayer(match, victim,
        attacker.groundPounding ? 'GROUND POUND!' : 'STOMP!');
      if (status === 'hit' || status === 'absorbed') {
        victim.stun = Math.max(victim.stun, 0.85);
      }
    }
    victim.vx = (wrappedDx(match, center(victim).x, center(attacker).x) < 0 ? -1 : 1) * 270;
    attacker.vy = attacker.groundPounding ? attacker.vy : -795;
    attacker.grounded = false;
    burst(match, center(victim).x, victim.y + 8, '#ffe45e', 20, 260);
    sparks(match, center(victim).x, victim.y + 8, '#ffe45e', 12);
    match.hitstopTimer = Math.max(match.hitstopTimer, 0.04);
    emit(match, 'stomp', center(victim).x, victim.y);
    return;
  }
  // Contact rule: no head hit -> both lose 1 Sprite (invincibility
  // turns it one-sided). Layers absorb damage, never the Sprite loss.
  if (match.contactCooldown > 0) return;
  match.contactCooldown = 1.15;
  const direction = dx === 0 ? 1 : Math.sign(dx);
  const aPowered = a.invincibleTimer > 0;
  const bPowered = b.invincibleTimer > 0;
  if (aPowered && !bPowered) {
    if (b.invulnTimer <= 0) {
      const status = hitPlayer(match, b, 'KOSMISCHER KERN!');
      if (status === 'hit' || status === 'absorbed') b.stun = Math.max(b.stun, 0.8);
    }
  } else if (bPowered && !aPowered) {
    if (a.invulnTimer <= 0) {
      const status = hitPlayer(match, a, 'KOSMISCHER KERN!');
      if (status === 'hit' || status === 'absorbed') a.stun = Math.max(a.stun, 0.8);
    }
  } else if (a.invulnTimer <= 0 && b.invulnTimer <= 0) {
    hitPlayer(match, a);
    hitPlayer(match, b);
  }
  a.vx = direction * 330; b.vx = -direction * 330;
  a.vy = Math.min(a.vy, -240); b.vy = Math.min(b.vy, -240);
  a.grounded = b.grounded = false;
  emit(match, 'hurt', ac.x, ac.y);
}

function collectChecks(match, p) {
  const c = center(p);
  if (match.star.active && Math.hypot(wrappedDx(match, match.star.x, c.x), match.star.y - c.y) <= 60) {
    match.star.active = false;
    match.star.respawnTimer = match.options.starRespawnDelay;
    match.coins = match.course.coins.map(coin => ({ ...coin, taken: false }));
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
      emit(match, 'coin', coin.x, coin.y);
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

// Enemy behaviour (V7). Ground types (walker/turtle/spiky) patrol with
// full tile collision. Turtle stomps into a kickable shell. Head hits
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
  e.state = 'dead';
  e.respawnTimer = 8;
  e.vx = 0; e.vy = 0;
  burst(match, e.x + e.w / 2, e.y + e.h / 2, ENEMY_COLORS[e.type] || '#ffffff', 16, 240);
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
        const c = center(p);
        const d = Math.hypot(wrappedDx(match, c.x, ec.x), c.y - ec.y);
        if (d < nearestD) { nearestD = d; nearest = p; }
      }
      const looker = match.players.find(p => {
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
      const playerNear = match.players.some(pl =>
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
      const nearest = match.players.reduce((a, b) =>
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
            const dx = wrappedDx(match, center(pl).x, e.x + e.w / 2);
            const dy = center(pl).y - (e.y + e.h / 2);
            // Horizontal lunge: a player bouncing off the mouth from
            // above (pound/stomp) is not in bite range.
            if (Math.abs(dx) < 72 && dy > -18 && dy < 78 && pl.invulnTimer <= 0) {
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

    // --- player contact ---
    for (const p of match.players) {
      if (e.state === 'dead') break;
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
      if (e.frozenTimer > 0) {
        // Frozen solid: harmless, head hit shatters/kills as usual.
        if (headHit && (e.type === 'walker' || e.type === 'flyer' || e.type === 'plant')) {
          killEnemy(match, e, p);
          p.vy = p.groundPounding ? p.vy : -760;
          p.grounded = false;
          emit(match, 'stomp', e.x, e.y);
        } else if (headHit && e.type === 'turtle') {
          e.state = 'shell'; e.shellTimer = 7; e.vx = 0; e.frozenTimer = 0;
          p.vy = p.groundPounding ? p.vy : -760;
          p.grounded = false;
          emit(match, 'stomp', e.x, e.y);
        }
        continue;
      }
      if (e.state === 'shell') {
        e.state = 'shellSlide';
        e.dir = dx >= 0 ? -1 : 1; // away from the kicking player
        e.x = wrapX(match, e.x + e.dir * 30);
        emit(match, 'kick', e.x, e.y);
        if (headHit) { p.vy = p.groundPounding ? p.vy : -760; p.grounded = false; }
        continue;
      }
      if (e.state === 'shellSlide' && headHit) {
        e.state = 'shell'; e.shellTimer = 7; e.vx = 0;
        p.vy = p.groundPounding ? p.vy : -760; p.grounded = false;
        emit(match, 'stomp', e.x, e.y);
        continue;
      }
      if (headHit && (e.type === 'walker' || e.type === 'flyer')) {
        killEnemy(match, e, p);
        p.vy = p.groundPounding ? p.vy : -760;
        p.grounded = false;
        match.hitstopTimer = Math.max(match.hitstopTimer, 0.035);
        emit(match, 'stomp', e.x, e.y);
      } else if (headHit && e.type === 'turtle') {
        e.state = 'shell'; e.shellTimer = 7; e.vx = 0;
        emit(match, 'stomp', e.x + 21, e.y - 16, 'PANZER!', '#8dff6b');
        p.vy = p.groundPounding ? p.vy : -760;
        p.grounded = false;
        match.hitstopTimer = Math.max(match.hitstopTimer, 0.035);
        emit(match, 'stomp', e.x, e.y);
      } else if (headHit && (e.type === 'spiky' || e.type === 'plant') && p.groundPounding) {
        // Ground pound on spiky / Portal-Wesen mouth: bounce off.
        p.groundPounding = false;
        p.vy = -820; p.grounded = false;
        p.y = Math.min(p.y, e.y - p.h - 2); // separate, no contact hit
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        sparks(match, e.x + 21, e.y, '#bdeaff', 8);
        emit(match, 'stomp', e.x, e.y);
      } else if (powered && e.type !== 'ghost' && e.type !== 'lavaBubble') {
        killEnemy(match, e);
      } else if (powered) {
        // Kosmischer Kern passes through ghost and lava bubble.
        continue;
      } else if (p.invulnTimer <= 0) {
        // Side/below contact, spiky/plant/ghost/lava head hits: hurt.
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
        if (other.type === 'ghost' || other.type === 'lavaBubble') continue;
        if (other.type === 'plant' && other.exposed <= 0.35) continue;
        if (Math.abs(wrappedDx(match, other.x, e.x)) < 44 && Math.abs(other.y - e.y) < 46) {
          killEnemy(match, other);
        }
      }
    }
  }
}

// Grenade explosion (fuse end only): radius 125, knockback falloff.
// Victims lose 1 Sprite + layer; the shooter only gets knocked back.
// A player who took the direct impact from this grenade can be hit
// again by its explosion (double hit), bypassing the short 0.35s
// impact invulnerability. Shield/invincibility still negate.
function explodeGrenade(match, g) {
  burst(match, g.x, g.y, '#ffb74d', 30, 380);
  burst(match, g.x, g.y, '#ff7043', 18, 260);
  shockRing(match, g.x, g.y, 'rgba(255,183,77,.9)');
  sparks(match, g.x, g.y, '#ffd83d', 14);
  match.shakeTimer = Math.max(match.shakeTimer, 0.22);
  emit(match, 'explosion', g.x, g.y);
  if (match.state !== 'playing') return;
  for (const p of match.players) {
    const c = center(p);
    const dx = wrappedDx(match, c.x, g.x);
    const dy = c.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d > 125) continue;
    const falloff = 1 - d / 160;
    const dir = dx === 0 ? (p.facing || 1) : Math.sign(dx);
    if (p.index === g.owner) {
      p.vx = dir * (300 + 340 * falloff);
      p.vy = Math.min(p.vy, -(240 + 260 * falloff));
      p.grounded = false;
      p.climbing = null;
      continue;
    }
    const impactVictim = g.impactVictims.includes(p.index);
    if (p.invulnTimer > 0 && !impactVictim) continue;
    const status = hitPlayer(match, p, 'EXPLOSION!');
    if (status === 'hit' || status === 'absorbed') {
      p.stun = Math.max(p.stun, 0.7);
      p.vx = dir * (330 + 380 * falloff);
      p.vy = Math.min(p.vy, -(260 + 280 * falloff));
      p.grounded = false;
    }
  }
  for (const e of match.enemies) {
    if (e.state === 'dead' || e.type === 'ghost' || e.type === 'lavaBubble') continue;
    if (e.type === 'plant' && e.exposed <= 0.2) continue;
    const d = Math.hypot(wrappedDx(match, e.x + e.w / 2, g.x), (e.y + e.h / 2) - g.y);
    if (d <= 125) killEnemy(match, e, match.players[g.owner]);
  }
}

function updateEntities(match, dt) {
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
        if (p.index === g.owner && g.armTimer > 0) continue;
        if (!circleHitsBox(match, g.x, g.y, 15, p)) continue;
        if (shieldedByPush(p)) {
          g.vx = p.facing * 430; g.vy = -330; g.grounded = false;
          sparks(match, g.x, g.y, '#ffffff', 8);
          emit(match, 'push', g.x, g.y);
          break;
        }
        if (p.invulnTimer > 0) continue;
        g.impactDone = true;
        g.impactVictims.push(p.index);
        const status = hitPlayer(match, p, 'GRANATE!', { invuln: 0.35, invulnExact: true });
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
          if (e.state === 'dead' || e.type === 'ghost' || e.type === 'lavaBubble') continue;
          if (e.type === 'plant' && e.exposed <= 0.35) continue;
          if (!circleHitsBox(match, g.x, g.y, 15, e)) continue;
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
    } else { // frost
      moveCentered(match, pr, dt, {
        gravity: 1250, maxFall: 880, wallBounce: false, ceilingBounce: 0.2
      });
      if (pr.hitWall || pr.hitCeiling || pr.grounded) {
        burst(match, pr.x, pr.y, '#9fe8ff', 14, 220);
        return false;
      }
      if (rand(match) < 0.7) {
        match.particles.push({ kind: 'spark', x: pr.x, y: pr.y, vx: -pr.vx * 0.15,
          vy: 30, life: 0.3, maxLife: 0.3, color: '#9fe8ff', size: 3 });
      }
    }
    if (pr.inLava || pr.y > 820 || pr.life <= 0) return false;
    if (match.state !== 'playing') return true;
    const radius = pr.type === 'shuriken' ? 14 : 16;
    for (const e of match.enemies) {
      if (e.state === 'dead' || e.type === 'lavaBubble') continue;
      if (pr.type === 'shuriken' && e.type === 'ghost') continue; // immune
      if (e.type === 'plant' && e.exposed <= 0.35) continue;
      if (!circleHitsBox(match, pr.x, pr.y, radius, e)) continue;
      if (pr.type === 'frost') {
        e.frozenTimer = 3;
        e.frozen = true;
        burst(match, e.x + e.w / 2, e.y + e.h / 2, '#9fe8ff', 18, 240);
        emit(match, 'frost', e.x + e.w / 2, e.y - 16, 'EINGEFROREN!', '#9fe8ff');
      } else {
        killEnemy(match, e, match.players[pr.owner]);
        burst(match, pr.x, pr.y, '#eceff1', 12, 220);
      }
      return false;
    }
    const victim = match.players[1 - pr.owner];
    if (circleHitsBox(match, pr.x, pr.y, radius, victim)) {
      if (shieldedByPush(victim)) {
        // Deflected back at the thrower.
        pr.owner = victim.index;
        pr.vx = victim.facing * Math.abs(pr.vx);
        pr.vy = pr.type === 'frost' ? -240 : 0;
        sparks(match, pr.x, pr.y, '#ffffff', 10);
        emit(match, 'push', pr.x, pr.y);
        return true;
      }
      if (victim.invulnTimer > 0) return true; // passes through
      const status = hitPlayer(match, victim,
        pr.type === 'frost' ? 'FROST!' : 'SHURIKEN!');
      if (status === 'hit' || status === 'absorbed') {
        victim.stun = Math.max(victim.stun, pr.type === 'frost' ? 0.45 : 0.6);
        victim.vx = (wrappedDx(match, center(victim).x, pr.x) >= 0 ? 1 : -1) * 330;
        victim.vy = Math.min(victim.vy, -240);
        victim.grounded = false;
        if (pr.type === 'frost') victim.slowTimer = 2.5;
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
  match.particles = match.particles.filter(p => {
    p.life -= dt;
    p.x = wrapX(match, p.x + p.vx * dt);
    p.y += p.vy * dt;
    if (p.kind === 'ring') p.size += 620 * dt;
    else if (p.kind === 'dust') { p.vy -= 60 * dt; p.vx *= (1 - 2.4 * dt); p.size += 14 * dt; }
    else if (p.kind === 'smoke') { p.vy -= 42 * dt; p.vx *= (1 - 2.0 * dt); p.size += 20 * dt; }
    else if (p.kind === 'flame') { p.vy -= 260 * dt; p.vx *= (1 - 3.2 * dt); p.size = Math.max(1, p.size - 12 * dt); }
    else if (p.kind === 'line') { /* straight speed lines */ }
    else p.vy += 520 * dt;
    return p.life > 0;
  });
  match.floaters = match.floaters.filter(f => { f.life -= dt; f.y -= 48 * dt; return f.life > 0; });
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
  match.shakeTimer = Math.max(0, match.shakeTimer - dt);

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
    updateEntities(match, dt);
    if (match.roundEndTimer <= 0) {
      if (match.wins[match.roundWinner.index] >= match.options.roundsToWin) {
        match.state = 'matchEnd';
        match.matchWinner = match.roundWinner;
        emit(match, 'matchWin', center(match.matchWinner).x, match.matchWinner.y - 70);
      } else {
        match.round += 1;
        startRound(match);
      }
    }
    return;
  }
  if (match.state !== 'playing') return;

  const p1 = inputs[0];
  const p2 = match.options.mode === 'cpu' ? botControl(match, match.players[1], dt) : inputs[1];
  stepPlayer(match, match.players[0], p1, dt);
  if (match.state === 'playing') stepPlayer(match, match.players[1], p2, dt);
  if (match.state === 'playing') {
    handlePlayerCollision(match, match.players[0], match.players[1]);
    collectChecks(match, match.players[0]);
    if (match.state === 'playing') collectChecks(match, match.players[1]);
  }
  updateEntities(match, dt);
  updateEnemies(match, dt);
  updateCameras(match, dt);
}
