// Sprite n Run V10.2/V10.3: Lobby-Logik (Sichtbarkeiten, Registry,
// Filter, Freunde, Einladungs-Links) + Directory-Client über PeerJS.
// V10.3 ergänzt das Freundes-System: dauerhafte Spieler-ID +
// 8-stelliger Freundescode (loadPlayerIdentity), Freunde-Status
// (friend/pending-out/pending-in/blocked) und über dasselbe Directory
// Presence ("wer ist online") sowie weitergeleitete
// Freundschaftsanfragen/-antworten/-einladungen. Weiterhin keine
// Accounts, kein eigener Server, alles kostenlos P2P.
//
// Ehrliche Grenze der Presence: Die Presence-Liste (Freundescode +
// Name + Level + Charakter) bekommt jeder Client, der sich mit dem
// Directory verbindet und sie anfordert – der Freundescode ist damit
// eine Kennung, kein Geheimnis. Schutz entsteht erst dadurch, dass
// Anfragen angenommen werden müssen und Blockierte verworfen werden
// (setBlockedCodes). Anti-Spoof soweit P2P möglich: Pro Verbindung
// gilt nur eine Presence, und der Absender-Freundescode einer
// Nachricht muss zu dieser Presence passen.
//
// Idee: Es gibt keinen eigenen Server. Der erste Client, der die feste
// PeerJS-ID DIRECTORY_PEER_ID ('snr-lobby-directory-v1') claimen kann,
// wird zum Directory-Host und hält die Lobby-Registry im Speicher.
// Alle anderen verbinden sich als Client dorthin, registrieren ihre
// Lobby (nur 'public'/'friends'), senden Heartbeats und rufen die
// Liste ab. Geht der Directory-Host weg, übernimmt beim nächsten
// Start-/Request-Versuch ein anderer Client (Claim wird erneut versucht).
//
// Ehrliche Grenzen:
// - Das Directory ist flüchtig: Host weg = Liste leer, bis Clients sich
//   neu registrieren (Heartbeat enthält die Lobby, registriert also
//   automatisch neu, sobald ein neues Directory da ist).
// - 'friends'-Lobbys stehen im Directory, werden aber nur an Clients
//   angezeigt, die den Raum-Code in ihrer lokalen Freundesliste haben
//   (filterLobbies). Das ist Anzeige-Filterung, kein Zugriffsschutz:
//   Wer den Code kennt, kann wie bisher direkt beitreten.
// - 'private' und 'code' werden NIE ans Directory geschickt
//   (publish() verweigert sie, der Directory-Host verwirft sie auch
//   bei fremden Clients). Beitritt nur per Einladungs-Link bzw. Code.
// - Hängt am öffentlichen PeerJS-Broker + CDN (wie src/online.js).
//   Fehler führen zu Rolle 'offline', es wird nie geworfen.
//
// Single-File-Build: keine Importe, nur export-Statements (Bundler strippt
// sie), Browser-APIs nur in Funktionen -> Node-Import crasht nicht.
// Alle internen Namen sind mit snrLobby präfixiert, damit es im
// gebündelten Single-File keine Namenskollisionen gibt. Die Raum-Code-
// Normalisierung ist deshalb hier dupliziert (statt Import aus online.js)
// und muss zu normalizeRoomCode dort passen: 6 Zeichen, Alphabet ohne
// Verwechsler, optionales 'snr-'-Präfix.

// ---------------------------------------------------------------------------
// Konstanten
// ---------------------------------------------------------------------------

export const LOBBY_VISIBILITIES = [
  { id: 'public',  label: 'Öffentlich',   desc: 'Erscheint in der Lobby-Liste, jeder kann beitreten.' },
  { id: 'friends', label: 'Nur Freunde',  desc: 'Nur Freunde mit deinem Code in ihrer Liste sehen die Lobby.' },
  { id: 'code',    label: 'Nur per Code', desc: 'Nicht in der Liste. Beitritt nur mit dem Raum-Code.' },
  { id: 'private', label: 'Privat',       desc: 'Nicht in der Liste. Beitritt nur über einen Einladungs-Link.' }
];

export const LOBBY_ITEM_PRESETS = [
  { id: 'alle',      label: 'Alle Items' },
  { id: 'keine',     label: 'Keine Items' },
  { id: 'klassiker', label: 'Klassiker' },
  { id: 'custom',    label: 'Eigene Auswahl' }
];

export const DIRECTORY_PEER_ID = 'snr-lobby-directory-v1';
export const LOBBY_TTL_MS = 45000;        // ohne Heartbeat verfällt eine Lobby
export const LOBBY_HEARTBEAT_MS = 15000;  // Heartbeat-/Prune-Intervall
export const LOBBY_MAX_LIST = 100;        // Deckel für übertragene Listen
export const LOBBY_REGISTRY_MAX = 500;    // V13.1: Deckel der Directory-Registry (Flood-Schutz)
export const FRIENDS_STORAGE_KEY = 'sprite-n-run-v10-2-friends';
export const MAX_FRIENDS = 50;
export const PLAYER_ID_STORAGE_KEY = 'sprite-n-run-player-id';
export const FRIEND_STATUSES = ['friend', 'pending-out', 'pending-in', 'blocked'];

const snrLobbyVisibilityIds = LOBBY_VISIBILITIES.map(v => v.id);
const snrLobbyItemPresetIds = LOBBY_ITEM_PRESETS.map(p => p.id);
// Gleiches Alphabet wie ROOM_CODE_ALPHABET in src/online.js.
const snrLobbyCodeAlphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const snrLobbyIdRe = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

// ---------------------------------------------------------------------------
// Kleine Helfer (alle snrLobby-präfixiert)
// ---------------------------------------------------------------------------

function snrLobbyIsPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// now darf Funktion (wie Date.now) oder fester Zeitstempel sein.
function snrLobbyNowValue(now) {
  try {
    const v = typeof now === 'function' ? now() : now;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  } catch { /* unten Date.now */ }
  return Date.now();
}

// Zahl -> ganze Zahl in [min,max] gedeckelt; alles andere -> null.
function snrLobbyClampInt(v, min, max) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

