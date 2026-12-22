// Central tuning. Every value that defines how the game feels lives here.
//
// V4 grid rule: ONE BLOCK = ONE TILE (48px) is the unit of measure for the
// whole world, like in classic platformers. Every static element (blocks,
// ?-blocks, coins, pipes, platforms, spawn points) sits exactly on tile
// cells, and every hitbox stays inside its own cell footprint (gaps only
// inside the cell), so nothing overlaps or clips into anything else.
export const TILE = 48;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MINIMAP_H = 76;

export const PLAYER_NAMES = ['Sprite Bro Eins', 'Spuraito Bruo Zuwai'];
// HUD label of the collectible counter per player (Leon's naming):
export const COLLECTIBLE_LABELS = ['Sprite', 'Spuraito'];
export const COLLECTIBLE_NAME = 'Sprites';

// Playable characters (V6 character select). `label` is the collectible
// counter label that belongs to the character: astronaut -> Sprite,
// ninja -> Spuraito. match.options.characters holds one id per player.
export const CHAR_LENGTH = 72; // standing Sprite Bro Eins height = 1 character length
export const SIGNATURE_ITEMS = {
  leon:'chain', mori:'nuke', eduard:'dumbbell', astronaut:'grenade', ninja:'shuriken',
  cowboy:'lasso', waldlaeuferin:'leafarrow', piratin:'cannon', ritter:'shield',
  roboter:'core', magierin:'frost', samurai:'katana', wikingerin:'axe',
  detektiv:'smoke', rennfahrerin:'turbo', cyberpunk:'hack'
};
export const CHARACTERS = [
  { id: 'leon', name: 'Leon', label: 'Halo', role: 'Cyberpunk-Jesus-Cosplay', color: '#ffd83d', foreground: true, grabRange: 2.2, signature: 'chain', signatureName: 'Gold-Lila Ketten-Portale', desc: 'Lockiger blonder Typ mit Heiligenschein. Ketten aus Mini-Portalen stunnen genau drei Charakterlängen vor ihm.' },
  { id: 'mori', name: 'Mori', label: 'Maus', role: 'Bürostuhl-Stratege', color: '#ff7a00', foreground: true, grabRange: 1.5, signature: 'nuke', signatureName: 'Steuerbare Strategische Nuke', desc: 'Sitzt auf dem Bürostuhl, steuert alles mit einer Hand an der Maus und lenkt seine Nuke per rechtem Stick.' },
  { id: 'eduard', name: 'Eduard der Eisen-Spion', label: 'Pump', role: 'Bodybuilder-Spion', color: '#ff4757', foreground: true, grabRange: 2.4, signature: 'dumbbell', signatureName: 'Charge-Hantel + Power-Stufen', desc: 'Eduard trainiert bei jedem Angriff, lädt seine Hantel stehend in Power-Stufen auf und wirft sie in jede Richtung.' },
  { id: 'astronaut', name: 'Sprite Bro Eins', label: 'Sprite', role: 'Astronaut', desc: 'Freundlicher, cooler Astronaut. Sammelt Sprites.' },
  { id: 'ninja', name: 'Spuraito Bruo Zuwai', label: 'Spuraito', role: 'Ninja', desc: 'Mysteriöser, grimmiger Ninja. Sammelt Spuraitos.' },
  { id: 'cowboy', name: 'Jesse der Cowboy', label: 'Lasso', role: 'Cowboy', desc: 'Hut, Halstuch und ein Lasso, das nie daneben geht. Jesse bleibt auch im größten Getümmel lässig.' },
  { id: 'waldlaeuferin', name: 'Aiyana die Waldläuferin', label: 'Blatt', role: 'Waldläuferin', desc: 'Aiyana kennt jeden Pfad, jeden Bach und jeden Ast der Arena. Mit Bogen und ruhiger Hand findet sie jede Sprite-Flamme.' },
  { id: 'piratin', name: 'Mara die Piratin', label: 'Beute', role: 'Piratin', desc: 'Kapitänin Mara entert jede Arena wie ein Schiff. Ihr Säbel blitzt, und keine Sprite-Flamme ist vor ihr sicher.' },
  { id: 'ritter', name: 'Bruno der Ritter', label: 'Wappen', role: 'Ritter', desc: 'In glänzender Rüstung und mit rotem Helmbusch stürmt Bruno voran. Sein Wappen leuchtet bei jedem Sprung.' },
  { id: 'roboter', name: 'BOLT der Roboter', label: 'Volt', role: 'Roboter', desc: 'BOLT piept, blinkt und düst mit leuchtendem Kern durch die Arena. Seine Antenne findet Sprites wie ein Radar.' },
  { id: 'magierin', name: 'Luna die Magierin', label: 'Mana', role: 'Magierin', desc: 'Lunas Zauberstab sprüht Sternenfunken bei jedem Schritt. Mit spitzem Hut und Mondschein im Blick verzaubert sie die Arena.' },
  { id: 'samurai', name: 'Kenji der Samurai', label: 'Ehre', role: 'Samurai', desc: 'Ruhig, präzise, blitzschnell: Kenji zieht sein Katana nur, wenn es zählt. Jeder Sprung sitzt wie ein Schnitt.' },
  { id: 'wikingerin', name: 'Freya die Wikingerin', label: 'Rune', role: 'Wikingerin', desc: 'Mit Rundschild, Zöpfen und Axt stürmt Freya in die Arena. Sie lacht dem Sturm ins Gesicht.' },
  { id: 'detektiv', name: 'Emil der Detektiv', label: 'Spur', role: 'Detektiv', desc: 'Emil findet jede Spur – und jede versteckte Sprite-Flamme. Seine Lupe ist immer griffbereit.' },
  { id: 'rennfahrerin', name: 'Nina die Rennfahrerin', label: 'Turbo', role: 'Rennfahrerin', desc: 'Helm auf, Visier hoch, Vollgas: Nina ist die Schnellste der Arena. Die Zielflagge hat sie gleich dabei.' },
  { id: 'cyberpunk', name: 'Nova die Cyberpunkerin', label: 'Neon', role: 'Cyberpunkerin', desc: 'Neonlicht, Chrom und ein Grinsen aus der Zukunft: Nova hackt sich durch jede Arena und sammelt Sprites wie Datenchips.' }
,];
const CHARACTER_META = {
 astronaut:['#3ec6ff',1.8,'Jetpack-Granaten'], ninja:['#e63946',2.0,'Ninja-Sterne'],
 cowboy:['#c98d4e',3.0,'Lasso-Zug'], waldlaeuferin:['#35d07a',2.8,'Blattpfeil'],
 piratin:['#2a97a3',2.0,'Enter-Kanone'], ritter:['#b9c6d8',1.6,'Wappen-Schild'],
 roboter:['#2ed3b7',1.8,'Kosmischer Kern'], magierin:['#9775fa',2.4,'Frost-Zauber'],
 samurai:['#4a72b0',2.2,'Katana-Welle'], wikingerin:['#e2703a',2.0,'Axtwurf'],
 detektiv:['#c9b18a',2.6,'Rauchbombe'], rennfahrerin:['#e63946',1.8,'Turbo-Kern'],
 cyberpunk:['#ff2e88',2.4,'Hack-Schock']
};
for (const c of CHARACTERS) {
  const meta = CHARACTER_META[c.id];
  if (meta) { c.color = meta[0]; c.grabRange = meta[1]; c.signatureName = meta[2]; }
  c.signature = SIGNATURE_ITEMS[c.id];
}

