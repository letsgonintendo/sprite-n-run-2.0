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
export function hexRgb(hex) {
  const str = String(hex || '#888888');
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
    trim: PLAYER_TRIM[player] };
}

// ---------- Zeichen-Primitive mit Volumen ----------
function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.closePath();
}
// Platte: Gradient (Licht oben-links), dunkle Fuge unten,
// Kantenlicht oben, Nieten an den Ecken.
function plate(ctx, pts, base, opts = {}) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(base, 0.38));
  g.addColorStop(0.45, base);
  g.addColorStop(1, shade(base, -0.42));
  path(ctx, pts); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round'; ctx.stroke();
  // Kantenlicht: obere Kanten hell nachziehen
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (Math.abs(a[1] - y0) < 3 && Math.abs(b[1] - y0) < 9) {
      ctx.moveTo(a[0], a[1] + 0.8); ctx.lineTo(b[0], b[1] + 0.8);
    }
  }
  ctx.stroke();
  if (opts.rivets !== false && x1 - x0 > 14 && y1 - y0 > 10) {
    ctx.fillStyle = 'rgba(10,12,20,.55)';
    for (const [rx, ry] of [[x0 + 3.4, y0 + 3.4], [x1 - 3.4, y0 + 3.4],
        [x0 + 3.4, y1 - 3.4], [x1 - 3.4, y1 - 3.4]]) {
      ctx.beginPath(); ctx.arc(rx, ry, 1.25, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.arc(x0 + 3, y0 + 3, 0.6, 0, 7); ctx.fill();
  }
  if (opts.glow) { // Leuchtstreifen quer ueber die Platte
    ctx.save(); path(ctx, pts); ctx.clip();
    ctx.strokeStyle = opts.glow; ctx.lineWidth = 2.2;
    ctx.shadowColor = opts.glow; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(x0 - 2, (y0 + y1) / 2 + (opts.glowDy || 0));
    ctx.lineTo(x1 + 2, (y0 + y1) / 2 + (opts.glowDy || 0) - 3);
    ctx.stroke(); ctx.restore();
  }
}
function disc(ctx, x, y, r, base, trim) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r);
  g.addColorStop(0, shade(base, 0.5)); g.addColorStop(0.6, base);
  g.addColorStop(1, shade(base, -0.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(x, y, r - 1.4, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
  if (trim) { ctx.fillStyle = trim; ctx.shadowColor = trim; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, r * 0.22), 0, 7); ctx.fill();
    ctx.shadowBlur = 0; }
}
// Gepanzerte Gliedmasse: verjuengtes Segment entlang des
// Knochens, Gradient quer zur Achse (Licht/Schatten = Volumen),
// Plattenfugen, Leuchtstreifen, Gelenkscheibe mit Bolzen.
function limbArmor(ctx, a, b, w1, w2, base, trim, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // Normale
  const pts = [
    [a.x + nx * w1 / 2, a.y + ny * w1 / 2],
    [b.x + nx * w2 / 2, b.y + ny * w2 / 2],
    [b.x - nx * w2 / 2, b.y - ny * w2 / 2],
    [a.x - nx * w1 / 2, a.y - ny * w1 / 2],
  ];
  const g = ctx.createLinearGradient(
    a.x + nx * w1 / 2, a.y + ny * w1 / 2, a.x - nx * w1 / 2, a.y - ny * w1 / 2);
  g.addColorStop(0, shade(base, 0.42)); g.addColorStop(0.5, base);
  g.addColorStop(1, shade(base, -0.48));
  path(ctx, pts); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round'; ctx.stroke();
  ctx.save(); path(ctx, pts); ctx.clip();
  // Plattenfugen quer + AO-Schatten an den Fugen
  ctx.strokeStyle = 'rgba(8,10,18,.5)'; ctx.lineWidth = 1.6;
  for (const t of [0.34, 0.67]) {
    const px = a.x + dx * t, py = a.y + dy * t, w = (w1 + (w2 - w1) * t) / 2;
    ctx.beginPath();
    ctx.moveTo(px + nx * w, py + ny * w);
    ctx.lineTo(px - nx * w, py - ny * w); ctx.stroke();
  }
  // Leuchtstreifen laengs (Spielerfarbe)
  if (trim) {
    ctx.strokeStyle = trim; ctx.lineWidth = 2;
    ctx.shadowColor = trim; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w1 * 0.18, a.y + ny * w1 * 0.18);
    ctx.lineTo(b.x + nx * w2 * 0.18, b.y + ny * w2 * 0.18);
    ctx.stroke(); ctx.shadowBlur = 0;
  }
  // Carbon-/Stoff-Textur: feine Diagonalen auf der Schattenseite
  if (opts.texture) {
    ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1;
    for (let i = -2; i < 6; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.moveTo(a.x + dx * t - nx * w1 * 0.5, a.y + dy * t - ny * w1 * 0.5);
      ctx.lineTo(a.x + dx * (t + 0.18) + nx * w1 * 0.1,
        a.y + dy * (t + 0.18) + ny * w1 * 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (opts.joint !== false) disc(ctx, b.x, b.y, Math.max(3.4, w2 * 0.34),
    shade(base, -0.15), trim);
}
function boot(ctx, foot, f, design) {
  const x = foot.x, y = foot.y;
  plate(ctx, [[x - 6, y - 9], [x + 4, y - 9], [x + f * 13, y - 3],
    [x + f * 13, y + 3], [x - 6, y + 3]], design.armor2, { rivets: false });
  ctx.fillStyle = design.trim; ctx.shadowColor = design.trim; ctx.shadowBlur = 0;
  ctx.fillRect(Math.min(x - 5, x + f * 12), y + 1.4, 17, 2); // Sohlen-Licht
  ctx.shadowBlur = 0;
  plate(ctx, [[x - 6, y - 13], [x + 5, y - 13], [x + 5, y - 8], [x - 6, y - 8]],
    design.armor, { rivets: false }); // Schienbein-Kappe
}
function gauntlet(ctx, hand, f, design) {
  disc(ctx, hand.x, hand.y, 7.5, design.helm, design.trim);
  ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) { // Finger-Fugen
    ctx.beginPath();
    ctx.moveTo(hand.x + f * 2, hand.y + i * 3.4);
    ctx.lineTo(hand.x + f * 7, hand.y + i * 3.4); ctx.stroke();
  }
  plate(ctx, [[hand.x - f * 9, hand.y - 6], [hand.x - f * 3, hand.y - 7],
    [hand.x - f * 3, hand.y + 7], [hand.x - f * 9, hand.y + 6]],
    design.armor, { rivets: false }); // Handgelenk-Panzer
}

// Mori: futuristischer Schwebe-Stuhl + Schreibtisch/Holo-PC.
// Der Stuhl rollt/schwebt mit, Sitz unter der Huefte, Basis
// exakt auf Fuss-Hoehe; Konsole vor ihm, Monitor als Holo.
function drawMoriChair(ctx, P) {
  const { design: d, cx, y, drop, f, hip, t } = P;
  const groundY = Math.max(...P.legs.map(l => l.foot.y)) + 8;
  const bx = cx - f * 17, seatY = hip.y + 8;
  // Rueckenlehne hinter dem Torso
  plate(ctx, [[bx - 7, y + 8 + drop], [bx + 6, y + 8 + drop],
    [bx + 7, seatY], [bx - 6, seatY]], shade(d.armor, 0.12),
    { glow: d.light });
  ctx.fillStyle = alpha(d.light, 0.85);
  ctx.fillRect(bx - 4, y + 14 + drop, 8, 2.4);
  ctx.fillRect(bx - 4, y + 22 + drop, 8, 2.4);
  // Sitzflaeche unter der Huefte
  plate(ctx, [[cx - 18, seatY], [cx + 15, seatY],
    [cx + 12, seatY + 7], [cx - 15, seatY + 7]], d.armor2,
    { rivets: false, glow: d.trim });
  // Saeule + Schwebe-Basis mit Leuchtring (rollt mit)
  plate(ctx, [[cx - 4, seatY + 7], [cx + 4, seatY + 7],
    [cx + 3, groundY - 5], [cx - 3, groundY - 5]], d.armor,
    { rivets: false });
  ctx.fillStyle = shade(d.armor2, 0.2);
  ctx.beginPath(); ctx.ellipse(cx, groundY - 3, 17, 5, 0, 0, 7);
  ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.85)';
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = d.light; ctx.lineWidth = 2;
  ctx.shadowColor = d.light; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(cx, groundY - 3, 13, 3.4, 0, 0, 7);
  ctx.stroke(); ctx.shadowBlur = 0;
  // Schreibtisch-Konsole vor Mori + Holo-Monitor
  const dx = cx + f * 27, dy = hip.y - 2;
  plate(ctx, [[dx - 13, dy], [dx + 13, dy], [dx + 10, dy + 6],
    [dx - 10, dy + 6]], d.armor, { rivets: false, glow: d.light });
  ctx.fillStyle = alpha(d.light, 0.30 + Math.sin(t * 5) * 0.06);
  ctx.fillRect(dx - 11, dy - 24, 22, 21);
  ctx.strokeStyle = d.light; ctx.lineWidth = 1.8;
  ctx.strokeRect(dx - 11, dy - 24, 22, 21);
  ctx.strokeStyle = alpha(d.light, 0.9); ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) { ctx.beginPath();
    ctx.moveTo(dx - 8, dy - 18 + i * 6);
    ctx.lineTo(dx + 2 + (i % 2) * 6, dy - 18 + i * 6); ctx.stroke(); }
  disc(ctx, dx + f * 8, dy - 1, 2.6, d.accent, null); // Maus-Licht
}