// Wie sanitizePlayerName in profile.js: Control-/Bidi-/Zero-Width- und
// HTML-Sonderzeichen raus, Whitespace kollabiert, max. 16 Zeichen.
// Gibt '' zurück, wenn nichts übrig bleibt (kein Fallback hier).
function snrLobbyCleanName(name) {
  if (typeof name !== 'string') return '';
  const clean = name
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .replace(/[<>&"'`\\/|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...clean].slice(0, 16).join('').trim();
}

// ID-Felder (Map/Charakter): trim + lowercase, nur [a-z0-9-], max. 32.
function snrLobbyCleanId(v) {
  if (typeof v !== 'string') return null;
  const id = v.trim().toLowerCase();
  return snrLobbyIdRe.test(id) ? id : null;
}

// Duplikat von normalizeRoomCode (src/online.js), siehe Kopfkommentar.
// V13.1: SNR-Präfix nur bei Gesamtlänge 9 schneiden, damit ein echter
// 6-Zeichen-Alt-Code mit SNR-Anfang eintippbar bleibt.
function snrLobbyNormalizeCode(code) {
  if (typeof code !== 'string') return null;
  let c = code.trim().toUpperCase().replace(/[\s-]/g, '');
  if (c.length === 9 && c.startsWith('SNR')) c = c.slice(3);
  if (c.length !== 6) return null;
  for (const ch of c) if (!snrLobbyCodeAlphabet.includes(ch)) return null;
  return c;
}

// Zeitstempel deckeln: [0, now], Ungültiges -> now.
function snrLobbyCleanTimestamp(v, now) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return now;
  return Math.max(0, Math.min(now, Math.floor(v)));
}

function snrLobbyCopyLobby(lobby) {
  return lobby ? { ...lobby } : null;
}

// ---------------------------------------------------------------------------
// Spieler-Identität + Freundescode (V10.3).
// Freundescode: 8 Zeichen aus demselben Alphabet wie Raum-Codes (ohne
// Verwechsler 0/1/I/L/O), anzeigbar als 'XXXX-XXXX'. Spieler-ID:
// 'p_' + 16 Hex-Zeichen. Beides wird einmal erzeugt und in storage
// unter PLAYER_ID_STORAGE_KEY persistiert; kaputtes/fehlendes Storage
// führt zu einer frischen Identität, es wird nie geworfen.
// ---------------------------------------------------------------------------

export function normalizeFriendCode(raw) {
  if (typeof raw !== 'string') return null;
  const c = raw.trim().toUpperCase().replace(/[\s-]/g, '');
  if (c.length !== 8) return null;
  for (const ch of c) if (!snrLobbyCodeAlphabet.includes(ch)) return null;
  return c;
}

export function formatFriendCode(code) {
  const normalized = normalizeFriendCode(code);
  if (!normalized) return null;
  return `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
}

// Freund-Code (8) ODER alter Raum-Code (6), je nachdem was passt.
function snrFriendNormalizeAnyCode(code) {
  return normalizeFriendCode(code) ?? snrLobbyNormalizeCode(code);
}

const snrFriendPlayerIdRe = /^p_[A-Za-z0-9]{16}$/;

function snrFriendCleanPlayerId(v) {
  return (typeof v === 'string' && snrFriendPlayerIdRe.test(v.trim()))
    ? v.trim() : null;
}

// Zufallswert in [0,1): injiziertes rng (wie Math.random), sonst
// crypto.getRandomValues, sonst Math.random. Fehler -> Math.random.
function snrFriendRandomValue(rng) {
  try {
    if (typeof rng === 'function') {
      const v = rng();
      if (typeof v === 'number' && Number.isFinite(v)) {
        return Math.max(0, Math.min(0.999999999, v));
      }
    } else if (typeof globalThis !== 'undefined' &&
        globalThis.crypto &&
        typeof globalThis.crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
  } catch { /* unten Math.random */ }
  return Math.random();
}

function snrFriendGenerateIdentity(rng) {
  const hex = '0123456789abcdef';
  let playerId = 'p_';
  for (let i = 0; i < 16; i++) {
    playerId += hex[Math.floor(snrFriendRandomValue(rng) * 16)];
  }
  let friendCode = '';
  for (let i = 0; i < 8; i++) {
    friendCode += snrLobbyCodeAlphabet[
      Math.floor(snrFriendRandomValue(rng) * snrLobbyCodeAlphabet.length)];
  }
  return { playerId, friendCode, createdAt: Date.now() };
}

// storage: localStorage-artig {getItem,setItem} (Plain Object geht auch).
// rng optional, wie Math.random (für Tests deterministisch machbar).
// -> {playerId, friendCode, createdAt}; gültig gespeicherte Identität
// wird wiederverwendet, sonst frisch erzeugt + best effort persistiert.
export function loadPlayerIdentity(storage, rng) {
  try {
    const rawText = storage?.getItem
      ? storage.getItem(PLAYER_ID_STORAGE_KEY)
      : storage?.[PLAYER_ID_STORAGE_KEY];
    if (rawText) {
      const parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
      if (snrLobbyIsPlainObject(parsed)) {
        const playerId = snrFriendCleanPlayerId(parsed.playerId);
        const friendCode = normalizeFriendCode(parsed.friendCode);
        if (playerId && friendCode) {
          const nowMs = Date.now();
          const createdAt = (typeof parsed.createdAt === 'number' &&
              Number.isFinite(parsed.createdAt) && parsed.createdAt > 0)
            ? Math.min(nowMs, Math.floor(parsed.createdAt)) : nowMs;
          return { playerId, friendCode, createdAt };
        }
      }
    }
  } catch { /* frische Identität unten */ }
  const identity = snrFriendGenerateIdentity(rng);
  try {
    const text = JSON.stringify(identity);
    if (storage?.setItem) storage.setItem(PLAYER_ID_STORAGE_KEY, text);
    else if (storage && typeof storage === 'object') {
      storage[PLAYER_ID_STORAGE_KEY] = text;
    }
  } catch { /* Persistieren ist best effort, Identität gilt trotzdem */ }
  return identity;
}

// Presence-/Absender-Daten hart sanieren (eingehend wie lokal):
// friendCode + Name (max. 16, ohne HTML/Control) sind Pflicht, Level
// wird auf 1..99 gedeckelt (Default 1), characterId '' wenn ungültig,
// playerId nur wenn im Format 'p_' + 16 Zeichen. -> Objekt oder null.
function snrFriendCleanPresence(raw) {
  if (!snrLobbyIsPlainObject(raw)) return null;
  const friendCode = normalizeFriendCode(raw.friendCode);
  if (!friendCode) return null;
  const name = snrLobbyCleanName(raw.name);
  if (!name) return null;
  return {
    friendCode,
    name,
    level: snrLobbyClampInt(raw.level, 1, 99) ?? 1,
    characterId: snrLobbyCleanId(raw.characterId) ?? ''
  };
}

function snrFriendCleanFrom(raw) {
  const presence = snrFriendCleanPresence(raw);
  if (!presence) return null;
  const from = { name: presence.name, friendCode: presence.friendCode };
  const playerId = snrFriendCleanPlayerId(raw.playerId);
  if (playerId) from.playerId = playerId;
  from.level = presence.level;
  from.characterId = presence.characterId;
  return from;
}

// Eingehende Freund-Nachricht sanieren -> {kind, toFriendCode, from,
// accepted?|lobbyCode?} oder null. accepted muss echtes boolean sein,
// lobbyCode ein gültiger 6-stelliger Raum-Code, kein Selbst-Versand.
function snrFriendCleanMessage(msg) {
  if (!snrLobbyIsPlainObject(msg)) return null;
  const kinds = {
    'friend-request': 'request',
    'friend-response': 'response',
    'friend-invite': 'invite'
  };
  const kind = kinds[msg.type];
  if (!kind) return null;
  const toFriendCode = normalizeFriendCode(msg.toFriendCode);
  const from = snrFriendCleanFrom(msg.from);
  if (!toFriendCode || !from || toFriendCode === from.friendCode) return null;
  const clean = { kind, toFriendCode, from };
  if (kind === 'response') {
    if (typeof msg.accepted !== 'boolean') return null;
    clean.accepted = msg.accepted;
  }
  if (kind === 'invite') {
    const lobbyCode = snrLobbyNormalizeCode(msg.lobbyCode);
    if (!lobbyCode) return null;
    clean.lobbyCode = lobbyCode;
  }
  return clean;
}

function snrFriendMessageType(kind) {
  return kind === 'request' ? 'friend-request'
    : kind === 'response' ? 'friend-response' : 'friend-invite';
}

// ---------------------------------------------------------------------------
// sanitizeLobby: fremde Lobby-Daten hart sanieren.
// -> frisches Objekt mit exakt den Feldern unten, oder null bei ungültig.
// Kernfelder (code, hostName, mapId, starsToWin, lives, roundsToWin,
// itemPreset, visibility) müssen gültig sein, Zahlen werden gedeckelt.
// Kosmetik (characterId, level, region, Zeitstempel) fällt auf sichere
// Defaults zurück. Fremde Zusatzfelder werden nie durchgereicht.
// ---------------------------------------------------------------------------

export function sanitizeLobby(raw, now) {
  if (!snrLobbyIsPlainObject(raw)) return null;
  const nowMs = snrLobbyNowValue(now);

  const code = snrLobbyNormalizeCode(raw.code);
  if (!code) return null;

  const hostName = snrLobbyCleanName(raw.hostName);
  if (!hostName) return null;

  const mapId = snrLobbyCleanId(raw.mapId);
  if (!mapId) return null;

  const starsToWin = snrLobbyClampInt(raw.starsToWin, 1, 99);
  if (starsToWin === null) return null;

  let lives;
  if (raw.lives === Infinity ||
      (typeof raw.lives === 'string' && raw.lives.trim().toLowerCase() === 'infinity')) {
    lives = 'Infinity';
  } else {
    lives = snrLobbyClampInt(raw.lives, 1, 99);
    if (lives === null) return null;
  }

  const roundsToWin = snrLobbyClampInt(raw.roundsToWin, 1, 99);
  if (roundsToWin === null) return null;

  if (!snrLobbyItemPresetIds.includes(raw.itemPreset)) return null;
  if (!snrLobbyVisibilityIds.includes(raw.visibility)) return null;

  let players = 1;
  if (raw.players !== undefined) {
    players = snrLobbyClampInt(raw.players, 1, 2);
    if (players === null) return null;
  }

  const level = snrLobbyClampInt(raw.level, 1, 99) ?? 1;
  const characterId = snrLobbyCleanId(raw.characterId) ?? '';

  let region = null;
  if (typeof raw.region === 'string') {
    const cleanRegion = raw.region
      .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
      .replace(/[<>&"'`\\/|]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const cut = [...cleanRegion].slice(0, 16).join('').trim();
    region = cut || null;
  }

  let createdAt = snrLobbyCleanTimestamp(raw.createdAt, nowMs);
  const updatedAt = snrLobbyCleanTimestamp(raw.updatedAt, nowMs);
  if (createdAt > updatedAt) createdAt = updatedAt;

  const lobby = {
    code,
    hostName,
    mapId,
    starsToWin,
    lives,
    roundsToWin,
    itemPreset: raw.itemPreset,
    players,
    maxPlayers: 2,
    visibility: raw.visibility,
    characterId,
    level,
    region,
    createdAt,
    updatedAt
  };
  // Optional (V10.3): Freundescode des Hosts, damit 'friends'-Lobbys
  // über die Freundesliste erkennbar sind. Ungültig -> Feld fehlt.
  const hostFriendCode = normalizeFriendCode(raw.hostFriendCode);
  if (hostFriendCode) lobby.hostFriendCode = hostFriendCode;
  return lobby;
}

// ---------------------------------------------------------------------------
// Registry: In-Memory-Verzeichnis des Directory-Hosts.
// register() saniert und ersetzt gleichen Code; updatedAt wird auf den
// Empfangszeitpunkt gestempelt (fremde Uhren zählen nicht), createdAt
// bleibt beim Ersetzen der früheste Wert. Ablauf: Einträge verfallen,
// wenn seit updatedAt mehr als ttlMs vergangen ist (prune/list/size/get
// räumen auf). list() gibt ALLE nicht abgelaufenen Einträge zurück –
// Sichtbarkeits-Filterung macht filterLobbies auf Client-Seite; dass
// 'private'/'code' gar nicht erst hier landen, stellt die Directory-
// Schicht sicher (publish + Host-Validierung).
// ---------------------------------------------------------------------------

