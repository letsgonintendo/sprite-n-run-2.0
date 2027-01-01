// Sprite N Run 2.0 — Art-Overhaul (Leon, 2026-12-28):
// Charactere und Map-Hintergruende futuristisch neu, Namen
// bleiben, Perspektive Sci-Fi/Cyberpunk. Eigene Designs, keine
// kopierten Franchise-Assets; Inspiration nur als Stilrichtung
// (Power-Armor, Neon-Techwear, Mecha, Space-Opera).
//
// 2.5D-Prinzipien (aus oeffentlichen Artikeln zu Super Mario
// Bros. Wonder, Video hier nicht abspielbar): 3D wirkende
// Figuren auf einer 2D-Ebene, leichte 3/4-Ansicht (Gesicht/
// Front immer sichtbar, Koerper leicht gedreht), plastische
// Materialien mit Lichtkante + Schattenseite + Rim-Light,
// Tiefenebenen mit Parallax im Hintergrund, Vordergrund-
// Elemente, Squash/Stretch in der Animation. Hier als 2D-
// Zeichnung mit Volumen-Shading umgesetzt: jede Platte hat
// Gradient, Kantenlicht, AO-Fuge, Nieten und Leuchtstreifen.

// ---------- Farb-Helfer ----------
const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));
const _rgbCache = new Map();
export function hexRgb(hex) {
  const key = String(hex || '#888888');
  const hit = _rgbCache.get(key);
  if (hit) return [hit[0], hit[1], hit[2]];
  const out = hexRgbParse(key);
  if (_rgbCache.size < 512) _rgbCache.set(key, out);
  return [out[0], out[1], out[2]];
}
function hexRgbParse(str) {
  const m = str.match(/rgba?\((\d+),(\d+),(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  const h = str.replace('#', '');
  const n = parseInt(h.length === 3
    ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amt) { // amt -1..1: dunkler/heller
  const [r, g, b] = hexRgb(hex);
  const f = c => clamp255(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((c, i) => clamp255(c + (B[i] - c) * t)).join(',')})`;
}
export function alpha(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function seededRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hashStr = s => { let h = 2166136261;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0; };

// ---------- Character-Designs (Namen bleiben, futuristisch) --
// helm: Helmform, pack: Rucksack/Reaktor, emblem: Brustzeichen,
// extra: Silhouetten-Accessoire. Spielerfarbe kommt als
// Leuchtstreifen/Rim-Light dazu (P1 orange, P2 blau, P3 rot,
// P4 gelb), damit Spieler immer unterscheidbar bleiben.
export const PLAYER_TRIM = ['#ff7a00', '#2563eb', '#dc2626', '#facc15'];
export const CHAR_ART = Object.freeze({
  leon: { armor:'#f5c542', armor2:'#b97e14', helm:'#fff3d6', under:'#3a2a10',
    visor:'#38e1ff', light:'#ffe27a', accent:'#ff7a00',
    helmStyle:'halo', pack:'wings', emblem:'sun', extra:'cape' },
  mori: { armor:'#3d4b66', armor2:'#111827', helm:'#232733', under:'#14161d',
    visor:'#4ade80', light:'#4ade80', accent:'#ff7a00',
    helmStyle:'antenna', pack:'server', emblem:'screen', extra:'cables' },
  // Can der Kongo (Leon, 2026-12-29): 3. Stelle im Roster,
  // statt Helm eine Russenmuetze (Ushanka mit Ohrenklappen,
  // Felloptik, Lichtstreifen in Spielerfarbe), Gesicht frei.
  can: { armor:'#2e7d5b', armor2:'#173f30', helm:'#5b4632', under:'#1d2b22',
    visor:'#ffd23e', light:'#7dff9a', accent:'#e63946',
    helmStyle:'ushanka', pack:'fur', emblem:'star', extra:'furcollar' },
  // Militaer Marek (Leon, 2026-12-29): 4. Stelle im Roster,
  // Militaer-Version unseres Charakters: gleiche futuristische
  // Basis-Ruestung, oliv/khaki Tarnfarben, taktischer Helm mit
  // Visier, Antenne/Funkgeraet, Weste/Taschen, Rangabzeichen
  // (eigenes Design, keine echten Armee-Embleme), Lichtstreifen
  // in Spielerfarbe.
  marek: { armor:'#6b7c3f', armor2:'#3d4a26', helm:'#556b2f', under:'#2b2f22',
    visor:'#ffd23e', light:'#c6e265', accent:'#d9c27a',
    helmStyle:'tactical', pack:'radio', emblem:'rank', extra:'vest' },
  // Bollec der Informatiker (Leon, 2026-12-29): direkt
  // zwischen Marek und Eduard, futuristischer Informatiker
  // mit Headset, Code-Brille, Laptop-Rucksack und </>-Emblem.
  bollec: { armor:'#2f6bff', armor2:'#1e3a8a', helm:'#334155', under:'#0f172a',
    visor:'#22d3ee', light:'#67e8f9', accent:'#a3e635',
    helmStyle:'headset', pack:'laptop', emblem:'code', extra:'hoodie' },
  eduard: { armor:'#e63946', armor2:'#7f1d2d', helm:'#ff2e2e', under:'#1c1f27',
    visor:'#ffd23e', light:'#ff8fa3', accent:'#f5c542',
    helmStyle:'mohawk', pack:'tanks', emblem:'dumbbell', extra:'bigshoulders' },
  astronaut: { armor:'#eef4fb', armor2:'#8fb6d9', helm:'#ffffff', under:'#274b73',
    visor:'#38e1ff', light:'#38e1ff', accent:'#ff7a00',
    helmStyle:'bubble', pack:'tanks', emblem:'star', extra:'hose' },
  ninja: { armor:'#4a5169', armor2:'#191c28', helm:'#232733', under:'#10121a',
    visor:'#ff4757', light:'#ff4757', accent:'#e63946',
    helmStyle:'mask', pack:'blade', emblem:'shuriken', extra:'scarf' },
  cowboy: { armor:'#c98d4e', armor2:'#7c4a21', helm:'#8a5a2e', under:'#33241a',
    visor:'#ffd23e', light:'#ffb703', accent:'#38e1ff',
    helmStyle:'hat', pack:'poncho', emblem:'badge', extra:'poncho' },
  waldlaeuferin: { armor:'#2fae5f', armor2:'#14532d', helm:'#1d3a24', under:'#12261a',
    visor:'#b6ff7a', light:'#7dff9a', accent:'#ffd23e',
    helmStyle:'leafhood', pack:'quiver', emblem:'leaf', extra:'vines' },
  piratin: { armor:'#12808c', armor2:'#0a3d47', helm:'#12303d', under:'#0d2229',
    visor:'#ffd23e', light:'#ffd23e', accent:'#ff4f7b',
    helmStyle:'tricorn', pack:'coat', emblem:'anchor', extra:'coat' },
  ritter: { armor:'#b9c6d8', armor2:'#5a6b8a', helm:'#d7e1ee', under:'#232c3d',
    visor:'#38e1ff', light:'#7dd3fc', accent:'#2563eb',
    helmStyle:'knight', pack:'cape', emblem:'shield', extra:'cape' },
  roboter: { armor:'#2ed3b7', armor2:'#0f766e', helm:'#334155', under:'#1e293b',
    visor:'#4df0ff', light:'#4df0ff', accent:'#f5c542',
    helmStyle:'robot', pack:'battery', emblem:'core', extra:'joints' },
  magierin: { armor:'#9775fa', armor2:'#4c2a85', helm:'#3b2a63', under:'#241743',
    visor:'#e0aaff', light:'#e0aaff', accent:'#ffd23e',
    helmStyle:'wizard', pack:'crystals', emblem:'moon', extra:'robe' },
  samurai: { armor:'#4a72b0', armor2:'#22365c', helm:'#2b3a5c', under:'#182238',
    visor:'#ff8fa3', light:'#ff8fa3', accent:'#e63946',
    helmStyle:'kabuto', pack:'flag', emblem:'crest', extra:'lamellar' },
  wikingerin: { armor:'#8a5a2e', armor2:'#0f766e', helm:'#6b7280', under:'#33231c',
    visor:'#ffd23e', light:'#ffb703', accent:'#38e1ff',
    helmStyle:'horns', pack:'fur', emblem:'rune', extra:'braids' },
  detektiv: { armor:'#7a8699', armor2:'#334155', helm:'#4a3a26', under:'#2e2418',
    visor:'#ffd23e', light:'#ffd23e', accent:'#38e1ff',
    helmStyle:'cap', pack:'coat', emblem:'lens', extra:'coat' },
  rennfahrerin: { armor:'#f1f5f9', armor2:'#b91c1c', helm:'#f8fafc', under:'#1f2430',
    visor:'#38e1ff', light:'#ffffff', accent:'#ffd23e',
    helmStyle:'aero', pack:'spoiler', emblem:'flagcheck', extra:'stripes' },
  cyberpunk: { armor:'#39415c', armor2:'#10121a', helm:'#ff2e88', under:'#14161d',
    visor:'#4df0ff', light:'#ff2e88', accent:'#4df0ff',
    helmStyle:'mohawk', pack:'neon', emblem:'bolt', extra:'neon' },
});
export const CHAR_IDS = Object.keys(CHAR_ART);
export function charArt(id, playerId = 0) {
  const key = CHAR_ART[id] ? id : 'astronaut';
  const player = Number.isInteger(playerId) && PLAYER_TRIM[playerId]
    ? playerId : 0;
  // id/player MUESSEN mitkommen: der Sprite-Cache in
  // drawCharacterBody schluesselt darauf. Fehlten sie, teilten
  // sich alle 16 Charactere denselben Cache-Eintrag und sahen
  // alle wie der erste (orange) aus (Fix cyber-art-3).
  return { ...CHAR_ART[key], id: key, player,
    materials: CHAR_MATERIALS[key], trim: PLAYER_TRIM[player] };
}

export const CHAR_MATERIALS = Object.freeze({
  leon:        { armor:'polished-metal', secondary:'brushed-metal', under:'leather', visor:'glass' },
  mori:        { armor:'carbon', secondary:'brushed-metal', under:'fabric', visor:'glass' },
  can:         { armor:'leather', secondary:'fur', under:'fabric', visor:'glass' },
  marek:       { armor:'coated-metal', secondary:'fabric', under:'fabric', visor:'glass' },
  bollec:      { armor:'carbon', secondary:'glass', under:'fabric', visor:'glass' },
  eduard:      { armor:'polished-metal', secondary:'leather', under:'fabric', visor:'glass' },
  astronaut:   { armor:'ceramic', secondary:'brushed-metal', under:'fabric', visor:'glass' },
  ninja:       { armor:'fabric', secondary:'carbon', under:'fabric', visor:'glass' },
  cowboy:      { armor:'leather', secondary:'wood', under:'fabric', visor:'glass' },
  waldlaeuferin:{ armor:'leather', secondary:'wood', under:'fabric', visor:'glass' },
  piratin:     { armor:'leather', secondary:'brushed-metal', under:'fabric', visor:'glass' },
  ritter:      { armor:'brushed-metal', secondary:'leather', under:'fabric', visor:'glass' },
  roboter:     { armor:'brushed-metal', secondary:'glass', under:'carbon', visor:'glass' },
  magierin:    { armor:'crystal', secondary:'fabric', under:'fabric', visor:'glass' },
  samurai:     { armor:'lacquered-metal', secondary:'fabric', under:'fabric', visor:'glass' },
  wikingerin:  { armor:'leather', secondary:'fur', under:'fabric', visor:'glass' },
  detektiv:    { armor:'leather', secondary:'fabric', under:'fabric', visor:'glass' },
  rennfahrerin:{ armor:'carbon', secondary:'ceramic', under:'fabric', visor:'glass' },
  cyberpunk:   { armor:'carbon', secondary:'polished-metal', under:'fabric', visor:'glass' },
});
// Charakter-Animationen wie Smash (Leon online-115, Sakurai
// Vorrang): Jede der 19 Figuren hat eigene Animations-
// Persoenlichkeit - Standbreite, Idle-Atmung, Lean, Arm-
// Schwung, Squash, Angriffs-Uebertreibung, Damage-Flinch.
// Eigene Designs, keine Nintendo-Assets/-Posen kopiert.
// Animation fuehrt immer die Figur selbst aus (Rig-Glieder),
// nie ein Overlay. Idle bleibt stabiler Ursprung (Sakurai),
// Uebertreibung kompensiert Informationsverlust.
export const CHAR_ANIM = Object.freeze({
  leon:        { stance:1.05, idleBob:1.6, idleRate:1.7, lean:1.10, armSwing:1.10, squash:1.00, exaggerate:1.12, flinch:1.00, style:'heroic' },
  mori:        { stance:0.90, idleBob:0.8, idleRate:1.1, lean:0.75, armSwing:0.70, squash:0.70, exaggerate:0.85, flinch:1.10, style:'seated-calm' },
  can:         { stance:1.15, idleBob:1.2, idleRate:1.3, lean:0.95, armSwing:1.15, squash:1.15, exaggerate:1.10, flinch:0.90, style:'heavy-brawler' },
  marek:       { stance:1.10, idleBob:0.7, idleRate:1.0, lean:1.00, armSwing:0.80, squash:0.75, exaggerate:0.95, flinch:0.85, style:'disciplined' },
  bollec:      { stance:0.92, idleBob:1.0, idleRate:1.9, lean:0.85, armSwing:0.95, squash:0.90, exaggerate:1.00, flinch:1.15, style:'nervous-quick' },
  eduard:      { stance:1.25, idleBob:1.4, idleRate:1.2, lean:1.05, armSwing:1.25, squash:1.20, exaggerate:1.20, flinch:0.80, style:'powerhouse' },
  astronaut:   { stance:1.00, idleBob:2.2, idleRate:0.9, lean:0.80, armSwing:0.85, squash:0.85, exaggerate:0.95, flinch:1.00, style:'floaty' },
  ninja:       { stance:0.95, idleBob:0.9, idleRate:2.1, lean:1.25, armSwing:1.20, squash:1.10, exaggerate:1.15, flinch:1.05, style:'swift-low' },
  cowboy:      { stance:1.18, idleBob:1.1, idleRate:1.1, lean:0.90, armSwing:1.05, squash:0.95, exaggerate:1.08, flinch:0.95, style:'relaxed-wide' },
  waldlaeuferin:{ stance:0.96, idleBob:1.5, idleRate:1.6, lean:1.15, armSwing:1.10, squash:1.05, exaggerate:1.10, flinch:1.00, style:'agile' },
  piratin:     { stance:1.08, idleBob:1.7, idleRate:1.4, lean:1.00, armSwing:1.18, squash:1.00, exaggerate:1.14, flinch:0.95, style:'swagger' },
  ritter:      { stance:1.12, idleBob:0.8, idleRate:1.0, lean:0.95, armSwing:0.90, squash:0.80, exaggerate:1.05, flinch:0.82, style:'armored' },
  roboter:     { stance:1.02, idleBob:0.5, idleRate:0.8, lean:0.85, armSwing:0.75, squash:0.60, exaggerate:0.92, flinch:0.75, style:'mechanical-stepped' },
  magierin:    { stance:0.94, idleBob:2.0, idleRate:1.2, lean:0.90, armSwing:1.12, squash:0.95, exaggerate:1.12, flinch:1.12, style:'graceful' },
  samurai:     { stance:1.06, idleBob:0.7, idleRate:1.0, lean:1.08, armSwing:0.95, squash:0.85, exaggerate:1.10, flinch:0.88, style:'precise' },
  wikingerin:  { stance:1.20, idleBob:1.5, idleRate:1.25, lean:1.02, armSwing:1.22, squash:1.15, exaggerate:1.18, flinch:0.85, style:'berserk' },
  detektiv:    { stance:0.98, idleBob:0.9, idleRate:1.3, lean:0.92, armSwing:0.88, squash:0.88, exaggerate:0.98, flinch:1.02, style:'observant' },
  rennfahrerin:{ stance:0.97, idleBob:1.3, idleRate:2.0, lean:1.28, armSwing:1.15, squash:1.08, exaggerate:1.12, flinch:1.00, style:'aero-fast' },
  cyberpunk:   { stance:1.04, idleBob:1.8, idleRate:2.2, lean:1.12, armSwing:1.20, squash:1.12, exaggerate:1.16, flinch:1.05, style:'electric' },
});
// online-115 Samus-Mindestdetail: grosse glatte Panzer,
// Paneeltrennungen, dunkle Gelenke, emissive Akzente.
// online-115 ECHTER Stilwechsel (Leon: selber Stil reicht
// nicht): PBR-Lichtmodell wie Smash Ultimate - Key-Light
// oben-links, Fill, Rim unten-rechts, Specular-Hotspot,
// Fresnel-Kante, Umgebungsreflexion (Himmel/Horizont/Boden),
// AO in Fugen, Mikrotextur je Material, duenne AO-Kante
// statt dicker Cartoon-Outline. Alle 19, eigene Designs.
export const MODEL_DETAIL=Object.freeze({level:'smash-ultimate-pbr-realism',panelSeams:true,darkJoints:true,emissiveAccents:true,polishedShells:true,silhouetteFirst:true,jumpDetail:true,pbr:true,keyFillRim:true,specular:true,fresnel:true,envReflection:true,ambientOcclusion:true,microTexture:true,thinAoEdge:true,supersample:3,detailPerChar:Object.freeze(Object.fromEntries(Object.keys(CHAR_ANIM).map(id=>[id,Object.freeze({panels:12,vents:5,emissive:6,bevels:10,specular:1,fresnel:1})])))});
export function charAnimFor(id) {
  return CHAR_ANIM[id] || CHAR_ANIM.astronaut;
}
export function materialForDesign(design, slot = 'armor') {
  return design?.materials?.[slot] ||
    CHAR_MATERIALS[design?.id]?.[slot] || 'brushed-metal';
}

// mit 2 Gelenken, Kabel, Knoechel-Lichter. Material/Form
// passen zum Character-Stil; die Finger bewegen sich passend
// zu jeder Animation (greifen, einstecken, trinken, Faust,
// Klaue, winken, klettern, offen ...).
export const CYBORG_HAND_STYLES = Object.freeze({
  leon:        { kind:'ornate',  width:1.05, length:1.02, claw:0.25 },
  mori:        { kind:'tech',    width:0.92, length:1.10, claw:0.15 },
  can:         { kind:'rugged',  width:1.18, length:0.94, claw:0.35 },
  marek:       { kind:'tactical',width:1.16, length:0.96, claw:0.20 },
  bollec:      { kind:'circuit', width:0.88, length:1.14, claw:0.10 },
  eduard:      { kind:'bulky',   width:1.30, length:0.92, claw:0.20 },
  astronaut:   { kind:'smooth',  width:1.02, length:1.00, claw:0.05 },
  ninja:       { kind:'claw',    width:0.86, length:1.16, claw:1.00 },
  cowboy:      { kind:'rugged',  width:1.08, length:1.00, claw:0.30 },
  waldlaeuferin:{ kind:'organic',width:0.90, length:1.12, claw:0.45 },
  piratin:     { kind:'rugged',  width:1.00, length:1.04, claw:0.55 },
  ritter:      { kind:'plate',   width:1.14, length:0.98, claw:0.30 },
  roboter:     { kind:'mech',    width:1.06, length:1.08, claw:0.40 },
  magierin:    { kind:'crystal', width:0.86, length:1.18, claw:0.85 },
  samurai:     { kind:'lamellar',width:0.98, length:1.06, claw:0.50 },
  wikingerin:  { kind:'rugged',  width:1.16, length:0.96, claw:0.65 },
  detektiv:    { kind:'sleek',   width:0.94, length:1.08, claw:0.15 },
  rennfahrerin:{ kind:'carbon',  width:0.96, length:1.06, claw:0.25 },
  cyberpunk:   { kind:'neonclaw',width:0.90, length:1.16, claw:0.90 },
});
export function cyborgHandStyle(design) {
  return CYBORG_HAND_STYLES[design?.id] ||
    { kind:'tech', width:1, length:1, claw:0.2 };
}
const clamp01 = v => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
// Fingerpose je Aktion. phase 0..1 (Aktionsfortschritt),
// t = Zeit fuer Winken/Leerlauf-Wiggle. Rueckgabe: curls[4]
// (Zeige..klein), thumb, spread, angle (optional, Weltwinkel
// der Finger-Richtung), wiggle.
export function cyborgHandPose(action = 'idle', phase = 0, t = 0) {
  const ph = clamp01(phase);
  const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
  let curl = 0.30, thumb = 0.35, spread = 0.38, wiggle = 0;
  switch (action) {
    case 'open': case 'pound': curl = 0.05; thumb = 0.08; spread = 1; break;
    case 'catch': // offen entgegen, dann schliessen (Item landet)
      curl = 0.06 + 0.76 * smooth((ph - 0.55) / 0.45);
      thumb = 0.08 + 0.70 * smooth((ph - 0.55) / 0.45);
      spread = 1 - 0.65 * smooth(ph); break;
    case 'grip': case 'drink': case 'climb':
      curl = 0.82; thumb = 0.78; spread = 0.22; break;
    case 'coin': // Pinzettengriff, am Ende loslassen in die Tasche
      curl = ph > 0.78 ? 0.68 - 0.55 * smooth((ph - 0.78) / 0.22) : 0.68;
      thumb = ph > 0.78 ? 0.72 - 0.58 * smooth((ph - 0.78) / 0.22) : 0.72;
      spread = 0.30; break;
    case 'fist': case 'strike': case 'pummel':
      curl = 1; thumb = 0.92; spread = 0.08; break;
    case 'claw': case 'grab':
      curl = action === 'grab' ? 0.18 + 0.62 * smooth(ph) : 0.42;
      thumb = 0.30 + 0.40 * smooth(ph); spread = 1; break;
    case 'throw': // erst greifen, dann Finger aufreissen (Loslassen)
      curl = ph < 0.45 ? 0.85 : 0.85 - 0.80 * smooth((ph - 0.45) / 0.3);
      thumb = curl * 0.9; spread = 0.25 + 0.75 * smooth((ph - 0.45) / 0.3);
      break;
    case 'wave': case 'win':
      curl = 0.10; thumb = 0.12; spread = 0.95; wiggle = 1; break;
    case 'run': curl = 0.48; thumb = 0.45; spread = 0.25; break;
    case 'slide': curl = 0.34; thumb = 0.30; spread = 0.55; break;
    case 'hurt': curl = 0.12; thumb = 0.10; spread = 1; break;
    case 'shield': curl = 0.55; thumb = 0.50; spread = 0.30; break;
    default: // idle: entspannt, Finger atmen leicht mit
      curl = 0.30 + Math.sin(t * 2.1) * 0.045;
      thumb = 0.35 + Math.sin(t * 2.1 + 0.6) * 0.04;
      spread = 0.42; wiggle = 0.35;
  }
  const curls = [0, 1, 2, 3].map(i => {
    // Jeder Finger minimal versetzt (natuerlich, nicht steif);
    // beim Winken laeuft eine Welle ueber die Finger.
    const wave = wiggle * Math.sin(t * 7 - i * 0.85) * 0.16;
    const pinch = action === 'coin' && i > 0 ? 0.22 : 0;
    return clamp01(curl + (i - 1.5) * 0.035 + wave + pinch);
  });
  return { action, curls, thumb: clamp01(thumb), spread,
    wiggle, phase: ph };
}
function fingerSegment(ctx, a, b, w, base, light) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(8,10,18,.92)'; ctx.lineWidth = w + 2.2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  const g = ctx.createLinearGradient(a.x, a.y - w, a.x, a.y + w);
  g.addColorStop(0, shade(base, 0.45)); g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, -0.48));
  ctx.strokeStyle = g; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, w * 0.28);
  ctx.beginPath(); ctx.moveTo(a.x, a.y - w * 0.28);
  ctx.lineTo(b.x, b.y - w * 0.28); ctx.stroke();
  if (light) { ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1.1, w * 0.22), 0, 7);
    ctx.fill(); }
}
// Anatomie (Leon 2026-12-29): Die Hand ist Teil des Arms.
// Ihre Laengsachse (Handgelenk -> Fingerspitzen) folgt immer
// der Unterarm-Richtung Ellenbogen -> Hand, nie einem festen
// Winkel. Nur eine kleine, begrenzte Handgelenk-Biegung ist
// erlaubt, damit die Hand nie verdreht/abgeknickt wirkt.
export function cyborgHandAngle(elbow, hand, wristBend = 0) {
  const bend = Math.max(-0.55, Math.min(0.55,
    Number.isFinite(wristBend) ? wristBend : 0));
  if (!elbow || !hand || !Number.isFinite(elbow.x + elbow.y + hand.x + hand.y))
    return bend;
  const dx = hand.x - elbow.x, dy = hand.y - elbow.y;
  if (Math.hypot(dx, dy) < 0.001) return bend;
  return Math.atan2(dy, dx) + bend;
}
// Arm-Tiefe (Leon 2026-12-29): Der Greifarm ist der hintere
// Arm und seine Animation laeuft hinter dem Koerper, die
// Kanone ist vorne - beide Arme nie auf derselben Seite.
// Dreht sich der Character in die andere Richtung, tauschen
// die Arme die Tiefe: Der hintere Arm ist dann vorne und
// der vordere hinten (wie beim Umdrehen um die Y-Achse).
export function armDepthOrder(f) {
  return f >= 0 ? ['grab', 'torso', 'cannon']
    : ['cannon', 'torso', 'grab'];
}
// Handruecken-Ansicht (Leon): Man sieht den Handruecken,
// nicht die Hand-Innenseite. Der Daumen sitzt deshalb auf
// der Gegenseite der frueheren Handflaechen-Ansicht.
export function handDorsalSide(f) { return f >= 0 ? -1 : 1; }
// Mini-Gegner (Leon 2026-12-29): normaler Character-Koerper,
// aber eigener Varianten-Kopf statt Helm. Vogel = Flieger,
// Ninja-Schildkroete = Boden, Geist = Geist, dazu viele weitere.
export const MINI_ENEMY_VARIANTS = Object.freeze([
  'turtle','bird','ghost','frog','cat','fox','hedgehog','bat',
  'owl','panda','mushroom','robot']);
// Laserpeitsche (Leon 2026-12-29 20:34): haengt immer
// zusammengerollt an der Huefte, blau leuchtend, schwarzer
// Griff mit leichter Carbon-Optik. Die animierte Greifhand
// nimmt sie von dort und wirft sie aus (basic.js).
export const LASER_WHIP_ART = Object.freeze({
  coil:'#38bdf8', core:'#e0f2fe', deep:'#0369a1',
  grip:'#111827', carbon:'#1f2937', carbonLine:'#4b5563',
});
export function drawLaserWhipCoil(ctx, hip, f, t = 0, glow = 0) {
  const cx = hip.x - f * 17, cy = hip.y + 3;
  const pulse = 0.72 + 0.28 * Math.sin(t * (glow ? 14 : 5.2));
  ctx.save(); ctx.lineCap = 'round';
  // Schwarzer Carbon-Griff schraeg ueber der Rolle
  ctx.save(); ctx.translate(cx + f * 2, cy - 7); ctx.rotate(f * 0.62);
  ctx.fillStyle = LASER_WHIP_ART.grip;
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-4, -13, 8, 24, 3); else ctx.rect(-4, -13, 8, 24);
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = LASER_WHIP_ART.carbonLine; ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(-3.4, i * 4.4 - 2);
    ctx.lineTo(3.4, i * 4.4 + 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(3.4, i * 4.4 - 2);
    ctx.lineTo(-3.4, i * 4.4 + 2); ctx.stroke();
  }
  ctx.fillStyle = LASER_WHIP_ART.coil;
  ctx.beginPath(); ctx.arc(0, 11, 2.4, 0, 7); ctx.fill();
  ctx.restore();
  // Zusammengerollte blaue Laser-Schnur: drei Ringe + Kern
  ctx.shadowColor = LASER_WHIP_ART.coil;
  ctx.shadowBlur = (7 + 22 * glow) * pulse;
  for (const [rx, ry, w, col] of [
      [7.2, 7.8, 3.4, LASER_WHIP_ART.deep],
      [5.2, 5.8, 3.0, LASER_WHIP_ART.coil],
      [3.2, 3.7, 2.6, LASER_WHIP_ART.core]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, f * 0.16, 0, 7);
    ctx.stroke();
  }
  if (glow) { // Timing-Aufleuchten: heller Aussenring
    ctx.strokeStyle = `rgba(224,242,254,${0.55 + 0.45 * pulse})`;
    ctx.lineWidth = 2.6; ctx.shadowBlur = 18 * glow;
    ctx.beginPath(); ctx.ellipse(cx, cy, 10, 10.6, f * 0.16, 0, 7);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = LASER_WHIP_ART.grip;
  ctx.beginPath(); ctx.ellipse(cx, cy, 2.6, 3.2, 0, 0, 7); ctx.fill();
  ctx.restore();
}
// Laserpeitsche in der Hand gehalten (nicht Overlay): Carbon-Griff
// in Greifhand, Energie tritt aus Griffspitze aus, Welle folgt Physik.
export function drawLaserWhipGrip(ctx,hand,f,t=0){ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(f*0.5);
 ctx.fillStyle='#111827';ctx.strokeStyle='#000';ctx.lineWidth=1.4;
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(-4,-14,8,26,3);else ctx.rect(-4,-14,8,26);ctx.fill();ctx.stroke();
 ctx.strokeStyle='#4b5563';ctx.lineWidth=1;
 for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(-3.4,i*4.4-2);ctx.lineTo(3.4,i*4.4+2);ctx.stroke();}
 ctx.shadowColor='#38bdf8';ctx.shadowBlur=10+4*Math.sin(t*14);
 ctx.fillStyle='#e0f2fe';ctx.beginPath();ctx.arc(0,-14,3,0,7);ctx.fill();ctx.restore();}
// ---------- Render-Sprites online-115 (Leon: Detailgrad
// wie Bild 1 Leon-Sample im Spiel, alle 19, jeder auf seine
// Art; Animationen umsetzbar mit Bild 1; logische Physik:
// Umhang/Stoff/Haare bewegen sich realistisch zum Charakter,
// Ruestung bewegt sich wie Ruestung - Sakurai Darstellung).
// Fotorealistische Render-Texturen als Sprite-Atlas-Einzel-
// bilder (assets/chars/<id>.webp, Alpha freigestellt), Pose
// kommt weiter aus dem Rig (Huefte/Schulter/Fuesse/Kanone),
// Sekundaerphysik: Verlet-Ketten fuer Stoff/Haar (Traegheit,
// Schwerkraft, Wind aus Eigenbewegung), Ruestungsplatten
// als Baender mit Gewichts-Lag (schwere Platten hinken der
// Bewegung hinterher, Gelenkspalten oeffnen/schliessen).
export const ASSET_VERSION='online-201';
export const RENDER_SPRITES = Object.freeze(Object.fromEntries(
  CHAR_IDS.map(id => [id, `assets/chars/${id}-atlas.webp?v=${ASSET_VERSION}`])));
// online-115 Leon Frame-Atlas: 48 generierte hochaufloesende
// Frames (kein Gesicht, Helm-Maske, nur Augen-Schlitz), jede
// bisherige Animation als eigener Frame statt nur ein PNG.
export const LEON_ATLAS = Object.freeze({src:`assets/chars/leon-atlas.webp?v=${ASSET_VERSION}`,
  cols:8, rows:15, cellW:256, cellH:256, frames:116, face:'none-mask-eyes-only',
  clean:true, bodyOnly:true, effects:false, fxSeparate:false, wholeFrame:true,
  // Nur States, die animStateFor (basic.js) wirklich setzt.
  // Tote Aliase/Moves (side/up/nair/fair/bair/uair/taunt/float/
  // upper/slam/spin/spike/jab-Punch) entfernt (Audit A).
  anims:Object.freeze({idle:[0,1,2,3,4,5],run:[6,7,8,9,10,11,96,97],sprint:[12,13,14,15,16,17,98,99],
    jump:[18,19,20],fall:[21,22,23],ball:[80,81,80,79],wall:[18,19],land:[72,73],duck:[72,73,74],
    shield:[75,76,77],dodge:[78,79,80,81,82,83],hurt:[84,85,86],
    slide:[54,55,56,57,58,59],pound:[60,61,62,63,64,65],
    grab:[66,67,68,69,70,71],charge:[24,25,26,27,28,29],fire:[25,26,27,28,29,24],rocket:[37,38,39,40,27,28],bomb:[60,61,62,63,64,65],
    launch:[87,88,89],dizzy:[84,85],ko:[87,88,89],victory:[90,91,92],
    drink:[93,94,95],eat:[93,94],ladder:[6,7,8,9],edge:[66,67],respawn:[0,1],
    ftilt:[30,31,32,33,34,35],dash:[12,30,31,32,34,35],
    jab2:[25,26,27,28,29,24],jab3:[24,30,31,32,33,35],
    uppercut:[36,37,38,39,40,41],
    upswing:[42,43,44,45,46,47],
    // online-164 Bohrer-Spin (Leon): keine Kugel/Dodge-Posen
    // 78-83, sondern gerade Koerperpose Frame 0 (Arme angelegt,
    // Beine gestreckt); Drehung macht whirlVis (Z sofort 180 +
    // Y-Spin), nicht die Pose.
    upwhirl:[0,0,0,0,0,0],sidewhirl:[0,0,0,0,0,0],dair:[60,61,62,63,64,65],
    screw:[80,81,82,83,80,81],
    neutralkick:[48,49,50,51,52,53]})});
// online-125: alle 19 mit Frame-Atlas, gleiche Zellstruktur
// wie Leon (8x12=96 Frames, gleiche Anim-Indizes). EHRLICH:
// alle 19 sind GENERIERTE Posen-Atlanten (Leon Zelle 640;
// die anderen 18 Zelle 192, per Bildgenerierung/-editierung
// aus dem Einzelbild, Leon-Atlas nur Posen-/Rastervorlage,
// Magenta-Key; Nachbearbeitung nur Montage/Chroma-Key/
// Fussanker, keine Transform-Posen). Runde 3 (Can/Marek/
// Bollec/Astronaut/Cowboy, 5->10), Runde 4a (Waldlaeuferin/
// Piratin/Roboter/Magierin/Samurai, 10->15) und Runde 4b
// (Wikingerin/Detektiv/Rennfahrerin/Cyberpunk, 15->19)
// haben die letzten 14 Transform-Atlanten ersetzt; Ninja-
// und Cyberpunk-Sheet hatten 104 Posen auf 96 Indizes
// gemappt. Generiert heisst NICHT Rig/Mesh und nicht
// frame-exakt: Posen folgen dem Leon-Raster, einzelne
// Reihen/Frames weichen ab. Keine Effekte in den Frames,
// Transparenz (Alpha) erhalten. Band-Slicing ist nur noch
// Lade-Fallback, bis der Atlas da ist.
export const GENERATED_POSE_ATLAS_IDS = Object.freeze(
  ['leon','mori','can','marek','bollec','eduard','astronaut',
   'ninja','cowboy','waldlaeuferin','piratin','ritter',
   'roboter','magierin','samurai','wikingerin','detektiv',
   'rennfahrerin','cyberpunk']);
// online-180: Cyberpunk 16, Roboter 15, Can 14 Atlas-
// Zeilen, 16 Charaktere mit Extra-Zeile (Frames 96+,
// neu generierte Zwischenbilder online-172 bis 180,
// s. INBETWEEN_172/173/174/175/176/177/178/179/180); Rest 12/96.
export const ATLAS_EXTRA_ROW=Object.freeze({cyberpunk:48,
 roboter:48,
 mori:32,
 can:32,
 marek:24,
 waldlaeuferin:24,
 leon:20,
 rennfahrerin:32,
 wikingerin:24,
 magierin:24,
 piratin:24,
 ritter:24,
 ninja:24,
 bollec:32,
 cowboy:24,
 astronaut:24,
 detektiv:24,
 eduard:16,
 samurai:16});
// online-200: alle 18 anderen auf Leon-Stand. Je Charakter
// 16 eigene neue Posen ans Atlas-Ende: Run-Gegenphase x2,
// Sprint-Gegenphase x2, Uppercut Lead/Active, Side Lead/
// Active, Upswing, Neutralkick, Dair, Grab, Peace/Turn x4.
export const CHAR_LEON_LEVEL_START=Object.freeze({
 mori:112,can:112,marek:104,bollec:112,eduard:96,
 astronaut:104,ninja:104,cowboy:104,waldlaeuferin:104,
 piratin:104,ritter:104,roboter:128,magierin:104,
 samurai:96,wikingerin:104,detektiv:104,
 rennfahrerin:112,cyberpunk:128});
export const ALL_CHAR_ANIM_SPEC=Object.freeze({
 version:'online-201',characters:19,leonLevel:true,
 oneBody:true,legs:2,arms:2,head:1,counterphaseGait:true,
 attackKeyPoses:true,turnPoses:true,peaceConfirm:true,
 generatedPoses:true,rig:false,mesh:false});
export const CHAR_ATLAS = Object.freeze({
  cols:8, rows:12, frames:96, anims:LEON_ATLAS.anims,
  bodyOnly:true, effects:false, wholeFrame:true,
  transformAtlas:false, generatedPoses:GENERATED_POSE_ATLAS_IDS,
  generatedPoseAtlases:19, transformAtlases:0,
  perChar:Object.freeze(Object.fromEntries(CHAR_IDS.map(id =>
    [id, Object.freeze({ src:`assets/chars/${id}-atlas.webp?v=${ASSET_VERSION}`,
      cell:256, rows:12+Math.ceil((ATLAS_EXTRA_ROW[id]||0)/8),
      frames:96+(ATLAS_EXTRA_ROW[id]||0),
      kind:GENERATED_POSE_ATLAS_IDS.includes(id)
        ?'generated-poses':'transform' })]))),
});
export function atlasFor(id){return CHAR_ATLAS.perChar[id]||CHAR_ATLAS.perChar.astronaut;}
// Perf: Atlas-Downscale-Cache. Leon-Atlas Zelle 640 =
// 5120x7680, dekodiert ~150 MB, gezeichnet wird 116 px hoch
// (5,5x Downscale je drawImage). Nach dem Laden wird ein
// Atlas mit Zelle > 256 einmalig stufenweise (640->320->256,
// gegen Aliasing) in ein Offscreen-Canvas heruntergerechnet
// (2048x3072 = ~25 MB, 6x weniger; 256er-Zelle deckt 116
// CSS-px bis DPR ~2,2 scharf ab) und die Original-Referenz
// losgelassen, damit die 150 MB frei werden. Zeichen-Code
// nimmt die effektive Zellgroesse aus dem Cache
// (atlasCellFor), nicht atlasFor(id).cell. Atlas-Dateien
// selbst bleiben unveraendert.
export const ATLAS_DOWNSCALE = Object.freeze({ maxCell: 256,
  drawH: 116 });
export function atlasDownscalePlan(cell, rows = 12) {
  const steps = [];
  let c = cell;
  while (c > ATLAS_DOWNSCALE.maxCell) {
    c = Math.max(ATLAS_DOWNSCALE.maxCell, Math.ceil(c / 2));
    steps.push(c);
  }
  const mb = n => n * 8 * n * rows * 4 / 1048576;
  return { cell, effectiveCell: c, steps,
    decodedMB: mb(cell), effectiveMB: mb(c) };
}
export function downscaleAtlasCanvas(img, cell, rows = 12) {
  const plan = atlasDownscalePlan(cell, rows);
  if (!plan.steps.length || typeof document === 'undefined')
    return { img, cell };
  let src = img, srcCell = cell;
  for (const step of plan.steps) {
    const c = document.createElement('canvas');
    c.width = step * 8; c.height = step * rows;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, srcCell * 8, srcCell * rows,
      0, 0, c.width, c.height);
    src = c; srcCell = step; // Zwischenstufe wird losgelassen
  }
  return { img: src, cell: srcCell };
}
const _atlasImgs=new Map();const _atlasListeners=new Set();
export function onAtlasLoad(cb){_atlasListeners.add(cb);return()=>_atlasListeners.delete(cb);}
export function atlasReady(id){return !!_atlasImgs.get(id)?.ok;}
function atlasImg(id){ if(typeof Image==='undefined')return null;
  let e=_atlasImgs.get(id);
  if(!e){e={img:new Image(),ok:false,cell:atlasFor(id).cell,retries:0};
    const load=()=>{ e.img.onload=()=>{ const w=e.img.naturalWidth,h=e.img.naturalHeight;
      // online-164: alter Cache-Atlas mit falschem Raster darf
      // nie geschnitten werden (Standbild/Stretch ueber Figur) -
      // stattdessen Retry mit Cache-Buster statt dauerhaft leer.
      if(w!==atlasFor(id).cell*8||h!==atlasFor(id).cell*atlasFor(id).rows){retry();return;}
      const d=downscaleAtlasCanvas(e.img,atlasFor(id).cell,atlasFor(id).rows);
      e.img=d.img; e.cell=d.cell; e.ok=true; e.bad=false;
      for(const cb of [..._atlasListeners])try{cb(id);}catch{} };
     e.img.onerror=()=>retry();
     e.img.src=atlasFor(id).src+(e.retries?`&retry=${e.retries}`:''); };
    const retry=()=>{ e.bad=true; if(e.retries>=4||e.retryTimer)return;
      e.retries++; const delay=400*e.retries;
      e.retryTimer=setTimeout(()=>{e.retryTimer=null;
        e.img=new Image(); load();},delay); };
    load(); _atlasImgs.set(id,e);}
  return e.ok?e.img:null; }
// Effektive (ggf. heruntergerechnete) Zellgroesse im Cache.
export function atlasCellFor(id){
  const e=_atlasImgs.get(id);
  return e&&e.ok?e.cell:atlasFor(id).cell; }
export const LEON_MOVE_AUDIT=Object.freeze(Object.fromEntries(
 ['jab','uppercut','jab2','jab3','ftilt','dash','upswing','upwhirl','sidewhirl','slide','dair','charge','missile','screw','bomb','grab'].map(k=>[k,Object.freeze({anim:k==='jab'?'neutralkick':k==='missile'?'rocket':k,bodyOnly:true,phaseDriven:true,leadInFrame1:true,followThrough:true})])));

// Hitbox = Modell (Audit A, P0): EINE gemessene Inhaltsbox
// pro Charakter (Alpha>128 der Render-Datei, Leon: Atlas-
// Idle-Envelope) ist Quelle fuer Draw-Groesse UND Hurtbox
// (playerBodyBox in basic.js). Leon ist NICHT mehr 116 breit
// leer (Idle-Inhalt 47,1x106,9 in der 116er-Zelle), die
// anderen 18 sind auf ihrer sichtbaren Breite treffbar
// (50,6-69,2 statt Physik 36). Terrain-Kapsel bleibt 36x96
// (Movement), Hurtbox folgt dem sichtbaren Modell.
// content=[x0,y0,x1,y1] in Quellpixeln (Hoehe immer 640),
// imgW=Quellbreite. drawH fest 116 (Leon-Regel: nicht kleiner).
export const MODEL_BOX_SPEC=Object.freeze({drawH:116,duckH:54,
  duckTop:42,physicsH:96,source:'alpha>128 measured'});
const _mb=(imgW,x0,y0,x1,y1)=>Object.freeze({imgW,
  content:Object.freeze([x0,y0,x1,y1])});
export const CHAR_MODEL_BOX=Object.freeze({
  leon:_mb(640,190,37,450,627), // Atlas-Idle-Envelope (Zelle)
  mori:_mb(367,42,1,351,622), can:_mb(308,1,1,307,625),
  marek:_mb(372,41,1,320,622), bollec:_mb(281,1,1,280,639),
  eduard:_mb(368,14,1,343,628), astronaut:_mb(371,33,1,319,622),
  ninja:_mb(384,0,1,364,639), cowboy:_mb(371,33,1,371,633),
  waldlaeuferin:_mb(360,0,21,360,623), piratin:_mb(371,0,1,371,622),
  ritter:_mb(382,0,1,382,639), roboter:_mb(383,33,1,376,621),
  magierin:_mb(366,44,1,366,622), samurai:_mb(363,16,1,361,622),
  wikingerin:_mb(363,7,1,363,622), detektiv:_mb(360,0,23,360,622),
  rennfahrerin:_mb(374,28,1,371,624), cyberpunk:_mb(368,49,1,368,627),
});
// Leon je AnimState: gemessene Inhalts-Envelope der Sequenz
// (Breite,Hoehe bei drawH 116). Angriffsglied ist Teil des
// Modells und damit treffbar; Ball/Screw/Dodge laufen ueber
// ihre eigenen Formen (Fussball r20/Hit 24, Y-Spin-Skala).
export const LEON_STATE_BOX=Object.freeze(Object.fromEntries(
  Object.entries({idle:[47.1,106.9],run:[109.7,109.2],sprint:[109.7,91.1],
    jump:[64.3,106.9],fall:[63.4,106.9],ball:[106.9,103.7],wall:[63.1,106.9],
    land:[74.7,106.9],duck:[97.5,106.9],shield:[61.4,106.9],dodge:[106.9,106.9],
    hurt:[78.5,106.9],charge:[56.5,100],fire:[56.5,100],rocket:[50.6,100.8],
    bomb:[55.6,106.9],launch:[102.6,106.9],dizzy:[68,106.9],ko:[102.6,106.9],
    victory:[44,106.9],drink:[55.8,106.9],eat:[55.8,106.9],ladder:[59.3,106.9],
    edge:[66.7,100],respawn:[36.2,106.9],ftilt:[55.8,99.3],dash:[66.9,106.9],
    jab2:[56.5,100],jab3:[56.5,100.4],uppercut:[62,101],upswing:[48,100.4],
    upwhirl:[45.1,106.6],sidewhirl:[45.1,106.6],dair:[55.6,106.9],
    screw:[106.9,106.9],grab:[66.7,101],neutralkick:[45.1,106.6],
    pound:[55.6,106.9],slide:[79.4,106.9]})
    .map(([k,v])=>[k,Object.freeze(v)])));
// online-179: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (1 Eintrag geaendert: Rennfahrerin
// Neutralkick 79,8x104,2 -> 89,7x108,8; Ball/Screw
// Spezialform unveraendert, Ladder=Run).
// online-180: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (7 Eintraege
// geaendert: Bollec Pound 76,6x103,3 -> 82,9x103,3; Bollec Duck 73x89,3 -> 76,6x89,3; Ninja Neutralkick 90,2x111,5 -> 85,2x111,5; Rennfahrerin Neutralkick 89,7x108,8 -> 93,3x108,8; Cyberpunk Ftilt 87,9x111,5 -> 88,4x111,5; Cyberpunk Run 85,2x110,1 -> 97,9x110,1; Cyberpunk Ladder 85,2x110,1 -> 97,9x110,1; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-181: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (5 Eintrag/Eintraege
// geaendert: Ninja Pound 92,4x111 -> 109,7x111; Roboter Ftilt 81,6x111 -> 109,7x111; Cyberpunk Run 97,9x110,1 -> 97,9x111,5; Cyberpunk Grab 87,9x110,1 -> 91,5x110,1; Cyberpunk Ladder 97,9x110,1 -> 97,9x111,5; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-182: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (1 Eintrag/Eintraege
// geaendert: Rennfahrerin Ftilt 83,8x111,5 -> 90,2x111,5; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-183: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (3 Eintrag/Eintraege
// geaendert: Detektiv Pound 75,2x110,6 -> 94,7x110,6; Rennfahrerin Fall 79,8x103,8 -> 79,8x109,2; Cyberpunk Sprint 98,3x105,1 -> 98,3x103,8; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-184: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (4 Eintrag/Eintraege
// geaendert: Bollec Neutralkick 84,7x105,6 -> 91,1x105,6; Astronaut Neutralkick 82,5x104,7 -> 97x111,5; Astronaut Duck 70,2x86,1 -> 87,5x86,1; Ninja Uppercut 92x111 -> 92x111,5; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-199: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States neu gemessen (4 Eintrag/Eintraege
// geaendert: Can Dodge 81,1x104,2 -> 79,3x104,2; Bollec Slide 77x103,3 -> 85,6x103,3; Bollec Dodge 73x103,3 -> 68,9x103,3; Cyberpunk Duck 79,3x106,5 -> 91,1x106,5; Ball/Screw Spezialform
// unveraendert, Ladder=Run).
// online-172: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States aus den 172-Sequenzen neu gemessen
// (Ball/Screw Spezialform unveraendert, Ladder=Run).
// online-171: CHAR_STATE_BOX Envelope aller 16-Schritt-
// States aus den 16-Schritt-Sequenzen neu gemessen
// (204 Eintraege geaendert, Ball/Screw Spezialform
// unveraendert, Ladder=Run). Kontinuitaet wie unten.
// online-170: CHAR_STATE_BOX Envelope aller 12-Schritt-
// States (Angriffe/Bewegung/Rest) neu gemessen;
// Kontinuitaet: Helm/Koerperteile bleiben gleich, nur
// Position/Animation aendert sich (eigene Atlas-Posen
// desselben Charakters, generierte Posen im selben
// Design). Angriffs-
// States (Ftilt/Uppercut/Upswing/Neutralkick/Charge)
// aus den 12-Schritt-Sequenzen neu gemessen;
// online-169: Envelope der Move- und
// Rest-States (Idle/Duck/Shield/Victory/Drink/Hurt/
// Ladder/Wall/Slide) aus den 9-Schritt-Sequenzen neu
// gemessen; online-168: Envelope der 8 Move-States
// (Run/Sprint/Jump/Fall/Pound/Grab/Slide/Dodge) aus den
// 9-Schritt-Sequenzen neu gemessen (max Frame-w/h, cx der
// breitesten Pose, min bottomGap, Alpha>128, drawH 116);
// Spezialformen (Ball/Whirl/Screw) unveraendert. Basis
// online-130: gemessene CHAR_STATE_BOX aller 19 (Alpha>128,
// Envelope je AnimState aus dem Atlas, [w,h,cxOff,bottomGap]
// bei drawH 116) + HAND_ANCHOR (Greifhand aus Grab-Frames,
// [dx,dy] ab Koerpermitte/Fussanker). Abgeschnittene Zellen
// (Inhalt an Zellkante: Astronaut 33, Marek 30, Piratin 13,
// Waldlaeuferin 11, Bollec 10, Magierin 5, Roboter 4,
// Samurai 3, Cowboy 2) um 8% um Fussanker eingepasst, kein
// Cut/Bleed mehr; Messung danach.
export const CHAR_STATE_ORDER=Object.freeze(["idle", "run", "sprint", "jump", "fall", "ball", "wall", "land", "duck", "shield", "dodge", "hurt", "slide", "pound", "grab", "charge", "fire", "rocket", "bomb", "launch", "dizzy", "ko", "victory", "drink", "eat", "ladder", "edge", "respawn", "ftilt", "dash", "jab2", "jab3", "uppercut", "upswing", "upwhirl", "sidewhirl", "dair", "screw", "neutralkick"]);
export const CHAR_STATE_BOX=Object.freeze({
 astronaut:Object.freeze([[50.8, 104.7, 0, 4.5], [85.2, 111.5, 0, 1.8], [105.1, 104.2, 0, 4.5], [70.7, 111.5, -0.5, 1.8], [70.7, 111.5, -0.5, 1.8], [110.0, 90.0, 0, 4.2], [54.8, 111.0, -0.2, 2.3], [59.2, 84.7, 0, 4.2], [87.5, 86.1, 0.2, 4.5], [53.0, 104.7, 0.2, 4.5], [70.7, 103.8, 0, 4.5], [109.7, 104.7, 0, 4.1], [71.1, 103.8, -0.2, 4.5], [70.2, 106.5, -0.2, 4.5], [105.1, 108.3, 0, 4.5], [75.7, 110.6, -0.2, 2.7], [69.3, 104.7, 0, 4.2], [69.3, 104.7, 0, 4.2], [110.0, 103.3, 0, 4.2], [110.0, 81.6, 0, 4.2], [110.0, 94.2, 0, 4.2], [110.0, 81.6, 0, 4.2], [53.0, 104.7, 0.2, 4.5], [53.0, 104.7, 0.2, 4.5], [59.2, 103.9, 0, 4.2], [85.2, 111.5, 0, 1.8], [110.0, 106.9, 0, 4.2], [42.9, 107.5, -0.2, 4.2], [92.4, 110.6, -0.2, 2.7], [92.4, 105.1, -0.1, 4.2], [69.3, 104.5, 0, 4.2], [76.6, 105.1, 0, 4.2], [75.7, 110.6, -0.2, 2.7], [76.6, 110.6, -0.2, 2.7], [110.0, 104.7, -0.2, 4.2], [110.0, 104.7, -0.2, 4.2], [110.0, 104.7, 0, 4.2], [110.0, 90.0, -0.2, 4.2], [97.0, 111.5, 0, 4.5]]),
 bollec:Object.freeze([[43.5, 106.0, 0, 4.5], [84.7, 110.6, 0, 2.7], [105.1, 104.2, 0.2, 4.5], [85.6, 110.6, -0.2, 2.7], [74.3, 110.6, 0, 2.7], [108.8, 90.0, -0.1, 4.2], [59.4, 110.6, 0.2, 2.7], [84.0, 82.2, -0.2, 4.2], [76.6, 89.3, 0.2, 4.5], [44.9, 106.0, 0.2, 4.5], [68.9, 103.3, 0, 4.5], [109.7, 105.1, 0, 4.1], [85.6, 103.3, 0.2, 4.5], [82.9, 103.3, -0.2, 4.5], [105.1, 105.6, 0, 4.5], [77.0, 108.8, 0, 4.5], [89.4, 105.1, -0.1, 4.2], [88.8, 105.1, 0, 4.2], [110.0, 103.3, -0.2, 4.2], [110.0, 81.0, -0.1, 4.2], [110.0, 82.9, 0, 4.2], [110.0, 81.0, -0.1, 4.2], [43.5, 106.0, 0, 4.5], [43.5, 106.0, 0, 4.5], [36.7, 106.0, 0.2, 4.2], [84.7, 110.6, 0, 2.7], [110.0, 103.3, -0.2, 4.2], [38.7, 106.9, 0, 4.2], [98.3, 110.6, -0.2, 2.7], [98.3, 106.5, 0, 4.2], [89.4, 103.9, -0.1, 4.2], [82.8, 106.5, 0, 4.2], [80.7, 111.5, 0, 1.8], [77.0, 111.5, 0, 1.8], [108.8, 105.1, -0.2, 4.2], [108.8, 105.1, -0.2, 4.2], [110.0, 105.1, -0.2, 4.2], [108.8, 90.0, -0.1, 4.2], [93.8, 105.6, 0.2, 4.5]]),
 can:Object.freeze([[52.6, 109.2, 0.5, 4.5], [94.7, 106.9, 0.2, 4.1], [107.8, 104.2, 0, 4.1], [107.8, 106.9, 0, 4.1], [107.8, 106.9, 0, 4.1], [110.0, 90.0, -0.1, 4.2], [94.7, 109.2, 0.2, 4.1], [77.9, 80.4, 0.2, 4.2], [81.1, 102.0, 0.2, 4.5], [59.4, 108.8, 0.2, 4.5], [79.3, 104.2, -0.2, 4.5], [99.7, 109.2, 0, 4.1], [110.6, 103.3, 0, 4.5], [83.8, 104.2, -0.2, 4.1], [105.1, 109.2, 0, 4.5], [87.5, 109.2, 0.2, 4.1], [87.6, 109.2, 0, 4.2], [110.0, 109.2, 0, 4.2], [110.0, 102.0, 0, 4.2], [110.0, 77.9, 0, 4.2], [99.1, 96.5, 0, 4.2], [110.0, 77.9, 0, 4.2], [59.4, 109.2, 0.2, 4.5], [52.6, 109.2, 0.5, 4.5], [60.4, 110.0, -0.2, 4.2], [94.7, 106.9, 0.2, 4.1], [100.3, 103.8, -0.2, 4.2], [48.9, 109.2, 0.3, 4.2], [98.3, 110.6, 0, 2.7], [98.3, 109.2, 0, 4.2], [87.6, 103.8, 0, 4.2], [87.0, 106.9, 0, 4.2], [92.4, 111.5, 0, 1.8], [87.0, 111.5, 0, 1.8], [110.0, 109.2, 0, 4.2], [110.0, 109.2, 0, 4.2], [110.0, 109.2, 0, 4.2], [110.0, 90.0, -0.1, 4.2], [94.7, 109.2, 0.2, 4.1]]),
 cowboy:Object.freeze([[57.1, 110.1, 0, 4.5], [95.6, 111.5, 0.2, 1.8], [97.0, 110.1, 0, 4.5], [83.4, 111.5, 0, 1.8], [79.3, 111.5, 0.2, 1.8], [110.0, 90.0, 0.1, 4.2], [65.2, 111.5, -0.5, 1.8], [95.5, 79.8, -0.2, 4.2], [86.5, 80.7, -0.2, 4.1], [70.2, 98.8, 0.2, 4.5], [78.8, 106.0, 0, 4.5], [74.3, 111.5, 0, 1.8], [109.7, 79.8, 0, 4.1], [78.8, 106.0, 0, 4.5], [105.1, 106.0, 0.2, 4.5], [82.0, 111.5, -0.2, 1.8], [82.8, 105.6, 0.1, 4.2], [82.8, 105.6, 0.2, 4.2], [110.0, 103.8, 0, 4.2], [110.0, 106.9, 0, 4.2], [74.3, 102.4, -0.2, 4.2], [110.0, 106.9, 0, 4.2], [57.1, 110.1, 0, 4.5], [57.1, 110.1, 0, 4.5], [64.0, 103.9, 0, 4.2], [95.6, 111.5, 0.2, 1.8], [77.9, 102.1, 0.2, 4.2], [54.4, 106.9, 0, 4.2], [81.6, 111.0, 0, 2.3], [96.7, 111.0, 0, 4.2], [82.8, 105.6, 0.1, 4.2], [81.6, 111.0, -0.1, 4.2], [90.2, 111.5, -0.2, 1.8], [73.0, 111.5, -0.2, 1.8], [110.0, 103.8, 0.2, 4.2], [110.0, 103.8, 0.2, 4.2], [110.0, 103.8, 0, 4.2], [110.0, 90.0, 0.1, 4.2], [104.2, 111.5, 0, 1.8]]),
 cyberpunk:Object.freeze([[53.9, 110.1, -0.2, 3.2], [97.9, 111.5, 0, 3.2], [105.1, 103.8, 0.2, 4.5], [79.3, 106.9, -0.2, 4.5], [79.8, 105.1, -0.5, 4.5], [70.7, 90.6, -0.4, 4.2], [70.2, 107.8, -0.2, 4.5], [46.2, 86.1, -0.2, 4.2], [91.1, 106.5, 0.2, 4.5], [53.9, 110.1, -0.2, 3.2], [94.2, 110.1, 0, 3.2], [94.2, 107.4, 0, 4.5], [107.8, 110.1, 0, 3.2], [94.2, 110.1, 0, 3.2], [105.1, 110.1, 0, 3.2], [87.9, 110.1, 0, 3.2], [79.3, 110.1, -0.2, 4.2], [79.3, 110.1, 0, 4.2], [82.2, 102.9, 0, 4.2], [110.0, 85.8, 0.1, 4.2], [101.5, 98.8, 0.2, 4.2], [110.0, 85.8, 0.1, 4.2], [53.9, 110.1, -0.2, 3.2], [53.9, 110.1, -0.2, 3.2], [48.0, 105.1, -0.2, 4.2], [97.9, 111.5, 0, 3.2], [88.2, 102.1, -0.2, 4.2], [42.6, 107.4, -0.2, 4.2], [100.6, 111.5, -0.2, 1.8], [100.6, 107.4, 0.2, 4.2], [79.3, 110.1, -0.2, 4.2], [77.9, 107.4, 0, 4.2], [70.7, 111.5, -0.2, 1.8], [71.6, 110.1, 0, 3.2], [40.8, 107.4, -0.2, 4.2], [40.8, 107.4, -0.2, 4.2], [82.2, 107.4, 0, 4.2], [94.2, 107.4, -0.3, 4.2], [97.9, 110.1, -0.2, 3.2]]),
 detektiv:Object.freeze([[67.1, 104.2, 0, 4.5], [94.7, 103.8, 0, 4.5], [101.5, 103.8, -0.5, 4.5], [85.2, 103.8, 0, 4.5], [87.0, 103.8, -0.5, 4.5], [76.6, 90.2, -0.2, 4.2], [63.0, 107.8, -0.2, 4.5], [60.3, 82.9, -0.5, 4.2], [84.3, 90.2, 0, 4.1], [73.4, 104.2, 0, 4.5], [76.6, 103.8, -0.2, 4.1], [78.4, 103.3, -0.2, 4.1], [109.7, 100.6, 0, 4.1], [94.7, 110.6, 0.2, 2.7], [105.1, 109.2, -0.2, 4.5], [78.8, 109.2, 0, 4.5], [87.6, 103.9, 0.1, 4.2], [90.0, 103.3, 0.1, 4.2], [110.0, 110.6, 0, 4.2], [110.0, 90.0, 0, 4.2], [93.0, 94.2, 0, 4.2], [110.0, 90.0, 0, 4.2], [60.7, 107.8, 0, 4.5], [60.7, 104.2, 0, 4.5], [53.5, 104.2, -0.2, 4.2], [94.7, 103.8, 0, 4.5], [110.0, 102.1, -0.2, 4.2], [46.2, 103.3, -0.2, 4.2], [105.1, 111.5, 0, 1.8], [110.0, 111.0, 0, 4.2], [87.6, 103.9, 0.1, 4.2], [85.8, 111.0, 0, 4.2], [88.8, 111.5, 0, 1.8], [84.3, 111.5, 0, 1.8], [41.7, 103.3, -0.2, 4.2], [41.7, 103.3, -0.2, 4.2], [110.0, 110.6, 0, 4.2], [76.6, 100.6, -0.2, 4.2], [102.4, 104.7, 4.1, 4.5]]),
 eduard:Object.freeze([[59.8, 109.2, -0.5, 4.5], [78.4, 106.5, -0.2, 4.5], [100.1, 106.5, -0.2, 4.5], [78.4, 106.5, -0.2, 4.5], [78.4, 106.5, -0.2, 4.5], [106.9, 90.0, 0, 4.2], [67.5, 109.2, -0.2, 4.5], [67.1, 79.8, -0.2, 4.2], [77.5, 108.3, 0.2, 4.5], [78.4, 107.4, -0.2, 4.5], [78.8, 108.3, 0, 4.5], [71.1, 108.3, -0.2, 4.5], [88.4, 108.3, -0.2, 4.5], [78.8, 108.3, 0, 4.5], [105.1, 106.9, -0.2, 4.5], [82.0, 107.4, -0.2, 4.5], [82.8, 108.1, 0, 4.2], [80.4, 108.1, 0, 4.2], [89.4, 98.8, 0, 4.2], [110.0, 91.2, 0, 4.2], [110.0, 102.9, 0, 4.2], [110.0, 91.2, 0, 4.2], [59.8, 109.2, -0.5, 4.5], [68.0, 109.2, 0.5, 4.5], [56.2, 103.3, 0, 4.2], [78.4, 106.5, -0.2, 4.5], [106.9, 102.9, 0, 4.2], [50.8, 107.4, 0, 4.2], [97.0, 107.4, 0, 4.5], [97.0, 107.5, 0, 4.2], [82.8, 108.1, 0, 4.2], [93.6, 108.1, 0, 4.2], [82.0, 111.5, -0.2, 4.5], [71.1, 111.5, -0.2, 1.8], [110.0, 107.4, 0, 4.2], [110.0, 107.4, 0, 4.2], [89.4, 107.4, 0, 4.2], [94.9, 90.0, 0, 4.2], [96.5, 107.4, -0.2, 4.1]]),
 leon:Object.freeze([[55.3, 107.4, -0.5, 4.1], [78.4, 102.0, 0.7, 4.5], [84.7, 92.0, 2, 4.5], [82.0, 103.3, -0.2, 4.5], [78.8, 109.2, 0, 4.5], [100.6, 95.2, 0, 4.1], [72.5, 107.4, 0, 4.1], [64.3, 80.2, 0, 4.1], [72.0, 101.0, -0.2, 4.5], [73.0, 107.4, 0.2, 4.1], [75.2, 104.2, 0, 4.5], [87.5, 104.2, 0.2, 4.5], [72.0, 103.8, -0.2, 4.5], [75.2, 111.0, 0, 2.3], [110.6, 104.2, 0, 4.5], [78.8, 104.2, 0, 4.5], [78.8, 106.9, 0.1, 4.1], [78.8, 106.9, 0.1, 4.1], [82.0, 111.0, 0, 4.1], [86.5, 90.2, -0.1, 4.1], [76.6, 94.2, 0, 4.1], [86.5, 90.2, -0.1, 4.1], [57.5, 107.4, -0.2, 4.1], [57.5, 107.4, -0.2, 4.1], [47.6, 106.5, 0.2, 4.1], [109.7, 109.2, 0, 4.5], [72.0, 102.0, -0.2, 4.1], [36.2, 106.9, -0.1, 4.1], [92.4, 107.8, -0.2, 4.5], [92.4, 107.8, 0.2, 4.1], [78.8, 106.9, 0.1, 4.1], [89.3, 103.8, 0.1, 4.1], [87.0, 111.0, 0.2, 2.3], [103.3, 111.5, -0.2, 1.8], [100.6, 104.2, 0, 4.1], [100.6, 104.2, 0, 4.1], [108.8, 111.0, 0, 4.1], [100.6, 95.2, 0, 4.1], [110.6, 104.2, -0.5, 4.5]]),
 magierin:Object.freeze([[68.0, 106.9, 1.8, 4.5], [81.1, 106.5, 0.2, 4.5], [98.8, 104.2, 1.1, 4.5], [80.2, 106.9, -0.2, 4.5], [81.1, 106.9, 0.2, 4.5], [68.3, 72.0, 0, 16.3], [75.2, 106.9, 0, 4.5], [93.0, 95.5, -0.1, 4.2], [111.5, 95.6, 0, 4.1], [68.0, 106.9, 1.8, 4.5], [93.8, 103.8, -0.2, 4.1], [84.7, 106.9, -0.2, 4.5], [111.5, 95.6, 0, 4.1], [82.5, 103.8, 0, 4.5], [102.0, 104.7, 0.9, 4.5], [75.2, 106.0, 0, 4.5], [81.6, 104.7, -0.4, 4.2], [98.5, 110.0, -0.4, 2.4], [84.0, 103.8, -0.1, 4.2], [88.2, 93.8, -0.3, 16.9], [90.0, 91.5, 0, 4.2], [88.2, 93.8, -0.3, 16.9], [68.0, 106.9, 1.8, 4.5], [68.4, 106.9, 0.7, 4.5], [44.4, 104.5, -0.6, 4.2], [81.1, 106.5, 0.2, 4.5], [106.9, 99.7, -0.3, 4.2], [51.2, 106.3, -1.9, 4.2], [105.1, 107.4, -0.2, 4.5], [110.0, 104.7, -0.3, 4.2], [81.6, 102.9, -0.4, 4.2], [77.5, 103.3, -0.3, 4.2], [87.9, 111.0, -0.2, 2.3], [82.9, 107.4, -0.2, 4.5], [68.3, 104.7, 0, 16.3], [68.3, 104.7, 0, 16.3], [84.0, 104.7, -0.1, 4.2], [68.3, 85.2, 0, 16.3], [102.9, 104.7, 0.7, 4.5]]),
 marek:Object.freeze([[51.2, 111.5, -0.2, 1.8], [89.3, 105.6, 0, 4.1], [107.4, 105.6, -0.2, 4.1], [73.4, 105.6, 0, 4.1], [73.4, 105.6, 0, 4.1], [105.1, 90.0, -0.1, 4.2], [53.5, 109.2, 0, 4.5], [79.1, 83.8, 0, 4.2], [68.4, 83.8, -0.2, 4.5], [53.5, 109.2, 0, 4.5], [68.4, 104.2, -0.2, 4.5], [78.8, 109.2, 0, 4.5], [83.8, 104.2, 0.2, 4.5], [76.6, 104.2, -0.7, 4.5], [105.1, 109.2, -0.2, 4.5], [72.5, 111.5, -0.5, 1.8], [81.0, 109.2, 0, 4.2], [72.5, 109.2, 0, 4.2], [100.3, 102.9, -0.1, 4.2], [110.0, 90.0, 0, 4.2], [84.6, 100.6, -0.2, 4.2], [110.0, 90.0, 0, 4.2], [53.5, 111.5, 0, 1.8], [51.2, 111.5, -0.2, 1.8], [51.4, 105.1, 0.2, 4.2], [89.3, 105.6, 0, 4.1], [91.8, 102.1, 0, 4.2], [55.0, 110.0, -0.2, 4.2], [91.5, 111.5, 0, 1.8], [102.7, 109.2, -0.2, 4.2], [81.0, 103.9, 0, 4.2], [80.7, 104.5, -0.1, 4.2], [86.1, 110.6, -0.2, 2.7], [80.7, 111.5, 0, 1.8], [105.1, 109.2, 0, 4.2], [105.1, 109.2, 0, 4.2], [100.3, 109.2, -0.1, 4.2], [92.4, 90.0, 0, 4.2], [101.5, 109.2, 0, 4.5]]),
 mori:Object.freeze([[45.8, 107.8, -0.2, 4.5], [86.1, 111.5, -0.5, 1.8], [103.8, 111.5, -0.5, 1.8], [86.1, 111.5, -0.5, 1.8], [86.1, 111.5, -0.5, 1.8], [110.0, 90.0, 0, 4.2], [64.8, 111.5, 0.2, 1.8], [58.6, 79.8, 0.3, 4.2], [82.9, 85.2, -0.2, 4.5], [45.8, 107.8, -0.2, 4.5], [81.6, 103.3, -0.5, 4.1], [95.2, 111.5, 0, 1.8], [90.6, 103.3, 0, 4.5], [74.3, 103.3, 0, 4.5], [105.1, 104.2, -0.2, 4.1], [80.7, 105.6, -0.5, 4.5], [80.7, 104.5, 0, 4.2], [81.6, 104.5, -0.1, 4.2], [110.0, 103.3, -0.2, 4.2], [110.0, 103.3, 0, 4.2], [95.2, 101.5, 0, 4.2], [110.0, 103.3, 0, 4.2], [45.8, 107.8, -0.2, 4.5], [45.8, 107.8, -0.2, 4.5], [47.1, 104.5, 0, 4.2], [86.1, 111.5, -0.5, 1.8], [100.3, 102.1, -0.2, 4.2], [41.7, 106.3, 0.3, 4.2], [93.3, 111.0, 0.2, 2.3], [93.3, 104.7, 0, 4.2], [80.7, 104.5, 0, 4.2], [94.2, 104.7, 0, 4.2], [77.5, 111.0, 0.2, 2.3], [80.7, 111.0, -0.5, 2.3], [110.0, 104.2, 0, 4.2], [110.0, 104.2, 0, 4.2], [110.0, 104.2, -0.2, 4.2], [110.0, 90.0, 0, 4.2], [94.7, 104.7, -0.5, 4.5]]),
 ninja:Object.freeze([[56.2, 106.5, -0.5, 4.5], [87.0, 110.6, 0, 2.7], [94.2, 110.6, 0, 2.7], [87.0, 107.8, 0, 4.5], [81.1, 110.6, -0.2, 2.7], [102.1, 90.0, 0.2, 4.2], [62.5, 107.8, 0, 4.5], [66.5, 79.8, 0, 4.2], [83.8, 97.0, -0.2, 4.5], [56.2, 106.5, -0.5, 4.5], [83.8, 103.8, -0.2, 4.5], [65.7, 107.8, -0.2, 4.5], [82.9, 107.8, -0.2, 4.5], [109.7, 111.0, 0, 2.3], [105.1, 104.2, 0, 4.1], [82.5, 111.5, 0, 1.8], [96.7, 104.7, 0, 4.2], [82.5, 107.5, 0.1, 4.2], [92.4, 111.0, 0, 4.2], [110.0, 94.9, 0.1, 4.2], [89.4, 107.8, -0.2, 4.2], [110.0, 94.9, 0.1, 4.2], [56.2, 106.5, -0.5, 4.5], [56.2, 106.5, -0.5, 4.5], [50.8, 106.5, 0, 4.2], [87.0, 110.6, 0, 2.7], [93.3, 97.9, -0.2, 4.2], [42.3, 106.9, 0, 4.2], [94.2, 111.5, 0, 1.8], [94.2, 111.5, 0.1, 4.2], [96.7, 103.3, 0, 4.2], [97.3, 111.5, 0.2, 4.2], [92.0, 111.5, -0.7, 2.3], [94.2, 111.5, 0, 1.8], [102.1, 104.7, 0, 4.2], [102.1, 104.7, 0, 4.2], [92.4, 111.0, 0, 4.2], [102.1, 93.0, 0, 4.2], [99.7, 111.5, 0, 1.8]]),
 piratin:Object.freeze([[52.1, 104.2, -0.2, 4.5], [98.3, 108.3, -0.2, 4.1], [98.3, 108.3, -0.2, 4.1], [98.3, 108.3, -0.2, 4.1], [81.1, 106.0, 0.2, 4.5], [110.0, 86.4, 0, 4.2], [80.7, 108.3, 0, 4.5], [110.0, 74.9, -0.2, 4.2], [100.6, 87.9, 0, 4.1], [75.2, 104.2, 0, 4.5], [90.2, 104.2, -0.2, 4.5], [100.6, 111.5, 0, 1.8], [109.7, 83.8, 0, 4.1], [100.6, 110.6, 0, 2.7], [105.1, 104.7, -0.2, 4.5], [94.7, 104.7, -0.2, 4.5], [110.0, 103.8, 0, 4.2], [110.0, 107.5, 0, 4.2], [110.0, 110.6, -0.1, 4.2], [110.0, 94.9, -0.1, 4.2], [103.9, 111.5, 0, 4.2], [110.0, 94.9, -0.1, 4.2], [57.1, 106.9, 0.5, 4.5], [52.1, 104.2, -0.2, 4.5], [53.8, 104.5, 0.3, 4.2], [98.3, 108.3, -0.2, 4.1], [110.0, 98.8, 0, 4.2], [48.3, 110.0, 0, 4.2], [105.1, 104.7, 0.2, 4.5], [110.0, 106.9, 0, 4.2], [110.0, 102.1, 0, 4.2], [110.0, 106.9, 0, 4.2], [94.7, 111.0, -0.2, 2.3], [94.7, 111.5, -0.2, 1.8], [110.0, 103.8, -0.1, 4.2], [110.0, 103.8, -0.1, 4.2], [110.0, 110.6, -0.1, 4.2], [110.0, 90.0, 0, 4.2], [102.9, 104.7, 0.2, 4.5]]),
 rennfahrerin:Object.freeze([[50.8, 106.5, -0.5, 4.5], [79.8, 103.8, 0, 4.5], [92.4, 103.8, -0.2, 4.5], [79.8, 103.8, 0, 4.5], [79.8, 109.2, 0, 4.5], [77.5, 92.4, -0.4, 4.2], [51.2, 105.6, -0.2, 4.5], [51.2, 87.0, -0.4, 4.2], [93.8, 92.4, -0.2, 4.1], [51.2, 104.7, -0.2, 4.5], [93.8, 103.8, -0.2, 4.1], [87.5, 103.8, 0.2, 4.1], [109.7, 100.1, 0, 4.1], [93.8, 103.8, -0.2, 4.1], [105.1, 111.0, 0, 2.3], [71.1, 105.1, -0.2, 4.5], [85.8, 103.8, 0, 4.2], [106.3, 105.7, -0.1, 4.2], [108.8, 102.4, 0, 4.2], [110.0, 87.5, 0, 4.2], [77.9, 94.2, 0, 4.2], [110.0, 87.5, 0, 4.2], [56.2, 107.8, 0, 4.5], [50.3, 106.5, -0.2, 4.5], [47.6, 105.6, -0.4, 4.2], [79.8, 103.8, 0, 4.5], [110.0, 103.3, 0, 4.2], [41.2, 103.8, -0.4, 4.2], [102.4, 111.5, -0.2, 1.8], [109.4, 111.5, -0.1, 4.2], [85.8, 103.8, 0, 4.2], [83.8, 111.5, 0, 4.2], [81.1, 111.5, -0.2, 1.8], [80.2, 111.0, -0.2, 2.3], [41.2, 103.8, -0.5, 4.2], [41.2, 103.8, -0.5, 4.2], [108.8, 103.8, 0, 4.2], [93.8, 100.1, -0.3, 4.2], [97.0, 108.8, 0, 4.5]]),
 ritter:Object.freeze([[70.7, 105.6, -0.5, 4.5], [98.3, 110.6, 0.2, 2.7], [98.3, 106.0, 0.2, 4.5], [81.6, 110.6, -0.5, 2.7], [98.3, 107.8, 0.2, 4.5], [110.0, 90.0, 0, 4.2], [73.4, 108.8, 0, 4.5], [68.3, 79.8, 0.3, 4.2], [109.7, 102.9, 0, 4.1], [80.2, 105.6, -0.2, 4.5], [82.5, 104.7, 0, 4.5], [92.9, 110.6, -0.2, 2.7], [109.7, 98.8, 0, 4.1], [87.0, 106.9, 0, 4.5], [105.1, 104.7, -0.5, 4.5], [81.6, 104.7, 0, 4.5], [110.0, 104.7, 0, 4.2], [110.0, 108.1, 0.1, 4.2], [110.0, 106.9, 0, 4.2], [110.0, 93.0, -0.1, 4.2], [78.5, 102.0, -0.2, 4.2], [110.0, 93.0, -0.1, 4.2], [76.6, 108.8, -0.2, 4.5], [76.6, 108.8, -0.2, 4.5], [61.2, 102.7, -0.2, 4.2], [98.3, 110.6, 0.2, 2.7], [103.3, 102.1, -0.3, 4.2], [60.4, 105.7, -0.2, 4.2], [105.1, 110.6, -0.2, 2.7], [110.0, 110.6, 0, 4.2], [110.0, 103.3, 0, 4.2], [110.0, 110.6, -0.1, 4.2], [68.4, 111.5, -0.2, 1.8], [92.4, 111.0, -0.5, 2.3], [110.0, 104.7, 0, 4.2], [110.0, 104.7, 0, 4.2], [110.0, 106.9, 0, 4.2], [93.0, 90.0, 0, 4.2], [88.4, 104.7, 0, 4.5]]),
 roboter:Object.freeze([[70.7, 111.5, 0, 1.8], [89.7, 106.9, -0.2, 4.5], [109.7, 106.5, 0, 4.5], [91.5, 106.5, 0, 4.5], [76.6, 106.9, -0.2, 4.5], [110.0, 77.3, -0.2, 4.2], [66.2, 111.5, 0, 1.8], [48.0, 106.9, -0.2, 4.2], [74.3, 106.9, 0, 4.5], [71.1, 111.5, -0.2, 1.8], [101.0, 103.8, -0.2, 4.5], [87.9, 111.0, 0, 2.3], [74.8, 106.9, -0.2, 4.5], [81.6, 103.8, 0, 4.5], [105.1, 111.5, 0.2, 1.8], [71.6, 111.0, 0, 2.3], [73.1, 111.0, 0.1, 4.2], [94.9, 111.0, 0, 4.2], [105.7, 90.6, 0, 4.2], [110.0, 71.1, 0, 4.2], [77.9, 100.6, 0.2, 4.2], [110.0, 71.1, 0, 4.2], [61.6, 111.5, -0.5, 1.8], [60.7, 111.5, 0, 1.8], [54.4, 107.4, 0.2, 4.2], [89.7, 106.9, -0.2, 4.5], [110.0, 102.1, 0, 4.2], [41.1, 111.0, 0, 4.2], [109.7, 111.0, 0, 2.3], [109.4, 111.0, 0.2, 4.2], [73.1, 105.1, 0.1, 4.2], [82.2, 108.1, 0, 4.2], [81.6, 111.5, 0, 1.8], [71.6, 111.5, 0, 1.8], [110.0, 111.0, 0, 4.2], [110.0, 111.0, 0, 4.2], [105.7, 111.0, 0, 4.2], [110.0, 77.9, -0.2, 4.2], [89.7, 111.0, 0, 2.3]]),
 samurai:Object.freeze([[64.3, 111.0, 0, 2.3], [81.1, 106.5, -0.2, 4.5], [92.4, 106.5, -0.2, 4.5], [81.1, 106.5, -0.2, 4.5], [81.1, 106.5, -0.2, 4.5], [102.7, 82.2, -0.1, 4.2], [73.4, 106.9, 0, 4.5], [76.7, 79.8, -0.2, 4.2], [89.7, 97.9, 0, 4.1], [64.3, 111.0, 0, 2.3], [89.7, 102.9, 0, 4.1], [87.5, 106.0, 0.2, 4.1], [109.7, 87.0, 0, 4.1], [89.7, 106.5, 0, 4.1], [105.1, 111.0, 0, 2.3], [95.2, 106.0, 0, 4.5], [99.7, 106.0, 0, 4.2], [97.9, 106.0, 0, 4.2], [89.7, 106.5, 0, 4.2], [110.0, 84.7, 0, 4.2], [110.0, 89.4, 0.2, 4.2], [110.0, 84.7, 0, 4.2], [64.3, 111.0, 0, 2.3], [64.3, 111.0, 0, 2.3], [57.1, 105.6, 0.2, 4.2], [81.1, 106.5, -0.2, 4.5], [110.0, 102.0, 0, 4.2], [59.8, 106.3, 0.3, 4.2], [105.1, 111.0, 0, 2.3], [105.1, 111.0, 0, 4.2], [99.7, 102.1, 0, 4.2], [96.7, 111.0, 0, 4.2], [90.2, 111.0, -0.2, 2.3], [95.2, 111.5, 0, 1.8], [109.4, 106.0, 0, 4.2], [109.4, 106.0, 0, 4.2], [89.7, 106.5, 0, 4.2], [99.1, 90.0, -0.1, 4.2], [94.7, 106.5, 0, 4.5]]),
 waldlaeuferin:Object.freeze([[72.5, 110.6, 0, 2.7], [90.6, 104.7, 0, 4.5], [105.1, 104.7, -0.2, 4.5], [90.6, 104.7, 0, 4.1], [90.6, 104.7, 0, 4.5], [110.0, 79.8, 0, 4.2], [77.0, 107.4, 0, 4.5], [70.7, 83.4, 0.2, 4.2], [92.0, 87.5, 0.2, 4.1], [82.9, 107.4, -0.2, 4.5], [92.0, 110.6, 0.2, 2.7], [83.8, 103.8, 0.2, 4.1], [109.7, 79.8, 0, 4.1], [92.0, 110.6, 0.2, 2.7], [103.8, 110.6, -0.2, 2.7], [79.8, 111.5, -0.5, 1.8], [68.4, 107.8, 0, 4.2], [99.1, 107.8, -0.1, 4.2], [110.0, 103.3, 0, 4.2], [110.0, 93.8, 0, 4.2], [110.0, 94.2, 0, 4.2], [110.0, 93.8, 0, 4.2], [72.5, 110.6, 0, 2.7], [72.5, 110.6, 0, 2.7], [67.1, 102.1, -0.2, 4.2], [90.6, 104.7, 0, 4.5], [90.6, 104.7, 0, 4.2], [71.9, 110.0, -0.3, 4.2], [94.2, 111.5, 0, 1.8], [93.8, 111.5, 0.1, 4.2], [68.4, 107.8, 0, 4.2], [93.8, 111.5, 0.1, 4.2], [85.2, 111.5, 0.5, 1.8], [94.2, 111.5, 0, 1.8], [110.0, 103.8, 0, 4.2], [110.0, 103.8, 0, 4.2], [110.0, 103.8, 0, 4.2], [110.0, 90.0, 0, 4.2], [94.7, 111.5, 0, 1.8]]),
 wikingerin:Object.freeze([[75.7, 111.0, -0.2, 2.3], [86.5, 105.1, 0.2, 4.5], [94.2, 105.1, 0, 4.5], [85.2, 105.1, 0, 4.5], [85.6, 105.1, 0.2, 4.5], [105.7, 89.4, -0.7, 4.2], [75.7, 111.0, -0.2, 2.3], [110.0, 85.2, -0.4, 4.2], [87.0, 103.8, 0, 4.5], [78.8, 111.0, 0, 2.3], [98.8, 105.6, -0.5, 4.5], [88.4, 102.9, -0.2, 4.5], [109.2, 95.6, -0.2, 4.1], [98.8, 111.0, -0.5, 2.3], [105.1, 106.0, 0, 4.5], [91.5, 105.6, 0, 4.5], [100.9, 105.1, -0.5, 4.2], [97.9, 105.1, -0.4, 4.2], [110.0, 111.0, -0.4, 4.2], [110.0, 94.2, -0.3, 4.2], [81.0, 94.2, -0.6, 4.2], [110.0, 94.2, -0.3, 4.2], [75.7, 111.0, -0.2, 2.3], [77.9, 111.0, 0, 2.3], [67.1, 99.1, -0.3, 4.2], [86.5, 105.1, 0.2, 4.5], [102.1, 102.1, -0.6, 4.2], [68.3, 103.3, -0.6, 4.2], [105.1, 111.0, 0, 2.3], [110.0, 103.9, -0.6, 4.2], [100.9, 105.1, -0.5, 4.2], [110.0, 111.0, -0.5, 4.2], [98.8, 111.5, 0, 1.8], [105.1, 111.0, 0, 2.3], [106.9, 102.9, -0.5, 4.2], [106.9, 102.9, -0.5, 4.2], [110.0, 111.0, -0.4, 4.2], [89.4, 89.4, -0.5, 4.2], [96.5, 106.5, 0, 4.5]]),
});
// online-168 Frame-Hurtbox neu gemessen (alle 19x96,
// inkl. 8 neu generierter Posen): Alpha>128 je Atlas-Frame
// (96x19, [w,h,cxOff,bottomGap] bei drawH 116), keine Sequenz-
// Envelope mehr. Draw und Hurtbox waehlen denselben Frame
// (frameForState inkl. Grab-Pose je Charakter).
export const CHAR_FRAME_BOX=Object.freeze({
 astronaut:Object.freeze([[41.2, 104.7, -0.2, 4.5], [40.3, 98.3, 0.2, 4.5], [40.8, 104.7, 0.0, 4.5], [41.2, 99.2, -0.2, 4.5], [41.7, 104.7, 0.0, 4.5], [40.3, 104.2, -0.2, 4.5], [67.5, 104.2, 0.2, 4.5], [73.4, 104.2, 0.0, 4.5], [57.5, 103.3, -0.2, 5.0], [70.7, 104.2, -0.5, 4.5], [54.8, 103.8, -0.2, 5.0], [50.3, 103.8, -0.2, 5.0], [74.3, 89.3, 0.0, 5.0], [77.5, 93.3, 0.2, 4.5], [85.2, 92.0, 0.0, 5.0], [84.3, 92.0, -0.5, 4.5], [74.3, 96.5, 0.0, 5.0], [70.2, 89.3, -0.2, 4.5], [54.8, 88.8, -0.2, 5.0], [47.6, 111.0, 0.2, 2.3], [48.9, 91.1, 0.0, 5.0], [53.0, 111.5, -0.2, 1.8], [51.7, 106.5, 0.0, 4.5], [48.0, 89.7, 0.0, 4.5], [50.3, 86.1, -0.2, 4.5], [69.3, 93.8, -0.2, 4.5], [67.1, 102.9, -0.5, 4.5], [67.1, 103.8, 0.0, 4.5], [69.3, 102.4, 0.2, 4.5], [40.8, 103.8, 0.0, 4.5], [59.4, 100.1, 0.2, 4.5], [65.2, 94.7, 0.0, 4.5], [74.3, 105.1, 0.0, 4.5], [76.6, 83.8, -0.2, 4.5], [60.7, 99.7, 0.0, 4.5], [41.2, 103.3, -0.2, 5.0], [60.7, 84.7, 0.0, 5.0], [70.2, 105.1, -0.2, 5.0], [74.3, 108.3, 0.0, 4.5], [68.0, 110.6, 0.0, 2.7], [67.5, 90.6, -0.2, 4.5], [41.2, 103.8, -0.2, 4.5], [60.7, 83.8, 0.0, 4.5], [70.2, 105.1, -0.2, 5.0], [71.6, 110.6, 0.0, 2.7], [75.7, 92.4, -0.2, 5.0], [73.9, 89.3, -0.2, 4.5], [40.8, 102.9, 0.0, 5.0], [40.3, 104.2, -0.2, 4.5], [55.7, 93.3, 0.2, 4.5], [48.9, 104.2, -0.5, 5.0], [71.6, 104.7, 0.0, 4.5], [82.5, 104.7, 0.0, 4.5], [42.1, 104.2, 0.2, 4.5], [71.1, 57.1, -0.2, 4.5], [66.2, 56.6, 0.0, 4.5], [61.2, 56.6, 0.2, 5.0], [51.7, 61.2, 0.0, 4.5], [58.9, 74.8, 0.5, 5.0], [32.2, 103.3, 0.2, 5.0], [61.2, 80.2, -0.2, 5.0], [68.9, 60.3, 0.0, 5.0], [52.6, 80.7, 0.0, 4.5], [70.2, 96.1, -0.2, 5.0], [70.2, 60.7, -0.2, 5.0], [40.3, 103.3, -0.2, 5.0], [62.5, 102.0, 0.0, 4.5], [72.5, 97.9, 0.0, 5.0], [70.2, 102.4, -0.2, 5.0], [62.5, 101.5, 0.0, 4.5], [55.3, 103.8, 0.0, 4.5], [40.8, 103.8, -0.5, 4.5], [43.0, 84.7, -0.2, 5.0], [50.8, 74.8, -0.5, 4.5], [49.4, 77.5, -0.2, 4.5], [53.0, 94.2, 0.2, 4.5], [50.8, 98.8, 0.0, 4.5], [44.9, 98.8, -0.2, 4.5], [44.9, 75.2, -0.2, 4.5], [58.5, 59.4, -0.2, 4.5], [70.7, 47.6, 0.0, 4.5], [67.1, 45.8, 0.0, 5.0], [63.0, 63.4, -0.2, 4.5], [41.7, 90.6, 0.0, 5.0], [75.2, 93.8, 0.0, 4.5], [73.9, 68.0, 0.2, 4.5], [109.7, 41.7, 0.0, 4.1], [109.7, 57.5, 0.0, 4.1], [109.7, 80.7, 0.0, 4.5], [109.7, 81.6, 0.0, 4.1], [41.7, 103.8, -0.5, 4.5], [41.2, 104.2, -0.2, 4.5], [42.6, 104.2, 0.0, 4.5], [46.2, 102.4, 0.0, 4.5], [46.2, 103.3, 0.0, 4.5], [40.3, 103.3, -0.2, 5.0], [48.5, 76.6, -0.2, 4.5], [63.0, 72.5, -0.2, 4.5], [87.5, 70.7, 0.2, 4.5], [97.0, 111.5, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [74.8, 101.0, -0.2, 4.5], [66.2, 99.7, 0.0, 4.5], [105.1, 91.5, 0.0, 4.5], [105.1, 90.6, 0.0, 4.5], [51.2, 82.5, -0.2, 4.5], [52.6, 102.0, 0.0, 4.5], [61.6, 92.9, 0.0, 4.5], [92.4, 97.4, 0.0, 4.5], [33.5, 104.2, 0.0, 4.5], [75.2, 99.7, 0.0, 4.5], [78.8, 97.4, 0.0, 4.5], [105.1, 85.2, 0.0, 4.5], [42.6, 105.1, 0.0, 4.5], [41.7, 105.1, 0.0, 4.5], [71.6, 99.7, 0.0, 4.5], [63.9, 99.7, -0.2, 4.5]]),
 bollec:Object.freeze([[38.5, 105.1, -0.2, 4.5], [39.0, 104.7, 0.0, 4.5], [38.5, 104.7, -0.2, 4.5], [39.0, 104.7, 0.0, 4.5], [38.1, 103.8, -0.5, 4.5], [37.2, 104.2, 0.0, 4.5], [54.8, 103.8, 0.2, 4.5], [46.7, 103.3, -0.2, 4.5], [54.8, 102.4, -0.2, 4.5], [70.2, 104.2, -0.2, 4.5], [53.0, 103.8, 0.2, 4.5], [67.1, 103.8, -0.5, 4.5], [76.1, 84.7, 0.0, 4.5], [81.6, 85.6, 0.5, 5.0], [86.1, 86.5, 0.0, 4.5], [85.6, 84.7, -0.2, 4.5], [71.6, 94.7, 0.0, 4.5], [74.3, 74.3, 0.0, 5.0], [59.4, 75.2, 0.2, 4.5], [52.6, 102.4, 0.0, 4.5], [44.0, 88.4, -0.2, 5.0], [48.9, 110.6, -0.5, 2.7], [46.7, 107.8, -0.2, 4.5], [44.9, 85.6, -0.2, 4.5], [57.1, 84.3, 0.0, 5.0], [56.6, 89.3, 0.2, 4.5], [76.1, 97.9, 0.0, 5.0], [77.0, 97.9, 0.0, 5.0], [71.6, 94.2, 0.0, 4.5], [36.7, 102.4, -0.2, 4.5], [67.5, 106.0, -0.2, 4.5], [59.8, 91.5, -0.5, 4.5], [79.3, 106.5, -0.2, 4.5], [73.4, 73.0, 0.0, 4.5], [58.0, 91.5, 0.0, 5.0], [37.6, 103.8, -0.2, 4.5], [57.1, 82.0, -0.5, 5.0], [67.5, 99.2, -0.2, 5.0], [67.5, 110.6, -0.2, 2.7], [58.5, 111.0, 0.2, 2.3], [51.2, 111.0, -0.2, 2.3], [37.2, 104.2, 0.0, 4.5], [58.5, 82.9, -0.2, 4.5], [62.5, 108.8, -0.5, 5.0], [39.9, 111.5, -0.5, 1.8], [73.4, 89.7, 0.0, 4.5], [73.4, 82.9, 0.0, 5.0], [37.2, 105.6, 0.0, 5.0], [51.2, 103.8, 0.2, 4.5], [52.6, 101.5, 0.0, 4.5], [84.7, 101.0, -0.2, 4.5], [75.7, 101.0, 0.2, 4.5], [47.1, 101.0, 0.0, 4.5], [36.7, 104.2, -0.2, 4.5], [73.0, 50.8, 0.2, 5.0], [68.9, 51.2, 0.0, 4.5], [64.3, 51.2, 0.0, 4.5], [57.1, 68.4, 0.5, 4.5], [51.7, 85.6, 0.0, 4.5], [25.8, 102.0, -0.2, 4.5], [44.4, 72.0, 0.0, 5.0], [63.0, 65.2, -0.2, 4.5], [72.5, 97.0, 0.0, 5.0], [68.9, 70.2, 0.0, 5.0], [76.6, 77.0, -0.2, 4.5], [36.7, 103.3, -0.2, 5.0], [69.3, 101.5, -0.2, 4.5], [79.8, 92.4, 0.0, 5.0], [73.9, 82.5, -0.2, 5.0], [63.4, 93.3, 0.5, 5.0], [43.5, 103.3, 0.0, 4.5], [36.7, 102.9, -0.2, 4.5], [39.9, 60.7, 0.0, 4.5], [40.3, 58.5, -0.2, 5.0], [40.3, 58.9, -0.2, 4.5], [41.7, 94.7, 0.0, 4.5], [44.9, 90.2, 0.2, 4.5], [44.4, 89.7, 0.0, 4.5], [41.7, 58.9, 0.0, 4.5], [49.4, 44.4, -0.2, 4.5], [48.5, 46.2, -0.2, 4.5], [47.6, 45.8, -0.2, 4.5], [48.9, 67.5, 0.0, 4.5], [31.3, 97.4, 0.2, 4.5], [109.7, 59.4, 0.0, 4.1], [109.7, 82.9, 0.0, 4.1], [109.7, 77.0, 0.0, 4.1], [109.7, 64.3, 0.0, 4.5], [109.7, 79.3, 0.0, 4.1], [109.7, 80.7, 0.0, 4.5], [38.1, 106.0, 0.0, 4.5], [37.6, 106.0, 0.2, 4.5], [36.7, 106.0, 0.2, 4.5], [36.7, 105.1, -0.2, 4.5], [36.7, 106.0, 0.2, 4.5], [37.6, 104.7, -0.2, 4.5], [91.1, 91.5, 0.2, 4.5], [77.0, 56.2, 0.0, 4.5], [78.4, 95.2, 0.2, 4.5], [76.6, 56.2, 0.2, 4.5], [82.9, 86.1, -0.2, 4.5], [70.7, 94.2, 0.0, 4.5], [87.0, 87.0, 0.0, 4.5], [91.1, 95.2, 0.2, 4.5], [85.6, 52.6, 0.2, 4.5], [57.5, 58.5, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [84.7, 101.0, -0.2, 4.5], [74.8, 99.7, -0.2, 4.5], [105.1, 92.9, 0.0, 4.5], [102.0, 90.6, -0.2, 4.5], [61.2, 82.5, -0.2, 4.5], [80.7, 102.0, 0.0, 4.5], [80.7, 92.9, 0.0, 4.5], [98.3, 97.4, -0.2, 4.5], [75.7, 104.2, -0.2, 4.5], [93.8, 99.7, -0.2, 4.5], [62.5, 97.4, 0.0, 4.5], [105.1, 91.1, 0.0, 4.5], [50.3, 105.1, -0.2, 4.5], [47.1, 105.1, 0.0, 4.5], [81.6, 99.7, 0.0, 4.5], [88.4, 99.7, -0.2, 4.5]]),
 can:Object.freeze([[39.4, 109.2, -0.2, 4.5], [37.6, 106.5, 0.2, 4.5], [39.0, 108.8, 0.0, 4.5], [38.1, 106.5, 0.0, 4.5], [37.6, 107.4, 0.2, 4.5], [37.6, 104.2, -0.2, 4.5], [56.6, 106.9, 0.2, 5.0], [59.4, 106.9, 0.2, 5.0], [53.9, 106.9, -0.2, 5.0], [57.5, 106.9, 0.2, 4.5], [75.2, 106.5, -0.5, 5.0], [70.2, 103.8, -0.2, 4.5], [83.4, 90.6, 0.0, 4.5], [90.6, 90.2, 0.0, 5.0], [92.0, 92.9, -0.2, 5.0], [86.1, 91.1, 0.0, 5.0], [80.2, 84.3, -0.2, 5.0], [79.3, 77.0, -0.2, 5.0], [94.7, 103.8, 0.2, 4.1], [81.6, 103.3, 0.0, 4.5], [83.8, 103.8, -0.2, 4.1], [87.5, 104.2, 0.2, 4.1], [94.7, 103.8, 0.2, 4.5], [107.8, 104.2, 0.0, 4.1], [55.7, 91.1, -0.2, 4.5], [70.2, 92.4, 0.2, 4.5], [72.0, 99.7, 0.2, 4.5], [68.4, 101.5, -0.2, 4.5], [67.5, 103.8, -0.2, 5.0], [45.8, 103.3, 0.2, 4.5], [60.7, 96.1, 0.0, 5.0], [83.4, 91.5, 0.0, 5.0], [87.0, 94.2, 0.0, 4.5], [78.4, 93.8, 0.2, 4.5], [62.1, 101.5, -0.2, 4.5], [39.9, 104.2, 0.0, 4.5], [67.5, 81.6, -0.2, 5.0], [76.6, 87.0, 0.2, 4.5], [81.1, 108.8, -0.2, 5.0], [64.3, 111.0, 0.0, 4.5], [75.7, 86.5, -0.2, 4.5], [39.4, 102.9, -0.2, 4.5], [68.4, 81.1, -0.2, 4.5], [81.1, 107.8, -0.2, 5.0], [73.4, 110.6, -0.5, 2.7], [67.1, 111.5, 0.0, 1.8], [66.2, 90.2, 0.0, 4.5], [39.9, 102.9, 0.0, 5.0], [88.8, 95.6, -0.5, 4.1], [49.4, 97.4, 0.2, 4.5], [91.5, 99.2, 0.0, 4.5], [86.5, 98.3, -0.2, 4.5], [75.7, 102.0, 0.2, 4.5], [69.8, 95.6, 0.0, 4.5], [109.7, 64.8, 0.0, 4.5], [81.1, 56.6, 0.2, 4.5], [87.0, 57.5, 0.0, 4.5], [92.0, 58.0, -0.2, 4.5], [64.8, 82.9, -0.2, 5.0], [64.8, 90.2, -0.2, 5.0], [49.8, 73.0, 0.0, 5.0], [78.8, 54.4, 0.0, 4.5], [82.5, 94.7, -0.5, 5.0], [79.3, 66.6, -0.2, 4.5], [70.7, 87.5, 0.0, 4.5], [39.4, 102.0, -0.2, 4.5], [63.4, 103.8, 0.0, 4.5], [74.3, 99.7, 0.5, 4.5], [68.9, 99.2, 0.0, 5.0], [58.9, 101.5, 0.5, 4.5], [52.6, 104.2, 0.5, 5.0], [45.3, 103.3, 0.0, 5.0], [48.0, 72.5, 0.0, 4.5], [56.2, 64.8, 0.5, 5.0], [52.1, 69.3, -0.2, 5.0], [51.2, 101.0, -0.2, 4.5], [49.8, 101.0, -0.5, 4.5], [48.9, 101.5, 0.0, 4.5], [48.0, 66.6, 0.0, 5.0], [55.7, 60.7, 0.2, 4.5], [59.8, 64.3, -0.5, 4.5], [60.3, 65.7, -0.2, 4.5], [60.7, 67.5, 0.0, 4.5], [48.5, 93.8, -0.2, 4.5], [68.0, 96.5, 0.0, 5.0], [82.5, 90.6, 0.0, 5.0], [86.5, 92.0, -0.2, 5.0], [83.4, 60.3, -0.5, 5.0], [89.7, 72.5, 0.0, 5.0], [70.7, 77.9, 0.0, 4.5], [44.4, 106.0, 0.0, 4.5], [59.4, 108.8, 0.2, 5.0], [50.8, 107.8, 0.0, 4.5], [44.9, 106.9, -0.2, 5.0], [49.8, 107.8, -0.5, 4.5], [44.9, 107.8, -0.2, 4.5], [110.6, 72.5, 0.0, 4.5], [93.8, 57.1, 0.2, 4.5], [82.0, 52.6, 0.2, 4.5], [81.6, 67.5, 0.0, 4.5], [64.8, 89.3, -0.2, 4.5], [77.0, 61.6, 0.0, 4.5], [64.8, 61.6, -0.2, 4.5], [53.0, 60.7, 0.2, 4.5], [99.7, 108.8, 0.0, 4.5], [82.5, 52.1, 0.0, 4.5], [77.5, 66.6, -0.2, 4.5], [87.5, 61.2, 0.2, 4.5], [74.8, 67.5, 0.2, 4.5], [72.0, 79.8, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [74.8, 101.0, -0.2, 4.5], [58.0, 99.7, 0.0, 4.5], [105.1, 86.1, 0.0, 4.5], [103.8, 90.6, -0.2, 4.5], [92.4, 82.5, 0.0, 4.5], [78.8, 102.0, 0.0, 4.5], [78.8, 92.9, 0.0, 4.5], [98.3, 97.4, -0.2, 4.5], [68.0, 104.2, 0.0, 4.5], [94.7, 99.7, -0.2, 4.5], [70.7, 97.4, 0.0, 4.5], [105.1, 84.7, 0.0, 4.5], [48.5, 105.1, -0.2, 4.5], [54.4, 105.1, 0.0, 4.5], [105.1, 99.7, 0.0, 4.5], [105.1, 97.9, 0.0, 4.5]]),
 cowboy:Object.freeze([[40.3, 103.8, -0.2, 4.5], [44.0, 103.8, -0.2, 4.5], [50.3, 88.8, -0.2, 4.5], [42.6, 103.8, 0.0, 4.5], [44.9, 103.8, 0.2, 4.5], [42.6, 103.8, 0.0, 5.0], [79.8, 105.6, 0.0, 4.5], [79.3, 105.1, 0.2, 4.5], [70.7, 106.0, 0.0, 4.5], [65.7, 105.6, 0.2, 5.0], [73.4, 106.0, 0.0, 4.5], [79.8, 103.8, -0.5, 4.5], [79.3, 85.2, 0.2, 4.5], [79.3, 88.8, -0.2, 4.5], [83.4, 88.4, 0.0, 4.5], [80.2, 90.2, 0.2, 5.0], [77.5, 90.6, -0.2, 4.5], [75.2, 87.5, -0.5, 4.5], [58.5, 87.9, 0.2, 5.0], [65.2, 110.1, -0.5, 4.5], [62.5, 90.2, 0.0, 4.5], [62.5, 111.0, 0.0, 2.3], [62.1, 111.5, -0.2, 1.8], [62.1, 86.1, 0.2, 4.5], [58.9, 80.7, 0.0, 4.5], [57.1, 87.0, 0.0, 4.5], [82.0, 103.3, -0.2, 5.0], [78.8, 103.8, 0.0, 4.5], [76.6, 103.8, -0.2, 4.5], [37.6, 105.6, 0.2, 4.5], [54.4, 111.0, -0.5, 2.3], [62.5, 111.0, 0.0, 2.3], [81.6, 84.7, 0.0, 5.0], [73.4, 85.2, 0.0, 4.5], [61.2, 93.3, -0.2, 4.5], [51.2, 104.2, -0.2, 4.5], [60.7, 80.2, 0.0, 5.0], [64.8, 95.6, 0.2, 4.5], [66.6, 111.0, -0.2, 2.3], [70.7, 111.0, 0.0, 2.3], [55.7, 81.6, 7.9, 4.5], [51.2, 103.8, 0.2, 5.0], [64.8, 77.9, -0.2, 4.5], [71.1, 111.5, -0.2, 1.8], [63.9, 111.5, -0.2, 1.8], [73.0, 110.6, -0.2, 2.7], [66.6, 89.3, 0.2, 4.5], [51.2, 104.2, 0.2, 5.0], [38.1, 103.8, -0.5, 4.5], [45.3, 97.9, -0.5, 5.0], [53.0, 97.4, -0.2, 5.0], [104.2, 97.4, 0.0, 4.5], [56.2, 97.4, 0.0, 5.0], [38.1, 103.8, 0.0, 4.5], [109.7, 58.5, 0.0, 4.1], [109.7, 39.4, 0.0, 4.1], [109.7, 37.2, 0.0, 4.1], [86.5, 73.9, -0.2, 4.1], [65.2, 73.4, 0.0, 4.5], [58.9, 73.9, 0.0, 4.5], [67.5, 73.9, -0.2, 4.5], [73.4, 75.2, 0.0, 4.5], [71.6, 102.9, 0.0, 4.5], [73.4, 56.6, 0.0, 5.0], [78.8, 57.5, 0.0, 5.0], [51.2, 103.8, -0.2, 4.5], [68.4, 97.0, -0.2, 4.5], [69.3, 93.3, 0.2, 5.0], [66.2, 94.7, 0.0, 4.5], [70.2, 90.6, 0.2, 5.0], [47.6, 105.1, -0.2, 4.5], [36.2, 106.0, 0.0, 4.5], [55.7, 68.9, -0.2, 4.5], [58.5, 63.4, 0.2, 4.5], [60.7, 46.2, 0.0, 5.0], [57.5, 76.6, -0.2, 5.0], [50.8, 78.4, -0.5, 4.5], [52.1, 77.0, -0.2, 5.0], [58.9, 56.6, 0.0, 4.5], [53.5, 52.6, 0.0, 4.5], [50.8, 66.2, 0.0, 4.5], [64.8, 56.2, -0.2, 4.5], [63.0, 79.8, 0.2, 4.5], [44.4, 97.4, 0.0, 5.0], [63.9, 102.4, -0.2, 4.5], [74.3, 92.9, 0.0, 5.0], [60.7, 96.1, 0.0, 4.5], [44.9, 106.0, -0.2, 4.5], [47.1, 102.4, -0.5, 4.5], [36.2, 106.9, 0.0, 4.5], [43.5, 98.8, 0.0, 5.0], [44.0, 110.1, 0.2, 4.5], [42.1, 110.1, -0.2, 4.5], [42.6, 98.3, 0.0, 4.5], [49.4, 100.1, -0.2, 4.5], [40.8, 98.3, 0.0, 4.5], [61.6, 42.6, 0.0, 4.5], [77.5, 51.2, -0.2, 4.5], [109.7, 36.2, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [95.6, 101.0, -0.2, 4.5], [77.0, 99.7, 0.0, 4.5], [97.0, 92.9, 0.0, 4.5], [93.8, 90.6, -0.2, 4.5], [90.2, 82.5, -0.2, 4.5], [74.8, 102.0, -0.2, 4.5], [75.7, 92.9, -0.2, 4.5], [78.4, 97.4, -0.2, 4.5], [62.5, 104.2, 0.0, 4.5], [102.4, 99.7, 0.0, 4.5], [61.6, 97.4, 0.0, 4.5], [105.1, 90.2, 0.0, 4.5], [52.1, 105.1, -0.2, 4.5], [52.1, 105.1, -0.2, 4.5], [86.5, 99.7, -0.2, 4.5], [97.9, 99.7, 0.0, 4.5]]),
 cyberpunk:Object.freeze([[40.8, 107.4, 0.0, 4.5], [38.1, 107.4, 0.0, 4.5], [39.9, 107.4, 0.0, 4.5], [46.2, 106.5, 0.0, 4.5], [47.6, 107.4, -0.2, 4.5], [41.2, 107.8, -0.2, 4.5], [68.4, 104.7, -0.2, 4.5], [64.8, 105.1, -0.2, 4.5], [59.8, 103.8, 0.0, 4.5], [73.9, 102.9, -0.2, 5.0], [63.0, 103.8, 0.2, 4.5], [61.2, 104.2, -0.2, 4.5], [77.0, 85.2, 0.0, 4.5], [76.6, 87.0, 0.2, 4.5], [85.2, 86.5, 0.0, 5.0], [79.8, 68.9, -0.5, 4.5], [77.0, 65.7, 0.0, 5.0], [78.4, 65.2, -0.2, 4.5], [54.4, 79.8, 0.0, 4.5], [70.2, 87.9, -0.2, 4.5], [40.3, 88.8, -0.2, 5.0], [71.1, 104.2, 0.2, 4.5], [56.6, 99.7, -0.2, 4.5], [45.8, 74.3, 0.2, 5.0], [51.7, 84.7, 0.0, 4.5], [79.3, 82.9, -0.2, 4.5], [73.4, 96.5, 0.0, 5.0], [73.9, 96.5, 0.2, 4.5], [78.4, 106.9, 0.2, 5.0], [34.0, 110.1, 0.2, 3.2], [33.5, 105.1, 0.0, 5.0], [77.5, 87.0, -0.2, 4.5], [59.8, 107.4, 0.0, 5.0], [77.9, 76.1, 0.0, 4.5], [87.9, 89.7, 0.0, 4.5], [53.0, 103.3, -0.2, 5.0], [49.8, 76.6, -0.5, 4.5], [64.8, 103.3, -0.2, 4.5], [67.5, 102.9, -0.2, 5.0], [58.9, 111.5, 0.0, 1.8], [50.8, 79.3, -0.5, 5.0], [32.2, 104.2, -0.2, 5.0], [51.2, 78.8, -0.2, 5.0], [51.7, 102.9, 0.0, 4.5], [58.5, 109.2, -0.2, 5.0], [64.3, 108.8, 0.0, 4.5], [71.6, 92.9, 0.0, 5.0], [32.2, 105.1, -0.2, 5.0], [33.1, 109.7, -0.2, 5.0], [50.3, 95.2, -0.2, 5.0], [47.6, 107.4, 0.2, 5.0], [82.9, 105.6, -0.2, 5.0], [81.1, 105.1, -0.2, 5.0], [39.0, 103.8, 0.0, 4.5], [76.6, 54.4, 0.2, 4.5], [84.3, 51.2, 0.0, 5.0], [86.1, 51.7, 0.0, 5.0], [68.4, 53.5, 0.2, 4.5], [57.5, 56.2, 0.2, 5.0], [33.5, 106.5, 0.5, 5.0], [50.8, 78.4, 0.0, 5.0], [72.5, 74.3, 0.0, 5.4], [53.9, 98.3, 0.2, 4.5], [64.8, 53.9, -0.2, 4.5], [59.4, 79.3, -0.2, 5.0], [31.7, 102.9, -0.5, 4.5], [73.4, 101.5, 0.0, 5.0], [83.4, 93.3, 0.5, 4.5], [58.0, 98.8, 0.0, 5.0], [66.2, 99.7, 0.0, 5.0], [58.0, 100.6, 0.0, 5.0], [33.5, 110.1, -0.5, 3.2], [45.3, 86.1, 0.0, 4.5], [46.2, 76.1, 0.0, 4.5], [41.7, 79.3, 0.0, 4.5], [43.0, 104.7, -0.2, 4.5], [45.3, 104.7, 0.0, 4.5], [44.0, 104.7, -0.2, 4.5], [70.7, 90.6, 0.0, 4.5], [45.8, 70.7, -0.2, 4.5], [94.2, 63.0, 0.0, 4.5], [85.6, 94.2, 0.2, 4.5], [66.2, 65.7, 0.0, 4.5], [38.1, 107.4, 0.0, 4.5], [55.3, 98.8, 0.0, 4.5], [66.6, 92.9, 0.2, 4.5], [82.0, 69.3, -0.2, 4.5], [69.8, 37.6, 0.0, 5.0], [68.9, 44.4, 0.0, 5.0], [70.7, 60.7, 0.0, 4.5], [37.6, 106.9, -0.2, 4.5], [51.7, 107.8, 0.0, 4.5], [53.9, 105.6, -0.2, 4.5], [48.0, 105.1, 0.0, 4.5], [43.5, 104.7, 0.0, 4.5], [46.7, 105.6, -0.2, 4.5], [107.8, 51.2, 0.0, 5.0], [88.4, 72.5, -0.2, 4.5], [64.3, 64.3, 0.0, 4.5], [102.0, 58.5, 0.2, 4.5], [48.5, 77.9, 0.2, 4.5], [88.4, 50.8, -0.2, 4.5], [98.3, 90.2, 0.2, 4.5], [32.2, 60.3, -0.2, 4.5], [91.5, 64.3, 0.0, 4.5], [87.5, 51.7, 0.2, 4.5], [84.7, 77.9, -0.2, 4.5], [75.2, 61.6, 0.0, 4.5], [75.7, 65.2, -0.2, 4.5], [80.7, 52.6, 0.0, 4.5], [92.4, 65.2, 0.0, 4.5], [77.9, 78.8, 0.0, 4.5], [97.9, 83.4, 0.0, 4.5], [65.7, 82.5, 0.2, 4.5], [55.7, 96.5, 0.2, 4.5], [71.1, 78.4, 0.2, 4.5], [92.4, 66.2, 0.0, 4.5], [62.5, 56.2, 0.0, 4.5], [88.4, 107.4, -0.2, 4.5], [63.9, 93.3, 0.2, 4.5], [97.9, 95.6, 0.0, 4.5], [91.5, 92.9, 0.0, 4.5], [68.4, 111.5, -0.2, 4.5], [88.4, 83.4, -0.2, 4.5], [93.3, 81.6, 0.0, 4.5], [93.3, 80.2, 0.0, 4.5], [74.8, 105.1, 0.2, 4.5], [91.1, 74.8, 0.2, 4.5], [88.8, 101.0, 0.0, 4.5], [76.1, 99.7, 0.0, 4.5], [105.1, 92.4, 0.0, 4.5], [103.8, 90.6, -0.2, 4.5], [63.4, 82.5, 0.0, 4.5], [70.7, 102.0, 0.0, 4.5], [73.9, 92.9, -0.2, 4.5], [100.6, 97.4, 0.0, 4.5], [66.2, 104.2, 0.0, 4.5], [97.9, 99.7, 0.0, 4.5], [66.2, 97.4, 0.0, 4.5], [105.1, 84.7, 0.0, 4.5], [53.5, 105.1, 0.0, 4.5], [53.0, 105.1, -0.2, 4.5], [105.1, 96.5, 0.0, 4.5], [105.1, 92.0, 0.0, 4.5]]),
 detektiv:Object.freeze([[41.7, 103.3, 0.0, 4.5], [46.2, 97.0, 0.0, 4.5], [42.6, 103.8, 0.0, 4.5], [51.2, 103.3, -0.2, 4.5], [57.5, 103.3, -0.2, 4.5], [42.6, 102.9, 0.0, 4.5], [58.9, 103.8, 0.0, 5.0], [62.5, 103.8, -0.5, 4.5], [66.2, 103.8, 0.0, 5.0], [56.6, 103.8, -0.2, 5.0], [72.5, 103.8, -0.5, 4.5], [68.0, 103.3, -0.5, 5.0], [82.5, 76.6, 0.0, 4.5], [85.2, 76.1, 0.0, 5.0], [87.0, 76.6, -0.5, 4.5], [85.2, 77.5, 0.0, 5.0], [83.4, 76.1, 0.0, 5.0], [81.1, 69.3, -0.2, 4.5], [63.0, 69.3, -0.2, 5.0], [55.7, 96.1, -0.2, 4.5], [50.8, 97.4, 0.0, 5.0], [81.6, 91.1, -0.5, 4.5], [73.9, 93.3, -0.2, 4.5], [62.5, 72.5, 0.0, 4.5], [60.3, 81.1, -0.2, 4.5], [78.8, 89.7, 0.0, 5.0], [72.0, 100.1, -0.2, 5.0], [73.4, 99.7, 0.0, 5.0], [69.8, 95.2, 0.0, 5.0], [32.6, 101.5, 0.0, 5.0], [61.2, 98.3, -0.2, 4.5], [58.5, 95.2, -0.2, 5.0], [76.6, 109.2, -0.2, 4.5], [76.6, 111.0, -0.2, 2.3], [53.0, 102.4, 0.2, 4.5], [40.8, 104.2, 0.0, 4.5], [64.8, 78.4, -0.2, 4.5], [63.4, 86.5, 0.0, 4.5], [78.8, 106.0, 0.0, 4.5], [62.5, 111.0, 0.0, 2.3], [57.5, 93.3, -0.2, 5.0], [41.2, 103.8, -0.2, 4.5], [62.1, 77.0, 0.2, 4.5], [59.8, 110.1, -0.5, 4.5], [68.4, 111.5, -0.2, 1.8], [84.3, 83.4, 0.0, 5.0], [55.3, 102.9, 0.0, 4.5], [41.7, 103.8, 0.0, 4.5], [38.5, 104.7, -0.2, 4.5], [51.2, 102.4, 0.2, 5.0], [85.6, 101.5, -0.2, 4.5], [77.9, 101.5, 0.0, 4.5], [102.4, 102.4, 4.1, 4.5], [32.6, 104.2, 0.0, 4.5], [109.7, 68.0, 0.0, 4.5], [109.7, 41.2, 0.0, 4.1], [109.7, 48.9, 0.0, 4.1], [109.7, 56.2, 0.0, 4.1], [84.3, 73.4, 0.0, 4.5], [72.0, 73.9, -0.2, 4.1], [70.7, 62.5, 0.0, 5.0], [72.5, 71.1, 0.0, 4.5], [63.0, 110.6, -0.2, 2.7], [73.4, 60.3, 0.0, 5.0], [71.1, 62.5, -0.2, 5.0], [42.1, 103.8, -0.2, 5.0], [73.4, 100.1, 0.0, 5.0], [76.1, 96.1, 0.0, 4.5], [73.9, 96.5, 0.2, 4.5], [67.1, 95.6, 0.0, 5.0], [34.0, 103.3, -0.2, 5.0], [33.1, 103.3, 0.2, 5.0], [60.3, 82.9, -0.2, 4.5], [58.5, 73.9, -0.2, 4.5], [54.4, 80.2, 0.0, 4.5], [55.3, 103.3, 0.0, 4.5], [60.7, 102.0, 0.0, 4.5], [56.2, 102.0, 0.0, 4.5], [76.6, 90.2, -0.2, 4.5], [65.2, 63.9, 0.0, 4.5], [67.1, 68.4, 0.0, 4.5], [75.2, 66.6, 0.0, 4.5], [70.7, 70.7, 0.0, 4.5], [43.0, 100.6, -0.2, 4.5], [63.4, 87.9, 0.0, 4.5], [76.6, 78.4, 0.2, 4.5], [78.4, 76.1, -0.2, 5.0], [70.2, 64.3, -0.2, 5.0], [69.8, 74.8, 0.0, 4.5], [64.8, 67.1, -0.2, 5.0], [44.4, 103.8, 0.0, 4.5], [52.6, 107.8, 0.0, 4.5], [52.1, 103.3, -0.2, 4.5], [48.9, 104.2, 0.0, 4.5], [50.8, 104.2, 0.0, 4.5], [54.4, 104.2, 0.0, 4.5], [47.6, 82.0, 0.2, 5.0], [94.7, 76.6, 0.2, 5.0], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [94.7, 101.0, -0.2, 4.5], [54.8, 99.7, -0.2, 4.5], [101.5, 92.9, 0.0, 4.5], [101.0, 90.6, -0.2, 4.5], [88.8, 82.5, 0.0, 4.5], [72.5, 102.0, 0.0, 4.5], [80.2, 92.9, -0.2, 4.5], [105.1, 88.4, 0.0, 4.5], [75.7, 104.2, -0.2, 4.5], [92.0, 99.7, -0.2, 4.5], [66.2, 97.4, 0.0, 4.5], [105.1, 89.7, 0.0, 4.5], [57.1, 105.1, 0.0, 4.5], [57.5, 105.1, -0.2, 4.5], [105.1, 96.5, 0.0, 4.5], [105.1, 95.2, 0.0, 4.5]]),
 eduard:Object.freeze([[35.3, 107.4, 0.0, 4.5], [44.9, 107.4, -0.2, 4.5], [41.2, 100.6, -0.2, 4.5], [44.4, 106.9, 0.0, 4.5], [43.0, 106.9, -0.2, 4.5], [33.5, 103.8, 0.0, 4.5], [76.1, 97.9, 0.0, 4.5], [74.3, 99.2, 0.0, 5.0], [68.4, 104.2, -0.2, 4.5], [76.6, 100.6, -0.2, 5.0], [76.6, 100.1, -0.2, 5.0], [76.6, 103.3, -0.2, 5.0], [74.3, 91.5, 0.0, 5.0], [76.6, 92.9, -0.2, 4.5], [77.9, 94.2, 0.0, 4.5], [78.4, 94.7, -0.2, 5.0], [78.4, 95.2, -0.2, 4.5], [73.9, 95.6, -0.2, 4.5], [67.5, 82.9, -0.2, 5.0], [65.2, 104.7, -0.5, 5.0], [57.5, 97.9, -0.2, 5.0], [73.0, 99.2, -0.2, 5.0], [70.7, 106.5, 0.0, 5.0], [58.0, 90.2, 0.0, 4.5], [63.0, 90.6, -0.2, 4.5], [78.8, 92.9, 0.0, 4.5], [77.0, 95.2, 0.0, 5.0], [67.1, 96.1, 0.0, 4.5], [78.4, 97.4, -0.2, 4.5], [48.0, 102.4, 0.0, 4.5], [60.7, 106.9, 0.0, 4.5], [74.8, 89.7, -0.2, 4.5], [78.8, 107.4, 0.0, 4.5], [72.0, 92.4, -0.2, 4.5], [46.7, 101.5, -0.2, 4.5], [34.0, 103.8, -0.2, 4.5], [62.5, 77.9, 0.0, 4.5], [64.8, 79.3, -0.2, 5.0], [82.0, 97.0, -0.2, 5.0], [64.3, 111.5, 0.0, 4.5], [53.0, 81.6, 0.2, 4.5], [34.4, 102.4, 0.0, 5.0], [65.2, 79.8, 0.0, 4.5], [60.7, 106.5, -0.5, 5.0], [62.1, 111.5, -0.2, 1.8], [46.2, 111.5, 0.0, 1.8], [71.1, 85.2, -0.2, 5.0], [34.4, 102.0, 0.0, 4.5], [94.2, 92.4, 0.0, 4.1], [43.5, 91.1, 0.0, 4.5], [93.3, 91.1, 0.0, 4.5], [94.2, 93.3, 0.0, 4.1], [94.7, 92.0, 0.2, 4.1], [96.5, 92.0, -0.2, 4.1], [77.5, 58.0, 0.2, 5.0], [88.4, 57.5, -0.2, 5.0], [71.6, 59.8, 0.0, 4.5], [61.6, 69.8, 0.5, 4.5], [49.4, 100.1, 0.2, 5.0], [47.6, 108.3, -0.2, 4.5], [52.1, 78.8, -0.2, 4.5], [66.2, 76.1, 0.0, 4.5], [78.8, 90.2, 0.0, 4.5], [78.8, 56.6, 0.0, 4.5], [69.8, 74.8, 0.5, 4.5], [34.0, 98.8, -0.2, 5.0], [59.4, 102.9, -0.2, 5.0], [77.9, 100.1, 0.0, 4.5], [82.0, 96.5, -0.2, 4.5], [68.0, 97.4, 0.5, 5.0], [59.8, 99.2, 0.0, 5.0], [45.3, 103.3, -0.5, 5.0], [36.7, 61.2, -0.2, 5.0], [48.5, 66.6, -0.2, 4.5], [54.4, 65.7, 0.0, 5.0], [59.4, 97.9, -0.2, 4.5], [53.9, 96.5, -0.2, 4.5], [39.0, 93.8, -0.5, 4.5], [36.7, 66.6, -0.2, 5.0], [49.8, 58.5, 0.0, 5.0], [66.6, 50.8, 0.2, 5.0], [66.2, 52.1, 0.0, 4.5], [49.8, 69.3, 0.0, 4.5], [32.2, 99.7, -0.2, 4.5], [68.4, 101.0, -0.2, 5.0], [68.9, 102.9, 0.0, 5.0], [71.1, 93.8, -0.2, 5.0], [83.4, 74.8, -0.5, 5.0], [88.4, 62.1, -0.2, 5.0], [63.0, 81.1, -0.2, 5.0], [38.1, 104.7, 0.0, 5.0], [53.5, 109.2, 0.0, 4.5], [59.8, 108.8, -0.5, 4.5], [56.2, 102.9, 0.0, 4.5], [50.8, 103.3, 0.0, 5.0], [35.8, 98.3, -0.2, 5.0], [73.9, 101.0, -0.2, 4.5], [73.4, 99.7, 0.0, 4.5], [98.8, 92.9, 0.0, 4.5], [100.1, 90.6, -0.2, 4.5], [62.1, 82.5, -0.2, 4.5], [51.7, 102.0, 0.0, 4.5], [75.2, 92.9, 0.0, 4.5], [97.0, 97.4, 0.0, 4.5], [44.0, 104.2, -0.2, 4.5], [82.9, 99.7, -0.2, 4.5], [72.0, 97.4, -0.2, 4.5], [105.1, 81.1, 0.0, 4.5], [54.8, 105.1, -0.2, 4.5], [57.1, 105.1, 0.0, 4.5], [75.7, 99.7, -0.2, 4.5], [78.4, 99.7, -0.2, 4.5]]),
 leon:Object.freeze([[35.3, 104.2, -0.5, 4.5], [35.8, 107.4, -0.2, 4.5], [43.0, 104.7, -0.2, 4.5], [48.9, 106.5, 0.0, 4.5], [43.5, 103.8, 0.0, 4.5], [35.8, 104.2, 0.2, 4.5], [72.5, 101.5, -0.5, 4.5], [68.9, 101.5, 0.0, 4.5], [68.0, 101.5, -0.5, 4.5], [72.0, 101.5, -0.2, 4.5], [76.6, 102.0, 0.7, 4.5], [76.1, 101.5, 3.2, 4.5], [79.8, 90.6, 0.0, 4.5], [80.2, 91.1, 6.6, 4.5], [78.4, 91.1, 3.9, 4.5], [80.7, 89.7, -0.5, 4.5], [80.7, 90.6, 0.5, 4.5], [80.2, 91.1, 6.6, 4.5], [72.5, 81.1, 0.0, 4.5], [63.0, 92.9, -0.2, 5.0], [58.0, 84.7, -0.5, 4.5], [78.8, 94.7, 0.0, 4.5], [52.6, 109.2, 0.0, 4.5], [63.9, 83.4, -0.2, 4.5], [53.5, 87.5, 0.0, 5.0], [78.8, 97.9, 0.0, 4.5], [73.0, 100.1, 0.2, 4.5], [71.6, 100.1, 0.5, 5.0], [68.0, 101.0, 0.0, 4.5], [34.4, 101.5, 0.0, 5.0], [67.5, 96.5, -0.2, 4.5], [68.4, 93.8, 0.2, 4.5], [89.3, 95.2, -0.2, 5.0], [80.2, 88.8, 0.2, 4.5], [42.6, 101.5, 0.0, 4.5], [34.9, 103.8, -0.2, 4.5], [61.2, 78.8, 0.2, 5.0], [60.7, 83.4, 0.0, 4.5], [83.8, 110.6, 0.2, 2.7], [72.5, 111.0, 0.0, 2.3], [50.3, 83.8, 0.2, 5.0], [34.4, 103.3, 0.0, 4.5], [58.0, 77.0, 0.0, 4.5], [77.0, 99.7, -0.5, 4.5], [71.1, 111.0, -0.2, 2.3], [53.5, 111.5, 0.0, 1.8], [81.1, 91.1, -0.2, 4.5], [34.0, 102.9, -0.2, 4.5], [35.3, 104.2, 0.0, 4.5], [51.2, 104.2, -0.2, 4.5], [74.8, 104.2, 0.2, 4.5], [60.3, 103.8, -0.2, 5.0], [44.4, 103.8, 0.0, 4.5], [34.9, 103.8, 0.2, 5.0], [71.6, 53.9, 0.0, 5.0], [72.0, 51.2, -0.2, 4.5], [67.5, 55.3, 0.2, 4.5], [53.5, 55.3, -0.5, 4.5], [51.7, 82.0, 0.0, 4.5], [34.0, 98.8, -0.2, 4.5], [49.4, 78.8, -0.2, 5.0], [75.2, 69.8, 0.0, 4.5], [48.0, 111.0, 0.0, 2.3], [61.6, 70.2, -0.5, 5.0], [54.8, 79.3, -0.2, 4.5], [34.4, 101.0, 0.0, 4.5], [65.7, 94.7, 0.2, 5.0], [72.0, 93.3, 0.2, 5.0], [71.1, 94.7, -0.2, 5.0], [68.9, 94.2, 0.0, 4.5], [34.9, 104.2, 0.2, 4.5], [34.4, 103.8, 0.0, 4.5], [59.4, 61.6, -0.2, 4.5], [62.1, 56.2, -0.2, 4.5], [62.1, 56.6, -0.2, 4.5], [54.4, 99.7, 0.0, 4.5], [57.5, 99.2, -0.2, 4.5], [55.3, 99.7, -0.5, 4.5], [56.6, 53.5, -0.2, 4.5], [57.1, 56.2, 0.0, 4.5], [59.8, 56.6, 0.0, 4.5], [59.8, 55.7, 0.0, 4.5], [66.2, 61.2, 0.0, 4.5], [34.4, 102.0, 0.0, 4.5], [70.7, 94.2, 0.0, 4.5], [76.6, 92.9, 0.2, 4.5], [86.5, 102.0, -0.2, 5.0], [70.2, 72.0, -0.2, 4.5], [83.8, 87.0, -0.2, 5.0], [67.5, 82.5, -0.2, 4.5], [44.0, 106.9, 0.2, 4.1], [43.5, 106.9, 0.0, 4.1], [44.0, 106.9, 0.2, 4.1], [47.6, 106.5, 0.2, 4.1], [40.3, 106.5, 0.2, 4.1], [47.1, 106.5, 0.0, 4.1], [66.2, 101.5, 0.0, 4.5], [72.0, 102.0, -0.2, 4.5], [70.7, 90.6, 0.0, 4.5], [80.2, 88.4, -0.2, 4.5], [35.8, 104.7, -0.2, 4.5], [35.8, 104.7, 0.2, 4.5], [71.6, 101.5, 0.0, 4.5], [71.6, 101.5, 0.0, 4.5], [76.6, 101.5, 1.1, 4.5], [78.4, 101.5, 0.7, 4.5], [84.7, 91.5, 2.0, 4.5], [82.0, 92.0, 1.6, 4.5], [87.0, 98.8, 0.0, 4.5], [83.8, 109.7, -0.2, 4.5], [69.3, 107.8, -0.2, 4.5], [92.4, 105.1, 0.0, 4.5], [103.3, 109.7, 0.0, 4.5], [110.6, 103.3, 0.0, 4.5], [108.8, 107.8, 0.0, 4.5], [110.6, 82.5, 0.0, 4.5]]),
 magierin:Object.freeze([[51.2, 104.7, 0.7, 4.5], [58.0, 106.9, 0.5, 4.5], [58.9, 100.1, 0.5, 4.5], [63.9, 104.2, 0.7, 4.5], [58.0, 104.2, 0.0, 4.5], [54.8, 103.8, -0.2, 4.5], [72.5, 103.8, 0.0, 5.0], [76.1, 103.8, 0.0, 5.0], [78.8, 104.2, 0.0, 5.0], [77.5, 103.3, -0.2, 5.0], [80.2, 103.3, -0.2, 5.0], [75.7, 103.3, 0.2, 5.0], [75.2, 93.3, 0.9, 5.0], [81.1, 92.0, 1.1, 5.0], [76.6, 98.8, 1.1, 4.5], [81.1, 97.4, 0.2, 4.5], [80.2, 96.5, -0.2, 4.5], [75.7, 79.8, -0.7, 4.5], [72.0, 84.3, 0.7, 4.5], [73.0, 103.3, 0.2, 4.5], [71.6, 106.9, 0.0, 5.0], [72.5, 106.5, 0.0, 5.0], [75.2, 106.0, 0.0, 4.5], [74.3, 84.3, -0.5, 4.5], [63.9, 87.9, 0.2, 4.5], [68.4, 95.6, 0.7, 5.0], [68.0, 102.4, 1.8, 5.0], [67.5, 102.9, 1.6, 4.5], [71.6, 101.5, 0.9, 5.0], [42.1, 101.5, 0.2, 5.0], [66.6, 87.0, 0.7, 4.5], [61.6, 96.1, 0.0, 5.0], [62.1, 97.0, -6.1, 5.0], [77.5, 80.2, -0.2, 5.0], [78.8, 83.4, -2.3, 5.0], [60.3, 103.3, 0.2, 5.0], [71.6, 70.2, 0.9, 5.0], [74.8, 84.3, 1.1, 4.5], [82.9, 107.4, -0.2, 5.0], [66.6, 111.0, 0.2, 2.3], [74.3, 88.4, 0.9, 5.0], [64.3, 97.0, 0.0, 5.0], [64.3, 71.1, 0.5, 5.0], [66.2, 102.9, 0.0, 5.0], [58.9, 103.3, -0.5, 4.5], [73.9, 102.9, -0.7, 5.0], [82.9, 86.5, -0.2, 5.0], [64.8, 91.1, 0.2, 5.0], [49.8, 102.4, 0.0, 5.0], [44.9, 102.4, -0.2, 4.5], [77.5, 103.3, -0.2, 5.0], [102.9, 102.9, 0.7, 4.5], [46.7, 102.9, -0.2, 5.0], [42.1, 103.3, -0.2, 5.0], [97.0, 63.4, -0.5, 4.5], [111.5, 68.0, 0.0, 4.1], [97.0, 63.4, -0.5, 4.5], [93.3, 68.0, 0.0, 4.5], [90.6, 95.6, 0.0, 4.1], [93.8, 88.8, -0.2, 4.5], [64.3, 98.3, 0.0, 5.0], [58.5, 82.0, -0.2, 5.0], [65.2, 82.5, 0.0, 5.0], [82.5, 71.1, 0.0, 5.0], [71.6, 103.8, 0.5, 5.0], [51.2, 95.2, 0.2, 5.0], [60.7, 99.7, 0.0, 4.5], [63.0, 97.4, 0.2, 4.5], [65.7, 97.9, 0.2, 4.5], [63.0, 102.4, 0.2, 4.5], [50.3, 103.8, -0.2, 5.0], [42.1, 103.8, -0.2, 4.5], [55.3, 61.2, 2.7, 4.5], [48.5, 70.2, 0.2, 4.5], [63.4, 57.5, 0.5, 5.0], [60.7, 98.8, 1.4, 5.0], [61.6, 95.6, 0.5, 5.0], [56.2, 96.1, 0.0, 5.0], [49.8, 72.0, 1.4, 4.5], [54.4, 42.6, -0.5, 5.4], [54.4, 53.9, 0.0, 4.5], [58.0, 54.4, 0.0, 5.0], [49.8, 85.2, 0.9, 5.0], [43.5, 88.8, 0.0, 5.0], [72.0, 90.2, 0.2, 4.5], [69.3, 91.5, -0.2, 4.5], [84.7, 79.3, -0.2, 8.2], [73.4, 63.4, 0.0, 4.5], [68.4, 93.8, -0.2, 5.0], [77.0, 89.3, -0.5, 4.5], [52.6, 106.9, 0.5, 4.5], [53.9, 106.5, 0.2, 4.5], [50.3, 106.0, 0.2, 5.0], [44.4, 98.8, 0.0, 5.0], [44.0, 99.7, 0.2, 4.5], [39.0, 99.2, 0.0, 4.5], [97.9, 67.1, 0.0, 4.5], [89.3, 57.5, 0.2, 4.5], [63.0, 60.7, 0.2, 4.5], [73.9, 70.7, 0.2, 4.5], [68.4, 102.0, 0.2, 4.5], [108.8, 61.2, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [78.4, 100.6, -0.2, 4.5], [76.6, 99.7, -0.2, 4.5], [91.5, 92.9, 0.0, 4.5], [98.8, 90.6, 0.0, 4.5], [87.9, 82.5, 0.0, 4.5], [77.5, 102.0, -0.2, 4.5], [89.3, 92.9, -0.2, 4.5], [105.1, 87.0, 0.0, 4.5], [77.0, 104.2, 0.0, 4.5], [99.7, 99.7, 0.0, 4.5], [68.0, 97.4, 0.0, 4.5], [102.0, 99.7, -0.2, 4.5], [52.6, 105.1, 0.0, 4.5], [53.0, 105.1, -0.2, 4.5], [82.9, 99.7, -0.2, 4.5], [82.5, 99.7, 0.0, 4.5]]),
 marek:Object.freeze([[39.4, 109.2, 0.2, 4.5], [42.1, 106.5, 0.2, 4.5], [39.9, 109.2, 0.0, 4.5], [44.4, 104.7, -0.5, 4.5], [40.3, 109.2, -0.2, 4.5], [40.3, 104.2, -0.2, 4.5], [71.1, 98.3, -0.2, 4.5], [73.4, 98.3, 0.0, 5.0], [55.7, 99.2, -0.2, 4.5], [65.2, 99.2, -0.5, 4.5], [62.1, 99.2, -0.2, 4.5], [66.6, 97.9, -0.2, 4.5], [102.4, 99.2, 0.0, 4.1], [91.1, 103.3, -0.2, 4.5], [81.6, 104.2, -0.5, 4.5], [80.7, 104.2, 0.0, 4.1], [63.4, 104.7, 0.5, 4.1], [107.4, 100.6, -0.2, 4.5], [46.7, 83.8, -0.2, 4.5], [51.2, 105.6, -0.2, 4.5], [38.1, 92.0, 0.0, 4.5], [48.5, 105.1, -0.2, 5.0], [48.5, 104.7, -0.2, 4.5], [44.9, 84.3, -0.2, 4.5], [48.0, 75.7, -0.5, 5.0], [72.5, 91.1, -0.5, 4.5], [69.8, 101.5, -0.5, 4.5], [70.2, 102.0, -0.2, 4.5], [71.1, 101.5, -0.2, 4.5], [47.6, 102.4, -0.2, 4.5], [61.6, 98.3, -0.5, 4.5], [61.6, 92.9, 0.0, 5.0], [80.7, 102.9, 0.0, 4.5], [72.0, 82.5, 0.2, 4.5], [43.5, 103.3, 0.0, 4.5], [26.3, 104.2, 0.0, 4.5], [53.0, 84.7, -0.2, 4.5], [53.0, 84.7, -0.2, 4.5], [81.1, 103.8, -0.2, 4.5], [59.4, 110.6, -0.2, 2.7], [53.0, 107.8, -0.2, 5.0], [24.9, 100.1, 0.2, 5.0], [54.4, 84.7, -0.5, 5.0], [44.4, 106.0, -0.5, 4.5], [68.9, 111.5, 0.0, 1.8], [73.0, 82.9, 0.2, 4.5], [53.0, 103.8, 0.2, 4.5], [25.8, 104.7, -0.2, 4.5], [47.6, 104.7, 0.2, 4.5], [49.4, 94.2, 0.2, 5.0], [40.3, 103.3, -0.2, 4.5], [68.4, 96.5, -0.2, 5.0], [80.7, 98.8, 0.0, 5.0], [47.6, 104.2, -0.2, 4.5], [68.9, 53.9, 0.0, 4.5], [83.8, 56.6, 0.2, 4.5], [63.0, 55.3, -0.2, 4.5], [60.3, 59.8, -0.2, 5.0], [61.6, 74.8, 0.0, 5.0], [43.5, 97.9, 0.0, 5.0], [48.0, 66.6, 0.0, 4.5], [68.4, 72.0, -0.2, 4.5], [76.6, 93.8, -0.7, 5.0], [67.1, 58.0, 0.0, 4.5], [58.9, 74.8, 0.5, 5.0], [26.3, 102.9, 0.0, 4.5], [72.5, 97.0, 0.0, 4.5], [76.6, 90.2, 0.2, 4.5], [73.9, 94.2, -0.2, 4.5], [59.8, 97.9, 0.0, 4.5], [58.5, 98.3, -0.2, 4.5], [47.6, 103.8, -0.2, 4.5], [51.7, 83.8, 0.0, 4.5], [52.6, 73.9, 0.0, 5.0], [52.6, 74.3, 0.0, 4.5], [51.2, 99.2, -0.2, 4.5], [53.5, 98.8, 0.0, 4.5], [45.8, 98.3, -0.2, 5.0], [52.1, 77.0, -0.2, 5.0], [62.1, 62.1, -0.2, 4.5], [60.7, 61.6, -0.5, 4.5], [59.8, 60.3, -0.5, 4.5], [66.6, 63.9, -0.2, 4.5], [29.5, 104.2, -0.2, 4.5], [58.5, 100.6, -0.2, 4.5], [59.8, 97.0, 0.0, 4.5], [78.8, 85.2, 0.0, 5.0], [74.8, 56.6, -0.2, 5.0], [69.3, 67.5, -0.2, 4.5], [63.4, 67.1, 0.0, 4.5], [36.7, 105.1, -0.2, 5.0], [44.9, 111.5, -0.2, 1.8], [44.4, 105.1, -0.5, 5.0], [46.2, 105.1, 0.0, 5.0], [34.0, 105.1, -0.2, 5.0], [45.3, 106.0, 0.0, 4.5], [73.0, 104.2, 0.2, 4.5], [83.8, 55.7, 0.2, 4.5], [89.7, 99.7, 0.0, 4.5], [71.1, 46.7, 0.2, 4.5], [50.8, 91.1, 0.0, 4.5], [87.0, 71.6, 0.0, 4.5], [81.1, 64.3, -0.2, 4.5], [66.6, 82.0, -0.2, 4.5], [89.3, 101.0, -0.2, 4.5], [65.2, 99.7, 0.0, 4.5], [102.0, 92.9, -0.2, 4.5], [85.6, 90.6, -0.2, 4.5], [66.2, 82.5, 0.0, 4.5], [86.1, 102.0, 0.0, 4.5], [76.1, 92.9, 0.0, 4.5], [91.5, 97.4, 0.0, 4.5], [62.1, 104.2, -0.2, 4.5], [101.5, 99.7, 0.0, 4.5], [66.6, 97.4, -0.2, 4.5], [105.1, 98.3, 0.0, 4.5], [59.8, 105.1, 0.0, 4.5], [60.3, 105.1, -0.2, 4.5], [88.8, 99.7, 0.0, 4.5], [103.8, 99.7, -0.2, 4.5]]),
 mori:Object.freeze([[34.0, 104.2, -0.2, 5.0], [33.1, 103.3, -0.2, 4.5], [34.0, 103.3, -0.2, 5.0], [33.5, 103.3, -0.5, 4.5], [32.6, 104.2, 0.0, 5.0], [32.2, 103.8, 0.2, 4.5], [83.4, 105.1, 0.0, 5.0], [79.8, 107.4, 0.0, 5.0], [86.1, 106.5, -0.5, 4.5], [78.4, 107.4, -0.2, 4.5], [79.8, 103.3, 0.0, 4.5], [82.9, 103.3, -0.2, 5.0], [69.3, 95.2, 0.2, 4.5], [77.9, 94.7, 0.0, 4.5], [77.0, 95.2, -0.5, 4.5], [75.7, 95.6, -0.2, 4.5], [71.1, 94.7, -0.2, 4.5], [71.1, 78.8, -0.2, 5.0], [61.2, 85.2, -0.2, 4.5], [64.8, 107.8, 0.2, 5.0], [51.2, 101.0, -0.2, 4.5], [66.2, 111.5, -0.5, 1.8], [57.5, 111.5, -0.2, 1.8], [53.9, 94.7, -0.2, 4.5], [49.4, 82.0, 0.2, 4.5], [63.0, 82.9, -0.2, 4.5], [80.7, 92.9, -0.5, 4.5], [78.4, 97.9, -0.2, 4.5], [71.1, 98.8, -0.2, 5.0], [31.7, 101.0, 0.0, 4.5], [55.3, 92.0, -0.5, 4.5], [61.6, 87.9, 0.0, 5.0], [68.9, 104.7, 0.0, 5.0], [77.5, 83.4, 0.2, 5.0], [61.2, 87.5, 0.2, 4.5], [39.4, 103.8, -0.2, 5.0], [53.9, 73.0, -0.2, 5.0], [57.1, 77.5, 0.0, 5.0], [70.2, 101.5, 0.2, 5.0], [61.2, 111.0, -0.2, 2.3], [61.2, 108.3, -0.2, 5.0], [46.7, 86.1, -0.2, 5.0], [52.6, 74.8, -0.5, 5.0], [62.1, 99.7, -0.2, 4.5], [61.2, 111.0, -0.2, 2.3], [68.9, 105.6, 0.0, 5.0], [62.1, 100.1, -0.2, 5.0], [39.4, 103.8, -0.2, 5.0], [28.5, 104.7, -0.2, 4.5], [51.7, 92.4, 0.0, 4.5], [48.0, 103.3, 0.0, 4.5], [72.5, 103.3, 0.0, 4.5], [74.8, 102.9, -0.2, 5.0], [31.3, 103.3, 0.2, 5.0], [82.9, 57.5, -0.2, 4.5], [82.9, 56.6, -0.2, 4.5], [76.1, 52.6, 0.0, 4.5], [71.6, 50.3, 0.0, 5.0], [53.9, 77.0, 0.2, 5.0], [74.3, 85.2, 0.0, 4.5], [48.5, 55.3, -0.2, 5.0], [69.3, 46.2, -0.2, 4.5], [69.8, 93.3, 0.0, 5.0], [69.8, 55.3, -0.5, 5.0], [67.1, 56.6, 0.0, 5.0], [39.9, 103.3, 0.0, 5.0], [100.1, 102.0, -0.2, 4.1], [88.8, 97.4, -0.5, 4.1], [82.9, 98.3, 0.2, 4.5], [91.5, 102.4, 0.0, 4.1], [90.6, 102.4, 0.0, 4.1], [81.6, 97.4, -0.5, 4.1], [43.5, 63.9, -0.5, 5.0], [43.5, 60.3, -0.5, 4.5], [42.6, 60.7, 0.0, 4.5], [44.4, 94.2, 0.0, 4.5], [45.8, 93.8, -0.2, 4.5], [44.4, 97.4, 0.0, 4.5], [44.4, 70.7, 0.0, 4.5], [53.0, 52.1, -0.2, 4.5], [55.7, 45.3, -0.2, 4.5], [57.5, 45.8, -0.2, 5.0], [54.8, 62.5, -0.2, 4.5], [33.1, 102.9, -0.2, 4.5], [85.6, 101.0, -0.2, 4.5], [95.2, 101.5, 0.0, 4.5], [79.8, 95.2, -0.5, 4.5], [80.2, 78.4, -0.2, 5.0], [82.9, 103.3, -0.2, 4.5], [73.4, 82.0, -0.5, 4.5], [35.8, 103.3, -0.2, 4.5], [35.8, 107.8, -0.2, 4.5], [39.0, 103.8, 0.0, 4.5], [44.4, 103.8, 0.0, 4.5], [43.5, 102.9, 0.0, 4.5], [34.9, 103.3, -0.2, 5.0], [90.6, 57.1, 0.0, 4.5], [82.5, 52.1, 0.0, 4.5], [44.4, 62.5, 0.0, 4.5], [80.2, 51.7, 0.2, 4.5], [81.1, 54.4, -0.2, 4.5], [70.2, 97.9, -0.2, 4.5], [73.9, 103.3, -0.2, 4.5], [53.9, 42.1, -0.2, 4.5], [94.2, 93.3, 0.0, 4.5], [58.5, 74.8, 0.2, 4.5], [74.3, 46.2, 0.0, 4.5], [66.6, 44.9, -0.2, 4.5], [48.5, 39.4, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [80.2, 101.0, -0.2, 4.5], [58.0, 99.7, 0.0, 4.5], [103.8, 92.9, -0.2, 4.5], [98.8, 90.6, 0.0, 4.5], [73.4, 82.5, 0.0, 4.5], [73.0, 102.0, -0.2, 4.5], [77.0, 92.9, 0.0, 4.5], [93.3, 97.4, 0.0, 4.5], [63.4, 104.2, 0.0, 4.5], [94.7, 99.7, -0.2, 4.5], [69.3, 97.4, -0.2, 4.5], [105.1, 94.7, 0.0, 4.5], [50.8, 105.1, 0.0, 4.5], [53.9, 105.1, -0.2, 4.5], [86.1, 99.7, 0.0, 4.5], [86.1, 99.7, 0.0, 4.5]]),
 ninja:Object.freeze([[41.7, 104.7, -0.5, 4.5], [42.1, 104.2, -0.2, 4.5], [44.4, 102.4, 0.0, 4.5], [42.1, 103.8, 0.2, 4.5], [41.7, 103.8, -0.5, 4.5], [44.4, 103.8, 0.0, 4.5], [76.1, 104.7, 0.0, 4.5], [75.7, 106.0, 0.2, 4.5], [82.0, 106.9, -0.2, 4.5], [87.0, 106.9, 0.0, 4.5], [77.5, 105.1, 0.2, 5.0], [75.2, 103.8, 0.0, 5.0], [77.9, 100.1, 0.0, 5.0], [79.3, 99.7, 0.2, 5.0], [82.9, 93.3, -0.2, 4.5], [81.1, 93.3, -0.2, 4.5], [81.1, 92.9, -0.2, 4.5], [76.1, 96.1, 0.0, 5.0], [61.2, 88.8, -0.2, 4.5], [62.5, 107.8, 0.0, 4.5], [64.8, 93.8, -0.2, 5.0], [73.9, 103.3, -0.2, 4.5], [68.9, 110.6, 0.0, 2.7], [58.5, 92.0, 0.2, 5.0], [59.4, 80.2, -0.2, 5.0], [77.5, 84.7, -0.2, 4.5], [79.3, 94.2, -0.2, 4.5], [81.1, 93.8, -0.2, 4.5], [82.5, 93.8, 0.0, 4.5], [55.7, 103.3, -0.2, 5.0], [53.0, 111.5, -0.2, 1.8], [72.5, 106.9, -0.5, 5.0], [42.1, 111.0, -0.2, 2.3], [94.2, 85.6, 0.0, 5.0], [92.0, 81.6, -0.7, 5.0], [69.8, 103.8, -0.5, 4.5], [53.5, 80.2, 0.0, 4.5], [76.1, 81.6, 0.0, 4.5], [82.0, 111.0, -0.2, 2.3], [62.1, 110.6, -0.2, 2.7], [71.1, 87.9, -0.2, 5.0], [69.8, 103.3, -0.5, 4.5], [55.3, 76.1, 0.0, 5.0], [61.2, 102.9, -0.2, 5.0], [53.5, 110.6, 0.0, 2.7], [35.3, 111.0, 0.0, 2.3], [90.2, 87.9, -0.2, 4.5], [69.3, 102.9, -0.2, 4.5], [43.0, 111.5, -0.2, 1.8], [53.5, 111.0, 0.0, 4.5], [78.4, 111.5, -0.2, 1.8], [85.2, 110.6, 0.0, 2.7], [56.2, 111.5, 0.0, 4.5], [41.7, 111.5, 0.0, 1.8], [82.5, 53.0, 0.0, 4.5], [82.9, 69.3, -0.2, 6.3], [59.4, 67.1, 0.2, 5.0], [44.9, 71.6, 0.2, 5.0], [49.8, 90.2, 0.5, 5.0], [56.2, 103.8, -0.5, 5.0], [60.7, 97.0, 0.0, 5.0], [66.6, 95.2, 0.2, 4.5], [56.6, 111.0, -0.2, 2.3], [83.8, 68.4, -0.2, 5.0], [76.6, 82.0, -0.2, 5.0], [69.8, 103.3, -0.5, 5.0], [93.3, 97.9, 0.0, 4.1], [88.8, 97.0, -0.5, 4.5], [95.2, 102.4, 0.0, 4.1], [98.8, 102.4, 0.0, 4.1], [92.4, 96.1, 0.5, 4.5], [96.5, 102.4, -0.2, 4.1], [53.5, 68.0, 0.0, 4.5], [53.0, 60.7, 0.2, 4.5], [52.6, 61.6, 0.0, 4.5], [46.7, 93.8, -0.7, 4.5], [46.2, 94.7, -0.5, 4.5], [46.2, 93.8, -0.5, 4.5], [53.5, 58.9, 0.0, 5.0], [56.2, 53.5, 0.0, 4.5], [47.1, 44.9, -0.5, 4.5], [61.2, 46.7, 0.2, 4.5], [53.9, 64.3, -0.2, 5.0], [46.2, 86.1, 0.0, 4.5], [52.1, 105.6, 0.2, 4.5], [53.9, 107.8, 0.2, 5.0], [59.8, 104.2, 0.0, 4.5], [66.6, 77.5, 0.2, 4.5], [80.2, 75.2, -0.2, 5.0], [65.7, 82.5, -0.2, 4.5], [40.3, 101.5, -0.2, 4.5], [42.6, 106.5, 0.0, 4.5], [41.7, 106.5, 0.0, 4.5], [48.9, 106.5, 0.0, 5.0], [48.0, 106.5, 0.0, 5.0], [56.2, 101.0, -0.5, 4.5], [83.8, 108.8, 0.2, 4.5], [59.4, 83.4, 0.7, 4.5], [63.9, 105.6, 0.2, 5.0], [77.9, 111.5, 0.0, 4.5], [109.7, 88.4, 0.0, 4.5], [59.4, 58.5, -0.2, 4.5], [70.2, 111.5, -1.1, 4.5], [40.0, 100.0, 0.0, 4.5], [77.9, 101.0, 0.0, 4.5], [62.5, 99.7, 0.0, 4.5], [94.2, 92.9, 0.0, 4.5], [86.5, 90.6, -0.2, 4.5], [70.2, 82.5, -0.2, 4.5], [70.2, 102.0, -0.2, 4.5], [65.7, 92.9, -0.2, 4.5], [91.1, 97.4, -0.2, 4.5], [49.8, 104.2, 0.0, 4.5], [99.7, 99.7, 0.0, 4.5], [59.8, 97.4, 0.0, 4.5], [105.1, 96.5, 0.0, 4.5], [47.1, 105.1, 0.0, 4.5], [54.8, 105.1, -0.2, 4.5], [91.5, 99.7, 0.0, 4.5], [78.8, 99.7, 0.0, 4.5]]),
 piratin:Object.freeze([[34.0, 103.8, 0.2, 4.5], [34.4, 103.8, 0.0, 4.5], [43.0, 93.8, 0.2, 4.5], [36.7, 104.2, 0.2, 4.5], [35.3, 103.8, 0.0, 4.5], [35.3, 103.8, 0.0, 4.5], [79.3, 104.2, -0.2, 4.5], [80.7, 106.0, 0.0, 4.5], [80.2, 105.1, 0.2, 5.0], [97.4, 107.4, -0.2, 4.5], [81.1, 104.2, 0.2, 5.0], [77.5, 104.2, -0.2, 4.5], [79.8, 99.7, 0.0, 4.1], [72.0, 107.4, -0.2, 4.5], [85.6, 103.8, 0.2, 4.5], [97.4, 103.8, 0.2, 4.5], [95.2, 104.2, 0.0, 4.1], [98.3, 104.2, -0.2, 4.1], [80.2, 80.7, -0.2, 4.5], [75.7, 108.3, 0.2, 4.5], [80.7, 104.7, 0.5, 5.0], [80.7, 103.3, 0.0, 4.5], [77.5, 104.2, 0.2, 4.5], [76.1, 85.6, 0.0, 5.0], [58.5, 87.9, -0.2, 5.0], [80.2, 95.2, -0.2, 5.0], [78.4, 100.6, 0.2, 5.0], [77.0, 101.5, 0.5, 4.5], [84.3, 100.1, 0.0, 4.5], [47.6, 102.0, -0.2, 4.5], [58.9, 104.7, -0.5, 5.0], [63.9, 104.2, -0.2, 5.0], [63.9, 104.7, -0.2, 4.5], [102.9, 97.0, 0.2, 4.5], [91.5, 89.7, 0.0, 5.0], [49.4, 104.2, -0.2, 4.5], [71.6, 80.7, -0.5, 4.5], [78.4, 91.5, -0.2, 5.0], [82.9, 111.0, 0.2, 2.3], [74.3, 111.0, 0.0, 2.3], [94.7, 89.7, -0.2, 4.5], [49.8, 102.4, -0.5, 4.5], [61.6, 80.2, -0.5, 5.0], [63.9, 98.8, 0.2, 4.5], [51.7, 111.5, 0.0, 1.8], [44.0, 111.0, -0.2, 2.3], [92.9, 92.0, -0.2, 5.0], [49.4, 102.9, -0.2, 5.0], [50.8, 102.4, 0.0, 4.5], [54.4, 104.2, 0.0, 4.5], [84.3, 102.9, 0.0, 4.5], [96.1, 100.6, 7.2, 5.0], [52.1, 104.7, 0.2, 4.5], [47.6, 103.8, 0.2, 4.5], [109.7, 54.4, 0.0, 4.1], [109.7, 33.5, 0.0, 4.1], [109.7, 47.6, 0.0, 4.1], [99.7, 73.9, 0.5, 4.1], [100.6, 73.9, 0.0, 4.1], [97.4, 73.9, 0.2, 4.1], [70.2, 73.0, 0.2, 4.5], [64.8, 69.3, -0.2, 4.5], [90.2, 80.7, -0.2, 5.4], [44.0, 110.6, -0.2, 2.7], [86.5, 71.1, -0.2, 4.5], [49.4, 102.9, -0.2, 5.0], [71.1, 98.8, -0.2, 5.0], [77.9, 96.1, 0.5, 4.5], [75.2, 98.3, 0.0, 4.5], [69.3, 98.3, 0.2, 4.5], [52.1, 103.8, -0.2, 4.5], [47.1, 104.2, 0.0, 4.5], [60.3, 60.3, 0.2, 4.5], [54.8, 63.4, 0.2, 4.5], [58.9, 59.4, 0.0, 4.5], [50.3, 89.3, 0.2, 4.5], [51.7, 89.3, 0.0, 4.5], [50.3, 88.8, -0.2, 5.0], [62.5, 61.6, 0.5, 4.5], [54.4, 53.5, 0.0, 4.5], [62.1, 54.8, -0.2, 4.5], [63.4, 54.8, -0.5, 4.5], [54.8, 83.8, 0.2, 5.0], [50.8, 85.6, 0.0, 4.5], [74.3, 110.6, 0.0, 2.7], [70.7, 111.5, 0.0, 1.8], [80.2, 104.2, -0.2, 4.5], [86.1, 73.9, 0.0, 4.5], [81.6, 77.5, 0.0, 5.0], [82.0, 69.8, -0.2, 4.5], [31.3, 101.5, 0.2, 4.5], [54.8, 106.9, 0.2, 4.5], [57.1, 106.9, 0.5, 4.5], [46.2, 100.6, 0.5, 4.5], [45.3, 100.1, 0.5, 5.0], [48.5, 100.6, 0.2, 4.5], [96.1, 54.4, 0.0, 4.5], [82.0, 44.0, 0.2, 4.5], [99.2, 51.2, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [93.3, 101.0, 0.0, 4.5], [58.9, 99.7, 0.0, 4.5], [84.7, 92.9, -0.2, 4.5], [85.2, 90.6, 0.0, 4.5], [60.7, 82.5, 0.0, 4.5], [44.4, 102.0, 0.0, 4.5], [73.0, 92.9, -0.2, 4.5], [105.1, 92.9, 0.0, 4.5], [52.6, 104.2, 0.0, 4.5], [83.8, 99.7, -0.2, 4.5], [62.5, 97.0, 0.0, 4.5], [105.1, 88.4, 0.0, 4.5], [46.2, 104.7, 0.0, 4.5], [51.7, 105.1, 0.0, 4.5], [82.5, 99.7, 0.0, 4.5], [95.2, 99.7, 0.0, 4.5]]),
 rennfahrerin:Object.freeze([[41.2, 103.8, -0.2, 4.5], [40.8, 99.2, 0.0, 4.5], [42.1, 104.7, -0.2, 4.5], [42.6, 102.9, 0.0, 4.5], [42.6, 101.5, 0.0, 4.5], [40.3, 103.8, -0.2, 4.5], [62.1, 103.3, -0.2, 4.5], [44.9, 103.3, -0.2, 4.5], [58.9, 102.9, 0.0, 4.5], [53.5, 102.4, 0.0, 4.5], [73.9, 102.9, -0.2, 4.5], [52.6, 103.8, -0.5, 4.5], [67.5, 89.7, 0.2, 4.5], [74.3, 89.3, 0.0, 5.0], [80.2, 90.2, -0.2, 4.5], [79.8, 89.7, 0.0, 5.0], [73.9, 89.7, -0.2, 4.5], [67.5, 90.2, -0.2, 4.5], [47.1, 85.2, -0.5, 4.5], [42.6, 99.2, 0.0, 5.0], [51.2, 102.9, -0.2, 4.5], [79.8, 91.1, 0.0, 4.5], [59.8, 101.5, 0.0, 4.5], [47.6, 86.5, -0.2, 4.5], [50.8, 87.9, -0.5, 5.0], [63.9, 87.5, -0.2, 5.0], [66.6, 96.5, 0.2, 5.0], [64.3, 98.8, 0.0, 5.0], [71.1, 101.5, -0.2, 5.0], [34.0, 103.8, -0.2, 5.0], [54.8, 111.5, 0.2, 1.8], [55.7, 111.0, -0.2, 2.3], [80.7, 92.9, 0.0, 5.0], [83.8, 82.0, -0.2, 4.5], [34.9, 100.1, 0.2, 5.0], [22.7, 104.2, 0.0, 4.5], [56.6, 80.2, -0.2, 5.0], [56.2, 84.3, -0.5, 5.0], [80.2, 100.1, -0.2, 4.5], [61.6, 111.5, 0.0, 1.8], [63.4, 105.1, 0.0, 4.5], [22.7, 103.8, 0.0, 4.5], [60.3, 77.5, -0.2, 4.5], [56.2, 97.0, 0.0, 5.0], [70.2, 109.2, 0.2, 5.0], [61.6, 111.0, 0.0, 2.3], [76.6, 80.2, 0.2, 5.0], [22.2, 104.2, 0.2, 4.5], [33.5, 103.8, 0.0, 4.5], [44.9, 98.3, 0.2, 4.5], [52.1, 103.8, -0.2, 5.0], [76.6, 103.3, -0.2, 5.0], [79.8, 103.8, 0.0, 4.5], [34.0, 103.8, -0.2, 4.5], [109.7, 61.6, 0.0, 4.5], [92.0, 73.9, 0.2, 4.1], [109.7, 31.7, 0.0, 4.1], [57.5, 73.9, -0.2, 4.1], [53.9, 73.4, 0.2, 4.5], [86.5, 73.4, -0.2, 5.0], [51.2, 63.4, 0.2, 4.5], [76.6, 54.8, -0.2, 4.5], [67.1, 85.2, 0.0, 5.0], [72.0, 52.1, -0.2, 4.5], [70.2, 53.0, 0.2, 4.5], [22.2, 102.4, -0.2, 5.0], [58.0, 103.3, 0.0, 4.5], [71.6, 97.0, 0.0, 4.5], [66.2, 94.2, 0.5, 4.5], [60.7, 99.2, 0.0, 5.0], [60.7, 99.2, 0.0, 5.0], [33.5, 103.8, 0.0, 5.0], [50.8, 87.0, 0.0, 4.5], [51.2, 76.6, -0.2, 4.5], [47.1, 77.0, 0.0, 4.5], [48.0, 101.0, 0.0, 4.5], [46.2, 100.1, 0.0, 4.5], [44.9, 98.8, -0.2, 4.5], [64.8, 92.4, -0.2, 4.5], [53.0, 71.1, -0.2, 4.5], [93.8, 60.3, -0.2, 4.5], [83.8, 94.2, 0.2, 4.5], [74.3, 65.2, 0.0, 4.5], [42.1, 100.1, -0.2, 4.5], [63.0, 91.5, -0.2, 4.5], [77.9, 91.1, 0.0, 5.0], [80.2, 75.2, -0.2, 4.5], [71.1, 75.7, -0.2, 4.5], [80.2, 87.5, -0.2, 4.5], [60.7, 81.1, 0.0, 5.0], [41.7, 102.9, 0.0, 4.5], [56.2, 107.8, 0.0, 4.5], [50.3, 106.5, -0.2, 4.5], [47.6, 103.8, -0.2, 4.5], [44.4, 105.6, 0.0, 4.5], [49.4, 102.0, -0.2, 4.5], [87.5, 77.5, 0.2, 4.5], [87.0, 75.2, 0.5, 4.5], [84.7, 96.5, -0.2, 4.5], [109.7, 48.5, 0.0, 4.5], [48.9, 100.1, 0.0, 4.5], [89.7, 108.8, 0.0, 4.5], [93.3, 105.6, 0.0, 4.5], [34.9, 60.7, 0.2, 4.5], [90.2, 90.2, -0.2, 4.5], [73.4, 54.4, 0.0, 4.5], [91.1, 58.0, 0.2, 4.5], [74.3, 109.2, 0.0, 4.5], [109.7, 68.4, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [75.7, 101.0, -0.2, 4.5], [53.0, 99.7, -0.2, 4.5], [92.0, 92.9, -0.2, 4.5], [92.4, 90.6, 0.0, 4.5], [57.1, 82.5, 0.0, 4.5], [81.1, 102.0, -0.2, 4.5], [65.2, 92.9, 0.0, 4.5], [102.4, 97.4, 0.0, 4.5], [51.7, 104.2, 0.0, 4.5], [97.0, 99.7, 0.0, 4.5], [64.3, 97.4, 0.0, 4.5], [105.1, 94.2, 0.0, 4.5], [44.0, 105.1, -0.2, 4.5], [44.4, 105.1, 0.0, 4.5], [93.8, 99.7, -0.2, 4.5], [94.2, 99.7, 0.0, 4.5]]),
 ritter:Object.freeze([[45.3, 104.7, 0.0, 4.5], [44.4, 105.6, 0.0, 4.5], [44.0, 104.7, -0.2, 4.5], [56.2, 104.2, -0.5, 4.5], [55.3, 104.2, -0.5, 4.5], [46.7, 104.2, -0.2, 4.5], [73.9, 105.1, 0.2, 4.5], [98.3, 101.5, 0.2, 5.0], [76.6, 106.0, -0.2, 4.5], [81.6, 105.1, -0.5, 4.5], [77.0, 104.7, 0.0, 5.0], [77.5, 104.2, -0.2, 4.5], [85.2, 90.2, 0.0, 4.5], [91.5, 87.0, 0.0, 5.0], [93.3, 87.5, 0.0, 5.0], [92.4, 86.1, 0.0, 5.0], [89.3, 87.0, -0.2, 4.5], [87.9, 87.5, 0.0, 4.5], [63.4, 98.3, 0.0, 4.5], [69.3, 104.7, -0.2, 4.5], [72.5, 110.6, 0.0, 2.7], [79.3, 107.8, -0.2, 4.5], [77.5, 105.1, -0.2, 4.5], [71.6, 94.2, -0.5, 5.4], [66.6, 87.0, -0.2, 5.0], [81.6, 95.2, 0.0, 5.0], [80.2, 97.9, -0.2, 5.0], [80.2, 98.3, -0.2, 4.5], [78.8, 99.2, 0.0, 5.0], [76.6, 103.3, -0.2, 4.5], [52.6, 104.7, 0.0, 5.0], [72.0, 95.2, -0.2, 5.0], [68.4, 110.6, -0.2, 2.7], [93.8, 89.3, -0.2, 5.0], [81.6, 90.2, -0.5, 4.5], [51.7, 103.8, 0.0, 4.5], [56.2, 82.9, -0.5, 5.0], [57.1, 92.0, -0.5, 5.0], [66.2, 111.0, -0.5, 2.3], [61.6, 111.5, -0.5, 1.8], [63.4, 92.4, -0.5, 5.0], [50.3, 99.7, 0.2, 5.0], [63.9, 85.2, -0.2, 5.0], [72.0, 87.0, -0.7, 5.0], [52.1, 111.0, -0.2, 2.3], [53.0, 110.6, -0.2, 2.7], [92.4, 89.7, -0.5, 5.0], [50.8, 100.1, 0.0, 5.0], [44.4, 101.5, 0.0, 5.0], [52.1, 102.0, 0.2, 5.0], [79.8, 102.0, -0.5, 5.0], [81.1, 102.0, -0.2, 5.0], [48.0, 100.1, 0.0, 5.4], [53.0, 103.8, -0.2, 5.0], [109.7, 65.2, 0.0, 4.1], [109.7, 63.0, 0.0, 4.1], [109.7, 73.9, 0.0, 4.1], [109.7, 70.2, 0.0, 4.1], [109.7, 68.4, 0.0, 4.1], [70.7, 86.1, 0.0, 4.5], [54.8, 92.4, 0.2, 5.0], [55.3, 92.4, 0.0, 5.0], [76.1, 72.5, 0.0, 5.0], [87.0, 106.9, 0.0, 5.0], [82.5, 76.6, 0.0, 5.0], [51.7, 102.9, 0.0, 4.5], [73.0, 101.5, -0.2, 5.0], [77.9, 100.1, 0.0, 4.5], [76.1, 100.1, 0.0, 5.0], [70.7, 100.6, -0.5, 4.5], [53.0, 104.7, -0.2, 4.5], [51.7, 104.2, 0.0, 4.5], [57.5, 62.1, 0.2, 5.0], [58.0, 54.8, 0.0, 4.5], [57.5, 55.3, -0.2, 5.0], [56.2, 98.3, 0.0, 4.5], [56.6, 98.3, -0.2, 4.5], [53.5, 97.4, 0.0, 4.5], [57.5, 63.4, -0.2, 4.5], [57.1, 58.5, -0.5, 4.5], [56.2, 63.9, 0.0, 5.0], [54.8, 64.3, -0.2, 4.5], [63.9, 58.5, 0.2, 4.5], [45.3, 98.8, -0.5, 4.5], [71.1, 102.0, -0.2, 5.0], [74.3, 100.6, 0.0, 4.5], [85.6, 94.2, -0.2, 4.5], [92.4, 90.2, 0.0, 4.5], [92.9, 86.5, -0.2, 4.5], [73.4, 90.6, 0.0, 5.0], [50.3, 98.3, -0.2, 5.0], [73.4, 108.8, 0.0, 4.5], [72.5, 108.3, -0.5, 5.0], [61.2, 98.8, -0.2, 4.5], [57.1, 98.3, -0.5, 4.5], [56.2, 98.3, -0.5, 5.0], [104.7, 82.9, -0.2, 4.5], [77.9, 94.2, 0.0, 4.5], [108.3, 70.2, -0.2, 4.5], [96.1, 75.2, 0.0, 4.5], [94.7, 59.4, 0.2, 4.5], [104.7, 70.7, -0.2, 4.5], [109.2, 65.2, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [74.3, 101.0, 0.0, 4.5], [63.9, 99.7, -0.2, 4.5], [87.9, 92.9, 0.0, 4.5], [86.5, 90.6, -0.2, 4.5], [59.8, 82.5, 0.0, 4.5], [66.2, 102.0, 0.0, 4.5], [72.5, 92.9, 0.0, 4.5], [105.1, 85.2, 0.0, 4.5], [44.9, 104.2, -0.2, 4.5], [88.4, 99.7, -0.2, 4.5], [65.2, 97.0, 0.0, 5.0], [105.1, 90.2, 0.0, 4.5], [57.1, 105.1, 0.0, 4.5], [61.6, 104.7, 0.0, 5.0], [79.3, 99.7, -0.2, 4.5], [78.8, 99.7, 0.0, 4.5]]),
 roboter:Object.freeze([[31.3, 111.0, 0.2, 2.3], [32.2, 111.0, -0.2, 2.3], [31.7, 111.5, -0.5, 1.8], [31.3, 111.5, 0.2, 1.8], [32.6, 91.5, 0.0, 4.5], [27.6, 95.2, -0.2, 4.5], [57.5, 106.0, -0.2, 5.0], [51.7, 105.6, 0.0, 5.0], [42.6, 106.9, 0.0, 4.5], [76.6, 104.7, -0.2, 5.0], [73.0, 105.6, -0.2, 4.5], [75.7, 103.3, -0.2, 4.5], [77.9, 92.9, 0.0, 4.5], [83.8, 94.2, 0.2, 4.5], [91.5, 93.3, 0.0, 5.0], [71.6, 101.5, 0.0, 4.5], [80.7, 84.3, 0.0, 4.5], [74.8, 84.3, -0.2, 5.0], [51.7, 82.9, 0.0, 5.0], [66.2, 106.5, 0.0, 4.5], [40.8, 89.3, 0.0, 4.5], [62.1, 104.2, -0.2, 5.0], [64.3, 99.7, 0.0, 4.5], [48.5, 85.2, 0.2, 5.0], [47.6, 80.2, -0.2, 4.5], [69.8, 82.5, 0.0, 5.0], [70.7, 94.7, 0.0, 5.0], [69.8, 95.2, 0.0, 4.5], [70.2, 101.0, -0.2, 4.5], [38.1, 102.9, 0.0, 5.0], [52.6, 97.9, 0.0, 4.5], [66.2, 94.2, 0.0, 4.5], [71.6, 97.9, 0.0, 4.5], [63.4, 97.9, 0.0, 4.5], [77.9, 98.3, 0.0, 4.5], [31.7, 103.3, 0.0, 4.5], [64.8, 81.1, -0.2, 4.5], [63.0, 81.1, 0.2, 4.5], [81.6, 102.9, 0.0, 4.5], [58.0, 111.0, 0.5, 2.3], [54.4, 87.0, 0.5, 4.5], [40.8, 103.8, 0.0, 4.5], [44.4, 76.6, 0.0, 5.0], [64.3, 104.2, 0.0, 5.0], [65.2, 107.8, 0.0, 4.5], [61.2, 111.5, -0.2, 1.8], [55.3, 93.3, 0.0, 4.5], [31.3, 103.8, 0.2, 4.5], [37.6, 105.1, 0.2, 5.0], [48.0, 100.1, 0.0, 5.0], [48.0, 103.8, 0.5, 5.0], [75.2, 103.3, 0.0, 4.5], [70.2, 103.8, -0.2, 4.5], [42.1, 103.8, 0.2, 4.5], [74.8, 56.6, -0.2, 5.0], [72.5, 55.3, 0.5, 4.5], [68.0, 54.8, 0.0, 4.5], [49.4, 83.8, -0.2, 5.0], [44.4, 98.8, -0.5, 4.5], [43.5, 100.6, 0.0, 4.5], [59.4, 62.5, -0.2, 4.5], [81.1, 51.7, -0.2, 5.0], [72.5, 59.8, 0.0, 5.0], [54.4, 51.7, 0.0, 4.5], [43.5, 73.0, 0.5, 4.5], [27.2, 88.8, -2.3, 4.5], [62.5, 99.2, 0.0, 4.5], [76.6, 95.2, 0.2, 4.5], [71.1, 96.1, -0.2, 5.0], [58.9, 99.2, 0.0, 5.0], [55.3, 103.3, 0.0, 4.5], [37.6, 103.8, 0.2, 4.5], [48.0, 106.9, -0.5, 4.5], [47.6, 92.0, -0.2, 4.5], [49.4, 84.3, 0.2, 5.0], [56.6, 105.6, -0.2, 4.5], [60.7, 105.1, 0.0, 4.5], [57.5, 103.8, -0.2, 4.5], [53.9, 61.6, -0.2, 4.5], [63.4, 42.6, -0.5, 4.5], [67.1, 46.7, -0.5, 4.5], [67.1, 44.9, 0.0, 4.5], [61.6, 58.9, 0.0, 4.5], [31.3, 102.4, 0.2, 4.5], [63.4, 96.1, 0.0, 4.5], [77.9, 100.6, 0.0, 4.5], [87.9, 77.0, 0.0, 4.5], [79.8, 54.4, 0.5, 4.5], [76.1, 58.9, 0.0, 5.0], [59.8, 71.1, 0.0, 4.5], [44.9, 108.3, 0.2, 4.5], [61.6, 111.0, -0.5, 2.3], [54.4, 106.5, 0.0, 4.5], [54.4, 107.4, 0.0, 4.5], [53.9, 107.4, -0.2, 4.5], [55.3, 105.6, 0.0, 4.5], [74.8, 55.7, -0.2, 4.5], [58.0, 49.8, 0.0, 4.5], [81.6, 59.4, 0.0, 4.5], [70.2, 60.3, 0.2, 4.5], [74.3, 69.8, 0.0, 4.5], [53.0, 108.8, 0.2, 4.5], [73.0, 67.5, 0.2, 4.5], [73.0, 77.5, 0.2, 4.5], [63.4, 77.9, 0.0, 4.5], [54.8, 58.5, 0.2, 4.5], [109.7, 92.9, 0.0, 4.5], [61.2, 64.3, -0.2, 4.5], [78.8, 61.6, 0.0, 4.5], [86.5, 48.9, -0.2, 4.5], [68.4, 53.5, -0.2, 4.5], [101.0, 44.4, -0.2, 4.5], [63.9, 81.6, 0.2, 4.5], [90.2, 52.6, -0.2, 4.5], [77.9, 87.5, 0.0, 4.5], [63.9, 82.5, 0.2, 4.5], [98.3, 82.0, 0.2, 4.5], [109.7, 90.2, 0.0, 4.5], [70.2, 66.2, -0.2, 4.5], [62.1, 50.3, 0.2, 4.5], [87.9, 83.8, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [89.7, 101.0, 0.0, 4.5], [58.0, 99.2, 0.0, 4.5], [99.2, 92.9, -0.2, 4.5], [88.8, 90.6, 0.0, 4.5], [47.6, 82.0, -0.2, 4.5], [57.5, 102.0, -0.2, 4.5], [69.3, 92.9, -0.2, 4.5], [105.1, 92.9, 0.0, 4.5], [47.1, 104.2, 0.0, 4.5], [89.7, 99.2, 0.0, 4.5], [71.6, 97.4, 0.0, 4.5], [105.1, 92.0, 0.0, 4.5], [46.7, 105.1, -0.2, 4.5], [54.8, 105.1, -0.2, 4.5], [59.4, 99.7, -0.2, 4.5], [91.1, 99.7, -0.2, 4.5]]),
 samurai:Object.freeze([[59.8, 106.0, 0.0, 4.5], [61.6, 105.6, 0.0, 4.5], [60.3, 104.2, -0.2, 4.5], [62.1, 106.5, -0.2, 4.5], [60.7, 104.2, 0.0, 4.5], [56.6, 103.8, -0.2, 4.5], [74.8, 103.3, 0.2, 4.5], [74.8, 105.1, -0.2, 5.0], [74.8, 106.5, 0.2, 5.0], [73.9, 102.9, -0.2, 5.0], [75.2, 103.8, 0.0, 4.5], [72.5, 103.3, 0.0, 5.0], [81.1, 90.6, -0.2, 4.5], [80.2, 90.2, -0.2, 5.0], [79.3, 90.2, -0.2, 5.0], [77.0, 90.6, -0.5, 5.0], [73.9, 90.2, -0.2, 5.0], [68.9, 89.7, -0.5, 4.5], [70.7, 77.9, 0.0, 5.0], [73.4, 101.0, 0.0, 5.0], [73.9, 106.0, -0.2, 4.5], [69.8, 106.5, -0.5, 4.5], [70.7, 101.0, 0.0, 4.5], [65.7, 83.4, -0.2, 4.5], [67.1, 90.2, 0.0, 5.0], [77.0, 97.9, 0.0, 4.5], [81.6, 98.8, 0.0, 4.5], [81.1, 98.8, -0.2, 4.5], [81.6, 97.0, 0.0, 4.5], [50.8, 100.1, 0.0, 4.5], [75.2, 104.7, 0.0, 4.5], [76.1, 101.0, 0.0, 4.5], [61.6, 111.0, -0.5, 2.3], [89.7, 95.2, -0.5, 4.5], [95.2, 91.1, 0.0, 4.5], [82.0, 104.2, -0.2, 4.5], [77.9, 82.0, 0.0, 4.5], [84.3, 82.5, 0.0, 4.5], [86.5, 111.0, 0.2, 2.3], [72.5, 111.0, 0.0, 2.3], [90.2, 94.7, -0.2, 4.5], [79.8, 103.8, -0.5, 5.0], [76.6, 87.9, -0.2, 4.5], [60.7, 102.0, 0.0, 4.5], [64.8, 107.8, -0.2, 4.5], [57.5, 111.5, 0.2, 1.8], [95.2, 77.0, 0.0, 5.0], [81.1, 103.8, -0.7, 4.5], [58.5, 105.1, -0.2, 4.5], [64.8, 103.3, -0.2, 4.5], [81.6, 102.9, 0.0, 5.0], [73.0, 102.9, 0.2, 5.0], [56.6, 102.9, -0.2, 4.5], [50.3, 103.8, -0.2, 4.5], [109.7, 49.8, 0.0, 4.5], [109.7, 73.4, 0.0, 4.1], [83.8, 54.4, 0.2, 4.5], [67.5, 70.2, 0.2, 4.1], [69.8, 73.9, 0.0, 4.1], [72.0, 73.9, -0.2, 4.1], [52.6, 78.8, 0.0, 5.0], [69.8, 70.7, -0.5, 4.5], [85.2, 103.3, -0.5, 5.0], [89.7, 67.5, 0.0, 4.5], [87.0, 77.0, 0.0, 4.5], [76.6, 106.5, -0.7, 5.0], [72.5, 102.0, 0.0, 5.0], [73.9, 98.3, 0.2, 5.0], [68.9, 99.7, 0.0, 4.5], [63.4, 101.5, -0.5, 4.5], [62.5, 100.1, -0.5, 5.0], [48.5, 102.9, -0.2, 4.5], [63.0, 76.1, 0.2, 4.5], [66.6, 58.5, -0.2, 4.5], [66.6, 58.5, -0.7, 4.5], [64.3, 102.4, 0.0, 4.5], [63.9, 102.0, -0.2, 5.0], [60.7, 102.0, 0.0, 5.0], [64.8, 70.7, -0.7, 5.0], [65.7, 57.5, -0.2, 4.5], [59.4, 50.3, -0.2, 5.0], [60.3, 45.8, -0.2, 5.0], [56.6, 69.3, -0.2, 5.0], [54.4, 87.0, -0.5, 5.0], [76.6, 87.5, -0.2, 4.5], [87.5, 83.4, 0.2, 5.0], [85.6, 79.3, -0.2, 5.0], [82.9, 82.9, 0.2, 4.5], [78.4, 84.7, 0.2, 4.5], [72.5, 58.0, 0.0, 4.5], [56.6, 106.9, -0.2, 5.0], [57.1, 111.0, 0.0, 2.3], [56.2, 111.0, 0.0, 2.3], [57.1, 105.1, 0.0, 5.0], [57.1, 105.6, -0.5, 5.0], [56.2, 105.1, 0.0, 5.0], [74.3, 101.0, 0.0, 4.5], [69.8, 99.7, 0.0, 4.5], [92.4, 92.9, 0.0, 4.5], [87.9, 90.6, 0.0, 4.5], [72.0, 82.5, -0.2, 4.5], [71.6, 102.0, 0.0, 4.5], [73.0, 92.9, -0.2, 4.5], [105.1, 93.3, 0.0, 4.5], [76.6, 104.2, -0.2, 4.5], [94.7, 99.7, -0.2, 4.5], [66.6, 97.4, -0.2, 4.5], [105.1, 95.2, 0.0, 4.5], [63.4, 105.1, 0.0, 4.5], [65.7, 105.1, -0.2, 4.5], [77.9, 99.7, 0.0, 4.5], [77.9, 99.7, 0.0, 4.5]]),
 waldlaeuferin:Object.freeze([[59.4, 103.8, 0.2, 4.5], [66.2, 107.4, 0.0, 4.5], [68.9, 103.8, 0.0, 4.5], [68.4, 103.8, 0.2, 4.5], [68.9, 106.9, 0.0, 4.5], [59.8, 104.2, -0.5, 4.5], [77.9, 103.8, 0.0, 4.5], [78.4, 104.7, 0.2, 4.5], [83.8, 104.2, 0.2, 5.0], [87.0, 103.8, 0.0, 5.0], [85.6, 102.9, -0.2, 4.5], [80.2, 103.8, -0.2, 4.5], [81.6, 92.4, 0.0, 4.5], [87.0, 93.3, 0.0, 4.5], [91.1, 82.0, -0.2, 5.0], [90.6, 92.9, 0.0, 4.5], [90.6, 83.8, 0.0, 5.0], [84.3, 82.9, 0.0, 4.5], [75.2, 84.3, 0.0, 4.5], [77.0, 85.2, 0.0, 4.5], [77.0, 92.4, 0.0, 4.5], [80.2, 103.8, -0.2, 5.0], [80.2, 104.7, -0.2, 5.0], [79.8, 82.5, -0.5, 4.5], [58.5, 102.4, 0.2, 4.1], [59.8, 101.0, -0.5, 4.1], [68.4, 102.0, 0.2, 4.1], [68.0, 102.4, 0.0, 4.1], [59.8, 107.4, -0.5, 4.5], [61.6, 107.8, 0.0, 4.1], [76.6, 92.4, 0.2, 4.5], [79.3, 95.2, -0.2, 4.5], [74.3, 111.5, 0.0, 1.8], [93.8, 90.2, -0.2, 4.5], [73.9, 100.6, -0.2, 4.5], [73.9, 104.2, -0.2, 4.5], [75.2, 72.0, 0.0, 4.5], [81.6, 82.9, 0.5, 4.5], [65.7, 111.5, -0.2, 1.8], [69.3, 111.5, 0.2, 1.8], [76.6, 89.3, -0.2, 4.5], [73.0, 103.8, -0.2, 4.5], [76.1, 79.3, 0.0, 4.5], [74.8, 111.5, 0.2, 1.8], [79.8, 111.0, 0.0, 2.3], [71.1, 111.0, -0.2, 2.3], [94.2, 90.2, 0.0, 5.0], [73.4, 104.2, 0.0, 4.5], [71.1, 96.1, -0.2, 4.5], [73.0, 111.5, -0.2, 1.8], [85.6, 111.0, -0.2, 2.3], [91.5, 111.0, 0.0, 2.3], [69.8, 111.5, 0.0, 1.8], [71.1, 111.0, -0.2, 2.3], [109.7, 37.2, 0.0, 4.5], [88.4, 55.3, 0.2, 4.5], [109.7, 36.2, 0.0, 4.1], [72.5, 78.8, 0.0, 4.1], [60.7, 73.9, 0.0, 4.1], [54.8, 73.9, -0.2, 4.1], [74.8, 79.3, 0.2, 4.5], [58.9, 77.0, -0.5, 4.5], [71.6, 79.3, 0.0, 5.0], [85.2, 102.4, -0.5, 4.5], [92.0, 62.5, 0.2, 4.5], [73.0, 103.3, 0.2, 4.5], [78.4, 104.7, -0.2, 5.0], [77.9, 102.4, 0.5, 4.5], [82.9, 102.0, -0.2, 5.0], [82.5, 102.0, 0.0, 5.0], [78.4, 102.9, -0.2, 4.5], [72.5, 110.6, 0.0, 2.7], [65.7, 77.9, -0.2, 4.5], [70.7, 69.8, 0.0, 4.5], [73.4, 75.2, -0.5, 4.5], [58.0, 97.9, 0.0, 5.0], [55.7, 97.0, 0.2, 5.0], [53.0, 97.0, -0.2, 5.0], [61.2, 79.8, 0.2, 4.5], [66.6, 63.0, 0.2, 4.5], [69.8, 53.0, 0.0, 4.5], [70.2, 55.7, -0.2, 4.5], [67.5, 87.5, -0.2, 4.5], [61.6, 104.7, 0.0, 4.5], [70.7, 92.9, 0.0, 5.0], [68.9, 92.0, 0.0, 5.0], [83.8, 83.4, 0.2, 4.5], [73.4, 79.3, 0.0, 5.0], [83.4, 93.8, 0.0, 4.5], [82.0, 84.3, -0.2, 4.5], [58.5, 100.6, -0.2, 4.5], [64.3, 107.4, 0.0, 4.5], [67.1, 107.4, 0.0, 5.0], [67.1, 100.1, 0.0, 4.5], [62.1, 100.6, -0.2, 5.0], [61.2, 101.5, -0.2, 5.0], [73.4, 78.4, 0.0, 4.5], [53.9, 69.3, -0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [79.3, 101.0, -0.2, 4.5], [70.7, 99.7, 0.0, 4.5], [105.1, 88.8, 0.0, 4.5], [95.2, 90.6, 0.0, 4.5], [85.2, 82.5, 0.0, 4.5], [67.1, 102.0, 0.0, 4.5], [77.5, 92.9, -0.2, 4.5], [92.9, 97.4, -0.2, 4.5], [81.6, 104.2, 0.0, 4.5], [94.7, 99.7, -0.2, 4.5], [64.3, 97.4, 0.0, 4.5], [103.8, 99.7, -0.2, 4.5], [73.0, 105.1, -0.2, 4.5], [71.6, 105.1, 0.0, 4.5], [94.2, 99.7, 0.0, 4.5], [98.8, 99.7, 0.0, 4.5]]),
 wikingerin:Object.freeze([[66.6, 102.9, -0.2, 5.0], [67.1, 103.3, -0.5, 4.5], [66.6, 102.0, -0.2, 4.5], [67.1, 100.6, 0.0, 4.5], [75.7, 102.4, -0.2, 5.0], [56.6, 101.0, -0.2, 5.0], [68.4, 104.7, -0.2, 4.5], [69.3, 105.1, 0.7, 4.5], [85.6, 101.5, 0.2, 4.5], [85.2, 102.0, 0.0, 5.0], [68.0, 103.8, 0.0, 4.5], [70.7, 102.4, -0.5, 4.5], [82.5, 89.7, 0.5, 4.5], [84.3, 91.1, 0.0, 4.5], [79.3, 90.6, -0.2, 4.5], [73.4, 89.7, 0.0, 5.0], [71.6, 89.7, -4.1, 4.5], [69.8, 90.2, 0.0, 5.0], [68.9, 83.4, 0.0, 5.0], [70.2, 97.4, 0.2, 5.0], [64.8, 103.8, 0.2, 5.0], [70.7, 102.0, 0.0, 5.0], [65.7, 98.8, 0.2, 5.0], [58.5, 85.6, -0.2, 5.0], [73.4, 92.0, 0.0, 4.5], [78.8, 93.3, 0.0, 4.5], [78.4, 96.5, 0.2, 5.0], [78.8, 97.4, 0.0, 5.0], [78.8, 102.4, 0.0, 5.0], [67.1, 102.9, 0.0, 4.5], [91.5, 94.2, 0.0, 4.5], [70.7, 111.0, 0.0, 2.3], [105.1, 87.5, 0.0, 5.0], [95.6, 78.8, 0.7, 4.5], [83.4, 98.3, 0.0, 4.5], [78.4, 100.1, -0.2, 5.0], [68.9, 86.5, 0.5, 5.0], [74.8, 90.2, 0.2, 4.5], [98.8, 111.5, 0.0, 1.8], [87.9, 111.5, 0.5, 1.8], [88.8, 77.0, 0.5, 5.0], [78.8, 101.0, 0.0, 4.5], [68.4, 78.4, -0.2, 4.5], [85.6, 84.3, 0.7, 4.5], [73.4, 111.0, 0.0, 2.3], [74.8, 111.0, -0.2, 2.3], [105.1, 78.4, 0.0, 4.5], [77.9, 98.8, -0.5, 5.0], [56.2, 106.0, 0.0, 4.5], [56.2, 93.8, 0.0, 4.5], [52.6, 105.6, 0.0, 4.5], [77.5, 106.5, -0.2, 4.5], [78.8, 106.0, 0.0, 4.5], [63.4, 102.9, 0.0, 5.0], [109.2, 63.9, -0.2, 4.1], [104.2, 28.1, 0.0, 4.1], [104.7, 29.5, -0.2, 4.5], [109.2, 54.4, -0.2, 4.1], [65.2, 73.9, 0.0, 4.5], [71.1, 80.7, -0.2, 4.5], [82.5, 103.8, 0.0, 4.5], [64.3, 93.8, 0.9, 4.5], [87.0, 91.5, 0.0, 4.5], [63.4, 111.0, 0.5, 2.3], [98.8, 70.2, -0.5, 4.5], [77.9, 100.1, -0.5, 5.0], [77.9, 102.0, 0.0, 5.0], [78.4, 99.2, 0.2, 5.0], [78.8, 98.8, 0.0, 5.0], [66.6, 99.2, 0.2, 4.5], [64.8, 103.3, 0.2, 5.0], [66.6, 105.6, -0.2, 4.5], [61.6, 79.8, -0.5, 4.5], [63.4, 67.1, 0.0, 5.0], [63.4, 65.7, 0.0, 5.0], [57.1, 95.2, 0.0, 4.5], [63.9, 94.2, 0.2, 4.5], [57.5, 95.6, 0.2, 4.5], [63.0, 78.4, -0.2, 4.5], [63.4, 56.6, -0.9, 4.5], [56.2, 65.2, 0.0, 6.3], [58.5, 64.8, 0.2, 5.9], [71.6, 74.3, 0.0, 4.5], [71.1, 100.6, -0.2, 4.5], [71.1, 91.1, -0.2, 4.5], [80.7, 90.2, 0.0, 4.5], [88.4, 61.2, -0.2, 5.0], [84.7, 69.8, 0.2, 4.5], [72.0, 94.2, -0.2, 4.5], [76.6, 85.6, -0.2, 5.0], [70.2, 99.7, -0.2, 4.5], [71.1, 111.0, 0.2, 2.3], [71.6, 111.0, 0.0, 2.3], [66.6, 97.4, -0.2, 4.5], [67.1, 98.3, 0.0, 5.0], [65.2, 96.5, 0.0, 5.0], [78.8, 46.7, 0.0, 4.5], [101.0, 50.8, -0.2, 4.5], [107.4, 42.6, 0.2, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [40.0, 100.0, 0.0, 4.5], [86.5, 100.1, -0.2, 4.5], [68.4, 98.3, -0.2, 4.5], [94.2, 92.4, 0.0, 4.5], [92.0, 90.2, 0.2, 4.5], [77.0, 82.5, 0.0, 4.5], [68.9, 102.0, 0.0, 4.5], [76.1, 92.9, 0.0, 4.5], [97.4, 95.6, 0.2, 4.5], [70.2, 104.2, -0.2, 4.5], [96.5, 99.7, -0.2, 4.5], [68.9, 97.4, 0.0, 4.5], [105.1, 93.3, 0.0, 4.5], [76.1, 104.7, 0.0, 4.5], [74.3, 104.2, 0.0, 4.5], [97.4, 99.2, -0.2, 4.5], [95.2, 99.2, 0.0, 4.5]]),
});
export const HAND_ANCHOR=Object.freeze({astronaut:Object.freeze([31.4, -86.4]),bollec:Object.freeze([48.3, -77.3]),can:Object.freeze([38.1, -77.3]),cowboy:Object.freeze([47.1, -67.1]),cyberpunk:Object.freeze([22.4, -64.0]),detektiv:Object.freeze([35.0, -81.6]),eduard:Object.freeze([45.3, -58.6]),leon:Object.freeze([30.0, -70.0]),magierin:Object.freeze([43.5, -70.7]),marek:Object.freeze([38.7, -83.4]),mori:Object.freeze([42.3, -85.2]),ninja:Object.freeze([45.9, -79.1]),piratin:Object.freeze([38.0, -72.0]),rennfahrerin:Object.freeze([46.5, -70.7]),ritter:Object.freeze([36.0, -64.0]),roboter:Object.freeze([26.4, -62.3]),samurai:Object.freeze([36.0, -70.0]),waldlaeuferin:Object.freeze([32.0, -60.0]),wikingerin:Object.freeze([31.4, -65.7])});
// online-130 Grab-Semantik: Zellen 66-71 je Charakter als
// Lead-in -> Reach -> Hold -> Hold -> Reach -> Lead-in aus
// eigenen Atlas-Posen neu belegt (kein Cape-Ball/Knien/
// Idle/Waffenstoss-Stand mehr; Bogen/Saebel/Schwert/Katana
// bleiben bei Waldlaeuferin/Piratin/Ritter/Samurai in der
// Hand, Pose ist Ausfall-Greifen). Leon/Mori/Ninja griffen
// schon beidarmig/vorwaerts und bleiben unveraendert.
// Cowboy Duck/Shield: Hut-Blob-Zellen 73-77 durch Crouch/
// Guard ersetzt. Wikingerin ftilt 35 (zwei Aexte) -> 34,
// Haut-Gesicht Atlas+Portraet als Teal-Maske, Cowboy-
// Portraet hellblaues BG-Rechteck entfernt (Gesicht war
// schon schwarze Maske unter Hut). Magenta-Chroma-Saum
// kanten-despillt, Transparenz-RGB mit Randfarbe gefuellt
// (kein Pink-Bleed beim Skalieren). CHAR_STATE_BOX und
// HAND_ANCHOR danach neu Alpha-gemessen (Grab-Hold 69).
export const GRAB_POSE_SPEC=Object.freeze({
 can:Object.freeze([66,67,68,69,70,71]),
 marek:Object.freeze([66,67,68,69,70,71]),
 bollec:Object.freeze([66,67,68,69,70,71]),
 eduard:Object.freeze([66,67,68,69,70,71]),
 astronaut:Object.freeze([66,67,68,69,70,71]),
 cowboy:Object.freeze([66,67,68,69,70,71]),
 waldlaeuferin:Object.freeze([66,67,68,69,70,71]),
 piratin:Object.freeze([66,67,68,69,70,71]),
 ritter:Object.freeze([66,67,68,69,70,71]),
 roboter:Object.freeze([66,67,68,69,70,71]),
 magierin:Object.freeze([66,67,68,69,70,71]),
 samurai:Object.freeze([66,67,68,69,70,71]),
 wikingerin:Object.freeze([66,67,68,69,70,71]),
 detektiv:Object.freeze([66,67,68,69,70,71]),
 rennfahrerin:Object.freeze([66,67,68,69,70,71]),
 cyberpunk:Object.freeze([66,67,68,69,70,71]),
 leon:Object.freeze([66,67,68,69,70,71]),
 mori:Object.freeze([66,67,68,69,70,71]),
 ninja:Object.freeze([66,67,68,69,70,71])});
// online-136 Pose-Audit aller 19 Atlanten (96 Frames je
// Charakter angesehen + Alpha-gemessen): Fehlframes werden
// aus eigenen Atlas-Posen ersetzt statt gezeichnet.
// - Ducken/Schild: EIN Halte-Frame je Charakter. Vorher
//   rotierte die Weltzeit mit 14 fps durch 72-74/75-77,
//   inkl. Liege-/Ball-/Tierposen (Mori 74, Astronaut 74,
//   Ritter 74, Magierin 76/77) - Pose + Hurtbox flackerten.
// - Victory: Wikingerin/Rennfahrerin/Cyberpunk lagen in
//   90/92 bzw. 90/91 am Boden, nur ein Frame steht.
// - Neutralkick: Cowboy/Piratin 50 = Ruecken/Kleid statt
//   Tritt, Magierin/Bollec 53 = gefallen/kniend.
// - Pound: Frame 63 lag bei 6 Charakteren flach am Boden
//   mitten im Sturz, ersetzt durch die Hocke davor/danach.
// - Hurt: Ball-/Victory-/Standposen (Detektiv/Wikingerin
//   84, Rennfahrerin 84/85, Cowboy/Waldlaeuferin/Piratin)
//   durch echte Rueckstoss-Posen ersetzt.
// - Leon: Nachbar-Cape-Fragmente in Run 7/9, Fall 21,
//   Grab 66/67/69/71, Launch 88 (abgeloeste Komponente
//   rechts im Frame) durch fragmentfreie eigene Frames
//   ersetzt. Slide 54-59 traegt weiter einen eingebackenen
//   Bodenschatten - Asset-Neugenerierung noetig, Code kann
//   den nicht wegcroppen ohne Fuesse/Hurtbox zu trennen.
// - Cyberpunk Slide 54-59 waren Laufposen, jetzt Hocke.
// Hurtbox folgt automatisch: modelBoxFor misst den Frame.
const _seq=(...a)=>Object.freeze(a);
// online-164 Pose-Audit Runde 2 (alle 19x96 Frames angesehen):
// Idle-/Stand-/Liege-Frames aus Lauf, Sprint und Angriffen
// entfernt, Fehlposen durch eigene gute Atlas-Posen ersetzt.
// Atlanten zusaetzlich uniform normalisiert (kein Stretch):
// Skalenspruenge/Fragmente/Zellkanten-Cuts behoben, Fussanker
// und Inhaltsmitte je Frame einheitlich, Boxen neu gemessen.
export const CHAR_POSE_SEQ=Object.freeze({
 leon:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),
   grab:_seq(66,67,68,69,70,71),launch:_seq(87,88,89),ko:_seq(87,88,89),
   duck:_seq(72,73,74),shield:_seq(75,76,77),ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   pound:_seq(60,61,62,63,64,65)}),
 mori:Object.freeze({idle:_seq(0,1,2,3,4,5),duck:_seq(72,74),shield:_seq(75,76,77),dodge:_seq(78,79,80,81,82,83),neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),launch:_seq(87,88,89),slide:_seq(54,55,56,57,58,59),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65)}),
 can:Object.freeze({idle:_seq(0,1,2,3,4,5),duck:_seq(72,73,74),shield:_seq(75,76,77),dodge:_seq(78,79,80,81,82,83),
   pound:_seq(60,61,62,63,64,65),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   upswing:_seq(42,43,44,45,46,47),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),slide:_seq(54,55,56,57,58,59),hurt:_seq(84,85,86),launch:_seq(87,88,89)}),
 marek:Object.freeze({idle:_seq(0,1,2,3,4,5),duck:_seq(72,73,74),shield:_seq(75,76,77),dodge:_seq(78,79,80,81,82,83),hurt:_seq(84,85,86),launch:_seq(87,88,89),run:_seq(6,7,8,9,10,11),jump:_seq(18,19,20),
   sprint:_seq(12,13,14,15,16,17),ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),fall:_seq(21,22,23),slide:_seq(54,55,56,57,58,59)}),
 bollec:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),duck:_seq(72,74),shield:_seq(75,76,77),
   neutralkick:_seq(48,49,50,51,52,53),pound:_seq(60,61,62,63,64,65),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),
   upswing:_seq(42,43,44,45,46,47),charge:_seq(24,25,26,27,28,29),
   dodge:_seq(78,79,80,81,82,83),slide:_seq(54,55,56,57,58,59)}),
 eduard:Object.freeze({dodge:_seq(78,79,80,81,82,83),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),duck:_seq(72,73,74),shield:_seq(75,76,77),charge:_seq(24,25,26,27,28,29),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),launch:_seq(87,88,89),slide:_seq(54,55,56,57,58,59)}),
 astronaut:Object.freeze({dodge:_seq(78,79,80,81,82,83),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),
   duck:_seq(72,73,74),shield:_seq(75,76,77),ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   slide:_seq(54,55,56,57,58,59),hurt:_seq(84,85,86),pound:_seq(60,61,62,63,64,65)}),
 ninja:Object.freeze({dodge:_seq(78,79,80,81,82,83),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),run:_seq(6,7,8,9,10,11),duck:_seq(72,73,74),shield:_seq(75,76,77),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),launch:_seq(87,88,89),
   neutralkick:_seq(48,49,50,51,52,53),slide:_seq(54,55,56,57,58,59),charge:_seq(24,25,26,27,28,29),sprint:_seq(12,13,14,15,16,17)}),
 cowboy:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),
   duck:_seq(72,73,74),shield:_seq(75,76,77),
   neutralkick:_seq(48,49,50,51,52,53),pound:_seq(60,61,62,63,64,65),
   ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   dodge:_seq(78,79,80,81,82,83),hurt:_seq(84,85,86),slide:_seq(54,55,56,56,55,54),fall:_seq(21,22,23)}),
 waldlaeuferin:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),duck:_seq(72,73,74),shield:_seq(75,76,77),
   pound:_seq(60,61,62,63,64,65),hurt:_seq(84,85,86),launch:_seq(87,88,89),ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   neutralkick:_seq(48,49,50,51,52,53),dodge:_seq(78,79,80,81,82,83),
   slide:_seq(54,55,56,56,55,54),idle:_seq(0,1,2,3,4,5)}),
 piratin:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),launch:_seq(87,88,89),
   duck:_seq(72,73,74),shield:_seq(75,76,77), // online-169 Duck73 neu generiert
   neutralkick:_seq(48,49,50,51,52,53),pound:_seq(60,61,62,63,64,65),
   hurt:_seq(84,85,86),ftilt:_seq(30,31,32,33,34,35),
   uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   charge:_seq(24,25,26,27,28,29),dodge:_seq(78,79,80,81,82,83),fall:_seq(21,22,23)}),
 ritter:Object.freeze({dodge:_seq(78,79,80,81,82,83),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),launch:_seq(87,88,89),duck:_seq(72,73),shield:_seq(75,76,77),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),pound:_seq(60,61,62,63,64,65)}),
 roboter:Object.freeze({run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),charge:_seq(24,25,26,27,28,29),
   duck:_seq(72,73,74),shield:_seq(75,76,77),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),
   upswing:_seq(42,43,44,45,46,47),dodge:_seq(78,79,80,81,82,83),neutralkick:_seq(48,49,50,51,52,53),
   hurt:_seq(84,85,86),launch:_seq(87,88,89),
   jump:_seq(18,19,20),fall:_seq(21,22,23),slide:_seq(54,55,56,57,58,59),idle:_seq(0,1,2,3,4,5),
   pound:_seq(60,61,62,63,64,65)}),
 magierin:Object.freeze({hurt:_seq(84,85,86),launch:_seq(87,88,89),duck:_seq(72,73,74),shield:_seq(75,76,77),dodge:_seq(78,79,80,81,82,83),slide:_seq(54,55,56,57,58,59),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),neutralkick:_seq(48,49,50,51,52,53),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),charge:_seq(24,25,26,27,28,29)}),
 samurai:Object.freeze({dodge:_seq(78,79,80,81,82,83),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),
   duck:_seq(72,73),shield:_seq(75,76,77),hurt:_seq(84,85,86),launch:_seq(87,88,89),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),
   upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),neutralkick:_seq(48,49,50,51,52,53),
   charge:_seq(24,25,26,27,28,29),slide:_seq(54,55,56,56,55,54)}),
 wikingerin:Object.freeze({dodge:_seq(78,79,80,81,82,83),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),duck:_seq(72,73,74),shield:_seq(75,76,77),
   hurt:_seq(84,85,86),launch:_seq(87,88,89),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),pound:_seq(60,61,62,63,64,65),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   slide:_seq(54,55,56,56,55,54)}),
 detektiv:Object.freeze({idle:_seq(0,1,2,3,4,5),dodge:_seq(78,79,80,81,82,83),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),
   duck:_seq(72,73,74),shield:_seq(75,76,77),hurt:_seq(84,85,86),launch:_seq(87,88,89),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   slide:_seq(54,55,56,56,55,54),fall:_seq(21,22,23),
   pound:_seq(60,61,62,63,64,65)}),
 rennfahrerin:Object.freeze({idle:_seq(0,1,2,3,4,5),dodge:_seq(78,79,80,81,82,83),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),duck:_seq(72,73,74),shield:_seq(75,76,77),
   hurt:_seq(84,85,86),launch:_seq(87,88,89),
   ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),
   upswing:_seq(42,43,44,45,46,47),neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),pound:_seq(60,61,62,63,64,65),
   slide:_seq(54,55,56,56,55,54)}),
 cyberpunk:Object.freeze({idle:_seq(0,1,2,3,4,5),dodge:_seq(78,79,80,81,82,83),ftilt:_seq(30,31,32,33,34,35),uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),jump:_seq(18,19,20),fall:_seq(21,22,23),hurt:_seq(84,85,86),launch:_seq(87,88,89),duck:_seq(72,73,74),shield:_seq(75,76,77),
   slide:_seq(54,55,56,57,58,59),
   neutralkick:_seq(48,49,50,51,52,53),charge:_seq(24,25,26,27,28,29),
   pound:_seq(60,61,62,63,64,65)}),
});
// online-172 weniger Stop-Motion, ausfuehrlich
// Kontinuitaet: 16 Schritte bleiben (Regeln online-171:
// Keys fest, Phasen 5/6/5, kein Morph/Ghosting, kein
// Gesicht/Maske, Koerper ohne Effekte, keine
// Duplikate), aber alle Zwischenbilder segmentweise
// gemeinsam neu gewaehlt (DP ueber jedes Segment
// zwischen zwei Keys statt Einzelwahl, inkl.
// Recovery-Schwanz Slide/Dodge/Pound/Grab -> Idle,
// Silhouetten-IoU + Farb-Kontinuitaet, Form-
// Interpolation der Koerperausdehnung, semantische
// Pools/Verbote: kein Shield-Stehen im Duck/Ball/
// Pound/Dodge, Duck/Ball-Hoehenkappe an den Keys).
// 1807 Zwischenbild-Slots geaendert, mittlere
// Nachbar-IoU 0,530 -> 0,583, schwaechstes Paar
// 0,093 -> 0,139, schwache Slots (min-IoU<0,34)
// 523 -> 443. Wo der Atlas nicht reichte, 11 schwache
// Zwischenbilder neu generiert (2 Sheets, Magenta-
// Key, gleiches Design/Helm, Nachbar-Hoehe,
// Fussanker 246, Mitte 128) als Frames 96/97 in
// 13. Atlas-Zeile: Cyberpunk Slide/Ball, Roboter
// Pound/Ball, Mori Slide, Leon Hurt, Rennfahrerin
// Hurt, Wikingerin/Magierin/Piratin/Ritter Slide
// (min-IoU je Ziel verbessert, s. INBETWEEN_172).
// 5 generierte verworfen, weil Atlas besser war
// (Ninja Neutralkick, Can Hurt/Slide, Bollec Slide,
// Mori Ball). Helm/Koerperteile bleiben optisch
// gleich, nur Position/Animation aendert sich.
// online-171 weniger Stop-Motion: ALLE Animationen
// 12 -> 16 Schritte (je 4 neue Zwischenbilder am
// Array-Ende, 1596 neue Wahlen, Silhouetten-IoU-Audit
// aller 19x96 Frames, semantische Pools, keine
// Duplikate). Schwache Zwischenbilder neu gewaehlt
// (54 ersetzt: min-IoU<0,34 und bessere Alternative
// im Pool, v.a. Slide/Hurt/Shield). Kontinuitaet:
// Helm/Koerperteile bleiben optisch gleich, nur
// Position/Animation aendert sich - Zwischenbilder
// sind eigene Atlas-Posen desselben Charakters,
// Koerper ohne Effekte, kein Morph/Ghosting, kein
// Gesicht/Maske. Angriffe Phasen 5/6/5 Schritte
// (Lead/Key/Follow, Progress-Drittel exakt auf die
// Phasen abgebildet, Hold-Steal nicht ueber Grenzen
// 4/10), Keys fest an 0,3,5,9,11,14 + Idle-Auslauf.
// online-170 echte Zwischenbilder Angriffe: je Angriff
// fuenf echte Atlas-Zwischenposen (Silhouetten-IoU-Audit
// aller 19x96 Frames, naechste Pose zwischen jedem Key-
// Paar, aufrecht/Kampfpose, Koerper ohne Effekte, kein
// Morph/Ghosting, keine Duplikate) plus Idle-Frame 0 als
// Recovery-Auslauf statt Sprung Follow->Idle. 6 Key-
// Frames -> 12 Schritte, exakt 4 je Phase (Lead/Key/
// Follow = Progress-Drittel, Hold-Steal stiehlt nicht
// ueber Phasengrenzen 3/7). Schwache Zwischenbilder neu
// gewaehlt (37: Idle/Run/Sprint-Bilder und min-IoU<0,34
// ersetzt, u.a. Neutralkick ohne Trittpose), schwache
// Angriffs-Posen neu generiert (Cowboy/Piratin/Magierin
// Neutralkick 51 Tritt lesbar, Can/Eduard 49 Knie-Ausholen
// statt Volltritt, Cyberpunk Ftilt 34 Lunge statt Hocke,
// Piratin Ftilt 33 Slash, Detektiv Neutralkick 52 Bein-
// Rueckzug; Magenta-Key, kein Gesicht/Maske, keine
// Effekte, Nachbar-Hoehe, Fussanker 246, Mitte 128).
// [k0-k1,k1-k2,k2-k3,k3-k4,k4-k5] je Charakter.
// online-176 weniger Stop-Motion Kontinuitaet weiter:
// Regeln online-172 bis 175 (16 Schritte, Keys fest,
// Phasen 5/6/5, kein Morph/Ghosting, kein Gesicht/
// Maske, Koerper ohne Effekte, keine Duplikate, Helm/
// Koerperteile optisch gleich). Naechste 16 schwache
// Slots neu generiert (4 Sheets, Magenta-Key,
// Nachbar-Hoehe, Fussanker 246, Mitte 128), 10
// uebernommen als Frames 96+ (13./14. Atlas-Zeile),
// 6 verworfen (Atlas besser).
// online-175 weniger Stop-Motion Kontinuitaet weiter:
// Regeln online-172 bis 174 (16 Schritte, Keys fest,
// Phasen 5/6/5, kein Morph/Ghosting, kein Gesicht/
// Maske, Koerper ohne Effekte, keine Duplikate, Helm/
// Koerperteile optisch gleich). Naechste 16 schwache
// Slots neu generiert (4 Sheets, Magenta-Key,
// Nachbar-Hoehe, Fussanker 246, Mitte 128), 13
// uebernommen als Frames 96+ (13./14. Atlas-Zeile),
// 3 verworfen (Atlas besser).
// online-174 weniger Stop-Motion Kontinuitaet weiter:
// Regeln online-172/173 (16 Schritte, Keys fest,
// Phasen 5/6/5, kein Morph/Ghosting, kein Gesicht/
// Maske, Koerper ohne Effekte, keine Duplikate, Helm/
// Koerperteile optisch gleich). Naechste 16 schwache
// Slots neu generiert (4 Sheets, Magenta-Key,
// Nachbar-Hoehe, Fussanker 246, Mitte 128), 15
// uebernommen als Frames 96+ (13./14. Atlas-Zeile),
// 1 verworfen (Bollec Slide, Atlas besser).
// online-173 weniger Stop-Motion Kontinuitaet weiter:
// Regeln online-172 (16 Schritte, Keys fest, Phasen
// 5/6/5, kein Morph/Ghosting, kein Gesicht/Maske,
// Koerper ohne Effekte, keine Duplikate, Helm/
// Koerperteile optisch gleich). Naechste 16 schwache
// Slots neu generiert (4 Sheets, Magenta-Key,
// Nachbar-Hoehe, Fussanker 246, Mitte 128), 13
// uebernommen als Frames 96+ in 13. Atlas-Zeile
// (Cyberpunk Ball/Slide/Dodge, Roboter Pound/Ball/
// Duck/Neutralkick, Mori Slide/Ball, Waldlaeuferin
// Ball, Can Slide x2, Marek Neutralkick), 3 verworfen
// (Cyberpunk/Mori Hurt, Ninja Pound, Atlas besser).
// Audit (Alpha>128, Zwischenbild-Slots): schwache
// Slots 458 -> 452, min-IoU<0,25: 120 -> 110,
// <0,20: 30 -> 20, schwaechstes Paar 0,132 -> 0,138.
export const ATTACK_INBETWEEN=Object.freeze({
 leon:Object.freeze({ftilt:[26,19,25,24,53,28,27,46,48],uppercut:[42,43,27,24,35,18,26,28,47],upswing:[36,24,41,19,48,37,35,29,53],neutralkick:[29,43,36,28,47,35,18,42,41],charge:[31,30,41,23,48,19,35,47,53]}),
 mori:Object.freeze({ftilt:[40,39,46,43,42,41,44,38,37],uppercut:[42,33,45,44,34,18,46,43,31],upswing:[40,39,33,26,35,37,38,27,23],neutralkick:[23,20,27,25,47,29,28,26,35],charge:[18,23,45,34,35,41,46,38,47]}),
 can:Object.freeze({ftilt:[20,37,44,24,47,19,43,40,41],uppercut:[42,43,46,44,47,24,32,45,35],upswing:[40,39,32,34,29,36,33,38,24],neutralkick:[41,30,22,35,27,47,21,18,26],charge:[32,33,53,34,20,40,52,19,21]}),
 marek:Object.freeze({ftilt:[49,44,53,24,41,42,48,45,47],uppercut:[42,49,48,19,34,18,29,21,22],upswing:[37,31,53,32,35,36,48,29,34],neutralkick:[31,30,27,98,37,29,34,96,36],charge:[23,53,35,48,31,18,47,34,44]}),
 bollec:Object.freeze({ftilt:[43,37,46,24,53,38,45,36,41],uppercut:[46,43,22,21,47,24,19,44,35],upswing:[31,39,35,37,29,25,53,41,27],neutralkick:[26,103,25,29,47,27,98,41,35],charge:[42,43,53,34,48,36,35,41,31]}),
 eduard:Object.freeze({ftilt:[27,24,36,29,41,19,37,18,47],uppercut:[42,24,19,43,35,18,21,22,47],upswing:[23,40,34,20,29,36,19,41,24],neutralkick:[43,29,18,36,20,24,37,23,42],charge:[38,20,31,32,41,21,33,30,47]}),
 astronaut:Object.freeze({ftilt:[49,37,44,45,29,23,38,46,41],uppercut:[43,32,44,28,35,42,45,34,47],upswing:[40,38,32,33,41,36,34,37,35],neutralkick:[24,30,25,26,29,41,47,99,35],charge:[23,44,45,34,35,18,32,46,41]}),
 ninja:Object.freeze({ftilt:[44,24,18,40,41,29,43,23,97],uppercut:[43,34,27,31,47,18,28,102,35],upswing:[18,24,48,33,41,36,53,30,35],neutralkick:[29,99,41,20,18,30,96,47,23],charge:[23,31,41,40,53,36,47,35,48]}),
 cowboy:Object.freeze({ftilt:[41,46,18,24,25,47,23,42,37],uppercut:[24,44,22,42,35,25,21,45,47],upswing:[36,38,22,34,35,24,21,39,41],neutralkick:[22,47,28,26,29,21,35,27,41],charge:[37,34,21,52,35,36,22,19,41]}),
 waldlaeuferin:Object.freeze({ftilt:[37,40,45,46,47,42,44,20,41],uppercut:[42,43,45,30,34,23,32,44,31],upswing:[37,30,22,34,41,36,21,32,35],neutralkick:[20,34,44,35,41,19,45,32,47],charge:[43,42,18,40,34,20,19,23,45]}),
 piratin:Object.freeze({ftilt:[48,24,25,46,41,47,37,26,40],uppercut:[42,25,47,34,26,23,35,29,27],upswing:[32,48,29,35,25,24,41,53,40],neutralkick:[41,27,28,29,35,47,26,33,30],charge:[30,47,41,40,35,48,53,52,49]}),
 ritter:Object.freeze({ftilt:[47,23,43,46,27,41,42,25,26],uppercut:[42,32,35,24,52,18,47,30,48],upswing:[40,32,37,41,25,24,36,38,34],neutralkick:[30,27,25,29,41,35,26,34,47],charge:[43,34,53,47,35,42,41,30,52]}),
 roboter:Object.freeze({ftilt:[46,44,27,38,47,53,26,43,117],uppercut:[18,42,44,47,29,23,43,45,48],upswing:[25,33,26,31,35,24,27,32,30],neutralkick:[29,41,26,22,44,35,27,101,43],charge:[42,43,18,32,35,40,23,20,47]}),
 magierin:Object.freeze({ftilt:[24,25,45,46,41,23,38,47,40],uppercut:[43,25,26,35,47,42,27,48,46],upswing:[36,24,32,34,41,31,25,38,35],neutralkick:[26,35,47,27,29,28,41,46,25],charge:[43,44,53,49,48,31,52,19,22]}),
 samurai:Object.freeze({ftilt:[42,44,26,40,41,25,28,27,47],uppercut:[42,25,26,30,35,31,27,28,47],upswing:[32,31,53,37,33,36,29,48,34],neutralkick:[29,27,22,26,28,30,21,19,31],charge:[42,31,33,30,53,37,40,34,52]}),
 wikingerin:Object.freeze({ftilt:[23,43,26,28,47,37,27,25,41],uppercut:[23,43,47,25,26,42,35,34,27],upswing:[36,23,37,40,41,18,49,24,35],neutralkick:[29,24,47,34,22,20,41,35,19],charge:[43,35,19,47,53,37,22,30,50]}),
 detektiv:Object.freeze({ftilt:[40,39,38,43,41,37,25,44,47],uppercut:[24,33,32,43,34,42,25,44,31],upswing:[36,37,32,30,41,24,39,38,35],neutralkick:[29,21,24,26,47,41,45,42,35],charge:[30,32,35,31,48,40,41,47,46]}),
 rennfahrerin:Object.freeze({ftilt:[20,38,42,44,41,19,104,46,47],uppercut:[42,43,18,44,35,24,23,45,47],upswing:[37,38,29,40,23,36,100,53,18],neutralkick:[41,29,25,102,24,47,23,101,43],charge:[43,40,41,22,48,37,35,47,53]}),
 cyberpunk:Object.freeze({ftilt:[20,39,48,36,49,41,47,118,43],uppercut:[43,45,30,44,20,24,47,48,18],upswing:[24,37,30,38,41,36,48,29,53],neutralkick:[41,29,45,26,30,47,44,27,21],charge:[40,38,34,45,30,36,46,37,47]}),
});
// online-171 Bewegung 16 Schritte: 4 neue Zwischen-
// bilder je State (Array-Ende), Keys fest an
// 0,3,5,8,11,13 (Grab-Hold 69/Pound-Key bei Progress
// 0,5), Jump/Fall Keys an 0,5,11 + Auslauf.
// online-170 Echte Zwischenbilder Bewegung: Run/Sprint/
// Pound/Grab/Slide/Dodge/Jump/Fall auf 12 Schritte
// (weniger Stop-Motion, ausfuehrlichere Bewegung; je
// 3 neue Zwischenbilder zwischen den Key-Paaren bzw.
// Recovery-Auslauf, Silhouetten-IoU-Audit aller 19x96,
// semantische Pools, Koerper ohne Effekte, kein Morph/
// Ghosting, keine Duplikate). Basis online-168: 9 Schritte
// (3 je Phase), Jump/Fall 3 Keys + Auslauf. Eigene
// Atlas-Posen (Silhouetten-Audit aller 19x96, naechste
// Pose zwischen den Keys, Koerper ohne Effekte, kein
// Morph/Ghosting, keine Duplikate). Schwache Posen neu
// generiert: Marek Sprint 17, Magierin Slide 57/59
// (exakte Duplikate), Can/Rennfahrerin Slide 54
// (stehend), Mori/Ritter/Wikingerin Slide 59 (Recovery).
// [Lead-,Key-,Follow-Zwischenbild] bzw. Jump/Fall 6.
export const MOVE_INBETWEEN=Object.freeze({
 leon:Object.freeze({run:[22,21,19,28,27,26,29,25,24,20],sprint:[18,23,19,24,20,25,26,28,27,21],jump:[23,24,17,13,28,21,27,15,26,25,14,12,6],fall:[28,8,11,24,17,60,26,10,18,27,7,20,16],pound:[80,18,70,19,58,71,79,83,20,59],grab:[31,28,53,27,24,47,26,25,29,35],slide:[74,78,83,73,63,71,72,81,64,65],dodge:[73,74,58,72,63,70,57,56,61,71]}),
 mori:Object.freeze({run:[19,16,13,15,14,12,22,21,28,27],sprint:[19,21,23,8,27,18,6,22,28,24],jump:[23,12,7,9,14,21,24,8,13,25,6,29,15],fall:[12,19,14,15,24,17,13,6,18,16,8,20,25],pound:[79,82,23,59,80,83,81,105,78,20],grab:[4,0,27,26,35,29,5,1,47,53],slide:[63,96,82,100,106,83,99,97,79,65],dodge:[74,61,72,60,64,65,59,63,58,71]}),
 can:Object.freeze({run:[21,19,20,29,26,22,27,25,28,18],sprint:[20,22,19,21,27,24,18,23,26,25],jump:[9,8,11,7,14,21,22,26,13,23,27,24,15],fall:[19,20,15,9,16,60,11,14,13,7,18,8,17],pound:[80,20,71,59,82,70,79,19,58,83],grab:[27,33,0,31,34,2,26,32,29,5],slide:[61,105,82,97,96,71,107,98,100,83],dodge:[106,74,72,60,61,71,108,58,63,70]}),
 marek:Object.freeze({run:[16,21,19,28,24,29,22,20,18,25],sprint:[7,22,8,29,20,9,28,19,11,10],jump:[8,22,26,27,10,21,24,16,23,9,6,25,7],fall:[28,8,11,20,9,60,19,7,10,16,6,18,24],pound:[81,82,20,100,58,83,80,103,78,59],grab:[27,28,31,38,48,4,25,53,29,5],slide:[79,81,77,80,74,65,82,61,73,83],dodge:[73,57,72,61,58,65,74,56,63,59]}),
 bollec:Object.freeze({run:[22,28,19,29,25,26,21,16,24,27],sprint:[96,6,10,24,25,28,102,8,9,19],jump:[24,25,29,7,9,21,17,10,8,15,6,23,22],fall:[9,10,16,28,60,18,6,19,20,8,29,25,17],pound:[82,70,58,100,68,83,78,101,18,59],grab:[26,24,29,45,34,47,27,46,48,41],slide:[104,72,83,81,60,65,79,97,82,71],dodge:[74,55,70,56,72,71,57,105,60,65]}),
 eduard:Object.freeze({run:[15,19,16,22,14,17,12,20,13,21],sprint:[6,21,11,10,22,9,27,7,19,24],jump:[16,17,10,27,14,21,12,9,15,13,7,6,22],fall:[14,15,7,6,17,60,13,10,16,12,9,24,27],pound:[57,78,71,23,80,58,56,18,81,59],grab:[29,27,24,28,33,3,34,25,31,4],slide:[80,81,71,74,60,76,63,82,69,75],dodge:[72,56,65,74,63,59,73,54,64,71]}),
 astronaut:Object.freeze({run:[13,21,22,16,29,28,14,19,24,25],sprint:[6,18,23,7,24,8,28,20,10,11],jump:[23,11,27,26,8,21,24,29,9,17,10,25,22],fall:[11,19,27,26,18,20,10,29,17,9,8,25,24],pound:[78,20,18,57,58,22,82,83,79,71],grab:[27,41,29,26,38,53,25,47,43,48],slide:[81,79,83,80,73,71,64,61,78,65],dodge:[73,55,74,61,58,65,57,56,64,71]}),
 ninja:Object.freeze({run:[12,13,17,15,19,14,21,16,22,28],sprint:[10,11,7,8,21,26,9,6,22,27],jump:[16,17,6,12,13,21,23,7,15,14,9,11,10],fall:[10,7,13,12,20,24,17,15,18,11,16,25,60],pound:[23,100,59,20,80,70,18,98,101,67],grab:[28,27,26,33,23,1,40,25,18,4],slide:[79,72,77,74,76,85,78,73,75,84],dodge:[73,54,72,74,56,58,57,63,55,59]}),
 cowboy:Object.freeze({run:[19,21,22,15,28,16,25,24,27,17],sprint:[7,8,23,24,25,9,6,19,18,28],jump:[25,9,14,15,8,21,17,13,23,16,7,24,22],fall:[9,19,25,24,17,61,8,27,20,7,28,18,60],pound:[80,82,20,70,58,83,79,71,81,68],grab:[25,34,4,24,41,53,37,46,47,29],slide:[74,64,82,98,61,76,96,97,80,77],dodge:[73,63,65,61,58,71,74,64,60,70]}),
 waldlaeuferin:Object.freeze({run:[21,22,20,15,19,13,23,17,18,16],sprint:[8,19,23,18,9,6,11,20,7,21],jump:[17,23,12,15,9,21,25,13,11,24,16,10,22],fall:[9,11,20,19,18,17,8,10,16,7,6,60,61],pound:[19,20,57,80,69,71,18,82,68,83],grab:[30,3,0,48,40,41,31,2,37,1],slide:[80,74,73,62,61,78,81,64,79,72],dodge:[72,64,70,61,74,71,73,55,60,65]}),
 piratin:Object.freeze({run:[22,14,21,19,17,26,12,15,20,25],sprint:[22,11,6,19,10,24,7,8,20,21],jump:[8,7,22,12,16,21,23,6,17,14,10,15,11],fall:[20,8,27,26,24,60,11,7,18,6,10,25,61],pound:[23,66,83,58,70,71,18,68,82,69],grab:[25,41,29,26,48,35,27,30,47,53],slide:[72,98,62,81,60,82,97,96,61,64],dodge:[73,61,70,72,74,71,64,60,62,65]}),
 ritter:Object.freeze({run:[22,20,19,18,13,28,17,24,14,26],sprint:[6,9,11,7,26,23,10,8,27,24],jump:[6,23,27,26,9,21,11,28,8,10,24,29,22],fall:[8,10,15,13,28,29,7,16,19,9,17,14,26],pound:[78,71,70,81,68,83,79,80,67,69],grab:[34,28,30,26,41,47,27,25,35,53],slide:[82,62,97,64,98,83,100,102,96,77],dodge:[72,65,59,73,60,71,62,64,61,70]}),
 roboter:Object.freeze({run:[19,25,28,29,27,18,15,24,26,23],sprint:[106,19,25,6,7,120,116,9,20,23],jump:[24,6,14,16,26,21,23,13,27,25,15,17,22],fall:[9,28,18,24,7,29,11,27,6,10,26,25,8],pound:[78,82,18,96,80,83,81,98,79,71],grab:[28,33,48,46,31,35,32,44,45,29],slide:[80,78,72,81,74,83,79,119,73,71],dodge:[105,63,64,61,60,71,55,111,118,59]}),
 magierin:Object.freeze({run:[19,16,15,22,27,14,21,25,26,12],sprint:[11,6,18,7,10,24,9,19,8,23],jump:[24,25,9,10,6,21,23,11,8,17,7,22,14],fall:[7,19,14,15,24,18,20,11,17,6,8,16,61],pound:[82,23,67,78,68,70,83,18,69,71],grab:[25,26,29,48,53,52,27,28,0,49],slide:[98,97,83,101,63,84,74,96,82,85],dodge:[73,58,61,72,67,70,74,59,66,71]}),
 samurai:Object.freeze({run:[13,19,17,20,15,23,16,22,14,12],sprint:[23,19,9,10,6,7,18,22,11,8],jump:[17,16,10,9,8,21,12,11,7,15,6,22,29],fall:[13,19,7,6,15,18,20,10,17,14,9,11,12],pound:[58,23,71,20,80,67,59,22,81,68],grab:[31,32,29,42,43,5,25,44,52,53],slide:[81,73,82,80,60,83,64,79,72,78],dodge:[73,63,72,61,57,71,60,64,58,66]}),
 wikingerin:Object.freeze({run:[20,22,19,24,29,23,21,16,18,17],sprint:[18,19,22,23,10,6,24,29,20,7],jump:[13,16,22,10,9,21,12,17,7,14,15,6,11],fall:[19,20,9,8,18,24,15,7,12,17,10,11,6],pound:[78,21,79,59,67,68,18,19,23,66],grab:[24,18,29,49,53,2,19,23,48,3],slide:[79,97,73,86,82,75,98,96,80,77],dodge:[74,73,71,72,64,66,58,61,59,67]}),
 detektiv:Object.freeze({run:[19,20,22,28,25,16,24,27,26,15],sprint:[18,23,19,24,25,8,21,28,20,7],jump:[24,28,9,6,26,21,16,7,27,15,8,10,25],fall:[25,28,9,6,15,12,26,10,16,27,11,24,14],pound:[80,97,18,83,79,70,81,96,82,71],grab:[27,30,53,32,34,47,26,40,35,48],slide:[81,80,64,63,73,83,60,82,74,72],dodge:[72,60,73,59,63,65,74,61,64,70]}),
 rennfahrerin:Object.freeze({run:[20,19,17,29,16,23,24,25,15,18],sprint:[6,19,10,9,24,98,20,8,23,11],jump:[24,7,6,11,28,21,23,8,10,25,9,29,22],fall:[27,26,29,11,6,19,107,20,8,24,7,18,9],pound:[79,57,103,58,82,83,59,81,80,71],grab:[27,3,48,40,45,53,26,4,44,29],slide:[105,108,73,99,74,83,82,106,79,72],dodge:[72,58,57,59,73,71,74,63,60,65]}),
 cyberpunk:Object.freeze({run:[13,14,28,29,126,120,19,12,122,25],sprint:[19,112,108,8,25,102,24,123,125,106],jump:[25,24,16,17,11,21,119,12,10,26,13,113,28],fall:[7,11,25,24,15,19,9,26,60,10,27,18,16],pound:[23,82,83,58,80,59,79,111,19,71],grab:[27,0,3,34,38,1,121,5,37,29],slide:[109,99,74,105,104,83,96,101,110,71],dodge:[72,64,100,73,116,71,74,60,58,59]}),
});
// online-171 Rest-States 16 Schritte: 4 neue
// Zwischenbilder je State (Array-Ende), Keys fest
// (3-Key-States an 0,5,11, Idle an 0,3,5,8,11,13,
// Hurt 84/85/86/0 an 0,5,11,15, Wall 18->19,
// Ball/Screw Tuck ohne Stand 83, Spin pi/8).
// online-170 Echte Zwischenbilder Rest-States: Idle/
// Duck/Shield/Victory/Drink/Hurt/Ladder/Wall/Ball/Screw
// auf 12 Schritte (je 3 neue Zwischenbilder, weniger
// Stop-Motion; Basis online-169: 9 Schritte, IoU-Audit,
// naechste eigene Atlas-Pose zwischen den Key-Paaren,
// semantische Pools: kein Kick im Idle, Guard-Posen im
// Shield, kein Ball im Duck, Koerper ohne Effekte, kein
// Morph/Ghosting, keine Duplikate). Zyklische States
// (Idle/Duck/Shield/Victory/Drink) schliessen ueber
// Rueck-Zwischenbilder zum ersten Key (kein Loop-Sprung,
// kein Ping-Pong mehr), Hurt endet im Idle-Auslauf 0,
// Wall folgt vy-Progress 18->19, Ladder = Run-12-Schritt,
// Ball/Screw Tuck-Zyklus 78-82 ohne Stand-Frame 83.
// Schwache Posen neu generiert (1 Sheet, Magenta-Key,
// Fussanker 246, Mitte 128, kein Gesicht/Maske, keine
// Effekte): Marek Slide 55, Magierin/Cowboy/Piratin
// Duck 73 (Blob/Fragment, Piratin Gesicht maskiert),
// Wikingerin Slide 58, Samurai Slide 56, Waldlaeuferin
// Slide 55 (liegend), Astronaut Hurt 85 (kriechend).
export const STATE_INBETWEEN=Object.freeze({
 leon:Object.freeze({idle:[95,90,92,94,91,75,71,70,29,77],duck:[81,79,59,65,56,54,78,64,63,80,58,57,55],shield:[70,71,29,92,26,27,1,90,95,5,0,91,28],victory:[1,0,29,5,2,4,95,75,94,71,70,77,76],drink:[1,0,5,29,90,92,2,4,77,71,70,75,76],hurt:[23,63,79,78,96,80,82,65,18,81,87,59],wall:[23,92,91,1,4,75,76,90,5,77,20,0,2,95],ball:[55,74,72,57,97,58,61,73,63,64,56]}),
 mori:Object.freeze({idle:[90,91,92,95,94,93,29,75,77,76],duck:[78,60,59,79,54,55,63,64,81,56,82,58,80,57],shield:[0,5,1,29,92,91,4,90,93,2,3,95,94],victory:[95,0,5,75,1,2,3,77,93,29,4,94,76],drink:[1,3,77,0,90,5,4,91,76,29,75,2,92],hurt:[102,20,23,19,89,104,22,18,58,101,21,78],wall:[90,0,1,3,94,75,76,2,4,77,95,5,93,22],ball:[103,61,58,72,108,63,74,60,107,59,98]}),
 can:Object.freeze({idle:[90,92,77,93,95,94,71,29,70,76],duck:[78,55,79,24,81,82,103,25,58,102,80,65,61],shield:[71,29,1,4,94,70,90,2,91,95,3,5,93],victory:[95,93,94,5,4,2,77,1,29,71,70,0,3],drink:[90,77,0,5,2,4,75,1,92,70,71,29,3],hurt:[104,18,79,80,99,19,81,109,22,60,61,65],wall:[22,76,77,90,4,3,0,75,2,5,21,95,1,93],ball:[61,74,55,72,63,101,65,73,58,57,60]}),
 marek:Object.freeze({idle:[90,92,77,94,93,95,75,91,71,29],duck:[78,58,79,63,82,80,64,61,57,24,81,60,56],shield:[2,0,29,95,90,3,94,92,93,4,71,5,1],victory:[94,76,0,3,4,2,95,1,93,77,5,71,75],drink:[1,90,75,29,5,0,77,91,71,2,4,92,3],hurt:[59,19,82,80,23,83,81,20,22,89,79,21],wall:[20,90,0,1,5,95,76,4,3,77,94,2,92,21],ball:[64,61,58,99,63,55,101,60,57,102,97]}),
 bollec:Object.freeze({idle:[90,91,92,94,93,95,71,29,70,75],duck:[82,24,58,80,56,55,63,25,81,99,60,78,79,57],shield:[29,94,3,1,93,95,70,0,92,90,4,2,91],victory:[95,94,0,93,1,2,3,5,4,71,29,70,75],drink:[91,71,4,5,1,3,0,90,2,92,29,70,75],hurt:[54,88,81,79,18,89,78,83,55,80,60,65],wall:[1,2,0,92,95,90,22,5,91,4,3,93,94,21],ball:[55,57,72,60,56,63,58,54,74,64,65]}),
 eduard:Object.freeze({idle:[90,91,77,95,93,94,71,29,92,76],duck:[78,80,58,59,79,56,57,24,81,82,60,64,54],shield:[1,4,28,29,24,27,2,71,70,3,26,5,69],victory:[0,71,1,94,4,3,93,76,95,2,29,75,5],drink:[92,29,4,90,3,1,2,0,69,91,71,5,24],hurt:[59,23,82,78,19,60,18,20,58,89,64,65],wall:[23,3,4,76,94,92,90,1,75,91,2,5,93,0],ball:[74,54,72,59,63,57,60,73,56,64,58]}),
 astronaut:Object.freeze({idle:[90,91,92,95,76,94,29,71,93,77],duck:[24,78,57,56,61,82,58,98,79,62,60,96,64],shield:[29,94,0,4,24,72,93,2,73,95,5,71,74],victory:[95,5,4,71,2,3,1,94,93,29,0,76,75],drink:[90,5,92,91,4,2,3,0,75,29,71,76,1],hurt:[18,23,79,80,64,62,81,83,20,61,87,65],wall:[4,0,3,91,95,93,76,5,90,77,2,1,94,22],ball:[60,64,97,73,57,56,72,61,55,54,74]}),
 ninja:Object.freeze({idle:[90,92,91,93,94,75,95,76,29,77],duck:[82,78,24,25,79,80,81,64,56,60,57,63,54],shield:[4,0,92,91,29,95,3,5,93,1,90,2,94],victory:[4,75,1,94,5,2,93,29,95,3,0,76,77],drink:[1,4,0,5,92,3,75,77,76,91,90,29,2],hurt:[58,59,57,82,23,19,78,18,83,60,20,89],wall:[23,76,4,0,2,90,91,77,3,92,75,1,5,94],ball:[60,54,74,72,56,57,58,73,63,55,61]}),
 cowboy:Object.freeze({idle:[90,92,91,93,95,94,70,71,29,25],duck:[80,57,79,61,60,82,64,63,58,24,78,81,59],shield:[20,25,93,95,68,69,24,2,66,23,90,18,67],victory:[95,93,71,3,5,4,0,1,2,70,29,94,25],drink:[92,90,29,0,3,1,5,4,2,70,71,91,25],hurt:[83,21,20,88,18,19,87,58,65,23,22,89],wall:[23,77,3,4,90,93,22,76,0,95,75,1,92,21],ball:[63,58,65,72,74,61,73,64,57,60,59]}),
 waldlaeuferin:Object.freeze({idle:[90,75,91,94,93,76,71,77,92,95],duck:[78,62,57,80,82,79,81,58,59,61,60,64,97],shield:[2,4,93,5,68,69,1,95,92,3,90,94,91],victory:[2,3,76,93,4,1,5,95,0,75,77,94,71],drink:[2,75,76,1,92,4,90,91,0,3,77,5,71],hurt:[20,18,61,81,62,19,80,60,82,57,87,23],wall:[76,3,1,91,93,90,74,2,92,77,75,4,94,72],ball:[61,64,60,57,62,74,72,73,58,59,96]}),
 piratin:Object.freeze({idle:[90,75,76,94,93,95,71,77,29,70],duck:[78,61,58,60,64,24,81,80,57,79,59,82,62],shield:[5,4,71,70,66,68,3,95,24,1,29,94,69],victory:[0,5,71,76,94,93,70,75,4,3,29,77,1],drink:[90,75,1,29,3,4,76,71,77,0,5,70,2],hurt:[22,20,57,58,65,19,23,83,21,59,18,82],wall:[76,75,1,3,90,93,21,5,0,22,77,4,94,20],ball:[72,61,64,74,59,60,57,73,58,62,54]}),
 ritter:Object.freeze({idle:[95,90,93,94,75,24,71,70,76,69],duck:[101,57,54,80,64,25,79,58,81,65,56,82,24,59],shield:[93,4,0,1,69,28,3,2,27,94,5,90,26],victory:[93,5,0,71,76,77,1,70,3,4,2,29,75],drink:[90,76,91,70,0,5,77,71,3,75,92,29,2],hurt:[19,22,18,80,88,89,81,87,20,23,61,65],wall:[94,76,75,3,5,1,91,77,90,0,93,4,2,92],ball:[60,64,73,57,65,59,99,72,62,61,58]}),
 roboter:Object.freeze({idle:[90,92,91,24,93,27,71,94,29,26],duck:[58,57,104,112,60,78,65,102,64,24,59,100,63],shield:[1,0,66,27,94,93,3,26,95,2,68,28,92],victory:[93,76,71,3,2,0,75,1,5,94,29,95,4],drink:[92,76,71,3,1,2,75,0,4,77,29,90,5],hurt:[58,18,79,81,57,115,110,20,59,114,108,83],wall:[23,5,1,3,94,92,77,2,93,76,4,0,90,75],ball:[107,61,113,60,63,97,74,103,109,99,57]}),
 magierin:Object.freeze({idle:[91,71,90,76,27,93,70,29,26,94],duck:[78,25,24,59,79,80,61,58,99,63,82,55,81],shield:[1,5,27,93,67,66,2,94,69,4,26,90,68],victory:[0,4,71,93,26,27,1,95,76,70,29,94,75],drink:[92,90,3,0,76,75,71,1,26,70,29,4,25],hurt:[19,21,61,82,23,20,83,65,22,78,18,64],wall:[23,0,1,75,94,92,91,2,76,90,3,4,93,22],ball:[58,73,61,60,74,63,100,55,72,64,65]}),
 samurai:Object.freeze({idle:[92,75,76,95,91,90,29,77,94,93],duck:[78,60,56,79,57,59,25,58,81,61,82,63,80,64],shield:[95,71,0,1,93,94,29,4,91,90,3,5,92],victory:[93,95,2,3,1,5,94,0,75,71,4,29,76],drink:[90,2,76,3,1,5,0,4,91,29,75,71,92],hurt:[58,60,88,23,82,18,59,78,57,87,61,83],wall:[1,0,4,75,77,94,93,2,76,90,3,5,95,22],ball:[60,54,57,72,59,58,61,73,56,63,64]}),
 wikingerin:Object.freeze({idle:[90,77,75,95,93,91,29,71,94,92],duck:[78,82,80,61,79,59,58,65,24,60,81,25,62],shield:[3,1,93,71,68,67,0,29,91,2,95,4,92],victory:[0,93,94,29,2,3,4,71,5,77,95,75,1],drink:[71,4,77,0,3,1,90,2,92,29,75,91,66],hurt:[18,61,59,87,82,80,79,78,23,81,58,83],wall:[23,95,0,2,90,91,77,4,1,75,93,3,92,20],ball:[54,73,59,72,58,61,62,74,64,60,65]}),
 detektiv:Object.freeze({idle:[90,77,75,94,76,92,93,70,69,95],duck:[24,82,60,61,79,81,64,25,59,58,80,78,63],shield:[0,90,26,27,29,71,2,94,93,5,92,1,70],victory:[5,0,76,71,94,1,93,29,3,75,77,70,2],drink:[0,92,5,70,2,3,1,71,76,75,90,29,77],hurt:[23,80,64,63,61,81,79,20,89,59,88,83],wall:[5,0,1,92,77,20,91,2,75,95,90,94,76,93],ball:[59,56,64,72,60,74,61,58,57,73,63]}),
 rennfahrerin:Object.freeze({idle:[90,76,75,94,77,95,29,93,92,24],duck:[24,57,25,60,79,82,64,61,59,58,78,63,80],shield:[4,0,95,72,1,19,2,74,3,5,93,24,20],victory:[0,29,94,93,3,4,1,77,2,5,71,76,75],drink:[92,3,75,5,0,90,4,1,29,77,76,2,71],hurt:[62,58,97,64,57,81,63,78,59,96,61,83],wall:[23,0,2,75,76,93,4,5,77,1,90,3,94,20],ball:[60,58,55,57,63,62,72,73,64,59,74]}),
 cyberpunk:Object.freeze({idle:[90,92,77,94,76,93,29,95,75,71],duck:[24,60,59,25,127,63,64,78,103,79,65,61,58],shield:[1,5,29,71,3,94,0,92,93,90,2,4,95],victory:[1,5,77,94,2,0,3,4,93,71,76,95,75],drink:[3,92,76,4,1,5,0,90,29,77,75,2,71],hurt:[62,22,80,58,79,114,63,59,83,81,107,65],wall:[72,4,90,0,3,77,92,2,5,75,95,1,76,74],ball:[73,97,58,117,72,124,61,74,98,64,115]}),
});
// online-172 generierte Zwischenbilder (Frames 96/97,
// 13. Atlas-Zeile) mit min-IoU alt->neu; verworfene
// Generierungen, bei denen der Atlas besser war.
export const INBETWEEN_172=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'cyberpunk',state:'slide',pos:2,frame:96,oldMin:0.132,newMin:0.219}),
  Object.freeze({char:'roboter',state:'pound',pos:4,frame:96,oldMin:0.142,newMin:0.343}),
  Object.freeze({char:'mori',state:'slide',pos:7,frame:96,oldMin:0.153,newMin:0.262}),
  Object.freeze({char:'leon',state:'hurt',pos:12,frame:96,oldMin:0.178,newMin:0.191}),
  Object.freeze({char:'rennfahrerin',state:'hurt',pos:6,frame:96,oldMin:0.188,newMin:0.201}),
  Object.freeze({char:'wikingerin',state:'slide',pos:6,frame:96,oldMin:0.190,newMin:0.212}),
  Object.freeze({char:'magierin',state:'slide',pos:6,frame:96,oldMin:0.196,newMin:0.198}),
  Object.freeze({char:'piratin',state:'slide',pos:6,frame:96,oldMin:0.216,newMin:0.268}),
  Object.freeze({char:'cyberpunk',state:'ball',pos:7,frame:97,oldMin:0.095,newMin:0.311}),
  Object.freeze({char:'roboter',state:'ball',pos:9,frame:97,oldMin:0.354,newMin:0.372}),
  Object.freeze({char:'ritter',state:'slide',pos:10,frame:96,oldMin:0.241,newMin:0.399})]),
 rejected:Object.freeze(['ninja:neutralkick','can:hurt',
  'bollec:slide','can:slide','mori:ball']),
 changedSlots:1807,meanPairIoU:Object.freeze([0.530,0.583]),
 minPairIoU:Object.freeze([0.093,0.139]),
 weakSlots:Object.freeze([523,443])});
// online-173 generierte Zwischenbilder (13. Atlas-
// Zeile, Frames 96+) mit min-IoU alt->neu; verworfene
// Generierungen, bei denen der Atlas besser war.
export const INBETWEEN_173=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'cyberpunk',state:'ball',pos:6,frame:98,oldMin:0.132,newMin:0.426}),
  Object.freeze({char:'roboter',state:'pound',pos:6,frame:98,oldMin:0.139,newMin:0.313}),
  Object.freeze({char:'roboter',state:'ball',pos:10,frame:99,oldMin:0.142,newMin:0.240}),
  Object.freeze({char:'cyberpunk',state:'slide',pos:7,frame:99,oldMin:0.146,newMin:0.179}),
  Object.freeze({char:'mori',state:'slide',pos:6,frame:97,oldMin:0.161,newMin:0.322}),
  Object.freeze({char:'mori',state:'ball',pos:14,frame:98,oldMin:0.166,newMin:0.874}),
  Object.freeze({char:'waldlaeuferin',state:'ball',pos:14,frame:96,oldMin:0.174,newMin:0.521}),
  Object.freeze({char:'roboter',state:'duck',pos:10,frame:100,oldMin:0.179,newMin:0.180}),
  Object.freeze({char:'can',state:'slide',pos:9,frame:96,oldMin:0.188,newMin:0.190}),
  Object.freeze({char:'cyberpunk',state:'dodge',pos:12,frame:100,oldMin:0.194,newMin:0.291}),
  Object.freeze({char:'can',state:'slide',pos:4,frame:97,oldMin:0.198,newMin:0.653}),
  Object.freeze({char:'marek',state:'neutralkick',pos:8,frame:96,oldMin:0.214,newMin:0.266}),
  Object.freeze({char:'roboter',state:'neutralkick',pos:8,frame:101,oldMin:0.204,newMin:0.249})]),
 rejected:Object.freeze(['cyberpunk:hurt','mori:hurt',
  'ninja:pound']),
 meanPairIoU:Object.freeze([0.578,0.579]),
 minPairIoU:Object.freeze([0.132,0.138]),
 weakSlots:Object.freeze([458,452]),
 weak25:Object.freeze([120,110]),
 weak20:Object.freeze([30,20])});
// online-174 generierte Zwischenbilder (13./14.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierung, bei der der Atlas besser war.
export const INBETWEEN_174=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'ninja',state:'neutralkick',pos:6,frame:96,oldMin:0.155,newMin:0.221}),
  Object.freeze({char:'cyberpunk',state:'slide',pos:6,frame:101,oldMin:0.163,newMin:0.485}),
  Object.freeze({char:'mori',state:'slide',pos:2,frame:99,oldMin:0.171,newMin:0.34}),
  Object.freeze({char:'cyberpunk',state:'sprint',pos:15,frame:102,oldMin:0.172,newMin:0.226}),
  Object.freeze({char:'can',state:'slide',pos:6,frame:98,oldMin:0.177,newMin:0.325}),
  Object.freeze({char:'roboter',state:'duck',pos:9,frame:102,oldMin:0.178,newMin:0.262}),
  Object.freeze({char:'can',state:'hurt',pos:12,frame:99,oldMin:0.179,newMin:0.268}),
  Object.freeze({char:'can',state:'slide',pos:10,frame:100,oldMin:0.19,newMin:0.235}),
  Object.freeze({char:'cyberpunk',state:'duck',pos:15,frame:103,oldMin:0.193,newMin:0.28}),
  Object.freeze({char:'mori',state:'slide',pos:4,frame:100,oldMin:0.193,newMin:0.685}),
  Object.freeze({char:'cyberpunk',state:'slide',pos:9,frame:104,oldMin:0.197,newMin:0.213}),
  Object.freeze({char:'magierin',state:'slide',pos:7,frame:97,oldMin:0.198,newMin:0.485}),
  Object.freeze({char:'roboter',state:'ball',pos:2,frame:103,oldMin:0.199,newMin:0.341}),
  Object.freeze({char:'rennfahrerin',state:'hurt',pos:7,frame:97,oldMin:0.201,newMin:0.251}),
  Object.freeze({char:'cyberpunk',state:'slide',pos:4,frame:105,oldMin:0.202,newMin:0.506})]),
 rejected:Object.freeze(['bollec:slide']),
 meanPairIoU:Object.freeze([0.5788,0.5791]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([451,445]),
 weak25:Object.freeze([110,97]),
 weak20:Object.freeze([20,3])});
// online-175 generierte Zwischenbilder (13./14.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Mori Hurt, Cyberpunk Hurt/Slide).
export const INBETWEEN_175=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'cyberpunk',state:'sprint',pos:14,frame:106,oldMin:0.199,newMin:0.359}),
  Object.freeze({char:'roboter',state:'duck',pos:7,frame:104,oldMin:0.205,newMin:0.228}),
  Object.freeze({char:'roboter',state:'dodge',pos:1,frame:105,oldMin:0.211,newMin:0.276}),
  Object.freeze({char:'wikingerin',state:'slide',pos:7,frame:97,oldMin:0.212,newMin:0.334}),
  Object.freeze({char:'roboter',state:'sprint',pos:1,frame:106,oldMin:0.213,newMin:0.313}),
  Object.freeze({char:'cyberpunk',state:'hurt',pos:10,frame:107,oldMin:0.216,newMin:0.24}),
  Object.freeze({char:'cyberpunk',state:'sprint',pos:12,frame:108,oldMin:0.216,newMin:0.73}),
  Object.freeze({char:'cyberpunk',state:'slide',pos:1,frame:109,oldMin:0.219,newMin:0.493}),
  Object.freeze({char:'rennfahrerin',state:'sprint',pos:15,frame:98,oldMin:0.22,newMin:0.277}),
  Object.freeze({char:'roboter',state:'ball',pos:3,frame:107,oldMin:0.22,newMin:0.491}),
  Object.freeze({char:'roboter',state:'hurt',pos:10,frame:108,oldMin:0.22,newMin:0.233}),
  Object.freeze({char:'can',state:'ball',pos:9,frame:101,oldMin:0.22,newMin:0.298}),
  Object.freeze({char:'bollec',state:'sprint',pos:1,frame:96,oldMin:0.221,newMin:0.298})]),
 rejected:Object.freeze(['mori:hurt',
  'cyberpunk:hurt',
  'cyberpunk:slide']),
 meanPairIoU:Object.freeze([0.5791,0.5794]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([447,445]),
 weak25:Object.freeze([97,84]),
 weak20:Object.freeze([3,2])});
// online-176 generierte Zwischenbilder (13./14.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Ninja/Detektiv Pound, Roboter Duck,
// Mori Neutralkick, Astronaut Duck).
export const INBETWEEN_176=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'bollec',state:'slide',pos:6,frame:97,oldMin:0.193,newMin:0.45}),
  Object.freeze({char:'rennfahrerin',state:'slide',pos:4,frame:99,oldMin:0.222,newMin:0.297}),
  Object.freeze({char:'can',state:'duck',pos:2,frame:102,oldMin:0.224,newMin:0.34}),
  Object.freeze({char:'magierin',state:'slide',pos:1,frame:98,oldMin:0.224,newMin:0.28}),
  Object.freeze({char:'mori',state:'hurt',pos:6,frame:101,oldMin:0.224,newMin:0.231}),
  Object.freeze({char:'can',state:'duck',pos:4,frame:103,oldMin:0.228,newMin:0.274}),
  Object.freeze({char:'roboter',state:'ball',pos:6,frame:109,oldMin:0.23,newMin:0.495}),
  Object.freeze({char:'cowboy',state:'slide',pos:2,frame:96,oldMin:0.231,newMin:0.26}),
  Object.freeze({char:'roboter',state:'hurt',pos:9,frame:110,oldMin:0.233,newMin:0.275}),
  Object.freeze({char:'bollec',state:'neutralkick',pos:6,frame:98,oldMin:0.233,newMin:0.307})]),
 rejected:Object.freeze(['ninja:pound',
  'roboter:duck',
  'detektiv:pound',
  'ninja:pound',
  'mori:neutralkick',
  'astronaut:duck']),
 meanPairIoU:Object.freeze([0.5794,0.5794]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([445,442]),
 weak25:Object.freeze([84,72]),
 weak20:Object.freeze([2,1])});
// online-177 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Mori/Cyberpunk Hurt, Cyberpunk Grab,
// Astronaut Ball, Rennfahrerin Slide).
export const INBETWEEN_177=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'cyberpunk',state:'slide',pos:10,frame:110,oldMin:0.213,newMin:0.214}),
  Object.freeze({char:'roboter',state:'dodge',pos:6,frame:111,oldMin:0.233,newMin:0.463}),
  Object.freeze({char:'marek',state:'ball',pos:14,frame:97,oldMin:0.234,newMin:0.244}),
  Object.freeze({char:'can',state:'hurt',pos:1,frame:104,oldMin:0.234,newMin:0.266}),
  Object.freeze({char:'marek',state:'neutralkick',pos:10,frame:98,oldMin:0.234,newMin:0.288}),
  Object.freeze({char:'cyberpunk',state:'pound',pos:6,frame:111,oldMin:0.235,newMin:0.272}),
  Object.freeze({char:'cyberpunk',state:'sprint',pos:7,frame:112,oldMin:0.236,newMin:0.261}),
  Object.freeze({char:'cyberpunk',state:'jump',pos:10,frame:113,oldMin:0.236,newMin:0.321}),
  Object.freeze({char:'can',state:'slide',pos:7,frame:105,oldMin:0.236,newMin:0.598}),
  Object.freeze({char:'waldlaeuferin',state:'duck',pos:14,frame:97,oldMin:0.238,newMin:0.42}),
  Object.freeze({char:'ninja',state:'ftilt',pos:12,frame:97,oldMin:0.238,newMin:0.268})]),
 rejected:Object.freeze(['mori:hurt', 'cyberpunk:hurt', 'cyberpunk:grab', 'astronaut:ball', 'rennfahrerin:slide']),
 meanPairIoU:Object.freeze([0.5794,0.5795]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([440,433]),
 weak25:Object.freeze([72,61]),
 weak20:Object.freeze([1,1])});
// online-178 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Ninja/Detektiv Pound, Mori/Rennfahrerin
// Neutralkick, Bollec Duck, Cyberpunk Ftilt).
export const INBETWEEN_178=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'roboter',state:'duck',pos:8,frame:112,oldMin:0.228,newMin:0.357}),
  Object.freeze({char:'ninja',state:'pound',pos:6,frame:98,oldMin:0.23,newMin:0.237}),
  Object.freeze({char:'astronaut',state:'duck',pos:10,frame:96,oldMin:0.232,newMin:0.257}),
  Object.freeze({char:'astronaut',state:'ball',pos:11,frame:97,oldMin:0.237,newMin:0.322}),
  Object.freeze({char:'cyberpunk',state:'hurt',pos:4,frame:114,oldMin:0.238,newMin:0.296}),
  Object.freeze({char:'roboter',state:'ball',pos:11,frame:113,oldMin:0.238,newMin:0.443}),
  Object.freeze({char:'roboter',state:'hurt',pos:6,frame:114,oldMin:0.24,newMin:0.254}),
  Object.freeze({char:'rennfahrerin',state:'upswing',pos:6,frame:100,oldMin:0.241,newMin:0.295}),
  Object.freeze({char:'ritter',state:'slide',pos:12,frame:97,oldMin:0.241,newMin:0.27}),
  Object.freeze({char:'cyberpunk',state:'ball',pos:14,frame:115,oldMin:0.241,newMin:0.263})]),
 rejected:Object.freeze(['ninja:pound', 'detektiv:pound', 'mori:neutralkick', 'bollec:duck', 'cyberpunk:ftilt', 'rennfahrerin:neutralkick']),
 meanPairIoU:Object.freeze([0.5795,0.5796]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([435,435]),
 weak25:Object.freeze([61,48]),
 weak20:Object.freeze([1,1])});
// online-179 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Cyberpunk Hurt/Grab, Rennfahrerin
// Slide/Ftilt/Fall, Bollec Duck).
export const INBETWEEN_179=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'mori',state:'hurt',pos:1,frame:102,oldMin:0.2,newMin:0.203}),
  Object.freeze({char:'cyberpunk',state:'dodge',pos:9,frame:116,oldMin:0.242,newMin:0.362}),
  Object.freeze({char:'cowboy',state:'slide',pos:6,frame:97,oldMin:0.242,newMin:0.334}),
  Object.freeze({char:'cyberpunk',state:'ball',pos:13,frame:117,oldMin:0.243,newMin:0.41}),
  Object.freeze({char:'leon',state:'ball',pos:4,frame:97,oldMin:0.243,newMin:0.349}),
  Object.freeze({char:'marek',state:'ball',pos:13,frame:99,oldMin:0.244,newMin:0.291}),
  Object.freeze({char:'magierin',state:'duck',pos:15,frame:99,oldMin:0.245,newMin:0.359}),
  Object.freeze({char:'rennfahrerin',state:'neutralkick',pos:8,frame:101,oldMin:0.245,newMin:0.254}),
  Object.freeze({char:'marek',state:'pound',pos:4,frame:100,oldMin:0.246,newMin:0.284}),
  Object.freeze({char:'roboter',state:'hurt',pos:4,frame:115,oldMin:0.246,newMin:0.316})]),
 rejected:Object.freeze(['cyberpunk:hurt', 'cyberpunk:grab', 'rennfahrerin:slide', 'bollec:duck', 'rennfahrerin:ftilt', 'rennfahrerin:fall']),
 meanPairIoU:Object.freeze([0.5796,0.5795]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([435,431]),
 weak25:Object.freeze([48,37]),
 weak20:Object.freeze([1,1])});
// online-180 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Ninja Pound, Detektiv Pound, Mori Neutralkick, Bollec Neutralkick, Rennfahrerin Ftilt, Ninja Pound).
export const INBETWEEN_180=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'bollec',state:'duck',pos:13,frame:99,oldMin:0.238,newMin:0.394}),
  Object.freeze({char:'cyberpunk',state:'ftilt',pos:8,frame:118,oldMin:0.24,newMin:0.287}),
  Object.freeze({char:'rennfahrerin',state:'neutralkick',pos:10,frame:102,oldMin:0.241,newMin:0.369}),
  Object.freeze({char:'cyberpunk',state:'jump',pos:1,frame:119,oldMin:0.246,newMin:0.407}),
  Object.freeze({char:'marek',state:'ball',pos:15,frame:101,oldMin:0.246,newMin:0.358}),
  Object.freeze({char:'ritter',state:'slide',pos:9,frame:98,oldMin:0.246,newMin:0.462}),
  Object.freeze({char:'roboter',state:'sprint',pos:2,frame:116,oldMin:0.247,newMin:0.394}),
  Object.freeze({char:'ninja',state:'neutralkick',pos:4,frame:99,oldMin:0.247,newMin:0.265}),
  Object.freeze({char:'cyberpunk',state:'run',pos:15,frame:120,oldMin:0.248,newMin:0.319}),
  Object.freeze({char:'bollec',state:'pound',pos:4,frame:100,oldMin:0.248,newMin:0.413})]),
 rejected:Object.freeze(['ninja:pound', 'detektiv:pound', 'mori:neutralkick', 'bollec:neutralkick', 'rennfahrerin:ftilt', 'ninja:pound']),
 meanPairIoU:Object.freeze([0.5795,0.5796]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([431,424]),
 weak25:Object.freeze([37,26]),
 weak20:Object.freeze([1,1])});
// online-181 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Cyberpunk Hurt, Rennfahrerin Slide, Rennfahrerin Ftilt, Rennfahrerin Fall, Roboter Neutralkick, Magierin Ball, Rennfahrerin Neutralkick).
export const INBETWEEN_181=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'cyberpunk',state:'grab',pos:2,frame:121,oldMin:0.235,newMin:0.366}),
  Object.freeze({char:'rennfahrerin',state:'pound',pos:12,frame:103,oldMin:0.249,newMin:0.312}),
  Object.freeze({char:'can',state:'dodge',pos:1,frame:106,oldMin:0.25,newMin:0.364}),
  Object.freeze({char:'mori',state:'ball',pos:3,frame:103,oldMin:0.25,newMin:0.271}),
  Object.freeze({char:'ninja',state:'pound',pos:7,frame:100,oldMin:0.252,newMin:0.26}),
  Object.freeze({char:'roboter',state:'ftilt',pos:12,frame:117,oldMin:0.253,newMin:0.276}),
  Object.freeze({char:'ritter',state:'ball',pos:15,frame:99,oldMin:0.255,newMin:0.272}),
  Object.freeze({char:'marek',state:'ball',pos:10,frame:102,oldMin:0.255,newMin:0.369}),
  Object.freeze({char:'cyberpunk',state:'run',pos:10,frame:122,oldMin:0.255,newMin:0.263})]),
 rejected:Object.freeze(['cyberpunk:hurt', 'rennfahrerin:slide', 'rennfahrerin:ftilt', 'rennfahrerin:fall', 'roboter:neutralkick', 'magierin:ball', 'rennfahrerin:neutralkick']),
 meanPairIoU:Object.freeze([0.5796,0.5794]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([424,423]),
 weak25:Object.freeze([26,22]),
 weak20:Object.freeze([1,1])});
// online-182 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Ninja Pound, Mori Neutralkick, Bollec Neutralkick, Piratin Slide, Astronaut Duck, Roboter Slide).
export const INBETWEEN_182=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'detektiv',state:'pound',pos:6,frame:96,oldMin:0.229,newMin:0.238}),
  Object.freeze({char:'rennfahrerin',state:'ftilt',pos:6,frame:104,oldMin:0.248,newMin:0.351}),
  Object.freeze({char:'ninja',state:'pound',pos:10,frame:101,oldMin:0.249,newMin:0.295}),
  Object.freeze({char:'magierin',state:'ball',pos:15,frame:100,oldMin:0.251,newMin:0.306}),
  Object.freeze({char:'ritter',state:'slide',pos:2,frame:100,oldMin:0.255,newMin:0.474}),
  Object.freeze({char:'cowboy',state:'slide',pos:4,frame:98,oldMin:0.256,newMin:0.779}),
  Object.freeze({char:'mori',state:'hurt',pos:4,frame:104,oldMin:0.256,newMin:0.304}),
  Object.freeze({char:'bollec',state:'pound',pos:6,frame:101,oldMin:0.256,newMin:0.27}),
  Object.freeze({char:'mori',state:'pound',pos:6,frame:105,oldMin:0.256,newMin:0.324}),
  Object.freeze({char:'rennfahrerin',state:'slide',pos:1,frame:105,oldMin:0.257,newMin:0.29})]),
 rejected:Object.freeze(['ninja:pound', 'mori:neutralkick', 'bollec:neutralkick', 'piratin:slide', 'astronaut:duck', 'roboter:slide']),
 meanPairIoU:Object.freeze([0.5794,0.5795]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([423,425]),
 weak25:Object.freeze([22,21]),
 weak20:Object.freeze([1,1])});
// online-183 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Cyberpunk Hurt, Rennfahrerin Ftilt, Roboter Neutralkick, Rennfahrerin Neutralkick).
export const INBETWEEN_183=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'rennfahrerin',state:'slide',pos:6,frame:106,oldMin:0.237,newMin:0.249}),
  Object.freeze({char:'detektiv',state:'pound',pos:7,frame:97,oldMin:0.238,newMin:0.242}),
  Object.freeze({char:'rennfahrerin',state:'fall',pos:1,frame:107,oldMin:0.246,newMin:0.259}),
  Object.freeze({char:'roboter',state:'dodge',pos:10,frame:118,oldMin:0.259,newMin:0.385}),
  Object.freeze({char:'mori',state:'slide',pos:9,frame:106,oldMin:0.259,newMin:0.332}),
  Object.freeze({char:'mori',state:'ball',pos:6,frame:107,oldMin:0.259,newMin:0.535}),
  Object.freeze({char:'mori',state:'ball',pos:4,frame:108,oldMin:0.26,newMin:0.632}),
  Object.freeze({char:'ritter',state:'duck',pos:1,frame:101,oldMin:0.26,newMin:0.466}),
  Object.freeze({char:'cyberpunk',state:'sprint',pos:6,frame:123,oldMin:0.261,newMin:0.684}),
  Object.freeze({char:'cyberpunk',state:'ball',pos:9,frame:124,oldMin:0.261,newMin:0.359}),
  Object.freeze({char:'can',state:'slide',pos:2,frame:107,oldMin:0.261,newMin:0.424}),
  Object.freeze({char:'bollec',state:'sprint',pos:2,frame:102,oldMin:0.261,newMin:0.748})]),
 rejected:Object.freeze(['cyberpunk:hurt', 'rennfahrerin:ftilt', 'roboter:neutralkick', 'rennfahrerin:neutralkick']),
 meanPairIoU:Object.freeze([0.5795,0.5801]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([425,414]),
 weak25:Object.freeze([21,21]),
 weak20:Object.freeze([1,1])});
// online-184 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Ninja Pound, Mori Neutralkick, Cyberpunk Slide, Ninja Pound, Marek Neutralkick).
export const INBETWEEN_184=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'bollec',state:'neutralkick',pos:4,frame:103,oldMin:0.247,newMin:0.253}),
  Object.freeze({char:'rennfahrerin',state:'slide',pos:7,frame:108,oldMin:0.249,newMin:0.276}),
  Object.freeze({char:'piratin',state:'slide',pos:2,frame:97,oldMin:0.256,newMin:0.378}),
  Object.freeze({char:'astronaut',state:'duck',pos:9,frame:98,oldMin:0.257,newMin:0.316}),
  Object.freeze({char:'roboter',state:'slide',pos:6,frame:119,oldMin:0.258,newMin:0.353}),
  Object.freeze({char:'marek',state:'pound',pos:6,frame:103,oldMin:0.261,newMin:0.287}),
  Object.freeze({char:'astronaut',state:'neutralkick',pos:8,frame:99,oldMin:0.262,newMin:0.32}),
  Object.freeze({char:'cyberpunk',state:'sprint',pos:10,frame:125,oldMin:0.262,newMin:0.38}),
  Object.freeze({char:'cyberpunk',state:'run',pos:9,frame:126,oldMin:0.263,newMin:0.338}),
  Object.freeze({char:'ninja',state:'uppercut',pos:8,frame:102,oldMin:0.263,newMin:0.41}),
  Object.freeze({char:'ritter',state:'slide',pos:6,frame:102,oldMin:0.265,newMin:0.392})]),
 rejected:Object.freeze(['ninja:pound', 'mori:neutralkick', 'cyberpunk:slide', 'ninja:pound', 'marek:neutralkick']),
 meanPairIoU:Object.freeze([0.5801,0.5802]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([414,410]),
 weak25:Object.freeze([21,18]),
 weak20:Object.freeze([1,1])});
// online-199 generierte Zwischenbilder (13./14./15.
// Atlas-Zeile, Frames 96+) mit min-IoU alt->neu;
// verworfene Generierungen, bei denen der Atlas
// besser war (Cyberpunk Hurt, Rennfahrerin Ftilt, Roboter Neutralkick, Rennfahrerin Neutralkick, Cyberpunk Neutralkick, Waldlaeuferin Slide, Ninja Upswing).
export const INBETWEEN_185=Object.freeze({
 generated:Object.freeze([
  Object.freeze({char:'roboter',state:'sprint',pos:15,frame:120,oldMin:0.265,newMin:0.329}),
  Object.freeze({char:'bollec',state:'slide',pos:1,frame:104,oldMin:0.266,newMin:0.356}),
  Object.freeze({char:'bollec',state:'dodge',pos:6,frame:105,oldMin:0.266,newMin:0.34}),
  Object.freeze({char:'cyberpunk',state:'duck',pos:12,frame:127,oldMin:0.266,newMin:0.341}),
  Object.freeze({char:'piratin',state:'slide',pos:7,frame:98,oldMin:0.268,newMin:0.319}),
  Object.freeze({char:'wikingerin',state:'slide',pos:2,frame:98,oldMin:0.268,newMin:0.287}),
  Object.freeze({char:'can',state:'dodge',pos:2,frame:108,oldMin:0.268,newMin:0.549}),
  Object.freeze({char:'can',state:'hurt',pos:13,frame:109,oldMin:0.268,newMin:0.407}),
  Object.freeze({char:'magierin',state:'slide',pos:4,frame:101,oldMin:0.268,newMin:0.365})]),
 rejected:Object.freeze(['cyberpunk:hurt', 'rennfahrerin:ftilt', 'roboter:neutralkick', 'rennfahrerin:neutralkick', 'cyberpunk:neutralkick', 'waldlaeuferin:slide', 'ninja:upswing']),
 meanPairIoU:Object.freeze([0.5802,0.5802]),
 minPairIoU:Object.freeze([0.138,0.138]),
 weakSlots:Object.freeze([410,405]),
 weak25:Object.freeze([18,18]),
 weak20:Object.freeze([1,1])});
const MOVE_KEYS=Object.freeze({run:[6,7,8,9,10,11],
 sprint:[12,13,14,15,16,17],pound:[60,61,62,63,64,65],
 grab:[66,67,68,69,70,71],slide:[54,55,56,57,58,59],
 dodge:[78,79,80,81,82,83],jump:[18,19,20],fall:[21,22,23]});
const _seqCache=new Map();
const IDLE_SEQ=Object.freeze([0]); // online-199
// online-199 (Leon): Bilder nicht flackern, logisch
// aufeinander, fluessige Bewegung ALLE Animationen.
// Ursache Flackern: Zwischenbilder waren naechste
// Silhouetten aus FREMDEN States (Lauf enthielt Ziel-/
// Sprung-/Angriffsposen mit anderem Helm) und liefen
// mit 21-35 fps durch 16 Posen. Jetzt: jede Animation
// nur ihre eigenen Bilder in logischer Reihenfolge
// (Kontakt-Abwaerts-Passing-Abstoss-Flug, Lead-Key-
// Follow), kein fremdes Bild, kein Loop-Sprung.
// Leon Lauf 8 neue Jogger-Bilder (Ellbogen ~90 Grad,
// Arme gegenlaeufig zu Beinen), Sprint 4 Sprinter-
// Bilder (starke Vorlage, Arme pumpen Wange-Huefte,
// Umhang voll im Bild, nicht abgeschnitten).
export const OWN_SEQ=Object.freeze({
 idle:_seq(0),run:_seq(6,7,8,9,10,11),sprint:_seq(12,13,14,15,16,17),
 jump:_seq(18,19,20),fall:_seq(21,22,23),charge:_seq(24,25,26,27,28,29),
 fire:_seq(24,25,26,27,28,29),rocket:_seq(24,25,26,27,28,29),
 ftilt:_seq(30,31,32,33,34,35),dash:_seq(30,31,32,33,34,35),
 uppercut:_seq(36,37,38,39,40,41),upswing:_seq(42,43,44,45,46,47),
 neutralkick:_seq(48,49,50,51,52,53),jab:_seq(48,49,50,51,52,53),
 slide:_seq(54,55,56,57,58,59),pound:_seq(60,61,62,63,64,65),
 bomb:_seq(60,61,62,63,64,65),dair:_seq(60,61,62,63,64,65),
 grab:_seq(66,67,68,69,70,71),duck:_seq(73),shield:_seq(76),
 dodge:_seq(78,79,80,81,82,83),screw:_seq(78,79,80,81,82),
 ball:_seq(78),hurt:_seq(84,85,86),dizzy:_seq(84,85),
 launch:_seq(87,88,89),ko:_seq(87,88,89),victory:_seq(90,91,92),
 drink:_seq(93,94,95),eat:_seq(93,94),wall:_seq(18,19),
 land:_seq(72,73),edge:_seq(66,67),respawn:_seq(0),
 upwhirl:_seq(0),sidewhirl:_seq(0)});
// Bein-Tiefenordnung (Leon online-191/192): Zwei
// getrennte Begriffe, die nicht vermischt werden:
// 1) Schrittposition vorne/hinten wechselt laufend.
// 2) Tiefenidentitaet Vordergrund/Hintergrund bleibt
//    innerhalb einer Blickrichtung fest. Das Nahbein
//    (Aussenseite, hell) bleibt immer Vordergrund und
//    ueberdeckt bei Ueberlappung das Fernbein
//    (Innenseite, dunkler), auch wenn das Nahbein gerade
//    hinten und das Fernbein gerade vorne ist. Erst die
//    Umdreh-Kante zeigt die andere Koerperhaelfte; dann
//    ist deren Nahbein der feste Vordergrund.
// Beide Beine: dieselbe Animation, halber Zyklus
// versetzt. Jedes Bein folgt kontinuierlich vorne ->
// Standphase nach hinten (Fuss flach, Oberkoerper
// ueberholt, Ferse/Zehenspitzen) -> hinten angewinkelt
// -> Schwungphase zurueck nach vorne. Kein Zurueck-
// springen von hinten direkt in die Frontpose.
export const LEG_STRIDE_CYCLE=Object.freeze([
 Object.freeze({phase:0,position:'front',segment:'stance-front-to-back',knee:'slightly-bent',foot:'flat-contact'}),
 Object.freeze({phase:0.25,position:'passing',segment:'stance-front-to-back',knee:'bent-under-body',foot:'flat-under-body'}),
 Object.freeze({phase:0.5,position:'back',segment:'stance-front-to-back',knee:'nearly-straight',foot:'toe-off'}),
 Object.freeze({phase:0.75,position:'return',segment:'swing-back-to-front',knee:'bent',foot:'lifted-returning'})]);
export function legStridePose(phase=0){
 const u=((phase%1)+1)%1;
 const segment=u<0.5?'stance-front-to-back':'swing-back-to-front';
 const position=u<0.125||u>=0.875?'front':u<0.375?'passing':u<0.625?'back':'return';
 return {phase:u,position,segment,
  // +1 = Fuss ganz vorne, -1 = ganz hinten; stetig,
  // daher vorne->hinten und angewinkelt zurueck.
  footForward:Math.cos(u*Math.PI*2),
  kneeBend:segment==='swing-back-to-front'
   ?Math.sin((u-0.5)*Math.PI*2):Math.sin(u*Math.PI)*0.45,
  footContact:u<0.5};}
export const GAIT_LEG_LAYERS=Object.freeze({
 sameAnimation:true,phaseOffset:0.5,
 // Leon online-199 Korrektur: hinteres Bein (Innenseite)
 // ist VOR dem vorderen Bein (Aussenseite) sichtbar.
 // Tiefe/Surface folgen der Schrittposition, nicht einer
 // festen Beinidentitaet. Beide Beine laufen dieselbe
 // Positionsanimation versetzt und nehmen auf der
 // X-Achse die Anfangsposition des jeweils anderen ein
 // (A startet vorne/+X, B hinten/-X; nach halbem Loop
 // steht A auf Bs Anfangs-X und B auf As Anfangs-X).
 fixedDepthIdentity:false,depthByStridePosition:true,
 depthSwapsWithStride:true,
 rearInsideInFrontOfFrontOutside:true,
 rearInsideOccludesFrontOutside:true,
 xAxisStartPositionSwap:true,loopLengthened:true,
 leonLoopSteps:32,loopDurationFactor:2,
 cycle:LEG_STRIDE_CYCLE,
 legA:Object.freeze({identity:'legA',startX:1,
  startPosition:'front'}),
 legB:Object.freeze({identity:'legB',startX:-1,
  startPosition:'back'}),
 nearLeg:Object.freeze({identity:'legA',startX:1}),
 farLeg:Object.freeze({identity:'legB',startX:-1}),
 frontLeg:Object.freeze({position:'front',
  surface:'outside',depth:1,brightness:1}),
 rearLeg:Object.freeze({position:'back',
  surface:'inside',depth:3,brightness:0.62}),
 depthOrder:Object.freeze(['frontLegOutside','cape',
  'torso','rearLegInside','frontArm'])});
export function gaitLegLayersFor(charId,state='run',t=0,face=1){
 const seq=seqForState(charId,state);
 const fps=LEON_ANIM_FPS[state]||LEON_ANIM_FPS.default;
 const u=((t*fps)%seq.length+seq.length)%seq.length;
 const i=Math.floor(u)%seq.length;
 const offsetSteps=Math.floor(seq.length/2);
 const aPhase=u/seq.length;
 const bPhase=((u+offsetSteps)%seq.length)/seq.length;
 const mk=(identity,startX,phase,frame)=>{
  const stride=legStridePose(phase);
  const rear=stride.footForward<0;
  return {identity,startX,x:stride.footForward,
   phase,frame,stride,
   position:rear?'back':'front',
   surface:rear?'inside':'outside',
   layer:rear?'foreground':'background',
   depth:rear?3:1,brightness:rear?0.62:1,
   // X-Achsen-Anfangsposition des anderen eingenommen,
   // sobald das Vorzeichen gegenueber dem Start wechselt.
   xAxisStartSwapped:Math.sign(stride.footForward||startX)!==startX};};
 const legA=mk('legA',1,aPhase,seq[i]);
 const legB=mk('legB',-1,bPhase,seq[(i+offsetSteps)%seq.length]);
 const rearLeg=legA.x<legB.x?legA:legB;
 const frontLeg=rearLeg===legA?legB:legA;
 return {state,face:face<0?-1:1,phase:aPhase,
  legA,legB,nearLeg:legA,farLeg:legB,frontLeg,rearLeg,
  loopSteps:seq.length,loopLengthened:seq.length>16,
  xAxisStartPositionSwap:true,
  rearInsideInFrontOfFrontOutside:true,
  fixedDepthIdentity:false,depthByStridePosition:true,
  depthSwapsWithStride:true,
  rearInsideOccludesFrontOutside:true,
  depthOrder:GAIT_LEG_LAYERS.depthOrder};}
// Bein-Tiefe fuer ALLE Animationen (Leon online-199):
// Gang/Ladder nutzt die Gegenphase fuer das Fernbein;
// andere States haben ihre Beinpose im Frame gebacken,
// werden aber in derselben Reihenfolge Fernbein ->
// Koerper -> Nahbein gezeichnet, nie umgekehrt.
export function legLayersForState(charId,state='idle',t=0,face=1,frame=null){
 if(state==='run'||state==='sprint'||state==='ladder')
  return gaitLegLayersFor(charId,state==='ladder'?'run':state,t,face);
 const f=frame??frameForState(charId,state,t);
 const legA={identity:'legA',startX:1,x:1,frame:f,phase:0,
  stride:legStridePose(0),position:'front',
  surface:'outside',layer:'background',depth:1,brightness:1,
  xAxisStartSwapped:false};
 const legB={identity:'legB',startX:-1,x:-1,frame:f,phase:0.5,
  stride:legStridePose(0.5),position:'back',
  surface:'inside',layer:'foreground',depth:3,brightness:0.62,
  xAxisStartSwapped:false};
 return {state,face:face<0?-1:1,phase:0,legA,legB,
  nearLeg:legA,farLeg:legB,frontLeg:legA,rearLeg:legB,
  loopSteps:16,loopLengthened:false,
  xAxisStartPositionSwap:true,
  rearInsideInFrontOfFrontOutside:true,
  fixedDepthIdentity:false,depthByStridePosition:true,
  depthSwapsWithStride:true,
  rearInsideOccludesFrontOutside:true,
  depthOrder:GAIT_LEG_LAYERS.depthOrder};}
// Umdreh-Animation (Leon online-199): eigene Drehframes
// im Leon-Atlas (100 Idle rechts/Greifarm vorne, 101 Idle
// links/Kanonenarm vorne, 102 Lauf rechts/Greifarm vorne,
// 103 Lauf links/Kanonenarm vorne). Gemeinsame Y-Achse/
// Paper-Look, andere Koerperhaelfte nach der Kante, der
// richtige (kameranahe) Arm ist vorne und diagonal zu
// den Beinen. Vorhandene Posen logisch gespiegelt +
// Kanonenarm als Vorderarm kompositiert, kein Rig/Mesh.
export const TURN_SPEC=Object.freeze({
 frames:Object.freeze({idleRight:100,idleLeft:101,
  runRight:102,runLeft:103}),
 frontArmRight:'grabArm',frontArmLeft:'cannonArm',
 axis:'shared-y',paperLook:true,mirroredOtherHalf:true,
 armDiagonalToLegs:true,generated:false,
 source:'existing-poses-mirrored-composited'});
export function turnFrameFor(charId,state='idle',progress=0,sideFace=1){
 const moving=state==='run'||state==='sprint';
 if(charId==='leon')return sideFace<0
  ? (moving?TURN_SPEC.frames.runLeft:TURN_SPEC.frames.idleLeft)
  : (moving?TURN_SPEC.frames.runRight:TURN_SPEC.frames.idleRight);
 const st=CHAR_LEON_LEVEL_START[charId];
 if(st==null)return null;
 return st+(moving?(sideFace<0?15:14):(sideFace<0?13:12));}
export const GAIT_SPEC=Object.freeze({
 run:Object.freeze({style:'jogger',elbowsDeg:122,elbowsBehindDeg:76,elbowsHorizontalDeg:108,
  armSwing:'diagonal-counter-to-legs',lean:'upright',
  noPunch:true,flightPhase:false,alwaysOneFootGround:true,
  cycle:Object.freeze(['flat-contact','weight-down',
   'torso-overtakes','toe-off-heel-high',
   'other-foot-flat-contact','weight-down2',
   'torso-overtakes2','toe-off2'])}),
 sprint:Object.freeze({style:'sprinter',elbowsDeg:112,elbowsBehindDeg:68,elbowsHorizontalDeg:98,
  armSwing:'diagonal-open-elbow-forearm-rotates-forward',lean:'forward',
  noPunch:true,flightPhase:'brief-between-steps',
  realJump:false,hover:false,capeClipped:false})});
// online-199 Armwinkel (Leon): insgesamt weniger stark
// angewinkelt. Hinter dem Ruecken winkelt der Arm staerker
// an; sobald der Unterarm wieder horizontal ist, kruemmt
// er kaum weiter, sondern dreht sich nach vorne, statt
// stark nach oben zu gehen. pump=-1 Arm hinten, 0 Unterarm
// horizontal, +1 Arm vorne. Sprint bleibt groesser und
// schneller als Lauf, beide Zyklen langsamer als online-199.
export const GAIT_ARM_SPEC=Object.freeze({
 run:Object.freeze({elbowFrontDeg:122,elbowHorizontalDeg:108,
  elbowBehindDeg:76,forearmBehindDeg:-42,
  forearmHorizontalDeg:0,forearmFrontDeg:6,
  cycleFps:16,phaseDivisor:40,slowerThan194:true}),
 sprint:Object.freeze({elbowFrontDeg:112,elbowHorizontalDeg:98,
  elbowBehindDeg:68,forearmBehindDeg:-48,
  forearmHorizontalDeg:0,forearmFrontDeg:4,
  cycleFps:20,phaseDivisor:33,slowerThan194:true,
  fasterAndLargerThanRun:true,swingAmp:1.9,
  sakuraiExaggerated:true,handTravelMin:92,
  cheekToHip:true,oneBody:true}),
 diagonalToLegs:true,noPunch:true,
 forearmRotatesForwardAfterHorizontal:true,
 maxRiseAfterHorizontalDeg:4});
export function gaitArmPose(pump=0,sprintF=0){
 const q=Math.max(-1,Math.min(1,Number.isFinite(pump)?pump:0));
 const sf=Math.max(0,Math.min(1,Number.isFinite(sprintF)?sprintF:0));
 const R=GAIT_ARM_SPEC.run,S=GAIT_ARM_SPEC.sprint;
 const mix=(a,b)=>a+(b-a)*sf;
 const behind=mix(R.elbowBehindDeg,S.elbowBehindDeg);
 const horiz=mix(R.elbowHorizontalDeg,S.elbowHorizontalDeg);
 const front=mix(R.elbowFrontDeg,S.elbowFrontDeg);
 const smooth=x=>x*x*(3-2*x);
 const elbowDeg=q<0?behind+(horiz-behind)*smooth(q+1)
  :horiz+(front-horiz)*smooth(q);
 const forearmBehind=mix(R.forearmBehindDeg,S.forearmBehindDeg);
 const forearmFront=mix(R.forearmFrontDeg,S.forearmFrontDeg);
 // Ab horizontal (q>=0) bleibt der Unterarm fast horizontal
 // und dreht/transportiert die Hand nach vorne; kein
 // starkes Hochgehen Richtung Wange mehr.
 const forearmDeg=q<0?forearmBehind*(1-smooth(q+1))
  :forearmFront*smooth(q);
 const amp=1+0.9*sf; // Sprint deutlich weiter vor/zurueck (Sakurai)
 const elbow={x:(-11+q*(13+14*sf))*amp,
  y:21-Math.max(0,-q)*3};
 const rad=forearmDeg*Math.PI/180, len=25+10*sf;
 const hand={x:elbow.x+Math.cos(rad)*len,
  y:elbow.y+Math.sin(rad)*len};
 return {pump:q,sprintF:sf,elbowDeg,forearmDeg,
  elbow,hand,diagonalToLegs:true,
  rotatesForwardAfterHorizontal:q>=0,
  risesStronglyAfterHorizontal:false};}
export function sprintArmSwingFor(t=0){
 const fps=LEON_ANIM_FPS.sprint||20;
 const ph=Math.sin(t*fps*Math.PI/8);
 const poseF=gaitArmPose(ph,1),poseB=gaitArmPose(-ph,1);
 return {phase:ph,dx:ph*4.5,rot:ph*0.075,
  scaleX:1+Math.abs(ph)*0.045,
  handTravel:Math.abs(poseF.hand.x-poseB.hand.x),
  exaggerated:true,oneBody:true,overlayArms:false};}
// 16-Schritt-Takt, eigene Bilder gehalten (Hold), keine
// Fremdbilder: Pose wechselt nur logisch weiter.
function grid16(keys,pos,tail=null){
 const seq=new Array(16); let cur=keys[0];
 for(let i=0;i<16;i++){const k=pos.indexOf(i);
  if(k>=0)cur=keys[k]; seq[i]=cur;}
 if(tail!==null)seq[15]=tail;
 return Object.freeze(seq);}
const MOVE_POS=Object.freeze([0,3,5,8,11,13]);
const ATK_POS=Object.freeze([0,3,5,9,11,14]);
const TRI_POS=Object.freeze([0,5,11]);
// Generierte eigene Zwischenbilder (online-172..180,
// Frames 96+) an ihrer logischen Position.
const EXTRA_OWN_POSES={"cyberpunk": {"slide": [[2, 96], [7, 99], [6, 101], [9, 104], [4, 105], [1, 109], [10, 110]], "dodge": [[12, 100], [9, 116]], "sprint": [[15, 102], [14, 106], [12, 108], [7, 112], [6, 123], [10, 125]], "hurt": [[10, 107], [4, 114]], "pound": [[6, 111]], "jump": [[10, 113], [1, 119]], "ftilt": [[8, 118]], "run": [[15, 120], [10, 122], [9, 126]], "grab": [[2, 121]]}, "roboter": {"pound": [[4, 96], [6, 98]], "neutralkick": [[8, 101]], "dodge": [[1, 105], [6, 111], [10, 118]], "sprint": [[1, 106], [2, 116], [15, 120]], "hurt": [[10, 108], [9, 110], [6, 114], [4, 115]], "ftilt": [[12, 117]], "slide": [[6, 119]]}, "mori": {"slide": [[7, 96], [6, 97], [2, 99], [4, 100], [9, 106]], "hurt": [[6, 101], [1, 102], [4, 104]], "pound": [[6, 105]]}, "rennfahrerin": {"hurt": [[6, 96], [7, 97]], "sprint": [[15, 98]], "slide": [[4, 99], [1, 105], [6, 106], [7, 108]], "upswing": [[6, 100]], "neutralkick": [[8, 101], [10, 102]], "pound": [[12, 103]], "ftilt": [[6, 104]], "fall": [[1, 107]]}, "wikingerin": {"slide": [[6, 96], [7, 97], [2, 98]]}, "magierin": {"slide": [[6, 96], [7, 97], [1, 98], [4, 101]]}, "piratin": {"slide": [[6, 96], [2, 97], [7, 98]]}, "ritter": {"slide": [[10, 96], [12, 97], [9, 98], [2, 100], [6, 102]]}, "can": {"slide": [[9, 96], [4, 97], [6, 98], [10, 100], [7, 105], [2, 107]], "hurt": [[12, 99], [1, 104], [13, 109]], "dodge": [[1, 106], [2, 108]]}, "marek": {"neutralkick": [[8, 96], [10, 98]], "pound": [[4, 100], [6, 103]]}, "ninja": {"neutralkick": [[6, 96], [4, 99]], "ftilt": [[12, 97]], "pound": [[6, 98], [7, 100], [10, 101]], "uppercut": [[8, 102]]}, "bollec": {"sprint": [[1, 96], [2, 102]], "slide": [[6, 97], [1, 104]], "neutralkick": [[6, 98], [4, 103]], "pound": [[4, 100], [6, 101]], "dodge": [[6, 105]]}, "cowboy": {"slide": [[2, 96], [6, 97], [4, 98]]}, "detektiv": {"pound": [[6, 96], [7, 97]]}, "astronaut": {"neutralkick": [[8, 99]]}};
function seqBase(charId,state='idle'){
 if(state==='idle'||state==='respawn')return IDLE_SEQ;
 if(state==='ball')return _seq(78);
 if(state==='upwhirl'||state==='sidewhirl')return _seq(0);
 if(state==='ladder')return seqBase(charId,'run');
 // online-199 (Leon-Korrektur): Beine/Arme wechseln
 // SICHTBAR die Position. Phase A: Nahbein hell vorne,
 // Kanonenarm hinten. Phase B (Frames 104-107, neu
 // generiert + Fernbein vorne dunkel/Innenseite,
 // Nahbein hinten hell/Aussenseite): Fernbein vorne,
 // Kanonenarm vorne. Dazwischen Passing-Posen. Feste
 // Tiefenidentitaet bleibt, Schrittposition wechselt.
 // Loop verlaengert auf 32 Schritte: erste Haelfte
 // hinteres Bein A + vorderes Bein kombiniert, zweite
 // Haelfte beginnt mit vertauschten Positionen; jedes
 // Bein nimmt die Anfangs-X-Position des anderen ein.

 // online-200 alle Charaktere Leon-Stand: eigene Gegen-
 // phasen + Angriffs-Keyposen, 32-Schritt-Gangloop.
 const _ll=CHAR_LEON_LEVEL_START[charId];
 if(_ll!=null){
  if(state==='run')return Object.freeze(
   [6,7,8,_ll,_ll+1,9,10,11,6,7,_ll,_ll+1,8,9,11,6,
    7,8,_ll,_ll+1,9,10,11,6,7,_ll,_ll+1,8,9,11,6,7]);
  if(state==='sprint')return Object.freeze(
   [12,13,14,_ll+2,_ll+3,15,16,17,12,13,_ll+2,_ll+3,14,15,17,12,
    13,14,_ll+2,_ll+3,15,16,17,12,13,_ll+2,_ll+3,14,15,17,12,13]);
  const atkKeys={uppercut:[_ll+4,36,_ll+5,38,40,41],
   ftilt:[_ll+6,30,_ll+7,32,33,35],
   dash:[_ll+6,30,_ll+7,32,33,35],
   upswing:[42,43,_ll+8,44,45,47],
   neutralkick:[48,49,_ll+9,50,51,53],
   jab:[48,49,_ll+9,50,51,53],
   dair:[60,61,_ll+10,62,63,65]}[state];
  if(atkKeys)return grid16(atkKeys,ATK_POS,0);
  if(state==='grab')return Object.freeze(
   [66,66,66,67,67,_ll+11,_ll+11,_ll+11,69,69,70,70,71,71,71,71]);
 }
 if(charId==='leon'&&state==='run')
  return Object.freeze([6,7,8,96,104,105,9,10,11,97,6,7,104,105,8,9,
   11,97,6,7,104,105,8,9,11,97,104,105,8,9,11,97]);
 if(charId==='leon'&&state==='sprint')
  return Object.freeze([12,13,14,98,106,107,15,16,17,99,12,13,106,107,14,15,
   17,99,12,13,106,107,14,15,17,99,106,107,14,15,17,99]);
 // online-199 Angriffs-Keyposen Leon (108-115 neu
 // generiert): Lead-in extrem -> Active ueber Mitte ->
 // Follow-through, statt aufrechter Standposen.
 if(charId==='leon'){
  const atkKeys={uppercut:[108,36,109,38,40,41],
   ftilt:[110,30,111,32,33,35],dash:[110,30,111,32,33,35],
   upswing:[42,43,112,44,45,47],
   neutralkick:[48,49,113,50,51,53],jab:[48,49,113,50,51,53],
   dair:[60,61,114,62,63,65]}[state];
  if(atkKeys)return grid16(atkKeys,ATK_POS,0);
  if(state==='grab')return Object.freeze([66,66,66,67,67,115,115,115,69,69,70,70,71,71,71,71]);}
 const own=CHAR_POSE_SEQ[charId]?.[state];
 // Duck/Schild halten ihre Pose (kein Zeit-Loop durch
 // 3 Posen = Flackern), eigene Char-Pose wenn vorhanden.
 if(state==='duck'||state==='shield'){
  const base=own||OWN_SEQ[state];
  return Object.freeze(new Array(16).fill(
   base[Math.min(1,base.length-1)]));}
 const keys=own||(state==='grab'
   ?(GRAB_POSE_SPEC[charId]||OWN_SEQ.grab):null)
  ||OWN_SEQ[state]||LEON_ATLAS.anims[state]||IDLE_SEQ;
 if(keys.length===6){
  const atk=['ftilt','uppercut','upswing','neutralkick',
   'charge','fire','rocket','dash','jab'].includes(state);
  return grid16(keys,atk?ATK_POS:MOVE_POS,
   atk&&state!=='charge'?0:null);}
 if(keys.length===3)
  return grid16(keys,TRI_POS,
   state==='jump'?21:state==='hurt'?0:null);
 if(keys.length===2)return grid16(keys,[0,8]);
 if(keys.length===4)return grid16(keys,[0,4,8,12]);
 if(keys.length===5)return grid16(keys,[0,3,6,9,12]);
 return keys;}
export function seqForState(charId,state='idle'){
 if(state==='ladder')return seqForState(charId,'run');
 const seq=seqBase(charId,state);
 const ex=EXTRA_OWN_POSES[charId]?.[state];
 if(!ex||seq.length!==16)return seq;
 const out=[...seq];
 for(const [pos,fr] of ex)out[pos]=fr;
 return Object.freeze(out);}
// Lauf/Sprint/Ladder: Frame aus zurueckgelegter Strecke
// (runPhase, ein Gangzyklus = 16 Schritte online-171,
// gleiche Zyklusdauer wie vorher 6 Frames), nicht Weltzeit -
// sonst skaten die Fuesse (Atlas 16/20 fps gegen Gang
// 8/12,6 fps bei Tempo) und alle Spieler laufen synchron.
// online-199 mehr Frames zwischen den Beinen (Leon):
// Gang-Zwischenbild nur in der Beinzone - naechstes
// logisches Gangbild wird mit Alpha=frac in die untere
// Koerperhaelfte eingeblendet, Oberkoerper/Arme bleiben
// opak ein Bild. So entstehen Zwischen-Beinpositionen
// (Kontakt->Passing->Abstoss) statt Sprung je Pose.
export const GAIT_INBETWEEN=Object.freeze({legBandTop:0,
 states:Object.freeze(['run','sprint','ladder']),
 singleBody:true,bodies:1,legs:2,arms:2,head:1,
 overlayBodyParts:false,extraLegs:false,extraArms:false,
 extraTorso:false,upperBodyOpaque:true,
 rearInsideAfterBody:false,rearInsideClipX:0,
 frontOutsideBeforeRearInside:false,
 wholeNextFrameOverBody:false});
export const ONE_BODY_ANIM_SPEC=Object.freeze({
 version:'online-201',bodies:1,legs:2,arms:2,head:1,
 singleAtlasFrame:true,overlayParts:false,
 appliesToAllAnimations:true,runSprintIncluded:true});
export function gaitBlendFor(charId,state,t=0){
 const seq=seqForState(charId,state);
 const fps=LEON_ANIM_FPS[state]||LEON_ANIM_FPS.default;
 const u=((t*fps)%seq.length+seq.length)%seq.length;
 const i=Math.floor(u)%seq.length;
 return {frame:seq[i],next:seq[(i+1)%seq.length],frac:u-i,seq,index:i};}
export function gaitFrameTime(state,phase=0,charId='leon'){
 const fps=LEON_ANIM_FPS[state]||LEON_ANIM_FPS.default;
 return phase*16/(Math.PI*2*fps);}
// online-199 Bodenkontakt statt Schweben (Leon): Sprint
// hatte nur 4 Posen x 4 Schritte, alle unten buendig
// verankert = eingeklappte Beine schwebten. Jetzt 8
// Sprint-Posen (Kontakt/Down/Passing/Abstoss/Flug je
// Bein) + Gang-Bob: Down sinkt der Koerper in die Knie
// (scaleY um Fussanker, Fuss bleibt gepflanzt), nur im
// kurzen Flug hebt er ab (dy<0), Kontakt dy=0. Arme
// schwingen gross vor/zurueck, Ellenbogen ~90 Grad,
// gegenlaeufig zu den Beinen, Kanonenarm schwingt mit
// (halb hinten hinter der Huefte, halb vorn an der
// Wange) statt dauerhaft nach vorn zu zeigen.
export const GAIT_BOB_SPEC=Object.freeze({
 runAmp:0,sprintAmp:2.2,downScaleY:0.022,
 contactDy:0,runFlight:false,alwaysOneFootGround:true,
 sprintFlight:'brief-between-steps',realJump:false,
 armSwing:'diagonal-open-elbow-forearm-rotates-forward',elbowsDeg:122,elbowsBehindDeg:76,
 cannonArmSwings:true,sprintPoses:8,noPunch:true});
// online-199 Gewichtsverlagerung (Leon): Lauf IMMER ein
// Fuss am Boden (dy nie <0, keine Flugphase): flacher
// Kontakt -> Gewicht sinkt -> Oberkoerper ueberholt den
// stehenden Fuss -> Ferse hoch bis Zehenspitzen ->
// anderer Fuss flach davor, Kraft in den Schritt. Arme
// angewinkelt diagonal zu Beinen, kein Zuschlagen.
// Nur Sprint: nach Abdruck kurze natuerliche Phase ohne
// Bodenkontakt zwischen Schritten, kein Sprung/Schweben.
export function gaitBobFor(state,t=0){
 if(state!=='run'&&state!=='sprint')
  return {dy:0,scaleY:1,u:0};
 const fps=LEON_ANIM_FPS[state];
 const u=((t*fps)%16+16)%16;
 const s=(u%8)/8;
 const down=Math.exp(-Math.pow((s-0.25)/0.16,2));
 let dy=0;
 if(state==='sprint'){
  const d=Math.min(Math.abs(s-0.92),1-Math.abs(s-0.92));
  dy=-GAIT_BOB_SPEC.sprintAmp*Math.exp(-Math.pow(d/0.07,2));}
 return {u,dy,scaleY:1-GAIT_BOB_SPEC.downScaleY*down};}
export const HAND_ANCHOR_PHASE=Object.freeze({
 leon:Object.freeze([[29.1,-72.1],[37.2,-69.2],[37.2,-70.6],[37.0,-70.2],[13.3,-63.5],[12.4,-63.3]]),
 mori:Object.freeze([[45.6,-81.2],[39.4,-83.9],[37.9,-84.0],[41.6,-88.3],[40.9,-87.0],[36.6,-81.3]]),
 can:Object.freeze([[27.8,-79.5],[36.3,-77.4],[36.2,-74.6],[35.6,-70.8],[22.4,-55.2],[15.0,-59.8]]),
 marek:Object.freeze([[32.2,-79.0],[36.3,-68.5],[34.8,-70.2],[21.1,-70.2],[20.2,-71.2],[16.7,-59.4]]),
 bollec:Object.freeze([[30.5,-81.6],[36.0,-73.0],[38.2,-55.2],[37.5,-72.4],[17.2,-55.9],[13.0,-56.6]]),
 eduard:Object.freeze([[25.0,-60.8],[35.2,-69.0],[37.0,-68.3],[37.1,-57.3],[31.6,-75.3],[17.9,-52.2]]),
 astronaut:Object.freeze([[27.4,-78.9],[37.5,-75.5],[37.2,-80.4],[27.2,-77.0],[23.5,-77.5],[14.6,-54.6]]),
 ninja:Object.freeze([[42.2,-74.6],[39.8,-75.1],[43.7,-79.6],[45.1,-78.7],[42.6,-72.8],[43.9,-78.1]]),
 cowboy:Object.freeze([[29.9,-77.8],[38.6,-72.7],[36.6,-71.0],[30.5,-70.4],[17.6,-64.0],[13.2,-64.3]]),
 waldlaeuferin:Object.freeze([[35.0,-68.6],[42.8,-66.5],[42.9,-70.5],[42.4,-70.8],[34.9,-49.4],[32.2,-57.3]]),
 piratin:Object.freeze([[31.3,-77.5],[38.2,-73.8],[38.2,-75.4],[37.0,-73.9],[21.3,-53.9],[16.0,-49.8]]),
 ritter:Object.freeze([[32.4,-83.3],[35.4,-79.6],[34.3,-81.5],[22.2,-72.8],[21.4,-38.2],[21.0,-38.1]]),
 roboter:Object.freeze([[27.4,-74.4],[34.9,-73.1],[35.1,-74.8],[26.4,-62.3],[20.7,-49.1],[11.9,-55.7]]),
 magierin:Object.freeze([[26.1,-72.1],[34.7,-69.1],[34.9,-72.1],[27.5,-65.9],[20.8,-56.9],[11.3,-66.4]]),
 samurai:Object.freeze([[32.2,-77.7],[36.8,-74.0],[34.1,-70.9],[27.3,-73.6],[26.8,-73.6],[20.1,-59.1]]),
 wikingerin:Object.freeze([[34.9,-78.4],[35.5,-75.6],[35.5,-73.4],[31.4,-65.7],[28.2,-62.9],[25.7,-38.4]]),
 detektiv:Object.freeze([[33.0,-84.9],[34.0,-77.2],[38.9,-66.3],[28.1,-81.3],[9.4,-63.8],[9.0,-63.7]]),
 rennfahrerin:Object.freeze([[25.5,-82.9],[31.7,-75.2],[30.6,-70.1],[26.4,-75.1],[26.4,-70.7],[12.0,-69.0]]),
 cyberpunk:Object.freeze([[33.3,-85.9],[38.9,-72.8],[33.9,-86.4],[26.1,-76.1],[24.0,-71.3],[11.5,-63.7]])});
// online-172 Lasso-Anker aller 10 Grab-Zwischenbilder
// neu alpha-gemessen (Grab-Sequenzen neu gewaehlt).
// online-171 Lasso-Anker aller 10 Grab-Zwischenbilder
// (Alpha-gemessen vorderste Hand/Waffe im Band y40-175,
// Reihenfolge wie MOVE_INBETWEEN grab): Lasso in Hand.
export const GRAB_INBETWEEN_ANCHOR=Object.freeze({
 leon:Object.freeze([[34.0,-90.4],[33.5,-72.0],[17.2,-48.9],[35.8,-72.3],[26.3,-39.6],[15.4,-73.0],[36.2,-72.0],[39.0,-71.6],[16.8,-47.6],[15.9,-73.9]]),
 mori:Object.freeze([[15.9,-49.8],[16.3,-50.1],[38.5,-78.8],[39.4,-74.8],[19.0,-48.7],[15.4,-48.7],[15.9,-49.6],[15.9,-49.2],[19.0,-49.2],[15.4,-51.0]]),
 can:Object.freeze([[33.5,-76.6],[39.0,-64.8],[16.8,-48.7],[41.2,-51.9],[30.4,-63.0],[15.0,-48.5],[35.8,-75.2],[43.0,-67.3],[19.5,-48.3],[15.0,-45.8]]),
 marek:Object.freeze([[34.4,-84.7],[34.9,-52.6],[30.4,-82.0],[30.4,-93.3],[21.3,-50.3],[15.4,-75.7],[35.3,-73.4],[20.4,-50.5],[20.8,-49.2],[15.0,-33.5]]),
 bollec:Object.freeze([[37.6,-78.2],[28.1,-74.1],[17.7,-48.7],[36.2,-44.6],[28.5,-83.4],[16.8,-51.0],[38.1,-77.9],[36.2,-35.6],[24.9,-58.2],[17.2,-50.1]]),
 eduard:Object.freeze([[23.6,-45.5],[33.1,-49.4],[30.8,-39.6],[38.5,-73.4],[35.3,-70.0],[21.8,-42.4],[22.7,-57.1],[39.0,-44.6],[36.7,-41.2],[20.8,-42.6]]),
 astronaut:Object.freeze([[33.1,-81.6],[18.6,-48.9],[18.6,-48.7],[32.6,-79.3],[26.3,-93.1],[20.8,-50.1],[34.0,-77.3],[18.6,-49.6],[25.4,-82.7],[19.0,-49.8]]),
 ninja:Object.freeze([[40.8,-75.4],[39.9,-72.7],[39.0,-69.6],[27.2,-32.2],[29.0,-75.0],[18.1,-50.1],[24.5,-32.2],[38.1,-68.2],[29.9,-71.8],[18.6,-48.7]]),
 cowboy:Object.freeze([[28.1,-71.8],[29.9,-81.6],[22.2,-92.7],[29.0,-64.6],[24.0,-50.5],[16.3,-93.1],[32.2,-92.2],[33.1,-77.9],[24.5,-51.0],[16.8,-93.3]]),
 waldlaeuferin:Object.freeze([[19.0,-32.2],[34.0,-55.7],[29.5,-52.3],[34.9,-36.7],[37.6,-62.5],[35.8,-63.7],[39.0,-59.6],[34.0,-56.2],[40.8,-56.9],[32.6,-55.7]]),
 piratin:Object.freeze([[39.4,-53.5],[17.7,-41.2],[18.6,-47.4],[39.0,-68.4],[24.0,-34.2],[19.5,-39.4],[38.5,-70.2],[15.0,-34.0],[19.5,-38.5],[19.0,-34.9]]),
 ritter:Object.freeze([[15.0,-80.9],[39.0,-39.4],[25.8,-34.0],[39.4,-69.1],[24.5,-32.9],[24.9,-32.6],[39.4,-69.1],[40.3,-65.9],[25.4,-33.1],[25.8,-32.6]]),
 roboter:Object.freeze([[34.4,-83.6],[31.3,-78.2],[16.8,-51.7],[27.2,-80.9],[29.0,-80.4],[13.6,-49.6],[35.3,-77.9],[21.3,-93.3],[19.9,-93.1],[16.3,-49.4]]),
 magierin:Object.freeze([[34.4,-72.3],[35.3,-81.3],[15.0,-92.0],[18.1,-92.2],[14.0,-93.3],[22.7,-53.0],[34.9,-81.3],[36.2,-88.4],[25.8,-82.9],[20.4,-56.6]]),
 samurai:Object.freeze([[37.6,-92.9],[29.9,-69.3],[24.9,-59.4],[18.1,-32.2],[29.5,-32.2],[27.6,-56.4],[38.1,-65.0],[26.3,-32.4],[26.7,-59.1],[24.5,-60.7]]),
 wikingerin:Object.freeze([[32.2,-32.2],[34.0,-70.7],[30.8,-32.2],[27.6,-33.8],[31.3,-32.4],[32.6,-37.4],[34.9,-83.1],[28.5,-72.3],[25.4,-48.3],[32.6,-37.6]]),
 detektiv:Object.freeze([[36.2,-82.5],[29.9,-47.1],[12.7,-49.4],[25.8,-84.3],[22.2,-33.8],[16.8,-49.2],[35.3,-83.1],[28.1,-80.9],[16.8,-48.9],[15.4,-34.7]]),
 rennfahrerin:Object.freeze([[31.7,-85.4],[20.8,-50.5],[16.3,-77.0],[24.5,-93.1],[19.5,-93.1],[16.3,-77.0],[33.1,-81.3],[20.8,-49.2],[23.6,-84.1],[16.3,-76.6]]),
 cyberpunk:Object.freeze([[36.7,-77.7],[19.5,-51.0],[22.7,-52.6],[43.5,-72.0],[24.0,-93.3],[17.2,-51.2],[36.2,-78.4],[19.0,-51.9],[22.7,-93.3],[16.8,-52.3]]),
});
// Lasso-Anker je Grab-Phase (Frames 66-71, Alpha-gemessen:
// vorderste Hand im Band y30-170), Roboter/Wikingerin neu.
export function handAnchorFor(charId,frame=null){
 const gib=MOVE_INBETWEEN[charId]?.grab;
 const gi=gib?gib.indexOf(frame):-1;
 const ph=gi>=0&&gi<10 ? GRAB_INBETWEEN_ANCHOR[charId]?.[gi]
   : Number.isInteger(frame)&&frame>=66&&frame<=71
   ? HAND_ANCHOR_PHASE[charId]?.[frame-66] : null;
 const a=ph||HAND_ANCHOR[charId]||HAND_ANCHOR.leon;
 // online-136: semantischen Anker nicht wegclampen
 return {dx:Math.max(10,Math.min(56,a[0])),
  dy:Math.max(-92,Math.min(-16,a[1]))};}
// online-199 Angriffsanimation spannender (Leon):
// Hits waren gut, Schlagposen langweilig/aufrecht.
// Sakurai: Frame-1 Lead-in sofort extrem (78%),
// Silhouette/Twist/Gewicht, Active-Overshoot ueber
// Koerpermitte, lange Follow-through, Squash/Stretch
// volumenerhaltend. Nur visuelle Pose um Fussanker;
// Schaden/Knockback/Hitstop/Active-Timing unveraendert.
// Draw UND Hurtbox nutzen dieselbe Pose (Hitbox=Sprite).
export const ATTACK_POSE_SPEC=Object.freeze({
 frame1Lead:0.78,overshoot:true,followThrough:true,
 volumePreserving:true,balanceChanged:false,
 states:Object.freeze(['uppercut','ftilt','dash','upswing',
  'neutralkick','jab','slide','pound','dair','grab','charge',
  'fire','rocket','bomb','screw','upwhirl','sidewhirl'])});
const _ap=(rot,dx,dy,sx,sy)=>Object.freeze({rot,dx,dy,sx,sy});
const ATTACK_POSE_KEYS=Object.freeze({
 uppercut:[_ap(.10,-4,4,1.05,.94),_ap(-.16,6,-7,.95,1.06),_ap(-.06,3,-2,.98,1.02)],
 ftilt:[_ap(-.12,-5,2,.96,1.05),_ap(.19,8,3,1.06,.94),_ap(.08,4,1,1.02,.98)],
 dash:[_ap(-.14,-6,2,.95,1.06),_ap(.21,9,3,1.07,.93),_ap(.09,4,1,1.02,.98)],
 upswing:[_ap(.13,-4,4,1.05,.94),_ap(-.20,5,-6,.94,1.07),_ap(-.08,2,-2,.97,1.03)],
 neutralkick:[_ap(-.07,-3,1,.97,1.03),_ap(.15,7,-3,1.05,.96),_ap(.06,3,0,1.01,.99)],
 jab:[_ap(-.07,-3,1,.97,1.03),_ap(.15,7,-3,1.05,.96),_ap(.06,3,0,1.01,.99)],
 slide:[_ap(-.04,-4,2,1.03,.97),_ap(.10,9,1,1.08,.92),_ap(.04,3,0,1.02,.98)],
 pound:[_ap(-.08,0,-5,.95,1.06),_ap(.12,2,5,1.08,.92),_ap(.05,1,2,1.03,.97)],
 dair:[_ap(-.10,0,-4,.96,1.05),_ap(.16,4,6,1.06,.94),_ap(.07,2,2,1.02,.98)],
 grab:[_ap(-.09,-5,3,.96,1.04),_ap(.17,10,2,1.07,.93),_ap(.07,4,1,1.02,.98)],
 charge:[_ap(.08,-3,3,1.05,.95),_ap(.11,-4,4,1.07,.93),_ap(.05,-2,2,1.03,.97)],
 fire:[_ap(.08,-3,3,1.05,.95),_ap(-.13,-7,-2,.94,1.06),_ap(-.05,-3,0,.98,1.02)],
 rocket:[_ap(.08,-3,3,1.05,.95),_ap(-.13,-7,-2,.94,1.06),_ap(-.05,-3,0,.98,1.02)],
 bomb:[_ap(-.08,0,-5,.95,1.06),_ap(.12,2,5,1.08,.92),_ap(.05,1,2,1.03,.97)],
 screw:[_ap(-.06,0,-4,.96,1.04),_ap(.08,2,-6,1.04,.96),_ap(.03,1,-2,1.01,.99)],
 upwhirl:[_ap(0,0,0,1,1),_ap(0,0,-3,1.04,.96),_ap(0,0,-1,1.01,.99)],
 sidewhirl:[_ap(0,0,0,1,1),_ap(0,3,0,1.05,.95),_ap(0,1,0,1.02,.98)]});
export function attackPoseFor(charId,state='idle',progress=null){
 const keys=ATTACK_POSE_KEYS[state];
 if(!keys||progress==null||!Number.isFinite(progress))
  return {rot:0,dx:0,dy:0,sx:1,sy:1,phase:'none'};
 const p=Math.max(0,Math.min(.999,progress));
 const ex=charAnimFor(charId)?.exaggerate||1;
 const mix=(a,b,u)=>({rot:a.rot+(b.rot-a.rot)*u,
  dx:a.dx+(b.dx-a.dx)*u,dy:a.dy+(b.dy-a.dy)*u,
  sx:a.sx+(b.sx-a.sx)*u,sy:a.sy+(b.sy-a.sy)*u});
 let pose,phase;
 if(p<1/3){phase='lead';
  const u=ATTACK_POSE_SPEC.frame1Lead+(1-ATTACK_POSE_SPEC.frame1Lead)*(p*3);
  pose=mix({rot:0,dx:0,dy:0,sx:1,sy:1},keys[0],u);}
 else if(p<2/3){phase='active';
  const u=(p-1/3)*3, e=1-Math.pow(1-u,3);
  pose=mix(keys[0],keys[1],e);
  if(u>0.55)pose=mix(pose,keys[2],(u-0.55)/0.45*0.35);}
 else{phase='follow';
  const u=(p-2/3)*3, e=u*u*(3-2*u);
  pose=mix(keys[2],{rot:0,dx:0,dy:0,sx:1,sy:1},e);}
 return {...pose,rot:pose.rot*ex,dx:pose.dx*ex,dy:pose.dy*ex,
  phase,progress:p};}
export const GAIT_PHASE_SPEC=Object.freeze({
 run:Object.freeze({aFrames:Object.freeze([6,7,8,96]),
  bFrames:Object.freeze([104,105]),aFrontLeg:'near-bright',
  bFrontLeg:'far-dark',aCannonArm:'back',bCannonArm:'front',
  legsSwapPosition:true,armsSwap:true,fixedDepthIdentity:false,
  rearInsideInFrontOfFrontOutside:true,xAxisStartPositionSwap:true,
  loopSteps:32,loopLengthened:true}),
 sprint:Object.freeze({aFrames:Object.freeze([12,13,14,98]),
  bFrames:Object.freeze([106,107]),aFrontLeg:'near-bright',
  bFrontLeg:'far-dark',aCannonArm:'back',bCannonArm:'front',
  legsSwapPosition:true,armsSwap:true,fixedDepthIdentity:false,
  rearInsideInFrontOfFrontOutside:true,xAxisStartPositionSwap:true,
  loopSteps:32,loopLengthened:true})});
// Ein Frame fuer Draw+Hurtbox. Grab nutzt GRAB_POSE_SPEC je
// Charakter (Waffe bleibt in der Greifhand, z. B. Bogen/
// Saebel/Schwert/Katana), sonst LEON_ATLAS-Sequenz.
// online-171: Progress-Drittel (Lead/Key/Follow) exakt
// auf die 16-Schritt-Phasen 5/6/5 abbilden, damit Key-
// Frames genau an den Phasengrenzen stehen (Grab-Hold
// 0,5 = Index 8, Pound-Key 0,5 = Index 8).
export function progressU(progress,len){
 const p=Math.max(0,Math.min(.999,progress));
 if(len!==16)return p*len;
 return p<1/3?p*15:p<2/3?5+(p-1/3)*18:11+(p-2/3)*15;}
export function frameForState(charId,state='idle',t=0,progress=null,ballSpin=null){
 const seq=seqForState(charId,state);
 // online-199: Ball keine dedizierte Dreh-Animation -
 // ein Frame, Drehung nur Textur ueber ballSpin.
 if(state==='ball')return 78;
 if(state==='screw'&&Number.isFinite(ballSpin)){
  const i=((Math.floor(ballSpin/(Math.PI/8))%seq.length)+seq.length)%seq.length;return seq[i];}
 const fps=LEON_ANIM_FPS[state]||LEON_ANIM_FPS.default;
 let u;
 if(progress!=null&&Number.isFinite(progress))u=progressU(progress,seq.length);
 // online-171: zyklische 16-Schritt-Sequenzen laufen
 // vorwaerts im Loop (Rueck-Zwischenbilder statt
 // Ping-Pong), Hold-Steal stiehlt ueber die Loop-Grenze
 // zum ersten Frame (kein Halte-Sprung am Zyklusende).
 else u=((t*fps)%seq.length+seq.length)%seq.length;
 const i=Math.floor(u)%seq.length;
 // online-136: Hold-Steal darf keine Phasengrenze der
 // 6-Frame-Sequenz (Lead 0-1 | Key 2-3 | Follow 4-5)
 // vorziehen - sonst steht der Key-Frame schon im Startup
 // und der Follow-Frame schon in Active (Hurtbox folgt dem
 // falschen Frame). Innerhalb der Phase bleibt Steal aktiv.
 const _ph=seq.length/3;const phaseEdge=progress!=null&&
  (seq.length===16?(i===4||i===10)
   :Number.isInteger(_ph)&&(i===_ph-1||i===2*_ph-1));
 const nxt=i+1<seq.length?i+1:(progress!=null?i:0);
 return (!phaseEdge&&u-i>=ATLAS_HOLD_STEAL.holdUntil)?seq[nxt]:seq[i];}
// Modellbox eines Charakters im State: w/h = sichtbarer
// Inhalt = Hurtbox, drawW/drawH = Zeichenrechteck der Datei,
// cxOff = Inhaltsmitte relativ zur Bildmitte, bottomGap =
// Leerraum unter dem Inhalt (Fussanker-Korrektur).
// Ducken: gleichmaessig auf duckH skaliert (Inhalt oben bei
// Physik-y+42, Projektile gehen drueber - Leon-Regel), Draw
// und Hurtbox nutzen exakt dieselbe Skalierung.
export function modelBoxFor(charId, animState='idle', frame=null) {
  const id=CHAR_MODEL_BOX[charId]?charId:'astronaut';
  const m=CHAR_MODEL_BOX[id], s=MODEL_BOX_SPEC.drawH/640;
  const [x0,y0,x1,y1]=m.content;
  // Transform-Atlas: Einzelbild auf 590/640 der Zelle skaliert
  // und zentriert (Fussanker Zell-y 627/640) - Hurtbox folgt
  // exakt diesem gezeichneten Idle-Inhalt.
  const as=id==='leon'?1:590/640;
  let w=(x1-x0)*s*as, h=(y1-y0)*s*as;
  // online-130 pixelgenau: gemessene Atlas-Envelope je
  // Charakter+State ist Hurtbox UND Fussanker (cxOff/
  // bottomGap), nicht mehr nur Idle-Einzelbild.
  const si=CHAR_STATE_ORDER.indexOf(animState);
  const sb=si>=0?CHAR_STATE_BOX[id]?.[si]:null;
  let cxOff=((x0+x1)/2-m.imgW/2)*s*as;
  let bottomGap=116*(1-313/320)+(640-y1)*(295/640)*(116/320);
  if(sb){[w,h,cxOff,bottomGap]=sb;}
  const fb=frame!=null?CHAR_FRAME_BOX[id]?.[frame]:null;
  if(fb&&fb[0]>0){[w,h,cxOff,bottomGap]=fb;}
  const base={charId:id,state:animState,w,h,contentW:w,contentH:h,
    drawW:116,drawH:MODEL_BOX_SPEC.drawH,
    fallbackDrawW:m.imgW*s,fallbackBottomGap:(640-y1)*s,
    cxOff,bottomGap,duckScale:1};
  if(animState==='duck'){
    const k=MODEL_BOX_SPEC.duckH/h;
    return {...base,w:w*k,h:MODEL_BOX_SPEC.duckH,
      drawW:base.drawW*k,drawH:base.drawH*k,
      fallbackDrawW:base.fallbackDrawW*k,
      fallbackBottomGap:base.fallbackBottomGap*k,
      cxOff:base.cxOff*k,bottomGap:base.bottomGap*k,duckScale:k};
  }
  return base;
}
export const LEON_SPRITE_SPEC=Object.freeze({drawH:116,drawW:116,
  animBoxW:116,animBoxH:116,contentW:41.7,contentH:106.9,
  hitW:41.7,hitH:106.9,hitboxIsContent:true,scaleFixed:true,
  feetAnchor:627/640,centerAnchor:0.5});
// online-171 FPS an 16 Schritte angepasst (x16/12),
// Zyklusdauer wie vorher (Idle 16/12,44~1,29s, Duck
// 16/21,33=0,75s, Shield 16/19,56~0,82s, Ladder
// 16/32=0,5s), Gait distanzbasiert 16 Schritte.
export const LEON_ANIM_FPS=Object.freeze({idle:0,run:16,sprint:20,jab:60,side:24,upper:24,slam:21.33,spin:26.67,slide:24.89,grab:28.44,dodge:35.56,duck:0,shield:0,ladder:32,victory:10.67,drink:10.67,hurt:24.89,wall:17.78,ball:0,screw:35.56,pound:24.89,ftilt:32,uppercut:80,upswing:32,neutralkick:80,charge:32,default:18.67});
// online-199 Idle (Leon): NUR Idle, keine Zuckungen.
// Vorher sprang Idle bei 12,44 fps durch 16 fremde Posen
// (Victory/Drink/Shield/Grab/Charge aus STATE_INBETWEEN).
// Jetzt: genau EIN Idle-Frame (0, Helm/Koerperteile immer
// gleich) + prozedural ganz minimal: Arme baumeln langsam
// vor/zurueck (Schwingen um den Fussanker, max. 0,45 Grad)
// und der Charakter geht minimal in die Knie und wieder
// hoch (scaleY min. 0,986 = ~1,5 px bei 107 px Hoehe,
// Fuesse fest am Anker), Periode 2,8 s - wartet aufs
// Loslaufen. Keine Frame-Wechsel, kein Stretch darueber.
export const IDLE_SPEC=Object.freeze({frame:0,period:2.8,
  kneeScaleYMin:0.986,swayRad:0.0079,twitch:false,
  armDangle:'slow-sway',kneeDip:'minimal'});
export function idlePose(t=0){
  const ph=(Number.isFinite(t)?t:0)*Math.PI*2/IDLE_SPEC.period;
  const dip=0.5-0.5*Math.cos(ph); // 0 oben -> 1 Knie -> 0
  return {frame:IDLE_SPEC.frame,dip,
    scaleY:1-(1-IDLE_SPEC.kneeScaleYMin)*dip,
    rot:IDLE_SPEC.swayRad*Math.sin(ph+0.6)};}
// online-199 Auswahl-Bestaetigung (Leon): Peace-Zeichen,
// Charakter dreht sich (Paper-360 um die gemeinsame
// Mittelachse, andere Koerperhaelfte nach der Kante),
// Kamera bleibt in Position: Mitte, Boden und Skalierung
// fest, kein Scroll/Zoom/Versatz. Peace-Position BLEIBT
// stehen bis Start oder andere Charakterwahl (Leon).
export const CONFIRM_SPEC=Object.freeze({duration:0.9,
  frame:91,peace:true,rotate:'paper-360',cameraFixed:true,hold:true});
export function confirmPose(p=0,charId='leon'){
  const u=Math.max(0,Math.min(1,Number.isFinite(p)?p:0));
  const cos=Math.cos(u*Math.PI*2);
  return {frame:CHAR_LEON_LEVEL_START[charId]!=null?CHAR_LEON_LEVEL_START[charId]+12:CONFIRM_SPEC.frame,progress:u,
    scaleX:Math.max(0.15,Math.abs(cos))*(cos<0?-1:1),
    peaceAlpha:Math.min(1,u*5),cameraFixed:true,hold:u>=1};}
function drawPeaceSign(ctx,x,y,size,alpha){
  // ✌ als gezeichnete Hand: zwei Finger im V + Handflaeche,
  // Ruestungs-Gold mit dunkler Kontur, zeigt zur Kamera.
  ctx.save(); ctx.globalAlpha=Math.max(0,Math.min(1,alpha));
  ctx.translate(x,y); ctx.lineCap='round';
  const finger=(dx,dy)=>{ctx.beginPath();
    ctx.moveTo(0,size*0.18);ctx.lineTo(dx,dy);
    ctx.strokeStyle='#3a2a12';ctx.lineWidth=size*0.30;ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,size*0.18);ctx.lineTo(dx,dy);
    ctx.strokeStyle='#f5b921';ctx.lineWidth=size*0.20;ctx.stroke();};
  finger(-size*0.30,-size*0.52); finger(size*0.30,-size*0.52);
  ctx.beginPath();ctx.arc(0,size*0.28,size*0.30,0,7);
  ctx.fillStyle='#f5b921';ctx.fill();
  ctx.strokeStyle='#3a2a12';ctx.lineWidth=size*0.07;ctx.stroke();
  ctx.restore();}
// Laufzyklus Kontakt-Abwaerts-Passing-Abstoss-Flug (Samus schwer, Sprint Flugphase)
export const LEON_GAIT=Object.freeze({poses:Object.freeze(['contact','down','passing','pushoff','flight','contact2','down2','passing2']),runFrames:8,sprintFrames:8,runStyle:'jogger',sprintStyle:'sprinter',armCounterSwing:true,flight:true,foreignFrames:false});
export function leonFrameBlend(state,t=0,progress=null){const a=seqForState('leon',state);
 const fps=LEON_ANIM_FPS[state]||LEON_ANIM_FPS.default;
 // online-125: Angriffe phasengetrieben statt Weltzeit-Loop:
 // Progress 0..1 bildet Lead-in(0-1)->Key(2-3)->Follow(4-5) ab.
 if(progress!=null&&Number.isFinite(progress)){const u=progressU(progress,a.length),i=Math.floor(u);
  // Kein Steal ueber Lead|Key- bzw. Key|Follow-Grenze (s. frameForState).
  const _ph=a.length/3;const edge=a.length===16?(i===4||i===10)
   :Number.isInteger(_ph)&&(i===_ph-1||i===2*_ph-1);
  return {frame:a[i],next:edge?a[i]:a[Math.min(a.length-1,i+1)],frac:u-i,fps,phaseDriven:true};}
 const u=t*fps, i=Math.floor(u)%a.length;
 return {frame:a[i],next:a[(i+1)%a.length],frac:u-Math.floor(u),fps};}
export function leonFrameFor(state,t=0){return leonFrameBlend(state,t).frame;}
// Hold/Steal statt Crossfade (Runde 2B): Frueher wurde ab
// frac 0.55 das naechste Frame mit Alpha bis 0.85 UEBER das
// aktuelle gelegt - zwei Posen gleichzeitig = Ghosting/
// Doppelbild, Silhouette nie opak. Jetzt: aktuelles Frame
// wird opak GEHALTEN (hold), ab 0.55 stiehlt das naechste
// Frame die restlichen 45 % der Frame-Dauer und steht sofort
// voll opak da (steal). Immer genau EIN Frame sichtbar.
export const ATLAS_HOLD_STEAL = Object.freeze({
  mode:'hold-steal', holdUntil:0.55, crossfade:false });
export function atlasFrameHoldSteal(bl) {
  if (!bl) return 0;
  return (bl.frac >= ATLAS_HOLD_STEAL.holdUntil &&
    bl.next !== undefined) ? bl.next : bl.frame;
}

let _tintCanvas = null; // gepooltes Tint-Offscreen (Perf)
function drawRenderCharacter(ctx, P, img) {
  const d = P.design, f = P.f || 1, t = P.t || 0;
  const lean = Math.atan2(P.shoulder.x - P.hip.x,
    Math.max(8, P.hip.y - P.shoulder.y)) * 0.55
    + (P.headTilt || 0) * 0.25;
  const cannonExt = Math.hypot(P.cannon.hand.x - P.shoulder.x,
    P.cannon.hand.y - P.shoulder.y);
  const lunge = Math.max(0, Math.min(1, (cannonExt - 34) / 42));
  const atlas = atlasImg(d.id);
  const atlasCell = atlasCellFor(d.id); // effektiv, s. Downscale-Cache
  // Draw-Groesse = Modellbox (Audit A): dieselbe Quelle wie
  // die Hurtbox. Ducken skaliert Inhalt auf 54 px Hoehe.
  const _turnFrame = P.turn?.active
    ? turnFrameFor(d.id, P.animState || 'idle',
        P.turn.progress, P.turn.sideFace) : null;
  const _frame = _turnFrame ??
    frameForState(d.id, P.animState || 'idle', t, P.animProgress, P.ballSpin);
  const model = modelBoxFor(d.id, P.animState || 'idle', _frame);
  const _ss=P.spriteScale||1; const H = model.drawH*_ss, W = (atlas ? model.drawW : model.fallbackDrawW)*_ss;
  // Slide-Frame liegt schon im Atlas; keine doppelte Rotation.
  // Fussanker exakt: Inhalts-Unterkante auf der Physik-
  // Unterkante (P.feetY = y+h aus basic.js), kein Bob/Gait-
  // Versatz mehr, der Fuesse schweben/sinken liess. Lean
  // rotiert um diesen Anker, Fuesse bleiben stehen.
  const anchorY = Number.isFinite(P.feetY) ? P.feetY
    : Math.max(...P.legs.map(l => l.foot.y)) + 3;
  // Koerper in lokalen Koordinaten (0,0 = Bildmitte unten).
  const drawBody = (g) => { // genau EIN Koerper: 2 Beine, 2 Arme, 1 Kopf
    // online-199 (Leon): Lauf/Sprint und alle Animationen
    // werden von einem einzigen Koerper ausgefuehrt. Kein
    // zweites Beinband, keine zusaetzlichen Arme und kein
    // zweiter Oberkoerper darueber oder dahinter. Genau ein
    // Atlas-Frame wird gezeichnet; seine beiden Beine,
    // beiden Arme und sein Kopf sind die ganze Animation.
    const frame = _frame;
    g.drawImage(atlas, (frame % 8) * atlasCell,
      Math.floor(frame / 8) * atlasCell, atlasCell, atlasCell, -W / 2, -H, W, H);
  };
  // online-165: Lasso-Coil HINTER dem Koerper (war davor und
  // verdeckte Huefte/Bein), Griff ragt seitlich heraus.
  if (P.whipState !== 'thrown') drawLaserWhipCoil(ctx, P.hip, f, t, P.whipGlow || 0);
  ctx.save();
  // Hitbox = Sprite (online-136): Atlas-Frame exakt auf der
  // Hurtbox-Mitte/Fussanker, kein Lean-Versatz, keine Lunge-
  // Verschiebung, keine Rotation um den Anker - das schob
  // das Bild bis ~15 px neben die gemessene Frame-Box.
  // Lean/Lunge stehen schon in den Posen selbst. Nur der
  // Rig-/Band-Fallback (vor Atlas-Load) behaelt sie.
  ctx.translate(P.cx, anchorY + model.bottomGap);
  // Drehframe ist schon seitenrichtig (links = gespiegelt
  // mit Kanonenarm vorne); Paper-Transform aussen liefert
  // das Vorzeichen, lokal nur Kantenwechsel kompensieren.
  ctx.scale(_turnFrame!=null
    ? (P.turn.progress < 0.5 ? -1 : 1) : f, 1);
  // online-199 Idle: Knie minimal + Arme baumeln langsam
  // (Schwingen um Fussanker), sonst nichts.
  if((P.animState||'idle')==='idle'){
    const ip=idlePose(t); ctx.rotate(ip.rot); ctx.scale(1,ip.scaleY);}
  // online-199: Lean um Fussanker, Zwischenframes aus
  // updateBodyLean (basic.js), lokal = Weltwinkel * f.
  else if(P.animState==='run'||P.animState==='sprint'){
    const gb=gaitBobFor(P.animState,t);
    ctx.translate(0,gb.dy);ctx.scale(1,gb.scaleY);
    if(P.leanAngle)ctx.rotate(P.leanAngle * f);
    if(P.animState==='sprint'){
      // Sakurai-Uebertreibung am EINEN Koerper: Rumpf
      // dreht diagonal mit dem Armschwung, Arme reisen
      // sichtbar weiter vor/zurueck. Kein Overlay-Arm.
      const sw=sprintArmSwingFor(t);
      ctx.translate(sw.dx,0);ctx.rotate(sw.rot);
      ctx.scale(sw.scaleX,1);}}
  // online-199: Angriffs-Twist/Overshoot um Fussanker.
  const _atkPose=attackPoseFor(d.id,P.animState||'idle',
    P.animProgress);
  if(_atkPose.phase!=='none'){
    ctx.translate(_atkPose.dx,_atkPose.dy);
    ctx.rotate(_atkPose.rot);ctx.scale(_atkPose.sx,_atkPose.sy);}
  if (P.tint > 0 && typeof document !== 'undefined') {
    // Tint-Bug-Fix (Audit A): source-atop nur auf einem
    // Offscreen mit den Modellpixeln, nie auf dem Haupt-
    // Canvas (faerbte den Hintergrund im Rechteck mit rot).
    const pad = 8;
    // Perf: ein gepooltes Tint-Canvas statt createElement
    // bei jedem Treffer-Frame je Charakter.
    const off = _tintCanvas || (_tintCanvas =
      document.createElement('canvas'));
    const ow = Math.ceil(W + pad * 2), oh = Math.ceil(H + pad);
    if (off.width !== ow) off.width = ow;
    if (off.height !== oh) off.height = oh;
    const g = off.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, ow, oh);
    g.translate(W / 2 + pad, H);
    drawBody(g);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgba(239,68,68,${P.tint * 0.55})`;
    g.fillRect(-W / 2 - pad, -H, W + pad * 2, H);
    ctx.drawImage(off, -W / 2 - pad, -H);
  } else {
    drawBody(ctx);
  }
  ctx.restore();
  // Griff nur einmal: basic.js zeichnet ihn am Seilstart in der Hand (online-125).
  if (P.canDraw && P.drinkArm) P.canDraw(P.drinkArm.hand);
  return true;
}
export function drawCharacterBody(ctx, P) {
  // online-164: genau EIN Koerper, an JEDER Anzeigestelle nur die aktuelle
  // Atlas-Version (Spiel, Mini-Gegner, Foto, Winner).
  // Kein altes Rig-/Standbild-Fallback mehr: Atlas wird
  // geladen, bis dahin bleibt die Stelle leer statt alt.
  if (atlasImg(P.design.id)) { drawRenderCharacter(ctx, P, null); return; }
}
// Trim-Silhouette fuer Render-Portraits (Runde 2B): Das
// Renderbild hat keine Rig-Lichtstreifen, die Spielerfarbe
// ging im Portrait verloren (alle sahen gleich aus, egal ob
// P1 orange oder P2 blau). Gecachte, in Spielerfarbe
// eingefaerbte Silhouette wird minimal groesser hinter die
// Figur gelegt = Rim-Light in Spielerfarbe wie am Rig
// (alpha(trim) an der Silhouette), kein Schatten/Boden.
const _trimSilhouettes = new Map();
function trimSilhouette(id, img, trim, frame = 0) {
  if (typeof document === 'undefined') return null;
  const key = id + ':' + frame + ':' + trim;
  let c = _trimSilhouettes.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = trim; g.fillRect(0, 0, c.width, c.height);
    if (_trimSilhouettes.size > 76) _trimSilhouettes.clear();
    _trimSilhouettes.set(key, c);
  }
  return c;
}
// Portrait fuer Auswahl/Foto: gleiche Figur, Idle-Pose.
// playerId = Spieler-Slot 0-3 (Trim in Spielerfarbe) oder
// null/undefined fuer Katalog-Anzeige ohne Spieler (kein
// Trim). t = Zeit in Sekunden fuer den Idle-Bob der Figur
// (idleBob/idleRate aus CHAR_ANIM, wie im Spiel) - Caller
// muessen t uebergeben, sonst steht der Bob auf Phase 0.
const _atlasFrameCanvases=new Map();
let _idleStrip=null;
export function preloadIdleStrip(){ if(typeof Image==='undefined')return;
  if(!_idleStrip){_idleStrip={img:new Image(),ok:false,retries:0};
    const load=()=>{ _idleStrip.img.onload=()=>{_idleStrip.ok=true;
        for(const cb of [..._atlasListeners])try{cb('idle-strip');}catch{}};
      _idleStrip.img.onerror=()=>{ if(_idleStrip.retries>=4)return;
        _idleStrip.retries++;
        setTimeout(()=>{_idleStrip.img=new Image();load();},
          400*_idleStrip.retries); };
      _idleStrip.img.src=`assets/chars/idle-strip.webp?v=${ASSET_VERSION}`+
        (_idleStrip.retries?`&retry=${_idleStrip.retries}`:''); };
    load(); } }
function atlasFrameCanvas(id,frame=0){
  if(frame===0){ preloadIdleStrip();
    if(_idleStrip?.ok&&typeof document!=='undefined'){
      const key=id+':idle'; let c=_atlasFrameCanvases.get(key);
      if(!c){c=document.createElement('canvas');c.width=128;c.height=128;
        c.getContext('2d').drawImage(_idleStrip.img,CHAR_IDS.indexOf(id)*128,0,128,128,0,0,128,128);
        _atlasFrameCanvases.set(key,c);}
      return c; } }
  const atlas=atlasImg(id); if(!atlas||typeof document==='undefined')return null;
  const key=id+':'+frame; let c=_atlasFrameCanvases.get(key);
  if(!c){ const cell=atlasCellFor(id); c=document.createElement('canvas');
    c.width=cell; c.height=cell;
    c.getContext('2d').drawImage(atlas,(frame%8)*cell,Math.floor(frame/8)*cell,cell,cell,0,0,cell,cell);
    if(_atlasFrameCanvases.size>304)_atlasFrameCanvases.clear(); // 19x16 Frames
    _atlasFrameCanvases.set(key,c); }
  return c;
}
export function portraitFrameFor(id, t = 0) {
  return frameForState(id, 'idle', t);
}
// online-166: Schildfarbe = eigene Spieler-Trim (P3 rot,
// P4 gelb statt beide wie P2). Eine Quelle: PLAYER_TRIM.
export function shieldTrimFor(playerId) {
  return PLAYER_TRIM[playerId] || PLAYER_TRIM[0];
}
export const PORTRAIT_RIM = Object.freeze({ uniform: true,
  perFrameSilhouette: true, stretch: false });
// online-166 Smear/Trail am Atlas-Glied statt Rig-Geist:
// Segment aus gemessener Frame-Box (Hitbox=Frame) +
// Hand-Anker des Atlas, keine unsichtbaren Rig-Punkte.
export function atlasLimbSeg(charId, kind, frame, cx, feetY, f = 1) {
  const st = kind === 'jab' ? 'neutralkick' : kind;
  const m = modelBoxFor(charId, st, frame);
  const front = cx + f * (m.cxOff + m.w / 2);
  const back = cx + f * (m.cxOff - m.w / 2);
  const top = feetY - m.bottomGap - m.h;
  if (kind === 'jab' || kind === 'dair') {
    const tip = kind === 'dair'
      ? { x: cx + f * m.cxOff, y: feetY - m.bottomGap }
      : { x: front, y: feetY - m.bottomGap - m.h * 0.18 };
    const root = { x: cx + f * m.cxOff * 0.5, y: feetY - m.h * 0.52 };
    return { root, mid: { x: (root.x + tip.x) / 2,
      y: (root.y + tip.y) / 2 - 4 }, tip, frame };
  }
  const ha = handAnchorFor(charId, kind === 'grab' ? frame : null);
  const tip = kind === 'grab'
    ? { x: cx + f * ha.dx, y: feetY + ha.dy }
    : { x: front, y: Math.max(top + 8,
        Math.min(feetY - 18, feetY + ha.dy)) };
  const root = { x: cx - f * 4, y: feetY - m.h * 0.72 };
  return { root, mid: { x: (root.x + tip.x) / 2,
    y: (root.y + tip.y) / 2 + 7 }, tip, frame,
    backX: back };
}
export function drawPortrait(ctx, id, playerId, x, y, scale, t = 0, opts = null) {
  const d = charArt(id, playerId);
  const pers = charAnimFor(id);
  // online-165: Portrait ANIMIERT - Idle-Sequenz (Ping-Pong)
  // aus dem Atlas statt Standbild Frame 0, plus Idle-Bob.
  // Caller zeichnen laufend neu (menus.js Portrait-Ticker).
  const _cp = opts && Number.isFinite(opts.confirm)
    ? confirmPose(opts.confirm,d.id) : null;
  const _af = atlasFrameCanvas(d.id,
      _cp ? _cp.frame : portraitFrameFor(d.id, t)) ||
    atlasFrameCanvas(d.id, 0);
  if (_af) {
    const S = 116 * scale;
    // online-199: Portrait-Idle wie im Spiel - Frame 0,
    // Knie minimal (scaleY, Boden fest), kein Bob-Zucken.
    const ip = _cp ? {scaleY:1} : idlePose(t);
    const px = x + 18 * scale - S / 2;
    const py = y - 6 * scale + 104 * scale - S * 0.965 * ip.scaleY;
    const trim = Number.isInteger(playerId) && PLAYER_TRIM[playerId]
      ? PLAYER_TRIM[playerId] : null;
    const _pf = _cp ? _cp.frame : portraitFrameFor(d.id, t);
    const sil = trim && trimSilhouette(d.id + ':atlas', _af, trim, _pf);
    if (_cp) { ctx.save();
      ctx.translate(px + S / 2, py + S * 0.965);
      ctx.scale(_cp.scaleX, 1);
      ctx.translate(-(px + S / 2), -(py + S * 0.965)); }
    if (sil) { const rim = Math.max(1.5, 2.2 * scale);
      // online-166 Rim uniform: gleiche Dicke an allen vier
      // Seiten (Silhouette versetzt, nicht gestreckt - vorher
      // S+2rim x S+rim + falsche Frame-Silhouette aus Cache).
      ctx.save(); ctx.globalAlpha = 0.9;
      for (const [ox, oy] of [[-rim,0],[rim,0],[0,-rim],[0,rim]])
        ctx.drawImage(sil, px + ox, py + oy, S, S * ip.scaleY);
      ctx.restore(); }
    ctx.drawImage(_af, px, py, S, S * ip.scaleY);
    if (_cp) { ctx.restore();
      drawPeaceSign(ctx, px + S * 0.82, py + S * 0.22,
        S * 0.30, _cp.peaceAlpha); }
    return; }
  // Atlas laedt: leer statt alter Version, Caller
  // zeichnet bei onAtlasLoad neu (Titel/Auswahl/Backdrop).

}

// ---------- Map-Hintergruende: dichte Szenen, Layer/3D ----------
// Leon 2026-12-29: Jede Kategorie nach Bildreferenzen eigen
// nachgebaut (keine Assets kopiert): Winter Wunderland ohne
// Hochhaeuser (Berge, Holzhuetten, Maerkte, Crowd, tanzende
// Schneemaennchen, Nordlichter, Riesenmond + Wolken-Dynamik),
// Cyberpunk High-Tech + Regen, Jungle mit Lianen/Sonnenstrahlen,
// Grasland-Tal mit Weiden/Kuehen/Huehnern, Himmel/Wolken/Sonne/
// Mond fotorealistisch prozedural. 4 Parallax-Ebenen, Kacheln
// Periode 1800 = eine logische Landschafts-Vista statt
// alle 480px dieselbe vollgeklatschte Reihe (Leon 17:05:
// Berge/Huetten oben, Markt im Tal, Zonen/Wege/Freiraeume).
// Nahtlos (Wrap-Kopien identisch), Hintergrund bis
// unten, kleine Menschen proportional zu Haeusern/Bergen.
export const BG_PERIOD = 1800;
// Ebene = ganze Szene (0..720) + Bodenabschluss darunter.
// Kein Objekt wird an Canvas-/Bildschirmkante abgeschnitten:
// Haeuser/Baeume/Menschen stehen vollstaendig auf dem Boden,
// der Abschluss fuellt bis zum unteren Bildschirmrand (Leon).
export const BG_SCENE_H = 720;
export const BG_APRON_H = 28;
export const BG_LAYER_H = BG_SCENE_H + BG_APRON_H;
const layerCache = new Map();
// ---------- Perf: Backdrop-Ops reduzieren ----------
// Gemessen (PERF-RUNDE2-C): Backdrop je 4P-Viertel Grasland
// ~4.300 / Cybercity ~11.300 Canvas-Ops, davon drawImage nur
// ~22 - der Rest sind tausende Pfad-Ops (BgLife-Crowd/Tiere,
// GroundPlane-Sprenkel, Wetter, Sterne) plus 155+ Gradienten-
// Erzeugungen je Frame, und alles faellt in jedem Split-
// Viewport erneut an. Gegenmittel hier: (1) BgLife-Entitaeten
// (Crowd, Tiere, Schneemann, tinyPerson, Vogel) als Anim-
// Frame-Sprites backen - Position/Wander/Bob bleibt live,
// nur die Pose kommt aus 4-6 gebackenen Frames; (2) Perioden-
// Wiederholung auf sichtbare Perioden cullen (vorher wurde
// jede Periode 3x gezeichnet, 2 davon komplett offscreen);
// (3) GroundPlane-Sprenkel/Flecken als Perioden-Sprite;
// (4) Gradienten cachen (Key = gerundete Geometrie + Stops,
// dynamische Alphas quantisiert); (5) Wetter/Partikel nach
// Alpha-/Farb-Buckets batchen (wenige Pfade statt Fill je
// Partikel); (6) Split-LOD: Partikel-/Crowd-Dichte skaliert
// mit der Viewport-Flaeche.
export const BG_PERF = Object.freeze({ lodRefW: 852,
  lodRefH: 393, lodMin: 0.45, crowdFrames: 6,
  entityFrames: 4, gradientCacheMax: 320 });
// Split-LOD-Faktor: 1P 852x393 = 1, 4P-Viertel auf dem Handy
// (426x196) ~0,5, 3P-Streifen (852x131) ~0,58, Desktop-4P
// (640x360) ~0,83. Kleine Viewports brauchen keine volle
// Partikel-/Crowd-Dichte (Figuren sind dort kleiner).
export function bgLod(view) {
  const w = view?.w || BG_PERF.lodRefW;
  const h = view?.h || BG_PERF.lodRefH;
  const f = Math.sqrt((w * h) /
    (BG_PERF.lodRefW * BG_PERF.lodRefH));
  return Math.max(BG_PERF.lodMin, Math.min(1, f));
}
let _bgLod = 1; // LOD des laufenden Backdrops (BgLife/Ground)
let _bgSceneW = Infinity; // Szenen-Breite fuer Entity-Culling
const bgOffX = (x, m = 90) => x < -m || x > _bgSceneW + m;
const lodCount = n => Math.max(4, Math.round(n * _bgLod));
// Gradient-Cache: CanvasGradient ist kontextunabhaengig,
// Koordinaten wirken im User-Space beim Fuellen. Aufrufer
// runden/quantisieren bewegliche Geometrie/Alphas selbst,
// damit der Key stabil bleibt (Abweichung wenige px bzw.
// Alpha-Stufen, visuell nicht sichtbar).
const _gradCache = new Map();
function cachedGradient(ctx, key, make) {
  let g = _gradCache.get(key);
  if (!g) {
    if (_gradCache.size >= BG_PERF.gradientCacheMax)
      _gradCache.clear();
    g = make(ctx);
    for (const [off, col] of make.stops) g.addColorStop(off, col);
    _gradCache.set(key, g);
  }
  return g;
}
function linGrad(ctx, x0, y0, x1, y1, stops) {
  const make = c => c.createLinearGradient(x0, y0, x1, y1);
  make.stops = stops;
  return cachedGradient(ctx,
    `L${x0},${y0},${x1},${y1}|` +
    stops.map(s => s[0] + ':' + s[1]).join(';'), make);
}
function radGrad(ctx, x0, y0, r0, x1, y1, r1, stops) {
  const make = c => c.createRadialGradient(x0, y0, r0, x1, y1, r1);
  make.stops = stops;
  return cachedGradient(ctx,
    `R${x0},${y0},${r0},${x1},${y1},${r1}|` +
    stops.map(s => s[0] + ':' + s[1]).join(';'), make);
}
const q8 = v => Math.round(v / 8) * 8;   // Geometrie-Bucket
const qA = v => Math.round(v * 25) / 25; // Alpha-Bucket 0,04
// Anim-Frame-Sprites: alle Frames einmal backen (Szenen-
// Koordinaten, wird per comp.scale <= 0,72 gezeichnet, also
// scharf), im Frame nur noch 1 drawImage. Rueckgabe false
// ohne document (Node-Fallback: direkt zeichnen).
const _animSprites = new Map();
function drawAnimSprite(ctx, key, w, h, frames, paint,
    phase, dx, dy, dw, dh) {
  if (typeof document === 'undefined') return false;
  let spr = _animSprites.get(key);
  if (!spr) {
    if (_animSprites.size > 96) _animSprites.clear();
    spr = [];
    for (let f = 0; f < frames; f++) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      paint(c.getContext('2d'), f, frames);
      spr.push(c);
    }
    _animSprites.set(key, spr);
  }
  const idx = Math.floor((((phase % 1) + 1) % 1) * frames) % frames;
  ctx.drawImage(spr[idx], dx, dy, dw, dh);
  return true;
}
// Partikel batchen: Kreise nach (Farbe, Alpha-Bucket,
// Schatten) gruppieren, je Bucket EIN Pfad + EIN Fill statt
// beginPath/arc/fill + State-Wechsel je Partikel.
// items: [x, y, r, fillStyle, alpha, shadowBlur?]
function fillCirclesBatched(ctx, items) {
  const buckets = new Map();
  for (const it of items) {
    const a = Math.round(it[4] * 4) / 4;
    const key = it[3] + '|' + a + '|' + (it[5] || 0);
    let b = buckets.get(key);
    if (!b) { b = { style: it[3], alpha: a,
      shadow: it[5] || 0, pts: [] }; buckets.set(key, b); }
    b.pts.push(it);
  }
  for (const b of buckets.values()) {
    ctx.fillStyle = b.style; ctx.globalAlpha = b.alpha;
    if (b.shadow) { ctx.shadowColor = b.style;
      ctx.shadowBlur = b.shadow; }
    ctx.beginPath();
    for (const p of b.pts) {
      ctx.moveTo(p[0] + p[2], p[1]);
      ctx.arc(p[0], p[1], p[2], 0, 7);
    }
    ctx.fill();
    if (b.shadow) ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}
// Leon 2026-12-29 16:56: Hintergrund sitzt FEST in der Welt,
// er bewegt sich nicht mit dem Spieler mit - der Spieler
// laeuft sichtbar an ihm vorbei. Alle Faktoren sind
// Bildschirm-Anteile der Kamerageschwindigkeit und deutlich
// kleiner als 1 (vorher bis 0.625 alte Szene / 0.82 Boden-
// ebene = wirkte wie Mitlaufen, auf schmalen Maps am
// staerksten). Elemente wie Schneemaenner tanzen nur ueber
// die Zeit t, unabhaengig von der Spielerbewegung.
export const BG_PARALLAX = Object.freeze({
  photo: 0.035, sky: 0.02, old: Object.freeze([0.07, 0.12, 0.18, 0.24]),
  ground: 0.28, weather: 0.04,
});
export function bgParallax(mapWidthTiles) {
  void mapWidthTiles; // fest fuer alle Maps, keine Map laeuft mit
  return [...BG_PARALLAX.old];
}
// Bildschirm-Versatz einer weltfesten Ebene: Kamera +1000 px
// verschiebt die Ebene nur um par*1000 px zurueck (mod Periode).
export function bgScreenOffset(camX, par, period) {
  let off = -((camX * par) % period);
  if (off > 0) off -= period;
  return off;
}
// 2D-Szene mit 3D-Tiefe (Maps/Sound-Runde): Die vier alten
// Szenen-Ebenen lagen bisher alle auf derselben Horizont-
// Linie (nur X-Parallax + Objekt-Skalierung im Canvas) und
// lasen sich als eine flache Wand. Jetzt hat jede Ebene
// ihren eigenen Horizont: fern liegt hoeher (horizonLift in
// Szenen-px) und folgt der Kamera vertikal nur mit ihrem
// Parallax-Anteil statt voll wie der Hintergrundboden.
// Die Anhebung ist auf 85 % der Bodenabschluss-Hoehe
// gedeckelt: Ebene wird natuerlich (ohne Stretch) gezeichnet
// und ihre Unterkante bleibt immer unter der Bodenlinie,
// also keine Luecke und keine sichtbare Schnittkante.
export const BG_DEPTH_LAYERS = Object.freeze(
  BG_PARALLAX.old.map((par, layer) => Object.freeze({
    layer, par, horizonLift: (3 - layer) * 6,
    verticalShare: par / BG_PARALLAX.ground })));
export function bgDepthLayerY(comp, layer) {
  const d = BG_DEPTH_LAYERS[layer] || BG_DEPTH_LAYERS[3];
  const groundDelta = comp.groundY - (comp.horizonBaseY ?? comp.groundY);
  // Deckel je Ebene gestaffelt, damit die Horizonte auch
  // bei Kamera oben (grosses groundDelta) getrennt bleiben
  // statt alle an derselben Kappe zu kleben.
  const raise = Math.min(
    d.horizonLift * comp.scale +
      groundDelta * (1 - d.verticalShare),
    BG_APRON_H * comp.scale * 0.85 * (3 - d.layer) / 3);
  return comp.groundY - BG_SCENE_H * comp.scale - raise;
}
const DECO_KIND = {
  flowers:'meadow', snow:'ice', clouds:'sky', desert:'desert',
  jungle:'jungle', beach:'beach', mushrooms:'mushroom',
  crystals:'crystal', underground:'underground', pipes:'portal', torches:'castle',
  ghost:'ghost', fortress:'fortress', volcano:'volcano',
  night:'night', cybercity:'cyber', christmas:'christmas',
  arena:'cyber',
};
export function decoKind(deco) { return DECO_KIND[deco] || 'night'; }
// Leon 2026-12-29 17:05: Landschaften muessen Sinn ergeben,
// nicht vollgeklatscht sein. Jede Kategorie hat eine feste
// Geografie: Hoehenzone, Siedlungs-/Aktivitaetszone, Weg
// dazwischen und bewusste Freiraeume. Objekte stehen nur in
// ihrer Zone (Huetten am Hang, Markt im Tal, Palmen an der
// Oase, Tuerme in Stadtvierteln mit Avenuen dazwischen ...).
export const LANDSCAPE_PLANS = Object.freeze({
  christmas:{high:'Berge mit Holzhuetten an den Haengen',low:'Weihnachtsmarkt im Tal',route:'Serpentinenweg Huetten -> Markt',open:'Schneewiesen zwischen Wald und Markt'},
  cyber:{high:'Turmviertel links/rechts',low:'Transit-Plaza + nasse Avenue',route:'Avenuen und Sky-Bridges zwischen Vierteln',open:'Strassenschluchten statt Turmwand'},
  night:{high:'Wohnviertel',low:'Strasse mit Laternen',route:'Avenue durch die Viertel',open:'Parkluecke in der Mitte'},
  jungle:{high:'Emergent-Baeume ueber dem Kronendach',low:'Flusslichtung',route:'Flusslauf durch die Lichtung',open:'Lichtung statt Baumwand'},
  meadow:{high:'Huegel mit Windmuehle',low:'Bauernhof + Weide',route:'Feldweg Hof -> Weide',open:'offene Wiesen und Ackerflaechen'},
  ice:{high:'Gletscherberge, Kiefern an den Haengen',low:'gefrorener See mit Iglu-Dorf am Ufer',route:'Uferweg',open:'offene Eisflaeche'},
  desert:{high:'Pyramiden/Duenen fern',low:'Oase',route:'Karawanenweg zur Oase',open:'leere Duenenflaechen'},
  beach:{high:'Insel + Leuchtturm auf Landzunge',low:'Strandbucht',route:'Uferlinie Meer -> Sand',open:'offener Sand und Wasser'},
  volcano:{high:'ein Vulkan, Nebenberge fern',low:'Lavaebene',route:'Lavafluss Krater -> Ebene',open:'Ascheflaeche abseits des Flusses'},
  castle:{high:'Burg auf dem Huegel',low:'Dorf vor der Mauer',route:'Torweg Burg -> Dorf',open:'Wald- und Wiesenflanken'},
  fortress:{high:'Festung auf dem Huegel',low:'Dorf vor der Mauer',route:'Torweg Festung -> Dorf',open:'Wald- und Wiesenflanken'},
  ghost:{high:'Spukhaus auf dem Huegel',low:'Friedhof',route:'Nebelweg Haus -> Friedhof',open:'kahle Flaechen zwischen toten Baeumen'},
  crystal:{high:'Hoehlendecke mit Stalaktiten',low:'unterirdischer See',route:'Uferweg um den See',open:'offene Wasserflaeche'},
  portal:{high:'Portalring ueber dem Platz',low:'Portal-Plaza',route:'Weg zum Portalplatz',open:'Wiesenflanken mit einzelnen Baeumen'},
  sky:{high:'Inseldoerfer in Hoehenstufen',low:'Wolkenmeer',route:'Wasserfaelle Insel -> Wolken',open:'Himmel zwischen den Inseln'},
  mushroom:{high:'Riesenpilz-Hain',low:'Pilzdorf',route:'Waldweg durchs Dorf',open:'Lichtungen zwischen den Pilzen'},
  underground:{high:'Felsdecke mit Stalaktiten und Kristallen',low:'unterirdischer See + Uferweg',route:'Uferweg um den See, Kristallgruppen als Wegmarken',open:'offene Wasserflaeche, kein Himmel'},
});
export function landscapePlan(kind){return LANDSCAPE_PLANS[kind]||LANDSCAPE_PLANS.night;}
const NIGHT_KINDS = new Set(['christmas','cyber','night','ghost',
  'castle','fortress','volcano','crystal','underground']);
// Unter der Erde gibt es KEINEN Himmelskoerper (keine Sonne,
// kein Mond, keine Sterne/Wolken) - Licht kommt von Kristallen.
export const NO_CELESTIAL_KINDS = Object.freeze(['crystal','underground']);
function isNight(map) {
  const k = decoKind(map.theme?.deco);
  return NIGHT_KINDS.has(k) || !!map.theme?.dark;
}
const LIGHTS = ['#ffd23e','#ff4757','#4df0ff','#7dff9a','#ff9ff3','#ffb703'];

// ---------- Fotorealistische Himmelskoerper (Sprites) ----------
const spriteCache = new Map();
// Eigene PNG-Assets (Leon 2026-12-29, Referenzbilder Mond/
// Sonnenaufgang/Nordlichter): prozedural hochaufloesend von
// Muse generiert (Fraktal-Noise, Maria/Krater, volumetrische
// Wolken, Aurora-Vorhaenge), keine fremden Bilder kopiert.
// Bis geladen: prozeduraler Fallback unten.
const skyAssets = {};
function skyAsset(name) {
  if (typeof Image === 'undefined') return null;
  if (!skyAssets[name]) {
    const img = new Image();
    img.src = new URL('../assets/sky/' + name + '.png?v=' + ASSET_VERSION, import.meta.url).href;
    skyAssets[name] = img;
  }
  const img = skyAssets[name];
  return img.complete && img.naturalWidth ? img : null;
}
const CLOUD_ASSETS = ['cloud-day', 'cloud-night', 'cloud-storm', 'cloud-sunset'];
function makeSprite(key, w, h, paint) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  spriteCache.set(key, c); return c;
}
// Riesenmond: Maria, Krater mit Licht/Schatten, Terminator.
function moonSprite() {
  return makeSprite('moon', 400, 400, g => {
    const cx = 200, cy = 200, r = 128;
    const glow = g.createRadialGradient(cx, cy, r * 0.7, cx, cy, 198);
    glow.addColorStop(0, 'rgba(220,232,255,.55)');
    glow.addColorStop(0.55, 'rgba(180,205,255,.18)');
    glow.addColorStop(1, 'rgba(180,205,255,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, 198, 0, 7); g.fill();
    const disc = g.createRadialGradient(cx - 42, cy - 48, 18, cx, cy, r);
    disc.addColorStop(0, '#fdfdf4'); disc.addColorStop(0.55, '#e8e6d8');
    disc.addColorStop(0.85, '#c9c6b4'); disc.addColorStop(1, '#a9a58f');
    g.fillStyle = disc; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    const rng = seededRng(987654);
    // Mare-Flecken (dunkle Basalt-Ebenen), weich
    for (let i = 0; i < 26; i++) {
      const a = rng() * 6.28, d = Math.sqrt(rng()) * r * 0.82;
      const x = cx + Math.cos(a) * d - 18, y = cy + Math.sin(a) * d - 10;
      const rr = 14 + rng() * 44;
      const mg = g.createRadialGradient(x, y, 2, x, y, rr);
      mg.addColorStop(0, `rgba(112,116,128,${0.22 + rng() * 0.2})`);
      mg.addColorStop(1, 'rgba(112,116,128,0)');
      g.fillStyle = mg; g.beginPath();
      g.ellipse(x, y, rr, rr * (0.55 + rng() * 0.5), rng() * 3, 0, 7); g.fill();
    }
    // Krater: dunkle Mulde + heller Rand zur Lichtseite
    for (let i = 0; i < 58; i++) {
      const a = rng() * 6.28, d = Math.sqrt(rng()) * r * 0.94;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const rr = 1.2 + Math.pow(rng(), 2.6) * 8.5;
      g.fillStyle = 'rgba(96,98,108,.20)';
      g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,246,.45)'; g.lineWidth = Math.max(0.7, rr * 0.22);
      g.beginPath(); g.arc(x, y, rr * 0.92, Math.PI * 0.72, Math.PI * 1.72); g.stroke();
      g.strokeStyle = 'rgba(70,72,84,.34)';
      g.beginPath(); g.arc(x, y, rr * 0.92, Math.PI * -0.28, Math.PI * 0.72); g.stroke();
      if (rr > 8) { g.fillStyle = 'rgba(240,240,228,.8)';
        g.beginPath(); g.arc(x, y, rr * 0.18, 0, 7); g.fill(); }
    }
    // Terminator-Schatten rechts unten + Randabdunklung
    const term = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    term.addColorStop(0, 'rgba(255,255,255,.10)');
    term.addColorStop(0.62, 'rgba(60,64,90,0)');
    term.addColorStop(1, 'rgba(38,42,70,.42)');
    g.fillStyle = term; g.fillRect(cx - r, cy - r, r * 2, r * 2);
    g.restore();
    g.strokeStyle = 'rgba(255,255,240,.5)'; g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, r - 1, Math.PI * 0.65, Math.PI * 1.65); g.stroke();
  });
}
// Sonne: Korona, Randverdunklung, Granulation.
function sunSprite() {
  return makeSprite('sun', 400, 400, g => {
    const cx = 200, cy = 200, r = 86;
    const rng = seededRng(13579);
    for (let i = 0; i < 46; i++) { // Korona-Strahlen
      const a = i / 46 * 6.283 + rng() * 0.1;
      const len = 128 + rng() * 66;
      const grad = g.createLinearGradient(cx, cy,
        cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      grad.addColorStop(0, 'rgba(255,214,110,.34)');
      grad.addColorStop(1, 'rgba(255,190,80,0)');
      g.strokeStyle = grad; g.lineWidth = 3 + rng() * 7;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
      g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); g.stroke();
    }
    const glow = g.createRadialGradient(cx, cy, r * 0.5, cx, cy, 196);
    glow.addColorStop(0, 'rgba(255,226,150,.8)');
    glow.addColorStop(0.5, 'rgba(255,196,90,.28)');
    glow.addColorStop(1, 'rgba(255,180,70,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, 196, 0, 7); g.fill();
    const disc = g.createRadialGradient(cx - 18, cy - 20, 8, cx, cy, r);
    disc.addColorStop(0, '#fffbe8'); disc.addColorStop(0.55, '#ffe98a');
    disc.addColorStop(0.86, '#ffc93e'); disc.addColorStop(1, '#ff9a2e');
    g.fillStyle = disc; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    for (let i = 0; i < 340; i++) { // Granulation
      const a = rng() * 6.28, d = Math.sqrt(rng()) * r * 0.96;
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,230,.20)' : 'rgba(230,140,30,.16)';
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d,
        1 + rng() * 3.4, 0, 7); g.fill();
    }
    g.restore();
  });
}
// Fotorealistische Wolke: viele schattierte Ballen, flache Basis.
function cloudSprite(variant) {
  return makeSprite('cloud' + variant, 360, 170, (g) => {
    const rng = seededRng(4242 + variant * 777);
    const night = variant === 1, storm = variant === 2;
    const top = storm ? '#9aa3b5' : night ? '#c3cfe4' : '#ffffff';
    const mid = storm ? '#707a90' : night ? '#8b9cbd' : '#eef3fa';
    const bot = storm ? '#454e63' : night ? '#55678c' : '#c3d0e2';
    const puffs = [];
    for (let i = 0; i < 52; i++) {
      const fx = 0.08 + rng() * 0.84;
      const dome = Math.sin(fx * Math.PI);
      puffs.push({ x: 24 + fx * 312, y: 118 - dome * (34 + rng() * 52),
        r: 13 + rng() * 30 * (0.45 + dome * 0.75) });
    }
    puffs.sort((a, b) => b.y - a.y);
    for (const p of puffs) {
      const grad = g.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.45,
        p.r * 0.12, p.x, p.y, p.r);
      grad.addColorStop(0, top); grad.addColorStop(0.55, mid);
      grad.addColorStop(0.86, bot); grad.addColorStop(1, alpha(bot, 0));
      g.fillStyle = grad; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    }
    // Basis-Schattenband
    const base = g.createLinearGradient(0, 96, 0, 152);
    base.addColorStop(0, 'rgba(0,0,0,0)');
    base.addColorStop(1, storm ? 'rgba(20,24,38,.55)' : night
      ? 'rgba(24,32,58,.5)' : 'rgba(120,140,170,.42)');
    g.fillStyle = base;
    g.beginPath(); g.ellipse(180, 126, 158, 30, 0, 0, 7); g.fill();
  });
}

// Cyberpunk-Stadtplan (Leon 17:06): logischer Stadtaufbau
// statt Turmwand. Jede Ebene hat ihre eigene Strassenhoehe;
// Querstrassen (avenues) bleiben als Luecken frei, Bruecken
// verbinden nur benachbarte Tuerme, vorne niedrige Daecher.
// blocks je Ebene: [Mitte (Anteil), Breite, Hoehe]
export const CYBER_CITY = {
  avenues: [0.305, 0.675],
  streetY: [646, 668, 694, 720],
  blocks: [
    [[0.05,120,330],[0.16,100,420],[0.40,110,450],
     [0.52,135,360],[0.79,115,430],[0.92,130,340]],
    [[0.06,140,320],[0.17,115,400],[0.39,140,330],[0.50,115,410],
     [0.79,130,380],[0.91,145,330]],
    [[0.07,170,330],[0.205,150,430],[0.43,180,360],[0.565,155,460],
     [0.79,175,340],[0.92,160,420]],
    [[0.07,220,128],[0.93,230,146]],
  ],
  // Bruecken je Ebene: [von-Anteil, bis-Anteil, Hoehe]
  bridges: { 1: [[0.429,0.468,362],[0.826,0.870,386]],
             2: [[0.480,0.522,382],[0.839,0.876,404]] },
};

// ---------- Statische Ebenen je Kategorie ----------
let layerCacheMapKey = '';
function layerCanvas(map, layer) {
  const mapKey = `${map.id || map.name}`;
  if (layerCacheMapKey !== mapKey) { // 1800er-Vista: nur aktuelle Map cachen
    layerCache.clear(); layerCacheMapKey = mapKey;
  }
  const key = `${mapKey}|${layer}`;
  if (layerCache.has(key)) return layerCache.get(key);
  const c = document.createElement('canvas');
  c.width = BG_PERIOD; c.height = BG_LAYER_H;
  const g = c.getContext('2d');
  // Kein Versatz mehr: Szene komplett im Canvas, nichts wird
  // oben oder unten abgeschnitten (Leon).
  const theme = map.theme || {};
  const kind = decoKind(theme.deco);
  const depth = [0.42, 0.66, 0.88, 1][layer];
  const night = isNight(map);
  const skyRef = kind === 'christmas' ? '#0a1e42' : (theme.skyTop || '#0f172a');
  // Objekte immer deckend (Leon): Tiefe nur ueber Farbton,
  // kein Durchscheinen; Nebel darf spaeter leicht verdecken.
  const mix = (col, t = 1 - depth) => mixHex(col, skyRef, t * (night ? 0.34 : 0.26));
  const accent = theme.accent || '#ff4f7b';
  const accent2 = theme.accent2 || '#ffb703';
  const baseY = 720;
  let rng = seededRng(hashStr(key));
  const wrap = (x, fn) => { fn(x - BG_PERIOD); fn(x); fn(x + BG_PERIOD); };
  const obj = (i, x, fn) => {
    const objSeed = (hashStr(key) ^ Math.imul(i + 1, 2654435761)) >>> 0;
    wrap(x, xx => { rng = seededRng(objSeed); fn(xx); });
  };
  // Periodische Huegelkette (ganzzahlige Frequenzen = nahtlos)
  const hills = (col, base, amp, seedOff = 0) => {
    const r = seededRng(hashStr(key + 'hill' + seedOff));
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    const grad = g.createLinearGradient(0, base - amp * 2, 0, baseY);
    grad.addColorStop(0, shade(col, 0.16)); grad.addColorStop(1, shade(col, -0.3));
    g.fillStyle = grad; g.beginPath(); g.moveTo(0, baseY);
    for (let x = 0; x <= BG_PERIOD; x += 8) {
      const y = base - (0.5 + 0.5 * Math.sin(x / BG_PERIOD * 6.283 * 2 + ph[0])) * amp
        - Math.sin(x / BG_PERIOD * 6.283 * 5 + ph[1]) * amp * 0.34
        - Math.sin(x / BG_PERIOD * 6.283 * 11 + ph[2]) * amp * 0.14;
      g.lineTo(x, y);
    }
    g.lineTo(BG_PERIOD, baseY); g.closePath(); g.fill();
    return ph;
  };
  const groundBand = (col, topY, speck) => {
    const grad = g.createLinearGradient(0, topY, 0, baseY);
    grad.addColorStop(0, shade(col, 0.2)); grad.addColorStop(1, shade(col, -0.34));
    g.fillStyle = grad; g.fillRect(0, topY, BG_PERIOD, baseY - topY);
    if (speck) { const r = seededRng(hashStr(key + 'sp'));
      g.fillStyle = speck;
      for (let i = 0; i < 130; i++) {
        const x = r() * BG_PERIOD, y = topY + r() * (baseY - topY);
        for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
          g.fillRect(x + ox, y, 2.4, 1.6);
      } }
  };
  const pine = (x, yBase, h, col, snow = false, lights = false) => {
    g.fillStyle = '#4a3220'; g.fillRect(x - h * 0.035, yBase - h * 0.16, h * 0.07, h * 0.16);
    for (let i = 0; i < 4; i++) {
      const w = h * (0.52 - i * 0.105), y = yBase - h * (0.14 + i * 0.21);
      const grad = g.createLinearGradient(x - w / 2, y, x + w / 2, y);
      grad.addColorStop(0, shade(col, 0.24)); grad.addColorStop(0.55, col);
      grad.addColorStop(1, shade(col, -0.4));
      g.fillStyle = grad; g.beginPath();
      g.moveTo(x - w / 2, y); g.lineTo(x, y - h * 0.34); g.lineTo(x + w / 2, y);
      g.quadraticCurveTo(x, y + h * 0.045, x - w / 2, y); g.fill();
      if (snow) { g.fillStyle = '#eef6ff'; g.beginPath();
        g.moveTo(x - w * 0.3, y - h * 0.13); g.lineTo(x, y - h * 0.34);
        g.lineTo(x + w * 0.3, y - h * 0.13);
        g.quadraticCurveTo(x, y - h * 0.07, x - w * 0.3, y - h * 0.13); g.fill(); }
    }
    if (lights) for (let i = 0; i < 14; i++) {
      const fy = 0.2 + rng() * 0.72;
      g.fillStyle = LIGHTS[i % LIGHTS.length];
      g.shadowColor = g.fillStyle; g.shadowBlur = 5;
      g.beginPath(); g.arc(x + (rng() - 0.5) * h * 0.44 * (1 - fy * 0.6),
        yBase - h * fy, 2.1, 0, 7); g.fill(); g.shadowBlur = 0;
    }
    g.fillStyle = '#ffd23e'; g.beginPath();
    g.arc(x, yBase - h * 1.0, lights ? 3.4 : 0.1, 0, 7); g.fill();
  };
  const mountain = (x, w, h, col, snowLine = 0.42) => {
    const y = baseY - h;
    const grad = g.createLinearGradient(x, y, x + w, baseY);
    grad.addColorStop(0, shade(col, 0.3)); grad.addColorStop(0.5, col);
    grad.addColorStop(1, shade(col, -0.42));
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x - w / 2, baseY);
    g.lineTo(x - w * 0.3, baseY - h * 0.52); g.lineTo(x - w * 0.12, baseY - h * 0.72);
    g.lineTo(x, y); g.lineTo(x + w * 0.16, baseY - h * 0.68);
    g.lineTo(x + w * 0.34, baseY - h * 0.44); g.lineTo(x + w / 2, baseY);
    g.closePath(); g.fill();
    // Fels-Facetten
    g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath();
    g.moveTo(x, y); g.lineTo(x + w * 0.16, baseY - h * 0.68);
    g.lineTo(x + w * 0.05, baseY - h * 0.3); g.lineTo(x - w * 0.08, baseY - h * 0.62);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,20,.18)'; g.beginPath();
    g.moveTo(x, y); g.lineTo(x - w * 0.12, baseY - h * 0.72);
    g.lineTo(x - w * 0.02, baseY - h * 0.34); g.closePath(); g.fill();
    if (snowLine > 0) { // Schneekappe mit Zackenrand
      const sy = baseY - h * (1 - snowLine * 0.55);
      const sw = w * snowLine * 0.62;
      const sg = g.createLinearGradient(x, y, x, sy + 26);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#cfe4f7');
      g.fillStyle = sg; g.beginPath();
      g.moveTo(x - sw / 2, sy + 12); g.lineTo(x - sw * 0.22, sy - 6);
      g.lineTo(x, y); g.lineTo(x + sw * 0.24, sy - 4); g.lineTo(x + sw / 2, sy + 14);
      g.lineTo(x + sw * 0.28, sy + 4); g.lineTo(x + sw * 0.1, sy + 20);
      g.lineTo(x - sw * 0.08, sy + 6); g.lineTo(x - sw * 0.3, sy + 18);
      g.closePath(); g.fill();
    }
  };
  const chalet = (x, yBase, w, h, deco = true) => {
    const wood = mix('#7a4a26'), woodD = shade(wood, -0.3);
    g.fillStyle = 'rgba(0,0,20,.25)';
    g.beginPath(); g.ellipse(x, yBase + 3, w * 0.62, 5, 0, 0, 7); g.fill();
    const grad = g.createLinearGradient(x - w / 2, yBase - h, x + w / 2, yBase);
    grad.addColorStop(0, shade(wood, 0.22)); grad.addColorStop(1, woodD);
    g.fillStyle = grad; g.fillRect(x - w / 2, yBase - h, w, h);
    g.strokeStyle = 'rgba(40,20,8,.45)'; g.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) { g.beginPath();
      g.moveTo(x - w / 2, yBase - h + i * h / 5);
      g.lineTo(x + w / 2, yBase - h + i * h / 5); g.stroke(); }
    // Balkon + Gelaender
    g.fillStyle = woodD; g.fillRect(x - w * 0.56, yBase - h * 0.52, w * 1.12, 4);
    for (let i = 0; i <= 8; i++) g.fillRect(x - w * 0.56 + i * w * 0.14,
      yBase - h * 0.52 - 9, 2, 9);
    // Steiles Dach mit Schnee
    const ry = yBase - h;
    g.fillStyle = shade(wood, -0.42); g.beginPath();
    g.moveTo(x - w * 0.68, ry + 2); g.lineTo(x, ry - h * 0.52);
    g.lineTo(x + w * 0.68, ry + 2); g.lineTo(x + w * 0.52, ry + 2);
    g.lineTo(x, ry - h * 0.36); g.lineTo(x - w * 0.52, ry + 2);
    g.closePath(); g.fill();
    g.fillStyle = '#f4faff'; g.beginPath();
    g.moveTo(x - w * 0.68, ry + 2); g.lineTo(x, ry - h * 0.52);
    g.lineTo(x + w * 0.68, ry + 2); g.lineTo(x + w * 0.6, ry - 3);
    g.lineTo(x, ry - h * 0.44); g.lineTo(x - w * 0.6, ry - 3);
    g.closePath(); g.fill();
    // Warme Fenster + Tuer
    for (const fx of [-0.3, 0.08, 0.34]) for (const fy of [0.72, 0.3]) {
      if (rng() < 0.18) continue;
      g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 7;
      g.fillRect(x + fx * w - 4, yBase - h * fy - 5, 8, 10); g.shadowBlur = 0;
      g.strokeStyle = woodD; g.lineWidth = 1.4;
      g.strokeRect(x + fx * w - 4, yBase - h * fy - 5, 8, 10);
      g.beginPath(); g.moveTo(x + fx * w, yBase - h * fy - 5);
      g.lineTo(x + fx * w, yBase - h * fy + 5); g.stroke();
    }
    g.fillStyle = woodD; g.fillRect(x - w * 0.09, yBase - h * 0.34, w * 0.18, h * 0.34);
    if (deco) { // Lichterkette am Dachrand + Kranz + Geschenke
      for (let i = 0; i <= 10; i++) {
        const fx = -0.62 + i * 0.124;
        const fy = ry + 4 - Math.abs(fx) * -h * 0.0 + (0.62 - Math.abs(fx)) * -h * 0.62;
        g.fillStyle = LIGHTS[i % LIGHTS.length];
        g.shadowColor = g.fillStyle; g.shadowBlur = 5;
        g.beginPath(); g.arc(x + fx * w, ry + 5 - (0.62 - Math.abs(fx)) * h * 0.66, 2, 0, 7);
        g.fill(); g.shadowBlur = 0;
      }
      g.strokeStyle = '#2e7d4f'; g.lineWidth = 3.4;
      g.beginPath(); g.arc(x, yBase - h * 0.42, 6, 0, 7); g.stroke();
      g.fillStyle = '#ff4757'; g.beginPath();
      g.arc(x, yBase - h * 0.42 - 6, 2.4, 0, 7); g.fill();
      for (let i = 0; i < 3; i++) {
        const gx = x + w * (0.34 + i * 0.16), gs = 7 + rng() * 5;
        g.fillStyle = LIGHTS[(i + 2) % LIGHTS.length];
        g.fillRect(gx, yBase - gs, gs, gs);
        g.fillStyle = '#fff'; g.fillRect(gx + gs / 2 - 1, yBase - gs, 2, gs);
        g.fillRect(gx, yBase - gs / 2 - 1, gs, 2);
      }
    }
    // Schornstein + Rauch-Andeutung
    g.fillStyle = '#6b5548'; g.fillRect(x + w * 0.26, ry - h * 0.42, 8, h * 0.3);
    g.fillStyle = 'rgba(235,242,250,.35)';
    for (let i = 0; i < 3; i++) { g.beginPath();
      g.arc(x + w * 0.26 + 4 + i * 5, ry - h * 0.46 - i * 10, 4 + i * 2.4, 0, 7); g.fill(); }
  };
  const stall = (x, yBase, w, h) => { // Marktstand mit Girlande
    g.fillStyle = mix('#6b4028'); g.fillRect(x - w / 2, yBase - h * 0.55, w, h * 0.55);
    g.fillStyle = shade(mix('#6b4028'), 0.25);
    g.fillRect(x - w / 2, yBase - h * 0.55, w, 5);
    for (const sx of [-0.48, 0.48]) {
      g.fillStyle = '#4a2c18'; g.fillRect(x + sx * w - 2, yBase - h, 4, h);
    }
    // Gestreiftes Dach
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#f4faff' : '#c92a3a';
      g.beginPath();
      g.moveTo(x - w * 0.62 + i * w * 0.207, yBase - h * 0.82);
      g.lineTo(x - w * 0.5 + i * w * 0.207, yBase - h);
      g.lineTo(x - w * 0.5 + (i + 1) * w * 0.207, yBase - h);
      g.lineTo(x - w * 0.62 + (i + 1) * w * 0.207, yBase - h * 0.82);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#f4faff'; g.fillRect(x - w * 0.52, yBase - h - 3, w * 1.04, 5);
    // Waren + Lichter
    for (let i = 0; i < 7; i++) {
      g.fillStyle = LIGHTS[i % LIGHTS.length];
      g.beginPath(); g.arc(x - w * 0.38 + i * w * 0.13, yBase - h * 0.62, 3.4, 0, 7); g.fill();
    }
    for (let i = 0; i <= 8; i++) {
      const fx = -0.55 + i * 0.1375;
      const sag = Math.sin(i / 8 * Math.PI) * 7;
      g.fillStyle = LIGHTS[i % LIGHTS.length];
      g.shadowColor = g.fillStyle; g.shadowBlur = 6;
      g.beginPath(); g.arc(x + fx * w, yBase - h * 0.8 + sag, 2.2, 0, 7);
      g.fill(); g.shadowBlur = 0;
    }
    g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 12;
    g.beginPath(); g.arc(x, yBase - h * 0.68, 4.4, 0, 7); g.fill(); g.shadowBlur = 0;
  };
  const garland = (x1, y1, x2, y2, sag = 26) => {
    g.strokeStyle = 'rgba(20,30,20,.8)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x1, y1);
    g.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); g.stroke();
    const n = Math.max(5, Math.floor(Math.abs(x2 - x1) / 16));
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const x = x1 + (x2 - x1) * f;
      const y = (1 - f) * (1 - f) * y1 + 2 * (1 - f) * f * (Math.max(y1, y2) + sag)
        + f * f * y2;
      g.fillStyle = LIGHTS[i % LIGHTS.length];
      g.shadowColor = g.fillStyle; g.shadowBlur = 6;
      g.beginPath(); g.arc(x, y + 3, 2.3, 0, 7); g.fill(); g.shadowBlur = 0;
      if (i % 3 === 1) { g.fillStyle = '#2e7d4f';
        g.beginPath(); g.arc(x, y - 1, 3, 0, 7); g.fill(); }
    }
  };
  const windows = (x, y, w, h, density, cols = null) => {
    const cw = cols ? w / cols : 13;
    const n = Math.max(1, Math.floor(w / cw));
    const rows = Math.max(1, Math.floor(h / 17));
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      if (rng() > density) continue;
      g.fillStyle = rng() > 0.8 ? accent : (rng() > 0.45 ? accent2 : '#ffe9a8');
      g.fillRect(x + 4 + i * cw, y + 7 + j * 17, Math.min(6.4, cw - 4), 8.4);
    }
    g.globalAlpha = 1;
  };
  const hiTechTower = (x, w, h, yBase = yBase) => {
    const y = yBase - h;
    const col = mix('#1c2b52');
    const grad = g.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, shade(col, 0.38)); grad.addColorStop(0.45, col);
    grad.addColorStop(1, shade(col, -0.45));
    g.fillStyle = grad;
    // Abgeschraegte High-Tech-Form
    g.beginPath();
    g.moveTo(x, yBase); g.lineTo(x, y + h * 0.1); g.lineTo(x + w * 0.24, y);
    g.lineTo(x + w * 0.8, y + h * 0.05); g.lineTo(x + w, y + h * 0.2);
    g.lineTo(x + w, yBase); g.closePath(); g.fill();
    // Glas-Fassade: diagonale Reflexe
    g.save(); g.clip();
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(140,220,255,${0.05 + i * 0.03})`;
      g.beginPath();
      g.moveTo(x + i * w * 0.3, yBase); g.lineTo(x + i * w * 0.3 + w * 0.5, y);
      g.lineTo(x + i * w * 0.3 + w * 0.66, y); g.lineTo(x + i * w * 0.3 + w * 0.16, yBase);
      g.closePath(); g.fill();
    }
    // Etagen-Lichtbaender
    for (let j = 0; j < h / 34; j++) {
      g.fillStyle = alpha(j % 3 ? accent2 : accent, 0.16 + depth * 0.2);
      g.fillRect(x, y + 18 + j * 34, w, 2);
    }
    g.restore();
    // Neon-Kanten
    g.strokeStyle = alpha(accent2, [0.4,0.6,0.85,0.9][layer]); g.lineWidth = 2.2;
    g.shadowColor = accent2; g.shadowBlur = 7;
    g.beginPath(); g.moveTo(x + 1, yBase); g.lineTo(x + 1, y + h * 0.1);
    g.lineTo(x + w * 0.24, y); g.stroke();
    g.strokeStyle = alpha(accent, [0.35,0.55,0.8,0.85][layer]); g.shadowColor = accent;
    g.beginPath(); g.moveTo(x + w - 1, yBase); g.lineTo(x + w - 1, y + h * 0.2);
    g.lineTo(x + w * 0.8, y + h * 0.05); g.stroke(); g.shadowBlur = 0;
    // Holo-Werbung
    if (layer >= 2 && rng() > 0.34) {
      const hx = x + w * 0.14, hy = y + h * (0.16 + rng() * 0.3);
      const hw = w * 0.72, hh = 26 + rng() * 40;
      g.fillStyle = alpha(rng() > 0.5 ? accent : accent2, 0.2);
      g.fillRect(hx, hy, hw, hh);
      g.strokeStyle = alpha(accent2, 0.9); g.lineWidth = 1.8;
      g.strokeRect(hx, hy, hw, hh);
      g.fillStyle = 'rgba(255,255,255,.92)';
      for (let i = 0; i < 3; i++)
        g.fillRect(hx + 6, hy + 6 + i * (hh / 3.4), hw * (0.35 + rng() * 0.45), 3.4);
      g.fillStyle = alpha(accent, 0.95); g.beginPath();
      g.arc(hx + hw * 0.78, hy + hh * 0.4, hh * 0.2, 0, 7); g.fill();
    }
    // Antenne / Landepad / Drohnen-Hafen
    if (rng() > 0.4) {
      g.strokeStyle = shade(col, 0.4); g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x + w / 2, y + 2);
      g.lineTo(x + w / 2, y - 24 - rng() * 30); g.stroke();
      g.fillStyle = '#ff4757'; g.shadowColor = '#ff4757'; g.shadowBlur = 8;
      g.beginPath(); g.arc(x + w / 2, y - 26 - rng() * 28, 2.8, 0, 7); g.fill();
      g.shadowBlur = 0;
    } else {
      g.fillStyle = shade(col, 0.3);
      g.beginPath(); g.ellipse(x + w / 2, y + 4, w * 0.34, 6, 0, 0, 7); g.fill();
      g.strokeStyle = alpha(accent2, 0.9); g.lineWidth = 2;
      g.beginPath(); g.ellipse(x + w / 2, y + 4, w * 0.24, 4, 0, 0, 7); g.stroke();
    }
    windows(x + 3, y + h * 0.12, w - 6, h * 0.84,
      [0.26, 0.38, 0.62, 0.7][layer]);
  };
  const skyBridge = (x, y, w) => {
    g.fillStyle = '#101834'; g.fillRect(x, y, w, 13);
    g.fillStyle = alpha(accent2, 0.85); g.fillRect(x, y, w, 2.4);
    g.fillStyle = alpha(accent, 0.7); g.fillRect(x, y + 11, w, 2);
    for (let i = 0; i < w / 14; i++) {
      g.fillStyle = rng() > 0.4 ? '#bffcff' : '#ffe9a8';
      g.fillRect(x + 5 + i * 14, y + 4, 7, 5);
    }
    g.globalAlpha = 1;
  };
  const giantTree = (x, yBase, h, col, lianas = true) => {
    // Wurzelansatz + Stamm mit Rinde
    const grad = g.createLinearGradient(x - 16, yBase - h, x + 16, yBase);
    grad.addColorStop(0, shade('#5a4028', 0.25)); grad.addColorStop(1, '#33241a');
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x - h * 0.09, yBase); g.quadraticCurveTo(x - h * 0.035, yBase - h * 0.4,
      x - h * 0.028, yBase - h * 0.78);
    g.lineTo(x + h * 0.028, yBase - h * 0.78);
    g.quadraticCurveTo(x + h * 0.035, yBase - h * 0.4, x + h * 0.09, yBase);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,18,10,.5)'; g.lineWidth = 2;
    for (let i = -2; i <= 2; i++) { g.beginPath();
      g.moveTo(x + i * h * 0.02, yBase - 4);
      g.quadraticCurveTo(x + i * h * 0.014, yBase - h * 0.4, x + i * h * 0.01,
        yBase - h * 0.76); g.stroke(); }
    // Aeste
    g.strokeStyle = '#43301f'; g.lineCap = 'round';
    for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
      g.lineWidth = 7 - i * 1.8; g.beginPath();
      const ay = yBase - h * (0.62 + i * 0.13);
      g.moveTo(x, ay);
      g.quadraticCurveTo(x + dir * h * 0.16, ay - h * 0.05,
        x + dir * h * (0.24 + i * 0.05), ay - h * 0.12);
      g.stroke();
    }
    // Kronen-Ballen in Schichten
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * 6.28, d = h * (0.1 + (i % 3) * 0.09);
      const cxp = x + Math.cos(a) * d * 1.25;
      const cyp = yBase - h * 0.88 + Math.sin(a) * d * 0.55;
      const r = h * (0.15 + rng() * 0.08);
      const cg = g.createRadialGradient(cxp - r * 0.4, cyp - r * 0.45, 3, cxp, cyp, r);
      cg.addColorStop(0, shade(col, 0.5)); cg.addColorStop(0.6, col);
      cg.addColorStop(1, shade(col, -0.42));
      g.fillStyle = cg; g.beginPath(); g.arc(cxp, cyp, r, 0, 7); g.fill();
    }
    // Blatt-Glanzpunkte
    g.fillStyle = 'rgba(190,255,170,.5)';
    for (let i = 0; i < 16; i++) { g.beginPath();
      g.arc(x + (rng() - 0.5) * h * 0.62, yBase - h * (0.74 + rng() * 0.3),
        1.8 + rng() * 2.4, 0, 7); g.fill(); }
    if (lianas) for (let i = 0; i < 4; i++) {
      const lx = x + (rng() - 0.5) * h * 0.55;
      const len = h * (0.3 + rng() * 0.34);
      g.strokeStyle = 'rgba(38,92,52,.9)'; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(lx, yBase - h * 0.82);
      g.quadraticCurveTo(lx + 12, yBase - h * 0.82 + len * 0.55,
        lx - 6, yBase - h * 0.82 + len); g.stroke();
      g.fillStyle = shade(col, 0.3);
      for (let j = 0; j < 5; j++) { g.beginPath();
        g.ellipse(lx + (j % 2 ? 6 : -6), yBase - h * 0.82 + len * (0.16 + j * 0.19),
          6, 3, j % 2 ? 0.6 : -0.6, 0, 7); g.fill(); }
    }
  };
  const palm = (x, yBase, h, col) => {
    g.strokeStyle = '#7a5a38'; g.lineCap = 'round'; g.lineWidth = h * 0.045;
    g.beginPath(); g.moveTo(x, yBase);
    g.quadraticCurveTo(x + h * 0.08, yBase - h * 0.55, x + h * 0.2, yBase - h);
    g.stroke();
    const tx = x + h * 0.2, ty = yBase - h;
    for (let i = 0; i < 8; i++) {
      const a = -0.25 - i * 0.42;
      g.strokeStyle = shade(col, i % 2 ? 0.18 : -0.08); g.lineWidth = 4.4;
      g.beginPath(); g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * h * 0.34, ty + Math.sin(a) * h * 0.3 - 12,
        tx + Math.cos(a) * h * 0.52, ty + Math.sin(a) * h * 0.34 + h * 0.16);
      g.stroke();
    }
    g.fillStyle = '#6b4a26';
    for (const dx of [-7, 2, 9]) { g.beginPath(); g.arc(tx + dx, ty + 7, 5, 0, 7); g.fill(); }
  };
  const castleTower = (x, w, h, col, roof = '#5a2e4e') => {
    const y = baseY - h;
    const grad = g.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, shade(col, 0.3)); grad.addColorStop(1, shade(col, -0.4));
    g.fillStyle = grad; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,10,.28)'; g.lineWidth = 1.3;
    for (let j = 1; j < h / 22; j++) { g.beginPath();
      g.moveTo(x, y + j * 22); g.lineTo(x + w, y + j * 22); g.stroke();
      for (let i = 0; i < w / 18; i++) { g.beginPath();
        const bx = x + ((i + (j % 2) * 0.5) * 18) % w;
        g.moveTo(bx, y + (j - 1) * 22); g.lineTo(bx, y + j * 22); g.stroke(); } }
    // Zinnen
    g.fillStyle = shade(col, 0.18);
    for (let i = 0; i < w / 13; i++) g.fillRect(x + i * 13, y - 11, 8, 12);
    g.fillRect(x - 3, y - 3, w + 6, 6);
    // Spitzdach + Fahnenmast (Fahne animiert im Life-Layer)
    g.fillStyle = roof; g.beginPath();
    g.moveTo(x - 6, y - 10); g.lineTo(x + w / 2, y - h * 0.34);
    g.lineTo(x + w + 6, y - 10); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath();
    g.moveTo(x + w / 2, y - h * 0.34); g.lineTo(x + w + 6, y - 10);
    g.lineTo(x + w / 2, y - 10); g.closePath(); g.fill();
    g.strokeStyle = '#2b2030'; g.lineWidth = 2.4; g.beginPath();
    g.moveTo(x + w / 2, y - h * 0.34); g.lineTo(x + w / 2, y - h * 0.34 - 22); g.stroke();
    // Fenster-Schlitze warm
    for (let j = 0; j < h / 52; j++) {
      g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 6;
      g.fillRect(x + w / 2 - 3.4, y + 24 + j * 52, 6.8, 13); g.shadowBlur = 0;
    }
  };
  const crystalCluster = (x, yBase, h, col) => {
    for (const [off, hh, ww] of [[0, h, 18], [-19, h * 0.6, 12], [19, h * 0.76, 14],
      [-34, h * 0.38, 9], [34, h * 0.44, 10]]) {
      const grad = g.createLinearGradient(x + off - ww, yBase, x + off + ww, yBase - hh);
      grad.addColorStop(0, shade(col, -0.35)); grad.addColorStop(0.55, col);
      grad.addColorStop(1, shade(accent, 0.4));
      g.fillStyle = grad; g.beginPath();
      g.moveTo(x + off - ww, yBase); g.lineTo(x + off - ww * 0.3, yBase - hh * 0.72);
      g.lineTo(x + off, yBase - hh); g.lineTo(x + off + ww * 0.42, yBase - hh * 0.66);
      g.lineTo(x + off + ww, yBase); g.closePath(); g.fill();
      g.strokeStyle = alpha(accent, 0.75); g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath();
      g.moveTo(x + off, yBase - hh); g.lineTo(x + off - ww * 0.2, yBase - hh * 0.3);
      g.stroke();
    }
    const glow = g.createRadialGradient(x, yBase - h * 0.3, 4, x, yBase - h * 0.3, h * 0.8);
    glow.addColorStop(0, alpha(accent, 0.3)); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(x, yBase - h * 0.3, h * 0.8, 0, 7); g.fill();
  };
  const mushroom = (x, yBase, h, capCol) => {
    const grad = g.createLinearGradient(x - 12, yBase - h, x + 12, yBase);
    grad.addColorStop(0, '#f2e4c8'); grad.addColorStop(1, '#b89a72');
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x - h * 0.11, yBase);
    g.quadraticCurveTo(x - h * 0.07, yBase - h * 0.55, x - h * 0.09, yBase - h * 0.72);
    g.lineTo(x + h * 0.09, yBase - h * 0.72);
    g.quadraticCurveTo(x + h * 0.07, yBase - h * 0.55, x + h * 0.11, yBase);
    g.closePath(); g.fill();
    const cap = g.createRadialGradient(x - h * 0.16, yBase - h * 0.92, 6,
      x, yBase - h * 0.78, h * 0.52);
    cap.addColorStop(0, shade(capCol, 0.45)); cap.addColorStop(1, shade(capCol, -0.3));
    g.fillStyle = cap; g.beginPath();
    g.moveTo(x - h * 0.52, yBase - h * 0.72);
    g.quadraticCurveTo(x - h * 0.46, yBase - h * 1.12, x, yBase - h * 1.14);
    g.quadraticCurveTo(x + h * 0.46, yBase - h * 1.12, x + h * 0.52, yBase - h * 0.72);
    g.quadraticCurveTo(x, yBase - h * 0.6, x - h * 0.52, yBase - h * 0.72);
    g.fill();
    g.fillStyle = 'rgba(255,248,230,.92)';
    for (let i = 0; i < 7; i++) { g.beginPath();
      g.ellipse(x + (rng() - 0.5) * h * 0.72, yBase - h * (0.8 + rng() * 0.24),
        4 + rng() * 7, 2.6 + rng() * 4, rng(), 0, 7); g.fill(); }
    // Leucht-Lamellen + Fenster im Stamm (Pilzhaus)
    g.fillStyle = alpha(accent2, 0.5);
    g.beginPath(); g.ellipse(x, yBase - h * 0.7, h * 0.4, h * 0.06, 0, 0, 7); g.fill();
    if (h > 130) { g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 8;
      g.beginPath(); g.arc(x, yBase - h * 0.4, 6, 0, 7); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#6b4028'; g.fillRect(x - 7, yBase - h * 0.24, 14, h * 0.24); }
  };
  const island = (x, w, y, col) => {
    const grad = g.createLinearGradient(x, y, x, y + 64);
    grad.addColorStop(0, shade(col, 0.42)); grad.addColorStop(1, shade(col, -0.42));
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y);
    g.lineTo(x + w * 0.2, y + 50); g.lineTo(x + w * 0.02, y + 70);
    g.lineTo(x - w * 0.16, y + 52); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,20,.2)'; g.lineWidth = 2;
    for (let i = 1; i < 4; i++) { g.beginPath();
      g.moveTo(x - w / 2 + i * w / 4, y + 4);
      g.lineTo(x - w * 0.1 + i * w * 0.07, y + 54); g.stroke(); }
    const top = g.createRadialGradient(x - w * 0.2, y - 8, 4, x, y, w * 0.55);
    top.addColorStop(0, '#a8ec8a'); top.addColorStop(1, '#3f9e4f');
    g.fillStyle = top; g.beginPath(); g.ellipse(x, y, w / 2, 13, 0, 0, 7); g.fill();
    if (w > 84) {
      g.fillStyle = '#fff4e0'; g.fillRect(x - 15, y - 38, 30, 36);
      g.fillStyle = '#c92a3a'; g.beginPath();
      g.moveTo(x - 19, y - 38); g.lineTo(x, y - 56); g.lineTo(x + 19, y - 38);
      g.closePath(); g.fill();
      g.fillStyle = '#ffd98a'; g.fillRect(x - 10, y - 30, 7, 9);
      g.fillRect(x + 4, y - 30, 7, 9);
      pine(x + w * 0.3, y - 2, 52, '#1f7a4d');
    }
    // Wasserfall von der Insel
    const wf = g.createLinearGradient(x, y, x, y + 130);
    wf.addColorStop(0, 'rgba(170,225,255,.75)'); wf.addColorStop(1, 'rgba(170,225,255,0)');
    g.fillStyle = wf; g.fillRect(x - w * 0.32, y + 2, 9, 128);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.beginPath(); g.ellipse(x - w * 0.32 + 4, y + 132, 17, 6, 0, 0, 7); g.fill();
  };
  const barn = (x, yBase, w, h) => {
    g.fillStyle = 'rgba(0,0,20,.2)';
    g.beginPath(); g.ellipse(x, yBase + 3, w * 0.6, 6, 0, 0, 7); g.fill();
    const grad = g.createLinearGradient(x - w / 2, yBase - h, x + w / 2, yBase);
    grad.addColorStop(0, '#c94a3a'); grad.addColorStop(1, '#8a2a22');
    g.fillStyle = grad; g.fillRect(x - w / 2, yBase - h, w, h);
    g.strokeStyle = 'rgba(255,240,220,.75)'; g.lineWidth = 2.4;
    for (const fx of [-0.5, 0.5]) { g.beginPath();
      g.moveTo(x + fx * w, yBase - h); g.lineTo(x + fx * w, yBase); g.stroke(); }
    g.fillStyle = '#7a4a2e'; g.beginPath(); // Gambrel-Dach
    g.moveTo(x - w * 0.62, yBase - h); g.lineTo(x - w * 0.34, yBase - h * 1.34);
    g.lineTo(x - w * 0.16, yBase - h * 1.52); g.lineTo(x + w * 0.16, yBase - h * 1.52);
    g.lineTo(x + w * 0.34, yBase - h * 1.34); g.lineTo(x + w * 0.62, yBase - h);
    g.closePath(); g.fill();
    g.fillStyle = '#5e3822'; g.fillRect(x - w * 0.2, yBase - h * 0.62, w * 0.4, h * 0.62);
    g.strokeStyle = '#fff4e0'; g.lineWidth = 3;
    g.strokeRect(x - w * 0.2, yBase - h * 0.62, w * 0.4, h * 0.62);
    g.beginPath(); g.moveTo(x - w * 0.2, yBase - h * 0.62);
    g.lineTo(x + w * 0.2, yBase); g.moveTo(x + w * 0.2, yBase - h * 0.62);
    g.lineTo(x - w * 0.2, yBase); g.stroke();
    g.fillStyle = '#fff4e0'; g.fillRect(x - 8, yBase - h * 0.92, 16, 14);
    g.strokeStyle = '#7a4a2e'; g.strokeRect(x - 8, yBase - h * 0.92, 16, 14);
    // Silo
    const sx = x + w * 0.72;
    const sg = g.createLinearGradient(sx - 14, 0, sx + 14, 0);
    sg.addColorStop(0, '#e8edf2'); sg.addColorStop(1, '#9aa6b4');
    g.fillStyle = sg; g.fillRect(sx - 14, yBase - h * 1.3, 28, h * 1.3);
    g.fillStyle = '#c94a3a'; g.beginPath();
    g.arc(sx, yBase - h * 1.3, 14, Math.PI, 0); g.fill();
    g.strokeStyle = 'rgba(90,100,115,.5)'; g.lineWidth = 1.4;
    for (let i = 1; i < 6; i++) { g.beginPath();
      g.moveTo(sx - 14, yBase - h * 1.3 + i * h * 0.22);
      g.lineTo(sx + 14, yBase - h * 1.3 + i * h * 0.22); g.stroke(); }
  };
  const fenceRow = (y, col = '#8a6238') => {
    g.fillStyle = col;
    for (let x = -10; x < BG_PERIOD + 10; x += 34) {
      g.fillRect(x, y - 20, 5, 22);
      g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 2.5, y - 26);
      g.lineTo(x + 5, y - 20); g.closePath(); g.fill();
    }
    g.fillRect(-10, y - 17, BG_PERIOD + 20, 4);
    g.fillRect(-10, y - 8, BG_PERIOD + 20, 4);
  };
  const roundTree = (x, yBase, h, col) => {
    g.fillStyle = '#5a4028';
    g.beginPath(); g.moveTo(x - h * 0.05, yBase);
    g.quadraticCurveTo(x - h * 0.02, yBase - h * 0.4, x - h * 0.015, yBase - h * 0.58);
    g.lineTo(x + h * 0.015, yBase - h * 0.58);
    g.quadraticCurveTo(x + h * 0.02, yBase - h * 0.4, x + h * 0.05, yBase);
    g.closePath(); g.fill();
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * 6.28, d = h * 0.17;
      const cxp = x + Math.cos(a) * d, cyp = yBase - h * 0.78 + Math.sin(a) * d * 0.7;
      const r = h * (0.2 + rng() * 0.07);
      const cg = g.createRadialGradient(cxp - r * 0.4, cyp - r * 0.45, 3, cxp, cyp, r);
      cg.addColorStop(0, shade(col, 0.48)); cg.addColorStop(1, shade(col, -0.38));
      g.fillStyle = cg; g.beginPath(); g.arc(cxp, cyp, r, 0, 7); g.fill();
    }
    g.fillStyle = accent;
    for (let i = 0; i < 6; i++) { g.beginPath();
      g.arc(x + (rng() - 0.5) * h * 0.55, yBase - h * (0.62 + rng() * 0.34), 2.6, 0, 7);
      g.fill(); }
  };

  const L = layer;
  const S = [0.55, 0.78, 1, 1.35][L]; // Objekt-Skalierung je Tiefe
  // Landschafts-Geografie (Leon 17:05): feste Zonen-Slots
  // statt gleichmaessiger Zufallsreihe ueber die ganze Breite.
  const at = f => f * BG_PERIOD;
  const route = (pts, col, w = 16) => { // Weg/Fluss/Avenue, nahtlos
    for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
      g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
      g.lineJoin = 'round'; g.beginPath();
      pts.forEach(([fx, y], i) => {
        const x = ox + at(fx);
        if (!i) g.moveTo(x, y);
        else { const [pfx, py] = pts[i - 1];
          g.quadraticCurveTo(ox + at(pfx) + (x - ox - at(pfx)) * 0.7, py, x, y); }
      });
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = Math.max(2, w * 0.16);
      g.beginPath();
      pts.forEach(([fx, y], i) => { const x = ox + at(fx);
        i ? g.lineTo(x, y - w * 0.22) : g.moveTo(x, y - w * 0.22); });
      g.stroke();
    }
  };
  const clearing = (fx, y, rx, ry, col) => {
    for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
      g.fillStyle = col; g.beginPath();
      g.ellipse(ox + at(fx), y, rx, ry, 0, 0, 7); g.fill();
    }
  };
  if (kind === 'christmas') {
    // Geografie: Berge hinten, Holzhuetten an den Haengen,
    // Waldguertel darunter, Markt NUR im Tal (Leon 17:05).
    hills(mix('#274a72'), 640 - L * 26, 60 + L * 22, 1);
    const peaks = [[0.10, 430], [0.36, 500], [0.64, 460], [0.90, 420]];
    peaks.forEach(([fx, h], i) => obj(i, at(fx), x =>
      mountain(x, (560 - L * 50) * (0.9 + rng() * 0.2),
        (h - L * 46) * (0.9 + rng() * 0.18), mix('#2c4668'), 0.34)));
    groundBand(mix('#dcecf8'), 656 - L * 14, 'rgba(255,255,255,.8)');
    // Serpentinenwege von den Huetten hinab ins Markt-Tal
    if (L >= 1) {
      route([[0.16, 596], [0.24, 632], [0.34, 664], [0.44, 700]],
        'rgba(176,205,232,.85)', 13);
      route([[0.84, 596], [0.76, 632], [0.66, 664], [0.58, 700]],
        'rgba(176,205,232,.85)', 13);
    }
    // Holzhuetten: kleine Gruppen an beiden Haengen, Hoehe
    // folgt dem Hang (aussen hoch, zum Tal hin tiefer).
    const huts = [[0.08, 584], [0.17, 606], [0.27, 634],
      [0.73, 634], [0.83, 606], [0.92, 584]];
    huts.forEach(([fx, yB], i) => {
      if (L === 3 && i % 2) return; // nah: nur einzelne Huetten
      obj(40 + i + L * 10, at(fx + (L - 1.5) * 0.008), x =>
        chalet(x, yB - L * 6, (46 + rng() * 22) * S + 14,
          (40 + rng() * 18) * S + 12));
    });
    // Waldguertel an den Bergfuessen, Luecke am Markt-Tal
    const pines = [0.03, 0.13, 0.23, 0.33, 0.67, 0.77, 0.87, 0.97];
    pines.forEach((fx, i) => {
      if (L === 3 && i % 2) return;
      obj(80 + i + L * 10, at(fx), x =>
        pine(x, 684 - L * 8 - (i % 3) * 16, (70 + rng() * 54) * S + 24,
          mix('#174a3a'), true, rng() > 0.6));
    });
    if (L >= 2) { // Markt im Tal: Staende in einer Reihe um den Baum
      clearing(0.5, 704, 250, 20, 'rgba(240,248,255,.9)');
      obj(150, at(0.5), x =>
        pine(x, 708, 176 * S + 54, mix('#14503a'), true, true));
      const stalls = L === 2 ? [0.36, 0.43, 0.57, 0.64] : [0.39, 0.61];
      stalls.forEach((fx, i) => obj(120 + i, at(fx), x =>
        stall(x, 706, 74 * S + 26, 64 * S + 22)));
      garland(at(0.36), 636, at(0.5), 606, 30);
      garland(at(0.5), 606, at(0.64), 636, 30);
    }
  } else if (kind === 'cyber') {
    // Logischer Stadtaufbau (Leon 17:06): Skyline hinten,
    // Bloecke mit Querstrassen-Luecken, Hochbahn auf Stuetzen,
    // Avenue mit Laeden vorne, niedrige Daecher ganz vorne.
    // Keine durchgehende Turmwand, nichts schwebt frei.
    const streetY = CYBER_CITY.streetY[L];
    const avenues = CYBER_CITY.avenues;
    // Querstrassen laufen in die Tiefe (Perspektive zur Avenue)
    if (L >= 1 && L <= 2) for (const fx of avenues)
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
        const cx = ox + at(fx), topY = streetY - 86, topW = 30, botW = 104;
        const grad = g.createLinearGradient(0, topY, 0, baseY);
        grad.addColorStop(0, mix('#232a52')); grad.addColorStop(1, mix('#10122c'));
        g.fillStyle = grad; g.beginPath();
        g.moveTo(cx - topW / 2, topY); g.lineTo(cx + topW / 2, topY);
        g.lineTo(cx + botW / 2, baseY); g.lineTo(cx - botW / 2, baseY);
        g.closePath(); g.fill();
        g.strokeStyle = alpha(accent2, 0.55); g.lineWidth = 2;
        g.beginPath(); g.moveTo(cx - topW / 2, topY);
        g.lineTo(cx - botW / 2, baseY);
        g.moveTo(cx + topW / 2, topY); g.lineTo(cx + botW / 2, baseY); g.stroke();
        // Mittellinie der Querstrasse, nach hinten enger
        g.fillStyle = 'rgba(220,240,255,.65)';
        for (let i = 0; i < 5; i++) {
          const f = i / 5, y = topY + 8 + f * (baseY - topY - 16);
          g.fillRect(cx - 1.6, y, 3.2, 5 + f * 9);
        }
        // Ampeln an den Strassenecken
        if (L === 2) for (const dir of [-1, 1]) {
          const ax = cx + dir * (botW / 2 + 8);
          g.strokeStyle = '#2c3558'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(ax, streetY + 6);
          g.lineTo(ax, streetY - 44); g.stroke();
          g.fillStyle = '#141a30'; g.fillRect(ax - 4, streetY - 62, 8, 20);
          g.fillStyle = dir < 0 ? '#ff4757' : '#2ee66b';
          g.shadowColor = g.fillStyle; g.shadowBlur = 6;
          g.beginPath(); g.arc(ax, streetY - (dir < 0 ? 57 : 47), 2.6, 0, 7);
          g.fill(); g.shadowBlur = 0;
        }
      }
    // Gebaeude-Bloecke der Ebene, Fuss auf ihrer Strasse
    CYBER_CITY.blocks[L].forEach(([fx, w, h], i) =>
      obj(i, at(fx), x => hiTechTower(x - w / 2, w, h, streetY)));
    // Bruecken nur zwischen benachbarten Tuermen, auf
    // gleicher Etagenhoehe, Enden an den Fassaden
    for (const [f1, f2, y] of (CYBER_CITY.bridges[L] || []))
      obj(60 + Math.round(f1 * 100), at(f1), x =>
        skyBridge(x, y, at(f2 - f1)));
    // Hochbahn (mittlere Ebene): Trasse auf Stuetzen ueber
    // der Strasse, Stationen an den Querstrassen, ein Zug
    if (L === 1) {
      const railY = 548;
      for (let x = 30; x < BG_PERIOD; x += 180)
        for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
          g.fillStyle = mix('#1c2447');
          g.fillRect(ox + x - 5, railY + 12, 10, streetY - railY - 12);
          g.fillStyle = alpha(accent2, 0.5);
          g.fillRect(ox + x - 5, railY + 12, 2.4, streetY - railY - 12);
        }
      g.fillStyle = '#141a36'; g.fillRect(0, railY, BG_PERIOD, 12);
      g.fillStyle = alpha(accent2, 0.9); g.fillRect(0, railY, BG_PERIOD, 2.6);
      g.fillStyle = alpha(accent, 0.65); g.fillRect(0, railY + 9.4, BG_PERIOD, 2.6);
      for (const fx of avenues) // Station: Bahnsteig + Dach + Schild
        for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
          const cx = ox + at(fx);
          g.fillStyle = mix('#232c56'); g.fillRect(cx - 62, railY + 12, 124, 7);
          g.fillStyle = mix('#2c3768'); g.fillRect(cx - 66, railY - 34, 132, 6);
          g.strokeStyle = '#2c3558'; g.lineWidth = 3;
          for (const dx of [-58, 58]) { g.beginPath();
            g.moveTo(cx + dx, railY - 34); g.lineTo(cx + dx, railY + 12); g.stroke(); }
          g.fillStyle = alpha(accent, 0.9); g.shadowColor = accent;
          g.shadowBlur = 7; g.fillRect(cx - 26, railY - 27, 52, 9);
          g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.92)';
          g.fillRect(cx - 20, railY - 24.4, 40, 3.6);
        }
      // Zug auf der Trasse zwischen den Stationen
      obj(90, at(0.44), x => {
        const grad = g.createLinearGradient(x, railY - 30, x, railY);
        grad.addColorStop(0, '#3a4670'); grad.addColorStop(1, '#1a2142');
        g.fillStyle = grad; g.beginPath();
        g.moveTo(x - 120, railY); g.lineTo(x - 120, railY - 24);
        g.quadraticCurveTo(x - 120, railY - 32, x - 108, railY - 32);
        g.lineTo(x + 96, railY - 32);
        g.quadraticCurveTo(x + 122, railY - 30, x + 126, railY - 12);
        g.lineTo(x + 126, railY); g.closePath(); g.fill();
        g.fillStyle = alpha(accent2, 0.95); g.fillRect(x - 120, railY - 8, 246, 3);
        for (let i = 0; i < 9; i++) {
          g.fillStyle = i % 3 ? '#bffcff' : '#ffe9a8';
          g.fillRect(x - 108 + i * 26, railY - 26, 18, 11);
        }
        g.fillStyle = '#fff'; g.shadowColor = accent2; g.shadowBlur = 10;
        g.beginPath(); g.arc(x + 122, railY - 14, 3.4, 0, 7); g.fill();
        g.shadowBlur = 0;
      });
    }
    // Avenue-Front (nahe Ebene): Laden-Podien mit Schaufenstern
    // und Neon-Schild an jedem Block, Eingang zur Strasse
    if (L === 2) CYBER_CITY.blocks[L].forEach(([fx, w], i) =>
      obj(120 + i, at(fx), x => {
        const pw = w + 22, ph = 56, py = streetY - ph;
        const grad = g.createLinearGradient(x - pw / 2, py, x + pw / 2, py);
        grad.addColorStop(0, mix('#2a335e')); grad.addColorStop(1, mix('#161c3a'));
        g.fillStyle = grad; g.fillRect(x - pw / 2, py, pw, ph);
        const sign = i % 2 ? accent : accent2;
        g.fillStyle = alpha(sign, 0.95); g.shadowColor = sign; g.shadowBlur = 9;
        g.fillRect(x - pw / 2, py, pw, 5); g.shadowBlur = 0;
        // Schaufenster + Tuer
        for (let j = 0; j < 4; j++) {
          const wx = x - pw / 2 + 12 + j * (pw - 24) / 4;
          g.fillStyle = j === 1 ? 'rgba(20,26,48,.95)' : 'rgba(150,225,255,.8)';
          g.fillRect(wx, py + 16, (pw - 24) / 4 - 9, ph - 22);
          g.fillStyle = 'rgba(255,255,255,.35)';
          if (j !== 1) g.fillRect(wx + 3, py + 19, 5, ph - 30);
        }
        // Vertikales Neon-Schild an der Ecke
        g.fillStyle = alpha(sign, 0.28);
        g.fillRect(x + pw / 2 - 13, py - 64, 11, 64);
        g.strokeStyle = alpha(sign, 0.95); g.lineWidth = 1.8;
        g.shadowColor = sign; g.shadowBlur = 8;
        g.strokeRect(x + pw / 2 - 13, py - 64, 11, 64); g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,.92)';
        for (let j = 0; j < 4; j++) g.fillRect(x + pw / 2 - 10.4, py - 57 + j * 15, 5.6, 7);
      }));
    // Vordere Daecher: Bruestung, Klima-Geraete, Landepad
    if (L === 3) CYBER_CITY.blocks[L].forEach(([fx, w, h], i) =>
      obj(140 + i, at(fx), x => {
        const ry = streetY - h;
        g.fillStyle = mix('#39466e'); g.fillRect(x - w / 2, ry - 7, w, 9);
        g.fillStyle = alpha(i % 2 ? accent : accent2, 0.85);
        g.fillRect(x - w / 2, ry - 7, w, 2.4);
        g.fillStyle = mix('#242e52');
        g.fillRect(x - w * 0.32, ry - 30, 44, 23);
        g.fillRect(x + w * 0.08, ry - 24, 34, 17);
        g.strokeStyle = 'rgba(180,220,255,.5)'; g.lineWidth = 1.6;
        for (let j = 0; j < 3; j++) { g.beginPath();
          g.moveTo(x - w * 0.32 + 5, ry - 24 + j * 6);
          g.lineTo(x - w * 0.32 + 39, ry - 24 + j * 6); g.stroke(); }
        if (i === 0) { // Landepad auf dem mittleren Dach
          g.strokeStyle = alpha(accent2, 0.95); g.lineWidth = 2.4;
          g.shadowColor = accent2; g.shadowBlur = 8;
          g.beginPath(); g.ellipse(x + w * 0.3, ry - 12, 34, 8, 0, 0, 7);
          g.stroke(); g.shadowBlur = 0;
        }
      }));
    // Strasse: Gehweg, Fahrbahn, Spurmarkierung, Zebrastreifen
    // an den Querstrassen, Neon-Reflexe unter den Schildern
    groundBand(mix('#141233'), streetY);
    g.fillStyle = mix('#232a4e'); g.fillRect(0, streetY, BG_PERIOD, 13);
    g.fillStyle = alpha(accent2, 0.55); g.fillRect(0, streetY + 13, BG_PERIOD, 2.2);
    if (L >= 2) {
      g.fillStyle = 'rgba(220,240,255,.6)';
      for (let x = 12; x < BG_PERIOD; x += 64) g.fillRect(x, streetY + 32, 34, 4);
      for (const fx of avenues)
        for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
          for (let j = 0; j < 4; j++) {
            g.fillStyle = 'rgba(235,245,255,.72)';
            g.fillRect(ox + at(fx) - 46 + j * 24, streetY + 17, 14, 26);
          }
    }
    const r = seededRng(hashStr(key + 'refl'));
    for (let i = 0; i < 34; i++) {
      const x = r() * BG_PERIOD, y = streetY + 16 + r() * Math.max(8, baseY - streetY - 20);
      g.fillStyle = alpha(i % 2 ? accent : accent2, 0.3);
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
        g.fillRect(x + ox, y, 10 + r() * 26, 2.2);
    }
  } else if (kind === 'night') {
    hills(mix('#1c2a5e'), 656 - L * 22, 52, 3);
    // Wohnviertel links/rechts, Park + Avenue in der Mitte
    const blocks = [
      [0.05, 0.13, 0.21, 0.36, 0.64, 0.79, 0.87, 0.95],
      [0.07, 0.16, 0.25, 0.75, 0.84, 0.93],
      [0.10, 0.20, 0.80, 0.90],
      [0.12, 0.88]][L];
    blocks.forEach((fx, i) => obj(i, at(fx), x => {
        const w = (38 + rng() * 40) * S + 14;
        const h = ([280, 360, 450, 290][L]) * (0.6 + rng() * 0.55);
        const col = mix('#232c58');
        const grad = g.createLinearGradient(x, baseY - h, x + w, baseY - h);
        grad.addColorStop(0, shade(col, 0.3)); grad.addColorStop(1, shade(col, -0.4));
        g.fillStyle = grad; g.fillRect(x, baseY - h, w, h);
        g.fillStyle = shade(col, 0.4); g.fillRect(x, baseY - h, w, 5);
        if (rng() > 0.5) { g.strokeStyle = shade(col, 0.3); g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(x + w / 2, baseY - h);
          g.lineTo(x + w / 2, baseY - h - 20 - rng() * 22); g.stroke();
          g.fillStyle = '#ff4757'; g.beginPath();
          g.arc(x + w / 2, baseY - h - 22 - rng() * 20, 2.4, 0, 7); g.fill(); }
        windows(x + 2, baseY - h + 6, w - 4, h - 12, 0.52 + L * 0.12);
    }));
    groundBand(mix('#1a2148'), 672 - L * 10);
    if (L >= 2) { clearing(0.5, 700, 190, 18, mix('#1d3a2e'));
      route([[0.5, 714], [0.5, 676]], 'rgba(70,84,130,.9)', 34); }
    // Strassenlaternen
    if (L >= 2) [0.34, 0.44, 0.56, 0.66].forEach((fx, i) =>
      obj(70 + i, at(fx), x => {
        g.strokeStyle = '#2c3558'; g.lineWidth = 3.4;
        g.beginPath(); g.moveTo(x, 712); g.lineTo(x, 652); g.stroke();
        g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 14;
        g.beginPath(); g.arc(x, 648, 5, 0, 7); g.fill(); g.shadowBlur = 0;
      }));
  } else if (kind === 'jungle') {
    hills(mix('#0e4a34'), 648 - L * 24, 74 + L * 18, 4);
    // Kronendach an den Flanken, Flusslichtung in der Mitte
    const emergents = [
      [0.05, 0.16, 0.27, 0.73, 0.84, 0.95],
      [0.08, 0.20, 0.80, 0.92],
      [0.12, 0.88],
      [0.06, 0.94]][L];
    emergents.forEach((fx, i) => obj(i, at(fx), x =>
      giantTree(x, 716 - L * 8, ([300, 350, 380, 300][L]) * (0.82 + rng() * 0.34),
        mix('#177a46'))));
    // Unterholz / Farne / Blueten
    groundBand(mix('#0c3d2a'), 676 - L * 10, 'rgba(120,255,170,.35)');
    if (L >= 1) route([[0.38, 720], [0.46, 692], [0.54, 676], [0.62, 652]],
      'rgba(70,190,210,.75)', 30); // Fluss durch die Lichtung
    const nF = [14, 11, 8, 6][L];
    for (let i = 0; i < nF; i++)
      obj(50 + i, at((i % 2 ? 0.68 : 0.02) + (i / nF) * 0.3), x => {
        const yB = 714 - rng() * 26, h = (26 + rng() * 30) * S + 12;
        g.strokeStyle = mix('#1f9e5b'); g.lineWidth = 2.6; g.lineCap = 'round';
        for (let j = -3; j <= 3; j++) { g.beginPath();
          g.moveTo(x, yB);
          g.quadraticCurveTo(x + j * h * 0.16, yB - h * 0.8,
            x + j * h * 0.3, yB - h * (0.55 + Math.abs(j) * -0.06)); g.stroke(); }
        if (rng() > 0.6) { g.fillStyle = accent; g.beginPath();
          g.arc(x, yB - h * 0.7, 3.6, 0, 7); g.fill(); }
      });
    // Nebelbaender
    for (let i = 0; i < 3; i++) {
      const fy = 520 + i * 58 - L * 16;
      const fog = g.createLinearGradient(0, fy - 22, 0, fy + 22);
      fog.addColorStop(0, 'rgba(220,255,230,0)');
      fog.addColorStop(0.5, `rgba(220,255,230,${0.1 + L * 0.04})`);
      fog.addColorStop(1, 'rgba(220,255,230,0)');
      g.fillStyle = fog; g.fillRect(0, fy - 22, BG_PERIOD, 44);
    }
  } else if (kind === 'meadow') {
    // Grasland-Tal: Weiden, Bauernhof, Zaune (Leon)
    hills(mix('#57b56e'), 612 - L * 30, 66 + L * 16, 5);
    hills(mix('#3f9e57'), 664 - L * 18, 44, 6);
    groundBand(mix('#4caf50'), 680 - L * 10, 'rgba(220,255,180,.4)');
    if (L === 1) obj(10, at(0.24), x => barn(x, 668, 104, 74));
    if (L === 2) obj(11, at(0.24), x => barn(x, 700, 128, 92));
    if (L >= 1) { // Farmhaus + Windmuehle (Fluegel animiert)
      obj(12, at(L === 1 ? 0.38 : 0.40), x => {
        const yB = 664 + L * 14, w = 74 * S + 20, h = 54 * S + 16;
        g.fillStyle = '#fff4e0'; g.fillRect(x - w / 2, yB - h, w, h);
        g.fillStyle = '#8a4a2e'; g.beginPath();
        g.moveTo(x - w * 0.62, yB - h); g.lineTo(x, yB - h * 1.5);
        g.lineTo(x + w * 0.62, yB - h); g.closePath(); g.fill();
        g.fillStyle = '#7ec8e8';
        for (const fx of [-0.3, 0.18]) g.fillRect(x + fx * w, yB - h * 0.72, 13, 15);
        g.fillStyle = '#6b4028'; g.fillRect(x - 8, yB - h * 0.44, 16, h * 0.44);
      });
    }
    // Heckenreihe als Weidengrenze rechts, Hofzone links frei
    const hedge = [[0.55, 0.68, 0.82, 0.95], [0.58, 0.74, 0.90],
      [0.62, 0.86], [0.94]][L];
    hedge.forEach((fx, i) => obj(30 + i, at(fx), x =>
      roundTree(x, 700 - L * 8 - (i % 2) * 22, (64 + rng() * 48) * S + 24,
        mix('#2e9e4f'))));
    if (L >= 2) route([[0.30, 712], [0.46, 700], [0.64, 706], [0.84, 700]],
      'rgba(196,164,110,.8)', 14); // Feldweg Hof -> Weide
    if (L >= 2) fenceRow(706 - (L - 2) * 8);
    // Heuballen + Sonnenblumen + Blumenwiese
    const nB = [0, 2, 3, 2][L];
    for (let i = 0; i < nB; i++)
      obj(60 + i, at(0.66 + i * 0.13), x => {
        const yB = 706 - rng() * 18, r = 15 * S + 7;
        const grad = g.createRadialGradient(x - r * 0.3, yB - r * 1.3, 3, x, yB - r, r);
        grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#c9922e');
        g.fillStyle = grad; g.beginPath(); g.arc(x, yB - r, r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(150,105,30,.6)'; g.lineWidth = 2;
        for (const rr of [0.35, 0.62, 0.88]) { g.beginPath();
          g.arc(x, yB - r, r * rr, 0, 7); g.stroke(); }
      });
    const r = seededRng(hashStr(key + 'fl'));
    for (let i = 0; i < 42; i++) {
      const x = r() * BG_PERIOD, y = 668 - L * 8 + r() * 48;
      g.fillStyle = LIGHTS[i % LIGHTS.length];
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
        g.beginPath(); g.arc(x + ox, y, 2.2, 0, 7); g.fill();
      }
    }
  } else if (kind === 'ice') {
    hills(mix('#7cc4e8'), 636 - L * 26, 62 + L * 18, 7);
    [[0.12, 400], [0.38, 340], [0.66, 380], [0.90, 330]].forEach(([fx, h], i) => {
      if (L === 3 && i % 2) return;
      obj(i, at(fx), x => mountain(x, 520 - L * 44,
        (h - L * 34) * (0.9 + rng() * 0.18), mix('#4a94c4'), 0.5));
    });
    groundBand(mix('#e8f6ff'), 664 - L * 12, 'rgba(255,255,255,.9)');
    // Kiefern nur an den Bergfuessen, See in der Mitte offen
    [0.04, 0.13, 0.22, 0.78, 0.87, 0.96].forEach((fx, i) => {
      if (L === 3 && i % 2) return;
      obj(40 + i + L * 8, at(fx), x =>
        pine(x, 688 - L * 8 - (i % 3) * 18, (62 + rng() * 50) * S + 24,
          mix('#1c5a6e'), true, false));
    });
    if (L >= 2) clearing(0.5, 706, 270, 17, 'rgba(190,228,250,.95)');
    if (L >= 1) [0.66, 0.74, 0.82].forEach((fx, i) => // Iglu-Dorf am Ufer
      obj(70 + i, at(fx), x => {
        const yB = 700 - L * 4, w = 56 * S + 20;
        const grad = g.createRadialGradient(x - w * 0.2, yB - w * 0.5, 4, x, yB, w * 0.62);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#b8d8ee');
        g.fillStyle = grad; g.beginPath();
        g.arc(x, yB, w / 2, Math.PI, 0); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(130,170,205,.65)'; g.lineWidth = 1.8;
        for (const rr of [0.36, 0.68]) { g.beginPath();
          g.arc(x, yB, w / 2 * rr, Math.PI, 0); g.stroke(); }
        g.fillStyle = '#3a5a78'; g.beginPath();
        g.arc(x, yB, w * 0.16, Math.PI, 0); g.closePath(); g.fill();
        g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 9;
        g.beginPath(); g.arc(x, yB - w * 0.1, 3.6, 0, 7); g.fill(); g.shadowBlur = 0;
      }));
    // Eisspitzen
    const nI = [6, 5, 4, 3][L];
    for (let i = 0; i < nI; i++)
      obj(90 + i, at(0.30 + i * 0.09), x =>
        crystalCluster(x, 712 - (i % 2) * 12, (44 + rng() * 44) * S + 18, mix('#a8dcf5')));
  } else if (kind === 'desert') {
    // Duenen-Schichten + Pyramiden + Oase
    hills(mix('#e8b06a'), 628 - L * 28, 54 + L * 14, 8);
    hills(mix('#d99a4e'), 672 - L * 16, 40, 9);
    if (L <= 2) [0.16, 0.34].forEach((fx, i) => // Pyramiden fern links
      obj(10 + i, at(fx), x => {
        const w = (190 - L * 26) * (0.85 + rng() * 0.3), h = w * 0.62;
        const yB = 664 - L * 16;
        const grad = g.createLinearGradient(x - w / 2, yB - h, x + w / 2, yB);
        grad.addColorStop(0, shade(mix('#d8a860'), 0.34));
        grad.addColorStop(0.52, mix('#d8a860'));
        grad.addColorStop(1, shade(mix('#d8a860'), -0.34));
        g.fillStyle = grad; g.beginPath();
        g.moveTo(x - w / 2, yB); g.lineTo(x, yB - h); g.lineTo(x + w / 2, yB);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,240,200,.28)'; g.beginPath();
        g.moveTo(x, yB - h); g.lineTo(x + w / 2, yB); g.lineTo(x + w * 0.1, yB);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(140,95,40,.4)'; g.lineWidth = 1.6;
        for (let j = 1; j < 6; j++) { g.beginPath();
          g.moveTo(x - w / 2 * (1 - j / 6), yB - h * j / 6);
          g.lineTo(x + w / 2 * (1 - j / 6), yB - h * j / 6); g.stroke(); }
      }));
    groundBand(mix('#eec27a'), 686 - L * 10, 'rgba(255,240,200,.55)');
    if (L >= 1) obj(20, at(0.72), x => { // Oase im Tal rechts
      const yB = 700 - L * 4;
      const grad = g.createRadialGradient(x, yB - 6, 4, x, yB, 86);
      grad.addColorStop(0, '#7ee8e0'); grad.addColorStop(1, '#1f9eaa');
      g.fillStyle = grad; g.beginPath();
      g.ellipse(x, yB, 84, 15, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x, yB - 2, 58, 9, 0, 0.2, 2.6); g.stroke();
    });
    // Palmen NUR an der Oase, Rest ist leere Wueste
    [0.63, 0.69, 0.76, 0.82].forEach((fx, i) => {
      if (L === 0 && i % 2) return;
      obj(40 + i + L * 6, at(fx), x =>
        palm(x, 706 - L * 6 - (i % 2) * 14, (84 + rng() * 48) * S + 28, mix('#1f9e5b')));
    });
    if (L >= 2) route([[0.08, 712], [0.30, 700], [0.52, 708], [0.68, 702]],
      'rgba(214,178,116,.85)', 15); // Karawanenweg
    // Kakteen + Felsen
    [0.08, 0.22, 0.46, 0.92].forEach((fx, i) =>
      obj(70 + i, at(fx), x => {
        const yB = 712 - rng() * 16, h = (34 + rng() * 30) * S + 14;
        g.strokeStyle = mix('#2e8a4f'); g.lineCap = 'round'; g.lineWidth = 9;
        g.beginPath(); g.moveTo(x, yB); g.lineTo(x, yB - h); g.stroke();
        g.lineWidth = 7;
        g.beginPath(); g.moveTo(x, yB - h * 0.55);
        g.quadraticCurveTo(x - 15, yB - h * 0.55, x - 15, yB - h * 0.82); g.stroke();
        g.beginPath(); g.moveTo(x, yB - h * 0.4);
        g.quadraticCurveTo(x + 15, yB - h * 0.4, x + 15, yB - h * 0.68); g.stroke();
        g.fillStyle = accent; g.beginPath(); g.arc(x, yB - h - 3, 3.6, 0, 7); g.fill();
      }));
  } else if (kind === 'beach') {
    // Meer + Strand + Palmen + Leuchtturm
    const sea = g.createLinearGradient(0, 470 - L * 30, 0, 690);
    sea.addColorStop(0, mix('#37c8e8')); sea.addColorStop(1, mix('#1478b8'));
    g.fillStyle = sea; g.fillRect(0, 470 - L * 30, BG_PERIOD, 250);
    const r = seededRng(hashStr(key + 'wave'));
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2.2;
    for (let i = 0; i < 26; i++) {
      const x = r() * BG_PERIOD, y = 492 - L * 30 + r() * 150, w = 22 + r() * 44;
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) { g.beginPath();
        g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - 4, x + ox + w, y);
        g.stroke(); }
    }
    hills(mix('#2ea87a'), 540 - L * 26, 46, 10); // gruene Insel fern
    groundBand(mix('#f7dc9a'), 668 - L * 10, 'rgba(255,255,255,.6)');
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath(); g.ellipse(BG_PERIOD / 2, 670 - L * 10, BG_PERIOD * 0.62, 9, 0, 0, 7);
    g.fill();
    if (L === 1) obj(10, at(0.88), x => { // Leuchtturm auf Landzunge
      const yB = 656, h = 190;
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#e83e4f' : '#fff4e0';
        const w = 34 - i * 2.4;
        g.fillRect(x - w / 2, yB - (i + 1) * h / 6, w, h / 6);
      }
      g.fillStyle = '#2b3547'; g.fillRect(x - 13, yB - h - 22, 26, 22);
      g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 16;
      g.beginPath(); g.arc(x, yB - h - 11, 7, 0, 7); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#2b3547'; g.beginPath();
      g.moveTo(x - 16, yB - h - 22); g.lineTo(x, yB - h - 42);
      g.lineTo(x + 16, yB - h - 22); g.closePath(); g.fill();
    });
    // Palmenhain links, offene Bucht rechts
    [0.05, 0.13, 0.21, 0.30].forEach((fx, i) => {
      if (L === 3 && i % 2) return;
      obj(40 + i + L * 6, at(fx), x =>
        palm(x, 708 - L * 6 - (i % 2) * 16, (94 + rng() * 58) * S + 30, mix('#1fa84f')));
    });
    if (L >= 2) [0.44, 0.52, 0.60].forEach((fx, i) => // Schirm-Gruppe
      obj(70 + i, at(fx), x => {
        const yB = 708 - rng() * 14;
        g.strokeStyle = '#8a6238'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, yB); g.lineTo(x + 5, yB - 44); g.stroke();
        for (let j = 0; j < 6; j++) {
          g.fillStyle = j % 2 ? '#fff4e0' : LIGHTS[i % LIGHTS.length];
          g.beginPath(); g.moveTo(x + 5, yB - 52);
          g.arc(x + 5, yB - 44, 40, Math.PI + j * Math.PI / 6,
            Math.PI + (j + 1) * Math.PI / 6);
          g.closePath(); g.fill();
        }
      }));
  } else if (kind === 'volcano') {
    hills(mix('#3a1e2e'), 648 - L * 24, 58 + L * 14, 11);
    obj(5, at(0.42), x => { // EIN Vulkan, feste Position je Ebene
      const w = 460 - L * 34, h = (340 - L * 28) * (0.92 + rng() * 0.16);
      const yB = 692 - L * 8, y = yB - h;
      const grad = g.createLinearGradient(x - w / 2, y, x + w / 2, yB);
      grad.addColorStop(0, shade(mix('#4a2a34'), 0.28));
      grad.addColorStop(1, shade(mix('#4a2a34'), -0.42));
      g.fillStyle = grad; g.beginPath();
      g.moveTo(x - w / 2, yB); g.lineTo(x - w * 0.14, y + 12);
      g.lineTo(x + w * 0.14, y + 12); g.lineTo(x + w / 2, yB);
      g.closePath(); g.fill();
      // Lava-See im Krater + Fluesse
      g.fillStyle = '#ffb03a'; g.shadowColor = '#ff7a1e'; g.shadowBlur = 22;
      g.beginPath(); g.ellipse(x, y + 12, w * 0.14, 9, 0, 0, 7); g.fill();
      g.shadowBlur = 0;
      for (const dir of [-1, 0.25, 1]) {
        g.strokeStyle = '#ff7a1e'; g.lineWidth = 4.2 - Math.abs(dir) * 1.4;
        g.shadowColor = '#ff5a1e'; g.shadowBlur = 12; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x + dir * w * 0.05, y + 16);
        g.quadraticCurveTo(x + dir * w * 0.2, y + h * 0.45,
          x + dir * w * 0.38, yB - 6);
        g.stroke(); g.shadowBlur = 0;
        g.strokeStyle = '#ffd23e'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + dir * w * 0.05, y + 16);
        g.quadraticCurveTo(x + dir * w * 0.2, y + h * 0.45,
          x + dir * w * 0.38, yB - 6); g.stroke();
      }
      // Rauchwolke
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `rgba(52,44,58,${0.5 - i * 0.05})`;
        g.beginPath();
        g.arc(x + i * 17 - 10, y - 18 - i * 17, 17 + i * 6, 0, 7); g.fill();
      }
    });
    [0.10, 0.82].forEach((fx, i) => obj(20 + i, at(fx), x =>
      mountain(x, 380 - L * 30, (280 - L * 28) * (0.85 + rng() * 0.25),
        mix('#40222e'), 0)));
    groundBand(mix('#331a20'), 678 - L * 10, 'rgba(255,140,60,.5)');
    // Lava-Spalten im Boden
    const r = seededRng(hashStr(key + 'lava'));
    g.strokeStyle = '#ff7a1e'; g.shadowColor = '#ff5a1e'; g.shadowBlur = 8;
    for (let i = 0; i < 9; i++) {
      const x = r() * BG_PERIOD, y = 686 - L * 8 + r() * 28;
      g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + 26 + r() * 40, y + (r() - 0.5) * 8); g.stroke();
    }
    g.shadowBlur = 0;
    const nP = [5, 4, 3, 2][L];
    for (let i = 0; i < nP; i++)
      obj(50 + i, at((i % 2 ? 0.78 : 0.04) + i * 0.045), x =>
        pine(x, 708 - (i % 2) * 14, (52 + rng() * 44) * S + 20, mix('#241820'), false, false));
  } else if (kind === 'castle' || kind === 'fortress' || kind === 'ghost') {
    const ghost = kind === 'ghost';
    hills(mix(ghost ? '#241a45' : '#38224a'), 640 - L * 24, 60 + L * 14, 12);
    // Burg nur fern/mitte; nah = Dorf/Wald/Friedhof davor,
    // sonst stapeln sich 4 Mauern zu einer Turmwand.
    if (L <= 1) {
    // Burgmauer durchgehend
    const wallY = 612 - L * 26, wallH = 108 + L * 10;
    const wallCol = mix(ghost ? '#3a3260' : '#5e4a6e');
    const wg = g.createLinearGradient(0, wallY, 0, baseY);
    wg.addColorStop(0, shade(wallCol, 0.24)); wg.addColorStop(1, shade(wallCol, -0.36));
    g.fillStyle = wg; g.fillRect(0, wallY, BG_PERIOD, baseY - wallY);
    g.fillStyle = shade(wallCol, 0.3);
    for (let x = 0; x < BG_PERIOD; x += 26) g.fillRect(x, wallY - 13, 15, 14);
    g.strokeStyle = 'rgba(0,0,10,.3)'; g.lineWidth = 1.4;
    for (let j = 1; j < 6; j++) { g.beginPath();
      g.moveTo(0, wallY + j * wallH / 6); g.lineTo(BG_PERIOD, wallY + j * wallH / 6);
      g.stroke(); }
    // Torbogen + Fackeln
    obj(8, BG_PERIOD * 0.5, x => {
      g.fillStyle = '#160f26'; g.beginPath();
      g.moveTo(x - 34, baseY); g.lineTo(x - 34, wallY + 52);
      g.quadraticCurveTo(x, wallY + 8, x + 34, wallY + 52);
      g.lineTo(x + 34, baseY); g.closePath(); g.fill();
      g.strokeStyle = shade(wallCol, 0.42); g.lineWidth = 4; g.stroke();
      g.strokeStyle = 'rgba(200,180,230,.4)'; g.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { g.beginPath();
        g.moveTo(x + i * 13, wallY + 34 + Math.abs(i) * 7);
        g.lineTo(x + i * 13, baseY); g.stroke(); }
    });
    // Tuerme als Burg-Silhouette mit Abstaenden, Tor Mitte
    const towers = [[0.08, 0.24, 0.40, 0.60, 0.76, 0.92],
      [0.14, 0.32, 0.68, 0.86], [0.20, 0.80], [0.10, 0.90]][L];
    towers.forEach((fx, i) => obj(i, at(fx), x =>
        castleTower(x - 30, (48 + rng() * 26) * S + 16,
          ([330, 410, 490, 320][L]) * (0.66 + rng() * 0.5),
          wallCol, ghost ? '#241a3d' : (kind === 'fortress' ? '#6e2434' : '#5a2e4e'))));
    }
    if (ghost) { // Spukhaus + tote Baeume + Grabsteine
      if (L >= 1) obj(30, at(0.22), x => {
        const yB = 706, w = 118 * S + 30, h = 128 * S + 36;
        g.fillStyle = mix('#2c2450'); g.fillRect(x - w / 2, yB - h, w, h);
        g.fillStyle = '#1a1438'; g.beginPath();
        g.moveTo(x - w * 0.62, yB - h); g.lineTo(x - w * 0.2, yB - h * 1.42);
        g.lineTo(x + w * 0.1, yB - h * 1.3); g.lineTo(x + w * 0.62, yB - h);
        g.closePath(); g.fill();
        castleTower(x + w * 0.42, 40 * S + 14, h * 1.5, mix('#2c2450'), '#1a1438');
        for (let i = 0; i < 6; i++) {
          g.fillStyle = i % 3 ? '#ffd98a' : '#5eeaff';
          g.shadowColor = g.fillStyle; g.shadowBlur = 9;
          g.fillRect(x - w * 0.38 + (i % 3) * w * 0.3,
            yB - h * (0.78 - Math.floor(i / 3) * 0.4), 11, 16);
          g.shadowBlur = 0;
        }
        g.fillStyle = '#120c2a'; g.fillRect(x - 11, yB - h * 0.36, 22, h * 0.36);
      });
      const nD = [6, 5, 4, 3][L];
      for (let i = 0; i < nD; i++)
        obj(50 + i, at(0.42 + i * 0.10), x => {
          const yB = 712 - rng() * 18, h = (70 + rng() * 70) * S + 26;
          g.strokeStyle = '#17102e'; g.lineCap = 'round';
          const branch = (bx, by, ang, len, wdt, dep) => {
            if (dep <= 0 || len < 7) return;
            const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
            g.lineWidth = wdt; g.beginPath(); g.moveTo(bx, by); g.lineTo(ex, ey); g.stroke();
            branch(ex, ey, ang - 0.42 - rng() * 0.2, len * 0.72, wdt * 0.68, dep - 1);
            branch(ex, ey, ang + 0.36 + rng() * 0.2, len * 0.74, wdt * 0.68, dep - 1);
          };
          branch(x, yB, -Math.PI / 2, h * 0.52, 8, 4);
        });
      if (L >= 2) for (let i = 0; i < 6; i++) // Friedhof rechts
        obj(80 + i, at(0.68 + i * 0.05), x => {
          const yB = 714 - rng() * 12, w = 17 + rng() * 9, h = 24 + rng() * 16;
          g.fillStyle = mix('#6e6a8a'); g.beginPath();
          g.moveTo(x - w / 2, yB); g.lineTo(x - w / 2, yB - h + w / 2);
          g.arc(x, yB - h + w / 2, w / 2, Math.PI, 0);
          g.lineTo(x + w / 2, yB); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(20,16,40,.6)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(x, yB - h + 7); g.lineTo(x, yB - h + 19);
          g.moveTo(x - 5, yB - h + 12); g.lineTo(x + 5, yB - h + 12); g.stroke();
        });
    } else {
      // Waldflanke links, Dorf rechts, Torweg in der Mitte frei
      [0.05, 0.14, 0.23].forEach((fx, i) => {
        if (L === 3 && i === 1) return;
        obj(50 + i + L * 4, at(fx), x =>
          pine(x, 710 - (i % 2) * 16, (60 + rng() * 48) * S + 22, mix('#2a1e3d'), false, false));
      });
      if (L >= 2) [0.68, 0.78, 0.88].forEach((fx, i) => // Dorf vor der Mauer
        obj(80 + i, at(fx), x => {
          const yB = 712, w = 52 * S + 18, h = 42 * S + 14;
          g.fillStyle = mix('#8a6a52'); g.fillRect(x - w / 2, yB - h, w, h);
          g.fillStyle = '#5a2e3a'; g.beginPath();
          g.moveTo(x - w * 0.62, yB - h); g.lineTo(x, yB - h * 1.55);
          g.lineTo(x + w * 0.62, yB - h); g.closePath(); g.fill();
          g.fillStyle = '#ffd98a'; g.shadowColor = '#ffb85e'; g.shadowBlur = 8;
          g.fillRect(x - w * 0.3, yB - h * 0.66, 10, 12);
          g.fillRect(x + w * 0.14, yB - h * 0.66, 10, 12); g.shadowBlur = 0;
        }));
    }
    groundBand(mix(ghost ? '#1d1638' : '#2c1e3d'), 692 - L * 8);
  } else if (kind === 'crystal' || kind === 'underground') {
    // Hoehle/Untergrund: Felsdecke, Stalaktiten, Kristalle, See
    const cave = map.name === 'Höhle';
    hills(mix(cave ? '#0e2e3a' : '#1c2450'), 656 - L * 22, 56, 13);
    // Decke mit Stalaktiten (oben, vollstaendig in der Kachel)
    const ceilCol = mix(cave ? '#123a48' : '#232c5e');
    const cg = g.createLinearGradient(0, 160, 0, 330 - L * 20);
    cg.addColorStop(0, shade(ceilCol, -0.34)); cg.addColorStop(1, ceilCol);
    g.fillStyle = cg; g.beginPath(); g.moveTo(0, 160); g.lineTo(BG_PERIOD, 160);
    for (let x = BG_PERIOD; x >= 0; x -= 16) {
      const y = 238 - L * 16 + Math.abs(Math.sin(x / BG_PERIOD * 6.283 * 7)) * 52
        + Math.sin(x / BG_PERIOD * 6.283 * 13) * 18;
      g.lineTo(x, y);
    }
    g.closePath(); g.fill();
    const nS = [10, 8, 7, 5][L];
    for (let i = 0; i < nS; i++)
      obj(10 + i, (i + rng()) * BG_PERIOD / nS, x => {
        const y0 = 236 - L * 14 + rng() * 30, len = (52 + rng() * 96) * S + 22;
        const w = 13 + rng() * 13;
        const grad = g.createLinearGradient(x - w, y0, x + w, y0 + len);
        grad.addColorStop(0, shade(ceilCol, 0.3)); grad.addColorStop(1, shade(ceilCol, -0.3));
        g.fillStyle = grad; g.beginPath();
        g.moveTo(x - w, y0); g.lineTo(x, y0 + len); g.lineTo(x + w, y0);
        g.closePath(); g.fill();
        if (rng() > 0.55) crystalCluster(x, y0 + len * 0.34, 30 * S + 12, mix(accent));
      });
    const nC = [7, 6, 5, 3][L];
    for (let i = 0; i < nC; i++)
      obj(40 + i, at((i % 2 ? 0.66 : 0.04) + Math.floor(i / 2) * 0.09), x =>
        crystalCluster(x, 714 - L * 6 - rng() * 30,
          ([150, 200, 260, 190][L]) * (0.55 + rng() * 0.6),
          mix(i % 3 ? accent : accent2)));
    // Unterirdischer See mit Reflexen
    const lake = g.createLinearGradient(0, 676 - L * 10, 0, baseY);
    lake.addColorStop(0, alpha(accent, 0.4)); lake.addColorStop(1, 'rgba(6,10,30,.92)');
    g.fillStyle = lake; g.fillRect(0, 676 - L * 10, BG_PERIOD, baseY - 676 + L * 10);
    const r = seededRng(hashStr(key + 'lk'));
    for (let i = 0; i < 34; i++) {
      const x = r() * BG_PERIOD, y = 682 - L * 10 + r() * 34;
      g.fillStyle = alpha(i % 3 ? accent : accent2, 0.4);
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
        g.fillRect(x + ox, y, 10 + r() * 26, 2);
    }
    // Felsnadeln / Pilze am Ufer
    [0.30, 0.38, 0.62, 0.70].forEach((fx, i) => // Pilze am Seeufer
      obj(80 + i, at(fx), x =>
        mushroom(x, 706 - (i % 2) * 10, (42 + rng() * 36) * S + 16, mix(accent))));
  } else if (kind === 'portal') {
    hills(mix('#14734f'), 626 - L * 28, 62 + L * 14, 14);
    // Portal-Ringe (statisch, Rotation im Life-Layer)
    const rings = [0.5]; // ein Platz, ein Ring
    rings.forEach((fx, i) => obj(10 + i, at(fx), x => {
        const cy = 478 - L * 24 - rng() * 40, r = (52 + rng() * 26) * S + 20;
        const grad = g.createRadialGradient(x, cy, r * 0.2, x, cy, r);
        grad.addColorStop(0, alpha(accent2, 0.34));
        grad.addColorStop(0.78, alpha(accent, 0.14));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
        g.strokeStyle = accent2; g.lineWidth = 6; g.shadowColor = accent2;
        g.shadowBlur = 14; g.beginPath(); g.arc(x, cy, r * 0.86, 0, 7); g.stroke();
        g.strokeStyle = accent; g.lineWidth = 3.4; g.shadowColor = accent;
        g.beginPath(); g.arc(x, cy, r * 0.7, 0, 7); g.stroke(); g.shadowBlur = 0;
        // Runen-Punkte auf dem Ring
        g.fillStyle = '#fff';
        for (let j = 0; j < 10; j++) { const a = j / 10 * 6.28;
          g.beginPath(); g.arc(x + Math.cos(a) * r * 0.86,
            cy + Math.sin(a) * r * 0.86, 3, 0, 7); g.fill(); }
        // Sockel-Saeulen
        g.fillStyle = mix('#3a5a6e');
        g.fillRect(x - r * 0.86 - 6, cy + r * 0.4, 12, 700 - cy - r * 0.4);
        g.fillRect(x + r * 0.86 - 6, cy + r * 0.4, 12, 700 - cy - r * 0.4);
      }));
    const nT = [6, 5, 4, 3][L];
    for (let i = 0; i < nT; i++)
      obj(40 + i, at((i % 2 ? 0.70 : 0.05) + Math.floor(i / 2) * 0.10), x =>
        rng() > 0.45 ? roundTree(x, 704 - rng() * 36, (84 + rng() * 76) * S + 28,
            mix('#1f9e6e'))
          : crystalCluster(x, 710 - rng() * 22, (66 + rng() * 70) * S + 24,
            mix(accent2)));
    groundBand(mix('#2e9e5b'), 682 - L * 10, 'rgba(220,255,190,.4)');
    if (L >= 2) { clearing(0.5, 706, 210, 18, 'rgba(226,246,214,.85)');
      route([[0.5, 720], [0.5, 690]], 'rgba(196,220,180,.9)', 30); }
  } else if (kind === 'sky') {
    // Schwebende Inseln, vollstaendig in der Kachel (Leon)
    // Inseln in Hoehenstufen mit Himmel dazwischen
    const isles = [[0.12, 380], [0.34, 500], [0.58, 350], [0.82, 490], [0.95, 400]];
    isles.forEach(([fx, y], i) => {
      if (L >= 2 && i % 2) return;
      obj(i + L * 6, at(fx + (L - 1) * 0.02), x =>
        island(x, (150 + rng() * 70) * S + 44, y - L * 18, mix('#6fa8d8')));
    });
    // Wolkenmeer unten
    for (let i = 0; i < 8; i++)
      obj(40 + i, at(i / 8 + 0.04), x => {
        const y = 668 - L * 12 + rng() * 34, r = (44 + rng() * 40) * S + 20;
        const grad = g.createRadialGradient(x - r * 0.3, y - r * 0.4, 4, x, y, r);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#b9d4ee');
        g.fillStyle = grad; g.beginPath();
        g.ellipse(x, y, r, r * 0.42, 0, 0, 7); g.fill();
      });
    groundBand(mix('#dcefff'), 700 - L * 8);
  } else if (kind === 'mushroom') {
    hills(mix('#2e7a4a'), 634 - L * 26, 60 + L * 14, 15);
    const nM = [6, 5, 4, 3][L]; // Hain links, Dorf rechts
    for (let i = 0; i < nM; i++)
      obj(i, at(0.06 + i * 0.085 + (L % 2) * 0.03), x =>
        mushroom(x, 712 - L * 6 - rng() * 30,
          ([140, 190, 250, 200][L]) * (0.55 + rng() * 0.55),
          mix(['#e83e4f', '#8a4fd8', '#1fbfa8', '#ff8a3d'][i % 4])));
    [0.62, 0.74, 0.86, 0.96].forEach((fx, i) => {
      if (L === 3 && i % 2) return;
      obj(40 + i + L * 5, at(fx), x =>
        roundTree(x, 706 - (i % 2) * 18, (80 + rng() * 50) * S + 26, mix('#2e9e5b')));
    });
    if (L >= 2) route([[0.10, 714], [0.34, 702], [0.58, 710], [0.84, 702]],
      'rgba(210,190,150,.75)', 13);
    groundBand(mix('#2f8a4a'), 684 - L * 10, 'rgba(255,240,180,.4)');
    // Leuchtende Sporen-Baelle am Boden
    const r = seededRng(hashStr(key + 'spore'));
    for (let i = 0; i < 24; i++) {
      const x = r() * BG_PERIOD, y = 678 - L * 8 + r() * 38;
      g.fillStyle = alpha(accent2, 0.75); g.shadowColor = accent2; g.shadowBlur = 7;
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD]) {
        g.beginPath(); g.arc(x + ox, y, 2.2, 0, 7); g.fill();
      }
      g.shadowBlur = 0;
    }
  } else { // Fallback: Huegel + Baeume
    hills(mix(theme.hillDark || '#334155'), 640 - L * 24, 60, 16);
    groundBand(mix(theme.hill || '#475569'), 680 - L * 10);
    for (let i = 0; i < 8; i++)
      obj(i, at(0.08 + i * 0.2), x =>
        roundTree(x, 706 - rng() * 30, 110 * S + 30, mix('#2e7a4a')));
  }
  // Boden-Nebel / Lichtband unten (Tiefe, verdeckt nichts)
  const fog = g.createLinearGradient(0, 590, 0, 720);
  fog.addColorStop(0, 'rgba(255,255,255,0)');
  fog.addColorStop(1, alpha(theme.skyBottom || '#94a3b8', 0.08 + layer * 0.04));
  g.fillStyle = fog; g.fillRect(0, 590, BG_PERIOD, 130);
  // Bodenabschluss (Leon): deckende, zusammenhaengende
  // Struktur passend zur Map bis ganz unten. Alle Objekte
  // stehen vollstaendig auf/ueber dieser Kante, keine
  // abgeschnittenen Texturen am unteren Rand.
  {
    const mat = terrainMaterial(theme);
    const apronCol = mat === 'snow' ? mix('#cfe4f7')
      : mat === 'sand' ? mix('#d9b06a')
      : mat === 'earth' ? mix(theme.hill || '#3f7a34')
      : mix(theme.ground || theme.hillDark || '#334155');
    const ag = g.createLinearGradient(0, BG_SCENE_H, 0, BG_LAYER_H);
    ag.addColorStop(0, shade(apronCol, 0.22));
    ag.addColorStop(1, shade(apronCol, -0.4));
    g.fillStyle = ag;
    g.fillRect(0, BG_SCENE_H, BG_PERIOD, BG_APRON_H);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(0, BG_SCENE_H, BG_PERIOD, 2);
    // Durchgehende Struktur-Linien (nahtlos ueber Periode)
    g.strokeStyle = mat === 'tech' || mat === 'rock'
      ? alpha(accent, 0.75) : 'rgba(20,26,18,.35)';
    g.lineWidth = mat === 'tech' ? 2.2 : 2.6;
    for (const off of [10, 19]) {
      g.beginPath();
      for (let x = 0; x <= BG_PERIOD; x += 16) {
        const yy = BG_SCENE_H + off +
          Math.sin(x / BG_PERIOD * 6.283 * 3 + off) * 1.7;
        x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
      }
      g.stroke();
    }
    const sr2 = seededRng(hashStr(key + 'apron'));
    g.fillStyle = mat === 'snow' ? 'rgba(255,255,255,.9)'
      : 'rgba(255,255,255,.18)';
    for (let i = 0; i < 70; i++) {
      const x = sr2() * BG_PERIOD;
      const y = BG_SCENE_H + 4 + sr2() * (BG_APRON_H - 7);
      for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
        g.fillRect(x + ox, y, 2.4, 1.7);
    }
  }
  layerCache.set(key, c);
  return c;
}

// ---------- Animiertes Leben ----------
const CROWD_COLS = ['#e83e4f','#2e7de8','#f2b705','#2eb85c','#9b4fd8',
  '#ff8a3d','#1fbfa8','#f2f2f2','#3a4a6e','#c92a6e'];
function tinyPersonPaint(ctx, x, y, s, col, jig, armUp = false) {
  const bob = Math.abs(Math.sin(jig)) * 2.2 * s;
  const sway = Math.sin(jig) * 1.6 * s;
  ctx.fillStyle = 'rgba(0,0,20,.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 4.4 * s, 1.6 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#23202e'; ctx.lineWidth = 2 * s; ctx.lineCap = 'round';
  const leg = Math.sin(jig * 1.7) * 3 * s;
  ctx.beginPath();
  ctx.moveTo(x + sway * 0.4, y - 7 * s - bob); ctx.lineTo(x + leg, y);
  ctx.moveTo(x + sway * 0.4, y - 7 * s - bob); ctx.lineTo(x - leg, y); ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - 3.4 * s + sway, y - 7 * s - bob);
  ctx.lineTo(x - 2.8 * s + sway, y - 14 * s - bob);
  ctx.lineTo(x + 2.8 * s + sway, y - 14 * s - bob);
  ctx.lineTo(x + 3.4 * s + sway, y - 7 * s - bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 2 * s;
  ctx.beginPath();
  if (armUp) {
    ctx.moveTo(x + sway, y - 13 * s - bob);
    ctx.lineTo(x - 6 * s + sway, y - 19 * s - bob);
    ctx.moveTo(x + sway, y - 13 * s - bob);
    ctx.lineTo(x + 6 * s + sway, y - 19 * s - bob);
  } else {
    ctx.moveTo(x + sway, y - 13 * s - bob);
    ctx.lineTo(x - 5 * s + sway + leg * 0.5, y - 8 * s - bob);
    ctx.moveTo(x + sway, y - 13 * s - bob);
    ctx.lineTo(x + 5 * s + sway - leg * 0.5, y - 8 * s - bob);
  }
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x + sway, y - 17 * s - bob, 3.1 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a1e';
  ctx.beginPath(); ctx.arc(x + sway, y - 18.2 * s - bob, 3.1 * s, Math.PI, 0); ctx.fill();
}
// Crowd: ganz viele kleine Menschen auf einem Fleck, Jiggle (Leon)
function drawCrowdPaint(ctx, cx, cy, w, h, count, t, seed, s = 1) {
  const rng = seededRng(seed);
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * 6.28, d = Math.sqrt(rng());
    pts.push({ x: Math.cos(a) * d * w / 2, y: Math.sin(a) * d * h / 2,
      col: CROWD_COLS[i % CROWD_COLS.length], ph: rng() * 6.28,
      sp: 5.2 + rng() * 3.4, arm: rng() > 0.72 });
  }
  pts.sort((a, b) => a.y - b.y);
  for (const p of pts)
    tinyPersonPaint(ctx, cx + p.x + Math.sin(t * p.sp + p.ph) * 1.7,
      cy + p.y, s * (0.82 + (p.y / h + 0.5) * 0.4), p.col,
      t * p.sp + p.ph, p.arm);
}
function drawSnowmanPaint(ctx, x, y, s, t, ph) {
  const beat = t * 6.4 + ph; // tanzt zur Weihnachtsmusik
  const bounce = Math.abs(Math.sin(beat)) * 7 * s;
  const tilt = Math.sin(beat) * 0.16;
  ctx.save(); ctx.translate(x, y - bounce); ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(0,0,30,.25)';
  ctx.beginPath(); ctx.ellipse(0, bounce + 2, 17 * s, 4.4 * s, 0, 0, 7); ctx.fill();
  const body = (cy, r) => {
    const grad = ctx.createRadialGradient(-r * 0.35, cy - r * 0.4, 2, 0, cy, r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#bcd6ee');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, cy, r, 0, 7); ctx.fill();
  };
  body(-15 * s, 16 * s); body(-38 * s, 11.5 * s); body(-55 * s, 8.6 * s);
  // Knoepfe + Schal
  ctx.fillStyle = '#23202e';
  for (const cy of [-42, -35, -20, -12]) {
    ctx.beginPath(); ctx.arc(0, cy * s, 1.7 * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#c92a3a';
  ctx.fillRect(-9 * s, -48 * s, 18 * s, 5.4 * s);
  const scarfWave = Math.sin(beat * 1.3) * 4 * s;
  ctx.beginPath(); ctx.moveTo(6 * s, -44 * s);
  ctx.quadraticCurveTo(14 * s + scarfWave, -34 * s, 11 * s + scarfWave, -24 * s);
  ctx.lineTo(5 * s, -26 * s); ctx.closePath(); ctx.fill();
  // Gesicht: Karottennase, Augen, Laecheln
  ctx.fillStyle = '#ff8a1e'; ctx.beginPath();
  ctx.moveTo(2 * s, -56 * s); ctx.lineTo(15 * s, -53.6 * s);
  ctx.lineTo(2 * s, -52.4 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#23202e';
  for (const dx of [-3.4, 3.4]) { ctx.beginPath();
    ctx.arc(dx * s, -58.6 * s, 1.5 * s, 0, 7); ctx.fill(); }
  ctx.strokeStyle = '#23202e'; ctx.lineWidth = 1.5 * s;
  ctx.beginPath(); ctx.arc(0, -53.4 * s, 4.4 * s, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,140,.55)';
  for (const dx of [-6, 6]) { ctx.beginPath();
    ctx.arc(dx * s, -54.6 * s, 2.2 * s, 0, 7); ctx.fill(); }
  // Zylinder
  ctx.fillStyle = '#23202e';
  ctx.fillRect(-8.6 * s, -66 * s, 17.2 * s, 3 * s);
  ctx.fillRect(-5.6 * s, -78 * s, 11.2 * s, 12.4 * s);
  ctx.fillStyle = '#c92a3a'; ctx.fillRect(-5.6 * s, -68.6 * s, 11.2 * s, 3.4 * s);
  // Stock-Arme winken im Takt
  ctx.strokeStyle = '#5a4028'; ctx.lineCap = 'round'; ctx.lineWidth = 3 * s;
  for (const dir of [-1, 1]) {
    const wave = Math.sin(beat + (dir > 0 ? 0 : Math.PI)) * 9 * s;
    ctx.beginPath(); ctx.moveTo(dir * 9 * s, -40 * s);
    ctx.quadraticCurveTo(dir * 20 * s, -48 * s + wave * 0.4,
      dir * 26 * s, -58 * s + wave); ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(dir * 24 * s, -55 * s + wave);
    ctx.lineTo(dir * 29 * s, -62 * s + wave); ctx.stroke();
    ctx.lineWidth = 3 * s;
  }
  ctx.restore();
}
function drawCowPaint(ctx, x, y, s, t, ph, col = '#f2ede2', spot = '#4a3428') {
  const graze = Math.sin(t * 0.7 + ph) > 0.25 ? 1 : 0.25;
  const headY = y - (26 - graze * 13) * s;
  const tail = Math.sin(t * 2.6 + ph) * 7 * s;
  ctx.fillStyle = 'rgba(0,0,20,.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 30 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = shade(col, -0.24); ctx.lineWidth = 5.4 * s; ctx.lineCap = 'round';
  for (const dx of [-19, -11, 13, 21]) { ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 17 * s); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  const grad = ctx.createLinearGradient(x, y - 42 * s, x, y - 14 * s);
  grad.addColorStop(0, shade(col, 0.16)); grad.addColorStop(1, shade(col, -0.18));
  ctx.fillStyle = grad; ctx.beginPath();
  ctx.ellipse(x, y - 29 * s, 31 * s, 15.5 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = spot;
  const rng = seededRng(Math.floor(ph * 1000) + 7);
  for (let i = 0; i < 5; i++) { ctx.beginPath();
    ctx.ellipse(x + (rng() - 0.5) * 44 * s, y - (22 + rng() * 15) * s,
      (6 + rng() * 8) * s, (4.4 + rng() * 5) * s, rng() * 3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#e8a8b8'; // Euter
  ctx.beginPath(); ctx.ellipse(x - 13 * s, y - 15 * s, 7 * s, 5 * s, 0, 0, 7); ctx.fill();
  // Hals + Kopf (grast)
  ctx.strokeStyle = col; ctx.lineWidth = 12 * s;
  ctx.beginPath(); ctx.moveTo(x + 26 * s, y - 34 * s);
  ctx.quadraticCurveTo(x + 38 * s, y - 32 * s, x + 42 * s, headY); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath();
  ctx.ellipse(x + 46 * s, headY + 3 * s, 10.5 * s, 8 * s, 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8a8b8'; ctx.beginPath();
  ctx.ellipse(x + 53 * s, headY + 8 * s, 6.4 * s, 5 * s, 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a4a5e';
  for (const d of [-2.6, 2.6]) { ctx.beginPath();
    ctx.arc(x + (53 + d) * s, headY + 8 * s, 1.3 * s, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#23202e'; ctx.beginPath();
  ctx.arc(x + 44 * s, headY - 1 * s, 1.9 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 3 * s;
  for (const dir of [-1, 1]) { ctx.beginPath();
    ctx.moveTo(x + 40 * s, headY - 6 * s);
    ctx.quadraticCurveTo(x + (40 + dir * 7) * s, headY - 13 * s,
      x + (44 + dir * 9) * s, headY - 14 * s); ctx.stroke(); }
  ctx.fillStyle = col; // Ohren wackeln
  const ear = Math.sin(t * 3.4 + ph) * 2 * s;
  ctx.beginPath(); ctx.ellipse(x + 37 * s, headY - 4 * s + ear, 6 * s, 3 * s, -0.6, 0, 7);
  ctx.fill();
  // Schwanz
  ctx.strokeStyle = shade(col, -0.2); ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 38 * s);
  ctx.quadraticCurveTo(x - 37 * s + tail, y - 24 * s, x - 34 * s + tail, y - 12 * s);
  ctx.stroke();
  ctx.fillStyle = spot; ctx.beginPath();
  ctx.arc(x - 34 * s + tail, y - 10 * s, 4 * s, 0, 7); ctx.fill();
  // Glocke
  ctx.fillStyle = '#f2b705'; ctx.beginPath();
  ctx.arc(x + 35 * s, y - (30 - graze * 8) * s, 3.6 * s, 0, 7); ctx.fill();
}
function drawChickenPaint(ctx, x, y, s, t, ph) {
  const peck = Math.max(0, Math.sin(t * 3.2 + ph)) ** 3;
  const hop = Math.abs(Math.sin(t * 5 + ph)) * 1.6 * s;
  ctx.fillStyle = 'rgba(0,0,20,.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 9 * s, 2.4 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8a13a'; ctx.lineWidth = 1.8 * s;
  for (const dx of [-3, 3]) { ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 6 * s - hop); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  const grad = ctx.createRadialGradient(x - 4 * s, y - 17 * s, 2, x, y - 12 * s, 13 * s);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#d8cfc0');
  ctx.fillStyle = grad; ctx.beginPath();
  ctx.ellipse(x, y - 12 * s - hop, 11 * s, 8.6 * s, -0.24, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2ede2'; // Schwanzfedern
  for (let i = 0; i < 3; i++) { ctx.beginPath();
    ctx.ellipse(x - (10 + i * 2) * s, y - (17 + i * 3.4) * s - hop,
      7 * s, 3 * s, -0.8 + i * 0.3, 0, 7); ctx.fill(); }
  const hx = x + (10 + peck * 5) * s, hy = y - (19 - peck * 12) * s - hop;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5.4 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 7 * s, y - 15 * s - hop); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, 5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#e83e4f';
  for (let i = 0; i < 3; i++) { ctx.beginPath();
    ctx.arc(hx + (i - 1) * 3.2 * s, hy - 5.4 * s, 2.4 * s, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f2a13a'; ctx.beginPath();
  ctx.moveTo(hx + 4 * s, hy - 1.4 * s); ctx.lineTo(hx + 10 * s, hy + 0.6 * s);
  ctx.lineTo(hx + 4 * s, hy + 2.6 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#23202e'; ctx.beginPath();
  ctx.arc(hx + 1.6 * s, hy - 1.4 * s, 1.3 * s, 0, 7); ctx.fill();
}
function drawSheepPaint(ctx, x, y, s, t, ph) {
  const graze = Math.sin(t * 0.6 + ph) > 0.1 ? 1 : 0.3;
  ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
  for (const dx of [-13, -6, 9, 16]) { ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 13 * s); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  const rng = seededRng(Math.floor(ph * 997) + 3);
  for (let i = 0; i < 13; i++) {
    const cxp = x + (rng() - 0.5) * 40 * s, cyp = y - (20 + rng() * 13) * s;
    const r = (7.5 + rng() * 5) * s;
    const grad = ctx.createRadialGradient(cxp - r * 0.3, cyp - r * 0.4, 2, cxp, cyp, r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#cbbfa8');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(cxp, cyp, r, 0, 7); ctx.fill();
  }
  const hx = x + 27 * s, hy = y - (27 - graze * 13) * s;
  ctx.fillStyle = '#4a4038'; ctx.beginPath();
  ctx.ellipse(hx, hy, 7.6 * s, 6 * s, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.arc(hx - 3 * s, hy - 6 * s, 5.4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#23202e'; ctx.beginPath();
  ctx.arc(hx + 3 * s, hy - 1 * s, 1.5 * s, 0, 7); ctx.fill();
}
function drawPigPaint(ctx, x, y, s, t, ph) {
  const sniff = Math.sin(t * 2.2 + ph) * 2 * s;
  ctx.strokeStyle = '#d87a92'; ctx.lineWidth = 4.6 * s; ctx.lineCap = 'round';
  for (const dx of [-14, -7, 10, 17]) { ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 12 * s); ctx.lineTo(x + dx * s, y); ctx.stroke(); }
  const grad = ctx.createLinearGradient(x, y - 34 * s, x, y - 10 * s);
  grad.addColorStop(0, '#ffb8c8'); grad.addColorStop(1, '#e87a98');
  ctx.fillStyle = grad; ctx.beginPath();
  ctx.ellipse(x, y - 22 * s, 25 * s, 13.5 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 26 * s, y - 24 * s + sniff * 0.4, 10.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#f28aa8'; ctx.beginPath();
  ctx.ellipse(x + 35 * s, y - 21 * s + sniff * 0.4, 5.4 * s, 6.4 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#b84a6e';
  for (const d of [-2.2, 2.2]) { ctx.beginPath();
    ctx.arc(x + 35 * s + d * s, y - 21 * s + sniff * 0.4, 1.3 * s, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#23202e'; ctx.beginPath();
  ctx.arc(x + 28 * s, y - 28 * s + sniff * 0.4, 1.7 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#f28aa8'; ctx.beginPath();
  ctx.moveTo(x + 19 * s, y - 32 * s); ctx.lineTo(x + 24 * s, y - 40 * s);
  ctx.lineTo(x + 27 * s, y - 31 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e87a98'; ctx.lineWidth = 2.6 * s;
  ctx.beginPath(); ctx.arc(x - 27 * s, y - 28 * s, 4.6 * s,
    t * 3 + ph, t * 3 + ph + 4.4); ctx.stroke();
}
function drawBirdPaint(ctx, x, y, s, t, ph, col = '#2b3547') {
  const flap = Math.sin(t * 9 + ph) * 7 * s;
  ctx.strokeStyle = col; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, y - flap);
  ctx.quadraticCurveTo(x - 5 * s, y + 3 * s, x, y);
  ctx.quadraticCurveTo(x + 5 * s, y + 3 * s, x + 13 * s, y - flap);
  ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath();
  ctx.ellipse(x, y + 1 * s, 5.4 * s, 2.8 * s, 0, 0, 7); ctx.fill();
}
// Gebackene Entitaeten: Pose aus Anim-Frame-Sprite (4-6
// Frames), Position/Wander/Bob bleibt live am Aufrufort.
// Fallback ohne document: Original direkt zeichnen.
function drawCrowd(ctx, cx, cy, w, h, count, t, seed, s = 1) {
  if (cx + w / 2 < -40 || cx - w / 2 > _bgSceneW + 40) return;
  const n = Math.max(6, Math.round(count * _bgLod)); // Split-LOD
  const padX = 18 * s + 6, padTop = 26 * s + 6;
  const W = Math.ceil(w + padX * 2), H = Math.ceil(h + padTop + 8);
  const bob = Math.sin(t * 7 + seed) * 0.8;
  if (!drawAnimSprite(ctx, `crowd|${seed}|${w}|${h}|${n}|${s}`,
      W, H, BG_PERF.crowdFrames,
      (g, f) => drawCrowdPaint(g, W / 2, padTop + h / 2, w, h, n,
        f * 0.15, seed, s),
      t / 0.9, cx - W / 2, cy - h / 2 - padTop + bob, W, H))
    drawCrowdPaint(ctx, cx, cy, w, h, n, t, seed, s);
}
function drawSnowman(ctx, x, y, s, t, ph) {
  if (bgOffX(x)) return;
  if (!drawAnimSprite(ctx, 'snowman', 90, 110, 6,
      (g, f) => drawSnowmanPaint(g, 45, 104, 1,
        f / 6 * (Math.PI * 2 / 6.4), 0),
      (t * 6.4 + ph) / (Math.PI * 2),
      x - 45 * s, y - 104 * s, 90 * s, 110 * s))
    drawSnowmanPaint(ctx, x, y, s, t, ph);
}
function drawCow(ctx, x, y, s, t, ph, col = '#f2ede2',
    spot = '#4a3428') {
  if (bgOffX(x)) return;
  if (!drawAnimSprite(ctx, `cow|${col}|${spot}`, 150, 84,
      BG_PERF.entityFrames,
      (g, f) => drawCowPaint(g, 70, 78, 1, f * 0.6, 0.4, col, spot),
      (t + ph) / 2.4, x - 70 * s, y - 78 * s, 150 * s, 84 * s))
    drawCowPaint(ctx, x, y, s, t, ph, col, spot);
}
function drawSheep(ctx, x, y, s, t, ph) {
  if (bgOffX(x)) return;
  if (!drawAnimSprite(ctx, 'sheep', 110, 64, BG_PERF.entityFrames,
      (g, f) => drawSheepPaint(g, 48, 58, 1, f * 0.6, 1.2),
      (t + ph) / 2.4, x - 48 * s, y - 58 * s, 110 * s, 64 * s))
    drawSheepPaint(ctx, x, y, s, t, ph);
}
function drawPig(ctx, x, y, s, t, ph) {
  if (bgOffX(x)) return;
  if (!drawAnimSprite(ctx, 'pig', 110, 60, BG_PERF.entityFrames,
      (g, f) => drawPigPaint(g, 48, 54, 1, f * 0.5, 0.9),
      (t + ph) / 2, x - 48 * s, y - 54 * s, 110 * s, 60 * s))
    drawPigPaint(ctx, x, y, s, t, ph);
}
function drawChicken(ctx, x, y, s, t, ph) {
  if (bgOffX(x, 50)) return;
  if (!drawAnimSprite(ctx, 'chicken', 56, 44, BG_PERF.entityFrames,
      (g, f) => drawChickenPaint(g, 26, 40, 1, f * 0.3, 0),
      (t + ph) / 1.2, x - 26 * s, y - 40 * s, 56 * s, 44 * s))
    drawChickenPaint(ctx, x, y, s, t, ph);
}
function drawBird(ctx, x, y, s, t, ph, col = '#2b3547') {
  if (bgOffX(x, 50)) return;
  if (!drawAnimSprite(ctx, `bird|${col}`, 36, 24,
      BG_PERF.entityFrames,
      (g, f) => drawBirdPaint(g, 18, 12, 1, f * 0.175, 0, col),
      (t * 9 + ph) / (Math.PI * 2),
      x - 18 * s, y - 12 * s, 36 * s, 24 * s))
    drawBirdPaint(ctx, x, y, s, t, ph, col);
}
function tinyPerson(ctx, x, y, s, col, jig, armUp = false) {
  if (bgOffX(x, 50)) return;
  if (!drawAnimSprite(ctx, `tiny|${col}|${armUp ? 1 : 0}`, 28, 34,
      BG_PERF.entityFrames,
      (g, f) => tinyPersonPaint(g, 14, 32, 1, col,
        f * Math.PI / 2, armUp),
      jig / (Math.PI * 2), x - 14 * s, y - 32 * s, 28 * s, 34 * s))
    tinyPersonPaint(ctx, x, y, s, col, jig, armUp);
}
function drawPenguinPaint(ctx, x, y, t, ph) {
  const waddle = Math.sin(t * 6 + ph);
  ctx.save(); ctx.translate(x, y); ctx.rotate(waddle * 0.14);
  ctx.fillStyle = '#232c42'; ctx.beginPath();
  ctx.ellipse(0, -17, 10.5, 17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath();
  ctx.ellipse(0, -14, 6.8, 12.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#232c42';
  for (const dir of [-1, 1]) { ctx.beginPath();
    ctx.ellipse(dir * 11, -19 + waddle * dir * 3, 3.6, 9, dir * 0.4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f2a13a'; ctx.beginPath();
  ctx.moveTo(-3, -31); ctx.lineTo(7, -28.6); ctx.lineTo(-3, -26.6);
  ctx.closePath(); ctx.fill();
  for (const dx of [-4.4, 4.4]) { ctx.beginPath();
    ctx.ellipse(dx, -1, 5, 2.2, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2.6, -33, 1.7, 0, 7); ctx.fill();
  ctx.restore();
}
function drawPenguin(ctx, x, y, t, ph) {
  if (bgOffX(x, 50)) return;
  if (!drawAnimSprite(ctx, 'penguin', 44, 48, BG_PERF.entityFrames,
      (g, f) => drawPenguinPaint(g, 22, 44, f * (Math.PI * 2 / 6) / 4, 0),
      (t * 6 + ph) / (Math.PI * 2), x - 22, y - 44, 44, 48))
    drawPenguinPaint(ctx, x, y, t, ph);
}
function drawCamelPaint(ctx, x, y, s, t, ph, blanket) {
  const step = Math.sin(t * 3.4 + ph);
  ctx.strokeStyle = '#a8763e'; ctx.lineWidth = 5.4 * s; ctx.lineCap = 'round';
  for (const [dx, lp] of [[-22, 0], [-13, Math.PI], [15, Math.PI], [24, 0]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * s, y - 26 * s);
    ctx.lineTo(x + (dx + Math.sin(t * 3.4 + ph + lp) * 6) * s, y); ctx.stroke();
  }
  const grad = ctx.createLinearGradient(x, y - 58 * s, x, y - 24 * s);
  grad.addColorStop(0, '#d8a860'); grad.addColorStop(1, '#a8763e');
  ctx.fillStyle = grad; ctx.beginPath();
  ctx.ellipse(x, y - 38 * s, 33 * s, 15 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x - 8 * s, y - 54 * s, 12.5 * s, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 12 * s, y - 54 * s, 11 * s, Math.PI, 0); ctx.fill();
  ctx.fillStyle = blanket;
  ctx.fillRect(x - 15 * s, y - 58 * s, 30 * s, 9 * s);
  ctx.strokeStyle = '#c9924e'; ctx.lineWidth = 10 * s;
  ctx.beginPath(); ctx.moveTo(x + 28 * s, y - 44 * s);
  ctx.quadraticCurveTo(x + 42 * s, y - 58 * s,
    x + 44 * s, y - (66 + step * 2) * s); ctx.stroke();
  ctx.fillStyle = '#d8a860'; ctx.beginPath();
  ctx.ellipse(x + 50 * s, y - (67 + step * 2) * s, 10 * s, 6.4 * s, 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#23202e'; ctx.beginPath();
  ctx.arc(x + 47 * s, y - (69 + step * 2) * s, 1.8 * s, 0, 7); ctx.fill();
  ctx.strokeStyle = '#a8763e'; ctx.lineWidth = 3.4 * s;
  ctx.beginPath(); ctx.moveTo(x - 32 * s, y - 44 * s);
  ctx.quadraticCurveTo(x - 40 * s, y - 30 * s, x - 37 * s, y - 18 * s); ctx.stroke();
}
function drawCamel(ctx, x, y, s, t, ph, blanket) {
  if (bgOffX(x)) return;
  if (!drawAnimSprite(ctx, `camel|${blanket}`, 130, 92,
      BG_PERF.entityFrames,
      (g, f) => drawCamelPaint(g, 52, 88, 1,
        f * (Math.PI * 2 / 3.4) / 4, 0, blanket),
      (t * 3.4 + ph) / (Math.PI * 2),
      x - 52 * s, y - 88 * s, 130 * s, 92 * s))
    drawCamelPaint(ctx, x, y, s, t, ph, blanket);
}
function drawGhostPaint(ctx, x, y, s, t, ph) {
  ctx.fillStyle = 'rgba(225,245,255,.82)';
  ctx.shadowColor = '#5eeaff'; ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(x, y - 16 * s, 15 * s, Math.PI, 0);
  ctx.lineTo(x + 15 * s, y + 20 * s);
  for (let j = 0; j < 4; j++)
    ctx.quadraticCurveTo(x + (11 - j * 7.4) * s,
      y + (13 + Math.sin(t * 6 + j + ph) * 4) * s,
      x + (7.4 - j * 7.4) * s, y + 20 * s);
  ctx.lineTo(x - 15 * s, y - 16 * s); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1a1438';
  for (const dx of [-5.4, 5.4]) { ctx.beginPath();
    ctx.ellipse(x + dx * s, y - 17 * s, 2.6 * s, 4 * s, 0, 0, 7); ctx.fill(); }
  ctx.beginPath(); ctx.ellipse(x, y - 7 * s, 3.4 * s, 4.6 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,150,180,.5)';
  for (const dx of [-9.4, 9.4]) { ctx.beginPath();
    ctx.arc(x + dx * s, y - 10 * s, 3 * s, 0, 7); ctx.fill(); }
}
function drawGhost(ctx, x, y, s, t, ph) {
  if (bgOffX(x, 60)) return;
  if (!drawAnimSprite(ctx, 'ghost', 64, 76, BG_PERF.entityFrames,
      (g, f) => drawGhostPaint(g, 32, 44, 1, f * (Math.PI * 2 / 6) / 4, 0),
      (t * 6 + ph) / (Math.PI * 2),
      x - 32 * s, y - 44 * s, 64 * s, 76 * s))
    drawGhostPaint(ctx, x, y, s, t, ph);
}
function drawBgLife(ctx, map, camX, camY, view, t, pars, sky, scale = 1, lod = 1) {
  _bgLod = lod; _bgSceneW = view.w;
  const theme = map.theme || {};
  const kind = decoKind(theme.deco);
  const accent = theme.accent || '#ff4f7b';
  const accent2 = theme.accent2 || '#ffb703';
  const rng = seededRng(hashStr(map.id || map.name));
  const rep = (par, fn) => {
    // Szene-Koordinaten: /scale, damit das Leben auf dem
    // Bildschirm exakt mit seiner Ebene laeuft (weltfest,
    // nicht losgeloest von Markt/Haeusern dahinter).
    let off = -((camX * par / scale) % BG_PERIOD);
    if (off > 0) off -= BG_PERIOD;
    // Perf-Culling: nur Perioden zeichnen, die den Viewport
    // (plus Wander-/Swing-Rand 260 Szenen-px) schneiden.
    // Vorher lief jede Periode 3x, zwei davon komplett
    // offscreen (Crowd/Tiere dreifach als Pfade).
    for (let x = off - BG_PERIOD; x < view.w + BG_PERIOD; x += BG_PERIOD)
      if (x + BG_PERIOD > -260 && x < view.w + 260) fn(x);
  };
  // Leben steht vollstaendig auf dem Hintergrund-Boden,
  // nicht vom Vordergrund-Boden abgeschnitten (Leon).
  const H = view.h - 38;
  if (kind === 'christmas') {
    // Markt-Crowd auf naher Ebene: Jiggle-Menschenmenge (Leon)
    rep(pars[2], ox => {
      // Crowd nur auf dem Markt im Tal (Mitte), nicht ueberall
      drawCrowd(ctx, ox + BG_PERIOD * 0.5, H - 62, 460, 62, 62, t, 111, 1.25);
    });
    // Tanzende Schneemaennchen
    rep(pars[2], ox => {
      drawSnowman(ctx, ox + BG_PERIOD * 0.34, H - 38, 0.92, t, 0);
      drawSnowman(ctx, ox + BG_PERIOD * 0.66, H - 38, 1.0, t, 4.2);
    });
    // Kleine Menschen laufen Berg hoch/runter zu den Huetten
    rep(pars[1], ox => {
      for (let i = 0; i < 8; i++) { // auf den Serpentinenwegen
        const f = (t * 0.021 * (1 + (i % 3) * 0.24) + i / 8) % 1;
        const up = i % 2 === 0;
        const ff = up ? f : 1 - f;
        const side = i < 4 ? -1 : 1;
        const x = ox + BG_PERIOD * (0.5 + side * (0.06 + ff * 0.28));
        const y = H - 52 - ff * 104 - (i % 3) * 14;
        tinyPerson(ctx, x, y, 0.62, CROWD_COLS[i % CROWD_COLS.length],
          t * 7 + i * 1.7);
      }
    });
    // Twinkelnde Girlandenlichter: Farb-/Alpha-Buckets
    rep(pars[2], ox => {
      const items = [];
      for (let i = 0; i < 18; i++) { // nur ueber dem Markt
        const x = ox + BG_PERIOD * (0.36 + (i / 17) * 0.28);
        if (bgOffX(x, 30)) continue;
        const y = H - 150 + Math.abs(i / 17 - 0.5) * 56;
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.6 + i * 1.31));
        items.push([x, y, 2.7, LIGHTS[i % LIGHTS.length], tw, 9]);
      }
      fillCirclesBatched(ctx, items);
    });
    // Schneefall: Alpha-Buckets + Split-LOD
    const sr = seededRng(777);
    const flakes = [];
    for (let i = 0, n = lodCount(110); i < n; i++) {
      const sx = (sr() * (view.w + 80) + Math.sin(t * 0.9 + i) * 16 + t * 9) % (view.w + 80) - 40;
      const sy = (sr() * H + t * (34 + (i % 5) * 13)) % H;
      flakes.push([sx, sy, 1.3 + (i % 3) * 0.9,
        'rgb(255,255,255)', 0.5 + (i % 4) * 0.14]);
    }
    fillCirclesBatched(ctx, flakes);
  } else if (kind === 'cyber') {
    // Regen: schraege Streifen + Spritzer
    ctx.strokeStyle = 'rgba(170,220,255,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const rr = seededRng(31337);
    for (let i = 0, n = lodCount(150); i < n; i++) {
      const rx = (rr() * (view.w + 160) - t * 190) % (view.w + 160);
      const x = rx < 0 ? rx + view.w + 160 : rx;
      const y = (rr() * H + t * (620 + (i % 4) * 130)) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    // Spritzer: Alpha-Buckets, ein Stroke je Bucket
    ctx.strokeStyle = 'rgba(170,220,255,.4)';
    for (let b = 0; b < 4; b++) {
      ctx.globalAlpha = 1 - (b + 0.5) / 4;
      ctx.beginPath();
      for (let i = 0, n = lodCount(26); i < n; i++) {
        const ph = (t * 3 + i * 0.37) % 1;
        if (Math.floor(ph * 4) !== b) continue;
        const x = (i * 97 + Math.floor(t * 7) * 53) % Math.max(1, view.w);
        const y = H - 14 - (i * 29) % 44;
        ctx.moveTo(x + 3 + ph * 9, y);
        ctx.ellipse(x, y, 3 + ph * 9, 1.4 + ph * 3, 0, 0, 7);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Crowd auf dem Gehweg vor den Laeden + an den
    // Zebrastreifen der Querstrassen, Schirme ueber den Reihen
    rep(pars[2], ox => {
      drawCrowd(ctx, ox + BG_PERIOD * 0.5, H - 48, 300, 46, 44, t, 333, 1.05);
      drawCrowd(ctx, ox + BG_PERIOD * 0.305, H - 40, 120, 34, 20, t, 444, 0.9);
      drawCrowd(ctx, ox + BG_PERIOD * 0.675, H - 40, 120, 34, 20, t, 555, 0.9);
      const ur = seededRng(555);
      for (let i = 0; i < 10; i++) {
        const x = ox + BG_PERIOD * (0.41 + ur() * 0.18), y = H - 74 - ur() * 14;
        ctx.fillStyle = alpha(LIGHTS[i % LIGHTS.length], 0.9);
        ctx.beginPath(); ctx.arc(x, y, 15, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(230,242,255,.8)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 15); ctx.stroke();
      }
    });
    // Flugverkehr in zwei Korridoren: oben hin, darunter zurueck
    for (let i = 0; i < 4; i++) {
      const lane = i % 2, dir = lane ? -1 : 1;
      const speed = 230 + (i >> 1) * 80;
      const span = view.w + 360;
      const x = dir > 0 ? ((t * speed + i * 640) % span) - 180
        : span - ((t * speed + i * 470) % span) - 180;
      const y = (lane ? 172 : 96) + Math.sin(t * 1.3 + i * 2) * 4;
      // Trail-Gradient in lokalen Koordinaten gecacht
      // (Geometrie fest 0..110, nur Farbe je Spur)
      ctx.save(); ctx.translate(x - dir * 110, y); ctx.scale(dir, 1);
      ctx.strokeStyle = linGrad(ctx, 0, 0, 110, 0,
        [[0, 'rgba(0,229,255,0)'],
         [1, alpha(lane ? accent : accent2, 0.75)]]);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(110, 0);
      ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath(); ctx.ellipse(x, y, 15, 4.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = lane ? accent : accent2;
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(x + dir * 13, y, 7, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x + dir * 13, y, 3.2, 0, 7); ctx.fill();
    }
    // Drohnen patrouillieren ueber den Querstrassen
    rep(pars[1], ox => {
      for (let i = 0; i < 2; i++) {
        const x = ox + BG_PERIOD * CYBER_CITY.avenues[i]
          + Math.sin(t * 0.5 + i * 2.2) * 30;
        const y = 300 + i * 46 + Math.sin(t * 1.8 + i * 1.9) * 8;
        ctx.strokeStyle = 'rgba(230,242,251,.8)'; ctx.lineWidth = 2;
        const rot = Math.sin(t * 42 + i) * 11;
        ctx.beginPath();
        ctx.moveTo(x - 14, y - 7); ctx.lineTo(x - 14 + rot, y - 7);
        ctx.moveTo(x + 14 - rot, y - 7); ctx.lineTo(x + 14, y - 7); ctx.stroke();
        ctx.fillStyle = '#232c4a';
        ctx.beginPath(); ctx.ellipse(x, y, 11.5, 6.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = accent; ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(x, y + 1, 6.5, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y + 1, 3.2, 0, 7); ctx.fill();
        ctx.strokeStyle = alpha(accent2, 0.3); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x, y + 34); ctx.stroke();
      }
    });
  } else if (kind === 'jungle') {
    // Sonnenstrahlen zwischen den Baeumen (Leon)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 197 - camX * pars[1] / scale) % (view.w + 420) + view.w + 420)
        % (view.w + 420) - 210;
      const sway = Math.sin(t * 0.24 + i * 1.7) * 26;
      ctx.save(); ctx.translate(bx, 0);
      ctx.fillStyle = linGrad(ctx, 0, 0, q8(190 + sway), H,
        [[0, `rgba(255,240,170,${qA(0.2 + 0.07 * Math.sin(t * 0.5 + i))})`],
         [1, 'rgba(255,240,170,0)']]);
      ctx.beginPath();
      ctx.moveTo(0, -20); ctx.lineTo(54, -20);
      ctx.lineTo(250 + sway, H); ctx.lineTo(130 + sway, H);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // Voegel + Schmetterlinge + fallende Blaetter
    for (let i = 0; i < 6; i++) {
      const span = view.w + 240;
      const x = ((t * (52 + i * 13) + i * 331) % span) - 120;
      const y = 92 + i * 40 + Math.sin(t * 1.6 + i * 2.3) * 13;
      drawBird(ctx, x, y, 0.9, t, i * 1.9, i % 2 ? '#124a34' : '#c94a2e');
    }
    for (let i = 0; i < 7; i++) {
      const x = ((i * 173 + t * 26) % (view.w + 80)) - 40
        + Math.sin(t * 2.1 + i * 2.7) * 22;
      const y = H * 0.52 + Math.sin(t * 1.7 + i * 3.1) * 52 + (i % 3) * 34;
      const flap = Math.abs(Math.sin(t * 11 + i * 2)) * 0.85 + 0.15;
      ctx.fillStyle = LIGHTS[i % LIGHTS.length];
      for (const dir of [-1, 1]) { ctx.beginPath();
        ctx.ellipse(x + dir * 6 * flap, y, 7 * flap, 4.6, dir * 0.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#23202e'; ctx.beginPath();
      ctx.ellipse(x, y, 1.8, 5, 0, 0, 7); ctx.fill();
    }
    // Fallende Blaetter: ein Pfad je Farbe (Ellipse-Rotation
    // im Pfad statt save/translate/rotate je Blatt)
    const lr = seededRng(2468);
    for (const [mod, style] of [[1, 'rgba(90,200,110,.8)'],
        [0, 'rgba(240,200,80,.85)']]) {
      const r2 = seededRng(2468);
      ctx.fillStyle = style; ctx.beginPath();
      for (let i = 0, n = lodCount(26); i < n; i++) {
        const x = (r2() * view.w + Math.sin(t * 1.2 + i * 2) * 30) % view.w;
        const y = (r2() * H + t * (17 + (i % 4) * 7)) % H;
        if ((i % 3 === 0) !== (mod === 0)) continue;
        ctx.moveTo(x + 5.4, y);
        ctx.ellipse(x, y, 5.4, 2.6, t * 1.6 + i, 0, 7);
      }
      ctx.fill();
    }
    void lr;
    // Affe schwingt an Liane
    rep(pars[2], ox => {
      const swing = Math.sin(t * 1.5) * 0.62;
      const ax = ox + BG_PERIOD * 0.14, ay = 128;
      const len = 132;
      const hx = ax + Math.sin(swing) * len, hy = ay + Math.cos(swing) * len;
      ctx.strokeStyle = 'rgba(38,92,52,.95)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax + Math.sin(swing) * len * 0.5, ay + len * 0.55, hx, hy);
      ctx.stroke();
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 4, hy + 26); ctx.stroke();
      ctx.fillStyle = '#8a6238'; ctx.beginPath();
      ctx.ellipse(hx + 5, hy + 34, 11, 14, 0.24, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9a06e'; ctx.beginPath();
      ctx.ellipse(hx + 8, hy + 38, 7, 9.4, 0.24, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a6238'; ctx.beginPath(); ctx.arc(hx + 8, hy + 16, 8.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8c49a'; ctx.beginPath();
      ctx.ellipse(hx + 10, hy + 18, 5.8, 5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(hx + 2, hy + 46);
      ctx.quadraticCurveTo(hx - 14, hy + 58, hx - 8, hy + 70); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + 12, hy + 46);
      ctx.quadraticCurveTo(hx + 24, hy + 56, hx + 19, hy + 68); ctx.stroke();
      ctx.lineWidth = 3.4; ctx.beginPath();
      ctx.moveTo(hx - 4, hy + 44);
      ctx.quadraticCurveTo(hx - 26, hy + 40 + Math.sin(t * 3) * 7, hx - 30, hy + 24);
      ctx.stroke();
    });
  } else if (kind === 'meadow') {
    // Bauernhof-Leben: Kuehe, Schafe, Schweine, Huehner (Leon)
    rep(pars[2], ox => {
      // Weide rechts, Hof links: Tiere in ihrer Zone
      drawCow(ctx, ox + BG_PERIOD * 0.70, H - 44, 1.4, t, 0.4);
      drawCow(ctx, ox + BG_PERIOD * 0.82, H - 30, 1.15, t, 2.6, '#8a5a38', '#5e3a22');
      drawCow(ctx, ox + BG_PERIOD * 0.92, H - 56, 0.9, t, 4.4, '#3a3a42', '#f2ede2');
      drawSheep(ctx, ox + BG_PERIOD * 0.62, H - 26, 1.25, t, 1.2);
      drawSheep(ctx, ox + BG_PERIOD * 0.76, H - 62, 0.95, t, 3.8);
      drawPig(ctx, ox + BG_PERIOD * 0.34, H - 22, 1.2, t, 0.9);
      for (let i = 0; i < 6; i++) { // Huehner am Hof
        const wander = Math.sin(t * 0.32 + i * 2.4) * 22;
        drawChicken(ctx, ox + BG_PERIOD * (0.14 + i * 0.045) + wander,
          H - 16 - (i % 3) * 13, 0.92, t, i * 1.83);
      }
      // Bauer auf dem Feldweg / Baeuerin am Hofhaus
      const fx = ox + BG_PERIOD * 0.48 + Math.sin(t * 0.18) * 90;
      tinyPerson(ctx, fx, H - 34, 1.24, '#2e5ea8', t * 6.4);
      ctx.fillStyle = '#c94a3a'; ctx.fillRect(fx - 8, H - 34 - 27, 16, 4.6);
      tinyPerson(ctx, ox + BG_PERIOD * 0.40, H - 76, 1.05, '#c92a6e', t * 5.4, true);
    });
    // Windmuehlen-Fluegel (Position wie statisch Ebene 2)
    rep(pars[2], ox => {
      const mx = ox + BG_PERIOD * 0.10; // Windmuehle auf dem Huegel
      const cy = H - 238;
      ctx.fillStyle = '#e8dcc4'; ctx.beginPath();
      ctx.moveTo(mx - 21, H - 58); ctx.lineTo(mx - 11, cy - 8);
      ctx.lineTo(mx + 11, cy - 8); ctx.lineTo(mx + 21, H - 58);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a4a2e'; ctx.beginPath();
      ctx.moveTo(mx - 15, cy - 6); ctx.lineTo(mx, cy - 34);
      ctx.lineTo(mx + 15, cy - 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b4028'; ctx.fillRect(mx - 8, H - 96, 16, 38);
      ctx.fillStyle = '#7ec8e8'; ctx.fillRect(mx - 6, cy + 34, 12, 14);
      ctx.save(); ctx.translate(mx, cy); ctx.rotate(t * 0.55);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = 'rgba(255,248,230,.92)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, -12);
        ctx.lineTo(11, -58); ctx.lineTo(0, -62); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#6b4028'; ctx.beginPath(); ctx.arc(mx, cy, 6, 0, 7); ctx.fill();
    });
    for (let i = 0; i < 5; i++) {
      const span = view.w + 200;
      const x = ((t * (44 + i * 11) + i * 397) % span) - 100;
      drawBird(ctx, x, 84 + i * 34 + Math.sin(t * 1.4 + i * 2) * 10, 0.85, t, i * 2.2);
    }
  } else if (kind === 'ice') {
    rep(pars[2], ox => { // Pinguine watscheln (gebacken)
      for (let i = 0; i < 6; i++) {
        const x = ox + BG_PERIOD * (0.38 + i * 0.045) + Math.sin(t * 0.24 + i * 2.6) * 18;
        const y = H - 30 - (i % 3) * 17;
        drawPenguin(ctx, x, y, t, i * 1.9);
      }
      drawSnowman(ctx, ox + BG_PERIOD * 0.64, H - 52, 0.8, t, 1.4);
    });
    const sr = seededRng(888);
    const flakes = [];
    for (let i = 0, n = lodCount(80); i < n; i++) {
      const sx = (sr() * (view.w + 60) + Math.sin(t + i) * 13 + t * 6) % (view.w + 60) - 30;
      const sy = (sr() * H + t * (28 + (i % 4) * 11)) % H;
      flakes.push([sx, sy, 1.2 + (i % 3) * 0.8,
        'rgb(255,255,255)', 0.45 + (i % 4) * 0.15]);
    }
    fillCirclesBatched(ctx, flakes);
  } else if (kind === 'desert') {
    // Kamel-Karawane (gebacken)
    rep(pars[2], ox => {
      for (let i = 0; i < 3; i++) {
        const x = ox + BG_PERIOD * (0.30 + i * 0.11) + Math.sin(t * 0.14 + i) * 18;
        const y = H - 40 - i * 15, s = 0.94 - i * 0.13;
        drawCamel(ctx, x, y, s, t, i * 2.1,
          LIGHTS[i % LIGHTS.length]);
      }
    });
    for (let i = 0; i < 4; i++)
      drawBird(ctx, ((t * (38 + i * 9) + i * 431) % (view.w + 200)) - 100,
        96 + i * 42 + Math.sin(t * 1.2 + i) * 9, 1.05, t, i * 2.6, '#5e4028');
  } else if (kind === 'beach') {
    // Wellen-Schaum animiert + Boot + Moeven + Schwimmer
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
    for (let j = 0; j < 3; j++) {
      const y = H - 118 + j * 26 + Math.sin(t * 1.5 + j * 1.4) * 5;
      ctx.globalAlpha = 0.75 - j * 0.2;
      ctx.beginPath();
      for (let x = 0; x <= view.w; x += 26)
        ctx.lineTo(x, y + Math.sin(x * 0.03 + t * 2.2 + j * 2) * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    rep(pars[1], ox => {
      const bx = ox + BG_PERIOD * 0.62 + Math.sin(t * 0.3) * 26;
      const by = H - 196 + Math.sin(t * 1.7) * 5;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t * 1.7) * 0.05);
      ctx.fillStyle = '#8a4a2e'; ctx.beginPath();
      ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(28, 17); ctx.lineTo(-28, 17);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5e3822'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.stroke();
      ctx.fillStyle = '#fff8ec'; ctx.beginPath();
      ctx.moveTo(3, -62); ctx.lineTo(3, -6); ctx.lineTo(36, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd9d9'; ctx.beginPath();
      ctx.moveTo(-3, -56); ctx.lineTo(-3, -6); ctx.lineTo(-28, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath();
      ctx.moveTo(0, -64); ctx.lineTo(17, -59 + Math.sin(t * 6) * 2.4);
      ctx.lineTo(0, -54); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Schwimmer mit Ring
      for (let i = 0; i < 3; i++) {
        const sx = ox + BG_PERIOD * (0.46 + i * 0.11) + Math.sin(t * 0.8 + i * 2.4) * 16;
        const sy = H - 138 + (i % 2) * 30 + Math.sin(t * 2 + i * 2) * 4;
        ctx.strokeStyle = LIGHTS[i % LIGHTS.length]; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(sx, sy, 15, 5.4, 0, 0, 7); ctx.stroke();
        ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(sx, sy - 10, 6.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#3a2a1e'; ctx.beginPath();
        ctx.arc(sx, sy - 12.4, 6.4, Math.PI, 0); ctx.fill();
      }
    });
    for (let i = 0; i < 6; i++)
      drawBird(ctx, ((t * (56 + i * 12) + i * 293) % (view.w + 220)) - 110,
        78 + i * 32 + Math.sin(t * 1.8 + i * 2.1) * 11, 0.95, t, i * 1.7, '#e8f2fb');
    rep(pars[2], ox => drawCrowd(ctx, ox + BG_PERIOD * 0.52, H - 42, 300, 42, 30, t, 666, 0.8));
  } else if (kind === 'volcano') {
    // Glut-Partikel steigen (Farb-/Alpha-Buckets, Schatten
    // je Bucket statt je Partikel), Lava pulsiert
    const er = seededRng(999);
    const embers = [];
    for (let i = 0, n = lodCount(70); i < n; i++) {
      const x = (er() * view.w + Math.sin(t * 1.4 + i * 2.2) * 24) % view.w;
      const y = H - ((er() * H + t * (26 + (i % 5) * 12)) % H);
      embers.push([x, y, 1.4 + (i % 3),
        i % 3 ? '#ffb03a' : '#ff5a1e',
        0.35 + (i % 4) * 0.18, 7]);
    }
    fillCirclesBatched(ctx, embers);
    const pulse = 0.1 + 0.05 * Math.sin(t * 2.3);
    const grad = radGrad(ctx, q8(view.w / 2), H, 40,
      q8(view.w / 2), H, q8(view.w * 0.72),
      [[0, `rgba(255,110,30,${qA(pulse + 0.08)})`],
       [1, 'rgba(255,110,30,0)']]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, H);
  } else if (kind === 'ghost') {
    // Geister schweben, Nebel zieht, Fledermaeuse
    rep(pars[1], ox => {
      for (let i = 0; i < 4; i++) {
        const x = ox + BG_PERIOD * (0.18 + i * 0.2) + Math.sin(t * 0.7 + i * 2.4) * 30;
        const y = H * 0.42 + (i % 2) * 74 + Math.sin(t * 1.9 + i * 1.8) * 15;
        const s = 0.9 + (i % 3) * 0.24;
        drawGhost(ctx, x, y, s, t, i);
      }
    });
    for (let i = 0; i < 5; i++) {
      const fy = H * (0.56 + i * 0.09);
      const grad = linGrad(ctx, 0, q8(fy - 26), 0, q8(fy + 26),
        [[0, 'rgba(200,215,245,0)'],
         [0.5, `rgba(200,215,245,${0.13 + i * 0.02})`],
         [1, 'rgba(200,215,245,0)']]);
      ctx.fillStyle = grad;
      const off = Math.sin(t * 0.16 + i * 1.9) * 60;
      ctx.fillRect(off - 80, fy - 26, view.w + 160, 52);
    }
    for (let i = 0; i < 6; i++) {
      const x = ((t * (88 + i * 17) + i * 271) % (view.w + 200)) - 100;
      const y = 92 + i * 36 + Math.sin(t * 3.1 + i * 2.4) * 17;
      drawBird(ctx, x, y, 0.8, t * 1.7, i * 2.1, '#17102e');
    }
  } else if (kind === 'castle' || kind === 'fortress') {
    // Fahnen wehen, Fackeln flackern, Raben
    rep(pars[2], ox => {
      for (let i = 0; i < 5; i++) {
        const x = ox + BG_PERIOD * (0.14 + i * 0.18), y = H - 252 - (i % 3) * 44;
        ctx.strokeStyle = '#2b2030'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y + 44); ctx.lineTo(x, y - 26); ctx.stroke();
        ctx.fillStyle = i % 2 ? accent : accent2;
        ctx.beginPath(); ctx.moveTo(x, y - 26);
        ctx.quadraticCurveTo(x + 22, y - 30 + Math.sin(t * 7 + i * 2) * 4,
          x + 42, y - 20 + Math.sin(t * 7 + i * 2 + 1.2) * 6);
        ctx.quadraticCurveTo(x + 21, y - 13 + Math.sin(t * 7 + i * 2) * 3, x, y - 10);
        ctx.closePath(); ctx.fill();
      }
      for (let i = 0; i < 7; i++) {
        const x = ox + BG_PERIOD * (0.40 + i * 0.035), y = H - 118;
        ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, y + 26); ctx.lineTo(x, y); ctx.stroke();
        const fl = 1 + Math.sin(t * 13 + i * 2.7) * 0.22;
        // Gradient in lokalen Koordinaten gecacht
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = radGrad(ctx, 0, Math.round(-8 * fl), 1,
          0, Math.round(-8 * fl), Math.round(17 * fl),
          [[0, 'rgba(255,240,180,.95)'],
           [0.45, 'rgba(255,150,50,.75)'],
           [1, 'rgba(255,90,30,0)']]);
        ctx.beginPath();
        ctx.ellipse(0, -9 * fl, 8.4 * fl, 15 * fl, Math.sin(t * 9 + i) * 0.14, 0, 7);
        ctx.fill(); ctx.restore();
      }
      drawCrowd(ctx, ox + BG_PERIOD * 0.78, H - 40, 300, 40, 28, t, 777, 0.78);
    });
    for (let i = 0; i < 5; i++)
      drawBird(ctx, ((t * (62 + i * 14) + i * 349) % (view.w + 220)) - 110,
        86 + i * 38 + Math.sin(t * 2 + i * 2.3) * 12, 0.9, t, i * 2, '#241a30');
  } else if (kind === 'crystal' || kind === 'underground') {
    // Funkeln gebatcht (Farb-/Alpha-Buckets + Schatten je
    // Bucket, Kreuze als ein Stroke je Farbe), Split-LOD
    const sr = seededRng(1212);
    const sparks = [], crosses = [];
    for (let i = 0, n = lodCount(60); i < n; i++) {
      const x = sr() * view.w, y = H * 0.3 + sr() * H * 0.66;
      const tw = Math.abs(Math.sin(t * 2.4 + i * 1.73));
      sparks.push([x, y, 1.4 + tw * 1.8,
        i % 3 ? accent : accent2, tw * 0.9, 9]);
      if (tw > 0.82) crosses.push([x, y, i % 3 ? accent : accent2]);
    }
    fillCirclesBatched(ctx, sparks);
    for (const col of [accent, accent2]) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const [x, y, c] of crosses) {
        if (c !== col) continue;
        ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y);
        ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const x = ((t * (96 + i * 19) + i * 317) % (view.w + 200)) - 100;
      const y = 120 + i * 44 + Math.sin(t * 3.4 + i * 2.2) * 19;
      drawBird(ctx, x, y, 0.78, t * 1.8, i * 2.3, '#0c1428');
    }
  } else if (kind === 'portal') {
    // Rotierende Portal-Runen + schwebende Felsen + Energie
    rep(pars[1], ox => {
      for (let i = 0; i < 1; i++) { // ein Ring ueber dem Platz
        const x = ox + BG_PERIOD * 0.5, y = H * 0.52
          + Math.sin(t * 1.3 + i * 2.1) * 9;
        ctx.strokeStyle = alpha(accent2, 0.85); ctx.lineWidth = 3.4;
        ctx.shadowColor = accent2; ctx.shadowBlur = 10;
        ctx.setLineDash([16, 11]); ctx.lineDashOffset = -t * 46 - i * 30;
        ctx.beginPath(); ctx.arc(x, y, 44 + i * 7, 0, 7); ctx.stroke();
        ctx.strokeStyle = alpha(accent, 0.8); ctx.shadowColor = accent;
        ctx.setLineDash([9, 14]); ctx.lineDashOffset = t * 60 + i * 20;
        ctx.beginPath(); ctx.arc(x, y, 33 + i * 7, 0, 7); ctx.stroke();
        ctx.setLineDash([]); ctx.shadowBlur = 0;
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = radGrad(ctx, 0, 0, 2, 0, 0, 34 + i * 7,
          [[0, alpha(accent2,
            qA(0.3 + 0.12 * Math.sin(t * 3 + i)))],
           [1, 'rgba(0,0,0,0)']]);
        ctx.beginPath(); ctx.arc(0, 0, 36 + i * 7, 0, 7);
        ctx.fill(); ctx.restore();
      }
      for (let i = 0; i < 5; i++) {
        const x = ox + BG_PERIOD * (0.16 + i * 0.17), y = H * 0.62 + (i % 3) * 44
          + Math.sin(t * 1.1 + i * 1.9) * 8;
        ctx.fillStyle = '#4a6a7a'; ctx.beginPath();
        ctx.moveTo(x - 24, y); ctx.lineTo(x + 24, y); ctx.lineTo(x + 7, y + 26);
        ctx.lineTo(x - 9, y + 31); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5ee86a'; ctx.beginPath();
        ctx.ellipse(x, y, 24, 6.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = alpha(accent2, 0.5);
        ctx.beginPath(); ctx.ellipse(x, y + 38, 15, 3.6, 0, 0, 7); ctx.fill();
      }
    });
    const er = seededRng(3434);
    const motes = [];
    for (let i = 0, n = lodCount(44); i < n; i++) {
      const x = (er() * view.w + Math.sin(t + i * 2) * 18) % view.w;
      const y = H - ((er() * H + t * (20 + (i % 4) * 9)) % H);
      motes.push([x, y, 1.8 + (i % 3), i % 2 ? accent2 : accent,
        0.4 + (i % 3) * 0.22, 8]);
    }
    fillCirclesBatched(ctx, motes);
  } else if (kind === 'sky') {
    // Regenbogen + Voegel + Ballons
    ctx.save(); ctx.globalAlpha = 0.5; ctx.lineWidth = 13;
    const rbCols = ['#ff5a5a','#ffb03a','#ffe95e','#5ee86a','#4db8ff','#9b6ef2'];
    rbCols.forEach((col, i) => {
      ctx.strokeStyle = col; ctx.beginPath();
      ctx.arc(view.w * 0.72, H * 0.94, view.h * 0.78 - i * 13, Math.PI, Math.PI * 1.72);
      ctx.stroke();
    });
    ctx.restore();
    for (let i = 0; i < 7; i++)
      drawBird(ctx, ((t * (58 + i * 12) + i * 277) % (view.w + 220)) - 110,
        80 + i * 36 + Math.sin(t * 1.7 + i * 2.2) * 12, 0.92, t, i * 1.8, '#2b4a6e');
    rep(pars[1], ox => {
      for (let i = 0; i < 2; i++) {
        const x = ox + BG_PERIOD * (0.28 + i * 0.44) + Math.sin(t * 0.4 + i * 3) * 20;
        const y = 168 + i * 84 + Math.sin(t * 0.9 + i * 2) * 11;
        for (let j = 0; j < 6; j++) {
          ctx.fillStyle = LIGHTS[(j + i) % LIGHTS.length];
          ctx.beginPath();
          ctx.ellipse(x, y, 30, 37, 0, -Math.PI / 2 + j * Math.PI / 6,
            -Math.PI / 2 + (j + 1) * Math.PI / 6);
          ctx.lineTo(x, y + 40); ctx.closePath(); ctx.fill();
        }
        ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = 2;
        for (const dx of [-13, 13]) { ctx.beginPath();
          ctx.moveTo(x + dx, y + 34); ctx.lineTo(x + dx * 0.6, y + 54); ctx.stroke(); }
        ctx.fillStyle = '#8a6238'; ctx.fillRect(x - 11, y + 54, 22, 15);
        tinyPerson(ctx, x, y + 56, 0.72, CROWD_COLS[i], t * 5 + i, true);
      }
    });
  } else if (kind === 'mushroom') {
    // Sporen + Gluehwuermchen gebatcht, Schmetterlinge
    const sr = seededRng(5656);
    const spores = [];
    for (let i = 0, n = lodCount(64); i < n; i++) {
      const x = (sr() * view.w + Math.sin(t * 0.8 + i * 2.1) * 26) % view.w;
      const y = (sr() * H + Math.sin(t * 0.6 + i) * 16 + t * 7) % H;
      spores.push([x, y, 1.7 + (i % 3) * 0.8,
        i % 3 ? accent2 : accent,
        0.3 + 0.55 * Math.abs(Math.sin(t * 1.8 + i * 1.9)), 9]);
    }
    fillCirclesBatched(ctx, spores);
    for (let i = 0; i < 6; i++) {
      const x = ((i * 197 + t * 30) % (view.w + 80)) - 40
        + Math.sin(t * 2.3 + i * 2.9) * 20;
      const y = H * 0.5 + Math.sin(t * 1.9 + i * 3.3) * 54 + (i % 3) * 36;
      const flap = Math.abs(Math.sin(t * 12 + i * 2)) * 0.85 + 0.15;
      ctx.fillStyle = LIGHTS[(i + 2) % LIGHTS.length];
      for (const dir of [-1, 1]) { ctx.beginPath();
        ctx.ellipse(x + dir * 6.4 * flap, y, 7.4 * flap, 4.8, dir * 0.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#23202e'; ctx.beginPath();
      ctx.ellipse(x, y, 1.8, 5.2, 0, 0, 7); ctx.fill();
    }
    rep(pars[2], ox => drawCrowd(ctx, ox + BG_PERIOD * 0.76, H - 38, 300, 38, 24, t, 888, 0.76));
  } else if (kind === 'night') {
    rep(pars[2], ox => {
      drawCrowd(ctx, ox + BG_PERIOD * 0.5, H - 46, 340, 44, 44, t, 999, 0.84);
    });
    // Auto-Lichtspuren
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 ? -1 : 1, speed = 320 + i * 70;
      const span = view.w + 420;
      const x = dir > 0 ? ((t * speed + i * 560) % span) - 210
        : span - ((t * speed + i * 430) % span) - 210;
      const y = H - 84 + (i % 3) * 22;
      ctx.save(); ctx.translate(x - dir * 130, y); ctx.scale(dir, 1);
      ctx.strokeStyle = linGrad(ctx, 0, 0, 130, 0,
        [[0, 'rgba(255,220,150,0)'],
         [1, dir > 0 ? 'rgba(255,240,200,.9)'
          : 'rgba(255,80,80,.9)']]);
      ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(130, 0);
      ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#1c2447';
      ctx.beginPath(); ctx.ellipse(x, y - 5, 24, 8.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#9fd8f5'; ctx.fillRect(x - 12, y - 13, 22, 7);
    }
  }
  // Generische Voegel/Flugzeuge fuer ruhige Maps
  if (['meadow','desert','beach','sky','jungle'].includes(kind)) {
    const dir = 1, speed = 150;
    const span = view.w + 420;
    const x = ((t * speed + 800) % span) - 210;
    const y = Math.max(54, 74 + Math.sin(t * 0.8) * 8 - camY * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x - 84, y + 4); ctx.lineTo(x - 14, y); ctx.stroke();
    ctx.fillStyle = '#f4f8fc';
    ctx.beginPath(); ctx.ellipse(x, y, 16, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath();
    ctx.moveTo(x - 5, y - 2); ctx.lineTo(x - 14, y - 11); ctx.lineTo(x - 16, y - 1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = Math.sin(t * 7) > 0 ? '#ff4757' : '#7f1d2d';
    ctx.beginPath(); ctx.arc(x + 14, y, 2.7, 0, 7); ctx.fill();
  }
  void sky;
}

// ---------- Himmel: Sonne/Mond als eigene Objekte ----------
// Leon 2026-12-29 15:45: Nur EIN Mond bzw. EINE Sonne pro
// Map, nicht mehrere. Die Foto-Hintergruende enthalten
// deshalb KEINE eingebackene Sonnen-/Mondscheibe mehr (bei
// christmas/cyber/desert/fortress/ghost/ice/night/sky wurde
// die Scheibe aus dem Foto entfernt), sonst stuende neben
// dem dynamischen Objekt ein zweiter Koerper im Bild und
// die Spiegel-Kachelung wuerde ihn im Loop wiederholen.
// Gezeichnet wird genau ein dynamisches Objekt je Ansicht.
// Leon 2026-12-29 15:43: Mond und Sonne sind EIGENE Objekte
// (Layer vor dem Foto-Hintergrund, nicht ins Foto eingebacken)
// und passen sich dynamisch an Wolken und Wetter an: Wolken
// ziehen davor und verdecken sie, Regen/Schnee/Nebel daempfen
// Glow und Sichtbarkeit, die Szene wird dunkler, Strahlen und
// Schatten-Intensitaet folgen derselben Bedeckung.
export const CELESTIAL_PER_MAP = 1;
// Fotos, deren eingebackene Scheibe entfernt wurde:
export const BAKED_CELESTIAL_REMOVED = Object.freeze([
  'christmas','cyber','desert','fortress','ghost','ice',
  'night','sky']);
export const WEATHER_BY_KIND = Object.freeze({
  christmas:{type:'snow', base:0.55, dim:0.22, cloudSpeed:0.8, clouds:9},
  ice:      {type:'snow', base:0.45, dim:0.18, cloudSpeed:0.9, clouds:8},
  cyber:    {type:'rain', base:0.75, dim:0.34, cloudSpeed:1.7, clouds:10},
  night:    {type:'rain', base:0.5,  dim:0.26, cloudSpeed:1.4, clouds:9},
  ghost:    {type:'fog',  base:0.7,  dim:0.36, cloudSpeed:0.55, clouds:8},
  mushroom: {type:'fog',  base:0.45, dim:0.2,  cloudSpeed:0.6, clouds:7},
  jungle:   {type:'fog',  base:0.35, dim:0.16, cloudSpeed:0.7, clouds:7},
  volcano:  {type:'embers',base:0.55,dim:0.24, cloudSpeed:1.0, clouds:8},
  fortress: {type:'embers',base:0.4, dim:0.18, cloudSpeed:0.9, clouds:7},
  crystal:  {type:'clear',base:0.0,  dim:0.0,  cloudSpeed:0.5, clouds:0},
  underground:{type:'clear',base:0.0,dim:0.0,  cloudSpeed:0.5, clouds:0},
  desert:   {type:'clear',base:0.08, dim:0.03, cloudSpeed:0.8, clouds:4},
  beach:    {type:'clear',base:0.12, dim:0.04, cloudSpeed:1.0, clouds:5},
  meadow:   {type:'clear',base:0.15, dim:0.05, cloudSpeed:1.0, clouds:6},
  sky:      {type:'clear',base:0.2,  dim:0.06, cloudSpeed:1.15, clouds:7},
  castle:   {type:'fog',  base:0.4,  dim:0.2,  cloudSpeed:0.7, clouds:8},
  portal:   {type:'fog',  base:0.35, dim:0.16, cloudSpeed:0.8, clouds:7},
});
export function weatherState(kind, t = 0) {
  const w = WEATHER_BY_KIND[kind] || WEATHER_BY_KIND.night;
  // Wetter lebt: Intensitaet schwillt langsam an/ab (deterministisch)
  const wave = 0.5 + 0.5 * Math.sin(t / 47 + kind.length * 1.7)
    * Math.sin(t / 19 + 2.1);
  const intensity = Math.max(0, Math.min(1,
    w.base * (0.55 + 0.75 * wave)));
  return { type: w.type, intensity, dim: w.dim * intensity,
    cloudSpeed: w.cloudSpeed * (0.7 + intensity * 0.7),
    cloudCount: w.clouds };
}
function skyState(map, view, camX, camY, t) {
  const kind = decoKind(map.theme?.deco);
  const night = isNight(map);
  const bigMoon = kind === 'christmas' || kind === 'ghost' || kind === 'night';
  const bodyR = (night ? (bigMoon ? 128 : 74) : 86)
    * Math.min(1, Math.max(0.58, Math.min(view.w, view.h) / 540));
  const weather = weatherState(kind, t);
  // Position folgt dem Sonnen-/Mondstand der Schattenlogik:
  // Schatten fallen von der Lichtquelle weg (slope-Vorzeichen),
  // Hoehe aus dem Elevationswinkel. Langsamer Tageslauf.
  const base = (typeof LIGHT_BY_KIND !== 'undefined'
    && LIGHT_BY_KIND[kind]) || { slope: -0.7, elev: 44 };
  const slope = base.slope + Math.sin(t / 240) * 0.16;
  const bx = Math.max(view.w * 0.16, Math.min(view.w * 0.86,
    view.w / 2 - slope * view.w * 0.34 - camX * BG_PARALLAX.sky * 0.1));
  const by = Math.max(bodyR * 0.72,
    view.h * (0.52 - base.elev / 130) - camY * 0.015);
  // Wolken deterministisch driftend, Tempo/Dichte vom Wetter
  const clouds = [];
  for (let i = 0; i < weather.cloudCount; i++) {
    const speed = (7 + (i % 3) * 4.5) * weather.cloudSpeed;
    const span = view.w + 560;
    const x = ((i * 337 + t * speed) % span) - 280;
    // Einige Wolken ziehen gezielt ueber den Himmelskoerper
    const overBody = i % 3 === 0;
    const y = overBody ? by - 62 * (0.55 + (i % 3) * 0.2)
        + Math.sin(t * 0.09 + i * 2.3) * 14
      : 26 + (i % 4) * 52 + Math.sin(t * 0.11 + i * 2.3) * 9
        - camY * 0.015;
    const sc = (0.48 + (i % 3) * 0.22
      + (weather.type === 'rain' ? 0.16 : 0))
      * Math.min(1, Math.max(0.62, Math.min(view.w, view.h) / 540));
    clouds.push({ x, y, s: sc,
      variant: weather.type === 'rain' ? 2 : night ? 1
        : ['desert','beach','meadow'].includes(kind) ? 3 : 0,
      front: i % 2 === 0,
      alpha: 0.55 + weather.intensity * 0.45 });
  }
  // Bedeckung des Himmelskoerpers durch Front-Wolken
  let cover = 0;
  for (const cl of clouds) {
    if (!cl.front) continue;
    const cw = 300 * cl.s, ch = 108 * cl.s;
    const dx = Math.abs(cl.x + 150 * cl.s - bx) / (cw / 2 + bodyR * 0.72);
    const dy = Math.abs(cl.y + 62 * cl.s - by) / (ch / 2 + bodyR * 0.72);
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1) cover = Math.max(cover, (1 - d) * 1.25);
  }
  cover = Math.min(1, cover);
  // Sichtbarkeit/Glow: Wolken verdecken, Wetter (Regen/Schnee/
  // Nebel) daempft zusaetzlich. darkness steuert Szenen-
  // Verdunkelung, glow Strahlen + Schatten-Intensitaet.
  const obscured = Math.min(1, cover * 0.88 + weather.dim);
  const visibility = 1 - obscured;
  const glow = Math.pow(visibility, 1.5);
  const darkness = obscured * (night ? 0.52 : 0.34);
  return { kind, night, bigMoon, bx, by, bodyR, clouds, cover,
    weather, visibility, glow, darkness, slope,
    count: NO_CELESTIAL_KINDS.includes(kind) ? 0 : CELESTIAL_PER_MAP,
    body: NO_CELESTIAL_KINDS.includes(kind) ? null
      : night ? 'moon' : 'sun' };
}
export function celestialState(map, view = { w: 960, h: 540 },
    camX = 0, camY = 0, t = 0) {
  return skyState(map || { theme: {} }, view, camX, camY, t);
}
// Sonne/Mond als eigenes Objekt zeichnen: Hinter-Wolken ->
// Glow/Halo -> Koerper -> Front-Wolken davor -> Nebelbaender.
// Wird ueber dem Foto-Hintergrund UND in der prozeduralen
// Szene benutzt, damit es nie nur im Foto eingebacken ist.
export function drawCelestialBody(ctx, map, view, camX, camY, t,
    skyIn = null) {
  const sky = skyIn || skyState(map, view, camX, camY, t);
  if (NO_CELESTIAL_KINDS.includes(sky.kind)) return sky; // kein Himmelskoerper unter der Erde
  const drawCloud = cl => {
    if (cl.x + 360 * cl.s < 0 || cl.x > view.w) return; // Culling
    ctx.save(); ctx.globalAlpha = cl.alpha;
    ctx.drawImage(skyAsset(CLOUD_ASSETS[cl.variant])
      || cloudSprite(cl.variant), cl.x, cl.y, 360 * cl.s, 186 * cl.s);
    ctx.restore();
  };
  for (const cl of sky.clouds) if (!cl.front) drawCloud(cl);
  // Glow/Halo schrumpft und verblasst mit der Bedeckung
  if (sky.glow > 0.02) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const haloR = sky.bodyR * (2.1 + sky.glow * 1.5);
    const col = sky.night ? '190,215,255' : '255,226,150';
    const halo = radGrad(ctx, q8(sky.bx), q8(sky.by),
      Math.round(sky.bodyR * 0.4), q8(sky.bx), q8(sky.by),
      q8(haloR),
      [[0, `rgba(${col},${qA(0.42 * sky.glow)})`],
       [0.55, `rgba(${col},${qA(0.16 * sky.glow)})`],
       [1, `rgba(${col},0)`]]);
    ctx.fillStyle = halo;
    ctx.fillRect(sky.bx - haloR, sky.by - haloR, haloR * 2, haloR * 2);
    // Korona-Flackern (Sonne) bzw. Mondhof-Ring
    ctx.strokeStyle = `rgba(${col},${0.35 * sky.glow})`;
    ctx.lineWidth = sky.night ? 2.4 : 3.6;
    ctx.beginPath();
    ctx.arc(sky.bx, sky.by,
      sky.bodyR * (1.14 + Math.sin(t * 1.7) * 0.02), 0, 7);
    ctx.stroke();
    ctx.restore();
  }
  const img = skyAsset(sky.night ? 'moon' : 'sun')
    || (sky.night ? moonSprite() : sunSprite());
  const scale = sky.bodyR / (sky.night ? 128 : 86);
  ctx.save();
  // Wetter daempft den Koerper selbst; Front-Wolken verdecken
  // ihn danach zusaetzlich echt (darueber gezeichnet).
  ctx.globalAlpha = 0.3 + 0.7 * sky.visibility;
  ctx.drawImage(img, sky.bx - 200 * scale, sky.by - 200 * scale,
    400 * scale, 400 * scale);
  ctx.restore();
  for (const cl of sky.clouds) if (cl.front) drawCloud(cl);
  // Nebel-/Regen-Schleier vor dem Himmelskoerper
  if (sky.weather.type === 'fog' || sky.weather.type === 'rain') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const fy = sky.by + (i - 1) * sky.bodyR * 0.8
        + Math.sin(t * 0.16 + i * 2.4) * 16;
      const a = sky.weather.intensity * 0.3;
      const fog = linGrad(ctx, 0, q8(fy - 34), 0, q8(fy + 34),
        [[0, 'rgba(214,228,244,0)'],
         [0.5, `rgba(214,228,244,${qA(a)})`],
         [1, 'rgba(214,228,244,0)']]);
      ctx.fillStyle = fog; ctx.fillRect(0, fy - 34, view.w, 68);
    }
    ctx.restore();
  }
  return sky;
}

// ---------- Licht & Schatten (Leon 2026-12-29 15:37) -------
// Richtige Schattierungslogik: Jede Map hat einen festen
// Sonnen-/Mondstand (Azimut + Hoehe je Tageszeit/Thema), der
// langsam wandert. Schatten werden entlang der Lichtrichtung
// auf die darunterliegende Plattform/den Boden projiziert:
// Versatz = Fallhoehe * cot(Hoehenwinkel), weicher (Penumbra)
// und blasser mit wachsender Fallhoehe. Dazu volumetrische
// Sonnen-/Mondstrahlen (God Rays mit Staub) und Atmosphaere
// (Farbgrade + Vignette + Ambient Occlusion an Kanten).
export const LIGHT_BY_KIND = Object.freeze({
  // slope = Schattenversatz je Fallhoehe (Vorzeichen: Licht
  // kommt von links => Schatten faellt nach rechts = +).
  christmas: { slope:-0.85, elev:40, night:true,  intensity:0.62, color:'190,215,255' },
  cyber:     { slope:-0.55, elev:52, night:true,  intensity:0.5,  color:'200,180,255' },
  jungle:    { slope: 0.62, elev:56, night:false, intensity:1.0,  color:'255,240,190' },
  meadow:    { slope: 0.95, elev:36, night:false, intensity:0.95, color:'255,236,180' },
  ice:       { slope:-1.05, elev:28, night:false, intensity:0.85, color:'225,240,255' },
  desert:    { slope: 0.34, elev:68, night:false, intensity:1.0,  color:'255,244,205' },
  beach:     { slope:-0.8,  elev:43, night:false, intensity:0.95, color:'255,238,195' },
  volcano:   { slope: 0.9,  elev:31, night:true,  intensity:0.7,  color:'255,190,140' },
  castle:    { slope:-0.5,  elev:50, night:true,  intensity:0.55, color:'205,220,245' },
  ghost:     { slope:-0.75, elev:42, night:true,  intensity:0.6,  color:'195,225,255' },
  fortress:  { slope: 0.7,  elev:38, night:true,  intensity:0.65, color:'255,205,160' },
  crystal:   { slope: 0.22, elev:70, night:true,  intensity:0.55, color:'170,240,255' },
  underground:{ slope: 0.22, elev:70, night:true,  intensity:0.55, color:'170,240,255' },
  portal:    { slope:-0.45, elev:55, night:true,  intensity:0.6,  color:'210,200,255' },
  sky:       { slope: 0.55, elev:60, night:false, intensity:1.0,  color:'255,246,215' },
  mushroom:  { slope: 0.5,  elev:50, night:false, intensity:0.8,  color:'215,255,225' },
  night:     { slope:-0.7,  elev:44, night:true,  intensity:0.6,  color:'195,220,255' },
});
export function lightState(map, view = { w: 960, h: 540 },
    camX = 0, camY = 0, t = 0) {
  const kind = decoKind(map?.theme?.deco);
  const base = LIGHT_BY_KIND[kind] || LIGHT_BY_KIND.night;
  const sky = skyState(map || { theme:{} }, view, camX, camY, t);
  // Sonnenstand wandert langsam (Tageslauf in ~8 Minuten):
  // Schatten drehen/kuerzen sich sichtbar mit der Zeit.
  const drift = Math.sin(t / 240) * 0.16;
  const slope = base.slope + drift;
  const cover = NO_CELESTIAL_KINDS.includes(kind) ? 0 : sky.cover;
  // Schatten/Strahlen folgen Wolken+Wetter: bedeckt = blasse
  // Schatten, klare Sicht = volle Intensitaet (nie ganz 0).
  const intensity = base.intensity * (0.16 + 0.84 * sky.glow);
  // Lichtquelle IST das eigene Sonne/Mond-Objekt am Himmel.
  const bx = sky.bx, by = sky.by;
  return { kind, night: base.night, slope, elev: base.elev,
    intensity, color: base.color, cover, bx, by,
    weather: sky.weather, visibility: sky.visibility,
    glow: sky.glow, darkness: sky.darkness, body: sky.body,
    skyBx: sky.bx, skyBy: sky.by, bodyR: sky.bodyR,
    viewW: view.w, viewH: view.h };
}
// Schattenrichtung relativ zur Plattform (Leon 20:36):
// Steht Sonne/Mond links von ihr, faellt der Schatten nach
// rechts - und umgekehrt. Die Laenge folgt Fallhoehe und
// Elevation; nahe unter dem Koerper ist er kurz, weit
// seitlich davon lang. Kein fester Schatten darunter.
export function shadowSlopeForCaster(light, casterScreenX,
    casterScreenY = null) {
  if (!light || !Number.isFinite(light.bx) ||
      !Number.isFinite(casterScreenX))
    return light?.slope || 0;
  const viewW = light.viewW || 960;
  const dx = casterScreenX - light.bx;
  const elev = Math.max(18, Math.min(78, light.elev || 45));
  const maxSlope = Math.max(0.24, Math.min(1.35,
    1 / Math.tan(elev * Math.PI / 180)));
  // Horizontale Relativlage bestimmt Richtung + Staerke.
  // Kleine Mindestneigung in Basisrichtung verhindert, dass
  // der Wurf exakt als Ellipse unter der Plattform klebt.
  const rel = Math.max(-1, Math.min(1, dx / (viewW * 0.42)));
  let slope = rel * maxSlope;
  if (Math.abs(slope) < 0.09)
    slope = (dx < 0 ? -1 : dx > 0 ? 1 :
      Math.sign(light.slope || 1)) * 0.09;
  return slope;
}
// Schatten eines waagerechten Laufs (Plattform/Boden/Block)
// NUR auf einer echten Empfaengerflaeche darunter. clipX/
// clipW begrenzen ihn auf diese Flaeche (kein Schatten in
// Luft, Loch oder daneben). screenX/screenY sind die Lage
// des Werfers im Bild fuer die Sonne/Mond-Relativrichtung.
export function shadowBandPose(x, y, w, groundY, light,
    opts = {}) {
  const drop = Math.max(0, groundY - y);
  const slope = opts.slope ?? shadowSlopeForCaster(light,
    opts.screenX ?? (x + w / 2), opts.screenY ?? null);
  const offset = slope * drop;
  const penumbra = 3 + drop * 0.13;
  const alpha = Math.max(0, Math.min(0.58,
    0.58 * light.intensity * Math.exp(-drop / 460)));
  const rawX = x + offset - penumbra;
  const rawW = w + penumbra * 2;
  let drawX = rawX, drawW = rawW;
  if (Number.isFinite(opts.clipX) && Number.isFinite(opts.clipW)) {
    drawX = Math.max(rawX, opts.clipX);
    drawW = Math.max(0,
      Math.min(rawX + rawW, opts.clipX + opts.clipW) - drawX);
  }
  return { x: drawX, y: groundY, w: drawW, rawX, rawW,
    offset, drop, penumbra, alpha, slope,
    coreX: x + offset, coreW: w,
    clipX: opts.clipX ?? rawX, clipW: opts.clipW ?? rawW };
}
// online-201 Desktop-Lag: Schattenband als EIN gebackenes
// Alpha-Sprite statt Clip + 3 Gradienten + 12 Fuellungen je
// Empfaenger-Segment (dichte Plattform-Regionen erzeugten
// hunderte Gradienten/Fills je Frame). X/Y-Falloff ist im
// Sprite, Breite/Hoehe/Alpha kommen aus shadowBandPose.
function castShadowSprite() {
  return makeSprite('cast-shadow-band', 256, 32, g => {
    const img = g.createImageData(256, 32);
    for (let yy = 0; yy < 32; yy++) {
      const v = Math.pow(1 - yy / 32, 1.35);
      for (let xx = 0; xx < 256; xx++) {
        const u = xx / 255;
        const edge = Math.min(1, Math.min(u, 1 - u) / 0.16);
        const a = Math.round(255 * v * edge * edge * (3 - 2 * edge));
        const i = (yy * 256 + xx) * 4;
        img.data[i] = 4; img.data[i + 1] = 8; img.data[i + 2] = 18;
        img.data[i + 3] = a;
      }
    }
    g.putImageData(img, 0, 0);
  });
}
export function drawCastShadowBand(ctx, x, y, w, groundY, light,
    opts = {}) {
  const s = shadowBandPose(x, y, w, groundY, light, opts);
  if (s.alpha < 0.02 || s.drop < 2 || s.w < 1) return s;
  if (typeof document === 'undefined') return s;
  // Sichtbarer Ausschnitt des Bandes auf der Empfaenger-
  // flaeche: Quellrechteck entsprechend beschneiden, damit
  // der Schatten nicht ueber die Flaeche hinaushaengt.
  const grow = s.penumbra * 2.1;
  const gx = s.rawX - grow, gw = s.rawW + grow * 2;
  const cx0 = Math.max(gx, s.clipX);
  const cx1 = Math.min(gx + gw, s.clipX + s.clipW);
  if (cx1 - cx0 < 1) return s;
  const spr = castShadowSprite();
  ctx.save();
  ctx.globalAlpha = Math.min(1, s.alpha * 1.55);
  ctx.drawImage(spr, (cx0 - gx) / gw * 256, 0,
    (cx1 - cx0) / gw * 256, 32, cx0, s.y, cx1 - cx0, 18);
  ctx.restore();
  return s;
}
// online-201: Leiter-Kachel einmal je Akzentfarbe backen
// statt 4 Gradienten je sichtbarer Leiter-Kachel und Frame.
export function drawLadderTile(ctx, x, y, unit, accent = '#f97316') {
  if (typeof document === 'undefined') return;
  const spr = makeSprite('ladder|' + accent, 48, 48, g => {
    g.fillStyle = 'rgba(6,9,16,.38)';
    g.fillRect(13, 3, 5, 48); g.fillRect(35, 3, 5, 48);
    const rail = g.createLinearGradient(8, 0, 16, 0);
    rail.addColorStop(0, '#f8fafc'); rail.addColorStop(0.5, '#94a3b8');
    rail.addColorStop(1, '#334155');
    g.fillStyle = rail;
    g.fillRect(9, 0, 6, 48); g.fillRect(33, 0, 6, 48);
    g.fillStyle = accent;
    g.fillRect(9, 0, 2, 48); g.fillRect(33, 0, 2, 48);
    for (let r = 0; r < 3; r++) {
      const ry = 7 + r * 16;
      const rung = g.createLinearGradient(12, ry, 12, ry + 6);
      rung.addColorStop(0, '#e2e8f0'); rung.addColorStop(1, '#475569');
      g.fillStyle = rung; g.fillRect(12, ry, 24, 6);
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.fillRect(12, ry, 24, 1.6);
    }
  });
  ctx.drawImage(spr, x, y, unit, unit);
}
// Kontaktschatten von Character/Objekt: Ellipse auf der
// Oberflaeche darunter, versetzt nach Sonnenstand, groesser
// und blasser je hoeher das Objekt ueber dem Boden ist.
export function contactShadowPose(cx, feetY, groundY, light, w = 40) {
  const height = Math.max(0, groundY - feetY);
  return { x: cx + shadowSlopeForCaster(light, cx) * height, y: groundY + 4,
    rx: w * (0.62 + Math.min(1.15, height / 210)),
    ry: 6 + Math.min(7, height / 42),
    alpha: Math.max(0.05, 0.46 * light.intensity *
      Math.exp(-height / 300)), height };
}
export function drawContactShadow(ctx, cx, feetY, groundY, light, w = 40) {
  const s = contactShadowPose(cx, feetY, groundY, light, w);
  if (groundY == null || !Number.isFinite(groundY)) return s;
  ctx.save();
  const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, s.rx);
  grad.addColorStop(0, `rgba(4,8,18,${s.alpha})`);
  grad.addColorStop(0.62, `rgba(4,8,18,${s.alpha * 0.55})`);
  grad.addColorStop(1, 'rgba(4,8,18,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 7); ctx.fill();
  ctx.restore();
  return s;
}
// Volumetrische Sonnen-/Mondstrahlen: echte Strahlenbuendel
// von der Lichtquelle entlang der Lichtrichtung, mit
// Staubpartikeln darin. Wolkenbedeckung daempft sie.
export function drawLightRays(ctx, map, view, camX, camY, t) {
  const light = lightState(map, view, camX, camY, t);
  if (light.intensity < 0.04) return light;
  const kind = light.kind;
  // Quelle: Himmelskoerper (prozedural) bzw. Sonnenstand
  // (Foto-Maps, Sonne/Mond ist im Foto selbst).
  const sx = light.bx, sy = light.by;
  const dirLen = Math.hypot(light.slope, 1);
  const dx = light.slope / dirLen, dy = 1 / dirLen;
  const len = Math.hypot(view.w, view.h) * 1.25;
  const px = -dy, py = dx; // senkrecht zur Lichtrichtung
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = kind === 'jungle' || kind === 'mushroom' ? 9 : 7;
  for (let i = 0; i < rays; i++) {
    const spread = (i - (rays - 1) / 2) * view.w * 0.16;
    const flicker = 0.72 + 0.28 * Math.sin(t * 0.35 + i * 2.17) *
      Math.sin(t * 0.13 + i);
    const a = 0.21 * light.intensity * flicker *
      (kind === 'crystal' ? 0.7 : 1);
    if (a < 0.008) continue;
    const ox = sx + px * spread * 0.24, oy = sy + py * spread * 0.24;
    const w0 = 9 + (i % 3) * 7, w1 = w0 + view.w * 0.085;
    const ex = ox + dx * len + px * spread * 0.5;
    const ey = oy + dy * len + py * spread * 0.5;
    const grad = linGrad(ctx, q8(ox), q8(oy), q8(ex), q8(ey),
      [[0, `rgba(${light.color},${qA(a)})`],
       [0.55, `rgba(${light.color},${qA(a * 0.42)})`],
       [1, `rgba(${light.color},0)`]]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox - px * w0, oy - py * w0);
    ctx.lineTo(ox + px * w0, oy + py * w0);
    ctx.lineTo(ex + px * w1, ey + py * w1);
    ctx.lineTo(ex - px * w1, ey - py * w1);
    ctx.closePath(); ctx.fill();
  }
  // Staub/Glitzer in den Strahlen: Alpha-Buckets gebatcht,
  // Anzahl per Split-LOD
  const rng = seededRng(424243);
  const dust = [];
  const nDust = Math.round(70 * bgLod(view));
  for (let i = 0; i < nDust; i++) {
    const u = rng(), v = (rng() - 0.5) * view.w * 0.9;
    const drift = (t * (4 + rng() * 7)) % 60;
    const x = sx + dx * (u * len * 0.82 + drift) + px * v;
    const y = sy + dy * (u * len * 0.82 + drift) + py * v;
    const r = 1 + rng() * 1.7;
    if (x < 0 || x > view.w || y < 0 || y > view.h) continue;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.4 + i * 2.6));
    dust.push([x, y, r, `rgb(${light.color})`,
      0.34 * light.intensity * tw]);
  }
  fillCirclesBatched(ctx, dust);
  // Lichtschimmer um die Quelle
  const glow = radGrad(ctx, q8(sx), q8(Math.max(sy, 30)), 4,
    q8(sx), q8(Math.max(sy, 30)), q8(view.w * 0.52),
    [[0, `rgba(${light.color},${qA(0.38 * light.intensity)})`],
     [1, `rgba(${light.color},0)`]]);
  ctx.fillStyle = glow;
  ctx.fillRect(Math.max(0, sx - view.w * 0.52),
    Math.max(0, Math.max(sy, 30) - view.w * 0.52),
    view.w * 1.04, view.w * 1.04);
  ctx.restore();
  return light;
}
// Atmosphaere: Farbgrade nach Tageszeit + Vignette.
export function drawAtmosphere(ctx, map, view, camX, camY, t) {
  const light = lightState(map, view, camX, camY, t);
  // online-201: Grade+Vignette als EIN gebackenes Sprite je
  // Viewport/Licht-Bucket statt zwei Vollbild-Gradient-
  // Fuellungen je Frame (Desktop-Fillrate).
  if (typeof document !== 'undefined') {
    const spr = makeSprite(
      `atmo|${view.w}x${view.h}|${light.night ? 1 : 0}|${light.color}`,
      view.w, view.h, g => {
        const grade = g.createLinearGradient(0, 0, 0, view.h);
        grade.addColorStop(0, light.night
          ? 'rgba(24,38,84,0.16)' : `rgba(${light.color},0.10)`);
        grade.addColorStop(0.55, 'rgba(0,0,0,0)');
        grade.addColorStop(1, light.night
          ? 'rgba(4,8,24,0.30)' : 'rgba(38,26,10,0.18)');
        g.fillStyle = grade; g.fillRect(0, 0, view.w, view.h);
        const vig = g.createRadialGradient(view.w / 2, view.h / 2,
          Math.min(view.w, view.h) * 0.42, view.w / 2, view.h / 2,
          Math.max(view.w, view.h) * 0.78);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, `rgba(2,4,12,${light.night ? 0.42 : 0.3})`);
        g.fillStyle = vig; g.fillRect(0, 0, view.w, view.h);
      });
    ctx.drawImage(spr, 0, 0);
    return light;
  }
  return light;
}

function drawSky(ctx, map, camX, camY, view, t, sky, photoBack = false) {
  const theme = map.theme || {};
  const { kind, night } = sky;
  let top = theme.skyTop || '#20262e', bot = theme.skyBottom || '#2b3542';
  if (kind === 'christmas') { top = '#050f2e'; bot = '#1d4470'; }
  if (kind === 'cyber') { top = '#0d0626'; bot = '#4a1450'; }
  if (kind === 'crystal' || kind === 'underground') { top = '#070718'; bot = '#1d1d42'; }
  if (!photoBack) {
    const grad = linGrad(ctx, 0, 0, 0, view.h,
      [[0, top], [0.58, mixHex(top, bot, 0.55)], [1, bot]]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  }
  // Horizont-Gluehen (nicht unter der Erde: kein Himmel)
  if (!NO_CELESTIAL_KINDS.includes(kind)) {
  const hg = radGrad(ctx, q8(view.w * 0.72), q8(view.h * 0.92), 20,
    q8(view.w * 0.72), q8(view.h * 0.92), q8(view.w * 0.75),
    [[0, alpha(theme.sun || '#ffd95e', night ? 0.16 : 0.34)],
     [1, 'rgba(0,0,0,0)']]);
  ctx.fillStyle = hg;
  ctx.fillRect(Math.max(0, view.w * 0.72 - view.w * 0.75),
    Math.max(0, view.h * 0.92 - view.w * 0.75),
    view.w * 1.5, view.w * 1.5);
  }
  if (!NO_CELESTIAL_KINDS.includes(kind)) {
    // Sterne (nachts viele, tags kaum) mit Twinkle als
    // Perioden-Tile gebacken: 2 Layer (je halbe Dichte)
    // pulsieren gegenphasig = Twinkle, statt 150 fillRect
    // je Viewport. Split-LOD: nur ein Layer (halbe Dichte).
    {
      const nS = night ? 150 : 16;
      const starLayer = layer => makeSprite(
        `stars|${map.id || ''}|${night ? 1 : 0}|${layer}`,
        1024, 288, g => {
          const sr = seededRng(hashStr((map.id || '') + 'stars'));
          g.fillStyle = '#ffffff';
          for (let i = 0; i < nS; i++) {
            const x = sr() * 1024, y = sr() * 288;
            if (i % 2 !== layer) continue;
            const sz = i % 11 === 0 ? 2.6 : 1.5;
            g.fillRect(x, y, sz, sz);
            if (i % 17 === 0) { // Sternkreuz
              g.fillRect(x - 4, y + 0.6, 10, 1.1);
              g.fillRect(x + 0.6, y - 4, 1.1, 10);
            }
          }
        });
      const off = -(((camX * BG_PARALLAX.sky) % 1024) + 1024) % 1024;
      const layers = bgLod(view) < 0.75 ? [0] : [0, 1];
      for (const layer of layers) {
        const tw = 0.72 + 0.28 * Math.sin(t * 2.1 + layer * Math.PI);
        ctx.globalAlpha = (night ? 0.92 : 0.3) * tw;
        const img = starLayer(layer);
        for (let x = off - 1024; x < view.w; x += 1024)
          if (x + 1024 > 0)
            ctx.drawImage(img, x, 0, 1024, view.h * 0.66);
      }
      ctx.globalAlpha = 1;
    }
    // Nordlichter (Weihnachten/Eis/Nacht/Geist)
    if (['christmas','ice','night','ghost'].includes(kind)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const strength = kind === 'christmas' ? 1 : 0.55;
      const auroraImg = skyAsset('aurora');
      if (auroraImg) {
        ctx.globalAlpha = 0.92 * strength;
        const aw = view.w * 1.25, ah = aw * 523 / 1100;
        ctx.drawImage(auroraImg, -view.w * 0.12 + Math.sin(t * 0.07) * 26,
          -ah * 0.34 + Math.sin(t * 0.11) * 8, aw, ah);
        ctx.globalAlpha = 1;
      }
      for (let band = 0; band < 3; band++) {
        const baseY = 44 + band * 42;
        const cols = ['rgba(70,255,170,', 'rgba(60,220,255,', 'rgba(170,110,255,'];
        const grad2 = linGrad(ctx, 0, baseY - 26, 0, baseY + 118,
          [[0, cols[band] + `${0.38 * strength})`],
           [0.55, cols[band] + `${0.16 * strength})`],
           [1, cols[band] + '0)']]);
        ctx.fillStyle = grad2; ctx.beginPath();
        ctx.moveTo(-30, baseY + 118);
        for (let x = -30; x <= view.w + 30; x += 34) {
          const y = baseY + Math.sin(x * 0.008 + t * 0.42 + band * 1.9) * 30
            + Math.sin(x * 0.021 - t * 0.27 + band) * 13;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(view.w + 30, baseY + 118); ctx.closePath(); ctx.fill();
        // Vorhang-Streifen: EIN Pfad je Band (gebatcht),
        // Abstand per Split-LOD
        ctx.strokeStyle = cols[band] + `${0.2 * strength})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 0; x < view.w; x += 26 / bgLod(view)) {
          const y = baseY + Math.sin(x * 0.008 + t * 0.42 + band * 1.9) * 30
            + Math.sin(x * 0.021 - t * 0.27 + band) * 13;
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.sin(t * 0.8 + x * 0.05) * 7, y + 74);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    // Sonne/Mond eigenes Objekt, Wolken davor/dahinter,
    // Glow/Sichtbarkeit nach Wolken+Wetter (Leon 15:43)
    drawCelestialBody(ctx, map, view, camX, camY, t, sky);
    // Mond-/Sonnenstrahlen auf Landschaft/Schnee, gedaempft
    // durch dieselbe Bedeckung wie Glow und Schatten
    const beam = sky.glow * (night ? 0.26 : 0.22);
    if (beam > 0.03 && kind !== 'sky') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * view.w * 0.17;
        const grad3 = linGrad(ctx, q8(sky.bx), q8(sky.by),
          q8(sky.bx + spread - view.w * 0.24), view.h,
          [[0, night
            ? `rgba(205,225,255,${qA(beam * 0.5)})`
            : `rgba(255,236,170,${qA(beam * 0.55)})`],
           [1, 'rgba(255,255,255,0)']]);
        ctx.fillStyle = grad3; ctx.beginPath();
        ctx.moveTo(sky.bx - 14, sky.by + sky.bodyR * 0.5);
        ctx.lineTo(sky.bx + 14, sky.by + sky.bodyR * 0.5);
        ctx.lineTo(sky.bx + spread - view.w * 0.1, view.h);
        ctx.lineTo(sky.bx + spread - view.w * 0.42, view.h);
        ctx.closePath(); ctx.fill();
      }
      const spot = radGrad(ctx,
        q8(sky.bx - view.w * 0.22), q8(view.h * 0.94), 8,
        q8(sky.bx - view.w * 0.22), q8(view.h * 0.94),
        q8(view.w * 0.42),
        [[0, night
          ? `rgba(215,232,255,${qA(beam * 0.65)})`
          : `rgba(255,240,190,${qA(beam * 0.6)})`],
         [1, 'rgba(255,255,255,0)']]);
      ctx.fillStyle = spot; ctx.fillRect(0, 0, view.w, view.h);
      ctx.restore();
    }
  }
}
export function bgLayerY(viewH, camY, par, layer) {
  // Unterkante (inkl. Bodenabschluss) immer am Bildschirmrand
  const pinned = viewH - BG_LAYER_H;
  const free = pinned - camY * par * 0.55 + layer * 4;
  return Math.max(pinned, free);
}

// ---------- Photorealistische Hintergrund-Fotos (Leon) ----
// Eigene generierte Panorama-Assets je Kategorie (1600x900
// WebP, lazy nur die aktuelle Map, ~110-340 KB). Spiegel-
// Kachelung = nahtloser Loop ohne Naht/Ghosting. Bis das
// Foto geladen ist, bleibt die prozedurale Szene Fallback.
const photoAssets = {};
export const PHOTO_BG_KINDS = ['christmas','cyber','jungle','meadow',
  'ice','desert','beach','volcano','castle','ghost','fortress',
  'crystal','underground','portal','sky','mushroom','night'];
function photoAsset(kind) {
  if (typeof Image === 'undefined' || !PHOTO_BG_KINDS.includes(kind))
    return null;
  if (!photoAssets[kind]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = new URL('../assets/bg/' + kind + '.webp?v=' + ASSET_VERSION, import.meta.url).href;
    photoAssets[kind] = img;
  }
  const img = photoAssets[kind];
  return img.complete && img.naturalWidth ? img : null;
}
// Preload der gewaehlten Map + Charaktere (Runde 2B):
// Atlas (alle Frames), Renderbild und BG-Foto der Map
// laden schon bei der Auswahl statt erst beim ersten
// Zeichnen im Match (sonst Lade-Fallback/Band-Slicing und
// prozedurales BG in den ersten Sekunden). Alle Loader
// sind ueber ihre Caches dedupliziert, Mehrfachaufrufe
// sind billig. Rueckgabe = gestartete/angeforderte Srcs
// (in Node ohne Image: nur die Liste, kein Laden).
export function matchAssetSrcs(deco, characters) {
  const srcs = [];
  // Nur bekannte Deco: decoKind-Fallback 'night' wuerde
  // sonst fuer Random/unbekannt ein falsches BG laden.
  const kind = DECO_KIND[deco] ||
    (PHOTO_BG_KINDS.includes(deco) ? deco : null);
  if (kind && PHOTO_BG_KINDS.includes(kind))
    srcs.push('assets/bg/' + kind + '.webp?v=' + ASSET_VERSION);
  for (const id of new Set(characters || [])) {
    if (!CHAR_ART[id]) continue;
    srcs.push(atlasFor(id).src);
  }
  return srcs;
}
export function preloadMatchAssets({ deco = null,
    characters = [] } = {}) {
  const srcs = matchAssetSrcs(deco, characters);
  const kind = DECO_KIND[deco] ||
    (PHOTO_BG_KINDS.includes(deco) ? deco : null);
  if (kind) photoAsset(kind);
  for (const id of new Set(characters || [])) {
    if (!CHAR_ART[id]) continue;
    atlasImg(id);
  }
  return srcs;
}
export function photoTileWidth(img, h) {
  // farPhoto() liefert ein Canvas (width/height), kein Image
  // (naturalWidth/naturalHeight). Ohne Fallback wurde tileW
  // NaN und die Kachel-Schleife lief endlos -> Spiel fror ein,
  // START reagierte nicht (Leon 2026-12-29 15:59).
  const iw = img?.naturalWidth || img?.width || 0;
  const ih = img?.naturalHeight || img?.height || 0;
  const tileW = h * iw / ih;
  return Number.isFinite(tileW) && tileW > 0 ? tileW : 0;
}
function drawPhotoTiles(ctx, img, camX, par, view, y, h) {
  const tileW = photoTileWidth(img, h);
  if (!tileW || !Number.isFinite(view?.w)) return 0;
  const scroll = Number.isFinite(camX * par) ? camX * par : 0;
  const first = Math.floor(scroll / tileW);
  ctx.globalAlpha = 1; // opak, keine transparenten Objekte
  // Harte Obergrenze: ein Bildfehler darf nie wieder die
  // Hauptschleife (und damit START/Touch) blockieren.
  const maxTiles = Math.ceil(view.w / tileW) + 3;
  for (let n = 0, i = first; n < maxTiles; n++, i++) {
    const x = i * tileW - scroll;
    if (x >= view.w) break;
    if (((i % 2) + 2) % 2 === 1) { // Spiegel-Kachel: nahtlos
      ctx.save(); ctx.translate(x + tileW, y); ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, tileW, h); ctx.restore();
    } else ctx.drawImage(img, x, y, tileW, h);
  }
  return tileW;
}

function drawPhotoWeather(ctx, kind, camX, view, t, weather = null) {
  const snow = kind === 'christmas' || kind === 'ice';
  const rain = kind === 'cyber' || kind === 'night';
  const embers = kind === 'volcano' || kind === 'fortress';
  const flies = kind === 'mushroom' || kind === 'jungle'
    || kind === 'ghost' || kind === 'crystal' || kind === 'underground';
  const foggy = weather?.type === 'fog';
  if (!snow && !rain && !embers && !flies && !foggy) return;
  const inten = weather ? weather.intensity : 0.6;
  if (foggy) { // ziehende Nebelbaender, Dichte = Wetter
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const fy = view.h * (0.3 + i * 0.17)
        + Math.sin(t * 0.14 + i * 2.2) * 18;
      const fog = linGrad(ctx, 0, q8(fy - 42), 0, q8(fy + 42),
        [[0, 'rgba(216,230,246,0)'],
         [0.5, `rgba(216,230,246,${qA(0.34 * inten)})`],
         [1, 'rgba(216,230,246,0)']]);
      ctx.fillStyle = fog; ctx.fillRect(0, fy - 42, view.w, 84);
    }
    ctx.restore();
    if (!flies) return;
  }
  const rng = seededRng(777001);
  // Split-LOD: Partikelzahl mit Viewport-Flaeche skalieren
  const count = Math.round((rain ? 170 : 120) * (0.25 + inten)
    * bgLod(view));
  ctx.save();
  if (rain) {
    // Regen als EIN Pfad + EIN Stroke (vorher Stroke je Tropfen)
    ctx.strokeStyle = 'rgba(190,220,255,.38)'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const bx = rng(), by = rng(), sp = 0.5 + rng(), sz = 0.6 + rng();
      const x = ((bx * (view.w + 120) - t * 260 * sp - camX * BG_PARALLAX.weather)
        % (view.w + 120) + view.w + 120) % (view.w + 120) - 60;
      const y = ((by * view.h + t * 620 * sp) % view.h + view.h) % view.h;
      ctx.moveTo(x, y); ctx.lineTo(x - 5 * sz, y + 17 * sz);
    }
    ctx.stroke();
  } else {
    // Schnee/Glut/Gluehwuermchen nach Alpha-/Farb-Buckets
    const items = [];
    for (let i = 0; i < count; i++) {
      const bx = rng(), by = rng(), sp = 0.5 + rng(), sz = 0.6 + rng();
      const drift = snow ? Math.sin(t * 0.9 + i) * 22
        : Math.sin(t * (0.4 + sp * 0.5) + i * 1.7) * 34;
      const fall = snow ? t * 34 * sp : embers ? -t * 26 * sp
        : Math.sin(t * 0.6 + i) * 14;
      const x = ((bx * view.w + drift - camX * BG_PARALLAX.weather) % view.w + view.w)
        % view.w;
      const y = ((by * view.h + fall) % view.h + view.h) % view.h;
      const tw = flies ? 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i * 2.3)) : 1;
      const style = snow ? 'rgb(255,255,255)'
        : embers ? `rgb(255,${140 + (i % 3) * 20},40)`
        : 'rgb(190,255,170)';
      items.push([x, y, (snow ? 2.1 : 1.7) * sz, style,
        (snow ? 0.75 : 0.8) * tw]);
    }
    fillCirclesBatched(ctx, items);
  }
  ctx.restore();
}



// ---------- Realismus-Abstufung / Tiefen-Layer (Leon) ------
// Fern = photorealistisch (Foto, leicht unscharf + entsaettigt
// + Luftperspektive), Mitte = semi-real (malerische Silhouetten
// mit Verlauf/Textur), nah = cartoon (flache satte Farben, dicke
// Kontur) unten am Bildrand, ohne Gameplay zu verdecken.
// Alle Ebenen opak (nur Nebel/Haze darf leicht verdecken),
// Parallax steigt zur Kamera, bleibt aber < 1: der Spieler
// laeuft sichtbar an allem vorbei.
export const REALISM_LAYERS = [
  { id:'far-photo', realism:1.0, parMul:BG_PARALLAX.photo, blur:2, saturate:0.82 },
  { id:'photo-sky', realism:0.96, parMul:BG_PARALLAX.sky + 0.03 },
  { id:'old-scene-far', realism:0.42, parMul:BG_PARALLAX.old[0] },
  { id:'old-scene-mid-far', realism:0.38, parMul:BG_PARALLAX.old[1] },
  { id:'old-scene-mid-near', realism:0.34, parMul:BG_PARALLAX.old[2] },
  { id:'old-scene-near', realism:0.3, parMul:BG_PARALLAX.old[3] },
  { id:'background-ground', realism:0.18, parMul:BG_PARALLAX.ground },
  { id:'gameplay-cartoon', realism:0.0, parMul:1 },
];
const REALISM_PALETTES = {
  christmas:{mid:'#274b63',mid2:'#17334a',near:'#eaf6ff',acc:'#ff4757',acc2:'#ffd23e',shape:'pine'},
  ice:{mid:'#5d84a8',mid2:'#3d6288',near:'#ffffff',acc:'#7fe7ff',acc2:'#ff9ff3',shape:'pine'},
  cyber:{mid:'#1b2440',mid2:'#101830',near:'#232c52',acc:'#38e1ff',acc2:'#ff4fd8',shape:'tower'},
  night:{mid:'#26304d',mid2:'#171f36',near:'#2e3a5e',acc:'#ffd23e',acc2:'#ff8c42',shape:'tower'},
  jungle:{mid:'#1e5c38',mid2:'#123d26',near:'#2fbf4a',acc:'#ffd23e',acc2:'#ff6b9d',shape:'tree'},
  meadow:{mid:'#4a8f4f',mid2:'#2f6b3a',near:'#57d93d',acc:'#ff6b9d',acc2:'#ffd23e',shape:'tree'},
  mushroom:{mid:'#3d2b5c',mid2:'#281c42',near:'#7b4fd0',acc:'#ff6b9d',acc2:'#7dff9a',shape:'shroom'},
  desert:{mid:'#b98a4e',mid2:'#8f6535',near:'#f2c14e',acc:'#2fbf71',acc2:'#ff8c42',shape:'dune'},
  beach:{mid:'#3d8fa8',mid2:'#256b84',near:'#ffe29a',acc:'#ff6b9d',acc2:'#38e1ff',shape:'palm'},
  volcano:{mid:'#4a2b28',mid2:'#2e1a18',near:'#5c3530',acc:'#ff6b35',acc2:'#ffd23e',shape:'rock'},
  castle:{mid:'#4d4a63',mid2:'#33314a',near:'#6b6785',acc:'#ffd23e',acc2:'#ff4757',shape:'castle'},
  fortress:{mid:'#3d3a4a',mid2:'#262433',near:'#555168',acc:'#ff8c42',acc2:'#ffd23e',shape:'castle'},
  ghost:{mid:'#33304d',mid2:'#201d36',near:'#4a4570',acc:'#b8ffce',acc2:'#c9b8ff',shape:'castle'},
  crystal:{mid:'#2b3a63',mid2:'#1a2447',near:'#3d5a99',acc:'#7fe7ff',acc2:'#ff9ff3',shape:'crystal'},
  underground:{mid:'#2b3a63',mid2:'#1a2447',near:'#3d5a99',acc:'#7fe7ff',acc2:'#ff9ff3',shape:'crystal'},
  portal:{mid:'#3a2b5c',mid2:'#251a42',near:'#553d8f',acc:'#7dff9a',acc2:'#ff9ff3',shape:'crystal'},
  sky:{mid:'#7fb2dd',mid2:'#5d94c4',near:'#ffffff',acc:'#ffd23e',acc2:'#ff9ff3',shape:'cloud'},
};
export function realismPalette(kind){return REALISM_PALETTES[kind]||REALISM_PALETTES.night;}
const farPhotoCache=new Map();
function farPhoto(img,kind){
  if(typeof document==='undefined')return img;
  if(farPhotoCache.has(kind))return farPhotoCache.get(kind);
  try{
    const c=document.createElement('canvas');c.width=960;c.height=540;
    const g=c.getContext('2d');
    g.filter='blur(2px) saturate(0.82) brightness(1.04)';
    g.drawImage(img,-8,-8,976,556);
    farPhotoCache.set(kind,c);return c;
  }catch{return img;}
}
function layerOffset(camX,par,period){ return bgScreenOffset(camX,par,period); }
// Leon 2026-12-29 16:46: ganz hinten bleibt das
// photorealistische Foto. Davor kommen die ALTEN
// nicht-photorealistischen Szenen-Elemente (online-45/48:
// Maerkte, Huetten, Tuerme, Baeume, Tiere, Crowd) als Layer
// zwischen Realismus und Spielbereich. Ihr Hintergrundboden
// liegt etwa in Bildmitte, wenn der Spieler auf dem unteren
// Boden steht; darunter schliesst eine deckende Bodenebene
// harmonisch bis zum Bildschirmrand, ohne abgeschnittene
// Texturen, Naehte oder transparente Objekte. Mond/Sonne/
// Wolken/Sterne/Polarlichter bleiben photorealistisch davor
// bzw. dahinter als eigene Objekte (drawSky).
export function bgComposition(view = { w: 852, h: 393 }, camY = 900) {
  const h = Math.max(240, view.h || 393);
  const scale = Math.min(0.72, Math.max(0.44, h / 980));
  // camY gross = Kamera unten (Spieler auf unterem Boden):
  // Hintergrundboden/Markt etwa Bildmitte. Kamera hoeher:
  // Horizont sinkt sanft, nie sprunghaft.
  const lift = Math.min(1, Math.max(0, (900 - (camY || 0)) / 900));
  const groundY = h * (0.565 + lift * 0.035);
  // Foto-Y aus demselben lift ableiten (Drift-Fix): vorher
  // saettigte groundY ab camY 900, das Foto-Y
  // (min(20, camY*0,016)) erst ab 1250 - dazwischen driftete
  // das Foto 5,6 px gegen Markt/Boden. Jetzt bewegen sich
  // Foto und Szene proportional und saettigen gemeinsam,
  // Drift = 0. Amplitude 14 px ~ alter Wert bei camY 900
  // (14,4), damit die Komposition gleich bleibt.
  const viewH = view.h || 393;
  const photoH = viewH * 1.14;
  const photoOffset = -(1 - lift) * 14;
  return { scale, groundY, groundRatio: groundY / h, lift, h,
    horizonBaseY: h * 0.565,
    photoH, photoOffset, photoY: viewH - photoH + photoOffset,
    sceneTop: groundY - BG_SCENE_H * scale,
    period: BG_PERIOD * scale, oldLayers: 4,
    photoBack: true, skyPhoto: true, opaque: true };
}
const BG_GROUND = {
  christmas:['#dfeefc','#8fb0d4','#ffffff'], ice:['#e6f4ff','#93b8d8','#ffffff'],
  cyber:['#1a2342','#0b1026','#38e1ff'], night:['#273354','#111a30','#ffd23e'],
  jungle:['#2c6b3c','#123d26','#7dff9a'], meadow:['#63a854','#2f6b3a','#ffe29a'],
  mushroom:['#4a3670','#241a42','#ff9ff3'], desert:['#e3b96e','#9a6c36','#fff0c0'],
  beach:['#f0d48e','#b98d52','#7fe7ff'], volcano:['#5c3530','#241416','#ff8c42'],
  castle:['#5d5a75','#2e2c42','#ffd23e'], fortress:['#4d4a5e','#232130','#ff8c42'], underground:['#34497e','#16224a','#7fe7ff'],
  ghost:['#454168','#1d1a33','#b8ffce'], crystal:['#34497e','#16224a','#7fe7ff'],
  portal:['#4a3678','#211640','#7dff9a'], sky:['#ffffff','#a9cdec','#ffd23e'],
};
function drawBackgroundGroundPlane(ctx, kind, camX, view, comp, par) {
  const [top, bot, acc] = BG_GROUND[kind] || BG_GROUND.night;
  const horizon = x => comp.groundY + 10
    + Math.sin((x + camX * par) * 0.008) * 3
    + Math.sin((x + camX * par) * 0.021 + 1.7) * 1.6;
  const grad = linGrad(ctx, 0, q8(comp.groundY), 0, view.h,
    [[0, top], [0.24, shade(top, -0.16)], [1, bot]]);
  ctx.globalAlpha = 1; ctx.fillStyle = grad; ctx.beginPath();
  ctx.moveTo(0, view.h);
  for (let x = 0; x <= view.w; x += 24) ctx.lineTo(x, horizon(x));
  ctx.lineTo(view.w, view.h); ctx.closePath(); ctx.fill();
  // Weicher Kontaktschatten unter der alten Szene + Lichtkante:
  // verbindet Szene und Bodenebene ohne harte Schnittkante.
  const sh = linGrad(ctx, 0, q8(comp.groundY - 4), 0,
    q8(comp.groundY + 42),
    [[0, 'rgba(5,10,22,.34)'], [1, 'rgba(5,10,22,0)']]);
  ctx.fillStyle = sh; ctx.fillRect(0, comp.groundY - 4, view.w, 46);
  ctx.strokeStyle = alpha(acc, kind === 'cyber' ? 0.8 : 0.42);
  ctx.lineWidth = 2; ctx.beginPath();
  for (let x = 0; x <= view.w; x += 24) {
    const y = horizon(x); x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Perspektiv-Konturen + Textur, periodisch scrollend (nahtlos)
  for (let i = 1; i <= 4; i++) {
    const yy = comp.groundY + (view.h - comp.groundY) * (i / 5) ** 1.35;
    ctx.strokeStyle = `rgba(8,14,26,${0.16 - i * 0.02})`;
    ctx.lineWidth = 1 + i * 0.7; ctx.beginPath();
    for (let x = 0; x <= view.w; x += 28) {
      const y = yy + Math.sin((x + camX * par) * 0.01 + i * 2.1) * (2 + i);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Grosse weiche Bodenflecken/Wege + Sprenkel-Textur als
  // Perioden-Sprite gebacken (vorher 7 Flecken + 90 Ellipsen
  // je Periode und Viewport als Pfade). Sprite je (Kind,
  // Perioden-/Hoehen-Bucket, LOD-Bucket); gezeichnet wird
  // nur die sichtbare Periode + Nachbar (Culling).
  const planeH = Math.max(24, view.h - comp.groundY);
  const periodB = Math.max(240, Math.round(comp.period / 16) * 16);
  const planeB = Math.round(planeH / 16) * 16;
  const lodB = Math.round(_bgLod * 4) / 4;
  const spr = makeSprite(
    `ground|${kind}|${periodB}|${planeB}|${lodB}`,
    periodB, planeB, g => {
      const r = seededRng(4711 + kind.length * 97);
      for (let i = 0; i < 7; i++) {
        const x = r() * periodB;
        const u = r();
        const y = 18 + u * Math.max(12, planeB - 24);
        g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)'
          : 'rgba(5,10,22,.07)';
        g.beginPath();
        g.ellipse(x, y, 46 + u * 110, 7 + u * 20, 0, 0, 7);
        g.fill();
      }
      const r2 = seededRng(90210 + kind.length * 131);
      const n = Math.round(90 * lodB);
      for (let i = 0; i < n; i++) {
        const x = r2() * periodB;
        const u = r2();
        const y = 14 + u * u * Math.max(10, planeB - 18);
        g.fillStyle = i % 7 === 0 ? alpha(acc, 0.65)
          : i % 3 ? `rgba(255,255,255,${0.14 + u * 0.2})`
          : 'rgba(5,10,22,.18)';
        g.beginPath();
        g.ellipse(x, y, 1.4 + u * 4.6, 0.8 + u * 1.7, 0, 0, 7);
        g.fill();
      }
    });
  const off = layerOffset(camX, par, comp.period);
  for (let x = off - comp.period; x < view.w; x += comp.period)
    if (x + comp.period > 0)
      ctx.drawImage(spr, x, comp.groundY, comp.period, planeH);
}
function drawOldSceneLayers(ctx, map, camX, camY, view, t, pars, sky, comp) {
  _bgLod = bgLod(view);
  const kind = decoKind(map.theme?.deco);
  drawBackgroundGroundPlane(ctx, kind, camX, view, comp,
    BG_PARALLAX.ground);
  for (let layer = 0; layer < 4; layer++) {
    const img = layerCanvas(map, layer);
    const par = pars[layer];
    const period = comp.period;
    const off = layerOffset(camX, par, period);
    // Eigener Horizont je Tiefe (bgDepthLayerY, gedeckelt,
    // kein Stretch: natuerliche Ebenen-Hoehe wie bisher).
    const y = bgDepthLayerY(comp, layer);
    ctx.globalAlpha = 1; // alte Elemente deckend, nie transparent
    // Perf-Culling: nur sichtbare Perioden (vorher 3-4
    // drawImage je Ebene, davon 1-2 komplett offscreen).
    for (let x = off - period; x < view.w; x += period)
      if (x + period > 0)
        ctx.drawImage(img, x, y, period, BG_LAYER_H * comp.scale);
    if (layer < 2) { // nur Nebel darf leicht verdecken
      const mist = linGrad(ctx, 0,
        q8(comp.groundY - view.h * 0.34), 0, q8(comp.groundY + 8),
        [[0, 'rgba(226,238,250,0)'],
         [0.72, `rgba(226,238,250,${0.07 + layer * 0.04})`],
         [1, 'rgba(226,238,250,0)']]);
      ctx.fillStyle = mist;
      ctx.fillRect(0, comp.groundY - view.h * 0.34, view.w,
        view.h * 0.34 + 8);
    }
  }
  // Altes Leben (Crowd, Tiere, Schneemaenner, Fahrzeuge) auf
  // demselben Hintergrundboden: Szene-Koordinaten 720 = Boden.
  ctx.save();
  ctx.translate(0, comp.groundY - BG_SCENE_H * comp.scale);
  ctx.scale(comp.scale, comp.scale);
  drawBgLife(ctx, map, camX, camY,
    { w: view.w / comp.scale, h: BG_SCENE_H }, t, pars, sky,
    comp.scale, bgLod(view));
  ctx.restore();
}

export function drawBackdrop(ctx, map, camX, camY, view, t) {
  const pars = bgParallax(map.width || 80);
  const sky = skyState(map, view, camX, camY, t);
  const kind = decoKind(map.theme?.deco);
  const photo = photoAsset(kind);
  const comp = bgComposition(view, camY);
  if (photo) {
    // 1) Ganz hinten: photorealistisches Foto, opak, Spiegel-
    // Kachelung nahtlos, langsamstes Parallax.
    const h = comp.photoH;
    // Foto-Y an lift gekoppelt (s. bgComposition, Drift-Fix)
    drawPhotoTiles(ctx, farPhoto(photo, kind), camX, BG_PARALLAX.photo,
      view, comp.photoY, h);
    const haze = linGrad(ctx, 0, Math.round(view.h * 0.3), 0, view.h,
      [[0, 'rgba(214,230,248,0)'],
       [0.7, 'rgba(214,230,248,.14)'],
       [1, 'rgba(214,230,248,.04)']]);
    ctx.fillStyle = haze;
    ctx.fillRect(0, view.h * 0.3, view.w, view.h * 0.7);
  }
  // 2) Photorealistischer Himmel: Sternenhimmel, Polarlichter,
  // eigener Mond/eigene Sonne VOR dem Foto, eigene Wolken
  // davor/dahinter; ganzer Mond bedeckt = sehr dunkel.
  // Ohne Foto (Lade-Fallback) kommt der Farbverlauf dazu.
  drawSky(ctx, map, camX, camY, view, t, sky, !!photo);
  // 3) Alte nicht-photorealistische Elemente + Leben auf dem
  // Hintergrundboden etwa in Bildmitte, Bodenebene bis unten.
  drawOldSceneLayers(ctx, map, camX, camY, view, t, pars, sky, comp);
  // 4) Wetter photorealistisch davor: Regen/Schnee/Nebel/Glut.
  drawPhotoWeather(ctx, kind, camX, view, t, sky.weather);
  if (sky.darkness > 0.02 && !NO_CELESTIAL_KINDS.includes(sky.kind)) {
    ctx.fillStyle = `rgba(6,10,26,${sky.darkness})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  drawLightRays(ctx, map, view, camX, camY, t);
  drawAtmosphere(ctx, map, view, camX, camY, t);
}
// ---------- Boden: zusammenhaengende Strukturen (Leon) ------
// Kein Block neben Block: Zusammenhaengendes Terrain (#) und
// Plattformen (=) werden als EIN Lauf gezeichnet. Muster
// laufen in Weltkoordinaten ueber alte Tile-Grenzen hinweg
// (Schichten, Wurzeln, Risse, Leitungen, lange Steinlagen),
// nur wirklich freie Kanten bekommen eine Kantenbehandlung.
// Der unterste Boden wird vom Renderer bis zum Bildschirmrand
// verlaengert (run.h), damit nie eine Luecke darunter bleibt.
export function terrainMaterial(theme = {}) {
  const k = decoKind(theme.deco);
  if (['meadow','jungle','mushroom'].includes(k)) return 'earth';
  if (['christmas','ice','sky'].includes(k)) return 'snow';
  if (['desert','beach'].includes(k)) return 'sand';
  if (['castle','fortress','ghost'].includes(k)) return 'stone';
  if (['volcano','crystal','underground','portal'].includes(k)) return 'rock';
  return 'tech'; // night, cyber, arena
}
const hash2 = (x, y, s = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^
    Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
};
function terrainSegments(cells, key) {
  const segs = [];
  for (const c of cells) {
    if (!c[key]) continue;
    const last = segs[segs.length - 1];
    if (last && Math.abs(last.x + last.w - c.x) < 0.5) last.w += c.w;
    else segs.push({ x: c.x, w: c.w });
  }
  return segs;
}
function drawTerrainRunRaw(ctx, run, theme = {}, t = 0) {
  const { x, y, w, h, unit } = run;
  const cells = run.cells?.length ? run.cells
    : [{ x, w, aboveEmpty: true, belowEmpty: true,
         leftEmpty: true, rightEmpty: true }];
  const mat = terrainMaterial(theme);
  const top = theme.top || '#2fbf4a';
  const ground = mat === 'snow' ? '#a9cbe8'
    : mat === 'sand' ? '#d9b06a'
    : (theme.ground || '#8a4f24');
  const accent = theme.accent || '#ff4f7b';
  const wx0 = run.worldX ?? x, wy0 = run.worldY ?? y;
  const topSegs = terrainSegments(cells, 'aboveEmpty');
  const botSegs = terrainSegments(cells, 'belowEmpty');
  // 2.5D-Oberflaeche nur an freier Oberkante, als ein Stueck
  const dx3 = 9, dy3 = 9;
  for (const s of topSegs) {
    const tg = linGrad(ctx, q8(s.x), y - dy3, q8(s.x + s.w), y,
      [[0, shade(top, 0.55)], [1, shade(top, 0.34)]]);
    ctx.fillStyle = tg; ctx.beginPath();
    ctx.moveTo(s.x, y); ctx.lineTo(s.x + dx3, y - dy3);
    ctx.lineTo(s.x + s.w + dx3, y - dy3); ctx.lineTo(s.x + s.w, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(s.x + dx3, y - dy3);
    ctx.lineTo(s.x + s.w + dx3, y - dy3); ctx.stroke();
  }
  if (cells[cells.length - 1].rightEmpty) { // freie rechte Seite
    const sg = linGrad(ctx, q8(x + w), y, q8(x + w + dx3), y,
      [[0, shade(ground, -0.3)], [1, shade(ground, -0.52)]]);
    ctx.fillStyle = sg; ctx.beginPath();
    ctx.moveTo(x + w, y); ctx.lineTo(x + w + dx3, y - dy3);
    ctx.lineTo(x + w + dx3, y + h - dy3); ctx.lineTo(x + w, y + h);
    ctx.closePath(); ctx.fill();
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const base = linGrad(ctx, 0, q8(y), 0,
    q8(y + Math.max(h, unit * 2)),
    [[0, shade(ground, 0.24)], [0.45, ground],
     [1, shade(ground, -0.42)]]);
  ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
  const sx = wx => x + (wx - wx0); // Welt -> Bildschirm
  const sy = wy => y + (wy - wy0);
  if (mat === 'earth') {
    // Erdschichten als durchgehende Wellen, Wurzeln + Steine
    for (let row = Math.floor(wy0 / 36) - 1;
         row * 36 < wy0 + h + 36; row++) {
      const yy = row * 36 + 24;
      ctx.strokeStyle = row % 2 ? 'rgba(40,20,8,.38)'
        : 'rgba(255,220,170,.16)';
      ctx.lineWidth = row % 2 ? 7 : 3;
      ctx.beginPath();
      for (let wx = Math.floor(wx0 / 24) * 24; wx <= wx0 + w + 24; wx += 24) {
        const py = sy(yy + Math.sin(wx * 0.018 + row * 1.7) * 5);
        wx === Math.floor(wx0 / 24) * 24
          ? ctx.moveTo(sx(wx), py) : ctx.lineTo(sx(wx), py);
      }
      ctx.stroke();
    }
    // online-201: Wurzeln/Steine als je EIN Pfad statt
    // beginPath+stroke/fill je Einzelobjekt (Desktop-Lag in
    // dichten Erd-Regionen, z. B. Jungle/Grasland).
    ctx.strokeStyle = 'rgba(62,36,16,.75)'; ctx.lineCap = 'round';
    ctx.lineWidth = 2.6; ctx.beginPath();
    const rootThin = [];
    for (let i = Math.floor(wx0 / 67) - 1; i * 67 < wx0 + w + 67; i++) {
      const rx = i * 67 + hash2(i, 3, 7) * 34;
      const ry = wy0 + 8 + hash2(i, 5, 7) * Math.max(20, h - 24);
      ctx.moveTo(sx(rx), sy(ry));
      ctx.quadraticCurveTo(sx(rx + 16), sy(ry + 18),
        sx(rx + 34 + hash2(i, 9) * 22), sy(ry + 30));
      rootThin.push([rx, ry]);
    }
    ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath();
    for (const [rx, ry] of rootThin) {
      ctx.moveTo(sx(rx + 14), sy(ry + 15));
      ctx.quadraticCurveTo(sx(rx + 8), sy(ry + 28), sx(rx - 4), sy(ry + 40));
    }
    ctx.stroke();
    for (const lightStone of [true, false]) {
      ctx.fillStyle = lightStone
        ? 'rgba(255,226,180,.20)' : 'rgba(30,16,6,.28)';
      ctx.beginPath();
      for (let i = Math.floor(wx0 / 53) - 1; i * 53 < wx0 + w + 53; i++)
        for (let j = Math.floor(wy0 / 43) - 1; j * 43 < wy0 + h + 43; j++) {
          if ((hash2(i, j, 19) > 0.5) !== lightStone) continue;
          const px = i * 53 + hash2(i, j, 11) * 38;
          const py = j * 43 + 18 + hash2(i, j, 13) * 24;
          const r = 3 + hash2(i, j, 17) * 6;
          ctx.moveTo(sx(px) + r * 1.5, sy(py));
          ctx.ellipse(sx(px), sy(py), r * 1.5, r, 0.4, 0, 7);
        }
      ctx.fill();
    }
  } else if (mat === 'snow') {
    for (let row = Math.floor(wy0 / 34) - 1;
         row * 34 < wy0 + h + 34; row++) {
      const yy = row * 34 + 22;
      ctx.strokeStyle = row % 2 ? 'rgba(90,150,210,.34)'
        : 'rgba(255,255,255,.5)';
      ctx.lineWidth = row % 2 ? 5 : 2.4;
      ctx.beginPath();
      for (let wx = Math.floor(wx0 / 24) * 24; wx <= wx0 + w + 24; wx += 24) {
        const py = sy(yy + Math.sin(wx * 0.02 + row) * 4);
        wx === Math.floor(wx0 / 24) * 24
          ? ctx.moveTo(sx(wx), py) : ctx.lineTo(sx(wx), py);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70,130,190,.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = Math.floor(wx0 / 89) - 1; i * 89 < wx0 + w + 89; i++) {
      let px = i * 89 + hash2(i, 2, 23) * 40;
      let py = wy0 + 14 + hash2(i, 4, 23) * Math.max(16, h - 30);
      ctx.moveTo(sx(px), sy(py));
      for (let sgm = 0; sgm < 4; sgm++) {
        px += 12 + hash2(i, sgm, 29) * 16;
        py += (hash2(i, sgm, 31) - 0.35) * 18;
        ctx.lineTo(sx(px), sy(py));
      }
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    for (let i = Math.floor(wx0 / 29) - 1; i * 29 < wx0 + w + 29; i++)
      for (let j = Math.floor(wy0 / 37) - 1; j * 37 < wy0 + h + 37; j++)
        if (hash2(i, j, 37) > 0.55)
          ctx.rect(sx(i * 29 + hash2(i, j) * 20),
            sy(j * 37 + hash2(i, j, 3) * 26), 2.2, 2.2);
    ctx.fill();
  } else if (mat === 'sand') {
    for (let row = Math.floor(wy0 / 26) - 1;
         row * 26 < wy0 + h + 26; row++) {
      const yy = row * 26 + 18;
      ctx.strokeStyle = row % 2 ? 'rgba(146,94,32,.34)'
        : 'rgba(255,240,200,.42)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let wx = Math.floor(wx0 / 20) * 20; wx <= wx0 + w + 20; wx += 20) {
        const py = sy(yy + Math.sin(wx * 0.045 + row * 2.1) * 3.4);
        wx === Math.floor(wx0 / 20) * 20
          ? ctx.moveTo(sx(wx), py) : ctx.lineTo(sx(wx), py);
      }
      ctx.stroke();
    }
    for (const lightShell of [true, false]) {
      ctx.fillStyle = lightShell
        ? 'rgba(255,248,230,.8)' : 'rgba(120,76,28,.30)';
      ctx.beginPath();
      for (let i = Math.floor(wx0 / 61) - 1; i * 61 < wx0 + w + 61; i++)
        for (let j = Math.floor(wy0 / 47) - 1; j * 47 < wy0 + h + 47; j++) {
          if ((hash2(i, j, 47) > 0.72) !== lightShell) continue;
          const px = i * 61 + hash2(i, j, 41) * 42;
          const py = j * 47 + 16 + hash2(i, j, 43) * 28;
          ctx.moveTo(sx(px) + 4.5, sy(py));
          ctx.ellipse(sx(px), sy(py), 4.5, 2.6, hash2(i, j) * 3, 0, 7);
        }
      ctx.fill();
    }
  } else if (mat === 'stone') {
    // Lange Steinlagen (3 Tiles), Fugen versetzt, keine
    // Einzelblock-Rahmen mehr.
    const courseH = 30, blockW = unit * 3;
    for (let row = Math.floor(wy0 / courseH) - 1;
         row * courseH < wy0 + h + courseH; row++) {
      const yy = row * courseH;
      ctx.fillStyle = row % 2 ? 'rgba(255,255,255,.05)'
        : 'rgba(0,0,0,.10)';
      ctx.fillRect(x, sy(yy), w, courseH);
      ctx.strokeStyle = 'rgba(8,10,18,.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, sy(yy)); ctx.lineTo(x + w, sy(yy));
      ctx.stroke();
      const off = (row % 2) * blockW * 0.5;
      for (let bx = Math.floor((wx0 - off) / blockW) * blockW + off;
           bx < wx0 + w + blockW; bx += blockW) {
        ctx.beginPath(); ctx.moveTo(sx(bx), sy(yy));
        ctx.lineTo(sx(bx), sy(yy + courseH)); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.13)';
        ctx.fillRect(sx(bx) + 3, sy(yy) + 3, blockW - 6, 2);
      }
    }
    ctx.strokeStyle = 'rgba(10,12,20,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = Math.floor(wx0 / 113) - 1; i * 113 < wx0 + w + 113; i++) {
      let px = i * 113 + hash2(i, 6, 53) * 60;
      let py = wy0 + 10 + hash2(i, 8, 53) * Math.max(14, h - 24);
      ctx.moveTo(sx(px), sy(py));
      for (let sgm = 0; sgm < 3; sgm++) {
        px += (hash2(i, sgm, 59) - 0.3) * 22; py += 11;
        ctx.lineTo(sx(px), sy(py));
      }
    }
    ctx.stroke();
  } else if (mat === 'rock') {
    // Fels-Facetten + durchgehende Leucht-Adern/Lava-Risse
    for (const lightFacet of [true, false]) {
      ctx.fillStyle = lightFacet
        ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.20)';
      ctx.beginPath();
      for (let i = Math.floor(wx0 / 71) - 1; i * 71 < wx0 + w + 71; i++)
        for (let j = Math.floor(wy0 / 57) - 1; j * 57 < wy0 + h + 57; j++) {
          if ((hash2(i, j, 71) > 0.5) !== lightFacet) continue;
          const px = i * 71 + hash2(i, j, 61) * 30;
          const py = j * 57 + hash2(i, j, 67) * 26;
          ctx.moveTo(sx(px), sy(py));
          ctx.lineTo(sx(px + 34 + hash2(i, j) * 26), sy(py + 8));
          ctx.lineTo(sx(px + 22), sy(py + 30 + hash2(i, j, 3) * 18));
          ctx.lineTo(sx(px - 12), sy(py + 24));
          ctx.closePath();
        }
      ctx.fill();
    }
    for (let i = Math.floor(wx0 / 97) - 1; i * 97 < wx0 + w + 97; i++) {
      let px = i * 97 + hash2(i, 1, 73) * 44;
      let py = wy0 + 12 + hash2(i, 2, 73) * Math.max(14, h - 28);
      const pts = [[px, py]];
      for (let sgm = 0; sgm < 5; sgm++) {
        px += 13 + hash2(i, sgm, 79) * 18;
        py += (hash2(i, sgm, 83) - 0.42) * 22;
        pts.push([px, py]);
      }
      for (const [lw, col] of [[5, alpha(accent, 0.28)],
                               [2.2, accent], [1, 'rgba(255,255,255,.85)']]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
        ctx.beginPath();
        pts.forEach(([qx, qy], qi) => qi
          ? ctx.lineTo(sx(qx), sy(qy)) : ctx.moveTo(sx(qx), sy(qy)));
        ctx.stroke();
      }
    }
  } else { // tech: lange Panels, Leitungen, Lichter
    const panelW = unit * 4, panelH = 42;
    const rivets = [];
    for (let row = Math.floor(wy0 / panelH) - 1;
         row * panelH < wy0 + h + panelH; row++) {
      const yy = row * panelH;
      ctx.fillStyle = row % 2 ? 'rgba(255,255,255,.045)'
        : 'rgba(0,0,0,.13)';
      ctx.fillRect(x, sy(yy), w, panelH);
      ctx.strokeStyle = 'rgba(6,10,20,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, sy(yy)); ctx.lineTo(x + w, sy(yy));
      ctx.stroke();
      const off = (row % 2) * panelW * 0.5;
      for (let bx = Math.floor((wx0 - off) / panelW) * panelW + off;
           bx < wx0 + w + panelW; bx += panelW) {
        ctx.beginPath(); ctx.moveTo(sx(bx), sy(yy));
        ctx.lineTo(sx(bx), sy(yy + panelH)); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.fillRect(sx(bx) + 4, sy(yy) + 4, panelW - 8, 2);
        rivets.push([bx, yy]);
      }
    }
    ctx.fillStyle = 'rgba(6,10,20,.45)';
    ctx.beginPath();
    for (const [bx, yy] of rivets)
      for (const [rx, ry] of [[10, 10], [panelW - 10, 10],
                              [10, panelH - 8], [panelW - 10, panelH - 8]]) {
        ctx.moveTo(sx(bx + rx) + 1.8, sy(yy + ry));
        ctx.arc(sx(bx + rx), sy(yy + ry), 1.8, 0, 7);
      }
    ctx.fill();
    // Durchgehende Energie-Leitung ueber den ganzen Lauf
    const ly = y + Math.min(h - 8, 30);
    ctx.strokeStyle = alpha(accent, 0.30); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, ly); ctx.lineTo(x + w, ly); ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x, ly); ctx.lineTo(x + w, ly); ctx.stroke();
    for (let bx = run.skipTechPulse ? wx0 + w + 96
          : Math.floor(wx0 / 96) * 96 + 48; bx < wx0 + w + 96; bx += 96) {
      const pulse = 0.55 + Math.sin(t * 3 + bx * 0.05) * 0.35;
      ctx.fillStyle = alpha(accent, pulse);
      ctx.beginPath(); ctx.arc(sx(bx), ly, 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(sx(bx), ly, 1.4, 0, 7); ctx.fill();
    }
  }
  // Oberflaechen-Kappe nur auf freier Oberkante, durchgehend
  for (const s of topSegs) {
    const cg = linGrad(ctx, 0, q8(y), 0, q8(y + 15),
      [[0, shade(top, 0.5)], [0.55, top], [1, shade(top, -0.3)]]);
    ctx.fillStyle = cg; ctx.fillRect(s.x, y, s.w, 14);
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.fillRect(s.x, y, s.w, 2.6);
    if (mat === 'earth') { // Grashalme/Blueten am Stueck
      ctx.strokeStyle = shade(top, 0.38); ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      const wxStart = wx0 + (s.x - x), wxEnd = wxStart + s.w;
      ctx.beginPath();
      const flowers = [];
      for (let gx = Math.floor(wxStart / 13) * 13; gx < wxEnd + 13; gx += 13) {
        const jx = gx + hash2(gx, 4, 89) * 8;
        ctx.moveTo(sx(jx), y + 4);
        ctx.quadraticCurveTo(sx(jx) + 2, y - 3,
          sx(jx) + (hash2(gx, 6, 89) - 0.5) * 7, y - 6 - hash2(gx, 8, 89) * 5);
        if (hash2(gx, 10, 89) > 0.86) flowers.push(sx(jx) + 3);
      }
      ctx.stroke();
      if (flowers.length) {
        ctx.fillStyle = accent; ctx.beginPath();
        for (const fx of flowers) {
          ctx.moveTo(fx + 2.4, y - 5);
          ctx.arc(fx, y - 5, 2.4, 0, 7);
        }
        ctx.fill();
      }
    } else if (mat === 'tech' || mat === 'rock') {
      ctx.fillStyle = alpha(accent, 0.9);
      ctx.fillRect(s.x, y + 14, s.w, 2.2);
    } else if (mat === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath();
      for (let gx = Math.floor((wx0 + s.x - x) / 37) * 37;
           gx < wx0 + s.x - x + s.w + 37; gx += 37) {
        const ex = sx(gx + hash2(gx, 2, 97) * 18);
        ctx.moveTo(ex + 13, y + 3);
        ctx.ellipse(ex, y + 3, 13, 3.6, 0, 0, 7);
      }
      ctx.fill();
    }
  }
  // Freie Seiten: nur Aussenrand, nie Tile-Fugen innen
  if (cells[0].leftEmpty) {
    ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x, y, 4, h);
    ctx.fillStyle = 'rgba(6,9,16,.28)'; ctx.fillRect(x, y, 1.6, h);
  }
  if (cells[cells.length - 1].rightEmpty) {
    ctx.fillStyle = 'rgba(6,9,16,.30)'; ctx.fillRect(x + w - 5, y, 5, h);
  }
  // Unterseite freier Abschnitte abdunkeln
  for (const s of botSegs) {
    const ug = linGrad(ctx, 0, q8(y + h - 12), 0, q8(y + h),
      [[0, 'rgba(6,9,16,0)'], [1, 'rgba(6,9,16,.5)']]);
    ctx.fillStyle = ug; ctx.fillRect(s.x, y + h - 12, s.w, 12);
  }
  ctx.restore();
  // Vollstaendige Tropfen/Wurzeln unter freier Unterseite
  for (const s of botSegs) {
    ctx.fillStyle = mat === 'snow' ? 'rgba(220,240,255,.92)'
      : shade(ground, -0.28);
    ctx.beginPath();
    const wxStart = wx0 + (s.x - x);
    for (let gx = Math.floor(wxStart / 41) * 41;
         gx < wxStart + s.w + 41; gx += 41) {
      const jx = sx(gx + hash2(gx, 12, 101) * 22);
      if (jx < s.x + 4 || jx > s.x + s.w - 4) continue;
      const len = 7 + hash2(gx, 14, 101) * 9;
      ctx.moveTo(jx - 3.4, y + h); ctx.lineTo(jx, y + h + len);
      ctx.lineTo(jx + 3.4, y + h); ctx.closePath();
    }
    ctx.fill();
  }
}
// online-201 Desktop-Lag in bestimmten Map-Regionen:
// Terrain-Laeufe wurden jeden Frame komplett prozedural
// neu gemalt (Wellen, Wurzeln, Steine, Grashalme: bis
// ~6.400 Canvas-Ops in dichten Regionen wie Jungle).
// Jetzt wird jeder Lauf in weltfesten 384px-Chunks einmal
// gebacken und danach nur noch als drawImage gezeichnet.
// Optik exakt wie vorher (gleicher Raw-Painter), Mechanik
// unveraendert. Tech-Material bleibt live (Puls-Lichter).
const _terrainChunkCache = new Map();
export const DESKTOP_LAG_SPEC = Object.freeze({
  version: 'online-201', verticalCulling: true,
  terrainChunkCache: true, platformChunkCache: true,
  shadowBandSprite: true, ladderSprite: true,
  atmosphereSprite: true, mechanicsChanged: false });
export const TERRAIN_CHUNK_SPEC = Object.freeze({
  version: 'online-201', chunkW: 384, cacheMax: 384,
  cachedMaterials: Object.freeze(['earth','snow','sand','stone','rock','tech']) });
export function drawTerrainRun(ctx, run, theme = {}, t = 0) {
  const mat = terrainMaterial(theme);
  if (typeof document === 'undefined' ||
      !(run.w > 0) || !(run.h > 0) || run.h > 640)
    return drawTerrainRunRaw(ctx, run, theme, t);
  const cells = run.cells?.length ? run.cells
    : [{ x: run.x, w: run.w, aboveEmpty: true, belowEmpty: true,
         leftEmpty: true, rightEmpty: true }];
  const wx0 = run.worldX ?? run.x, wy0 = run.worldY ?? run.y;
  const top = theme.top || '#2fbf4a';
  const ground = mat === 'snow' ? '#a9cbe8'
    : mat === 'sand' ? '#d9b06a' : (theme.ground || '#8a4f24');
  const accent = theme.accent || '#ff4f7b';
  const CH = TERRAIN_CHUNK_SPEC.chunkW, PADX = 12, PADY = 14;
  let done = 0;
  while (done < run.w) {
    const pieceWorldX = wx0 + done;
    const chunkEnd = (Math.floor(pieceWorldX / CH) + 1) * CH;
    const pieceW = Math.min(run.w - done, chunkEnd - pieceWorldX);
    const pieceX = run.x + done;
    const pieceCells = [];
    for (const c of cells) {
      const c0 = c.x - run.x, c1 = c0 + c.w;
      if (c1 <= done || c0 >= done + pieceW) continue;
      pieceCells.push({ ...c,
        x: PADX + Math.max(c0, done) - done,
        w: Math.min(c1, done + pieceW) - Math.max(c0, done),
        leftEmpty: done === 0 && c0 === 0 ? c.leftEmpty : false,
        rightEmpty: done + pieceW >= run.w && c1 >= run.w
          ? c.rightEmpty : false });
    }
    if (!pieceCells.length) { done += pieceW; continue; }
    const flags = pieceCells.map(c =>
      (c.aboveEmpty ? 'a' : '-') + (c.belowEmpty ? 'b' : '-') +
      (c.leftEmpty ? 'l' : '-') + (c.rightEmpty ? 'r' : '-')).join(',');
    const key = [mat, top, ground, accent, pieceWorldX, wy0,
      pieceW, run.h, run.unit, flags].join('|');
    let spr = _terrainChunkCache.get(key);
    if (!spr) {
      if (_terrainChunkCache.size >= TERRAIN_CHUNK_SPEC.cacheMax)
        _terrainChunkCache.clear();
      spr = document.createElement('canvas');
      spr.width = Math.ceil(pieceW) + PADX * 2;
      spr.height = Math.ceil(run.h) + PADY + 18;
      drawTerrainRunRaw(spr.getContext('2d'),
        { x: PADX, y: PADY, w: pieceW, h: run.h, unit: run.unit,
          worldX: pieceWorldX, worldY: wy0, cells: pieceCells,
          skipTechPulse: true },
        theme, t);
      _terrainChunkCache.set(key, spr);
    }
    ctx.drawImage(spr, pieceX - PADX, run.y - PADY);
    done += pieceW;
  }
  if (mat === 'tech') { // Puls-Lichter bleiben live, gebatcht
    const ly = run.y + Math.min(run.h - 8, 30);
    const dots = [];
    for (let bx = Math.floor(wx0 / 96) * 96 + 48;
         bx < wx0 + run.w + 96; bx += 96) {
      const px = run.x + (bx - wx0);
      if (px < run.x - 4 || px > run.x + run.w + 4) continue;
      dots.push(px);
    }
    if (dots.length) {
      ctx.fillStyle = alpha(accent,
        0.55 + Math.sin(t * 3 + wx0 * 0.05) * 0.35);
      ctx.beginPath();
      for (const px of dots) { ctx.moveTo(px + 3.4, ly);
        ctx.arc(px, ly, 3.4, 0, 7); }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath();
      for (const px of dots) { ctx.moveTo(px + 1.4, ly);
        ctx.arc(px, ly, 1.4, 0, 7); }
      ctx.fill();
    }
  }
}
function drawPlatformRunRaw(ctx, run, theme = {}, t = 0) {
  const { x, y, w, unit } = run;
  const h = unit / 2;
  const mat = terrainMaterial(theme);
  const top = theme.top || '#2fbf4a';
  const ground = mat === 'snow' ? '#a9cbe8'
    : mat === 'sand' ? '#d9b06a'
    : (theme.ground || '#8a4f24');
  const accent = theme.accent || '#38e1ff';
  const wx0 = run.worldX ?? x;
  const dx3 = 9, dy3 = 9;
  const tg = linGrad(ctx, q8(x), y - dy3, q8(x + w), y,
    [[0, shade(top, 0.55)], [1, shade(top, 0.34)]]);
  ctx.fillStyle = tg; ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + dx3, y - dy3);
  ctx.lineTo(x + w + dx3, y - dy3); ctx.lineTo(x + w, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(ground, -0.48); ctx.beginPath();
  ctx.moveTo(x + w, y); ctx.lineTo(x + w + dx3, y - dy3);
  ctx.lineTo(x + w + dx3, y + h - dy3); ctx.lineTo(x + w, y + h);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const base = linGrad(ctx, 0, q8(y), 0, q8(y + h),
    [[0, shade(ground, 0.26)], [0.55, ground],
     [1, shade(ground, -0.44)]]);
  ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
  // Material am Stueck: Schichten/Rippen/Leitung durchgehend
  if (mat === 'earth' || mat === 'sand' || mat === 'snow') {
    ctx.strokeStyle = mat === 'snow' ? 'rgba(90,150,210,.4)'
      : 'rgba(40,20,8,.34)';
    ctx.lineWidth = 3;
    for (const off of [17, 21]) {
      ctx.beginPath();
      for (let px = x; px <= x + w; px += 20) {
        const py = y + off + Math.sin((wx0 + px - x) * 0.04 + off) * 1.8;
        px === x ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = alpha(accent, 0.32); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x + w, y + 18);
    ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x + w, y + 18);
    ctx.stroke();
  }
  const cg = linGrad(ctx, 0, q8(y), 0, q8(y + 13),
    [[0, shade(top, 0.5)], [0.55, top], [1, shade(top, -0.3)]]);
  ctx.fillStyle = cg; ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.fillRect(x, y, w, 2.6);
  if (mat === 'earth') {
    ctx.strokeStyle = shade(top, 0.38); ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let gx = Math.floor(wx0 / 13) * 13; gx < wx0 + w + 13; gx += 13) {
      const px = x + (gx - wx0) + hash2(gx, 4, 89) * 8;
      ctx.moveTo(px, y + 4);
      ctx.quadraticCurveTo(px + 2, y - 3,
        px + (hash2(gx, 6, 89) - 0.5) * 7, y - 6 - hash2(gx, 8, 89) * 5);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(x, y, 4, h);
  ctx.fillStyle = 'rgba(6,9,16,.30)'; ctx.fillRect(x + w - 5, y, 5, h);
  const ug = linGrad(ctx, 0, q8(y + h - 9), 0, q8(y + h),
    [[0, 'rgba(6,9,16,0)'], [1, 'rgba(6,9,16,.55)']]);
  ctx.fillStyle = ug; ctx.fillRect(x, y + h - 9, w, 9);
  ctx.restore();
  // Traeger nur an Enden und alle ~4 Tiles, nicht je Block
  ctx.fillStyle = shade(ground, -0.34);
  const supports = new Set([x + 7, x + w - 12]);
  for (let gx = Math.ceil(wx0 / (unit * 4)) * unit * 4;
       gx < wx0 + w; gx += unit * 4) supports.add(x + (gx - wx0) - 2.5);
  for (const px of supports)
    if (px > x + 2 && px < x + w - 7) ctx.fillRect(px, y + h - 8, 5, 8);
  // Schwebe-Licht als eine durchgehende Linie
  if (!run.skipPulse) {
    ctx.fillStyle = alpha(accent, 0.55 + Math.sin(t * 3 + wx0 * 0.01) * 0.2);
    ctx.fillRect(x + 3, y + h - 3, Math.max(0, w - 6), 2.4);
  }
}
// online-201: Plattform-Laeufe wie Terrain in weltfesten
// Chunks backen, Schwebe-Licht-Puls live darueber.
const _platformChunkCache = new Map();
export function drawPlatformRun(ctx, run, theme = {}, t = 0) {
  if (typeof document === 'undefined' || !(run.w > 0))
    return drawPlatformRunRaw(ctx, run, theme, t);
  const mat = terrainMaterial(theme);
  const top = theme.top || '#2fbf4a';
  const ground = mat === 'snow' ? '#a9cbe8'
    : mat === 'sand' ? '#d9b06a' : (theme.ground || '#8a4f24');
  const accent = theme.accent || '#38e1ff';
  const wx0 = run.worldX ?? run.x, wy0 = run.worldY ?? run.y;
  const CH = TERRAIN_CHUNK_SPEC.chunkW, PADX = 12, PADY = 14;
  let done = 0;
  while (done < run.w) {
    const pieceWorldX = wx0 + done;
    const chunkEnd = (Math.floor(pieceWorldX / CH) + 1) * CH;
    const pieceW = Math.min(run.w - done, chunkEnd - pieceWorldX);
    const key = [mat, top, ground, accent, pieceWorldX, wy0,
      pieceW, run.unit].join('|');
    let spr = _platformChunkCache.get(key);
    if (!spr) {
      if (_platformChunkCache.size >= TERRAIN_CHUNK_SPEC.cacheMax)
        _platformChunkCache.clear();
      spr = document.createElement('canvas');
      spr.width = Math.ceil(pieceW) + PADX * 2;
      spr.height = run.unit / 2 + PADY + 10;
      drawPlatformRunRaw(spr.getContext('2d'),
        { x: PADX, y: PADY, w: pieceW, unit: run.unit,
          worldX: pieceWorldX, worldY: wy0, skipPulse: true },
        theme, t);
      _platformChunkCache.set(key, spr);
    }
    ctx.drawImage(spr, run.x + done - PADX, run.y - PADY);
    done += pieceW;
  }
  ctx.fillStyle = alpha(accent,
    0.55 + Math.sin(t * 3 + wx0 * 0.01) * 0.2);
  ctx.fillRect(run.x + 3, run.y + run.unit / 2 - 3,
    Math.max(0, run.w - 6), 2.4);
}

// ---------- Zerstoerbare Bloecke: Foto-Atlas (Leon) -------
// Eigene photorealistische Texturen je Map-Thema: fragile
// Steinmauer, Holzkasten oder thematisches Material, immer
// mit tiefen Rissen. Ein 4x4-Atlas (1024px WebP, lazy),
// Reihenfolge = FRAGILE_BLOCK_KINDS. Bis geladen: prozeduraler
// Fallback in paintBlock mit denselben Rissen.
export const FRAGILE_BLOCK_KINDS = ['christmas','cyber','jungle',
  'meadow','ice','desert','beach','volcano','castle','ghost',
  'fortress','crystal','portal','sky','mushroom','night'];
export const FRAGILE_BLOCK_MATERIALS = Object.freeze({
  christmas:'schneebedeckter Holzkasten', cyber:'gerissene Tech-Betonplatte',
  jungle:'moosiger Holzkasten', meadow:'fragiler Holzkasten',
  ice:'gerissener Eisblock', desert:'fragile Sandsteinmauer',
  beach:'verwitterter Treibholz-Kasten', volcano:'gerissener Basalt',
  castle:'fragile Steinmauer', ghost:'morsche Holz-/Putzplatte',
  fortress:'gerissene Festungsmauer', crystal:'gerissener Kristallfels',
  portal:'gerissener Obsidian', sky:'gerissener Marmor',
  mushroom:'gerissene Rinden-/Holzplatte', night:'gerissene Backsteinmauer',
  underground:'gerissener Kristallfels (Untergrund)',
});
export const FRAGILE_BLOCK_SHARDS = Object.freeze({
  christmas:['#8a6844','#e8f2f8','#5d4630'], cyber:['#6b7280','#22d3ee','#374151'],
  jungle:['#6b4a2a','#4d7c0f','#3f2d1c'], meadow:['#a9714b','#7c4a21','#c99a63'],
  ice:['#bae6fd','#38bdf8','#e0f2fe'], desert:['#d6a35c','#a9714b','#f0d0a0'],
  beach:['#cbb99a','#8a6844','#e7dcc3'], volcano:['#27272a','#f97316','#52525b'],
  castle:['#78716c','#57534e','#a8a29e'], ghost:['#6b5844','#d6cdbd','#3f3428'],
  fortress:['#44403c','#292524','#78716c'], crystal:['#7e6a8a','#c084fc','#4c4356'],
  portal:['#1e1b2e','#a855f7','#312e4a'], sky:['#e7e5e4','#a8a29e','#ffffff'],
  mushroom:['#6b4a2a','#b91c1c','#8a6844'], night:['#7f3f34','#4b5563','#9a5a4a'],
  underground:['#34497e','#7fe7ff','#16224a'],
});
let fragileAtlas = null;
function fragileBlockImage() {
  if (typeof Image === 'undefined') return null;
  if (!fragileAtlas) {
    fragileAtlas = new Image();
    fragileAtlas.decoding = 'async';
    fragileAtlas.src = new URL('../assets/blocks/fragile.webp?v=' + ASSET_VERSION,
      import.meta.url).href;
  }
  return fragileAtlas.complete && fragileAtlas.naturalWidth
    ? fragileAtlas : null;
}
export function fragileBlockKind(theme) {
  const kind = decoKind(theme?.deco);
  // Untergrund ist eine Kristallhoehle (Hintergrund/Palette/
  // Terrain sagen das schon), der 4x4-Foto-Atlas hat aber nur
  // 16 Kacheln: Kristall-Kachel statt Nacht-Ziegel (vorher
  // fielen Optik, Splitter und Sound auf 'night' zurueck).
  if (kind === 'underground') return 'crystal';
  return FRAGILE_BLOCK_KINDS.includes(kind) ? kind : 'night';
}
function drawFragilePhotoBlock(ctx, b, x, y, unit, theme) {
  const atlas = fragileBlockImage();
  if (!atlas) return false;
  const idx = FRAGILE_BLOCK_KINDS.indexOf(fragileBlockKind(theme));
  const tile = atlas.naturalWidth / 4;
  const sx = (idx % 4) * tile, sy = Math.floor(idx / 4) * tile;
  const dx3 = 9, dy3 = 9;
  ctx.save();
  // Oberseite + Seite aus derselben Foto-Textur (2.5D-Tiefe),
  // abgedunkelt bzw. aufgehellt, keine flache Farbflaeche.
  if (b.aboveEmpty !== false) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + dx3, y - dy3);
    ctx.lineTo(x + unit + dx3, y - dy3); ctx.lineTo(x + unit, y);
    ctx.closePath(); ctx.clip();
    ctx.drawImage(atlas, sx, sy, tile, tile * 0.3,
      x, y - dy3, unit + dx3, dy3 + 2);
    ctx.fillStyle = 'rgba(255,255,255,.20)';
    ctx.fillRect(x, y - dy3, unit + dx3, dy3 + 2);
    ctx.restore();
  }
  if (b.rightEmpty !== false) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + unit, y); ctx.lineTo(x + unit + dx3, y - dy3);
    ctx.lineTo(x + unit + dx3, y + unit - dy3);
    ctx.lineTo(x + unit, y + unit); ctx.closePath(); ctx.clip();
    ctx.drawImage(atlas, sx + tile * 0.72, sy, tile * 0.28, tile,
      x + unit, y - dy3, dx3 + 2, unit + dy3);
    ctx.fillStyle = 'rgba(6,9,16,.42)';
    ctx.fillRect(x + unit, y - dy3, dx3 + 2, unit + dy3);
    ctx.restore();
  }
  // Front: volle Foto-Textur, Risse klar erkennbar (fragil).
  ctx.drawImage(atlas, sx, sy, tile, tile, x, y, unit, unit);
  const ao = ctx.createLinearGradient(x, y + unit * 0.62, x, y + unit);
  ao.addColorStop(0, 'rgba(6,9,16,0)');
  ao.addColorStop(1, 'rgba(6,9,16,.34)');
  ctx.fillStyle = ao; ctx.fillRect(x, y + unit * 0.62, unit, unit * 0.38);
  ctx.strokeStyle = 'rgba(12,8,4,.72)'; ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, unit - 2, unit - 2);
  ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 1, y + 1.5);
  ctx.lineTo(x + unit - 1, y + 1.5); ctx.stroke();
  if (b.deathCover) { // Todesloch-Abdeckung: Warnkante unten
    ctx.fillStyle = 'rgba(250,204,21,.92)';
    for (let i = 0; i < 4; i++)
      if (i % 2 === 0) ctx.fillRect(x + 3 + i * 11, y + unit - 6, 8, 3.6);
    ctx.fillStyle = 'rgba(17,24,39,.92)';
    for (let i = 0; i < 4; i++)
      if (i % 2 === 1) ctx.fillRect(x + 3 + i * 11, y + unit - 6, 8, 3.6);
  }
  ctx.restore();
  return true;
}

// ---------- Spezial-Bloecke: plastisch, 2.5D, gecacht ------
const blockCache = new Map();

// ---------- Schatztruhe statt Item-Box (Leon 15:37) --------
// Kleine photorealistische Truhe: Holzplanken mit Maserung
// und Aesten, Eisenbaender mit Nieten, gewölbter Deckel mit
// Scharnier an der Rueckkante, Goldschloss. Beim Ausloesen
// klappt der Deckel NACH HINTEN auf (Leon 16:40) - nicht
// zur Seite: Die Breite bleibt voll, die Vorderkante steigt
// zur hinteren Scharnierlinie und der Deckel lehnt dahinter.
// Er bleibt danach offen (basic.js haelt open01 = 1).
// open01: 0 zu, 1 ganz offen.
export function chestLidPose(open01) {
  const o = Math.max(0, Math.min(1, open01 || 0));
  const ease = 1 - Math.pow(1 - o, 3);
  return { hinge: 'back', ease, angle: ease * 1.83,
    widthScale: 1, sideShift: 0, backShift: ease };
}
export function chestLidAngle(open01) {
  return chestLidPose(open01).angle; // Rueckwaerts-Neigung
}
export function drawChest(ctx, b, x, y, unit, theme, t, used,
    itemKind, open01 = 0) {
  const u = unit, seed = (b?.tx || 0) * 31 + (b?.ty || 0) * 17;
  const rng = seededRng(9000 + seed);
  const open = Math.max(0, Math.min(1, open01 || 0));
  const wood = used ? '#6b5a48' : '#7c4a21';
  const woodLight = used ? '#8a7862' : '#a06a33';
  const woodDark = used ? '#463a2e' : '#4a2a10';
  const iron = used ? '#4b5563' : '#3f4756';
  const gold = used ? '#8a7a4a' : '#e8b93c';
  const bx = x + 3, bw = u - 6, bodyY = y + u * 0.42, bodyH = u * 0.56;
  ctx.save();
  // Innenraum + Goldglanz, sobald der Deckel aufgeht
  if (open > 0.03) {
    const glow = ctx.createRadialGradient(x + u / 2, bodyY, 2,
      x + u / 2, bodyY, u * 0.95);
    glow.addColorStop(0, `rgba(255,214,90,${(used ? 0.3 : 0.75) * open})`);
    glow.addColorStop(0.5, `rgba(255,170,40,${0.32 * open})`);
    glow.addColorStop(1, 'rgba(255,150,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - u * 0.5, y - u * 0.7, u * 2, u * 1.8);
    // Oeffnung in Perspektive: Vorderkante unten, hintere
    // Scharnierkante nach hinten versetzt (Tiefe, kein Loch
    // zur Seite).
    ctx.fillStyle = '#2a1608';
    ctx.beginPath();
    ctx.moveTo(bx + 2, bodyY - 1); ctx.lineTo(bx + bw - 2, bodyY - 1);
    ctx.lineTo(bx + bw + 4, bodyY - 8); ctx.lineTo(bx + 6, bodyY - 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx + 6, bodyY - 8);
    ctx.lineTo(bx + bw + 4, bodyY - 8); ctx.stroke();
    // Loot schaut nur aus der gefuellten (bereiten) Truhe;
    // die geoeffnete leere Truhe bleibt offen und leer,
    // bis eine neue Sprite die Map zuruecksetzt.
    const peek = used ? -99 : open * 9;
    if (used) { /* leer: kein Loot */ }
    else if (itemKind === 'dose') {
      ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + u / 2 - 7, bodyY - 12 - peek, 14, 20, 3);
      else ctx.rect(x + u / 2 - 7, bodyY - 12 - peek, 14, 20);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(x + u / 2 - 7, bodyY - 12 - peek, 14, 4);
    } else for (let i = -1; i <= 1; i++) {
      const cx = x + u / 2 + i * 11, cy = bodyY - 4 - peek + Math.abs(i) * 3;
      const cg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 8);
      cg.addColorStop(0, '#fff3b0'); cg.addColorStop(0.6, '#fbbf24');
      cg.addColorStop(1, '#b45309');
      ctx.fillStyle = cg; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, 7.4, 0, 7); ctx.fill(); ctx.stroke();
    }
    // Funken aus der offenen Truhe
    for (let i = 0; i < (used ? 0 : 7); i++) {
      const ph = (t * 1.7 + i * 0.37 + seed) % 1;
      ctx.fillStyle = `rgba(255,226,130,${(1 - ph) * 0.9 * open})`;
      ctx.beginPath();
      ctx.arc(x + u / 2 + Math.sin(i * 2.4 + seed) * 17 * ph,
        bodyY - 6 - ph * 30, 1.8 * (1 - ph) + 0.6, 0, 7);
      ctx.fill();
    }
  }
  const paintWood = (rx, ry, rw, rh, planks) => {
    const grad = ctx.createLinearGradient(rx, ry, rx + rw * 0.3, ry + rh);
    grad.addColorStop(0, woodLight); grad.addColorStop(0.45, wood);
    grad.addColorStop(1, woodDark);
    ctx.fillStyle = grad; ctx.fillRect(rx, ry, rw, rh);
    // Plankenfugen + Maserung + Aeste (fotorealistisch)
    ctx.strokeStyle = 'rgba(30,16,5,.55)'; ctx.lineWidth = 1.4;
    for (let i = 1; i < planks; i++) {
      ctx.beginPath(); ctx.moveTo(rx, ry + rh * i / planks);
      ctx.lineTo(rx + rw, ry + rh * i / planks); ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const gy = ry + rng() * rh, gx = rx + rng() * rw * 0.5;
      ctx.strokeStyle = rng() > 0.5
        ? 'rgba(255,205,140,.20)' : 'rgba(35,18,6,.34)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + rw * 0.2, gy + (rng() - 0.5) * 4,
        gx + rw * 0.36, gy + (rng() - 0.5) * 4, gx + rw * 0.52, gy);
      ctx.stroke();
    }
    for (let i = 0; i < 2; i++) { // Astloecher
      const kx = rx + rw * (0.22 + rng() * 0.56), ky = ry + rh * (0.25 + rng() * 0.5);
      ctx.strokeStyle = 'rgba(35,18,6,.6)'; ctx.lineWidth = 1.2;
      for (const r of [3.4, 2.1]) {
        ctx.beginPath(); ctx.ellipse(kx, ky, r * 1.35, r, 0.3, 0, 7);
        ctx.stroke();
      }
    }
    // Lichtkante oben, AO unten
    ctx.fillStyle = 'rgba(255,230,180,.5)'; ctx.fillRect(rx, ry, rw, 2);
    const ao = ctx.createLinearGradient(0, ry + rh * 0.55, 0, ry + rh);
    ao.addColorStop(0, 'rgba(10,5,2,0)');
    ao.addColorStop(1, 'rgba(10,5,2,.48)');
    ctx.fillStyle = ao; ctx.fillRect(rx, ry + rh * 0.55, rw, rh * 0.45);
  };
  const paintBand = (rx, ry, rh) => {
    const grad = ctx.createLinearGradient(rx, ry, rx + 7, ry);
    grad.addColorStop(0, shade(iron, 0.42)); grad.addColorStop(0.5, iron);
    grad.addColorStop(1, shade(iron, -0.45));
    ctx.fillStyle = grad; ctx.fillRect(rx, ry, 7, rh);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(rx, ry, 1.6, rh);
    ctx.fillStyle = '#1c212b';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(rx + 3.5, ry + 5 + i * (rh - 10) / 2, 1.7, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.beginPath();
      ctx.arc(rx + 2.9, ry + 4.4 + i * (rh - 10) / 2, 0.7, 0, 7); ctx.fill();
      ctx.fillStyle = '#1c212b';
    }
  };
  // Deckel ZUERST (hinter dem Korpus): Er klappt um die
  // hintere Scharnierlinie NACH HINTEN auf (Leon 16:40),
  // nicht zur Seite. Volle Breite bleibt, die Vorderkante
  // steigt zur Scharnierlinie, die Oberkante lehnt dahinter
  // (in 2.5D: nach oben + leicht nach rechts = Tiefe).
  const pose = chestLidPose(open), ease = pose.ease;
  const lidH = u * 0.4;
  const lipY = bodyY - ease * 5;               // Vorderkante steigt
  const lipX = bx + ease * 3;
  const topY = y + 2 - ease * 13;              // Oberkante dahinter
  const topX = bx + ease * 9;
  const lidPath = () => {
    ctx.beginPath();
    ctx.moveTo(lipX, lipY);
    ctx.lineTo(lipX + bw, lipY);
    ctx.lineTo(topX + bw, topY + lidH * 0.34);
    ctx.quadraticCurveTo(topX + bw * 0.5, topY - lidH * 0.3,
      topX, topY + lidH * 0.34);
    ctx.closePath();
  };
  lidPath();
  const lg = ctx.createLinearGradient(0, topY, bw * 0.4, lipY);
  lg.addColorStop(0, woodLight); lg.addColorStop(0.5, wood);
  lg.addColorStop(1, woodDark);
  ctx.fillStyle = lg; ctx.fill();
  ctx.save(); lidPath(); ctx.clip();
  // Innenseite des offenen Deckels (heller, hinter der Oeffnung)
  if (ease > 0.05) {
    ctx.fillStyle = `rgba(214,164,102,${0.5 * ease})`;
    ctx.fillRect(topX + 4, topY, bw - 8, lipY - topY);
  }
  for (let i = 0; i < 18; i++) { // Maserung im Deckel
    const gy = topY + rng() * (lipY - topY), gx = topX + rng() * bw * 0.5;
    ctx.strokeStyle = rng() > 0.5
      ? 'rgba(255,205,140,.22)' : 'rgba(35,18,6,.34)';
    ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + bw * 0.25, gy - 3, gx + bw * 0.5, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30,16,5,.5)'; ctx.lineWidth = 1.3;
  for (const fy of [0.38, 0.7]) { // Planken quer zum Deckel
    const py = topY + (lipY - topY) * fy, px = topX + (lipX - topX) * fy;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + bw, py);
    ctx.stroke();
  }
  const sheen = ctx.createLinearGradient(0, topY, 0, lipY);
  sheen.addColorStop(0, 'rgba(255,240,200,.42)');
  sheen.addColorStop(0.5, 'rgba(255,240,200,0)');
  ctx.fillStyle = sheen; ctx.fillRect(topX, topY - 4, bw + 10, lipY - topY + 8);
  // Eisenbaender folgen der Rueckwaerts-Neigung (kein Seiten-Klapp)
  for (const fx of [0.1, 0.82]) {
    const x0 = lipX + bw * fx, x1 = topX + bw * fx;
    const grad = ctx.createLinearGradient(x0, lipY, x0 + 7, lipY);
    grad.addColorStop(0, shade(iron, 0.42)); grad.addColorStop(0.5, iron);
    grad.addColorStop(1, shade(iron, -0.45));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, lipY); ctx.lineTo(x0 + 7, lipY);
    ctx.lineTo(x1 + 7, topY); ctx.lineTo(x1, topY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c212b';
    for (let i = 0; i < 3; i++) {
      const f = 0.18 + i * 0.32;
      ctx.beginPath();
      ctx.arc(x0 + (x1 - x0) * f + 3.5, lipY + (topY - lipY) * f, 1.7, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,10,3,.85)'; ctx.lineWidth = 2;
  lidPath(); ctx.stroke();
  // Korpus (verdeckt die Scharnierlinie des offenen Deckels)
  paintWood(bx, bodyY, bw, bodyH, 3);
  ctx.strokeStyle = 'rgba(20,10,3,.8)'; ctx.lineWidth = 2;
  ctx.strokeRect(bx, bodyY, bw, bodyH);
  paintBand(bx + 4, bodyY, bodyH);
  paintBand(bx + bw - 11, bodyY, bodyH);
  ctx.fillStyle = iron;
  for (const ex of [bx, bx + bw - 6])
    ctx.fillRect(ex, bodyY + bodyH - 7, 6, 7);
  // Scharniere an der hinteren Kante (zwei Walzen)
  ctx.fillStyle = iron;
  for (const hx of [bx + 7, bx + bw - 16]) {
    ctx.fillRect(hx, bodyY - 8, 9, 5);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(hx, bodyY - 8, 9, 1.6);
    ctx.fillStyle = iron;
  }
  // Goldschloss mit Loot-Emblem (Timing bleibt lesbar)
  const lockY = bodyY + 3 - open * 2;
  const lockGrad = ctx.createLinearGradient(x + u / 2 - 7, lockY,
    x + u / 2 + 7, lockY + 15);
  lockGrad.addColorStop(0, shade(gold, 0.45));
  lockGrad.addColorStop(0.55, gold);
  lockGrad.addColorStop(1, shade(gold, -0.42));
  ctx.fillStyle = lockGrad; ctx.strokeStyle = 'rgba(70,45,5,.9)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x + u / 2 - 7.5, lockY, 15, 16, 3);
  else ctx.rect(x + u / 2 - 7.5, lockY, 15, 16);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(60,38,4,.92)';
  ctx.beginPath(); ctx.arc(x + u / 2, lockY + 6.4, 2.6, 0, 7); ctx.fill();
  ctx.fillRect(x + u / 2 - 1.3, lockY + 6.4, 2.6, 5);
  if (!used && open < 0.5) { // Emblem: Dose oder Muenze
    ctx.textAlign = 'center';
    if (used) { /* leer: kein Loot */ }
    else if (itemKind === 'dose') {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(x + u / 2 - 3.4, lockY - 9, 6.8, 9);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(x + u / 2 - 3.4, lockY - 9, 6.8, 2.4);
    } else {
      ctx.fillStyle = '#fbbf24'; ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x + u / 2, lockY - 5, 4.6, 0, 7);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#92400e'; ctx.font = 'bold 7px system-ui';
      ctx.fillText('★', x + u / 2, lockY - 2.4);
    }
    // Bereit-Glitzern
    const tw = Math.abs(Math.sin(t * 2.6 + seed));
    if (tw > 0.82) {
      ctx.strokeStyle = `rgba(255,240,180,${(tw - 0.82) * 4})`;
      ctx.lineWidth = 1.8;
      const sx2 = bx + bw - 6, sy2 = y + 9;
      ctx.beginPath();
      ctx.moveTo(sx2 - 6, sy2); ctx.lineTo(sx2 + 6, sy2);
      ctx.moveTo(sx2, sy2 - 6); ctx.lineTo(sx2, sy2 + 6);
      ctx.stroke();
    }
  }
  ctx.restore();
}
export function drawBlock(ctx, b, x, y, unit, theme, t, used, itemKind, open01 = 0) {
  // Zerstoerbar (B + Todesloch-Abdeckung): photorealistische
  // fragile Steinmauer / Holzkasten / Map-Material (Leon).
  if (b.ch === 'B' && drawFragilePhotoBlock(ctx, b, x, y, unit, theme))
    return;
  if (b.ch === '?') { // Schatztruhe statt Item-Box (Leon)
    drawChest(ctx, b, x, y, unit, theme, t, used, itemKind, open01);
    return;
  }
  const key = `${b.ch}|${theme.deco || ''}|${theme.ground}|${theme.top}|${used ? 1 : 0}|${itemKind || ''}|${(b.tx + b.ty) % 3}`;
  let img = blockCache.get(key);
  if (!img) {
    img = document.createElement('canvas');
    img.width = unit; img.height = unit;
    const g = img.getContext('2d');
    paintBlock(g, b, unit, theme, used, itemKind);
    blockCache.set(key, img);
  }
  const dx3 = 9, dy3 = 9; // 2.5D-Extrusion (Tiefe, Leon)
  const topCol = shade(theme.top || '#2fbf4a', 0.38);
  const sideCol = shade(theme.ground || '#8a4f24', -0.48);
  if (b.ch === '=') { // Plattform: halber Block mit Tiefe
    if (b.aboveEmpty !== false) { // Oberflaeche versetzt
      ctx.fillStyle = topCol; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + dx3, y - dy3);
      ctx.lineTo(x + unit + dx3, y - dy3); ctx.lineTo(x + unit, y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x + dx3, y - dy3);
      ctx.lineTo(x + unit + dx3, y - dy3); ctx.stroke();
    }
    if (b.rightEmpty !== false) { // Seitenflaeche
      ctx.fillStyle = sideCol; ctx.beginPath();
      ctx.moveTo(x + unit, y); ctx.lineTo(x + unit + dx3, y - dy3);
      ctx.lineTo(x + unit + dx3, y + unit / 2 - dy3);
      ctx.lineTo(x + unit, y + unit / 2); ctx.closePath(); ctx.fill();
    }
    ctx.drawImage(img, 0, 0, unit, unit / 2, x, y, unit, unit / 2);
    // Unterseite plastisch abdunkeln
    const ug = ctx.createLinearGradient(x, y + unit / 2 - 9, x, y + unit / 2);
    ug.addColorStop(0, 'rgba(6,9,16,0)'); ug.addColorStop(1, 'rgba(6,9,16,.55)');
    ctx.fillStyle = ug; ctx.fillRect(x, y + unit / 2 - 9, unit, 9);
    ctx.fillStyle = alpha(theme.accent || '#38e1ff', 0.55 + Math.sin(t * 3 + b.tx) * 0.2);
    ctx.fillRect(x + 3, y + unit / 2 - 3, unit - 6, 2.4); // Schwebe-Licht
    return;
  }
  if (b.aboveEmpty !== false) { // Oberflaeche (3D-Tiefe)
    const tg2 = ctx.createLinearGradient(x, y - dy3, x + unit, y);
    tg2.addColorStop(0, shade(theme.top || '#2fbf4a', 0.55));
    tg2.addColorStop(1, topCol);
    ctx.fillStyle = tg2; ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + dx3, y - dy3);
    ctx.lineTo(x + unit + dx3, y - dy3); ctx.lineTo(x + unit, y);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + dx3, y - dy3);
    ctx.lineTo(x + unit + dx3, y - dy3); ctx.stroke();
  }
  if (b.rightEmpty !== false) { // Seitenflaeche dunkel
    const sg = ctx.createLinearGradient(x + unit, y, x + unit + dx3, y);
    sg.addColorStop(0, shade(theme.ground || '#8a4f24', -0.3));
    sg.addColorStop(1, sideCol);
    ctx.fillStyle = sg; ctx.beginPath();
    ctx.moveTo(x + unit, y); ctx.lineTo(x + unit + dx3, y - dy3);
    ctx.lineTo(x + unit + dx3, y + unit - dy3);
    ctx.lineTo(x + unit, y + unit); ctx.closePath(); ctx.fill();
  }
  ctx.drawImage(img, x, y);
  if (b.ch === 'P') { // Portal-Ring animiert
    ctx.strokeStyle = theme.accent || '#ff4f9a'; ctx.lineWidth = 4;
    ctx.shadowColor = theme.accent || '#ff4f9a'; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(x + unit / 2, y + 9, 17 + Math.sin(t * 4 + b.tx) * 2.4, 7, 0, 0, 7);
    ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(x + unit / 2, y + 9, 11, 4.4, 0, t * 2 % 6.3, t * 2 % 6.3 + 3.6);
    ctx.stroke();
  }
}
function paintBlock(g, b, unit, theme, used, itemKind) {
  const top = theme.top || '#2fbf4a', ground = theme.ground || '#8a4f24';
  const groundDark = theme.groundDark || shade(ground, -0.25);
  const accent = theme.accent || '#ff4f7b';
  if (b.ch === '?') { // Item-Wuerfel: Holo-Cube (einfacher Wuerfel, Leon)
    const base = used ? '#5b6472' : '#c9a227';
    const grad = g.createLinearGradient(0, 0, unit, unit);
    grad.addColorStop(0, shade(base, 0.45)); grad.addColorStop(0.55, base);
    grad.addColorStop(1, shade(base, -0.4));
    g.fillStyle = grad; g.fillRect(1, 1, unit - 2, unit - 2);
    g.strokeStyle = used ? '#2b3038' : accent; g.lineWidth = 3;
    g.strokeRect(2.5, 2.5, unit - 5, unit - 5);
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(3, 3); g.lineTo(unit - 3, 3); g.stroke();
    g.fillStyle = 'rgba(8,10,18,.35)';
    for (const [rx, ry] of [[7, 7], [unit - 7, 7], [7, unit - 7], [unit - 7, unit - 7]]) {
      g.beginPath(); g.arc(rx, ry, 2.2, 0, 7); g.fill();
    }
    g.textAlign = 'center';
    if (used) { g.fillStyle = 'rgba(255,255,255,.6)';
      g.font = 'bold 22px system-ui'; g.fillText('·', unit / 2, unit / 2 + 8); }
    else if (itemKind === 'dose') { // Dose gezeichnet statt Emoji
      g.fillStyle = '#f97316'; g.strokeStyle = '#7c2d12'; g.lineWidth = 2;
      g.beginPath();
      if (g.roundRect) g.roundRect(unit / 2 - 8, unit / 2 - 13, 16, 26, 3);
      else g.rect(unit / 2 - 8, unit / 2 - 13, 16, 26);
      g.fill(); g.stroke();
      g.fillStyle = '#e5e7eb'; g.fillRect(unit / 2 - 8, unit / 2 - 13, 16, 5);
      g.fillStyle = '#fff7ed'; g.fillRect(unit / 2 - 8, unit / 2 - 2, 16, 8);
      g.fillStyle = '#ea580c'; g.beginPath();
      g.arc(unit / 2, unit / 2 + 2, 3.2, 0, 7); g.fill();
    } else { // Muenze gezeichnet
      const grad2 = g.createRadialGradient(unit / 2 - 4, unit / 2 - 5, 2,
        unit / 2, unit / 2, 13);
      grad2.addColorStop(0, '#fff3b0'); grad2.addColorStop(0.6, '#fbbf24');
      grad2.addColorStop(1, '#b45309');
      g.fillStyle = grad2; g.beginPath();
      g.arc(unit / 2, unit / 2, 12.4, 0, 7); g.fill();
      g.strokeStyle = '#92400e'; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = '#92400e'; g.font = 'bold 15px system-ui';
      g.fillText('★', unit / 2, unit / 2 + 5.4);
    }
    return;
  }
  // Frontflaeche mit Gradient + Panel-Fugen + Nieten
  const grad = g.createLinearGradient(0, 0, unit * 0.4, unit);
  grad.addColorStop(0, shade(ground, 0.28)); grad.addColorStop(0.5, ground);
  grad.addColorStop(1, shade(ground, -0.38));
  g.fillStyle = grad; g.fillRect(0, 0, unit, unit);
  // Rechte Seitenflaeche (2.5D-Tiefe)
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(unit - 8, 0, 8, unit);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, 4, unit);
  // Oberflaeche: plastische Kante mit Licht
  const tg = g.createLinearGradient(0, 0, 0, 15);
  tg.addColorStop(0, shade(top, 0.5)); tg.addColorStop(0.55, top);
  tg.addColorStop(1, shade(top, -0.3));
  g.fillStyle = tg; g.fillRect(0, 0, unit, 14);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, 0, unit, 2.6);
  g.fillStyle = accent; g.globalAlpha = 0.85;
  g.fillRect(0, 14, unit, 2.2); g.globalAlpha = 1; // Neon-Kante
  // Oberflaechen-Detail je Thema (Gras/Holo/Schnee/Kristall)
  const deco = theme.deco || '';
  g.strokeStyle = shade(top, 0.35); g.lineWidth = 1.8; g.lineCap = 'round';
  const rng = seededRng(hashStr(deco + b.ch + ((b.tx + b.ty) % 3)));
  for (let i = 0; i < 6; i++) {
    const gx = 4 + rng() * (unit - 8);
    g.beginPath(); g.moveTo(gx, 3);
    g.lineTo(gx + (rng() - 0.5) * 5, -2 - rng() * 4 + 4); g.stroke();
  }
  // Material-Tiefe: Ambient Occlusion unten, Bevel-Licht
  // links/oben, Koernung je Thema (Leon: mehr Tiefe)
  const ao = g.createLinearGradient(0, unit * 0.55, 0, unit);
  ao.addColorStop(0, 'rgba(6,9,16,0)'); ao.addColorStop(1, 'rgba(6,9,16,.42)');
  g.fillStyle = ao; g.fillRect(0, unit * 0.55, unit, unit * 0.45);
  const bev = g.createLinearGradient(0, 0, unit, unit);
  bev.addColorStop(0, 'rgba(255,255,255,.20)');
  bev.addColorStop(0.35, 'rgba(255,255,255,0)');
  bev.addColorStop(1, 'rgba(6,9,16,.18)');
  g.fillStyle = bev; g.fillRect(0, 0, unit, unit);
  const grain = seededRng(hashStr('grain' + deco + ((b.tx + b.ty) % 3)));
  for (let i = 0; i < 26; i++) {
    g.fillStyle = grain() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(6,9,16,.20)';
    g.fillRect(3 + grain() * (unit - 7), 17 + grain() * (unit - 21), 2.2, 2.2);
  }
  // Panel-Fugen + Strata + Nieten
  g.strokeStyle = 'rgba(8,10,18,.45)'; g.lineWidth = 1.6;
  g.strokeRect(1, 1, unit - 2, unit - 2);
  g.beginPath(); g.moveTo(0, unit * 0.58); g.lineTo(unit, unit * 0.58); g.stroke();
  g.fillStyle = alpha(groundDark, 0.75);
  if ((b.tx + b.ty) % 3 === 0) g.fillRect(8, 30, 17, 6.4);
  if ((b.tx * 2 + b.ty) % 4 === 0) g.fillRect(27, 20, 12, 5);
  g.fillStyle = 'rgba(8,10,18,.5)';
  for (const [rx, ry] of [[6, 20], [unit - 13, 20], [6, unit - 6], [unit - 13, unit - 6]]) {
    g.beginPath(); g.arc(rx, ry, 1.7, 0, 7); g.fill();
  }
  if (b.ch === 'B') { // broeckelig: Risse + Warnstreifen
    g.strokeStyle = 'rgba(20,12,6,.75)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(8, 16); g.lineTo(19, 27); g.lineTo(14, 38);
    g.lineTo(24, unit - 3); g.stroke();
    g.beginPath(); g.moveTo(36, 18); g.lineTo(28, 30); g.lineTo(37, 42); g.stroke();
    g.fillStyle = 'rgba(250,204,21,.85)';
    for (let i = 0; i < 4; i++) g.fillRect(4 + i * 12, unit - 9, 7, 4.4);
  }
  if (b.ch === 'P') { // Portal-Sockel
    g.fillStyle = shade(ground, -0.2); g.fillRect(5, 8, unit - 10, 10);
    g.fillStyle = accent; g.fillRect(5, 16, unit - 10, 2.6);
  }
  if (b.ch === 'H') { // Grubenboden: Energie-Fluss
    g.fillStyle = 'rgba(249,115,22,.9)';
    g.beginPath(); g.ellipse(unit / 2, 12, 17, 5.4, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(254,240,138,.95)';
    g.beginPath(); g.ellipse(unit / 2, 12, 10, 3.2, 0, 0, 7); g.fill();
  }
  if (b.ch === '=') { // Plattform-Slab mit Traeger
    g.fillStyle = shade(ground, -0.3); g.fillRect(4, unit / 2 - 8, 5, 8);
    g.fillRect(unit - 9, unit / 2 - 8, 5, 8);
  }
}

// ---------- Charge-Ball: Wirbel + Energieblitze (Leon) -------
// Rotierende Spiral-Struktur (Drehrichtung = Flug-/Blick-
// richtung), beim Laden kleine blaue Energieblitze in und um
// den Ball, bei voller Ladung gelbe Blitze. Sichtbarer Radius
// = Hitbox-Radius.
// online-199 Fussball-Textur (Leon): Kugel aus Metall in
// der jeweiligen Ruestung (Farben/Material des Charakters),
// Panel-Fugen, Nieten, Visier-Leuchtpunkte. Drehung nur
// ueber spin (ballSpin aus der Bewegung, Verhalten gleich
// wie vorher) - KEINE dedizierte Dreh-Animation/Frame-
// Folge. Licht/Glanzpunkt bleibt fest (Kamera-Licht),
// nur die Textur dreht mit der Kugel. Inert = graues
// Metall (keine Treffer mehr, Leon-Regel bleibt).
export const ARMOR_BALL_SPEC=Object.freeze({shape:'sphere',
  material:'armor-metal',perCharacter:true,
  rotation:'movement-spin-only',dedicatedAnim:false});
export function drawArmorBall(ctx,cx,cy,r,charId,spin=0,inert=false){
  const d=charArt(charId);
  const pal=inert?{a:'#9ca3af',b:'#4b5563',u:'#1f2937',g:'#6b7280',ac:'#374151'}
    :{a:d.armor,b:d.armor2,u:d.under,g:d.visor,ac:d.accent};
  ctx.save();
  const grad=ctx.createRadialGradient(cx-r*0.38,cy-r*0.42,r*0.12,cx,cy,r*1.05);
  grad.addColorStop(0,shade(pal.a,0.55));grad.addColorStop(0.38,pal.a);
  grad.addColorStop(0.72,pal.b);grad.addColorStop(1,shade(pal.u,-0.15));
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
  ctx.save();ctx.beginPath();ctx.arc(cx,cy,r-0.5,0,7);ctx.clip();
  ctx.translate(cx,cy);ctx.rotate(spin||0);
  // Ruestungs-Panele (drehen mit der Kugel-Textur)
  ctx.fillStyle=pal.b;
  for(const [px,py,pr] of [[0,0,.30],[-.62,-.38,.24],[.62,-.38,.24],
      [-.62,.42,.24],[.62,.42,.24],[0,-.78,.24],[0,.78,.24]]){
    ctx.beginPath();
    for(let i=0;i<5;i++){const a2=i*Math.PI*2/5-Math.PI/2;
      const vx=(px+Math.cos(a2)*pr)*r,vy=(py+Math.sin(a2)*pr)*r;
      i?ctx.lineTo(vx,vy):ctx.moveTo(vx,vy);}
    ctx.closePath();ctx.globalAlpha=0.88;ctx.fill();ctx.globalAlpha=1;
    ctx.strokeStyle=pal.u;ctx.lineWidth=Math.max(1,r*0.05);ctx.stroke();}
  // Panel-Fugen + Nieten + Leuchtpunkte der Ruestung
  ctx.strokeStyle=alpha(pal.u,0.75);ctx.lineWidth=Math.max(1,r*0.045);
  ctx.beginPath();ctx.arc(0,0,r*0.58,0,7);ctx.stroke();
  ctx.beginPath();ctx.ellipse(0,0,r*0.96,r*0.34,0,0,7);ctx.stroke();
  ctx.fillStyle=pal.g;
  for(let i=0;i<6;i++){const a2=i*Math.PI/3+0.4;
    ctx.beginPath();ctx.arc(Math.cos(a2)*r*0.58,Math.sin(a2)*r*0.58,
      Math.max(1.1,r*0.055),0,7);ctx.fill();}
  ctx.fillStyle=pal.ac;
  ctx.beginPath();ctx.arc(0,0,Math.max(1.4,r*0.09),0,7);ctx.fill();
  ctx.restore();
  // Festes Kamera-Licht: Glanzpunkt dreht NICHT mit
  const gl=ctx.createRadialGradient(cx-r*0.38,cy-r*0.42,0,cx-r*0.38,cy-r*0.42,r*0.55);
  gl.addColorStop(0,'rgba(255,255,255,.75)');gl.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gl;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
  ctx.strokeStyle=shade(pal.u,-0.2);ctx.lineWidth=2;
  ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.stroke();
  ctx.restore();}
export function drawChargeBall(ctx, x, y, r, ratio, t, dir) {
  const full = ratio >= 1;
  const bolt = full ? '#fde047' : '#38bdf8';
  const core1 = full ? '#fef9c3' : '#e0f2fe';
  const core2 = full ? '#f59e0b' : '#2563eb';
  ctx.save();
  // Ball waechst vom Zentrum (Waffenausgang) in alle
  // Richtungen (Leon): Glow/Blitze ragen auch hinter die
  // Waffe - kein Clip an der Muendungsebene.
  // Aussen-Glow (Alpha-Flaeche statt shadowBlur)
  ctx.fillStyle = full ? 'rgba(253,224,71,.20)' : 'rgba(56,189,248,.18)';
  ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, 7); ctx.fill();
  // Kern
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1,
    x, y, r);
  g.addColorStop(0, core1); g.addColorStop(0.55, bolt);
  g.addColorStop(1, core2);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  // Wirbel: Spiral-Arme rotieren in Flugrichtung
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  const spin = dir * t * (4 + ratio * 7);
  for (let arm = 0; arm < 4; arm++) {
    ctx.strokeStyle = arm % 2 ? 'rgba(255,255,255,.55)'
      : (full ? 'rgba(180,83,9,.55)' : 'rgba(30,64,175,.55)');
    ctx.lineWidth = Math.max(1.4, r * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
      const u = i / 22, ang = spin + arm * 2.09 + u * 3.6 * dir;
      const rr = r * (0.12 + 0.86 * u);
      const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Kleine Energieblitze in und um den Ball (fein, nicht dick)
  const rng = seededRng(Math.floor(t * 11) * 7919 + Math.round(r));
  const bolts = 3 + Math.round(ratio * 4);
  ctx.strokeStyle = bolt; ctx.lineCap = 'round';
  for (let i = 0; i < bolts; i++) {
    const a0 = rng() * Math.PI * 2;
    const inner = i % 2 === 0;
    let px = x + Math.cos(a0) * r * (inner ? 0.25 : 0.95);
    let py = y + Math.sin(a0) * r * (inner ? 0.25 : 0.95);
    ctx.lineWidth = inner ? 1.4 : 1.8;
    ctx.beginPath(); ctx.moveTo(px, py);
    const segs = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < segs; j++) {
      const ang = a0 + (rng() - 0.5) * 1.5;
      const len = r * (0.16 + rng() * 0.22);
      px += Math.cos(ang) * len; py += Math.sin(ang) * len;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 0.7; ctx.stroke();
    ctx.strokeStyle = bolt;
  }
  // Rand
  ctx.strokeStyle = full ? '#fef08a' : '#bae6fd';
  ctx.lineWidth = Math.max(1.6, r * 0.05);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.restore();
}

// ---------- Die Sprite als Seele (Leon, 2026-12-29) ----------
// Groessere, breitere Flamme statt schmal/klein: leichtes
// Flackern, wabernde Flammenzungen, innerer Kern, Atem-/
// Schwebe-Bewegung, Lichtpuls und Funken, die aus ihr heraus-
// springen, vergluehen und noch etwas nachlodern. Gilt fuer
// Startmenue (zwischen den Characteren ueber dem Schriftzug)
// und im Spiel (aktiv wie gedroppt). r = Einsammel-Radius,
// die sichtbare Flamme fuellt ihn aus (Hitbox konsistent).
export function drawSoulSprite(ctx, x, y, r, t = 0, seed = 0) {
  const flick = 1 + Math.sin(t * 11 + seed) * 0.035 +
    Math.sin(t * 23.7 + seed * 2) * 0.025; // leichtes Flackern
  const breathe = 1 + Math.sin(t * 2.4 + seed) * 0.045; // Atem
  const bob = Math.sin(t * 2.1 + seed) * r * 0.14; // Schweben
  const sway = Math.sin(t * 1.7 + seed) * r * 0.10;
  ctx.save(); ctx.translate(x + sway, y + bob);
  // Lichtpuls (Halo atmet mit)
  const pulse = 0.30 + Math.sin(t * 3.1 + seed) * 0.10;
  const halo = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.15);
  halo.addColorStop(0, `rgba(125,211,252,${pulse})`);
  halo.addColorStop(0.55, `rgba(56,189,248,${pulse * 0.45})`);
  halo.addColorStop(1, 'rgba(37,99,235,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.15, 0, 7); ctx.fill();
  // Funken: springen heraus, steigen, vergluehen, lodern nach.
  // Deterministisch aus t (kein Zustand noetig, Menue + Spiel).
  for (let i = 0; i < 16; i++) {
    const life = 1.5 + (i % 5) * 0.34;
    const ph = ((t / life + i * 0.618 + seed * 0.13) % 1 + 1) % 1;
    const ang = i * 2.399 + Math.sin(seed + i) * 0.7;
    const dist = r * (0.55 + ph * 1.25);
    const sx = Math.cos(ang) * dist * 0.82 +
      Math.sin(t * 6 + i * 2.7) * r * 0.07 * ph;
    const sy = Math.sin(ang) * dist * 0.55 - ph * r * 1.55;
    const glow = ph < 0.18 ? ph / 0.18 : 1 - (ph - 0.18) / 0.82;
    const sr = Math.max(0.7, r * 0.085 * (1 - ph * 0.72) *
      (1 + Math.sin(t * 17 + i * 4.1) * 0.35)); // Nachlodern
    ctx.globalAlpha = Math.max(0, glow) * 0.95;
    ctx.fillStyle = ph < 0.35 ? '#ffffff'
      : ph < 0.7 ? '#7dd3fc' : '#2563eb'; // weiss -> blau verglueht
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = r * 0.28;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill();
    // kleiner Schweif in Flugrichtung
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = sr * 0.8;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(ang) * sr * 2.6,
      sy - Math.sin(ang) * sr * 1.4 + sr * 2.2); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  // Flammenkoerper: breit, Zungen wabern einzeln
  const W = r * 1.02 * breathe, H = r * 1.34 * flick;
  const tongue = (off, hgt, wid, col) => {
    const wob = Math.sin(t * 7.3 + off * 5.1 + seed) * r * 0.13;
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(off * W - wid, r * 0.72);
    ctx.bezierCurveTo(off * W - wid * 1.15, -r * 0.1,
      off * W + wob - wid * 0.4, -hgt * 0.72, off * W + wob, -hgt);
    ctx.bezierCurveTo(off * W + wob + wid * 0.55, -hgt * 0.66,
      off * W + wid * 1.1, -r * 0.05, off * W + wid, r * 0.72);
    ctx.quadraticCurveTo(off * W, r * 1.02, off * W - wid, r * 0.72);
    ctx.fill();
  };
  ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = r * 0.85;
  tongue(-0.62, H * 0.78, W * 0.42, '#1d4ed8'); // Seitenzungen
  tongue(0.62, H * 0.84, W * 0.42, '#2563eb');
  const body = ctx.createLinearGradient(0, -H, 0, r);
  body.addColorStop(0, '#e0f2fe'); body.addColorStop(0.35, '#7dd3fc');
  body.addColorStop(0.75, '#38bdf8'); body.addColorStop(1, '#1d4ed8');
  tongue(0, H, W * 0.78, body); // Hauptflamme
  ctx.shadowBlur = 0;
  // Innerer Kern: hell, pulsiert wie ein Herzschlag der Seele
  const core = 0.82 + Math.sin(t * 4.6 + seed) * 0.13;
  const cg = ctx.createRadialGradient(0, r * 0.28, 1, 0, r * 0.28, r * 0.62);
  cg.addColorStop(0, 'rgba(255,255,255,.98)');
  cg.addColorStop(0.5, 'rgba(186,230,253,.85)');
  cg.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = cg; ctx.beginPath();
  ctx.ellipse(0, r * 0.26, r * 0.46 * core, r * 0.62 * core, 0, 0, 7);
  ctx.fill();
  // Glutpunkte im Koerper
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 5; i++) {
    const a = t * (0.7 + i * 0.23) + i * 2.4 + seed;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.34, r * 0.3 + Math.sin(a * 1.3) * r * 0.34,
      Math.max(0.8, r * 0.045), 0, 7); ctx.fill();
  }
  // Sonnenbrille + Mund (Identitaet der Sprite bleibt)
  ctx.fillStyle = '#0b1220';
  const gw = r * 0.44, gh = r * 0.30, gy = -r * 0.16;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(s * r * 0.10 + (s < 0 ? -gw : 0), gy, gw, gh, r * 0.09);
    else ctx.rect(s * r * 0.10 + (s < 0 ? -gw : 0), gy, gw, gh);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(s * r * 0.10 + (s < 0 ? -gw : 0) + r * 0.06, gy + r * 0.05,
      gw * 0.42, r * 0.055);
    ctx.fillStyle = '#0b1220';
  }
  ctx.fillRect(-r * 0.11, gy + gh * 0.3, r * 0.22, Math.max(2, r * 0.07));
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.lineCap = 'round'; ctx.beginPath();
  ctx.arc(0, r * 0.34, r * 0.30, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
  // Wangen-Glut
  ctx.fillStyle = 'rgba(125,211,252,.5)';
  for (const s of [-1, 1]) { ctx.beginPath();
    ctx.ellipse(s * r * 0.52, r * 0.34, r * 0.16, r * 0.09, 0, 0, 7); ctx.fill(); }
  ctx.restore();
}
// online-125 Fullpower: alle Charaktere/Moves/Maps/Sounds Audit-Spec
export const FULLPOWER_SPEC=Object.freeze({version:'online-201',sakuraiPriority:true,allCharacters:19,atlasCharacters:19,transformAtlases:0,generatedPoseAtlases:19,bodyOnlyFrames:true,effectsSeparate:true,hitboxEqualsSprite:true,scaleFixed:true,sharedTurnAxis:true,mapDepthLayers:4,parallaxMax:0.35,soundHierarchy:Object.freeze(['ko','hit','special','explosion','dodge','whiff','jump']),cleanGameplay:true});
