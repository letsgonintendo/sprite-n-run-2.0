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
// V12.6: Eduard's visible transformation forms (own interpretation).
// Charging the dumbbell standing still builds stage 1-3; on release the
// form stays active for `duration`, then reverts and `cooldown` blocks
// re-charging past stage 0. Speed/damage/knockback scale fairly.
export const EDUARD_FORMS = [
  { stage: 0, name: 'Basisform', duration: 0, cooldown: 0, speed: 1, damageBonus: 0, knock: 1 },
  { stage: 1, name: 'Pump-Form 1', duration: 7, cooldown: 4, speed: 1.10, damageBonus: 0, knock: 1.25 },
  { stage: 2, name: 'Pump-Form 2', duration: 9, cooldown: 5, speed: 1.15, damageBonus: 1, knock: 1.45 },
  { stage: 3, name: 'MAX-PUMP-FORM', duration: 11, cooldown: 6, speed: 1.18, damageBonus: 1, knock: 1.55 }
];
// V13.5 Collection-Sprites: jede Figur sammelt ihre eigene Art.
export const COLLECTION_SPRITES = {
  leon:{name:'Halo-Sprite',icon:'😇',color:'#ffd83d',desc:'Goldene Flamme mit Heiligenschein und lila Portal-Funken.'},
  mori:{name:'Maus-Sprite',icon:'🖱️',color:'#ff7a00',desc:'Orange Flamme mit leuchtender Gaming-Maus und Kabel-Schweif.'},
  eduard:{name:'Hantel-Sprite',icon:'🏋️',color:'#ff4757',desc:'Rote Pump-Flamme, die eine Mini-Hantel stemmt.'},
  astronaut:{name:'Sternen-Sprite',icon:'🚀',color:'#3ec6ff',desc:'Blau-weisse Flamme mit Sonnenbrille und Sternenstaub.'},
  ninja:{name:'Spuraito',icon:'🥷',color:'#e63946',desc:'Dunkle Schattenflamme mit rotem Stirnband.'},
  cowboy:{name:'Lasso-Sprite',icon:'🤠',color:'#c98d4e',desc:'Sandige Flamme mit kreisendem Mini-Lasso.'},
  waldlaeuferin:{name:'Blatt-Sprite',icon:'🍃',color:'#35d07a',desc:'Gruene Flamme mit Blatt-Krone und Pfeil-Funken.'},
  piratin:{name:'Beute-Sprite',icon:'🏴‍☠️',color:'#2a97a3',desc:'Tuerkise Flamme mit Goldmuenzen-Glitzer.'},
  ritter:{name:'Wappen-Sprite',icon:'🛡️',color:'#b9c6d8',desc:'Silberne Flamme mit Wappen-Schild.'},
  roboter:{name:'Volt-Sprite',icon:'⚡',color:'#2ed3b7',desc:'Elektrische Flamme mit Antenne und Blitzen.'},
  magierin:{name:'Mana-Sprite',icon:'🔮',color:'#9775fa',desc:'Lila Flamme mit Mond und Sternenfunken.'},
  samurai:{name:'Ehren-Sprite',icon:'🌸',color:'#ff8fb3',desc:'Rosa Flamme mit Kirschblueten.'},
  wikingerin:{name:'Runen-Sprite',icon:'🪓',color:'#ffb74d',desc:'Bernstein-Flamme mit Runenzeichen.'},
  detektiv:{name:'Spuren-Sprite',icon:'🔍',color:'#ffe45e',desc:'Gelbe Flamme mit Lupe und Fussabdruecken.'},
  rennfahrerin:{name:'Turbo-Sprite',icon:'🏁',color:'#51ffb0',desc:'Gruene Speed-Flamme mit Zielflagge.'},
  cyberpunk:{name:'Neon-Sprite',icon:'🦾',color:'#ff2ea6',desc:'Neon-pinke Flamme mit Glitch-Streifen.'}
};
export const CHARACTERS = [
  { id: 'leon', name: 'Leon', label: 'Halo', role: 'Cyberpunk-Jesus-Cosplay', color: '#ffd83d', foreground: true, grabRange: 2.1, signature: 'chain', signatureName: 'Gold-Lila Ketten-Portale', desc: 'Lockiger blonder Typ mit Heiligenschein. Morgenstern-Kette aus Portalen visiert den nächsten Spieler an und stunnt 2 Sekunden – Schild negiert.' },
  { id: 'mori', name: 'Mori', label: 'Maus', role: 'Bürostuhl-Stratege', color: '#ff7a00', foreground: true, grabRange: 1.7, signature: 'nuke', signatureName: 'Steuerbare Strategische Nuke', desc: 'Sitzt immer am Schreibtisch auf seinem Bürostuhl und rollt nur durch die Gegend. Steuert alles mit einer Hand an der Maus und lenkt seine Nuke per rechtem Stick.' },
  { id: 'eduard', name: 'Eduard der Eisen-Spion', label: 'Pump', role: 'Bodybuilder-Spion', color: '#ff4757', foreground: true, grabRange: 2.6, signature: 'dumbbell', signatureName: 'Charge-Hantel + Pump-Formen 1-3', desc: 'Eduard trainiert bei jedem Angriff und lädt stehend seine Hantel auf: Stufe 1 goldene Haare, Stufe 2 Blitz-Aura, Stufe 3 maximale Pump-Form. Die Form bleibt nach dem Wurf aktiv, ist aber beim Aufladen verwundbar.' },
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
 cowboy:['#c98d4e',2.9,'Lasso-Zug'], waldlaeuferin:['#35d07a',2.8,'Blattpfeil'],
 piratin:['#2a97a3',2.0,'Enter-Kanone'], ritter:['#b9c6d8',1.6,'Wappen-Schild'],
 roboter:['#2ed3b7',1.8,'Kosmischer Kern'], magierin:['#9775fa',2.4,'Frost-Zauber'],
 samurai:['#4a72b0',2.2,'Katana-Welle'], wikingerin:['#e2703a',2.0,'Axtwurf'],
 detektiv:['#c9b18a',2.6,'Rauchbombe'], rennfahrerin:['#e63946',1.8,'Turbo-Kern'],
 cyberpunk:['#ff2e88',2.4,'Hack-Schock']
};
// V12.2 movement profiles: every character moves like their ability.
// Multipliers on PHYS (speed/accel/jump/air/gravity/fall/wall/climb/swim),
// weight = knockback resistance. Kept in a fair band (no dominator):
// fast chars are light, heavy chars are slow but hard to launch.
export const MOVEMENT_PROFILES = {
  leon:          { speed:.98, accel:1.05, jump:1.04, air:1.09, gravity:.94, fall:.92, wall:1.00, climb:1.00, swim:1.00, weight:.90, strengths:'Leicht und gleitend, starker Sprung, viel Luftkontrolle' },
  mori:          { speed:1.05, accel:.86, jump:.95, air:.92, gravity:1.05, fall:1.05, wall:.80, climb:.85, swim:.80, weight:1.05, strengths:'Rollt am Schreibtisch schnell, aber träge Beschleunigung, schwacher Sprung' },
  eduard:        { speed:.98, accel:.93, jump:.99, air:.97, gravity:1.07, fall:1.09, wall:.90, climb:.95, swim:.85, weight:1.28, strengths:'Schwer und stark, fällt schnell, kaum wegzuschubsen' },
  astronaut:     { speed:1.00, accel:1.03, jump:1.02, air:1.08, gravity:.95, fall:.95, wall:1.00, climb:1.00, swim:1.00, weight:1.00, strengths:'Ausgeglichen, Jetpack-Luftkontrolle' },
  ninja:         { speed:1.08, accel:1.12, jump:1.04, air:1.10, gravity:1.00, fall:1.00, wall:.70, climb:1.35, swim:1.00, weight:.85, strengths:'Schnell, klebt an Wänden, klettert am schnellsten' },
  cowboy:        { speed:1.03, accel:.98, jump:.98, air:.95, gravity:1.02, fall:1.02, wall:1.00, climb:.95, swim:.95, weight:1.08, strengths:'Lässig schnell, standfest' },
  waldlaeuferin: { speed:1.02, accel:1.05, jump:1.05, air:1.05, gravity:.97, fall:.97, wall:.85, climb:1.24, swim:1.10, weight:.90, strengths:'Klettert und springt stark, gut im Wasser' },
  piratin:       { speed:1.00, accel:1.00, jump:1.00, air:1.00, gravity:1.00, fall:1.00, wall:1.00, climb:1.05, swim:1.35, weight:1.00, strengths:'Beste Schwimmerin, sonst ausgeglichen' },
  ritter:        { speed:.92, accel:.91, jump:.97, air:.90, gravity:1.07, fall:1.12, wall:.90, climb:.80, swim:.65, weight:1.30, strengths:'Rüstung: langsam, aber am schwersten zu bewegen' },
  roboter:       { speed:1.03, accel:1.10, jump:.95, air:.95, gravity:1.08, fall:1.08, wall:.90, climb:.90, swim:.65, weight:1.10, strengths:'Motor-Antritt, sinkt im Wasser' },
  magierin:      { speed:.96, accel:1.00, jump:1.03, air:1.12, gravity:.92, fall:.88, wall:1.00, climb:.95, swim:1.00, weight:.87, strengths:'Schwebt, langsamster Fall, hohe Sprünge' },
  samurai:       { speed:1.06, accel:1.18, jump:1.03, air:1.08, gravity:1.00, fall:1.00, wall:.85, climb:1.10, swim:.95, weight:.95, strengths:'Blitz-Antritt und präzise Luftkontrolle' },
  wikingerin:    { speed:.98, accel:.95, jump:.97, air:.92, gravity:1.06, fall:1.06, wall:.95, climb:1.00, swim:1.15, weight:1.20, strengths:'Kräftig und standfest, stark im Wasser' },
  detektiv:      { speed:1.01, accel:1.05, jump:1.00, air:1.00, gravity:1.00, fall:1.00, wall:.95, climb:1.15, swim:.95, weight:.95, strengths:'Ausgeglichen, klettert gut' },
  rennfahrerin:  { speed:1.11, accel:1.12, jump:.96, air:.95, gravity:1.03, fall:1.03, wall:1.00, climb:.85, swim:.90, weight:.90, strengths:'Schnellste am Boden, schwächer in der Luft' },
  cyberpunk:     { speed:1.07, accel:1.08, jump:1.02, air:1.06, gravity:.98, fall:.98, wall:.80, climb:1.10, swim:.95, weight:.92, strengths:'Schnell, guter Wall-Slide' }
};
for (const c of CHARACTERS) {
  const meta = CHARACTER_META[c.id];
  if (meta) { c.color = meta[0]; c.grabRange = meta[1]; c.signatureName = meta[2]; }
  c.signature = SIGNATURE_ITEMS[c.id];
  c.move = MOVEMENT_PROFILES[c.id];
  c.strengths = c.move.strengths;
}