export function createLobbyRegistry(options = {}) {
  const opts = snrLobbyIsPlainObject(options) ? options : {};
  const nowFn = () => snrLobbyNowValue(opts.now);
  const ttlMs = (typeof opts.ttlMs === 'number' && Number.isFinite(opts.ttlMs) && opts.ttlMs > 0)
    ? opts.ttlMs : LOBBY_TTL_MS;
  // V13.1 Flood-Schutz: Registry hart deckeln (Default 500). Ein
  // Directory-Host darf nicht per lobby-register-Spam unbegrenzt
  // Speicher füllen; bei vollem Register fliegt der am längsten nicht
  // aufgefrischte Eintrag raus (Heartbeat hält echte Lobbys frisch).
  const maxEntries = (typeof opts.maxEntries === 'number' &&
      Number.isFinite(opts.maxEntries) && opts.maxEntries > 0)
    ? Math.floor(opts.maxEntries) : LOBBY_REGISTRY_MAX;
  const entries = new Map(); // code -> Lobby (saniert)

  function prune() {
    const nowMs = nowFn();
    let removed = 0;
    for (const [code, lobby] of entries) {
      if (nowMs - lobby.updatedAt > ttlMs) {
        entries.delete(code);
        removed++;
      }
    }
    return removed;
  }

  return {
    // -> sanierte Kopie der gespeicherten Lobby oder null (ungültig).
    register(raw) {
      const clean = sanitizeLobby(raw, nowFn());
      if (!clean) return null;
      prune();
      const existing = entries.get(clean.code);
      if (existing) clean.createdAt = Math.min(existing.createdAt, clean.createdAt);
      else if (entries.size >= maxEntries) {
        // Voll: ältesten (am längsten ohne Heartbeat) Eintrag verdrängen,
        // damit neue echte Lobbys trotzdem reinkommen.
        let oldestCode = null, oldestAt = Infinity;
        for (const [code, lobby] of entries) {
          if (lobby.updatedAt < oldestAt) { oldestAt = lobby.updatedAt; oldestCode = code; }
        }
        if (oldestCode !== null) entries.delete(oldestCode);
      }
      clean.updatedAt = nowFn();
      entries.set(clean.code, clean);
      return snrLobbyCopyLobby(clean);
    },
    // -> true, wenn eine lebende Lobby aufgefrischt wurde.
    heartbeat(code) {
      const normalized = snrLobbyNormalizeCode(code);
      if (!normalized) return false;
      prune();
      const entry = entries.get(normalized);
      if (!entry) return false;
      entry.updatedAt = nowFn();
      return true;
    },
    remove(code) {
      const normalized = snrLobbyNormalizeCode(code);
      if (!normalized) return false;
      return entries.delete(normalized);
    },
    get(code) {
      const normalized = snrLobbyNormalizeCode(code);
      if (!normalized) return null;
      prune();
      return snrLobbyCopyLobby(entries.get(normalized) ?? null);
    },
    // Kopien, neueste zuerst (createdAt, dann updatedAt, dann Code).
    list() {
      prune();
      return [...entries.values()]
        .sort((a, b) =>
          (b.createdAt - a.createdAt) ||
          (b.updatedAt - a.updatedAt) ||
          (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
        .map(snrLobbyCopyLobby);
    },
    prune,
    size() {
      prune();
      return entries.size;
    },
    clear() {
      entries.clear();
    }
  };
}

// ---------------------------------------------------------------------------
// filterLobbies: Anzeige-Regeln + Kriterien-Filter + Sortierung.
// - 'private'/'code' erscheinen nie, 'friends' nur wenn der Raum-Code
//   ODER der hostFriendCode (V10.3) in friendCodes steht, 'public' immer.
//   friendCodes darf 6-stellige Raum-Codes und 8-stellige
//   Freundescodes mischen (z. B. aus friendCodesOf).
// - filters: {mapId, starsToWin, lives, roundsToWin, itemPreset,
//   visibility, friendsOnly, friendCodes (Set oder Array), query}.
//   'any'/null/undefined/'' heißt bei jedem Kriterium "egal".
// - friendsOnly zeigt nur Lobbys von Freunden (public wie friends).
// - query trifft Host-Name, Code und Map-ID (Teilstring, case-insensitiv).
// - Eingabe wird saniert + per Code dedupliziert (neueste gewinnt).
// - Sortierung: Freunde zuerst, dann neueste.
// ---------------------------------------------------------------------------

function snrLobbyFilterIsAny(v) {
  return v === undefined || v === null || v === '' || v === 'any';
}

// Zahlen-Filter tolerant vergleichen (UI liefert oft Strings, lives kann
// 'Infinity' sein): 5 == '5', 'Infinity' == Infinity.
function snrLobbyFilterValueEquals(lobbyValue, filterValue) {
  const normalize = v => {
    if (v === Infinity) return 'Infinity';
    if (typeof v === 'string' && v.trim().toLowerCase() === 'infinity') return 'Infinity';
    const n = typeof v === 'string' ? Number(v) : v;
    return (typeof n === 'number' && Number.isFinite(n)) ? String(Math.floor(n)) : String(v);
  };
  return normalize(lobbyValue) === normalize(filterValue);
}

export function filterLobbies(lobbies, filters = {}) {
  if (!Array.isArray(lobbies)) return [];
  const f = snrLobbyIsPlainObject(filters) ? filters : {};

  const friendCodes = new Set();
  const rawFriends = f.friendCodes instanceof Set
    ? [...f.friendCodes]
    : (Array.isArray(f.friendCodes) ? f.friendCodes : []);
  for (const c of rawFriends) {
    const normalized = snrFriendNormalizeAnyCode(c);
    if (normalized) friendCodes.add(normalized);
  }
  const snrFriendIsFriendLobby = lobby =>
    friendCodes.has(lobby.code) ||
    (lobby.hostFriendCode !== undefined && friendCodes.has(lobby.hostFriendCode));

  const query = typeof f.query === 'string' ? f.query.trim().toLowerCase() : '';
  const queryCode = query.toUpperCase().replace(/[\s-]/g, '');

  // Sanieren + deduplizieren (bei gleichem Code gewinnt das neueste updatedAt).
  const byCode = new Map();
  for (const raw of lobbies.slice(0, 500)) {
    const lobby = sanitizeLobby(raw);
    if (!lobby) continue;
    const prev = byCode.get(lobby.code);
    if (!prev || lobby.updatedAt >= prev.updatedAt) byCode.set(lobby.code, lobby);
  }

  const result = [];
  for (const lobby of byCode.values()) {
    const isFriend = snrFriendIsFriendLobby(lobby);
    // Sichtbarkeits-Grundregeln.
    if (lobby.visibility === 'private' || lobby.visibility === 'code') continue;
    if (lobby.visibility === 'friends' && !isFriend) continue;
    if (f.friendsOnly && !isFriend) continue;
    // Kriterien.
    if (!snrLobbyFilterIsAny(f.visibility) && lobby.visibility !== f.visibility) continue;
    if (!snrLobbyFilterIsAny(f.mapId) &&
        lobby.mapId !== String(f.mapId).trim().toLowerCase()) continue;
    if (!snrLobbyFilterIsAny(f.itemPreset) && lobby.itemPreset !== f.itemPreset) continue;
    if (!snrLobbyFilterIsAny(f.starsToWin) &&
        !snrLobbyFilterValueEquals(lobby.starsToWin, f.starsToWin)) continue;
    if (!snrLobbyFilterIsAny(f.lives) &&
        !snrLobbyFilterValueEquals(lobby.lives, f.lives)) continue;
    if (!snrLobbyFilterIsAny(f.roundsToWin) &&
        !snrLobbyFilterValueEquals(lobby.roundsToWin, f.roundsToWin)) continue;
    if (query &&
        !lobby.hostName.toLowerCase().includes(query) &&
        !lobby.mapId.includes(query) &&
        !(queryCode && lobby.code.includes(queryCode)) &&
        !(queryCode && lobby.hostFriendCode &&
          lobby.hostFriendCode.includes(queryCode))) continue;
    result.push(lobby);
  }

  result.sort((a, b) => {
    const friendDiff = (snrFriendIsFriendLobby(b) ? 1 : 0) -
      (snrFriendIsFriendLobby(a) ? 1 : 0);
    if (friendDiff) return friendDiff;
    return (b.createdAt - a.createdAt) ||
      (b.updatedAt - a.updatedAt) ||
      (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
  });
  return result;
}

// ---------------------------------------------------------------------------
// Freunde (lokal): Liste aus {name, code, status, addedAt, playerId?,
// level?, characterId?}, Dedupe per Code, max. MAX_FRIENDS (alle
// Status zählen mit). code ist der 8-stellige Freundescode oder –
// rückwärtskompatibel – ein alter 6-stelliger Raum-Code. status ist
// 'friend'|'pending-out'|'pending-in'|'blocked'; alte Einträge ohne
// status gelten als 'friend'. Alle Funktionen sind fehlertolerant und
// geben neue Arrays zurück (Eingabe wird nicht mutiert).
// ---------------------------------------------------------------------------

export function sanitizeFriend(raw, now) {
  if (!snrLobbyIsPlainObject(raw)) return null;
  const code = snrFriendNormalizeAnyCode(raw.code);
  if (!code) return null;
  const name = snrLobbyCleanName(raw.name) || 'Freund';
  const status = FRIEND_STATUSES.includes(raw.status) ? raw.status : 'friend';
  const addedAt = snrLobbyCleanTimestamp(raw.addedAt, snrLobbyNowValue(now));
  const friend = { name, code, status, addedAt };
  const playerId = snrFriendCleanPlayerId(raw.playerId);
  if (playerId) friend.playerId = playerId;
  const level = snrLobbyClampInt(raw.level, 1, 99);
  if (level !== null) friend.level = level;
  const characterId = snrLobbyCleanId(raw.characterId);
  if (characterId) friend.characterId = characterId;
  return friend;
}

export function sanitizeFriends(rawList, now) {
  if (!Array.isArray(rawList)) return [];
  const byCode = new Map();
  // Status-Rang für Duplikate: blocked/friend dürfen nie von einem
  // späteren pending-Duplikat desselben Codes verdrängt werden.
  const rank = { blocked: 3, friend: 2, 'pending-in': 1, 'pending-out': 1 };
  for (const raw of rawList.slice(0, 500)) {
    const friend = sanitizeFriend(raw, now);
    if (!friend) continue;
    const existing = byCode.get(friend.code);
    if (!existing) byCode.set(friend.code, friend);
    else if (rank[friend.status] > rank[existing.status]) {
      existing.status = friend.status;
    }
  }
  const all = [...byCode.values()];
  if (all.length <= MAX_FRIENDS) return all;
  // V13.1: Cap darf Blockierte nicht wegwerfen (sonst hebt eine volle
  // Liste faktisch Blockaden auf). Blockierte bleiben zuerst erhalten,
  // der Rest füllt in ursprünglicher Reihenfolge auf; Ausgabe bleibt
  // in der ursprünglichen Reihenfolge.
  const keep = new Set();
  for (const friend of all) {
    if (keep.size >= MAX_FRIENDS) break;
    if (friend.status === 'blocked') keep.add(friend.code);
  }
  for (const friend of all) {
    if (keep.size >= MAX_FRIENDS) break;
    keep.add(friend.code);
  }
  return all.filter(friend => keep.has(friend.code));
}

// storage: localStorage-artig {getItem,setItem} (Plain Object geht auch).
export function loadFriends(storage) {
  try {
    const rawText = storage?.getItem
      ? storage.getItem(FRIENDS_STORAGE_KEY)
      : storage?.[FRIENDS_STORAGE_KEY];
    if (!rawText) return [];
    const parsed = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
    return sanitizeFriends(Array.isArray(parsed) ? parsed : parsed?.friends);
  } catch {
    return [];
  }
}

export function saveFriends(storage, friends) {
  try {
    const text = JSON.stringify(sanitizeFriends(friends));
    if (storage?.setItem) storage.setItem(FRIENDS_STORAGE_KEY, text);
    else if (storage && typeof storage === 'object') storage[FRIENDS_STORAGE_KEY] = text;
    else return false;
    return true;
  } catch {
    return false;
  }
}

// Neuer Eintrag ans Ende; bekannter Code aktualisiert Name und die
// mitgegebenen Optionalfelder (playerId/level/characterId) – Position +
// addedAt bleiben. So wird z. B. aus 'pending-in' per addFriend mit
// status 'friend' ein bestätigter Freund. Bei voller Liste
// (MAX_FRIENDS) wird ein neuer Eintrag abgelehnt (Liste unverändert),
// Aktualisieren geht weiter.
// V13.1 Status-Schutz (addFriend ist kein destruktiver Überschreiber):
// - 'blocked' bleibt blocked: kein Unblock/Umbenennen per addFriend
//   (Entblocken geht nur explizit per setFriendStatus/removeFriend).
// - 'friend' wird nie auf pending-* zurückgestuft (eine erneute
//   Anfrage desselben Codes macht aus einem Freund kein pending-in).
// - Blockieren per addFriend geht nicht (dafür blockFriend).
// - Name wird nur überschrieben, wenn wirklich einer mitgegeben wurde
//   (fehlender Name darf den gespeicherten nicht durch 'Freund' ersetzen).
export function addFriend(friends, friend) {
  const list = sanitizeFriends(friends);
  const clean = sanitizeFriend(friend);
  if (!clean) return list;
  const existing = list.find(fr => fr.code === clean.code);
  if (existing) {
    if (existing.status === 'blocked') return list;
    const givenName = snrLobbyIsPlainObject(friend)
      ? snrLobbyCleanName(friend.name) : '';
    if (givenName) existing.name = givenName;
    if (clean.playerId) existing.playerId = clean.playerId;
    if (clean.level !== undefined) existing.level = clean.level;
    if (clean.characterId) existing.characterId = clean.characterId;
    const wanted = snrLobbyIsPlainObject(friend) &&
        FRIEND_STATUSES.includes(friend.status) ? friend.status : null;
    if (wanted === 'friend') existing.status = 'friend';
    // pending-* / blocked / kein Status: bestehenden Status in Ruhe lassen.
    return list;
  }
  if (list.length >= MAX_FRIENDS) return list;
  list.push(clean);
  return list;
}

export function removeFriend(friends, code) {
  const normalized = snrFriendNormalizeAnyCode(code);
  const list = sanitizeFriends(friends);
  if (!normalized) return list;
  return list.filter(fr => fr.code !== normalized);
}

// Status eines Eintrags setzen ('friend'|'pending-out'|'pending-in'|
// 'blocked'). Unbekannter Code/ungültiger Status -> Liste unverändert.
export function setFriendStatus(friends, code, status) {
  const list = sanitizeFriends(friends);
  const normalized = snrFriendNormalizeAnyCode(code);
  if (!normalized || !FRIEND_STATUSES.includes(status)) return list;
  const existing = list.find(fr => fr.code === normalized);
  if (existing) existing.status = status;
  return list;
}

// Code blockieren: vorhandener Eintrag wird auf 'blocked' gesetzt
// (Name nur überschrieben, wenn einer mitgegeben wurde), sonst neuer
// 'blocked'-Eintrag – sofern die Liste nicht voll ist.
export function blockFriend(friends, code, name) {
  const list = sanitizeFriends(friends);
  const normalized = snrFriendNormalizeAnyCode(code);
  if (!normalized) return list;
  const cleanName = snrLobbyCleanName(name);
  const existing = list.find(fr => fr.code === normalized);
  if (existing) {
    existing.status = 'blocked';
    if (cleanName) existing.name = cleanName;
    return list;
  }
  if (list.length >= MAX_FRIENDS) return list;
  list.push({
    name: cleanName || 'Freund',
    code: normalized,
    status: 'blocked',
    addedAt: Date.now()
  });
  return list;
}

export function isBlocked(friends, code) {
  const normalized = snrFriendNormalizeAnyCode(code);
  if (!normalized) return false;
  return sanitizeFriends(friends)
    .some(fr => fr.code === normalized && fr.status === 'blocked');
}

// Codes aller bestätigten Freunde (status 'friend') – für
// filterLobbies({friendCodes}) und die Block-Liste der UI
// (setBlockedCodes nimmt dagegen die 'blocked'-Codes).
export function friendCodesOf(friends) {
  return sanitizeFriends(friends)
    .filter(fr => fr.status === 'friend')
    .map(fr => fr.code);
}

// ---------------------------------------------------------------------------
// Einladungs-Link: baseUrl + ?lobby=CODE (vorhandene Query/Hash bleiben,
// ein alter lobby-Parameter wird ersetzt). Ungültiger Code -> null.
// parseInviteCode liest den Parameter aus URL, Query- oder Hash-String.
// ---------------------------------------------------------------------------

export function buildInviteLink(baseUrl, code) {
  const normalized = snrLobbyNormalizeCode(code);
  if (!normalized) return null;
  const base = typeof baseUrl === 'string' ? baseUrl.trim() : '';
  if (!base) return `?lobby=${normalized}`;

  const hashIndex = base.indexOf('#');
  const hash = hashIndex >= 0 ? base.slice(hashIndex) : '';
  const beforeHash = hashIndex >= 0 ? base.slice(0, hashIndex) : base;

  const queryIndex = beforeHash.indexOf('?');
  if (queryIndex < 0) return `${beforeHash}?lobby=${normalized}${hash}`;
  const path = beforeHash.slice(0, queryIndex);
  const params = beforeHash.slice(queryIndex + 1)
    .split('&')
    .filter(p => p && !/^lobby=/i.test(p));
  params.push(`lobby=${normalized}`);
  return `${path}?${params.join('&')}${hash}`;
}

export function parseInviteCode(urlOrSearch) {
  let text = '';
  if (typeof urlOrSearch === 'string') text = urlOrSearch;
  else if (urlOrSearch && typeof urlOrSearch.href === 'string') text = urlOrSearch.href;
  else return null;
  const match = /(?:[?&#]|^)lobby=([^&#]+)/i.exec(text.trim());
  if (!match) return null;
  let value = match[1];
  try { value = decodeURIComponent(value); } catch { /* Rohwert weiterprüfen */ }
  return snrLobbyNormalizeCode(value);
}

// ---------------------------------------------------------------------------
// Directory-Client (PeerJS). peerFactory ist injizierbar (Tests):
//   peerFactory(idOrNull) -> Peer-artiges Objekt (oder Promise davon) mit
//     on('open'|'connection'|'error'), connect(id) -> conn,
//     destroy()/close() optional.
//   conn: on('open'|'data'|'close'|'error'), send(obj), close().
// Default: globalThis.Peer, sonst PeerJS per CDN laden (wie online.js).
//
// API:
//   start()       -> Promise<'directory'|'client'|'offline'>, wirft nie.
//                    Erst Directory-ID claimen, bei 'unavailable-id' als
//                    Client verbinden. Idempotent, nach stop() erneut ok.
//   publish(lobby)-> true, wenn die Lobby angenommen wurde (public/
//                    friends; wird ggf. nach start() registriert und per
//                    Heartbeat am Leben gehalten). false bei ungültig
//                    oder private/code (wird nie veröffentlicht; eine
//                    vorher öffentliche Lobby gleichen Codes wird dann
//                    zurückgezogen). Startet bei Bedarf automatisch.
//   unpublish(code) -> bool, zieht die eigene Lobby zurück.
//   requestList() -> Promise<lobbies> (max. LOBBY_MAX_LIST, saniert,
//                    ohne private/code), startet bei Bedarf, wirft nie;
//                    offline/Timeout -> letzte bekannte Liste.
//   onList(cb)    -> Callback für Listen-Updates, gibt Abmelde-Funktion
//                    zurück. options.onList geht auch.
//   role()        -> 'directory'|'client'|'offline'
//   list()        -> letzte bekannte Liste (Kopien, synchron)
//   stop()        -> alles schließen, eigene Lobby zurückziehen.
//
// Freunde (V10.3):
//   registerPresence({friendCode, name, level, characterId}) -> bool,
//                    meldet die eigene Presence beim Directory (oder
//                    ist selbst Directory), startet bei Bedarf,
//                    Heartbeat hält sie am Leben (TTL wie Lobby).
//   requestPresence() -> Promise<[{friendCode, name, level,
//                    characterId, online:true}]>, wirft nie.
//   onPresence(cb) -> Abmelde-Funktion; presenceList() synchron.
//   sendFriendRequest(toFriendCode, from) -> Promise<bool delivered>
//   respondFriendRequest(toFriendCode, from, accepted) -> dito
//   sendFriendInvite(toFriendCode, from, lobbyCode) -> dito
//                    from = {name, friendCode, playerId, level,
//                    characterId}; delivered false, wenn der
//                    Empfänger nicht online ist. Fehlt die eigene
//                    Presence, wird sie aus from registriert.
//   onFriendRequest/onFriendResponse/onFriendInvite(cb) ->
//                    Abmelde-Funktion; Payload {from, toFriendCode}
//                    bzw. + accepted / + lobbyCode, hart saniert.
//   setBlockedCodes(codes) -> normalisierte Codes; Anfragen,
//                    Antworten und Einladungen blockierter
//                    Absender an mich werden verworfen.
//
// Nachrichten (Objekte): {type:'lobby-register', lobby},
// {type:'lobby-heartbeat', code, lobby}, {type:'lobby-remove', code},
// {type:'lobby-list-request'}, {type:'lobby-list', lobbies},
// {type:'presence-register', presence},
// {type:'presence-list-request'}, {type:'presence-list', presence},
// {type:'friend-request'|'friend-response'|'friend-invite',
//  toFriendCode, from, accepted?|lobbyCode?, id?} plus intern
// {type:'friend-ack', id, delivered} als Zustell-Bestätigung.
// Eingehende Daten werden immer saniert; nur der registrierende
// Client darf seine Lobby ändern/entfernen (Ownership per
// Verbindung). Presence: eine pro Verbindung, ein Freundescode kann
// nicht von einer zweiten Verbindung übernommen werden, und der
// Absender-Code einer Freund-Nachricht muss zur Presence der
// Verbindung passen.
// ---------------------------------------------------------------------------

const snrLobbyPeerJsCdnUrls = [
  'src/vendor/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
];
let snrLobbyPeerJsLoadPromise = null;

function snrLobbyLoadPeerJsFrom(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => reject(new Error('Zeitüberschreitung beim Laden')), 6000);
    script.src = url;
    script.async = true;
    script.onload = () => {
      clearTimeout(timer);
      if (typeof globalThis.Peer === 'function') resolve(globalThis.Peer);
      else reject(new Error('PeerJS nicht verfügbar'));
    };
    script.onerror = () => { clearTimeout(timer); reject(new Error('CDN nicht erreichbar')); };
    document.head.appendChild(script);
  });
}

function snrLobbyLoadPeerJs() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.Peer === 'function') {
    return Promise.resolve(globalThis.Peer);
  }
  if (snrLobbyPeerJsLoadPromise) return snrLobbyPeerJsLoadPromise;
  if (typeof document === 'undefined') return Promise.reject(new Error('Kein Browser verfügbar'));
  snrLobbyPeerJsLoadPromise = (async () => {
    let lastErr = null;
    for (const url of snrLobbyPeerJsCdnUrls) {
      try { return await snrLobbyLoadPeerJsFrom(url); }
      catch (err) { lastErr = err; }
    }
    snrLobbyPeerJsLoadPromise = null;
    throw lastErr || new Error('CDN nicht erreichbar');
  })();
  return snrLobbyPeerJsLoadPromise;
}

