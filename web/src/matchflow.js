// V14 Match-Flow: Gewinner-Screen (Smash-artig) + Gameplay-Modifikationen
// direkt in Charakter-/Map-Select. Reine Logik, ohne DOM - testbar.
// Online ist der Host autoritativ: nur seine Mods zaehlen, der Gast
// sieht sie (read-only) und uebernimmt sie saniert.

export const MOD_DEFS = [
  { key: 'starsToWin', label: '✨ Sprites zum Rundensieg', min: 1, max: 99, step: 1 },
  { key: 'roundsToWin', label: '🏆 Rundensiege zum Match', min: 1, max: 99, step: 1 },
  { key: 'lives', label: '♥ Leben pro Runde', min: 1, max: 100, step: 1 }, // 100 = ∞
  { key: 'playerCount', label: '👥 Spieler (lokal)', min: 2, max: 4, step: 1 },
  { key: 'enemyCount', label: '👾 Gegner auf der Map', min: 0, max: 50, step: 1 },
  { key: 'coinCount', label: '🪙 Münzen auf der Map', min: 0, max: 50, step: 1 },
  { key: 'botLevel', label: '🤖 CPU-Stufe', min: 1, max: 10, step: 1 },
  { key: 'itemsOn', label: '🎒 Items', toggle: true },
  { key: 'customMoves', label: '🌀 Custom Moves', toggle: true }
];

const clampInt = (v, lo, hi, dflt) =>
  Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : dflt;

// Fremde/kaputte Werte (localStorage, Online-Nachrichten) sanieren.
export function sanitizeMods(raw, base = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  out.starsToWin = clampInt(src.starsToWin, 1, 99, clampInt(base.starsToWin, 1, 99, 5));
  out.roundsToWin = clampInt(src.roundsToWin, 1, 99, clampInt(base.roundsToWin, 1, 99, 2));
  const livesRaw = src.lives === 'Infinity' || src.lives === Infinity ? 100 : src.lives;
  const livesBase = base.lives === 'Infinity' || base.lives === Infinity ? 100 : base.lives;
  const lives = clampInt(livesRaw, 1, 100, clampInt(livesBase, 1, 100, 5));
  out.lives = lives >= 100 ? 'Infinity' : lives;
  out.playerCount = clampInt(src.playerCount, 2, 4, clampInt(base.playerCount, 2, 4, 2));
  out.enemyCount = clampInt(src.enemyCount, 0, 50, clampInt(base.enemyCount, 0, 50, 6));
  out.coinCount = clampInt(src.coinCount, 0, 50, clampInt(base.coinCount, 0, 50, 12));
  out.botLevel = clampInt(src.botLevel, 1, 10, clampInt(base.botLevel, 1, 10, 4));
  out.itemsOn = typeof src.itemsOn === 'boolean' ? src.itemsOn
    : typeof base.itemsOn === 'boolean' ? base.itemsOn : true;
  out.customMoves = typeof src.customMoves === 'boolean' ? src.customMoves
    : base.customMoves === true;
  return out;
}

export function modsFromSelection(selection, itemIds = []) {
  const rules = selection.itemRules || {};
  const itemsOn = !(itemIds.length && itemIds.every(id => rules[id] === 'off'));
  return sanitizeMods({ ...selection, itemsOn });
}

// Mods auf die Selection anwenden (mutiert + gibt sie zurueck).
// itemsOn=false setzt alle Roulette-Items auf 'off', true loescht die
// Regeln (= alle fuer beide). Feineinstellung bleibt im Items-Grid.
export function applyMods(selection, mods, itemIds = []) {
  const m = sanitizeMods(mods, modsFromSelection(selection, itemIds));
  selection.starsToWin = m.starsToWin;
  selection.roundsToWin = m.roundsToWin;
  selection.lives = m.lives;
  selection.playerCount = m.playerCount;
  selection.enemyCount = m.enemyCount;
  selection.coinCount = m.coinCount;
  selection.botLevel = m.botLevel;
  selection.customMoves = m.customMoves;
  if (itemIds.length) {
    const currentlyOn = !itemIds.every(id => (selection.itemRules || {})[id] === 'off');
    if (m.itemsOn !== currentlyOn) {
      selection.itemRules = m.itemsOn ? {}
        : Object.fromEntries(itemIds.map(id => [id, 'off']));
    }
  }
  return selection;
}