// ?-block mini display: cycles through all items; the item shown in the
// moment the block is hit from below is the one that comes out.
// V7 item set (own inventions, no Mario items): Power-Dose grows you,
// the rest are abilities / instant effects. Ability replaces ability,
// size is a separate layer (the can never overwrites an ability).
// V12.2 (Leon): items are ONLY cans, potions and coins. Signature
// attacks stay character-bound abilities (cooldown, no item needed).
// V12.7 (Leon): Ninja-Stern zurück im Block-Pool + neuer Gleiter.
export const ROULETTE_ITEMS = ['can', 'potion', 'coin', 'shuriken', 'glider'];
// V13 balance (bot round robin, tests/v13-balance.mjs; 60 matches/char):
// roboter was the dominator (75%), eduard the weakling (35%),
// cyberpunk/wikingerin weak, rennfahrerin/waldlaeuferin strong.
export const SIGNATURE_COOLDOWNS = {
  chain: 6, nuke: 30, // V12.7: Auto-Aim + 2s Stun = längerer Cooldown
  dumbbell: 0.35, grenade: 2.2, shuriken: 1.1,
  lasso: 1.4, leafarrow: 1.65, cannon: 1.75, shield: 6, core: 16,
  frost: 2.2, katana: 1.5, axe: 1.5, smoke: 5.5, turbo: 7, hack: 1.8
};
export const ITEM_NAMES = {
  can: 'Power-Dose', coin: 'Münze', grenade: 'Granatenwerfer',
  shuriken: 'Ninja-Sterne', core: 'Kosmischer Kern', shield: 'Schild-Blase',
  smoke: 'Rauchbombe', frost: 'Frost-Orb', chain: 'Ketten-Portale',
  nuke: 'Strategische Nuke', dumbbell: 'Charge-Hantel', lasso: 'Lasso-Zug',
  leafarrow: 'Blattpfeil', cannon: 'Enter-Kanone', katana: 'Katana-Welle',
  axe: 'Axtwurf', turbo: 'Turbo-Kern', hack: 'Hack-Schock', potion: 'Sprite-Potion', glider: 'Gleiter'
};