// ---------- Rucksack / Reaktor / Accessoires (hinter Torso) --
function drawPack(ctx, P) {
  const { design: d, cx, y, drop, f, t } = P;
  const bx = cx - f * 13, by = y + 24 + drop;
  const sway = Math.sin(t * 3 + cx * 0.01) * 1.2;
  if (d.extra === 'cape' || d.pack === 'cape' || d.pack === 'coat' ||
      d.extra === 'robe' || d.extra === 'poncho') {
    // Tech-Umhang/Mantel: Stoff mit Leucht-Saum, weht leicht
    const col = d.pack === 'coat' || d.extra === 'coat' ? d.armor2
      : d.extra === 'robe' ? d.armor2 : shade(d.armor, -0.25);
    const g = ctx.createLinearGradient(bx, by, bx - f * 16, by + 44);
    g.addColorStop(0, shade(col, 0.25)); g.addColorStop(1, shade(col, -0.4));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(cx - f * 6, by);
    ctx.quadraticCurveTo(bx - f * 12, by + 22, bx - f * 8 + sway, by + 46);
    ctx.lineTo(cx - f * 2, by + 40);
    ctx.quadraticCurveTo(cx - f * 8, by + 18, cx - f * 2, by + 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = d.trim; ctx.lineWidth = 2;
    ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(bx - f * 8 + sway, by + 46); ctx.lineTo(cx - f * 2, by + 40);
    ctx.stroke(); ctx.shadowBlur = 0;
  }
  if (d.pack === 'wings') { // Energie-Fluegelstummel
    for (const s of [0, 1]) {
      ctx.fillStyle = alpha(d.accent, 0.75 - s * 0.25);
      ctx.beginPath();
      ctx.moveTo(bx, by + 4 + s * 8);
      ctx.lineTo(bx - f * (26 - s * 7), by - 8 + s * 10 + sway);
      ctx.lineTo(bx - f * 6, by + 12 + s * 8);
      ctx.closePath(); ctx.fill();
    }
  }
  if (d.pack === 'server' || d.pack === 'battery' || d.pack === 'neon') {
    plate(ctx, [[bx - 7, by - 2], [bx + 7, by - 2], [bx + 7, by + 26],
      [bx - 7, by + 26]], shade(d.armor2, 0.1), {});
    for (let i = 0; i < 4; i++) { // Status-LEDs / Lueftung
      ctx.fillStyle = i % 2 ? d.light : d.trim;
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 0;
      ctx.fillRect(bx - 4, by + 3 + i * 6, 8, 2.4);
    }
    ctx.shadowBlur = 0;
  }
  if (d.pack === 'radio') { // Funkgeraet mit Antenne (Marek)
    plate(ctx, [[bx - 7.5, by - 2], [bx + 7.5, by - 2], [bx + 7.5, by + 27],
      [bx - 7.5, by + 27]], shade(d.armor2, 0.12), {});
    // Tarnflecken auf dem Geraet
    ctx.fillStyle = alpha(d.accent, 0.55);
    for (const [ox, oy, rr] of [[-3, 6, 3.4], [3.4, 14, 2.8], [-2.4, 21, 3]])
      { ctx.beginPath(); ctx.ellipse(bx + ox, by + oy, rr, rr * 0.62, 0.5, 0, 7); ctx.fill(); }
    // Drehknoepfe + blinkende Status-LED in Spielerfarbe
    disc(ctx, bx - 3.4, by + 3.4, 2.4, d.armor, null);
    disc(ctx, bx + 3.4, by + 3.4, 2.4, d.armor, null);
    ctx.fillStyle = Math.sin(t * 5) > 0 ? d.trim : shade(d.trim, -0.45);
    ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(bx, by + 10.5, 2.1, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    // Lange Antenne mit Spitze, leicht schwingend
    ctx.strokeStyle = shade(d.armor2, 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - f * 5, by - 2);
    ctx.quadraticCurveTo(bx - f * 8, by - 22, bx - f * 9 + sway, by - 38);
    ctx.stroke();
    ctx.fillStyle = d.trim;
    ctx.beginPath(); ctx.arc(bx - f * 9 + sway, by - 39, 2.2, 0, 7); ctx.fill();
    // Kabel zum Helm
    ctx.strokeStyle = shade(d.under, 0.4); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(bx + f * 5, by + 2);
    ctx.quadraticCurveTo(cx - f * 12, by - 8, cx - f * 9, by - 14);
    ctx.stroke();
  }
  if (d.pack === 'laptop') { // Laptop-Rucksack (Bollec)
    plate(ctx, [[bx - 9, by - 4], [bx + 9, by - 4], [bx + 9, by + 28],
      [bx - 9, by + 28]], shade(d.armor2, 0.18), {});
    ctx.fillStyle = '#020617'; ctx.fillRect(bx - 6.5, by - 1, 13, 18);
    ctx.strokeStyle = d.light; ctx.lineWidth = 1.6;
    ctx.strokeRect(bx - 6.5, by - 1, 13, 18);
    ctx.strokeStyle = d.accent; ctx.lineWidth = 1.7;
    for (let i = 0; i < 4; i++) { ctx.beginPath();
      ctx.moveTo(bx - 4.5, by + 3 + i * 4);
      ctx.lineTo(bx + (i % 2 ? 1.5 : 4.5), by + 3 + i * 4); ctx.stroke(); }
    ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.fillRect(bx - 9, by + 21, 18, 2.4); ctx.shadowBlur = 0;
    ctx.strokeStyle = shade(d.under, 0.45); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(bx + f * 7, by + 2);
    ctx.quadraticCurveTo(cx - f * 13, by - 8, cx - f * 10, by - 15);
    ctx.stroke(); // Headset-Kabel
  }
  if (d.pack === 'tanks') { // Doppel-Tanks mit Ventilen
    for (const off of [-5, 4]) {
      const g = ctx.createLinearGradient(bx + off - 5, by, bx + off + 5, by);
      g.addColorStop(0, shade(d.armor, 0.45)); g.addColorStop(0.5, d.armor);
      g.addColorStop(1, shade(d.armor, -0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx + off - 5, by - 4, 10, 30, 5);
      else ctx.rect(bx + off - 5, by - 4, 10, 30);
      ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.85)';
      ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = d.trim; ctx.fillRect(bx + off - 5, by + 8, 10, 3);
      disc(ctx, bx + off, by - 6, 3, d.armor2, null);
    }
  }
  if (d.pack === 'blade' || d.pack === 'quiver') { // Scheide/Koecher
    ctx.save(); ctx.translate(bx, by + 8); ctx.rotate(f * 0.5);
    plate(ctx, [[-3.4, -20], [3.4, -20], [3.4, 16], [-3.4, 16]],
      d.armor2, { rivets: false, glow: d.trim });
    ctx.fillStyle = d.accent; ctx.fillRect(-2, -27, 4, 8); // Griff
    ctx.restore();
  }
  if (d.pack === 'flag') { // Sashimono-Energiefahne
    ctx.strokeStyle = shade(d.armor2, 0.2); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(bx, by + 24); ctx.lineTo(bx, by - 30); ctx.stroke();
    ctx.fillStyle = alpha(d.accent, 0.9);
    ctx.beginPath();
    ctx.moveTo(bx, by - 30);
    ctx.quadraticCurveTo(bx - f * 15, by - 26 + sway, bx - f * 16, by - 14 + sway);
    ctx.lineTo(bx, by - 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.arc(bx - f * 7, by - 21 + sway * 0.5, 3.4, 0, 7); ctx.fill();
  }
  if (d.pack === 'crystals') { // schwebende Kristalle am Reaktor
    for (let i = 0; i < 3; i++) {
      const px = bx - f * (4 + i * 6), py = by - 6 + i * 11 +
        Math.sin(t * 2.4 + i * 2.1) * 2.4;
      ctx.fillStyle = alpha(d.light, 0.9);
      ctx.shadowColor = d.light; ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(px, py - 7); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 7);
      ctx.lineTo(px - 4, py); ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;
    plate(ctx, [[bx - 6, by], [bx + 6, by], [bx + 6, by + 24], [bx - 6, by + 24]],
      d.armor2, { glow: d.light });
  }
  if (d.pack === 'spoiler') {
    plate(ctx, [[bx - f * 14, by - 8], [bx + 4, by - 12], [bx + 4, by - 4],
      [bx - f * 14, by]], d.armor, { rivets: false, glow: d.trim });
    plate(ctx, [[bx - 5, by], [bx + 6, by], [bx + 6, by + 24], [bx - 5, by + 24]],
      d.armor2, {});
  }
  if (d.pack === 'fur') { // Fellkragen-Alternative: Panzer-Kragen
    ctx.fillStyle = shade(d.armor2, 0.15);
    ctx.beginPath(); ctx.ellipse(cx - f * 4, by + 2, 15, 9, f * 0.3, 0, 7);
    ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.stroke();
  }
  if (d.extra === 'cables' || d.extra === 'vines' || d.extra === 'hose' ||
      d.extra === 'braids') {
    ctx.strokeStyle = d.extra === 'vines' ? '#2fae5f' : shade(d.under, 0.35);
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + f * 4, by + 4 + i * 7);
      ctx.quadraticCurveTo(bx - f * 10, by + 18 + i * 6 + sway,
        cx - f * 4, by + 30 + i * 5);
      ctx.stroke();
    }
    ctx.strokeStyle = d.trim; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx + f * 4, by + 7);
    ctx.quadraticCurveTo(bx - f * 10, by + 21 + sway, cx - f * 4, by + 33);
    ctx.stroke();
  }
  if (d.extra === 'scarf') { // Energie-Schal weht hinterher
    ctx.fillStyle = alpha(d.accent, 0.92);
    ctx.beginPath();
    ctx.moveTo(cx - f * 4, by - 4);
    ctx.quadraticCurveTo(bx - f * 18, by + 2 + sway, bx - f * 22, by + 14 + sway * 2);
    ctx.lineTo(bx - f * 8, by + 12);
    ctx.quadraticCurveTo(cx - f * 8, by + 4, cx - f * 2, by + 2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.lineWidth = 1.3; ctx.stroke();
  }
}

// ---------- Torso ----------
function drawEmblem(ctx, kind, x, y, d) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = d.light; ctx.strokeStyle = d.light;
  ctx.shadowColor = d.light; ctx.shadowBlur = 0; ctx.lineWidth = 2;
  const star = (r) => { ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2;
      const rr = i % 2 ? r * 0.45 : r;
      i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
        : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); };
  switch (kind) {
    case 'sun': ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 4.6, Math.sin(a) * 4.6);
        ctx.lineTo(Math.cos(a) * 6.8, Math.sin(a) * 6.8); ctx.stroke(); } break;
    case 'star': case 'badge': star(6); break;
    case 'rank': // eigenes Rangabzeichen: zwei Winkel + Stern
      ctx.lineWidth = 2.4;
      for (const yy of [1.8, 5.4]) { ctx.beginPath();
        ctx.moveTo(-5.6, yy + 2.2); ctx.lineTo(0, yy - 2.2);
        ctx.lineTo(5.6, yy + 2.2); ctx.stroke(); }
      ctx.save(); ctx.translate(0, -4.4); star(3); ctx.restore(); break;
    case 'code': // </> Code-Emblem (Bollec)
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-2.8, -4.6); ctx.lineTo(-6.4, 0);
      ctx.lineTo(-2.8, 4.6); ctx.moveTo(2.8, -4.6); ctx.lineTo(6.4, 0);
      ctx.lineTo(2.8, 4.6); ctx.moveTo(1.6, -6.2); ctx.lineTo(-1.6, 6.2);
      ctx.stroke(); break;
    case 'bolt': ctx.beginPath(); ctx.moveTo(2, -7); ctx.lineTo(-3.4, 1);
      ctx.lineTo(0.4, 1); ctx.lineTo(-2, 7); ctx.lineTo(3.6, -1);
      ctx.lineTo(0, -1); ctx.closePath(); ctx.fill(); break;
    case 'moon': ctx.beginPath(); ctx.arc(0, 0, 5.6, 0.6, 5.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(2.4, -3.4, 1.6, 0, 7); ctx.fill(); break;
    case 'leaf': ctx.beginPath(); ctx.moveTo(0, -6.4);
      ctx.quadraticCurveTo(6, -2, 0, 6.4); ctx.quadraticCurveTo(-6, -2, 0, -6.4);
      ctx.fill(); break;
    case 'anchor': ctx.beginPath(); ctx.arc(0, -4.4, 2.2, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -2.4); ctx.lineTo(0, 6);
      ctx.moveTo(-4.4, 1.4); ctx.lineTo(4.4, 1.4);
      ctx.moveTo(-5, 3.4); ctx.quadraticCurveTo(0, 8, 5, 3.4); ctx.stroke(); break;
    case 'shield': ctx.beginPath(); ctx.moveTo(0, -6.6); ctx.lineTo(5, -4);
      ctx.lineTo(5, 1); ctx.quadraticCurveTo(5, 5, 0, 7);
      ctx.quadraticCurveTo(-5, 5, -5, 1); ctx.lineTo(-5, -4);
      ctx.closePath(); ctx.stroke(); star(2.8); break;
    case 'dumbbell': ctx.fillRect(-6.4, -3.4, 3, 6.8);
      ctx.fillRect(3.4, -3.4, 3, 6.8); ctx.fillRect(-3.4, -1.2, 6.8, 2.4); break;
    case 'screen': ctx.strokeRect(-5.6, -4.4, 11.2, 8.8);
      ctx.beginPath(); ctx.moveTo(-3.4, 1.6); ctx.lineTo(-1, -1.8);
      ctx.lineTo(1.2, 0.8); ctx.lineTo(3.6, -2.4); ctx.stroke(); break;
    case 'shuriken': for (let i = 0; i < 4; i++) { ctx.save();
        ctx.rotate(i * Math.PI / 2); ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(2.4, -2); ctx.lineTo(0, -6.8);
        ctx.lineTo(-2.4, -2); ctx.closePath(); ctx.fill(); ctx.restore(); } break;
    case 'lens': ctx.beginPath(); ctx.arc(-1, -1, 4.4, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.2, 2.2); ctx.lineTo(6, 6); ctx.stroke(); break;
    case 'rune': ctx.beginPath(); ctx.moveTo(0, -6.6); ctx.lineTo(0, 6.6);
      ctx.moveTo(0, -3); ctx.lineTo(4.6, -6); ctx.moveTo(0, 1);
      ctx.lineTo(4.6, -2); ctx.stroke(); break;
    case 'crest': ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill(); break;
    case 'flagcheck': for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 3; c2++)
        if ((r2 + c2) % 2 === 0) ctx.fillRect(-5.4 + c2 * 3.6, -5.4 + r2 * 3.6, 3.6, 3.6);
      break;
    default: ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawTorso(ctx, P) {
  const { design: d, cx, y, drop, hip, f, t } = P;
  const top = y + 21 + drop, bot = hip.y + 3;
  // Unteranzug (Stoff/Carbon) mit Textur
  plate(ctx, [[cx - 12, top + 3], [cx + 12, top + 3], [cx + 9.5, bot],
    [cx - 9.5, bot]], d.under, { rivets: false });
  ctx.save();
  path(ctx, [[cx - 12, top + 3], [cx + 12, top + 3], [cx + 9.5, bot],
    [cx - 9.5, bot]]); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1;
  for (let i = -4; i < 8; i++) { ctx.beginPath();
    ctx.moveTo(cx - 14 + i * 4, bot); ctx.lineTo(cx - 4 + i * 4, top); ctx.stroke(); }
  ctx.restore();
  // Brustpanzer: zwei Platten + Mittelgrat (3/4-Volumen)
  plate(ctx, [[cx - 16, top], [cx + f * 2, top - 2], [cx + f * 2, top + 17],
    [cx - 12.5, top + 20]], d.armor, {});
  plate(ctx, [[cx + f * 2, top - 2], [cx + 16, top], [cx + 12.5, top + 20],
    [cx + f * 2, top + 17]], shade(d.armor, f > 0 ? 0.10 : -0.06), {});
  // Brust-Kern + Emblem
  const pulse = 0.75 + Math.sin(t * 4) * 0.25;
  ctx.fillStyle = alpha(d.light, 0.28 * pulse);
  ctx.beginPath(); ctx.arc(cx + f * 3, top + 11, 9.5, 0, 7); ctx.fill();
  disc(ctx, cx + f * 3, top + 11, 6.4, shade(d.armor2, 0.15), null);
  drawEmblem(ctx, d.emblem, cx + f * 3, top + 11, d);
  // Bauchplatten (Segmente) + Leuchtstreifen
  for (let i = 0; i < 2; i++) {
    const yy = top + 21 + i * 7;
    plate(ctx, [[cx - 12 + i, yy], [cx + 12 - i, yy],
      [cx + 11 - i, yy + 6.4], [cx - 11 + i, yy + 6.4]],
      i ? d.armor2 : shade(d.armor, -0.12),
      { rivets: false, glow: i === 0 ? d.trim : null, glowDy: 1 });
  }
  // Guertel mit Taschen + Schnalle
  plate(ctx, [[cx - 13, hip.y - 3], [cx + 13, hip.y - 3],
    [cx + 12, hip.y + 7], [cx - 12, hip.y + 7]], d.armor2, { rivets: false });
  for (const off of [-8.5, 0, 8.5])
    plate(ctx, [[cx + off - 3.2, hip.y - 1.4], [cx + off + 3.2, hip.y - 1.4],
      [cx + off + 3.2, hip.y + 5.4], [cx + off - 3.2, hip.y + 5.4]],
      off === 0 ? d.accent : shade(d.armor2, 0.22), { rivets: false });
  ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
  ctx.fillRect(cx - 13, hip.y + 6.2, 26, 1.8); ctx.shadowBlur = 0;
  if (d.extra === 'vest') { // Taktik-Weste (Marek): Taschen + Tarnung
    ctx.fillStyle = alpha(d.accent, 0.5);
    for (const [ox, oy, rr] of [[-10, 5, 4], [9, 8, 3.4], [-7, 15, 3], [11, 2, 2.6]])
      { ctx.beginPath(); ctx.ellipse(cx + ox, top + oy, rr, rr * 0.6, 0.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = alpha(d.armor2, 0.65);
    for (const [ox, oy, rr] of [[-12, 11, 3], [6, 16, 3.6], [12, 13, 2.6]])
      { ctx.beginPath(); ctx.ellipse(cx + ox, top + oy, rr, rr * 0.6, -0.4, 0, 7); ctx.fill(); }
    // Magazintaschen-Reihe unter der Brust + Gurtband
    for (const off of [-10.5, -3.6, 3.6, 10.5])
      plate(ctx, [[cx + off - 3, top + 19.5], [cx + off + 3, top + 19.5],
        [cx + off + 3, top + 27.5], [cx + off - 3, top + 27.5]],
        shade(d.armor2, 0.18), { rivets: false, glow: off === 3.6 ? d.trim : null });
    ctx.strokeStyle = shade(d.under, 0.3); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 14, top + 3); ctx.lineTo(cx + 13, top + 18);
    ctx.stroke(); // Diagonalgurt
    ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.fillRect(cx - 14.5, top + 1.6, 29, 2); ctx.shadowBlur = 0;
  }
  if (d.extra === 'hoodie') { // Tech-Hoodie + Tastatur (Bollec)
    ctx.strokeStyle = d.accent; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx - 9, top + 1);
    ctx.quadraticCurveTo(cx, top + 9, cx + 9, top + 1); ctx.stroke();
    for (const off of [-4, 4]) { ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx + off, top + 6);
      ctx.lineTo(cx + off * 1.25, top + 14); ctx.stroke();
      disc(ctx, cx + off * 1.25, top + 15, 1.8, d.accent, null); }
    plate(ctx, [[cx - 12, top + 20], [cx + 12, top + 20],
      [cx + 11, top + 28], [cx - 11, top + 28]], '#111827', { rivets:false });
    for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 6; c2++) {
      ctx.fillStyle = (r2 + c2) % 3 ? '#334155' : d.light;
      ctx.fillRect(cx - 9.6 + c2 * 3.4, top + 22 + r2 * 3.2, 2.4, 1.8); }
  }
  if (d.extra === 'lamellar') { // Lamellen-Rock
    for (let i = 0; i < 4; i++)
      plate(ctx, [[cx - 13 + i * 6.6, hip.y + 7], [cx - 7 + i * 6.6, hip.y + 7],
        [cx - 8 + i * 6.6, hip.y + 17], [cx - 14 + i * 6.6, hip.y + 17]],
        i % 2 ? d.armor2 : d.armor, { rivets: false });
  }
  if (d.extra === 'stripes' || d.extra === 'neon') {
    ctx.strokeStyle = d.trim; ctx.lineWidth = 2.4;
    ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(cx - 14, top + 4); ctx.lineTo(cx + 14, top + 16);
    ctx.stroke(); ctx.shadowBlur = 0;
  }
}