// V12.4: Directory-Verbindung auch mit STUN/TURN (kostenloses PeerJS-
// Relay), sonst scheitert die Lobby-Liste hinter NAT, obwohl das Match
// per Relay ginge. Eigene Konstante: Single-File-Bundle teilt den Scope.
const LOBBY_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478',
           'turn:eu-0.turn.peerjs.com:3478?transport=tcp',
           'turn:us-0.turn.peerjs.com:3478?transport=tcp'],
    username: 'peerjs', credential: 'peerjsp' }
];
async function snrLobbyDefaultPeerFactory(idOrNull) {
  const Peer = await snrLobbyLoadPeerJs();
  const opts = { debug: 0, config: { iceServers: LOBBY_ICE_SERVERS,
    bundlePolicy: 'max-bundle', rtcpMuxPolicy: 'require' } };
  return idOrNull ? new Peer(idOrNull, opts) : new Peer(opts);
}

export function createLobbyDirectory(options = {}) {
  const opts = snrLobbyIsPlainObject(options) ? options : {};
  const peerFactory = typeof opts.peerFactory === 'function'
    ? opts.peerFactory : snrLobbyDefaultPeerFactory;
  const nowFn = () => snrLobbyNowValue(opts.now);
  const heartbeatMs = (typeof opts.heartbeatMs === 'number' &&
      Number.isFinite(opts.heartbeatMs) && opts.heartbeatMs > 0)
    ? Math.max(10, Math.min(60000, opts.heartbeatMs)) : LOBBY_HEARTBEAT_MS;
  const ttlMs = (typeof opts.ttlMs === 'number' && Number.isFinite(opts.ttlMs) && opts.ttlMs > 0)
    ? opts.ttlMs : LOBBY_TTL_MS;
  const connectTimeoutMs = (typeof opts.connectTimeoutMs === 'number' &&
      Number.isFinite(opts.connectTimeoutMs) && opts.connectTimeoutMs > 0)
    ? Math.max(100, Math.min(60000, opts.connectTimeoutMs)) : 6000;
  const requestTimeoutMs = (typeof opts.requestTimeoutMs === 'number' &&
      Number.isFinite(opts.requestTimeoutMs) && opts.requestTimeoutMs > 0)
    ? Math.max(100, Math.min(60000, opts.requestTimeoutMs)) : 5000;
  const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : null;

  const registry = createLobbyRegistry({ now: nowFn, ttlMs });
  const listCallbacks = new Set();
  if (typeof opts.onList === 'function') listCallbacks.add(opts.onList);
  const clients = new Set();       // Directory-Host: offene Client-Conns
  const owners = new Map();        // Directory-Host: code -> conn | 'self'
  let pendingListResolvers = [];   // Client: wartende requestList()

  // Freunde/Presence (V10.3).
  const presenceEntries = new Map();   // Host: friendCode -> {..., updatedAt, conn|'self'}
  const presenceConnCodes = new Map(); // Host: conn -> friendCode
  const presenceCallbacks = new Set();
  const friendRequestCallbacks = new Set();
  const friendResponseCallbacks = new Set();
  const friendInviteCallbacks = new Set();
  if (typeof opts.onPresence === 'function') presenceCallbacks.add(opts.onPresence);
  if (typeof opts.onFriendRequest === 'function') {
    friendRequestCallbacks.add(opts.onFriendRequest);
  }
  if (typeof opts.onFriendResponse === 'function') {
    friendResponseCallbacks.add(opts.onFriendResponse);
  }
  if (typeof opts.onFriendInvite === 'function') {
    friendInviteCallbacks.add(opts.onFriendInvite);
  }
  let blockedCodes = new Set();        // blockierte Absender-Freundescodes
  let ownPresence = null;              // {friendCode, name, level, characterId}
  let lastPresence = [];               // letzte bekannte Presence-Liste
  let pendingPresenceResolvers = [];   // Client: wartende requestPresence()
  const pendingAcks = new Map();       // Client: id -> resolve(delivered)
  let snrFriendMsgSeq = 0;

  let role = null;                 // null | 'directory' | 'client' | 'offline'
  let peer = null;
  let conn = null;                 // Client: Verbindung zum Directory
  let connOpen = false;
  let ownLobby = null;
  let lastList = [];
  let timer = null;
  let startPromise = null;
  let stopped = false;
  let generation = 0;              // entwertet Callbacks alter Peers

  function setRole(next) {
    if (role === next) return;
    role = next;
    if (onStatus) { try { onStatus(next); } catch { /* Callback-Fehler egal */ } }
  }

  function safeSend(target, obj) {
    if (!target || typeof target.send !== 'function') return false;
    try { target.send(obj); return true; } catch { return false; }
  }

  function destroyPeer(p) {
    if (!p) return;
    try { if (typeof p.destroy === 'function') p.destroy(); } catch { /* egal */ }
    try { if (typeof p.close === 'function') p.close(); } catch { /* egal */ }
  }

  function closeConn(c) {
    if (!c) return;
    try { if (typeof c.close === 'function') c.close(); } catch { /* egal */ }
  }

  // Eingehende Liste hart sanieren: deckeln, private/code verwerfen,
  // per Code deduplizieren (neueste gewinnt), neueste zuerst.
  function sanitizeIncomingList(rawList) {
    if (!Array.isArray(rawList)) return [];
    const byCode = new Map();
    for (const raw of rawList.slice(0, LOBBY_MAX_LIST)) {
      const lobby = sanitizeLobby(raw, nowFn());
      if (!lobby) continue;
      if (lobby.visibility === 'private' || lobby.visibility === 'code') continue;
      const prev = byCode.get(lobby.code);
      if (!prev || lobby.updatedAt >= prev.updatedAt) byCode.set(lobby.code, lobby);
    }
    return [...byCode.values()]
      .sort((a, b) => (b.createdAt - a.createdAt) || (b.updatedAt - a.updatedAt))
      .slice(0, LOBBY_MAX_LIST);
  }

  function emitList(list) {
    lastList = list.map(snrLobbyCopyLobby);
    for (const cb of [...listCallbacks]) {
      try { cb(lastList.map(snrLobbyCopyLobby)); } catch { /* egal */ }
    }
  }

  function resolvePendingList(list) {
    const resolvers = pendingListResolvers;
    pendingListResolvers = [];
    for (const resolve of resolvers) resolve(list.map(snrLobbyCopyLobby));
  }

  // --- Presence + Freund-Nachrichten -----------------------------------------

  function snrFriendCopyPresenceList(list) {
    return list.map(p => ({ ...p }));
  }

  function emitPresence(list) {
    lastPresence = snrFriendCopyPresenceList(list);
    for (const cb of [...presenceCallbacks]) {
      try { cb(snrFriendCopyPresenceList(lastPresence)); } catch { /* egal */ }
    }
  }

  function resolvePendingPresence(list) {
    const resolvers = pendingPresenceResolvers;
    pendingPresenceResolvers = [];
    for (const resolve of resolvers) resolve(snrFriendCopyPresenceList(list));
  }

  function resolveAllAcks(delivered) {
    const resolvers = [...pendingAcks.values()];
    pendingAcks.clear();
    for (const resolve of resolvers) resolve(delivered);
  }

  // Abgelaufene Presence-Einträge entfernen -> true, wenn sich was tat.
  function prunePresence() {
    const nowMs = nowFn();
    let changed = false;
    for (const [code, entry] of [...presenceEntries]) {
      if (entry.conn === 'self') continue; // Host selbst ist online
      if (nowMs - entry.updatedAt > ttlMs) {
        presenceEntries.delete(code);
        if (presenceConnCodes.get(entry.conn) === code) {
          presenceConnCodes.delete(entry.conn);
        }
        changed = true;
      }
    }
    return changed;
  }

  // Presence eintragen (Host-Seite). connOrSelf ist die besitzende
  // Verbindung oder 'self'. Ein Code, der einer anderen Verbindung
  // gehört, kann nicht übernommen werden; die eigene Verbindung darf
  // ihre Presence wechseln (alte wird entfernt), und der Directory-
  // Host gewinnt seinen eigenen Code immer. -> {accepted, changed}
  function registerPresenceEntry(clean, connOrSelf) {
    prunePresence();
    const existing = presenceEntries.get(clean.friendCode);
    if (existing && existing.conn !== connOrSelf && connOrSelf !== 'self') {
      return { accepted: false, changed: false };
    }
    let changed = false;
    if (connOrSelf === 'self') {
      for (const [code, entry] of [...presenceEntries]) {
        if (entry.conn === 'self' && code !== clean.friendCode) {
          presenceEntries.delete(code);
          changed = true;
        }
      }
      if (existing && existing.conn !== 'self') {
        if (presenceConnCodes.get(existing.conn) === clean.friendCode) {
          presenceConnCodes.delete(existing.conn);
        }
        changed = true;
      }
    } else {
      const prevCode = presenceConnCodes.get(connOrSelf);
      if (prevCode && prevCode !== clean.friendCode) {
        const prev = presenceEntries.get(prevCode);
        if (prev && prev.conn === connOrSelf) presenceEntries.delete(prevCode);
        presenceConnCodes.delete(connOrSelf);
        changed = true;
      }
    }
    if (!existing || existing.conn !== connOrSelf ||
        existing.name !== clean.name || existing.level !== clean.level ||
        existing.characterId !== clean.characterId) {
      changed = true;
    }
    if (!existing && presenceEntries.size >= 500) {
      return { accepted: false, changed: false };
    }
    presenceEntries.set(clean.friendCode, {
      ...clean, updatedAt: nowFn(), conn: connOrSelf
    });
    if (connOrSelf !== 'self') presenceConnCodes.set(connOrSelf, clean.friendCode);
    return { accepted: true, changed };
  }

  function currentPresenceList() {
    if (role === 'directory' && ownPresence) {
      registerPresenceEntry(ownPresence, 'self');
    }
    prunePresence();
    return [...presenceEntries.values()]
      .map(entry => ({
        friendCode: entry.friendCode,
        name: entry.name,
        level: entry.level,
        characterId: entry.characterId,
        online: true
      }))
      .sort((a, b) =>
        (a.name.toLowerCase() < b.name.toLowerCase() ? -1
          : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0) ||
        (a.friendCode < b.friendCode ? -1 : a.friendCode > b.friendCode ? 1 : 0))
      .slice(0, LOBBY_MAX_LIST);
  }

  function sendPresenceTo(target) {
    safeSend(target, { type: 'presence-list', presence: currentPresenceList() });
  }

  function broadcastPresence() {
    if (role !== 'directory') return;
    const list = currentPresenceList();
    emitPresence(list);
    resolvePendingPresence(list);
    for (const clientConn of [...clients]) {
      safeSend(clientConn, { type: 'presence-list', presence: list });
    }
  }

  // Eingehende Freund-Nachricht an mich: nur wenn sie an meine eigene
  // Presence adressiert ist und der Absender nicht blockiert ist.
  function handleIncomingFriendMessage(clean) {
    if (!ownPresence || clean.toFriendCode !== ownPresence.friendCode) return false;
    if (blockedCodes.has(clean.from.friendCode)) return false;
    const payload = { from: { ...clean.from }, toFriendCode: clean.toFriendCode };
    let callbacks;
    if (clean.kind === 'request') callbacks = friendRequestCallbacks;
    else if (clean.kind === 'response') {
      payload.accepted = clean.accepted;
      callbacks = friendResponseCallbacks;
    } else {
      payload.lobbyCode = clean.lobbyCode;
      callbacks = friendInviteCallbacks;
    }
    for (const cb of [...callbacks]) {
      try { cb({ ...payload, from: { ...payload.from } }); } catch { /* egal */ }
    }
    return true;
  }

  // Host-Seite: Nachricht an die Presence-Verbindung des Empfängers
  // weiterleiten (oder lokal zustellen, wenn ich der Empfänger bin –
  // auch dann true, wenn ich den Absender blockiert habe und sie
  // still verwerfe). Offline/unbekannt -> false.
  function routeFriendMessage(clean) {
    prunePresence();
    const entry = presenceEntries.get(clean.toFriendCode);
    if (!entry) return false;
    if (entry.conn === 'self') {
      handleIncomingFriendMessage(clean);
      return true;
    }
    const msg = {
      type: snrFriendMessageType(clean.kind),
      toFriendCode: clean.toFriendCode,
      from: clean.from
    };
    if (clean.kind === 'response') msg.accepted = clean.accepted;
    if (clean.kind === 'invite') msg.lobbyCode = clean.lobbyCode;
    return safeSend(entry.conn, msg);
  }

  function snrFriendAckId(msg) {
    if (typeof msg.id === 'string' && msg.id.length <= 64) return msg.id;
    if (typeof msg.id === 'number' && Number.isFinite(msg.id)) return msg.id;
    return null;
  }

  // --- Directory-Host-Seite -------------------------------------------------

  function currentList() {
    return registry.list().slice(0, LOBBY_MAX_LIST);
  }

  function sendListTo(target) {
    safeSend(target, { type: 'lobby-list', lobbies: currentList() });
  }

  function broadcastList() {
    if (role !== 'directory') return;
    const list = currentList();
    emitList(list);
    for (const clientConn of [...clients]) {
      safeSend(clientConn, { type: 'lobby-list', lobbies: list });
    }
  }

  function handleClientMessage(clientConn, msg) {
    if (!snrLobbyIsPlainObject(msg) || typeof msg.type !== 'string') return;
    if (msg.type === 'lobby-register') {
      const clean = sanitizeLobby(msg.lobby, nowFn());
      // private/code werden auch von fremden Clients nie veröffentlicht.
      if (!clean || clean.visibility === 'private' || clean.visibility === 'code') return;
      const owner = owners.get(clean.code);
      if (owner && owner !== clientConn) return; // fremde Lobby nicht überschreiben
      owners.set(clean.code, clientConn);
      registry.register(clean);
      broadcastList();
    } else if (msg.type === 'lobby-heartbeat') {
      const code = snrLobbyNormalizeCode(
        msg.code ?? (snrLobbyIsPlainObject(msg.lobby) ? msg.lobby.code : null));
      if (!code) return;
      const owner = owners.get(code);
      if (owner && owner !== clientConn) return;
      if (registry.heartbeat(code)) {
        owners.set(code, clientConn);
        sendListTo(clientConn);
      } else if (snrLobbyIsPlainObject(msg.lobby)) {
        // Unbekannt (abgelaufen / Directory neu): aus Heartbeat neu registrieren.
        const clean = sanitizeLobby(msg.lobby, nowFn());
        if (clean && clean.code === code &&
            clean.visibility !== 'private' && clean.visibility !== 'code') {
          owners.set(code, clientConn);
          registry.register(clean);
          broadcastList();
        } else {
          sendListTo(clientConn);
        }
      } else {
        sendListTo(clientConn);
      }
    } else if (msg.type === 'lobby-remove') {
      const code = snrLobbyNormalizeCode(msg.code);
      if (!code || owners.get(code) !== clientConn) return; // nur der Besitzer
      owners.delete(code);
      if (registry.remove(code)) broadcastList();
    } else if (msg.type === 'lobby-list-request') {
      sendListTo(clientConn);
    } else if (msg.type === 'presence-register') {
      const clean = snrFriendCleanPresence(msg.presence);
      if (!clean) return;
      const result = registerPresenceEntry(clean, clientConn);
      if (!result.accepted) return; // Code gehört einer anderen Verbindung
      // Antwort immer (frische Liste für den Registrierenden),
      // Broadcast nur bei echter Änderung (Heartbeat ist kein Lärm).
      if (result.changed) broadcastPresence();
      else sendPresenceTo(clientConn);
    } else if (msg.type === 'presence-list-request') {
      sendPresenceTo(clientConn);
    } else if (msg.type === 'friend-request' ||
        msg.type === 'friend-response' || msg.type === 'friend-invite') {
      const ackId = snrFriendAckId(msg);
      const clean = snrFriendCleanMessage(msg);
      // Anti-Spoof: Absender-Code muss zur Presence dieser Verbindung
      // passen; ohne registrierte Presence geht nichts raus.
      const delivered = clean !== null &&
        presenceConnCodes.get(clientConn) === clean.from.friendCode &&
        routeFriendMessage(clean);
      if (ackId !== null) {
        safeSend(clientConn, { type: 'friend-ack', id: ackId, delivered });
      }
    }
    // Unbekannte Typen werden ignoriert.
  }

  function handleClientConn(clientConn, gen) {
    if (!clientConn || typeof clientConn.on !== 'function') return;
    let opened = clientConn.open === true;
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clients.delete(clientConn);
      if (gen !== generation || role !== 'directory') return;
      let changed = false;
      for (const [code, owner] of [...owners]) {
        if (owner === clientConn) {
          owners.delete(code);
          if (registry.remove(code)) changed = true;
        }
      }
      if (changed) broadcastList();
      const presenceCode = presenceConnCodes.get(clientConn);
      if (presenceCode) {
        presenceConnCodes.delete(clientConn);
        const entry = presenceEntries.get(presenceCode);
        if (entry && entry.conn === clientConn) {
          presenceEntries.delete(presenceCode);
          broadcastPresence();
        }
      }
    };
    const onOpen = () => {
      if (opened && clients.has(clientConn)) return;
      opened = true;
      if (gen !== generation || role !== 'directory') { closeConn(clientConn); return; }
      clients.add(clientConn);
      sendListTo(clientConn);
      sendPresenceTo(clientConn);
    };
    clientConn.on('open', onOpen);
    clientConn.on('data', data => {
      if (gen !== generation || role !== 'directory') return;
      handleClientMessage(clientConn, data);
    });
    clientConn.on('close', cleanup);
    clientConn.on('error', cleanup);
    if (opened) onOpen();
  }

  // --- Client-Seite ---------------------------------------------------------

  // Eingehende Presence-Liste hart sanieren: deckeln, deduplizieren.
  function sanitizeIncomingPresence(rawList) {
    if (!Array.isArray(rawList)) return [];
    const byCode = new Map();
    for (const raw of rawList.slice(0, LOBBY_MAX_LIST)) {
      const clean = snrFriendCleanPresence(raw);
      if (!clean || byCode.has(clean.friendCode)) continue;
      byCode.set(clean.friendCode, { ...clean, online: true });
    }
    return [...byCode.values()];
  }

  function handleDirectoryMessage(msg) {
    if (!snrLobbyIsPlainObject(msg) || typeof msg.type !== 'string') return;
    if (msg.type === 'lobby-list') {
      const list = sanitizeIncomingList(msg.lobbies);
      emitList(list);
      resolvePendingList(list);
    } else if (msg.type === 'presence-list') {
      const list = sanitizeIncomingPresence(msg.presence);
      emitPresence(list);
      resolvePendingPresence(list);
    } else if (msg.type === 'friend-request' ||
        msg.type === 'friend-response' || msg.type === 'friend-invite') {
      const clean = snrFriendCleanMessage(msg);
      if (clean) handleIncomingFriendMessage(clean);
    } else if (msg.type === 'friend-ack') {
      const ackId = snrFriendAckId(msg);
      if (ackId !== null && pendingAcks.has(ackId)) {
        const resolve = pendingAcks.get(ackId);
        pendingAcks.delete(ackId);
        resolve(msg.delivered === true);
      }
    }
  }

  function handleClientDisconnect(gen) {
    if (gen !== generation || role !== 'client') return;
    conn = null;
    connOpen = false;
    const oldPeer = peer;
    peer = null;
    destroyPeer(oldPeer);
    stopTimer();
    setRole('offline');
    resolvePendingList(lastList);
    resolvePendingPresence(lastPresence);
    resolveAllAcks(false);
    // Nächster publish()/requestList() startet neu und kann dann
    // selbst Directory werden, falls der alte Host weg ist.
  }

  // --- Timer: Heartbeat eigene Lobby + Registry-Prune -----------------------

  function tick() {
    if (role === 'directory') {
      const before = registry.size();
      registry.prune();
      let changed = registry.size() !== before;
      if (ownLobby) {
        if (!registry.heartbeat(ownLobby.code)) {
          owners.set(ownLobby.code, 'self');
          registry.register(ownLobby);
          changed = true;
        }
      }
      if (changed) broadcastList();
      if (ownPresence) registerPresenceEntry(ownPresence, 'self');
      if (prunePresence()) broadcastPresence();
    } else if (role === 'client' && connOpen && conn) {
      if (ownPresence) {
        safeSend(conn, { type: 'presence-register', presence: ownPresence });
      }
      if (ownLobby) {
        safeSend(conn, { type: 'lobby-heartbeat', code: ownLobby.code, lobby: ownLobby });
      } else {
        safeSend(conn, { type: 'lobby-list-request' });
      }
    }
  }

  function startTimer() {
    stopTimer();
    timer = setInterval(tick, heartbeatMs);
    if (timer && typeof timer.unref === 'function') timer.unref();
  }

  function stopTimer() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  // --- Start: erst claimen, sonst Client ------------------------------------
  // Rückgabe je Versuch: 'directory' | 'client' | 'unavailable' | 'error'.

  function attemptClaim(gen) {
    return new Promise(resolve => {
      let settled = false;
      let claimPeer = null;
      const pendingConns = [];
      const timeout = setTimeout(() => finish('error'), connectTimeoutMs);
      const finish = result => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (result !== 'directory') {
          if (peer === claimPeer) peer = null;
          destroyPeer(claimPeer);
        }
        resolve(result);
      };
      (async () => {
        try { claimPeer = await peerFactory(DIRECTORY_PEER_ID); }
        catch { finish('error'); return; }
        if (gen !== generation || stopped) { destroyPeer(claimPeer); finish('error'); return; }
        if (!claimPeer || typeof claimPeer.on !== 'function') { finish('error'); return; }
        peer = claimPeer;
        claimPeer.on('connection', clientConn => {
          if (gen !== generation) { closeConn(clientConn); return; }
          if (role === 'directory') handleClientConn(clientConn, gen);
          else pendingConns.push(clientConn);
        });
        claimPeer.on('open', () => {
          if (gen !== generation || settled) return;
          setRole('directory');
          startTimer();
          for (const clientConn of pendingConns.splice(0)) {
            handleClientConn(clientConn, gen);
          }
          if (ownLobby) {
            owners.set(ownLobby.code, 'self');
            registry.register(ownLobby);
          }
          if (ownPresence) registerPresenceEntry(ownPresence, 'self');
          broadcastList();
          broadcastPresence();
          finish('directory');
        });
        claimPeer.on('error', err => {
          if (gen !== generation || settled) return; // spätere Fehler ignorieren
          finish(err && err.type === 'unavailable-id' ? 'unavailable' : 'error');
        });
      })();
    });
  }

  function attemptClient(gen) {
    return new Promise(resolve => {
      let settled = false;
      let clientPeer = null;
      let clientConn = null;
      const timeout = setTimeout(() => finish('error'), connectTimeoutMs);
      const finish = result => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (result !== 'client') {
          if (peer === clientPeer) peer = null;
          if (conn === clientConn) { conn = null; connOpen = false; }
          closeConn(clientConn);
          destroyPeer(clientPeer);
        }
        resolve(result);
      };
      (async () => {
        try { clientPeer = await peerFactory(null); }
        catch { finish('error'); return; }
        if (gen !== generation || stopped) { destroyPeer(clientPeer); finish('error'); return; }
        if (!clientPeer || typeof clientPeer.on !== 'function' ||
            typeof clientPeer.connect !== 'function') { finish('error'); return; }
        peer = clientPeer;
        clientPeer.on('error', err => {
          if (gen !== generation || settled) return;
          finish(err && err.type === 'peer-unavailable' ? 'unavailable' : 'error');
        });
        clientPeer.on('open', () => {
          if (gen !== generation || settled) return;
          try { clientConn = clientPeer.connect(DIRECTORY_PEER_ID); }
          catch { finish('error'); return; }
          if (!clientConn || typeof clientConn.on !== 'function') { finish('error'); return; }
          conn = clientConn;
          clientConn.on('open', () => {
            if (gen !== generation || settled) return;
            connOpen = true;
            setRole('client');
            startTimer();
            if (ownLobby) {
              safeSend(clientConn, { type: 'lobby-register', lobby: ownLobby });
            }
            if (ownPresence) {
              safeSend(clientConn, { type: 'presence-register', presence: ownPresence });
            }
            safeSend(clientConn, { type: 'lobby-list-request' });
            safeSend(clientConn, { type: 'presence-list-request' });
            finish('client');
          });
          clientConn.on('data', data => {
            if (gen !== generation) return;
            handleDirectoryMessage(data);
          });
          clientConn.on('close', () => {
            if (gen !== generation) return;
            if (!settled) finish('unavailable');
            else handleClientDisconnect(gen);
          });
          clientConn.on('error', () => {
            if (gen !== generation) return;
            if (!settled) finish('error');
            else handleClientDisconnect(gen);
          });
          if (clientConn.open === true) {
            // Manche Peer-Implementierungen melden open synchron vor on().
            queueMicrotask(() => {
              if (gen === generation && !settled && connOpen === false) {
                connOpen = true;
                setRole('client');
                startTimer();
                if (ownLobby) safeSend(clientConn, { type: 'lobby-register', lobby: ownLobby });
                if (ownPresence) {
                  safeSend(clientConn, { type: 'presence-register', presence: ownPresence });
                }
                safeSend(clientConn, { type: 'lobby-list-request' });
                safeSend(clientConn, { type: 'presence-list-request' });
                finish('client');
              }
            });
          }
        });
      })();
    });
  }

  function start() {
    if (role === 'directory' || role === 'client') return Promise.resolve(role);
    if (startPromise) return startPromise;
    stopped = false;
    const gen = ++generation;
    const promise = (async () => {
      try {
        // Bis zu 3 Runden: Claim -> Client; ist das Directory zwischen
        // Claim-Fehler und Connect verschwunden, erneut claimen.
        for (let attempt = 0; attempt < 3; attempt++) {
          if (gen !== generation || stopped) return 'offline';
          const claim = await attemptClaim(gen);
          if (claim === 'directory') return 'directory';
          if (claim !== 'unavailable') break;
          const client = await attemptClient(gen);
          if (client === 'client') return 'client';
          if (client !== 'unavailable') break;
        }
      } catch { /* unten offline */ }
      if (gen === generation && !stopped) setRole('offline');
      return 'offline';
    })();
    startPromise = promise;
    promise.then(() => { if (startPromise === promise) startPromise = null; });
    return promise;
  }

  // --- Veröffentlichen / Zurückziehen ---------------------------------------

  function removePublished(code) {
    if (role === 'directory') {
      if (owners.get(code) !== 'self') return false;
      owners.delete(code);
      if (registry.remove(code)) broadcastList();
      return true;
    }
    if (role === 'client' && connOpen && conn) {
      return safeSend(conn, { type: 'lobby-remove', code });
    }
    return false;
  }

  function publish(rawLobby) {
    const clean = sanitizeLobby(rawLobby, nowFn());
    if (!clean) return false;
    if (clean.visibility === 'private' || clean.visibility === 'code') {
      // Nie veröffentlichen; vorher öffentliche Lobby gleichen Codes
      // (Sichtbarkeit gewechselt) wird zurückgezogen.
      if (ownLobby && ownLobby.code === clean.code) unpublish(clean.code);
      return false;
    }
    const prev = ownLobby;
    ownLobby = clean;
    if (prev && prev.code !== clean.code) removePublished(prev.code);
    if (role === 'directory') {
      owners.set(clean.code, 'self');
      registry.register(clean);
      broadcastList();
    } else if (role === 'client' && connOpen && conn) {
      safeSend(conn, { type: 'lobby-register', lobby: clean });
    } else if (!stopped) {
      // Noch nicht gestartet / offline: Start anstoßen, Registrierung
      // passiert dann automatisch (ownLobby ist gemerkt).
      start();
    }
    return true;
  }

  function unpublish(code) {
    const normalized = snrLobbyNormalizeCode(code);
    if (!normalized) return false;
    // Nur die eigene Lobby kann zurückgezogen werden.
    if (!ownLobby || ownLobby.code !== normalized) return false;
    ownLobby = null;
    removePublished(normalized);
    return true;
  }

  // --- Liste abrufen ----------------------------------------------------------

  async function requestList() {
    try {
      if (role === 'directory') {
        lastList = currentList();
        return lastList.map(snrLobbyCopyLobby);
      }
      if (role !== 'client' || !connOpen || !conn) {
        if (!stopped) await start();
        if (role === 'directory') {
          lastList = currentList();
          return lastList.map(snrLobbyCopyLobby);
        }
        if (role !== 'client' || !connOpen || !conn) {
          return lastList.map(snrLobbyCopyLobby);
        }
      }
      return await new Promise(resolve => {
        let done = false;
        const timeout = setTimeout(() => {
          if (done) return;
          done = true;
          pendingListResolvers = pendingListResolvers.filter(r => r !== onListResult);
          resolve(lastList.map(snrLobbyCopyLobby));
        }, requestTimeoutMs);
        const onListResult = list => {
          if (done) return;
          done = true;
          clearTimeout(timeout);
          resolve(list);
        };
        pendingListResolvers.push(onListResult);
        if (!safeSend(conn, { type: 'lobby-list-request' })) {
          onListResult(lastList.map(snrLobbyCopyLobby));
        }
      });
    } catch {
      return lastList.map(snrLobbyCopyLobby);
    }
  }

  // --- Freunde: Presence + Nachrichten (öffentliche API) ---------------------

  function registerPresence(identity) {
    const clean = snrFriendCleanPresence(identity);
    if (!clean) return false;
    ownPresence = clean;
    if (role === 'directory') {
      registerPresenceEntry(clean, 'self');
      broadcastPresence();
    } else if (role === 'client' && connOpen && conn) {
      safeSend(conn, { type: 'presence-register', presence: clean });
    } else if (!stopped) {
      // Noch nicht gestartet / offline: Start anstoßen, Registrierung
      // passiert dann automatisch (ownPresence ist gemerkt).
      start();
    }
    return true;
  }

  async function requestPresence() {
    try {
      if (role === 'directory') {
        lastPresence = currentPresenceList();
        return snrFriendCopyPresenceList(lastPresence);
      }
      if (role !== 'client' || !connOpen || !conn) {
        if (!stopped) await start();
        if (role === 'directory') {
          lastPresence = currentPresenceList();
          return snrFriendCopyPresenceList(lastPresence);
        }
        if (role !== 'client' || !connOpen || !conn) {
          return snrFriendCopyPresenceList(lastPresence);
        }
      }
      return await new Promise(resolve => {
        let done = false;
        const timeout = setTimeout(() => {
          if (done) return;
          done = true;
          pendingPresenceResolvers =
            pendingPresenceResolvers.filter(r => r !== onPresenceResult);
          resolve(snrFriendCopyPresenceList(lastPresence));
        }, requestTimeoutMs);
        const onPresenceResult = list => {
          if (done) return;
          done = true;
          clearTimeout(timeout);
          resolve(list);
        };
        pendingPresenceResolvers.push(onPresenceResult);
        // Eigene Presence zuerst auffrischen (falls abgelaufen), dann
        // Liste anfordern – Reihenfolge bleibt auf der Verbindung.
        if (ownPresence) {
          safeSend(conn, { type: 'presence-register', presence: ownPresence });
        }
        if (!safeSend(conn, { type: 'presence-list-request' })) {
          onPresenceResult(snrFriendCopyPresenceList(lastPresence));
        }
      });
    } catch {
      return snrFriendCopyPresenceList(lastPresence);
    }
  }

  // Gemeinsamer Versand für Anfrage/Antwort/Einladung.
  // -> Promise<boolean delivered>, wirft nie.
  async function snrFriendSendMessage(kind, toFriendCode, from, extra) {
    try {
      const clean = snrFriendCleanMessage({
        type: snrFriendMessageType(kind),
        toFriendCode,
        from,
        ...extra
      });
      if (!clean) return false;
      // Eigene Presence sicherstellen (Anti-Spoof-Prüfung des
      // Directorys braucht sie); from ist die eigene Identität.
      if (!ownPresence || ownPresence.friendCode !== clean.from.friendCode) {
        if (!registerPresence(clean.from)) return false;
      }
      if (role !== 'directory' && role !== 'client') {
        if (stopped) return false;
        await start();
      }
      if (role === 'directory') return routeFriendMessage(clean);
      if (role !== 'client' || !connOpen || !conn) return false;
      const id = `snr-friend-${++snrFriendMsgSeq}`;
      return await new Promise(resolve => {
        const timeout = setTimeout(() => {
          pendingAcks.delete(id);
          resolve(false);
        }, requestTimeoutMs);
        pendingAcks.set(id, delivered => {
          clearTimeout(timeout);
          resolve(delivered);
        });
        const msg = {
          type: snrFriendMessageType(kind),
          toFriendCode: clean.toFriendCode,
          from: clean.from,
          id
        };
        if (kind === 'response') msg.accepted = clean.accepted;
        if (kind === 'invite') msg.lobbyCode = clean.lobbyCode;
        if (!safeSend(conn, msg)) {
          pendingAcks.delete(id);
          clearTimeout(timeout);
          resolve(false);
        }
      });
    } catch {
      return false;
    }
  }

  function addCallback(callbacks, callback) {
    if (typeof callback !== 'function') return () => {};
    callbacks.add(callback);
    return () => callbacks.delete(callback);
  }

  function stop() {
    generation++;
    stopped = true;
    startPromise = null;
    stopTimer();
    if (role === 'client' && connOpen && conn && ownLobby) {
      safeSend(conn, { type: 'lobby-remove', code: ownLobby.code });
    }
    for (const clientConn of [...clients]) closeConn(clientConn);
    clients.clear();
    owners.clear();
    registry.clear();
    presenceEntries.clear();
    presenceConnCodes.clear();
    closeConn(conn);
    conn = null;
    connOpen = false;
    destroyPeer(peer);
    peer = null;
    ownLobby = null;
    ownPresence = null;
    lastList = [];
    lastPresence = [];
    resolvePendingList([]);
    resolvePendingPresence([]);
    resolveAllAcks(false);
    setRole(null);
  }

  return {
    start,
    publish,
    unpublish,
    requestList,
    stop,
    onList(callback) {
      if (typeof callback !== 'function') return () => {};
      listCallbacks.add(callback);
      return () => listCallbacks.delete(callback);
    },
    role: () => role ?? 'offline',
    list: () => lastList.map(snrLobbyCopyLobby),
    // Freunde (V10.3)
    registerPresence,
    requestPresence,
    presenceList: () => snrFriendCopyPresenceList(lastPresence),
    onPresence: callback => addCallback(presenceCallbacks, callback),
    sendFriendRequest: (toFriendCode, from) =>
      snrFriendSendMessage('request', toFriendCode, from, {}),
    respondFriendRequest: (toFriendCode, from, accepted) =>
      snrFriendSendMessage('response', toFriendCode, from,
        { accepted: accepted === true }),
    sendFriendInvite: (toFriendCode, from, lobbyCode) =>
      snrFriendSendMessage('invite', toFriendCode, from, { lobbyCode }),
    onFriendRequest: callback => addCallback(friendRequestCallbacks, callback),
    onFriendResponse: callback => addCallback(friendResponseCallbacks, callback),
    onFriendInvite: callback => addCallback(friendInviteCallbacks, callback),
    setBlockedCodes(codes) {
      const next = new Set();
      const raw = codes instanceof Set ? [...codes]
        : (Array.isArray(codes) ? codes : []);
      for (const code of raw) {
        const normalized = normalizeFriendCode(code);
        if (normalized) next.add(normalized);
      }
      blockedCodes = next;
      return [...blockedCodes];
    }
  };
}