// ?-block mini display: cycles through all items; the item shown in the
// moment the block is hit from below is the one that comes out.
// V7 item set (own inventions, no Mario items): Power-Dose grows you,
// the rest are abilities / instant effects. Ability replaces ability,
// size is a separate layer (the can never overwrites an ability).
export const ROULETTE_ITEMS = ['can', 'coin', ...new Set(Object.values(SIGNATURE_ITEMS)), 'potion'];
export const ITEM_NAMES = {
  can: 'Power-Dose', coin: 'Münze', grenade: 'Granatenwerfer',
  shuriken: 'Ninja-Sterne', core: 'Kosmischer Kern', shield: 'Schild-Blase',
  smoke: 'Rauchbombe', frost: 'Frost-Orb', chain: 'Ketten-Portale',
  nuke: 'Strategische Nuke', dumbbell: 'Charge-Hantel', lasso: 'Lasso-Zug',
  leafarrow: 'Blattpfeil', cannon: 'Enter-Kanone', katana: 'Katana-Welle',
  axe: 'Axtwurf', turbo: 'Turbo-Kern', hack: 'Hack-Schock', potion: 'Sprite-Potion'
};

export const PHYS = {
  // V5 Wonder-style feel: weightier and snappier than V4, less floaty,
  // strong momentum, expressive poses. Gravity is higher, jumps start
  // faster, the apex hangs briefly, falls are capped soft.
  gravity: 2350,
  fallGravityMultiplier: 1.28,
  apexGravityMultiplier: 0.52,
  apexWindow: 175,           // |vy| below this = soft apex hang
  maxFallSpeed: 985,
  walkSpeed: 288,
  runSpeed: 458,
  sneakSpeed: 122,
  groundAcceleration: 3450,  // snappy start, clear run-up curve
  airAcceleration: 2350,     // high air control
  airTurnAcceleration: 3300, // reversing in air is quicker than speeding up
  groundFriction: 3050,
  iceFriction: 430,
  iceAcceleration: 980,
  skidAcceleration: 4700,
  skidMinSpeed: 205,
  jumpVelocity: 862,
  doubleJumpVelocity: 942,
  tripleJumpVelocity: 1112,
  backflipVelocity: 1112, // custom move, only with customMoves enabled
  longJumpVelocityY: 648,
  longJumpVelocityX: 718,
  wallJumpVelocity: 902,
  wallJumpVelocityX: 414,
  wallSlideSpeed: 148,      // slow wall slide, easy wall jumps
  jumpCutFactor: 0.44,      // releasing jump keeps 44% upward speed
  jumpCutMinSpeed: -255,
  tripleMinSpeed: 312,
  longJumpMinSpeed: 240,
  coyoteTime: 0.10,
  jumpBufferTime: 0.14,
  chainWindow: 0.34,
  groundPoundHover: 0.17,
  groundPoundSpeed: 1210,
  // Momentum: well-timed jump chains build speed instead of losing it.
  chainSpeedBonus: [0, 0, 28, 58],   // extra px/s cap per jump stage
  perfectLandingBoost: 36,           // px/s gained on a buffered chain jump
  perfectLandingWindow: 0.14,        // jump pressed this soon after landing
  maxChainSpeed: 575,                // absolute cap for chain-built speed
  cornerCorrection: 12,              // px of edge forgiveness, no clipping
  stepAssist: 49                     // one full block: feet glide up 1-tile steps
};