// ---------- Helm / Kopf ----------
function drawHead(ctx, P) {
  const { design: d, cx, y, drop, f, t, headTilt = 0 } = P;
  const head = { x: cx + f * 2, y: y + 11 + drop };
  // Hals-Kragen (gepanzert, Segmentringe)
  for (let i = 0; i < 3; i++)
    plate(ctx, [[cx - 6.5, y + 17 + drop + i * 3.4],
      [cx + 6.5, y + 17 + drop + i * 3.4],
      [cx + 6, y + 20.4 + drop + i * 3.4],
      [cx - 6, y + 20.4 + drop + i * 3.4]],
      i % 2 ? d.armor2 : d.under, { rivets: false });
  ctx.save();
  if (headTilt) { ctx.translate(cx, y + 22 + drop); ctx.rotate(headTilt);
    ctx.translate(-cx, -(y + 22 + drop)); }
  const hx = head.x, hy = head.y, R = 13;
  // Helm-Schale mit Volumen
  const g = ctx.createRadialGradient(hx - 5, hy - 6, 3, hx, hy, R + 2);
  g.addColorStop(0, shade(d.helm, 0.5)); g.addColorStop(0.55, d.helm);
  g.addColorStop(1, shade(d.helm, -0.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(8,10,18,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Plattenfugen auf der Schale
  ctx.strokeStyle = 'rgba(8,10,18,.4)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(hx, hy, R - 3.4, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx - R + 2, hy + 4);
  ctx.quadraticCurveTo(hx, hy + 9, hx + R - 2, hy + 4); ctx.stroke();
  // Kiefer-/Mundschutz
  plate(ctx, [[hx - 8, hy + 5], [hx + 9, hy + 5], [hx + 6.4, hy + 12.4],
    [hx - 5.4, hy + 12.4]], shade(d.armor2, 0.08), { rivets: false });
  ctx.strokeStyle = 'rgba(8,10,18,.65)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 3; i++) { ctx.beginPath();
    ctx.moveTo(hx - 3.4 + i * 3.6, hy + 7.4);
    ctx.lineTo(hx - 3.4 + i * 3.6, hy + 10.6); ctx.stroke(); } // Atemschlitze
  // Visier: leuchtend, mit Reflex + HUD-Punkten
  const vx = hx + f * 2.4;
  ctx.fillStyle = d.visor; ctx.shadowColor = d.visor; ctx.shadowBlur = 0;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(vx - 8.6, hy - 4.6, 17.2, 6.4, 3);
  else ctx.rect(vx - 8.6, hy - 4.6, 17.2, 6.4);
  ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillRect(vx - 7.4, hy - 3.9, 9, 1.9); // Reflex
  ctx.fillStyle = 'rgba(8,10,18,.55)';
  ctx.fillRect(vx + f * 4.6 - 1, hy - 4.6, 2, 6.4); // Visier-Steg
  // Ohr-Kappen mit Licht
  disc(ctx, hx - f * 11.4, hy + 1.4, 4.4, d.armor2, d.trim);
  // Helm-Stile
  const st = d.helmStyle;
  if (st === 'halo') {
    ctx.strokeStyle = d.accent; ctx.lineWidth = 3;
    ctx.shadowColor = d.accent; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.ellipse(hx, hy - R - 6 + Math.sin(t * 2.6) * 1.6, 11, 3.6, 0, 0, 7);
    ctx.stroke(); ctx.shadowBlur = 0;
    plate(ctx, [[hx - 3, hy - R + 1], [hx + 3, hy - R + 1],
      [hx + 2, hy - R - 5], [hx - 2, hy - R - 5]], d.armor, { rivets: false });
  } else if (st === 'mohawk') {
    for (let i = 0; i < 5; i++) {
      const px = hx - 8 + i * 4.2, ph = 9 - Math.abs(i - 2) * 1.8;
      ctx.fillStyle = i % 2 ? d.accent : d.helm;
      ctx.beginPath(); ctx.moveTo(px - 2.2, hy - R + 3);
      ctx.lineTo(px + f * 2.4, hy - R - ph); ctx.lineTo(px + 2.6, hy - R + 3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,18,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  } else if (st === 'antenna' || st === 'robot') {
    ctx.strokeStyle = shade(d.armor2, 0.3); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(hx - f * 6, hy - R + 2);
    ctx.lineTo(hx - f * 10, hy - R - 12); ctx.stroke();
    const blink = Math.sin(t * 5) > 0 ? d.light : shade(d.light, -0.4);
    ctx.fillStyle = blink; ctx.shadowColor = d.light; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(hx - f * 10, hy - R - 13, 3, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    if (st === 'robot') { // Seiten-Antennen + Panel-Linien
      ctx.strokeStyle = 'rgba(8,10,18,.5)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(hx - R + 2, hy - 7); ctx.lineTo(hx + R - 2, hy - 7);
      ctx.stroke();
      disc(ctx, hx + f * 11.4, hy + 1.4, 4.4, d.armor2, d.trim);
    }
  } else if (st === 'bubble') { // Glas-Kuppel ueber dem Helm
    ctx.fillStyle = 'rgba(160,225,255,.20)';
    ctx.beginPath(); ctx.arc(hx, hy - 1, R + 4.4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(220,245,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(hx, hy - 1, R + 1.6, Math.PI * 1.15, Math.PI * 1.5);
    ctx.stroke();
    plate(ctx, [[hx - 8, hy + R + 1], [hx + 8, hy + R + 1],
      [hx + 6, hy + R + 6], [hx - 6, hy + R + 6]], d.armor2, { rivets: false });
  } else if (st === 'hood' || st === 'leafhood') {
    ctx.fillStyle = shade(d.helm, 0.12);
    ctx.beginPath();
    ctx.moveTo(hx - R - 2.4, hy + 8);
    ctx.quadraticCurveTo(hx - R - 3, hy - R - 4, hx - f * 2, hy - R - 5);
    ctx.quadraticCurveTo(hx + R + 2, hy - R - 2, hx + R + 1.6, hy + 7);
    ctx.quadraticCurveTo(hx + f * 6, hy + 2, hx + f * 7, hy - 6);
    ctx.quadraticCurveTo(hx, hy - R + 2, hx - f * 8, hy - 5);
    ctx.quadraticCurveTo(hx - R + 1, hy + 3, hx - R - 2.4, hy + 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (st === 'leafhood') for (let i = 0; i < 4; i++) {
      const px = hx - 9 + i * 6;
      ctx.fillStyle = i % 2 ? '#2fae5f' : '#7dff9a';
      ctx.beginPath(); ctx.moveTo(px, hy - R - 2);
      ctx.quadraticCurveTo(px + 4.4, hy - R - 9, px + 1, hy - R - 12);
      ctx.quadraticCurveTo(px - 3, hy - R - 7, px, hy - R - 2);
      ctx.fill();
    }
  } else if (st === 'hat' || st === 'tricorn') {
    ctx.fillStyle = shade(d.helm, 0.15);
    ctx.beginPath(); ctx.ellipse(hx, hy - R + 4.4, R + 7, 4.6, f * -0.08, 0, 7);
    ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    plate(ctx, [[hx - 8.6, hy - R + 4], [hx + 8.6, hy - R + 4],
      [hx + 6.6, hy - R - 7], [hx - 6.6, hy - R - 7]], d.helm, { rivets: false });
    ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.fillRect(hx - 8.2, hy - R + 1.2, 16.4, 2.4); ctx.shadowBlur = 0;
    if (st === 'tricorn') { ctx.fillStyle = d.accent;
      ctx.beginPath(); ctx.arc(hx + f * 12, hy - R + 2, 3.2, 0, 7); ctx.fill(); }
  } else if (st === 'knight') { // Plume + Visier-Schlitze
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(hx - f * 2, hy - R + 2);
    ctx.quadraticCurveTo(hx - f * 16, hy - R - 8, hx - f * 19, hy - 2);
    ctx.quadraticCurveTo(hx - f * 10, hy - 6, hx - f * 4, hy - R + 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.6)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) { ctx.beginPath();
      ctx.moveTo(vx - 5 + i * 5, hy - 4.4); ctx.lineTo(vx - 5 + i * 5, hy + 1.6);
      ctx.stroke(); }
    plate(ctx, [[hx - 9, hy - 7], [hx + 9, hy - 7],
      [hx + f * 15, hy + 3], [hx + 6, hy + 9], [hx - 7, hy + 8]],
      shade(d.helm, -0.08), { rivets: false, glow: d.trim }); // spitzes Visier
  } else if (st === 'wizard') { // Tech-Spitzhut mit Ring
    const g2 = ctx.createLinearGradient(hx - 10, hy, hx + 12, hy - 30);
    g2.addColorStop(0, shade(d.helm, 0.35)); g2.addColorStop(1, shade(d.helm, -0.3));
    ctx.fillStyle = g2; ctx.beginPath();
    ctx.moveTo(hx - 11, hy - R + 5);
    ctx.quadraticCurveTo(hx - 4, hy - R - 18, hx + f * 9, hy - R - 27);
    ctx.quadraticCurveTo(hx + 4, hy - R - 12, hx + 11, hy - R + 5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx, hy - R + 5.4, R + 5, 4.2, 0, 0, 7);
    ctx.fillStyle = shade(d.helm, 0.1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.fillRect(hx - 9.4, hy - R + 2.2, 18.8, 2.6); ctx.shadowBlur = 0;
    drawEmblem(ctx, 'moon', hx + f * 3, hy - R - 12, d);
  } else if (st === 'kabuto' || st === 'horns') { // Hoerner
    for (const s of [-1, 1]) {
      const bx2 = hx + s * 9;
      const g2 = ctx.createLinearGradient(bx2, hy - 6, bx2 + s * 12, hy - 24);
      g2.addColorStop(0, shade(d.accent, -0.2)); g2.addColorStop(1, shade(d.accent, 0.45));
      ctx.fillStyle = g2; ctx.beginPath();
      ctx.moveTo(bx2 - 3.4, hy - 7);
      ctx.quadraticCurveTo(bx2 + s * 13, hy - 13, bx2 + s * 15, hy - 25);
      ctx.quadraticCurveTo(bx2 + s * 6, hy - 15, bx2 + 3.6, hy - 9);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,18,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (st === 'kabuto') { // Nackenschutz-Lamellen
      for (let i = 0; i < 3; i++)
        plate(ctx, [[hx - R - 1 + i, hy + 3 + i * 4.4],
          [hx - f * 4, hy + 3 + i * 4.4],
          [hx - f * 4, hy + 7 + i * 4.4],
          [hx - R - 2 + i, hy + 7 + i * 4.4]],
          i % 2 ? d.armor2 : d.armor, { rivets: false });
      disc(ctx, hx, hy - R - 2, 4, d.accent, d.trim); // Maedate-Scheibe
    }
  } else if (st === 'mask') { // kein Helm: Haar + Tuch vor Mund
    ctx.fillStyle = '#171a26';
    for (let i = 0; i < 6; i++) { const px = hx - 10 + i * 4;
      ctx.beginPath(); ctx.moveTo(px - 2.4, hy - R + 5);
      ctx.lineTo(px + f * 3, hy - R - 7 + (i % 2) * 3);
      ctx.lineTo(px + 2.8, hy - R + 5); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = d.accent; // Stirnband mit Knoten
    ctx.fillRect(hx - R + 1, hy - R + 4, R * 2 - 2, 4.6);
    ctx.beginPath(); ctx.moveTo(hx - f * R, hy - R + 6);
    ctx.lineTo(hx - f * (R + 9), hy - R + 13);
    ctx.lineTo(hx - f * R, hy - R + 11); ctx.closePath(); ctx.fill();
    plate(ctx, [[hx - 10, hy + 3], [hx + 10, hy + 3],
      [hx + 7, hy + 13], [hx - 7, hy + 13]], shade(d.armor, 0.18),
      { rivets: false, glow: d.trim }); // Tuch vor dem Mund
  } else if (st === 'cap') { // Schirmmuetze + Goggles
    plate(ctx, [[hx - 10, hy - R + 6], [hx + 10, hy - R + 6],
      [hx + 7, hy - R - 5], [hx - 7, hy - R - 5]], d.helm, { rivets: false });
    ctx.fillStyle = shade(d.helm, -0.15);
    ctx.beginPath();
    ctx.ellipse(hx + f * 13, hy - R + 6.4, 8.4, 3, f * 0.12, 0, 7);
    ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.stroke();
    ctx.strokeStyle = d.trim; ctx.lineWidth = 2.2;
    ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(hx - 9.6, hy - R + 3.4);
    ctx.lineTo(hx + 9.6, hy - R + 3.4); ctx.stroke(); ctx.shadowBlur = 0;
  } else if (st === 'ushanka') { // Russenmuetze statt Helm (Can)
    // Ohrenklappen: Fell links/rechts neben den Wangen herunter
    for (const s of [-1, 1]) {
      const fx2 = hx + s * (R - 1.5);
      const fg = ctx.createLinearGradient(fx2 - 5, hy - 8, fx2 + 5, hy + 16);
      fg.addColorStop(0, shade(d.helm, 0.35)); fg.addColorStop(0.55, d.helm);
      fg.addColorStop(1, shade(d.helm, -0.45));
      ctx.fillStyle = fg; ctx.beginPath();
      ctx.moveTo(fx2 - 5.4, hy - 8);
      ctx.quadraticCurveTo(fx2 + s * 3.4, hy + 2, fx2 + s * 1.6, hy + 15.5);
      ctx.quadraticCurveTo(fx2 - s * 1.5, hy + 18.6, fx2 - 5.2, hy + 14.5);
      ctx.quadraticCurveTo(fx2 - 6.6, hy + 2, fx2 - 5.4, hy - 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      // Fell-Striche + Lichtkante in Spielerfarbe an der Klappe
      ctx.strokeStyle = 'rgba(255,240,214,.4)'; ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) { ctx.beginPath();
        ctx.moveTo(fx2 - 3.4 + i * 2.1, hy - 3 + i * 4.4);
        ctx.lineTo(fx2 - 2.2 + i * 2.1, hy + 2.4 + i * 4.4); ctx.stroke(); }
      ctx.strokeStyle = d.trim; ctx.lineWidth = 2;
      ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.moveTo(fx2 + s * 2.6, hy - 4);
      ctx.quadraticCurveTo(fx2 + s * 3.2, hy + 6, fx2 + s * 1.4, hy + 14.6);
      ctx.stroke(); ctx.shadowBlur = 0;
      disc(ctx, fx2, hy + 15.8, 2.5, d.armor2, d.trim); // Klappen-Knopf
    }
    // Fellkuppel ueber der Stirn, Gesicht/Visier bleiben frei
    const cg = ctx.createRadialGradient(hx - 5, hy - R - 5, 3, hx, hy - 4, R + 5);
    cg.addColorStop(0, shade(d.helm, 0.5)); cg.addColorStop(0.55, d.helm);
    cg.addColorStop(1, shade(d.helm, -0.45));
    ctx.fillStyle = cg; ctx.beginPath();
    ctx.moveTo(hx - R - 2.6, hy - 4.4);
    ctx.quadraticCurveTo(hx - R - 3.4, hy - R - 7, hx, hy - R - 8.6);
    ctx.quadraticCurveTo(hx + R + 3.4, hy - R - 7, hx + R + 2.6, hy - 4.4);
    ctx.quadraticCurveTo(hx + 6, hy - 8.6, hx, hy - 8.2);
    ctx.quadraticCurveTo(hx - 6, hy - 8.6, hx - R - 2.6, hy - 4.4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
    // Fell-Textur auf der Kuppel
    ctx.strokeStyle = 'rgba(255,240,214,.42)'; ctx.lineWidth = 1.15;
    for (let i = 0; i < 7; i++) { const px = hx - 11 + i * 3.7;
      ctx.beginPath(); ctx.moveTo(px, hy - R - 4.6 + Math.abs(i - 3) * 1.5);
      ctx.quadraticCurveTo(px + 1.6, hy - R - 1, px + 0.6, hy - 8.8);
      ctx.stroke(); }
    // Hochgeklappte Frontklappe mit rotem Stern + Lichtstreifen
    plate(ctx, [[hx - 8.8, hy - R - 1.2], [hx + 8.8, hy - R - 1.2],
      [hx + 7.6, hy - R - 9.6], [hx - 7.6, hy - R - 9.6]],
      shade(d.helm, 0.16), { rivets: false, glow: d.trim });
    drawEmblem(ctx, 'star', hx, hy - R - 5.6, { ...d, light: d.accent });
    // Kinnband mit Schnalle
    ctx.strokeStyle = shade(d.armor2, 0.25); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(hx - R + 2, hy + 13.5);
    ctx.quadraticCurveTo(hx, hy + 17.4, hx + R - 2, hy + 13.5); ctx.stroke();
    plate(ctx, [[hx - 3, hy + 14.6], [hx + 3, hy + 14.6],
      [hx + 3, hy + 18.2], [hx - 3, hy + 18.2]], d.accent, { rivets: false });
  } else if (st === 'tactical') { // Taktik-Helm (Marek)
    // Tarnflecken auf der Schale
    ctx.fillStyle = alpha(d.accent, 0.55);
    for (const [ox, oy, rr] of [[-7, -8, 4], [6, -10, 3.4], [0, -13, 3], [-10, -2, 2.6]])
      { ctx.beginPath(); ctx.ellipse(hx + ox, hy + oy, rr, rr * 0.6, 0.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = alpha(d.armor2, 0.7);
    for (const [ox, oy, rr] of [[-3, -11, 3], [9, -5, 2.8], [-11, -7, 2.4]])
      { ctx.beginPath(); ctx.ellipse(hx + ox, hy + oy, rr, rr * 0.6, -0.4, 0, 7); ctx.fill(); }
    // Helmrand / Krempe rundum mit Lichtstreifen in Spielerfarbe
    ctx.fillStyle = shade(d.helm, -0.18);
    ctx.beginPath(); ctx.ellipse(hx, hy - 5.4, R + 3.4, 4.6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = d.trim; ctx.lineWidth = 2.2;
    ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.ellipse(hx, hy - 6.6, R + 2.2, 3.8, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke(); ctx.shadowBlur = 0;
    // Front-Halterung (Nachtsicht-Mount) + Rang-Stern auf der Stirn
    plate(ctx, [[hx + f * 7, hy - 12.5], [hx + f * 13, hy - 11],
      [hx + f * 13, hy - 6.4], [hx + f * 7, hy - 7.6]],
      shade(d.armor2, 0.2), { rivets: false, glow: d.trim });
    drawEmblem(ctx, 'rank', hx - f * 4.5, hy - 10.5, { ...d, light: d.accent });
    // Seiten-Schiene + kurze Antenne + Mikrofon-Buegel zum Mund
    plate(ctx, [[hx - f * 13.5, hy - 3], [hx - f * 8, hy - 3.8],
      [hx - f * 8, hy + 0.6], [hx - f * 13.5, hy + 1.2]],
      shade(d.armor2, 0.25), { rivets: false });
    ctx.strokeStyle = shade(d.armor2, 0.35); ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.moveTo(hx - f * 11, hy - 3);
    ctx.lineTo(hx - f * 14.5, hy - 19); ctx.stroke();
    ctx.fillStyle = Math.sin(t * 5) > 0 ? d.trim : shade(d.trim, -0.45);
    ctx.beginPath(); ctx.arc(hx - f * 14.5, hy - 20, 2, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(d.under, 0.45); ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(hx - f * 11.4, hy + 3.5);
    ctx.quadraticCurveTo(hx - f * 6, hy + 10.5, hx + f * 3.5, hy + 9.6);
    ctx.stroke(); // Mikrofon-Buegel
    disc(ctx, hx + f * 4.6, hy + 9.4, 2.3, d.armor2, d.trim); // Mikrofon
    // Kinnband mit Schnalle
    ctx.strokeStyle = shade(d.armor2, 0.25); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(hx - R + 2, hy + 10.5);
    ctx.quadraticCurveTo(hx, hy + 15.4, hx + R - 2, hy + 10.5); ctx.stroke();
  } else if (st === 'headset') { // Headset + Code-Brille (Bollec)
    // Dunkles Haar oben, Gesicht/Visier frei
    ctx.fillStyle = '#111827'; ctx.beginPath();
    ctx.moveTo(hx - R, hy - 4);
    ctx.quadraticCurveTo(hx - R - 1, hy - R - 5, hx - 3, hy - R - 6);
    ctx.quadraticCurveTo(hx + 8, hy - R - 8, hx + R, hy - 6);
    ctx.quadraticCurveTo(hx + 5, hy - 9, hx, hy - 8);
    ctx.quadraticCurveTo(hx - 7, hy - 9, hx - R, hy - 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Headset-Buegel + Ohrmuscheln mit Licht
    ctx.strokeStyle = shade(d.armor, 0.25); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(hx, hy - 1, R + 1.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    for (const s of [-1, 1]) {
      disc(ctx, hx + s * (R + 0.5), hy + 1, 5.6, d.armor2, d.trim);
      disc(ctx, hx + s * (R + 0.5), hy + 1, 2.5, d.light, null);
    }
    // Brille ueber dem Visier
    ctx.strokeStyle = d.accent; ctx.lineWidth = 2.2;
    ctx.shadowColor = d.accent; ctx.shadowBlur = 0;
    for (const s of [-1, 1]) { ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(vx + s * 5.2 - 4.4, hy - 6.2, 8.8, 7.6, 2.4);
      else ctx.rect(vx + s * 5.2 - 4.4, hy - 6.2, 8.8, 7.6);
      ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(vx - 1, hy - 3.4); ctx.lineTo(vx + 1, hy - 3.4); ctx.stroke();
    ctx.shadowBlur = 0;
    // Mikrofon-Buegel zum Mund
    ctx.strokeStyle = shade(d.under, 0.5); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(hx - f * (R + 0.5), hy + 4);
    ctx.quadraticCurveTo(hx - f * 6, hy + 11, hx + f * 4, hy + 9.8); ctx.stroke();
    disc(ctx, hx + f * 5.2, hy + 9.6, 2.6, d.armor2, d.trim);
  } else if (st === 'aero') { // Renn-Finne + Streifen
    ctx.fillStyle = d.accent; ctx.beginPath();
    ctx.moveTo(hx - f * 11, hy - R + 6);
    ctx.quadraticCurveTo(hx - f * 2, hy - R - 9, hx + f * 8, hy - R - 4);
    ctx.lineTo(hx + f * 4, hy - R + 4);
    ctx.quadraticCurveTo(hx - f * 4, hy - R + 1, hx - f * 11, hy - R + 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.strokeStyle = d.trim; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(hx, hy, R - 2, Math.PI * 1.2, Math.PI * 1.75); ctx.stroke();
  }
  ctx.restore();
}

// ---------- Schulterpanzer ----------
function drawShoulder(ctx, sx, sy, d, front, f) {
  const r = d.extra === 'bigshoulders' ? 16.5 : 14.5;
  // Segmentierte Kugel: 3 Plattenbaender
  for (let i = 0; i < 3; i++) {
    const rr = r - i * 3.6, yy = sy - 2 + i * 4.6;
    const g = ctx.createRadialGradient(sx - rr * 0.4, yy - rr * 0.5, 2, sx, yy, rr);
    const base = i % 2 ? d.armor2 : (front ? d.armor : shade(d.armor, -0.14));
    g.addColorStop(0, shade(base, 0.5)); g.addColorStop(0.6, base);
    g.addColorStop(1, shade(base, -0.45));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.arc(sx, yy, rr, Math.PI * 0.95, Math.PI * 2.05); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(8,10,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(sx, sy - 2, r - 1.6, Math.PI * 1.12, Math.PI * 1.6); ctx.stroke();
  disc(ctx, sx + f * 3, sy - 6, 3.6, d.armor2, d.trim); // Schulter-Licht
  if (d.extra === 'bigshoulders') // Zusatz-Spitzen
    for (const off of [-8, 0, 8]) {
      ctx.fillStyle = d.accent; ctx.beginPath();
      ctx.moveTo(sx + off - 3, sy - r + 4);
      ctx.lineTo(sx + off, sy - r - 6); ctx.lineTo(sx + off + 3, sy - r + 4);
      ctx.closePath(); ctx.fill();
    }
}

// ---------- Kanonenarm (Spitze = Hitbox-Ende) ----------
export function drawCannon(ctx, elbow, hand, d) {
  const ang = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
  const tube = Math.hypot(hand.x - elbow.x, hand.y - elbow.y);
  ctx.save(); ctx.translate(elbow.x, elbow.y); ctx.rotate(ang);
  // Rohr mit Volumen-Gradient, Ringen, Kuehlrippen, Leuchtlinie
  const g = ctx.createLinearGradient(0, -10, 0, 10);
  g.addColorStop(0, '#aeb9c6'); g.addColorStop(0.35, '#6b7280');
  g.addColorStop(0.75, '#374151'); g.addColorStop(1, '#1c2431');
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-2, -9.5, tube + 2, 19, 5);
  else ctx.rect(-2, -9.5, tube + 2, 19);
  ctx.fill(); ctx.strokeStyle = 'rgba(8,10,18,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = shade(d.armor, -0.05); // Panzer-Manschette
  ctx.fillRect(-2, -11, Math.min(15, tube * 0.4), 22);
  ctx.strokeRect(-2, -11, Math.min(15, tube * 0.4), 22);
  ctx.fillStyle = '#232b38';
  for (let i = 0; i < 3; i++) // Kuehlrippen
    ctx.fillRect(tube * (0.42 + i * 0.13), -11, 3.4, 22);
  ctx.fillStyle = d.trim; ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
  ctx.fillRect(tube * 0.4, -2.2, tube * 0.52, 4.4); // Energie-Linie
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#111827'; // Muendung
  ctx.beginPath(); ctx.ellipse(tube, 0, 4.6, 8.6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = d.light; ctx.lineWidth = 2;
  ctx.shadowColor = d.light; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(tube, 0, 4.6, 8.6, 0, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.fillRect(2, -8, tube - 6, 2.4); // Reflex oben
  ctx.restore();
}

// ---------- Ganzer Character (Pose kommt aus basic.js) -------
// P: {design, f, cx, y, drop, hip, shoulder, backShoulder,
//     legs:[{side,knee,foot}], backArm:{elbow,hand}|null,
//     cannon:{elbow,hand}, headTilt, t, drinkArm:{...}|null,
//     canDraw:fn|null}
const charSpriteCache = new Map();
export function drawCharacterBody(ctx, P) {
  if (!P.canDraw && typeof document !== 'undefined') {
    const r = v => Math.round(v * 2) / 2;
    const rel = pt => pt ? `${r(pt.x - P.cx)},${r(pt.y - P.y)}` : '-';
    const key = [P.design.id || P.design.armor, P.design.player ?? P.design.trim, P.design.helmStyle, P.design.pack, P.design.extra, P.f, r(P.drop),
      Math.floor((P.t || 0) * 4), r(P.headTilt || 0),
      ...P.legs.map(l => rel(l.knee) + '/' + rel(l.foot)),
      rel(P.backArm?.elbow), rel(P.backArm?.hand),
      rel(P.cannon.elbow), rel(P.cannon.hand),
      P.slide ? 'slide' + Math.round(P.slide.blend * 20) +
        [P.slide.supportElbow,P.slide.supportHand,P.slide.topElbow,
         P.slide.topHand,P.slide.bentKnee,P.slide.bentFoot,
         P.slide.extKnee,P.slide.extFoot].map(rel).join('/') : '',
      rel(P.hip), rel(P.shoulder), rel(P.slide?.head),
      rel(P.drinkArm?.hand), Math.round((P.tint || 0) * 12)].join('|');
    let spr = charSpriteCache.get(key);
    if (!spr) {
      if (charSpriteCache.size > 96) charSpriteCache.clear();
      spr = document.createElement('canvas');
      spr.width = 360; spr.height = 300;
      const g = spr.getContext('2d');
      g.scale(1.5, 1.5); g.translate(120 - P.cx, 60 - P.y);
      drawCharacterBodyDirect(g, P);
      if (P.tint > 0) { // leicht roetlich, nur Modell-Pixel
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(239,68,68,${P.tint})`;
        g.fillRect(P.cx - 120, P.y - 60, 240, 200);
        g.globalCompositeOperation = 'source-over';
      }
      charSpriteCache.set(key, spr);
    }
    ctx.drawImage(spr, P.cx - 120, P.y - 60, 240, 200);
    return;
  }
  drawCharacterBodyDirect(ctx, P);
}
function drawSlideBody(ctx, P) {
  // Slide-Pose (Leon): Character liegt seitlich auf dem Boden,
  // Beine ausgestreckt nach vorne, ein Bein angewinkelt mit
  // Fuss auf dem Boden (Oberschenkel hoch, Schienbein runter,
  // Dreieck), Kopf auf einem Arm abgestuetzt, Blick zum
  // Spieler, andere Hand auf dem Oberschenkel, Ellenbogen
  // Richtung Decke. Alles eigene Glieder, kein Overlay.
  const d = P.design, f = P.f, S = P.slide;
  // Ausgestrecktes Bein hinten (dunkler = Tiefe)
  limbArmor(ctx, S.hip, S.extKnee, 14.5, 13,
    shade(d.armor, -0.22), null, { texture:true });
  limbArmor(ctx, S.extKnee, S.extFoot, 13, 10.5,
    shade(d.armor2, -0.25), null, {});
  boot(ctx, S.extFoot, f, d);
  // Stuetz-Arm (Kanonenarm): Ellenbogen am Boden, Hand am Kopf
  limbArmor(ctx, S.supportShoulder, S.supportElbow, 15, 13,
    d.armor, d.trim, {});
  drawCannon(ctx, S.supportElbow, S.supportHand, d);
  // Liegender Torso entlang der Wirbelsaeule Huefte->Schulter
  const hip = S.hip, sh = S.shoulder;
  const ang = Math.atan2(sh.y - hip.y, sh.x - hip.x);
  const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
  const torsoPt = (t, w) => ({ x: hip.x + (sh.x - hip.x) * t + nx * w,
    y: hip.y + (sh.y - hip.y) * t + ny * w });
  const t00 = torsoPt(0, -13), t01 = torsoPt(0, 13);
  const t10 = torsoPt(1, 15), t11 = torsoPt(1, -15);
  plate(ctx, [[t00.x,t00.y],[t01.x,t01.y],[t10.x,t10.y],[t11.x,t11.y]],
    d.under, { rivets:false });
  const c00 = torsoPt(0.35, -14), c01 = torsoPt(0.35, 14);
  const c10 = torsoPt(1, 16), c11 = torsoPt(1, -16);
  plate(ctx, [[c00.x,c00.y],[c01.x,c01.y],[c10.x,c10.y],[c11.x,c11.y]],
    d.armor, {});
  const belt0 = torsoPt(0.02, -14), belt1 = torsoPt(0.02, 14);
  const belt2 = torsoPt(0.22, 13), belt3 = torsoPt(0.22, -13);
  plate(ctx, [[belt0.x,belt0.y],[belt1.x,belt1.y],
    [belt2.x,belt2.y],[belt3.x,belt3.y]], d.armor2, { rivets:false });
  const core = torsoPt(0.72, 0);
  ctx.fillStyle = alpha(d.light, 0.30);
  ctx.beginPath(); ctx.arc(core.x, core.y, 9.5, 0, 7); ctx.fill();
  disc(ctx, core.x, core.y, 6.4, shade(d.armor2, 0.15), null);
  drawEmblem(ctx, d.emblem, core.x, core.y, d);
  ctx.strokeStyle = d.trim; ctx.lineWidth = 2.2;
  ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
  const strip0 = torsoPt(0.25, -13), strip1 = torsoPt(0.95, -15);
  ctx.beginPath(); ctx.moveTo(strip0.x, strip0.y);
  ctx.lineTo(strip1.x, strip1.y); ctx.stroke(); ctx.shadowBlur = 0;
  // Kopf: Blick zum Spieler (Visier frontal), auf Arm gestuetzt
  drawHead(ctx, { ...P, cx: S.head.x - f * 2, y: S.head.y - 11,
    drop: 0, headTilt: 0 });
  drawShoulder(ctx, S.supportShoulder.x, S.supportShoulder.y, d, false, f);
  drawShoulder(ctx, S.shoulder.x, S.shoulder.y, d, true, f);
  // Angewinkeltes Bein vorne: Dreieck, Fuss auf dem Boden
  limbArmor(ctx, S.hip, S.bentKnee, 16, 13, d.armor, d.trim, {});
  limbArmor(ctx, S.bentKnee, S.bentFoot, 13, 10.5, d.armor2, d.trim, {});
  boot(ctx, S.bentFoot, f, d);
  // Oberer Arm: Ellenbogen Richtung Decke, Hand auf Oberschenkel
  limbArmor(ctx, S.shoulder, S.topElbow, 13.5, 11.5,
    shade(d.armor, -0.08), d.trim, {});
  limbArmor(ctx, S.topElbow, S.topHand, 11.5, 10, d.armor2, null, {});
  gauntlet(ctx, S.topHand, f, d);
  // Rim-Light in Spielerfarbe entlang der liegenden Silhouette
  ctx.save();
  ctx.strokeStyle = alpha(d.trim, 0.55); ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(S.head.x - f * 12, S.head.y - 10);
  ctx.quadraticCurveTo(sh.x, sh.y - 16, hip.x, hip.y - 14);
  ctx.stroke(); ctx.restore();
}
function drawCharacterBodyDirect(ctx, P) {
  const d = P.design, f = P.f;
  if (P.slide) { drawSlideBody(ctx, P); return; }
  if (d.id === 'mori') drawMoriChair(ctx, P);
  drawPack(ctx, P);
  // Hinteres Bein (dunkler = Tiefe), vorderes Bein
  const legs = [...P.legs].sort((a, b) => a.side - b.side);
  for (const leg of legs) {
    const front = leg.side > 0;
    limbArmor(ctx, P.hip, leg.knee, front ? 16 : 14.5, 13,
      front ? d.armor : shade(d.armor, -0.22), front ? d.trim : null,
      { texture: !front });
    limbArmor(ctx, leg.knee, leg.foot, 13, 10.5,
      front ? d.armor2 : shade(d.armor2, -0.25), front ? d.trim : null, {});
    boot(ctx, leg.foot, f, d);
  }
  drawTorso(ctx, P);
  if (P.backArm) { // hinterer Gauntlet-Arm
    limbArmor(ctx, P.backShoulder, P.backArm.elbow, 13.5, 11.5,
      shade(d.armor, -0.2), null, { texture: true });
    limbArmor(ctx, P.backArm.elbow, P.backArm.hand, 11.5, 10,
      shade(d.armor2, -0.12), null, {});
    gauntlet(ctx, P.backArm.hand, f, d);
  }
  drawHead(ctx, P);
  drawShoulder(ctx, P.backShoulder.x, P.backShoulder.y, d, false, f);
  drawShoulder(ctx, P.shoulder.x, P.shoulder.y, d, true, f);
  // Kanonenarm: Oberarm-Panzer + Rohr, Spitze exakt Handpunkt
  limbArmor(ctx, P.shoulder, P.cannon.elbow, 15, 13, d.armor, d.trim, {});
  drawCannon(ctx, P.cannon.elbow, P.cannon.hand, d);
  if (P.drinkArm) { // Trinken: eigener Arm fuehrt (Leon-Regel)
    limbArmor(ctx, P.drinkArm.shoulder, P.drinkArm.elbow, 13, 11,
      shade(d.armor, -0.1), d.trim, {});
    limbArmor(ctx, P.drinkArm.elbow, P.drinkArm.hand, 11, 9.5, d.armor2, null, {});
    if (P.canDraw) P.canDraw(P.drinkArm.hand);
    gauntlet(ctx, P.drinkArm.hand, f, d);
  }
  // Rim-Light in Spielerfarbe an der Silhouette (Lesbarkeit)
  ctx.save();
  ctx.strokeStyle = alpha(d.trim, 0.55); ctx.lineWidth = 2;
  ctx.shadowColor = d.trim; ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(P.cx - f * 16, P.y + 26 + P.drop);
  ctx.quadraticCurveTo(P.cx - f * 19, P.y + 48 + P.drop,
    P.cx - f * 12, P.hip.y + 6);
  ctx.stroke(); ctx.restore();
}
// Portrait fuer Auswahl/Foto: gleiche Figur, Idle-Pose.
export function drawPortrait(ctx, id, playerId, x, y, scale, t = 0) {
  const d = charArt(id, playerId);
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const cx = 18, hip = { x: cx, y: 56 };
  drawCharacterBody(ctx, {
    design: d, f: 1, cx, y: 0, drop: 0, hip,
    shoulder: { x: cx + 6, y: 30 }, backShoulder: { x: cx - 10, y: 32 },
    legs: [{ side: -1, knee: { x: cx - 6, y: 76 }, foot: { x: cx - 9, y: 93 } },
           { side: 1, knee: { x: cx + 8, y: 76 }, foot: { x: cx + 13, y: 93 } }],
    backArm: { elbow: { x: cx - 22, y: 52 }, hand: { x: cx - 26, y: 72 } },
    cannon: { elbow: { x: cx + 18, y: 50 }, hand: { x: cx + 30, y: 68 } },
    headTilt: 0, t,
  });
  ctx.restore();
}

// ---------- Map-Hintergruende: futuristisch, 2.5D ----------
// Drei Tiefenebenen mit Parallax + animiertem Leben (Drohnen,
// Flugzeuge, Holo-Schilder, winzige Leute). Ebenen werden als
// Kacheln (Periode 480) gecacht; Parallax-Faktoren sind so
// gewaehlt, dass Weltbreite*Faktor ein Vielfaches der Periode
// ist -> Loop am Map-Rand nahtlos ohne Flackern.
export const BG_PERIOD = 480;
const layerCache = new Map();
export function bgParallax(mapWidthTiles) {
  const world = mapWidthTiles * 48;
  const k = [2, 4, 6, 8].map(n => n * BG_PERIOD / world);
  return k; // fern, mittel, nah, ganz nah (Tiefe, Leon)
}
const DECO_KIND = {
  flowers:'nature', snow:'nature', clouds:'sky', desert:'desert',
  jungle:'nature', beach:'nature', mushrooms:'nature',
  crystals:'crystal', pipes:'industrial', torches:'castle',
  ghost:'castle', fortress:'castle', volcano:'volcano',
  night:'city', cybercity:'city', christmas:'christmas', arena:'industrial',
};
export function decoKind(deco) { return DECO_KIND[deco] || 'city'; }

function layerCanvas(map, layer) {
  const key = `${map.id || map.name}|${layer}`;
  if (layerCache.has(key)) return layerCache.get(key);
  const c = document.createElement('canvas');
  c.width = BG_PERIOD; c.height = 560;
  const g = c.getContext('2d');
  g.translate(0, -160); // oben leerer Himmel wird nicht geblittet
  const theme = map.theme || {};
  const kind = decoKind(theme.deco);
  let rng = seededRng(hashStr(key));
  const depth = [0.45, 0.68, 0.9, 1][layer]; // Farb-Tiefe
  const sil = mixHex(theme.hillDark || '#334155', theme.skyTop || '#0f172a',
    1 - depth);
  const sil2 = mixHex(theme.hill || '#475569', theme.skyTop || '#0f172a',
    1 - depth);
  const accent = theme.accent || '#ff4f7b';
  const accent2 = theme.accent2 || '#ffb703';
  const baseY = 720;
  // Objekte immer an beiden Raendern duplizieren: nichts wird
  // an der Kachel-Naht gerade abgeschnitten (Leon).
  const wrap = (x, fn) => { fn(x - BG_PERIOD); fn(x); fn(x + BG_PERIOD); };
  const windows = (x, y, w, h, density) => {
    const cols = Math.max(1, Math.floor(w / 13));
    const rows = Math.max(1, Math.floor(h / 17));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if (rng() > density) continue;
      g.fillStyle = rng() > 0.82 ? accent : (rng() > 0.5 ? accent2 : '#ffe9a8');
      g.globalAlpha = 0.35 + depth * 0.6;
      g.fillRect(x + 4 + i * 13, y + 7 + j * 17, 6.4, 8.4);
    }
    g.globalAlpha = 1;
  };
  const tower = (x, w, h, col) => {
    const y = baseY - h;
    const grad = g.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, shade(col, 0.22)); grad.addColorStop(0.55, col);
    grad.addColorStop(1, shade(col, -0.34));
    g.fillStyle = grad; g.fillRect(x, y, w, h);
    g.fillStyle = shade(col, 0.34); g.fillRect(x, y, w, 5); // Dachkante
    // 3D: Dachflaeche + Seitenflaeche versetzt (Tiefe, Leon)
    g.fillStyle = shade(col, 0.42); g.beginPath();
    g.moveTo(x, y); g.lineTo(x + 11, y - 11); g.lineTo(x + w + 11, y - 11);
    g.lineTo(x + w, y); g.closePath(); g.fill();
    g.fillStyle = shade(col, -0.42); g.beginPath();
    g.moveTo(x + w, y); g.lineTo(x + w + 11, y - 11);
    g.lineTo(x + w + 11, y + h - 11); g.lineTo(x + w, y + h);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.20)'; g.fillRect(x, y, 3.4, h);
    g.fillStyle = shade(col, -0.3); g.fillRect(x + w - 7, y, 7, h); // Seite
    if (rng() > 0.45) { // Antenne + Blinklicht-Basis
      g.strokeStyle = shade(col, -0.2); g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y - 22 - rng() * 26);
      g.stroke();
      g.fillStyle = accent; g.beginPath();
      g.arc(x + w / 2, y - 24 - rng() * 24, 2.6, 0, 7); g.fill();
    }
    if (rng() > 0.6) { // Holo-Schild
      g.fillStyle = alpha(accent, 0.85);
      g.fillRect(x + 4, y + 16 + rng() * 40, w - 8, 13);
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 3; i++)
        g.fillRect(x + 8 + i * (w / 3.4), y + 20 + rng() * 40, w / 5, 3);
    }
    windows(x, y, w, h, 0.34 + layer * 0.16);
  };
  const dome = (x, w, h, col) => {
    const y = baseY - h;
    const grad = g.createLinearGradient(x, y, x + w, baseY);
    grad.addColorStop(0, shade(col, 0.3)); grad.addColorStop(1, shade(col, -0.35));
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x, baseY); g.lineTo(x, y + h * 0.42);
    g.quadraticCurveTo(x + w / 2, y - h * 0.3, x + w, y + h * 0.42);
    g.lineTo(x + w, baseY); g.closePath(); g.fill();
    g.strokeStyle = alpha(accent2, 0.28 + depth * 0.3); g.lineWidth = 2;
    g.beginPath(); g.ellipse(x + w / 2, y + h * 0.42, w / 2, h * 0.16, 0, 0, 7);
    g.stroke(); // Energie-Ring
    windows(x + 6, y + h * 0.5, w - 12, h * 0.44, 0.3);
  };
  const tree = (x, h, col) => { // Holo-/Tech-Baum
    const y = baseY - h;
    g.fillStyle = shade(col, -0.25);
    g.fillRect(x - 4.4, baseY - h * 0.62, 8.8, h * 0.62);
    for (let i = 0; i < 3; i++) {
      const r = h * (0.185 - i * 0.04), cy = y + h * 0.24 - i * h * 0.15;
      const grad = g.createRadialGradient(x - r * 0.4, cy - r * 0.4, 2, x, cy, r);
      grad.addColorStop(0, shade(col, 0.42)); grad.addColorStop(1, shade(col, -0.3));
      g.fillStyle = grad; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
    }
    g.fillStyle = accent; // Leucht-Fruechte
    for (let i = 0; i < 5; i++) { g.beginPath();
      g.arc(x + (rng() - 0.5) * h * 0.44, y + h * (0.08 + rng() * 0.34), 2.4, 0, 7);
      g.fill(); }
  };
  const crystal = (x, h, col) => {
    const y = baseY - h;
    for (const [off, hh, ww] of [[0, h, 17], [-15, h * 0.62, 12], [15, h * 0.74, 13]]) {
      const grad = g.createLinearGradient(x + off - ww, baseY, x + off + ww, y);
      grad.addColorStop(0, shade(col, -0.3)); grad.addColorStop(0.6, col);
      grad.addColorStop(1, shade(accent, 0.35));
      g.fillStyle = grad; g.beginPath();
      g.moveTo(x + off - ww, baseY); g.lineTo(x + off, baseY - hh);
      g.lineTo(x + off + ww, baseY); g.closePath(); g.fill();
      g.strokeStyle = alpha(accent, 0.65); g.lineWidth = 1.6; g.stroke();
    }
  };
  const spire = (x, w, h, col) => { // Burg-/Festungs-Turm futuristisch
    tower(x, w, h * 0.78, col);
    const y = baseY - h;
    g.fillStyle = shade(accent, -0.15); g.beginPath();
    g.moveTo(x - 4, baseY - h * 0.78); g.lineTo(x + w / 2, y);
    g.lineTo(x + w + 4, baseY - h * 0.78); g.closePath(); g.fill();
    g.fillStyle = accent2; g.beginPath();
    g.arc(x + w / 2, y - 3, 3, 0, 7); g.fill();
  };
  const island = (x, w, y, col) => { // schwebende Insel (Wolkenhimmel)
    const grad = g.createLinearGradient(x, y, x, y + 60);
    grad.addColorStop(0, shade(col, 0.4)); grad.addColorStop(1, shade(col, -0.4));
    g.fillStyle = grad; g.beginPath();
    g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y);
    g.lineTo(x + w * 0.18, y + 52); g.lineTo(x - w * 0.1, y + 66);
    g.closePath(); g.fill();
    g.fillStyle = shade(theme.top || '#e0f2fe', 0.1);
    g.beginPath(); g.ellipse(x, y, w / 2, 11, 0, 0, 7); g.fill();
    if (w > 78) { // Haus steht AUF der Insel (nicht am Boden)
      g.fillStyle = shade(col, 0.12); g.fillRect(x - 13, y - 34, 26, 34);
      g.fillStyle = shade(col, 0.42); g.beginPath();
      g.moveTo(x - 16, y - 34); g.lineTo(x, y - 48); g.lineTo(x + 16, y - 34);
      g.closePath(); g.fill();
      g.fillStyle = accent2; g.fillRect(x - 8, y - 26, 6, 8);
      g.fillRect(x + 3, y - 26, 6, 8);
    }
    g.fillStyle = alpha(accent, 0.45); // Schwebe-Ring
    g.beginPath(); g.ellipse(x, y + 74, w * 0.3, 6, 0, 0, 7); g.fill();
  };
  const count = [15, 12, 9, 6][layer];
  const hMin = [150, 200, 255, 110][layer], hMax = [310, 395, 480, 215][layer];
  for (let i = 0; i < count; i++) {
    const x = (i + rng() * 0.85) * BG_PERIOD / count;
    const h = hMin + rng() * (hMax - hMin);
    const w = 44 + rng() * 58;
    const col = i % 2 ? sil : sil2;
    // Naht-Fix (Leon, 2026-12-29): Jede Wrap-Kopie desselben
    // Objekts muss EXAKT gleich aussehen (Form Baum/Kuppel,
    // Fenster, Fruechte, Insel-Hoehe). Vorher wuerfelte jede
    // Kopie neu, die Haelften an der Kachel-Naht passten nicht
    // zusammen -> gerade Schnittkanten mitten durch Objekte.
    // Darum pro Objekt eigener Seed, vor jeder Kopie zurueck-
    // gesetzt: links/rechts der Naht ergaenzt sich ein
    // vollstaendiges Objekt, nichts halbiert/abgeschnitten.
    const objSeed = (hashStr(key) ^ Math.imul(i + 1, 2654435761)) >>> 0;
    wrap(x, xx => {
      rng = seededRng(objSeed);
      if (kind === 'nature') {
        if (rng() > 0.42) tree(xx + w / 2, h * 0.92, col);
        else dome(xx, w + 16, h * 0.72, col);
      } else if (kind === 'crystal') {
        if (rng() > 0.4) crystal(xx + w / 2, h, col);
        else tower(xx, w * 0.8, h * 0.8, col);
      } else if (kind === 'castle') {
        if (rng() > 0.35) spire(xx, w * 0.82, h, col);
        else tower(xx, w, h * 0.85, col);
      } else if (kind === 'sky') {
        // y so, dass Hausdach (y-48) ueber der Kachel-Oberkante
        // (160) bleibt und Ring (y+74) ueber dem Boden: Insel
        // immer vollstaendig, nie oben/unten abgeschnitten.
        if (rng() > 0.42) island(xx + w / 2, w + 18, 225 + rng() * 245, col);
      } else if (kind === 'desert') {
        if (rng() > 0.5) { // Pyramiden-Station
          const grad = g.createLinearGradient(xx, baseY - h, xx + w + 30, baseY);
          grad.addColorStop(0, shade(col, 0.35)); grad.addColorStop(1, shade(col, -0.35));
          g.fillStyle = grad; g.beginPath();
          g.moveTo(xx, baseY); g.lineTo(xx + (w + 30) / 2, baseY - h);
          g.lineTo(xx + w + 30, baseY); g.closePath(); g.fill();
          g.strokeStyle = alpha(accent, 0.7); g.lineWidth = 2;
          g.beginPath(); g.moveTo(xx + 8, baseY - h * 0.3);
          g.lineTo(xx + w + 22, baseY - h * 0.3); g.stroke();
          windows(xx + w * 0.3, baseY - h * 0.52, w * 0.4, h * 0.4, 0.3);
        } else dome(xx, w + 14, h * 0.7, col);
      } else if (kind === 'volcano') {
        if (i % 4 === 1) { // Vulkan-Kegel mit Lava-Adern
          const grad = g.createLinearGradient(xx, baseY - h, xx + w + 70, baseY);
          grad.addColorStop(0, shade(col, 0.2)); grad.addColorStop(1, shade(col, -0.4));
          g.fillStyle = grad; g.beginPath();
          g.moveTo(xx - 30, baseY); g.lineTo(xx + w / 2 - 13, baseY - h);
          g.lineTo(xx + w / 2 + 13, baseY - h); g.lineTo(xx + w + 40, baseY);
          g.closePath(); g.fill();
          g.strokeStyle = accent; g.lineWidth = 3.4;
          g.shadowColor = accent; g.shadowBlur = 8;
          g.beginPath(); g.moveTo(xx + w / 2, baseY - h + 4);
          g.quadraticCurveTo(xx + w / 2 - 16, baseY - h * 0.55, xx + 6, baseY - 8);
          g.stroke(); g.shadowBlur = 0;
          g.fillStyle = accent2; g.beginPath();
          g.ellipse(xx + w / 2, baseY - h, 15, 5, 0, 0, 7); g.fill();
        } else tower(xx, w, h * 0.8, col);
      } else if (kind === 'christmas') {
        if (rng() > 0.38) { // Leucht-Tanne
          tree(xx + w / 2, h * 0.95, col);
          for (let j = 0; j < 9; j++) {
            g.fillStyle = [accent, accent2, '#ff4f7b', '#4df0ff'][j % 4];
            g.shadowColor = g.fillStyle; g.shadowBlur = 6;
            g.beginPath();
            g.arc(xx + w / 2 + (rng() - 0.5) * h * 0.36,
              baseY - h * (0.25 + rng() * 0.6), 2.8, 0, 7); g.fill();
          }
          g.shadowBlur = 0;
        } else tower(xx, w, h * 0.82, col);
      } else if (kind === 'industrial') {
        tower(xx, w, h * 0.88, col);
        if (rng() > 0.5) { // Rohrleitung
          g.strokeStyle = shade(col, 0.3); g.lineWidth = 9;
          g.beginPath(); g.moveTo(xx + w, baseY - h * 0.5);
          g.lineTo(xx + w + 44, baseY - h * 0.5); g.stroke();
          g.strokeStyle = alpha(accent, 0.8); g.lineWidth = 2.4;
          g.beginPath(); g.moveTo(xx + w, baseY - h * 0.5 - 5);
          g.lineTo(xx + w + 44, baseY - h * 0.5 - 5); g.stroke();
        }
      } else { // city
        if (rng() > 0.72) dome(xx, w + 12, h * 0.74, col);
        else tower(xx, w, h, col);
      }
    });
  }
  // Boden-Nebel / Lichtband unten (Tiefe, verdeckt nichts)
  const fog = g.createLinearGradient(0, 560, 0, 720);
  fog.addColorStop(0, 'rgba(255,255,255,0)');
  fog.addColorStop(1, alpha(theme.skyBottom || '#94a3b8', 0.10 + layer * 0.05));
  g.fillStyle = fog; g.fillRect(0, 560, BG_PERIOD, 160);
  layerCache.set(key, c);
  return c;
}

// Animiertes Leben ueber den Ebenen: Drohnen, Flugzeuge mit
// Lichtspur, winzige Leute auf der nahen Ebene (super klein
// gegenueber Gebaeuden), Blinklichter.
function drawBgLife(ctx, map, camX, camY, view, t, pars) {
  const theme = map.theme || {};
  const accent = theme.accent || '#ff4f7b';
  const accent2 = theme.accent2 || '#ffb703';
  const rng = seededRng(hashStr(map.id || map.name));
  const wrapX = (worldX, par) => {
    const period = BG_PERIOD;
    let x = (worldX - camX * par) % period;
    if (x < -160) x += period * Math.ceil((view.w + 320) / period);
    return x;
  };
  // Flugzeuge (fern, schnell, Lichtspur)
  for (let i = 0; i < 2; i++) {
    const speed = 130 + i * 70, dir = i ? -1 : 1;
    const span = view.w + 420;
    const x = dir > 0 ? ((t * speed + i * 700) % span) - 210
      : span - ((t * speed + i * 500) % span) - 210;
    const y = Math.max(42, 66 + i * 74 + Math.sin(t * 0.9 + i * 3) * 9 - camY * 0.06);
    ctx.strokeStyle = alpha(accent2, 0.5); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - dir * 64, y + 3); ctx.lineTo(x - dir * 12, y);
    ctx.stroke();
    ctx.fillStyle = '#e8f2fb';
    ctx.beginPath(); ctx.ellipse(x, y, 15, 4.6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath();
    ctx.moveTo(x - dir * 4, y - 2); ctx.lineTo(x - dir * 13, y - 10);
    ctx.lineTo(x - dir * 15, y - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = Math.sin(t * 7 + i) > 0 ? '#ff4757' : '#7f1d2d';
    ctx.beginPath(); ctx.arc(x + dir * 13, y, 2.6, 0, 7); ctx.fill();
  }
  // Drohnen (mittel, schweben + Rotor)
  for (let i = 0; i < 3; i++) {
    const base = rng() * BG_PERIOD;
    const x = wrapX(base + Math.sin(t * 0.35 + i * 2.2) * 60, pars[1]) +
      Math.floor(view.w / BG_PERIOD) * 0;
    // Nie oben aus dem Bild geschnitten (Leon): Drohne bleibt
    // bei jeder Kamera-Hoehe vollstaendig sichtbar.
    const y = Math.max(48, 150 + (i % 3) * 96 +
      Math.sin(t * 1.7 + i * 1.9) * 10 - camY * pars[1] * 0.55);
    for (let rep = 0; rep * BG_PERIOD < view.w + BG_PERIOD; rep++) {
      const dx = x + rep * BG_PERIOD;
      if (dx < -60 || dx > view.w + 60) continue;
      ctx.strokeStyle = 'rgba(230,242,251,.75)'; ctx.lineWidth = 2;
      const rot = Math.sin(t * 40 + i) * 11;
      ctx.beginPath(); ctx.moveTo(dx - 13, y - 7); ctx.lineTo(dx - 13 + rot, y - 7);
      ctx.moveTo(dx + 13 - rot, y - 7); ctx.lineTo(dx + 13, y - 7); ctx.stroke();
      ctx.fillStyle = '#2b3547';
      ctx.beginPath(); ctx.ellipse(dx, y, 11, 6.4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(8,10,18,.8)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = accent; ctx.shadowColor = accent; ctx.shadowBlur = 0;
      ctx.beginPath(); ctx.arc(dx, y + 1, 3, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = alpha(accent2, 0.35); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(dx, y + 6); ctx.lineTo(dx, y + 30); ctx.stroke();
    }
  }
  // Winzige Leute auf naher Ebene (Haus >> Mensch)
  const walkY = view.h - 12; // Leute laufen auf dem Boden unten
  for (let i = 0; i < 5; i++) {
    const speed = 16 + (i % 3) * 7, dir = i % 2 ? -1 : 1;
    const span = view.w + 80;
    const x = dir > 0 ? ((t * speed + i * 173) % span) - 40
      : span - ((t * speed + i * 211) % span) - 40;
    const bob = Math.abs(Math.sin(t * 7 + i * 2)) * 1.6;
    ctx.fillStyle = 'rgba(10,14,24,.88)';
    ctx.beginPath(); ctx.arc(x, walkY - 11 - bob, 2.6, 0, 7); ctx.fill();
    ctx.fillRect(x - 2.2, walkY - 9 - bob, 4.4, 7);
    ctx.strokeStyle = 'rgba(10,14,24,.88)'; ctx.lineWidth = 1.8;
    const leg = Math.sin(t * 7 + i * 2) * 3;
    ctx.beginPath(); ctx.moveTo(x, walkY - 2.6 - bob);
    ctx.lineTo(x + leg, walkY); ctx.moveTo(x, walkY - 2.6 - bob);
    ctx.lineTo(x - leg, walkY); ctx.stroke();
    ctx.fillStyle = accent2; ctx.fillRect(x - 2.2, walkY - 9 - bob, 4.4, 1.6);
  }
}

// Gesamter Hintergrund in Bildschirm-Koordinaten.
// Performance: Himmel + Sterne + ferne Ebene sind in eine
// opake Kachel gebacken (ein Blit statt Fill + Sterne +
// Alpha-Ebene), nur Mittel-/Nah-Ebene laufen mit Alpha.
const skyCache = new Map();
const planetCache = new Map();
function planetSprite(map) {
  const key = map.id || map.name;
  if (planetCache.has(key)) return planetCache.get(key);
  const theme = map.theme || {};
  const c = document.createElement('canvas');
  c.width = 200; c.height = 200;
  const g = c.getContext('2d');
  const px = 100, py = 100;
  const glow = g.createRadialGradient(px, py, 6, px, py, 92);
  glow.addColorStop(0, alpha(theme.sun || '#ffd95e', 0.75));
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(px, py, 92, 0, 7); g.fill();
  const pg = g.createRadialGradient(px - 12, py - 13, 4, px, py, 36);
  pg.addColorStop(0, shade(theme.sun || '#ffd95e', 0.55));
  pg.addColorStop(0.65, theme.sun || '#ffd95e');
  pg.addColorStop(1, shade(theme.accent || '#ff4f7b', -0.1));
  g.fillStyle = pg; g.beginPath(); g.arc(px, py, 34, 0, 7); g.fill();
  g.strokeStyle = alpha(theme.accent2 || '#ffb703', 0.85); g.lineWidth = 4;
  g.beginPath(); g.ellipse(px, py + 4, 56, 13, -0.32, 0.15, Math.PI - 0.15);
  g.stroke();
  g.strokeStyle = alpha('#ffffff', 0.5); g.lineWidth = 2;
  g.beginPath(); g.ellipse(px, py + 4, 56, 13, -0.32, Math.PI + 0.2,
    Math.PI * 2 - 0.2); g.stroke();
  planetCache.set(key, c);
  return c;
}
function skyTile(map) {
  const key = map.id || map.name;
  if (skyCache.has(key)) return skyCache.get(key);
  const theme = map.theme || {};
  const c = document.createElement('canvas');
  c.width = BG_PERIOD; c.height = 720;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, theme.skyTop || '#20262e');
  sky.addColorStop(0.62, mixHex(theme.skyTop || '#20262e',
    theme.skyBottom || '#2b3542', 0.55));
  sky.addColorStop(1, theme.skyBottom || '#2b3542');
  g.fillStyle = sky; g.fillRect(0, 0, BG_PERIOD, 720);
  const rng = seededRng(hashStr((map.id || '') + 'sky'));
  const starAlpha = theme.dark ? 0.85 : 0.28;
  for (let i = 0; i < 42; i++) {
    g.fillStyle = `rgba(255,255,255,${starAlpha * (0.55 + rng() * 0.45)})`;
    const sz = i % 9 === 0 ? 2.6 : 1.6;
    const sx = rng() * BG_PERIOD, sy = rng() * 720 * 0.62;
    // Sterne an der Naht duplizieren: nichts abgeschnitten
    for (const ox of [-BG_PERIOD, 0, BG_PERIOD])
      g.fillRect(sx + ox, sy, sz, sz);
  }
  g.globalAlpha = 0.62;
  g.drawImage(layerCanvas(map, 0), 0, 160);
  g.globalAlpha = 1;
  // Unterer Bereich sanft abdunkeln (keine harte Kante)
  const shadeGrad = g.createLinearGradient(0, 500, 0, 720);
  shadeGrad.addColorStop(0, 'rgba(8,12,24,0)');
  shadeGrad.addColorStop(1, 'rgba(8,12,24,.38)');
  g.fillStyle = shadeGrad; g.fillRect(0, 500, BG_PERIOD, 220);
  skyCache.set(key, c);
  return c;
}
// Vertikale Layer-Position (Leon, 2026-12-29): Die Unterkante
// jeder Ebene (Boden aller Objekte) darf NIE ueber dem unteren
// Bildrand enden. Vorher hob die Kamera-Parallax die Ebenen bei
// tiefer Kamera mitten ins Bild: Hintergrund reichte horizontal
// nicht bis unten, Objekte waren halbiert/schwebten. Jetzt wird
// die Ebene am unteren Rand verankert, Objekte stehen voll-
// staendig auf ihrem Boden bis zur Unterkante.
export function bgLayerY(viewH, camY, par, layer) {
  const pinned = viewH - 560;
  const free = pinned - camY * par * 0.55 + layer * 4;
  return Math.max(pinned, free);
}
export function drawBackdrop(ctx, map, camX, camY, view, t) {
  const theme = map.theme || {};
  const pars = bgParallax(map.width || 80);
  // Himmel fuellt immer das ganze Bild (kein unbedeckter Rand)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, view.h);
  skyGrad.addColorStop(0, theme.skyTop || '#20262e');
  skyGrad.addColorStop(1, theme.skyBottom || '#2b3542');
  ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, view.w, view.h);
  const tile = skyTile(map);
  let skyOff = -((camX * pars[0]) % BG_PERIOD);
  if (skyOff > 0) skyOff -= BG_PERIOD;
  const skyY = -camY * pars[0] * 0.55;
  // Himmel-Kachel vertikal wiederholen statt strecken (kein
  // Squeeze bei hoher Ansicht/Foto-Zoom, Leon): vollstaendige
  // Objekte, keine leere Mitte, keine gequetschten Sterne.
  const skyBaseY = view.h - 720 + Math.max(0, skyY);
  for (let x = skyOff; x < view.w; x += BG_PERIOD)
    for (let y = skyBaseY; y > -720; y -= 720)
      ctx.drawImage(tile, x, y);
  // Planet/Sonne mit Ring + Glow (gecachtes Sprite, nie abgeschnitten)
  const px = view.w - 118 - (camX * 0.05 % 60);
  const py = Math.max(92, 92 - camY * 0.08);
  ctx.drawImage(planetSprite(map), px - 100, py - 100);
  // Mittel-/Nah-Parallax-Ebenen (gecacht, nahtlos, Boden unten)
  for (let layer = 1; layer < 4; layer++) {
    const img = layerCanvas(map, layer);
    const par = pars[layer];
    let off = -((camX * par) % BG_PERIOD);
    if (off > 0) off -= BG_PERIOD;
    const yOff = bgLayerY(view.h, camY, par, layer);
    ctx.globalAlpha = [0.62, 0.8, 0.94, 0.5][layer];
    // Ebene nach oben wiederholen, bis die ganze Hoehe gefuellt
    // ist (vertikal/Foto): Objekte vollstaendig, nichts schwebt
    // ueber einer leeren Mitte.
    for (let x = off; x < view.w; x += BG_PERIOD)
      for (let y = yOff; y > -560; y -= 560)
        ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
  }
  drawBgLife(ctx, map, camX, camY, view, t, pars);
  // Vordergrund-Silhouetten ganz unten (2.5D, verdeckt kein Spiel)
  const fgRng = seededRng(hashStr((map.id || '') + 'fg'));
  ctx.fillStyle = 'rgba(6,9,16,.55)';
  const fgPar = 1.18;
  for (let i = 0; i < 9; i++) {
    const bx = i * 97 + fgRng() * 40, bh = 16 + fgRng() * 30;
    let x = ((bx - camX * fgPar) % (BG_PERIOD * 2) + BG_PERIOD * 2) % (BG_PERIOD * 2);
    for (let rep = 0; x + rep * BG_PERIOD * 2 < view.w + BG_PERIOD; rep++) {
      const dx = x + rep * BG_PERIOD * 2 - BG_PERIOD * 2;
      ctx.beginPath();
      ctx.moveTo(dx, view.h); ctx.lineTo(dx + 7, view.h - bh);
      ctx.lineTo(dx + 13, view.h - bh * 0.55); ctx.lineTo(dx + 19, view.h);
      ctx.closePath(); ctx.fill();
    }
  }
}

// ---------- Bloecke: plastisch, 2.5D, gecachte Sprites ------
const blockCache = new Map();
export function drawBlock(ctx, b, x, y, unit, theme, t, used, itemKind) {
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
    // Kontaktschatten unter der schwebenden Plattform
    ctx.fillStyle = 'rgba(6,9,16,.34)';
    ctx.beginPath();
    ctx.ellipse(x + unit / 2 + 7, y + unit / 2 + 17, unit * 0.52, 6.4, 0, 0, 7);
    ctx.fill();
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
  if (b.belowEmpty) { // Schattenwurf unter schwebendem Block
    ctx.fillStyle = 'rgba(6,9,16,.30)';
    ctx.beginPath();
    ctx.ellipse(x + unit / 2 + 8, y + unit + 13, unit * 0.5, 6, 0, 0, 7);
    ctx.fill();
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
export function drawChargeBall(ctx, x, y, r, ratio, t, dir) {
  const full = ratio >= 1;
  const bolt = full ? '#fde047' : '#38bdf8';
  const core1 = full ? '#fef9c3' : '#e0f2fe';
  const core2 = full ? '#f59e0b' : '#2563eb';
  ctx.save();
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