export const PHYS = {
  // V5 Wonder-style feel: weightier and snappier than V4, less floaty,
  // strong momentum, expressive poses. Gravity is higher, jumps start
  // faster, the apex hangs briefly, falls are capped soft.
  gravity: 2120, // V17: mehr Gewicht, weniger hastig
  fallGravityMultiplier: 1.20,
  apexGravityMultiplier: 0.55, // V12.7: etwas weniger Hang, knackigerer Apex
  apexWindow: 175,           // |vy| below this = soft apex hang
  maxFallSpeed: 930,
  walkSpeed: 274,
  runSpeed: 450,
  sneakSpeed: 122,
  groundAcceleration: 2760,  // V17 Traegheit: Anlauf braucht einen Moment
  airAcceleration: 1960,     // V17: Luft-Traegheit, Richtung frueh waehlen
  airTurnAcceleration: 2620, // V17: Wende in der Luft dauert, lesbar
  groundFriction: 2520, // V17: Auslaufen statt Sofort-Stopp
  iceFriction: 430,
  iceAcceleration: 980,
  skidAcceleration: 3420,
  skidMinSpeed: 205,
  jumpVelocity: 832, // gleiche Hoehe bei weniger Gravitation, mehr Hangzeit-Gewicht
  doubleJumpVelocity: 910,
  tripleJumpVelocity: 1074,
  backflipVelocity: 1074, // custom move, only with customMoves enabled
  longJumpVelocityY: 648,
  longJumpVelocityX: 718,
  wallJumpVelocity: 872,
  wallJumpVelocityX: 414,
  wallSlideSpeed: 148,      // slow wall slide, easy wall jumps
  jumpCutFactor: 0.44,      // releasing jump keeps 44% upward speed
  jumpCutMinSpeed: -255,
  tripleMinSpeed: 312,
  longJumpMinSpeed: 240,
  coyoteTime: 0.13, // V13.1: mehr Kanten-Vergebung (war 0.11)
  jumpBufferTime: 0.16, // V12.7: Eingaben vor Landung seltener verloren
  chainWindow: 0.34,
  groundPoundHover: 0.17,
  groundPoundSpeed: 1210,
  // Momentum: well-timed jump chains build speed instead of losing it.
  chainSpeedBonus: [0, 0, 28, 58],   // extra px/s cap per jump stage
  perfectLandingBoost: 54, // V17: perfektes Timing lohnt sich           // px/s gained on a buffered chain jump
  perfectLandingWindow: 0.18,        // V13.1 (war 0.14): jump pressed this soon after landing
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
// the limit: ~50ms reaction cadence (V12.7, was 32ms), zero mistakes, ~1px aim noise and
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
  { think: 0.118, mistake: 0.11,  aimErr: 34, routing: 1, dodge: 0.25, combat: 0.38, itemSkill: 0.4,  greed: 0.35 },
  { think: 0.110, mistake: 0.075, aimErr: 26, routing: 2, dodge: 0.42, combat: 0.55, itemSkill: 0.55, greed: 0.5 },
  { think: 0.102, mistake: 0.05,  aimErr: 20, routing: 2, dodge: 0.58, combat: 0.66, itemSkill: 0.68, greed: 0.62 },
  { think: 0.096, mistake: 0.032, aimErr: 15, routing: 3, dodge: 0.72, combat: 0.76, itemSkill: 0.8,  greed: 0.72 },
  { think: 0.092, mistake: 0.02,  aimErr: 11, routing: 3, dodge: 0.84, combat: 0.90, itemSkill: 0.88, greed: 0.8 },
  { think: 0.088, mistake: 0.01,  aimErr: 8,  routing: 3, dodge: 0.92, combat: 0.92, itemSkill: 0.94, greed: 0.87 },
  { think: 0.084, mistake: 0.004, aimErr: 5,  routing: 3, dodge: 0.97, combat: 0.98, itemSkill: 0.98, greed: 0.93 },
  // V12.7: 32ms war unmenschlich, 50ms bleibt Unbesiegbar
  { think: 0.050, mistake: 0, aimErr: 1, routing: 3, dodge: 1, combat: 1, itemSkill: 1, greed: 1 }
];
export const BOT_LEVEL_MAX = 10;
export const BOT_LEVEL_NAMES = [
  '', 'Gemütlich', 'Leicht', 'Locker', 'Normal', 'Fordernd',
  'Stark', 'Sehr stark', 'Knallhart', 'Fast unbesiegbar', 'Unbesiegbar'
];
// V12.7 bot "exploit" inventory (Leon's report): what each level uses.
// All bots only emit legitimate inputs; the unfair-feeling parts are
// information (exact positions/velocities/timers, whole-map graph),
// simultaneity (many inputs in one think = multi-bind equivalent) and,
// at level 10, reaction cadence below human limits. V12.7 softened:
// think 32->50ms, dodge no longer guaranteed, roulette timing 85%,
// apex pound prediction noisy, no instant re-throw.
export const BOT_EXPLOIT_REPORT = [
  { level: 1, thinkMs: 115, uses: ['Legacy-Zielsuche (Sprite/Münze)', 'Sprung bei Wand/Grube/Gegner', 'Fähigkeit in Reichweite', 'Pound über Gegner'], fair: 'legitim, viele Fehler' },
  { level: 4, thinkMs: 110, uses: ['Wegpunkt-Routing (Plattformen/Ranken)', 'Ausweichen Projektilen/Gegnern', 'Wurf-Vorhalt mit Zielrauschen', 'Pound-Vorhersage', 'Fehler/Hesitation'], fair: 'legitim, menschlich' },
  { level: 7, thinkMs: 92, uses: ['Expert-Routing + Routen-Verbote nach Tod', 'Pound-Cancel bei Fehlprognose', 'Chain-Jumps + Speed-Aufbau', 'Spawn-Schutz nicht verschwenden', 'Charakter-Signaturen gezielt'], fair: 'stark, aber legitim' },
  { level: 10, thinkMs: 50, uses: ['50ms Denk-Takt (unter Mensch)', 'fast kein Zielrauschen, keine Fehler', 'Roulette-Timing auf Wunsch-Item', 'Sprite-Rennen abfangen (Intercept)', 'exakte Nuke-/Ketten-/Charge-Steuerung'], fair: 'bewusst unfair = Herausforderung' }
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
  shield: { w: 44, h: 72 },
  glider: { w: 44, h: 72 }
};