export function modValueLabel(key, value) {
  if (key === 'lives') return value === 'Infinity' || value >= 100 ? '∞' : `${value}`;
  if (key === 'itemsOn' || key === 'customMoves') return value ? 'An' : 'Aus';
  if ((key === 'enemyCount' || key === 'coinCount') && value === 0) return 'Aus';
  return `${value}`;
}

// --- Gewinner-Screen: Stats + doppelte Bestaetigung -------------------------

export function emptyMatchStats(playerCount) {
  return Array.from({ length: Math.max(2, playerCount || 2) }, () => ({
    sprites: 0, coins: 0, hits: 0, deaths: 0, items: 0, rounds: 0
  }));
}

const HIT_EVENTS = new Set(['stomp', 'pushHit', 'projectileHit', 'grenadeHit']);

// Ein Match-Event in die Ergebnis-Stats falten (alle Spieler, nicht nur
// der lokale - der Ergebnis-Screen zeigt beide Seiten).
export function applyStatEvent(stats, ev) {
  if (!stats || !ev || !Number.isInteger(ev.player)) return stats;
  const row = stats[ev.player];
  if (!row) return stats;
  switch (ev.type) {
    case 'starCollect': row.sprites += 1; break;
    case 'coin': row.coins += 1; break;
    case 'powerup': row.items += 1; break;
    case 'death': row.deaths += 1; break;
    case 'roundWin': row.rounds += 1; break;
    default:
      if (HIT_EVENTS.has(ev.type)) row.hits += 1;
      if (ev.type === 'explosion' && Array.isArray(ev.doubleHit) && ev.doubleHit.length) row.hits += 1;
  }
  return stats;
}

// Wer muss bestaetigen? Menschen ja, CPU/Bots bestaetigen automatisch.
// Online: beide Spieler (jeder auf seinem Geraet).
export function requiredConfirmers({ mode = 'local', playerCount = 2, slotBots = [], online = false } = {}) {
  if (online) return [0, 1];
  const n = mode === 'cpu' ? 2 : Math.max(2, Math.min(4, playerCount || 2));
  const out = [];
  for (let i = 0; i < n; i++) {
    const isBot = mode === 'cpu' ? i === 1 : Number.isFinite(slotBots[i]);
    if (!isBot) out.push(i);
  }
  return out.length ? out : [0];
}

export function createConfirmState(required) {
  return { required: [...required], confirmed: {} };
}

// Idempotent: Doppel-Tap / doppelte Online-Nachricht zaehlt einmal.
export function confirmPlayer(state, index) {
  if (!state || !state.required.includes(index)) return false;
  if (state.confirmed[index]) return false;
  state.confirmed[index] = true;
  return true;
}

export function allConfirmed(state) {
  return !!state && state.required.length > 0 &&
    state.required.every(i => state.confirmed[i]);
}

export function pendingConfirmers(state) {
  return state ? state.required.filter(i => !state.confirmed[i]) : [];
}

// Ergebnis-Zeilen fuer die Stats-Tabelle (Label + Werte pro Spieler).
export function resultRows(stats, wins = []) {
  const get = (i, k) => stats?.[i]?.[k] ?? 0;
  const n = Math.max(stats?.length || 0, wins.length, 2);
  const row = (label, fn) => ({ label, values: Array.from({ length: n }, (_, i) => fn(i)) });
  return [
    row('🏆 Rundensiege', i => wins[i] ?? get(i, 'rounds')),
    row('✨ Sprites gesammelt', i => get(i, 'sprites')),
    row('🪙 Münzen', i => get(i, 'coins')),
    row('💥 Treffer', i => get(i, 'hits')),
    row('🎒 Items benutzt', i => get(i, 'items')),
    row('💀 K.O.s erlitten', i => get(i, 'deaths'))
  ];
}