// Match rules mirroring the DS battle mode options.
export const DEFAULT_OPTIONS = {
  mode: 'cpu',          // 'cpu' | 'local' | 'bot' (both CPU, self-play/tests)
  course: 'grassland',  // course id or 'random'
  starsToWin: 5,        // Sprites to win a round: 3 | 5 | 10
  roundsToWin: 2,       // 1 | 2 | 3
  lives: 5,             // 3 | 5 | Infinity
  starRespawnDelay: 10, // seconds until the next Sprite appears
  customMoves: false,   // long jump + sneak backflip (Leon's additions)
  characters: ['leon', 'mori', 'eduard', 'astronaut'], // character id per player (CHARACTERS)
  rouletteRate: 7,      // ?-block display items per second (timeable)
  botLevel: 4,          // CPU difficulty 1..10 (mode 'cpu': player 2)
  botLevels: null,      // optional [levelP1, levelP2] override (mode 'bot')
  coinCount: 12,        // V12: 0..50, fair symmetric distribution
  enemyCount: 6         // V12: 0..50
};

// Bot difficulty 1..10. Level 1 is the legacy V8 bot, unchanged.
// Level 9 is near-optimal but fair: it only produces legitimate inputs
// at a human reaction cadence (think ~84ms, never frame-perfect), with
// no teleports, no physics cheats and no knowledge it could not see.
// Level 10 "Unbesiegbar" (V9.2) squeezes the same legitimate inputs to
// the limit: ~32ms reaction cadence, zero mistakes, ~1px aim noise and
// maxed dodge/combat/item/greed values. Still no teleports, no physics
// cheats, no extra speed/strength - only faster, cleaner decisions.
//   think     seconds between decisions (reaction cadence, +-15% jitter)
//   mistake   chance per ~second to hesitate / err / forget the goal
//   aimErr    px of timing/aim noise on jumps, stomps and throws
//   routing   0 legacy, 1 climb if entry close, 2 waypoint graph
//             (platforms/vines/rope blocks, slow replan), 3 full
//             graph + edge bans + precision platform chains
//   dodge     0..1 quality of projectile/explosion/enemy evasion
//   combat    0..1 stomp/pound/push timing + aggression
//   itemSkill 0..1 throw leading, shield/smoke/core timing
//   greed     0..1 opportunistic coins / ?-blocks / field items
export const BOT_SKILL = [
  null,
  { think: 0.115, mistake: 0,     aimErr: 46, routing: 0, dodge: 0,    combat: 0.25, itemSkill: 0.2,  greed: 0.1 },
  { think: 0.125, mistake: 0.16,  aimErr: 42, routing: 1, dodge: 0.1,  combat: 0.32, itemSkill: 0.28, greed: 0.2 },
  { think: 0.118, mistake: 0.11,  aimErr: 34, routing: 1, dodge: 0.25, combat: 0.42, itemSkill: 0.4,  greed: 0.35 },
  { think: 0.110, mistake: 0.075, aimErr: 26, routing: 2, dodge: 0.42, combat: 0.55, itemSkill: 0.55, greed: 0.5 },
  { think: 0.102, mistake: 0.05,  aimErr: 20, routing: 2, dodge: 0.58, combat: 0.66, itemSkill: 0.68, greed: 0.62 },
  { think: 0.096, mistake: 0.032, aimErr: 15, routing: 3, dodge: 0.72, combat: 0.76, itemSkill: 0.8,  greed: 0.72 },
  { think: 0.092, mistake: 0.02,  aimErr: 11, routing: 3, dodge: 0.84, combat: 0.85, itemSkill: 0.88, greed: 0.8 },
  { think: 0.088, mistake: 0.01,  aimErr: 8,  routing: 3, dodge: 0.92, combat: 0.92, itemSkill: 0.94, greed: 0.87 },
  { think: 0.084, mistake: 0.004, aimErr: 5,  routing: 3, dodge: 0.97, combat: 0.98, itemSkill: 0.98, greed: 0.93 },
  { think: 0.032, mistake: 0,     aimErr: 1,  routing: 3, dodge: 1,    combat: 1,    itemSkill: 1,    greed: 1 }
];
export const BOT_LEVEL_MAX = 10;
export const BOT_LEVEL_NAMES = [
  '', 'Gemütlich', 'Leicht', 'Locker', 'Normal', 'Fordernd',
  'Stark', 'Sehr stark', 'Knallhart', 'Fast unbesiegbar', 'Unbesiegbar'
];

// Hitboxes: always inside the player's cell footprint (1 tile wide,
// up to 1.5 tiles tall). V7: only small/big sizes; ability forms
// (grenade/shuriken/frost/shield) use the big measures while active.
export const FORM_SIZE = {
  small: { w: 40, h: 56 },
  big: { w: 44, h: 72 },
  grenade: { w: 44, h: 72 },
  shuriken: { w: 44, h: 72 },
  frost: { w: 44, h: 72 },
  shield: { w: 44, h: 72 }
};
