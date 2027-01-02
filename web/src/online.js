// Sprite N Run 2.0 Online (online-41): kostenlos, ohne eigenen
// Server und ohne Account.
//
// Transport: MQTT ueber WSS (oeffentliche Broker, kein UDP noetig).
// Echte Tests 2026-12-29: WebRTC scheiterte Muse-Browser <->
// iPhone trotz Relay erzwingen (SNR-ICE-RELAY); ICE-Messung hier:
// kein einziger Relay-Kandidat, alle TURN-Server Fehler 701, nur
// Host-Kandidaten (UDP/Direkt-Egress blockiert). WSS auf 443/8084
// geht dagegen durch (EMQX-Roundtrip im echten Chromium gemessen).
// PeerJS bleibt nur fuer Voice-Chat (best effort) und manuelle
// SDP-Codes als Fallback. Raum-Code ist der Zugang; Nachrichten
// enthalten nur Spiel-Daten, keine persoenlichen Daten.
// Raum-Prefix "snr2-" trennt 2.0 Raeume von 1.0 (Backup).
// Der 6-Zeichen-Code ist kein Passwort: Wer ihn kennt, kann
// beitreten. Fuer ein Freundschaftsspiel ok.
// Match-Sync: deterministischer Lockstep (gleiche Inputs, gleicher
// fester 120-Hz-Schritt auf beiden Geraeten) + periodische
// Zustands-Checksumme; Abweichung wird ehrlich gemeldet.

// ---------------------------------------------------------------------------
// Reine Logik (in Node testbar)
// ---------------------------------------------------------------------------

// Gut tippbares Alphabet ohne Verwechsler (kein 0/O, 1/I/L).
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_PREFIX = 'snr2-';

// Erzeugt einen 6-Zeichen-Raum-Code. rand: Funktion wie Math.random ([0,1)).
// V13.1: Codes mit SNR-Anfang werden neu gewürfelt – sie sehen aus wie
// das optionale "snr-"-Präfix und waren früher gar nicht eintippbar
// (normalizeRoomCode hat das SNR weggeschnitten). Der Normalizer
// akzeptiert solche Alt-Codes trotzdem noch (siehe unten).
export function makeRoomCode(rand) {
  const next = typeof rand === 'function' ? rand : Math.random;
  const roll = () => {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      let r = Number(next());
      if (!Number.isFinite(r)) r = 0;
      r = Math.min(0.999999999, Math.max(0, r));
      code += ROOM_CODE_ALPHABET[Math.floor(r * ROOM_CODE_ALPHABET.length)];
    }
    return code;
  };
  let code = roll();
  for (let attempt = 0; attempt < 16 && code.startsWith('SNR'); attempt++) {
    code = roll();
  }
  // Pathologisches rand (liefert immer SNR…): deterministisch ausweichen,
  // statt endlos zu würfeln.
  if (code.startsWith('SNR')) code = 'A' + code.slice(1);
  return code;
}

// Normalisiert Eingaben wie " snr-ab3k9z " -> "AB3K9Z". null wenn ungültig.
// Das SNR-Präfix wird nur geschnitten, wenn danach noch ein voller
// 6-Zeichen-Code übrig bleibt (Gesamtlänge 9): ein echter Alt-Code wie
// "SNRABC" (6 Zeichen, von makeRoomCode vor V13.1 erzeugt) bleibt als
// Code gültig und eintippbar.
export function normalizeRoomCode(code) {
  if (typeof code !== 'string') return null;
  let c = code.trim().toUpperCase().replace(/[\s-]/g, '');
  if (c.length === ROOM_CODE_LENGTH + 4 && c.startsWith('SNR2')) c = c.slice(4);
  else if (c.length === ROOM_CODE_LENGTH + 3 && c.startsWith('SNR')) c = c.slice(3);
  if (c.length !== ROOM_CODE_LENGTH) return null;
  for (const ch of c) if (!ROOM_CODE_ALPHABET.includes(ch)) return null;
  return c;
}


// Nachrichten: flaches JSON-Objekt mit String-Feld `type`.
// Reservierte interne Typen (werden nicht an onMessage durchgereicht):
// '__ping', '__pong', '__bye'. Alle anderen Typen sind frei wählbar,
// z. B. 'hello', 'config', 'start', 'input', 'hash'.
export const ONLINE_MAX_MESSAGE_BYTES = 65536;
const snrOnlineTypeRe = /^[A-Za-z0-9_-]{1,32}$/;

function snrOnlineIsPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// obj -> JSON-String. Wirft TypeError bei ungültiger Nachricht.
export function encodeMessage(obj) {
  if (!snrOnlineIsPlainObject(obj)) throw new TypeError('Nachricht muss ein Objekt sein');
  if (typeof obj.type !== 'string' || !snrOnlineTypeRe.test(obj.type)) {
    throw new TypeError('Nachricht braucht einen gültigen type (1-32 Zeichen)');
  }
  const str = JSON.stringify(obj);
  if (str.length > ONLINE_MAX_MESSAGE_BYTES) throw new TypeError('Nachricht zu groß');
  return str;
}

// JSON-String -> Objekt oder null (ungültig wird abgelehnt, nie geworfen).
export function decodeMessage(str) {
  if (typeof str !== 'string' || str.length === 0 || str.length > ONLINE_MAX_MESSAGE_BYTES) {
    return null;
  }
  let obj;
  try { obj = JSON.parse(str); } catch { return null; }
  if (!snrOnlineIsPlainObject(obj)) return null;
  if (typeof obj.type !== 'string' || !snrOnlineTypeRe.test(obj.type)) return null;
  return obj;
}

// Input <-> Bitmaske. Reihenfolge = Bit-Position. Die ersten 10 Felder sind
// der V8-Vertrag; sneak + *Pressed kommen aus dem bestehenden Input-Objekt
// (game.js blankInput) dazu, damit der Integrator nichts umbauen muss.
// V13.1: longJump/look*/mapPreview/pushToTalk (+ *Pressed) fehlten im
// Wire-Format – online kamen Weitsprung, Schauen, Map-Preview und PTT
// beim Gegner nie an. Sie werden NUR hinten angehängt (Bits 17-25):
// alte Clients ignorieren die hohen Bits, neue lesen alte Masken mit
// false für die neuen Felder. Reihenfolge nie umsortieren!
export const INPUT_FIELDS = [
  'left','right','up','down','jump','quick','special','shield',
  'grab','pound','ladder','sprint','sprintHeld','sprintHoldMode',
  'jumpPressed','quickPressed','specialPressed','shieldPressed',
  'grabPressed','poundPressed','ladderPressed','sprintPressed',
  'attack','attackPressed',
  'cstickLeft','cstickRight','cstickUp','cstickDown','cstickHeavy','cstickHeld'
];

export function inputToWire(input) {
  if (!snrOnlineIsPlainObject(input)) return 0;
  let mask = 0;
  for (let i = 0; i < INPUT_FIELDS.length; i++) {
    if (input[INPUT_FIELDS[i]]) mask |= (1 << i);
  }
  return mask;
}

// Akzeptiert die Bitmaske als Zahl oder als [mask] (z. B. aus [frame, mask]).
export function wireToInput(wire) {
  let mask = Array.isArray(wire) ? wire[0] : wire;
  mask = Number.isFinite(mask) ? (mask | 0) : 0;
  const input = {};
  for (let i = 0; i < INPUT_FIELDS.length; i++) {
    input[INPUT_FIELDS[i]] = (mask & (1 << i)) !== 0;
  }
  return input;
}

// FNV-1a (32 Bit) über einen String -> vorzeichenlose Ganzzahl.
// Für Determinismus-Checks: beide Seiten hashen ihren Spielstand-String
// (z. B. JSON aus Positionen/Scores) und vergleichen die Zahl.
export function hashState(str) {
  const s = typeof str === 'string' ? str : String(str ?? '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i) & 0xff;
    hash = Math.imul(hash, 0x01000193);
    // Zweites Byte für Zeichen > 255, damit Umlaute/Unicode nicht kollidieren.
    const hi = s.charCodeAt(i) >> 8;
    if (hi) {
      hash ^= hi;
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return hash >>> 0;
}

// --- Snapshot-Chunking (online-130) -------------------------------------
// Grosse Snapshot-Nachrichten (>16 KB Zeichen JSON) werden in
// 'snapshot-chunk'-Nachrichten mit hoechstens 12 KB Zeichen
// (kodiertes JSON, inkl. Escaping) gesplittet, damit kein
// einzelnes Broker-/Worker-Paket riesig wird. Kleine Snapshots
// und alte Einzel-Snapshots bleiben unveraendert (kompatibel).
// Split ist deterministisch: gleiche Nachricht (+ gleiche id)
// ergibt immer dieselben Chunks in derselben Reihenfolge.
export const SNAPSHOT_CHUNK_THRESHOLD = 8000; // Envelope-Budget online-130
export const SNAPSHOT_CHUNK_MAX_CHARS = 7000;
export const SNAPSHOT_CHUNK_TIMEOUT_MS = 10000;
export const SNAPSHOT_CHUNK_MAX_TOTAL = 256;
const snrSnapshotChunkIdRe = /^[A-Za-z0-9_-]{1,80}$/;

// msg -> [msg] (klein) oder [chunk, ...] mit
// {type:'snapshot-chunk', id, epoch, index, total, data}.
// data sind aufeinanderfolgende Stuecke von JSON.stringify(msg);
// aneinandergehaengt ergibt sich exakt die Original-Nachricht.
export function chunkSnapshotMessage(msg, opts = {}) {
  if (!snrOnlineIsPlainObject(msg) || typeof msg.type !== 'string') {
    return [msg];
  }
  let json;
  try { json = JSON.stringify(msg); } catch { return [msg]; }
  if (typeof json !== 'string' ||
      json.length <= SNAPSHOT_CHUNK_THRESHOLD) return [msg];
  const epoch = Number.isFinite(msg.epoch) ? (msg.epoch | 0) : 0;
  const id = typeof opts.id === 'string' &&
      snrSnapshotChunkIdRe.test(opts.id)
    ? opts.id
    : 'snap-' + epoch + '-' + hashState(json).toString(36) +
      '-' + json.length;
  const maxChars = Math.max(1000, Math.min(
    SNAPSHOT_CHUNK_MAX_CHARS,
    Number.isFinite(opts.maxChars) ? opts.maxChars | 0
      : SNAPSHOT_CHUNK_MAX_CHARS));
  // Datenstuecke so schneiden, dass auch das kodierte
  // Chunk-JSON (Quotes/Backslashes in data werden escaped)
  // hoechstens maxChars Zeichen hat. Platzhalter 999 fuer
  // index/total = schlimmster Overhead, damit total erst
  // nach dem Schneiden feststehen muss.
  const parts = [];
  for (let pos = 0; pos < json.length;) {
    let len = Math.min(json.length - pos, maxChars);
    for (;;) {
      const probe = { type: 'snapshot-chunk', id, epoch,
        index: 999, total: 999, data: json.slice(pos, pos + len) };
      const encoded = JSON.stringify(probe).length;
      if (encoded <= maxChars || len <= 1) break;
      len -= Math.max(1, encoded - maxChars);
    }
    parts.push(json.slice(pos, pos + len));
    pos += len;
  }
  return parts.map((data, index) => ({ type: 'snapshot-chunk',
    id, epoch, index, total: parts.length, data }));
}

// Empfaenger-Seite: Chunks (beliebige Reihenfolge, Duplikate
// ok) zur Original-Nachricht reassemblieren. Unvollstaendige
// Assemblies verfallen nach timeoutMs (fehlende Chunks werden
// verworfen, spaete Nachzuegler derselben id ignoriert);
// widerspruechliche Chunks (epoch/total/Daten) verwerfen die
// Assembly sofort. Alte Einzel-Nachrichten (snapshot/to-lobby
// ohne Chunking) werden unveraendert durchgereicht.
export function createSnapshotReassembler(opts = {}) {
  const timeoutMs = Number.isFinite(opts.timeoutMs) &&
      opts.timeoutMs > 0 ? opts.timeoutMs
    : SNAPSHOT_CHUNK_TIMEOUT_MS;
  const maxAssemblies = Math.max(1, Math.min(8,
    Number.isFinite(opts.maxAssemblies) ? opts.maxAssemblies | 0 : 3));
  const assemblies = new Map(); // id -> Assembly, Einfuege-Reihenfolge
  const expired = new Map();    // id -> Tombstone-Ablauf (ms)
  function prune(now) {
    for (const [id, a] of assemblies) {
      if (now - a.firstAt > timeoutMs) {
        assemblies.delete(id);
        expired.set(id, now + timeoutMs);
      }
    }
    for (const [id, until] of expired) {
      if (now > until) expired.delete(id);
    }
    while (expired.size > 32) {
      expired.delete(expired.keys().next().value);
    }
  }
  function discard(id, now) {
    assemblies.delete(id);
    expired.set(id, now + timeoutMs);
  }
  return {
    // -> komplette Original-Nachricht oder null (noch nicht
    // komplett / ungueltig / verworfen).
    push(msg, now = Date.now()) {
      if (!snrOnlineIsPlainObject(msg)) return null;
      if (msg.type === 'snapshot' || msg.type === 'to-lobby') {
        return msg; // alte Einzel-Nachricht weiter akzeptieren
      }
      if (msg.type !== 'snapshot-chunk') return null;
      const at = Number.isFinite(now) ? now : Date.now();
      prune(at);
      const { id, epoch, index, total, data } = msg;
      if (typeof id !== 'string' || !snrSnapshotChunkIdRe.test(id) ||
          !Number.isInteger(epoch) || epoch < 0 ||
          !Number.isInteger(total) || total < 2 ||
          total > SNAPSHOT_CHUNK_MAX_TOTAL ||
          !Number.isInteger(index) || index < 0 || index >= total ||
          typeof data !== 'string' || data.length === 0 ||
          data.length > SNAPSHOT_CHUNK_MAX_CHARS) return null;
      if (expired.has(id)) return null; // zu spaet, schon verworfen
      let a = assemblies.get(id);
      if (a && (a.epoch !== epoch || a.total !== total)) {
        discard(id, at); return null;
      }
      if (!a) {
        // Speicher-Deckel: aelteste Assembly deterministisch raus.
        while (assemblies.size >= maxAssemblies) {
          discard(assemblies.keys().next().value, at);
        }
        a = { epoch, total, parts: new Array(total).fill(null),
          got: 0, firstAt: at };
        assemblies.set(id, a);
      }
      if (a.parts[index] !== null) {
        if (a.parts[index] === data) return null; // Duplikat
        discard(id, at); return null; // Widerspruch
      }
      a.parts[index] = data;
      a.got++;
      if (a.got < total) return null;
      // Fertige id kurz sperren: Duplikat-Chunks (z. B. ueber
      // zweiten Broker) duerfen den Snapshot nicht erneut
      // komplettieren und doppelt anwenden.
      discard(id, at);
      let full;
      try { full = JSON.parse(a.parts.join('')); } catch { return null; }
      if (!snrOnlineIsPlainObject(full) ||
          (full.type !== 'snapshot' && full.type !== 'to-lobby') ||
          (Number.isFinite(full.epoch) && (full.epoch | 0) !== epoch)) {
        return null;
      }
      return full;
    },
    prune(now = Date.now()) {
      prune(Number.isFinite(now) ? now : Date.now());
    },
    pendingCount: () => assemblies.size,
  };
}

// Zustandsmaschine der Session. transition() gibt false zurück und ändert
// nichts, wenn der Übergang nicht erlaubt ist.
export const ONLINE_STATES = ['idle', 'connecting', 'waiting', 'connected', 'closed', 'error'];
const snrOnlineTransitions = {
  idle: ['connecting', 'closed', 'error'],
  connecting: ['waiting', 'connected', 'error', 'closed'],
  waiting: ['connected', 'connecting', 'error', 'closed'],
  connected: ['connecting', 'error', 'closed'],
  error: ['connecting', 'closed', 'idle'],
  closed: ['connecting', 'idle']
};

export function createStateMachine(initial = 'idle') {
  let current = ONLINE_STATES.includes(initial) ? initial : 'idle';
  return {
    state: () => current,
    can: (to) => to === current || (snrOnlineTransitions[current] || []).includes(to),
    transition(to) {
      if (to === current) return true;
      if (!(snrOnlineTransitions[current] || []).includes(to)) return false;
      current = to;
      return true;
    },
    reset() { current = 'idle'; return current; }
  };
}

// --- Manuelle SDP-Codes (Fallback ohne Broker) ------------------------------
// Format: 'SNR1.' + base64url(JSON {v:1, kind:'offer'|'answer', sdp}).
// Die Codes sind lang (SDP, oft 1-2 KB): zum Kopieren/Einfügen oder als QR,
// nicht zum Abtippen.

function snrOnlineB64UrlEncode(str) {
  const b64 = btoa(unescape(encodeURIComponent(str)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function snrOnlineB64UrlDecode(str) {
  let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return decodeURIComponent(escape(atob(b64)));
}

export function encodeManualCode(obj) {
  if (!snrOnlineIsPlainObject(obj)) throw new TypeError('Manueller Code braucht ein Objekt');
  if (obj.kind !== 'offer' && obj.kind !== 'answer') {
    throw new TypeError("kind muss 'offer' oder 'answer' sein");
  }
  if (typeof obj.sdp !== 'string' || obj.sdp.length === 0) {
    throw new TypeError('sdp fehlt');
  }
  return 'SNR1.' + snrOnlineB64UrlEncode(JSON.stringify({ v: 1, kind: obj.kind, sdp: obj.sdp }));
}

// -> {kind, sdp} oder null.
export function decodeManualCode(code) {
  if (typeof code !== 'string') return null;
  const trimmed = code.trim();
  if (!trimmed.startsWith('SNR1.')) return null;
  let obj;
  try { obj = JSON.parse(snrOnlineB64UrlDecode(trimmed.slice(5))); } catch { return null; }
  if (!snrOnlineIsPlainObject(obj) || obj.v !== 1) return null;
  if (obj.kind !== 'offer' && obj.kind !== 'answer') return null;
  if (typeof obj.sdp !== 'string' || obj.sdp.length === 0 || obj.sdp.length > 65536) return null;
  return { kind: obj.kind, sdp: obj.sdp };
}

// ---------------------------------------------------------------------------
// PeerJS-Transport (Standard). Für Tests injizierbar über
// options.transportFactory mit exakt dieser Schnittstelle:
//   factory({role:'host'|'guest', code, onWaiting, onOpen, onData,
//            onClose, onError}) -> {send(str)->bool, close()}
//   onError({kind, message}) mit kind aus:
//   'peer-unavailable' | 'unavailable-id' | 'network' | 'cdn' | 'fatal' | 'unknown'
// ---------------------------------------------------------------------------

export const PEERJS_CDN_URLS = [
  'src/vendor/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'
];
export const PEERJS_CDN_TIMEOUT_MS = 6000;
// PeerJS-Defaults (inkl. kostenlosem TURN-Relay eu/us) plus Extra-STUN,
// damit NAT-Erkennung auch bei einem toten STUN noch klappt.
export const ONLINE_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:staticauth.openrelay.metered.ca:443' },
  // Kostenloses PeerJS-TURN (EU/US), UDP + TCP auf 3478.
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478',
           'turn:eu-0.turn.peerjs.com:3478?transport=tcp',
           'turn:us-0.turn.peerjs.com:3478?transport=tcp'],
    username: 'peerjs', credential: 'peerjsp' }
];
// Open Relay Project (Metered): kostenloses TURN auf 80/443 inkl.
// TURNS/TLS. Der Static-Auth-Secret ist vom Anbieter oeffentlich
// dokumentiert (fuer Nextcloud/Matrix-Embedding gedacht), kein
// privater Schluessel von Leon. Zugangsdaten werden zeitlich
// begrenzt per HMAC-SHA1 erzeugt (coturn static-auth-secret):
// username = "<ablauf-unix>:snr2", credential = base64(HMAC).
// Port 443 TCP/TLS ist der entscheidende Pfad fuer Netze/Browser,
// die UDP und Port 3478 blockieren (echter Test 2026-12-29:
// SNR-ICE-RELAY mit nur PeerJS-TURN 3478).
export const OPENRELAY_STATIC_SECRET = 'openrelayprojectsecret';
export const OPENRELAY_TURN_URLS = [
  'turns:staticauth.openrelay.metered.ca:443?transport=tcp',
  'turn:staticauth.openrelay.metered.ca:443?transport=tcp',
  'turn:staticauth.openrelay.metered.ca:80?transport=tcp',
  'turn:staticauth.openrelay.metered.ca:443',
  'turn:staticauth.openrelay.metered.ca:80'
];
let snrOpenRelayCache = null;
export async function openRelayIceServer(nowMs = Date.now()) {
  if (snrOpenRelayCache && snrOpenRelayCache.expiresAt > nowMs + 60000) {
    return snrOpenRelayCache.server;
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;
  const expiry = Math.floor(nowMs / 1000) + 3600;
  const username = expiry + ':snr2';
  const enc = new TextEncoder();
  const key = await subtle.importKey('raw',
    enc.encode(OPENRELAY_STATIC_SECRET),
    { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, enc.encode(username));
  let bin = '';
  for (const b of new Uint8Array(sig)) bin += String.fromCharCode(b);
  const server = { urls: OPENRELAY_TURN_URLS, username,
    credential: btoa(bin) };
  snrOpenRelayCache = { server, expiresAt: expiry * 1000 };
  return server;
}
export async function onlineIceServers() {
  try {
    const relay = await openRelayIceServer();
    return relay ? [...ONLINE_ICE_SERVERS, relay] : ONLINE_ICE_SERVERS;
  } catch { return ONLINE_ICE_SERVERS; }
}
// RTCConfiguration für PeerJS + manuelle Verbindung. Safari/iOS:
// - mDNS-Host-Kandidaten (.local) sind geräteübergreifend oft nicht
//   auflösbar und verzögern ICE -> Relay-Modus umgeht sie komplett.
// - bundlePolicy/rtcpMuxPolicy explizit, weil Safari sonst gern eigene
//   Defaults wählt; iceCandidatePoolSize beschleunigt den Start.
export function onlineRtcConfig(relay, iceServers = ONLINE_ICE_SERVERS) {
  return {
    iceServers,
    iceTransportPolicy: relay ? 'relay' : 'all',
    iceCandidatePoolSize: 2,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
    sdpSemantics: 'unified-plan'
  };
}
// Kurzer, tippbarer Fehlercode für die Diagnose (statt nur langem Text).
export function onlineErrorCode(diag) {
  const d = diag && typeof diag === 'object' ? diag : {};
  if (!d.errorKind) return d.state === 'connected' ? 'SNR-OK' : 'SNR-LAEUFT';
  const kind = { ice: 'ICE', network: 'NETZ', 'peer-unavailable': 'RAUM',
    'unavailable-id': 'CODE', cdn: 'LIB', fatal: 'BROWSER',
    'invalid-code': 'CODE', unknown: 'UNBEKANNT' }[d.errorKind] || 'UNBEKANNT';
  return 'SNR-' + kind + (d.relay ? '-RELAY' : '-DIREKT');
}
let snrPeerJsLoadPromise = null;

function snrPeerJsLoadFrom(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => reject(new Error('Zeitüberschreitung beim Laden')), PEERJS_CDN_TIMEOUT_MS);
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

function snrPeerJsLoad() {
  if (typeof globalThis !== 'undefined' && typeof globalThis.Peer === 'function') {
    return Promise.resolve(globalThis.Peer);
  }
  if (snrPeerJsLoadPromise) return snrPeerJsLoadPromise;
  if (typeof document === 'undefined') return Promise.reject(new Error('Kein Browser verfügbar'));
  snrPeerJsLoadPromise = (async () => {
    let lastErr = null;
    for (const url of PEERJS_CDN_URLS) {
      try { return await snrPeerJsLoadFrom(url); }
      catch (err) { lastErr = err; }
    }
    snrPeerJsLoadPromise = null;
    throw lastErr || new Error('CDN nicht erreichbar');
  })();
  return snrPeerJsLoadPromise;
}

// V12.3: Bibliothek schon beim Öffnen des Online-Menüs laden, damit der
// Klick auf Raum erstellen/beitreten nicht erst auf das CDN wartet.
export function preloadPeerJs() {
  try { return snrPeerJsLoad().then(() => true).catch(() => false); }
  catch { return Promise.resolve(false); }
}

// ---------------------------------------------------------------------------
// MQTT-ueber-WSS-Transport (online-41, Standard). Minimaler MQTT-
// 3.1.1-Client, kein Account, keine Keys. Alle erreichbaren Broker
// parallel, Nachrichten dedupliziert (Sender-ID + Sequenz), Inputs
// gebundelt (Flush alle 16 ms, Inputs urgent/sofort). Topics aus Raum-Code abgeleitet:
// snr2/room/<CODE>/h (Host->Gast), .../g (Gast->Host).
// ---------------------------------------------------------------------------
// online-41: Port 443 zuerst (Leon-Test 2026-12-29: Muse Cloud-
// Browser erreicht 8084/8884/8081 nicht, Proxy/Port). Gemessen
// von hier: MQTT-WSS auf 443 geht nur bei shiftr.io (oeffentlicher
// Demo-Broker, Login public/public ist oeffentlich dokumentiert,
// kein Geheimnis, kein Account, kostenlos): CONNACK rc=0,
// Publish/Subscribe 40/40 bei 50-ms-Takt, Retained wird nicht
// ausgeliefert (darum Lobby-Anfrage/Antwort). EMQX/HiveMQ/
// Mosquitto 443, ntfy.sh und Eclipse gingen von hier nicht.
// Bisherige Broker bleiben zusaetzlich parallel.
export const MQTT_BROKER_CONFIGS = [
  { url: 'wss://public.cloud.shiftr.io/mqtt',
    username: 'public', password: 'public' },
  { url: 'wss://broker.emqx.io:8084/mqtt' },
  { url: 'wss://broker.hivemq.com:8884/mqtt' },
  { url: 'wss://test.mosquitto.org:8081/mqtt' }
];
export const MQTT_BROKERS = MQTT_BROKER_CONFIGS.map(c => c.url);
export function mqttRoomTopic(code, side) {
  return 'snr2/room/' + normalizeRoomCode(code) + '/' + side;
}
export function mqttLobbyTopic(code) {
  return 'snr2/lobby/' + normalizeRoomCode(code);
}
function snrMqttEncLen(n) {
  const b = [];
  do { let d = n % 128; n = Math.floor(n / 128);
    if (n > 0) d |= 0x80; b.push(d); } while (n > 0);
  return b;
}
function snrMqttStr(s) {
  const e = new TextEncoder().encode(s);
  return [e.length >> 8, e.length & 255, ...e];
}
export function mqttEncodePacket(type, body) {
  return new Uint8Array([type, ...snrMqttEncLen(body.length), ...body]);
}
export function mqttConnectPacket(clientId, username, password) {
  const flags = 0x02 | (username ? 0x80 : 0) | (password ? 0x40 : 0);
  return mqttEncodePacket(0x10,
    [...snrMqttStr('MQTT'), 4, flags, 0, 30,
     ...snrMqttStr(clientId),
     ...(username ? snrMqttStr(username) : []),
     ...(password ? snrMqttStr(password) : [])]);
}
export function mqttSubscribePacket(topic, packetId = 1) {
  return mqttEncodePacket(0x82,
    [packetId >> 8, packetId & 255, ...snrMqttStr(topic), 0]);
}
export function mqttPublishPacket(topic, payload, retain = false) {
  return mqttEncodePacket(retain ? 0x31 : 0x30,
    [...snrMqttStr(topic), ...new TextEncoder().encode(payload)]);
}
// Parst einen MQTT-Publish aus einem WS-Frame -> {topic,payload,retain}|null
export function mqttParsePublish(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (!b.length || (b[0] & 0xf0) !== 0x30) return null;
  let i = 1, len = 0, mult = 1;
  while (i < b.length) { const d = b[i++];
    len += (d & 0x7f) * mult; mult *= 128; if (!(d & 0x80)) break; }
  if (i + 2 > b.length) return null;
  const tlen = (b[i] << 8) | b[i + 1]; i += 2;
  if (i + tlen > b.length) return null;
  const topic = new TextDecoder().decode(b.slice(i, i + tlen));
  const payload = new TextDecoder().decode(
    b.slice(i + tlen, i - 2 + len));
  return { topic, payload, retain: (b[0] & 1) === 1 };
}
// online-41 FIX (Leon-Test FBF4TP, beide konnten sich nicht
// bewegen): Broker duerfen mehrere MQTT-Pakete in EINEN
// WebSocket-Frame packen oder ein Paket auf mehrere Frames
// splitten. Der alte Parser las nur das erste Paket pro Frame -
// koaleszierte Input-Batches gingen verloren und Lockstep stand
// fuer immer (kein Resend). Dieser Stream-Parser puffert Reste
// und liefert ALLE Pakete. Rueckgabe je Paket:
// {kind:'connack',rc} | {kind:'publish',topic,payload,retain}
// | {kind:'other',type}
export function createMqttStreamParser() {
  let buf = new Uint8Array(0);
  return {
    feed(chunk) {
      const add = chunk instanceof Uint8Array
        ? chunk : new Uint8Array(chunk);
      const merged = new Uint8Array(buf.length + add.length);
      merged.set(buf); merged.set(add, buf.length);
      buf = merged;
      const out = [];
      for (;;) {
        if (buf.length < 2) break;
        // Remaining Length (Variable Byte Integer) lesen.
        let i = 1, len = 0, mult = 1, lenDone = false;
        while (i < buf.length && i <= 4) {
          const d = buf[i++];
          len += (d & 0x7f) * mult; mult *= 128;
          if (!(d & 0x80)) { lenDone = true; break; }
        }
        if (!lenDone) break; // Laenge noch unvollstaendig
        if (buf.length < i + len) break; // Paket unvollstaendig
        const packet = buf.slice(0, i + len);
        buf = buf.slice(i + len);
        const type = packet[0] & 0xf0;
        if (type === 0x20) {
          out.push({ kind: 'connack', rc: packet[3] ?? 0 });
        } else if (type === 0x30) {
          const pub = mqttParsePublish(packet);
          if (pub) out.push({ kind: 'publish', ...pub });
        } else {
          out.push({ kind: 'other', type });
        }
      }
      // Schutz gegen Muell ohne gueltige Laenge.
      if (buf.length > 262144) buf = new Uint8Array(0);
      return out;
    },
    buffered: () => buf.length,
  };
}
// Ein Broker-Client: connect/subscribe/publish, Auto-Reconnect.
function snrMqttClient(cfg, opts) {
  const url = typeof cfg === 'string' ? cfg : cfg.url;
  const username = typeof cfg === 'string' ? null : cfg.username;
  const password = typeof cfg === 'string' ? null : cfg.password;
  let ws = null, closed = false, ready = false, reconnectTimer = null;
  const subs = new Set();
  const clientId = 'snr2' + Math.random().toString(36).slice(2, 12);
  function connect() {
    if (closed) return;
    try { ws = new WebSocket(url, 'mqtt'); }
    catch { schedule(); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => { try { ws.send(mqttConnectPacket(clientId, username, password)); } catch {} };
    const parser = createMqttStreamParser();
    ws.onmessage = (e) => {
      // Alle MQTT-Pakete im Frame verarbeiten (online-41).
      for (const pkt of parser.feed(new Uint8Array(e.data))) {
        if (pkt.kind === 'connack') {
          if (pkt.rc !== 0) { try { ws.close(); } catch {} return; }
          if (!ready) {
            ready = true;
            let pid = 1;
            for (const t of subs) {
              try { ws.send(mqttSubscribePacket(t, pid++)); } catch {}
            }
            opts.onReady?.(url);
          }
        } else if (pkt.kind === 'publish') {
          opts.onMessage?.(pkt.topic, pkt.payload, pkt.retain, url);
        }
        // PINGRESP/SUBACK: ignorieren.
      }
    };
    ws.onerror = () => { try { ws.close(); } catch {} };
    ws.onclose = () => { ready = false; schedule(); };
  }
  function schedule() {
    if (closed || reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null; connect();
    }, 2500);
  }
  const pingTimer = setInterval(() => {
    if (ready && ws?.readyState === 1) {
      try { ws.send(mqttEncodePacket(0xc0, [])); } catch {}
    }
  }, 20000);
  connect();
  return {
    url, ready: () => ready,
    subscribe(topic) {
      subs.add(topic);
      if (ready && ws?.readyState === 1) {
        try { ws.send(mqttSubscribePacket(topic, 7)); } catch {}
      }
    },
    publish(topic, payload, retain = false) {
      if (!ready || ws?.readyState !== 1) return false;
      try { ws.send(mqttPublishPacket(topic, payload, retain));
        return true; } catch { return false; }
    },
    close() {
      closed = true; clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try { ws?.send(mqttEncodePacket(0xe0, [])); } catch {}
      try { ws?.close(); } catch {}
    }
  };
}
// Alle Broker parallel; publish an alle verbundenen, Empfang dedupe
// uebernimmt der Aufrufer (Envelope s+q).
function snrMqttBus(opts = {}) {
  const clients = (opts.brokers || MQTT_BROKER_CONFIGS).map(cfg =>
    snrMqttClient(cfg, opts));
  return {
    clients,
    readyCount: () => clients.filter(c => c.ready()).length,
    subscribe(topic) { clients.forEach(c => c.subscribe(topic)); },
    publish(topic, payload, retain = false) {
      let sent = 0;
      for (const c of clients) if (c.publish(topic, payload, retain)) sent++;
      return sent;
    },
    // online-203: gezielt an einen Broker (gelernter Peer-Broker).
    publishTo(url, topic, payload, retain = false) {
      const c = clients.find(x => x.url === url);
      return c && c.publish(topic, payload, retain) ? 1 : 0;
    },
    close() { clients.forEach(c => c.close()); }
  };
}

function snrMqttTransport(opts) {
  const role = opts.role;
  const code = normalizeRoomCode(opts.code);
  const myTopic = mqttRoomTopic(code, role === 'host' ? 'h' : 'g');
  const peerTopic = mqttRoomTopic(code, role === 'host' ? 'g' : 'h');
  const senderId = Math.random().toString(36).slice(2, 10);
  let seq = 0, closed = false, opened = false, waitingSent = false;
  const seen = new Set();
  const queue = [];
  let flushTimer = null, presenceTimer = null, guestTimer = null;
  // online-203: Daten nur an den Broker, ueber den der Peer
  // zuletzt kam (statt 4x parallel = 4x Uplink + Dedupe-Last).
  // Presence geht weiter an alle; kommt >4 s nichts vom Peer,
  // wird wieder an alle publiziert (Broker-Wechsel-Heilung).
  let peerBroker = null, lastPeerAt = 0;
  let voicePeer = null;

  const step = (name) => {
    if (!closed && typeof opts.onStep === 'function') {
      try { opts.onStep(name); } catch {}
    }
  };
  step('wss');

  const bus = snrMqttBus({
    brokers: opts.brokers,
    onReady: () => {
      if (closed) return;
      step('wss-verbunden');
      sendPresence();
      if (role === 'host' && !waitingSent) {
        waitingSent = true; opts.onWaiting();
      }
    },
    onMessage: (topic, payload, retain, url) => {
      if (closed || topic !== peerTopic) return;
      if (url) { peerBroker = url; lastPeerAt = Date.now(); }
      let env; try { env = JSON.parse(payload); } catch { return; }
      if (!env || env.s === senderId || typeof env.q !== 'number') return;
      const key = env.s + ':' + env.q;
      if (seen.has(key)) return;
      seen.add(key);
      if (seen.size > 4000) { let i=0; for(const k of seen){seen.delete(k); if(++i>=2000)break;} }
      // Presence: frisch (<15 s) zaehlt als Gegenueber da.
      if (env.p && Date.now() - (env.t || 0) > 15000) return;
      if (!opened) {
        opened = true;
        if (guestTimer) { clearTimeout(guestTimer); guestTimer = null; }
        step('wss-offen');
        sendPresence(); // Gegenueber sofort bestaetigen
        opts.onOpen();
      }
      if (Array.isArray(env.d)) {
        for (const str of env.d) if (typeof str === 'string') opts.onData(str);
      }
    }
  });
  bus.subscribe(peerTopic);

  function publishEnv(env) {
    env.s = senderId; env.q = seq++;
    const payload = JSON.stringify(env);
    if (peerBroker && Date.now() - lastPeerAt < 4000) {
      const sent = bus.publishTo(peerBroker, myTopic, payload);
      if (sent) return sent;
    }
    return bus.publish(myTopic, payload);
  }
  function sendPresence() {
    // Retained, damit ein spaeterer Gast den Host sofort sieht;
    // Zeitstempel schuetzt vor veralteten Eintraegen.
    const env = { s: senderId, q: seq++, p: 1, t: Date.now() };
    bus.publish(myTopic, JSON.stringify(env), true);
  }
  presenceTimer = setInterval(sendPresence, 4000);
  sendPresence();

  if (role === 'guest') {
    guestTimer = setTimeout(() => {
      if (!closed && !opened) {
        opts.onError({ kind: 'peer-unavailable',
          message: 'Raum nicht gefunden. Code prüfen und ob der Host noch wartet.' });
      }
    }, opts.guestTimeoutMs ?? 10000);
  }
  // Kein Broker erreichbar: ehrlicher Netz-Fehler statt endlos warten.
  const brokerTimer = setTimeout(() => {
    if (!closed && bus.readyCount() === 0) {
      opts.onError({ kind: 'network',
        message: 'Kein Verbindungs-Server erreichbar (WSS). Internet prüfen und erneut versuchen.' });
    }
  }, 9000);

  // Voice-Chat best effort ueber PeerJS (Daten laufen ueber WSS).
  if (typeof opts.onCall === 'function') {
    snrPeerJsLoad().then(async (Peer) => {
      if (closed) return;
      try {
        const iceServers = await onlineIceServers();
        voicePeer = role === 'host'
          ? new Peer(ROOM_CODE_PREFIX + code.toLowerCase(),
              { debug: 0, config: onlineRtcConfig(false, iceServers) })
          : new Peer({ debug: 0,
              config: onlineRtcConfig(false, iceServers) });
        voicePeer.on('call', (call) => {
          if (!closed) opts.onCall(call);
          else { try { call.close(); } catch {} }
        });
        voicePeer.on('error', () => { /* Voice optional */ });
      } catch { /* Voice optional */ }
    }).catch(() => {});
  }

  return {
    peer: () => voicePeer,
    remotePeerId: () => role === 'guest'
      ? ROOM_CODE_PREFIX + code.toLowerCase() : null,
    transportName: 'wss',
    send(str, urgent = false) {
      if (closed) return false;
      if (queue.length > 600) queue.splice(0, queue.length - 600);
      queue.push(str);
      const flush = () => {
        flushTimer = null;
        if (closed || !queue.length) return;
        // online-136: Batch nicht verwerfen wenn kein Broker bereit
        if (bus.readyCount()===0) {
          flushTimer=setTimeout(flush,250); return; }
        const batch = queue.splice(0, queue.length);
        if (!publishEnv({ d: batch })) queue.unshift(...batch);
      };
      if (urgent) {
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
        flush();
      } else if (!flushTimer) {
        flushTimer = setTimeout(flush, 16);
      }
      return true;
    },
    close() {
      if (closed) return;
      closed = true;
      clearInterval(presenceTimer);
      clearTimeout(brokerTimer);
      if (guestTimer) clearTimeout(guestTimer);
      if (flushTimer) clearTimeout(flushTimer);
      // Retained-Presence loeschen, damit der Raum nicht als
      // offen stehen bleibt.
      try { bus.publish(myTopic, '', true); } catch {}
      setTimeout(() => bus.close(), 250);
      try { voicePeer?.destroy(); } catch {}
    }
  };
}


// ---------------------------------------------------------------------------
// Cloudflare-Transport (online-41, Leon: kostenlos einrichten).
// Eigener Worker + Durable Objects ueber WSS 443, sobald eine
// Server-URL gesetzt ist (Auto-Save). Protokoll identisch zum
// MQTT-Transport (Envelope s+q+d), Server relayt + dedupliziert.
// Faellt Cloudflare vor dem Oeffnen aus, uebernimmt der
// oeffentliche 443-MQTT-Fallback automatisch.
// ---------------------------------------------------------------------------
export const DEFAULT_SERVER_URL =
  'https://sprite-n-run-server.letsgonintendo.workers.dev';
// Standard = Leons Cloudflare-Worker; leer/ungesetzt nimmt
// ihn, 'none' schaltet bewusst auf den oeffentlichen
// 443-Fallback zurueck. Faellt Cloudflare aus, faellt der
// Transport ohnehin automatisch auf MQTT zurueck.
export function resolveServerUrl(raw) {
  const u = String(raw ?? '').trim();
  if (!u) return DEFAULT_SERVER_URL;
  if (u === 'none' || u === 'off' || u === 'fallback')
    return null;
  return normalizeServerUrl(u);
}
export function normalizeServerUrl(raw) {
  const u = String(raw || '').trim().replace(/\/+$/, '');
  if (!u) return null;
  if (/^[a-z]+:\/\//i.test(u) && !/^https?:\/\//i.test(u))
    return null;
  try {
    const url = new URL(u.startsWith('http') ? u : 'https://' + u);
    if (url.protocol !== 'https:' && url.protocol !== 'http:')
      return null;
    return url.origin;
  } catch { return null; }
}
export function cloudflareRoomUrl(serverUrl, code, role) {
  const base = normalizeServerUrl(serverUrl);
  if (!base) return null;
  return base.replace(/^http/, 'ws') + '/room/' +
    normalizeRoomCode(code) + '?role=' + role;
}
function snrCloudflareTransport(opts) {
  const role = opts.role;
  const senderId = Math.random().toString(36).slice(2, 10);
  let seq = 0, closed = false, opened = false, waitingSent = false;
  const seen = new Set(); const queue = [];
  let flushTimer = null, guestTimer = null;
  const step = (name) => { if (!closed) opts.onStep?.(name); };
  step('cloudflare');
  const ws = new WebSocket(
    cloudflareRoomUrl(opts.serverUrl, opts.code, role));
  const fail = (kind, message) => {
    if (!closed && !opened) opts.onError({ kind, message });
    else if (!closed) opts.onClose?.();
  };
  ws.onmessage = (e) => {
    if (closed || typeof e.data !== 'string') return;
    let env; try { env = JSON.parse(e.data); } catch { return; }
    if (env.sys === 'waiting') {
      step('cloudflare-wartet');
      if (role === 'host' && !waitingSent) {
        waitingSent = true; opts.onWaiting();
      }
      return;
    }
    if (env.sys === 'peer-joined') {
      if (!opened) {
        opened = true;
        if (guestTimer) clearTimeout(guestTimer);
        step('cloudflare-offen'); opts.onOpen();
      }
      return;
    }
    if (env.sys === 'peer-left') { opts.onClose?.(); return; }
    if (!env || env.s === senderId || typeof env.q !== 'number')
      return;
    const key = env.s + ':' + env.q;
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 4000) { let i=0; for(const k of seen){seen.delete(k); if(++i>=2000)break;} }
    if (!opened) {
      opened = true;
      if (guestTimer) clearTimeout(guestTimer);
      step('cloudflare-offen'); opts.onOpen();
    }
    if (Array.isArray(env.d))
      for (const str of env.d)
        if (typeof str === 'string') opts.onData(str);
  };
  ws.onerror = () => fail('network',
    'Cloudflare-Server nicht erreichbar.');
  ws.onclose = () => fail('network',
    'Cloudflare-Verbindung geschlossen.');
  if (role === 'guest') {
    guestTimer = setTimeout(() => {
      if (!closed && !opened)
        opts.onError({ kind: 'peer-unavailable',
          message: 'Raum nicht gefunden. Code prüfen und ob ' +
            'der Host noch wartet.' });
    }, opts.guestTimeoutMs ?? 12000);
  }
  return {
    peer: () => null,
    remotePeerId: () => null,
    transportName: 'cloudflare',
    send(str, urgent = false) {
      if (closed) return false;
      if (queue.length > 600) queue.splice(0, queue.length - 600);
      queue.push(str);
      const flush = () => {
        flushTimer = null;
        if (closed || !queue.length) return;
        // online-136: letzte Nachricht vor Idle nicht haengen lassen
        if (ws.readyState !== 1) {
          flushTimer=setTimeout(flush,250); return; }
        // Envelope-Budget (online-130): Worker verwirft >16384
        // still; Batches so teilen, dass Envelope <=15000 bleibt.
        // online-203: Laenge exakt inkrementell statt das ganze
        // Envelope pro Kandidat neu zu stringifizieren (O(n^2)
        // bei Snapshot-Chunks, GC-Spikes im Match).
        while (queue.length) {
          const batch = [queue.shift()];
          let len = 24 + senderId.length +
            String(seq).length + JSON.stringify(batch[0]).length;
          while (queue.length) {
            const itemLen = JSON.stringify(queue[0]).length + 1;
            if (len + itemLen > 15000) break;
            len += itemLen; batch.push(queue.shift());
          }
          try { ws.send(JSON.stringify(
            { s: senderId, q: seq++, d: batch })); } catch {}
        }
      };
      if (urgent) {
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
        flush();
      } else if (!flushTimer) {
        flushTimer = setTimeout(flush, 16);
      }
      return true;
    },
    close() {
      if (closed) return;
      closed = true;
      if (guestTimer) clearTimeout(guestTimer);
      if (flushTimer) clearTimeout(flushTimer);
      try { ws.close(); } catch {}
    }
  };
}
// Cloudflare primaer, MQTT-443-Fallback wenn CF nicht oeffnet.
function snrPrimaryTransport(opts) {
  if (!normalizeServerUrl(opts.serverUrl))
    return snrMqttTransport(opts);
  let opened = false, fellBack = false, current = null;
  const wrapped = {
    ...opts,
    onOpen: () => { opened = true; opts.onOpen(); },
    onWaiting: () => opts.onWaiting(),
    onError: (err) => {
      if (!opened && !fellBack) {
        fellBack = true;
        try { current?.close(); } catch {}
        current = snrMqttTransport(opts);
        return;
      }
      opts.onError(err);
    },
    onClose: () => { if (opened) opts.onClose?.(); }
  };
  try { current = snrCloudflareTransport(wrapped); }
  catch { fellBack = true; current = snrMqttTransport(opts); }
  return {
    peer: () => current?.peer?.() ?? null,
    remotePeerId: () => current?.remotePeerId?.() ?? null,
    transportName: 'cloudflare',
    send: (str, urgent) => current?.send(str, urgent) ?? false,
    close: () => { try { current?.close(); } catch {} }
  };
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

// createOnlineSession({onMessage, onStatus, transportFactory?, rand?,
//   pingIntervalMs?, reconnectDelays?, now?, rtcFactory?, manualIceTimeoutMs?})
//
// onStatus(state, info): state aus ONLINE_STATES,
//   info = {code, role, message?, errorKind?, attempt?}
// onMessage(obj): jede gültige Nachricht des Gegners (ohne Ping/Pong/Bye).
//
// Rückgabe: {host, join, send, close, state, code, isHost, pingMs,
//            createManualOffer, acceptManualOffer, acceptManualAnswer}
// host()  -> Promise<roomCode> (löst auf, sobald der Raum offen ist)
// join(c) -> Promise<void> (löst auf, sobald verbunden)
// Beide Promises sind intern abgesichert: Wer sie ignoriert, bekommt keine
// unhandled rejection; Fehler kommen zusätzlich über onStatus('error', ...).
export function createOnlineSession(options = {}) {
  const onMessage = typeof options.onMessage === 'function' ? options.onMessage : () => {};
  const onStatus = typeof options.onStatus === 'function' ? options.onStatus : () => {};
  const onCall = typeof options.onCall === 'function' ? options.onCall : null;
  const transportFactory = typeof options.transportFactory === 'function'
    ? options.transportFactory
    : (opts) => snrPrimaryTransport(
        { ...opts, serverUrl: options.serverUrl });
  const rand = typeof options.rand === 'function' ? options.rand : Math.random;
  const now = typeof options.now === 'function' ? options.now : Date.now;
  const pingIntervalMs = options.pingIntervalMs ?? 1000;
  const reconnectDelays = Array.isArray(options.reconnectDelays)
    ? options.reconnectDelays : [1000, 2000, 4000];
  const manualIceTimeoutMs = options.manualIceTimeoutMs ?? 4000;
  // V12.4 Relay: forceRelay = sofort Relay (schwierige Netze), sonst
  // automatisch einmal umschalten, wenn ICE hängt.
  let forceRelay = options.forceRelay === true;
  const relayRetryDelayMs = options.relayRetryDelayMs ?? 900;
  const relayMaxRetries = options.relayMaxRetries ?? 6;

  const sm = createStateMachine('idle');
  let role = null;            // 'host' | 'guest' | null
  let roomCode = null;
  let transport = null;
  let generation = 0;         // entwertet Callbacks alter Transporte
  let intentionalClose = false;
  let remoteBye = false;
  let manual = false;
  let manualPc = null;
  let manualChannel = null;
  let pingTimer = null;
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let wasConnected = false;
  let unavailableRetries = 0;
  let lastPongAt = 0;
  let codeRegenerations = 0;
  let rttMs = null;
  let jitterMs = 0; // EWMA der RTT-Abweichung (online-41)
  let pending = null;         // {resolve, reject} für host()/join()
  let relayActive = false;    // aktueller Transport läuft über Relay
  let relayTried = false;     // Relay-Umschaltung schon verbraucht
  let relayRetries = 0;       // Warten auf Gegenüber während Relay-Neustart
  let lastStep = 'idle';      // V12.3 Diagnose
  let lastErrorKind = null;
  let attemptStartedAt = 0;
  const stepTimes = {};

  function emitStatus(state, extra = {}) {
    const prev = sm.state();
    if (!sm.transition(state)) return false;
    if (prev !== state || extra.message || extra.attempt !== undefined || extra.step) {
      try {
        onStatus(state, { code: roomCode, role, ...extra });
      } catch { /* Callback-Fehler dürfen die Session nicht killen */ }
    }
    return true;
  }

  function settlePending(err, value) {
    if (!pending) return;
    const p = pending;
    pending = null;
    if (err) p.reject(err); else p.resolve(value);
  }

  function newPending() {
    const promise = new Promise((resolve, reject) => { pending = { resolve, reject }; });
    promise.catch(() => {}); // Fehler zusätzlich via onStatus; kein unhandled rejection
    return promise;
  }

  function stopTimers() {
    if (pingTimer !== null) { clearInterval(pingTimer); pingTimer = null; }
    if (reconnectTimer !== null) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  }

  function teardownTransport() {
    generation++;
    if (transport) { try { transport.close(); } catch { /* egal */ } transport = null; }
    if (manualChannel) { try { manualChannel.close(); } catch { /* egal */ } manualChannel = null; }
    if (manualPc) { try { manualPc.close(); } catch { /* egal */ } manualPc = null; }
  }

  function rawSend(str, urgent = false) {
    if (manualChannel) {
      if (manualChannel.readyState !== 'open') return false;
      try { manualChannel.send(str); return true; } catch { return false; }
    }
    if (transport) {
      try { return transport.send(str, urgent) === true; } catch { return false; }
    }
    return false;
  }

  function startPing() {
    if (pingTimer !== null) clearInterval(pingTimer);
    if (!(pingIntervalMs > 0)) return;
    pingTimer = setInterval(() => {
      if (sm.state() !== 'connected') return;
      // V13.4 Dead-Peer: >15s kein Pong (online-41: 6s war
      // unter Input-Last/Broker-Jitter zu knapp -> Lobby-Rueckfall) -> Drop + Reconnect statt ewig warten
      if (lastPongAt && now() - lastPongAt > 15000) { handleDrop('network', 'Verbindung zum Mitspieler verloren.'); return; }
      rawSend(encodeMessage({ type: '__ping', t: now() }), true);
    }, pingIntervalMs);
  }

  function handleOpen() {
    lastErrorKind = null; // Diagnose nach Relay-Erfolg: SNR-OK
    lastPongAt = now();
    wasConnected = true;
    unavailableRetries = 0;
    reconnectAttempts = 0;
    relayRetries = 0;
    relayTried = relayActive; // nach Drop darf Direkt erneut Relay bekommen
    lastStep = 'connected';
    stepTimes.connected = now() - attemptStartedAt;
    emitStatus('connected');
    startPing();
    settlePending(null, roomCode);
  }

  function handleData(raw) {
    const msg = decodeMessage(typeof raw === 'string' ? raw : JSON.stringify(raw ?? ''));
    if (!msg) return; // ungültige Nachrichten still verwerfen
    if (msg.type === '__ping') {
      rawSend(encodeMessage({ type: '__pong', t: msg.t }), true);
      return;
    }
    if (msg.type === '__pong') {
      lastPongAt = now();
      if (Number.isFinite(msg.t)) {
        const sample = Math.max(0, now() - msg.t);
        if (rttMs !== null)
          jitterMs = Math.round(jitterMs * 0.8 +
            Math.abs(sample - rttMs) * 0.2);
        rttMs = rttMs === null ? sample : Math.round(rttMs * 0.7 + sample * 0.3);
      }
      return;
    }
    if (msg.type === '__bye') {
      remoteBye = true;
      stopTimers();
      teardownTransport();
      emitStatus('closed', { message: 'Der Mitspieler hat die Verbindung getrennt.' });
      settlePending(new Error('Mitspieler hat getrennt'));
      return;
    }
    try { onMessage(msg); } catch { /* Spiel-Fehler nicht in die Session tragen */ }
  }

  function finalError(kind, message) {
    lastErrorKind = kind;
    stopTimers();
    teardownTransport();
    emitStatus('error', { errorKind: kind, message });
    settlePending(new Error(message));
  }

  // Verbindungsabbruch/Fehler: begrenzt neu versuchen (Host hostet denselben
  // Code erneut, Gast tritt demselben Raum erneut bei).
  function handleDrop(kind, message) {
    if (intentionalClose || remoteBye) return;
    if (sm.state() === 'closed' || sm.state() === 'error' || sm.state() === 'idle') return;

    // V12.4: ICE hängt -> einmal automatisch Relay (gleicher Raum-Code).
    // Gast verbindet neu über TURN, Host registriert denselben Code neu.
    if (kind === 'ice' && !manual && !relayTried) {
      relayTried = true;
      relayActive = true;
      relayRetries = 0;
      teardownTransport();
      if (pingTimer !== null) { clearInterval(pingTimer); pingTimer = null; }
      lastStep = 'relay';
      emitStatus('connecting', {
        step: 'relay',
        message: 'Direktverbindung hängt – Relay-Modus wird versucht …'
      });
      startTransport();
      return;
    }
    // Während des Relay-Neustarts ist die Gegenseite kurz weg (Host
    // registriert Code neu / Gast kommt neu rein): kurz warten statt
    // falscher „Code prüfen“-Meldung.
    if (relayActive && !manual && relayRetries < relayMaxRetries &&
        (kind === 'peer-unavailable' || kind === 'unavailable-id')) {
      relayRetries++;
      teardownTransport();
      emitStatus('connecting', {
        step: 'relay',
        message: 'Relay-Modus: warte auf Mitspieler … (Versuch ' +
          relayRetries + ' von ' + relayMaxRetries + ')'
      });
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (intentionalClose) return;
        startTransport();
      }, relayRetryDelayMs);
      return;
    }
    // Relay-ICE-Fehlschlag ist oft ein Rennen: Der Host schaltet erst
    // nach seinem eigenen ICE-Timeout auf Relay und registriert den
    // Code neu. Gast (und Host) versuchen es mit gleichem Code erneut,
    // statt sofort final zu scheitern (echter Test 2026-12-29).
    if (kind === 'ice' && relayActive && !manual &&
        relayRetries < relayMaxRetries) {
      relayRetries++;
      teardownTransport();
      if (pingTimer !== null) { clearInterval(pingTimer); pingTimer = null; }
      emitStatus('connecting', {
        step: 'relay',
        message: 'Relay-Modus: neuer Versuch ' + relayRetries +
          ' von ' + relayMaxRetries + ' (gleicher Raum-Code) …'
      });
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!intentionalClose) startTransport();
      }, relayRetryDelayMs);
      return;
    }
    if (kind === 'peer-unavailable' && !manual && unavailableRetries < 3) {
      // V13.4: Host erstellt/reconnectet/registriert gerade neu -> warten
      // statt final 'Code pruefen' (Reconnect-Rennen + Beitritt zu frueh).
      unavailableRetries++;
      teardownTransport();
      emitStatus('connecting', { message: 'Raum wird gesucht … (Versuch ' + unavailableRetries + ' von 3)' });
      reconnectTimer = setTimeout(() => { reconnectTimer = null; if (!intentionalClose) startTransport(); }, 1300);
      return;
    }
    if (kind === 'peer-unavailable' || kind === 'fatal' || kind === 'cdn' || kind === 'ice') {
      finalError(kind, kind === 'ice'
        ? message + ' Fehlercode ' + onlineErrorCode({ errorKind: 'ice', relay: relayActive }) + '.'
        : message);
      return;
    }
    if (kind === 'unavailable-id' && role === 'host' && codeRegenerations < 3) {
      codeRegenerations++;
      roomCode = makeRoomCode(rand);
      teardownTransport();
      emitStatus('connecting', {
        message: 'Raum-Code war vergeben, neuer Code: ' + roomCode
      });
      startTransport();
      return;
    }
    if (manual) {
      finalError(kind || 'unknown',
        'Die manuelle Verbindung ist abgebrochen. Bitte neue Codes austauschen.');
      return;
    }
    if (reconnectAttempts < reconnectDelays.length) {
      const delay = reconnectDelays[reconnectAttempts];
      reconnectAttempts++;
      teardownTransport();
      if (pingTimer !== null) { clearInterval(pingTimer); pingTimer = null; }
      emitStatus('connecting', {
        attempt: reconnectAttempts,
        message: 'Verbindung verloren, neuer Versuch ' + reconnectAttempts +
          ' von ' + reconnectDelays.length + ' …'
      });
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (intentionalClose) return;
        startTransport();
      }, delay);
      return;
    }
    finalError(kind || 'network',
      (message || 'Verbindung verloren.') +
      ' Bitte erneut versuchen (Tipp: gleiches WLAN hilft oft).');
  }

  function startTransport() {
    const gen = ++generation;
    const alive = () => gen === generation && !intentionalClose;
    try {
      transport = transportFactory({
        role,
        code: roomCode,
        relay: relayActive,
        onWaiting: () => {
          if (!alive()) return;
          emitStatus('waiting');
          settlePending(null, roomCode);
        },
        onOpen: () => { if (alive()) handleOpen(); },
        onCall: (call) => { if (alive() && onCall) onCall(call); },
        onData: (raw) => { if (alive()) handleData(raw); },
        onClose: () => { if (alive()) handleDrop('network', 'Verbindung zum Mitspieler verloren.'); },
        onStep: (name) => {
          if (!alive()) return;
          lastStep = name;
          stepTimes[name] = now() - attemptStartedAt;
          emitStatus(sm.state() === 'idle' ? 'connecting' : sm.state(),
            { step: name, message: undefined });
        },
        onError: (err) => {
          if (!alive()) return;
          lastErrorKind = (err && err.kind) || 'unknown';
          handleDrop((err && err.kind) || 'unknown',
            (err && err.message) || 'Verbindungsfehler.');
        }
      });
    } catch (err) {
      handleDrop('fatal', 'Online-Verbindung konnte nicht starten: ' +
        String((err && err.message) || err));
    }
  }

  function beginSession(newRole, code) {
    settlePending(new Error('Verbindungsversuch ersetzt'));
    stopTimers();
    teardownTransport();
    intentionalClose = false;
    remoteBye = false;
    manual = false;
    reconnectAttempts = 0;
    codeRegenerations = 0;
    relayActive = forceRelay;
    relayTried = forceRelay;
    relayRetries = 0;
    rttMs = null;
    role = newRole;
    roomCode = code;
    lastStep = 'start'; lastErrorKind = null;
    attemptStartedAt = now();
    for (const k of Object.keys(stepTimes)) delete stepTimes[k];
    // Aus 'closed'/'error'/'connected' heraus ist 'connecting' erlaubt;
    // aus 'waiting' ebenfalls. Nur zur Sicherheit über idle resetten, falls
    // die Maschine je in einem unerwarteten Zustand hängt.
    if (!sm.can('connecting')) sm.reset();
    emitStatus('connecting');
    const promise = newPending();
    startTransport();
    return promise;
  }

  function isActive() {
    const s = sm.state();
    return s === 'connecting' || s === 'waiting' || s === 'connected';
  }

  // --- Manuelle SDP-Verbindung (Fallback ohne Broker) -----------------------

  function snrOnlineRtcFactory() {
    if (typeof options.rtcFactory === 'function') return options.rtcFactory;
    const Ctor = typeof globalThis !== 'undefined'
      ? (globalThis.RTCPeerConnection || globalThis.webkitRTCPeerConnection)
      : null;
    return typeof Ctor === 'function'
      ? async () => new Ctor(onlineRtcConfig(forceRelay,
          await onlineIceServers())) : null;
  }

  function snrOnlineOn(target, event, fn) {
    if (target && typeof target.addEventListener === 'function') {
      target.addEventListener(event, fn);
    } else if (target) {
      target['on' + event] = fn;
    }
  }

  function snrOnlineWaitIce(pc) {
    return new Promise((resolve) => {
      if (!pc || pc.iceGatheringState === 'complete') { resolve(); return; }
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      snrOnlineOn(pc, 'icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') finish();
      });
      snrOnlineOn(pc, 'icecandidate', (ev) => { if (!ev || !ev.candidate) finish(); });
      setTimeout(finish, manualIceTimeoutMs); // lieber unvollständig als gar nicht
    });
  }

  function wireManualChannel(channel) {
    manualChannel = channel;
    snrOnlineOn(channel, 'open', () => { if (!intentionalClose) handleOpen(); });
    snrOnlineOn(channel, 'message', (ev) => {
      if (!intentionalClose) handleData(ev && ev.data);
    });
    snrOnlineOn(channel, 'close', () => {
      if (!intentionalClose && !remoteBye) {
        handleDrop('network', 'Manuelle Verbindung geschlossen.');
      }
    });
    if (channel.readyState === 'open' && !intentionalClose) handleOpen();
  }

  async function beginManual(newRole) {
    const factory = snrOnlineRtcFactory();
    if (!factory) {
      const message = 'Dieser Browser unterstützt kein WebRTC.';
      emitStatus('error', { errorKind: 'fatal', message });
      throw new Error(message);
    }
    settlePending(new Error('Verbindungsversuch ersetzt'));
    stopTimers();
    teardownTransport();
    intentionalClose = false;
    remoteBye = false;
    manual = true;
    reconnectAttempts = 0;
    rttMs = null;
    role = newRole;
    roomCode = null;
    if (!sm.can('connecting')) sm.reset();
    emitStatus('connecting');
    manualPc = await factory();
    return manualPc;
  }

  return {
    // Raum eröffnen. codeOverride nur für Tests/Rehost mit festem Code.
    host(codeOverride) {
      if (isActive() && role === 'host' && !manual) {
        return Promise.resolve(roomCode);
      }
      const code = codeOverride !== undefined
        ? normalizeRoomCode(codeOverride)
        : makeRoomCode(rand);
      if (!code) {
        const message = 'Ungültiger Raum-Code.';
        emitStatus('error', { errorKind: 'invalid-code', message });
        const p = Promise.reject(new Error(message));
        p.catch(() => {});
        return p;
      }
      return beginSession('host', code);
    },

    join(code) {
      const normalized = normalizeRoomCode(code);
      if (!normalized) {
        const message = 'Der Raum-Code muss aus 6 Zeichen bestehen ' +
          '(Buchstaben/Ziffern, ohne 0, 1, I, L, O).';
        emitStatus('error', { errorKind: 'invalid-code', message });
        const p = Promise.reject(new Error(message));
        p.catch(() => {});
        return p;
      }
      if (isActive() && role === 'guest' && roomCode === normalized && !manual) {
        return Promise.resolve();
      }
      return beginSession('guest', normalized);
    },

    // Nachricht senden. true nur, wenn wirklich verbunden und gesendet.
    // Vor 'connected' wird nichts gepuffert (Inputs wären sonst veraltet):
    // Der Integrator sendet 'hello'/'config' erst im connected-Callback.
    send(obj, urgent = false) {
      if (sm.state() !== 'connected') return false;
      let str;
      try { str = encodeMessage(obj); } catch { return false; }
      return rawSend(str, urgent);
    },

    close() {
      if (sm.state() === 'connected') {
        try { rawSend(encodeMessage({ type: '__bye' })); } catch { /* egal */ }
      }
      intentionalClose = true;
      stopTimers();
      const t = transport; transport = null;
      // V13.4: __bye erst flushen lassen, dann zerstoeren (Gegner sieht
      // 'Mitspieler getrennt' statt Drop+Reconnect ins Leere).
      if (t) setTimeout(() => { try { t.close(); } catch { /* egal */ } }, 300);
      settlePending(new Error('Verbindung wurde geschlossen'));
      if (sm.state() !== 'idle') emitStatus('closed');
      else sm.transition('closed');
    },

    state: () => sm.state(),
    // V12.3: kopierbare Diagnose für Leon (Schritt, Zeiten, Fehlerart).
    diagnostics() {
      return {
        state: sm.state(), role, code: roomCode, step: lastStep,
        transport: transport?.transportName || 'wss',
        errorKind: lastErrorKind, pingMs: rttMs,
        relay: relayActive, relayTried, forceRelay,
        errorCode: onlineErrorCode({ state: sm.state(),
          errorKind: lastErrorKind, relay: relayActive }),
        elapsedMs: attemptStartedAt ? now() - attemptStartedAt : 0,
        stepTimes: { ...stepTimes }
      };
    },
    // Letzten Versuch (Host mit gleichem Code / Gast gleicher Raum) wiederholen.
    retry() {
      if (!role || !roomCode) return Promise.resolve(null);
      const r = role, c = roomCode;
      intentionalClose = false;
      return beginSession(r, c);
    },
    // „Relay erzwingen“ (Online-Einstellungen). Wirkt sofort, wenn ein
    // Versuch läuft (Neustart gleicher Code), sonst ab dem nächsten.
    setForceRelay(value) {
      forceRelay = value === true;
      if (manual || !role || !roomCode) return forceRelay;
      const st = sm.state();
      if (st === 'error' && relayActive !== forceRelay) {
        relayActive = forceRelay; relayTried = forceRelay; relayRetries = 0;
        intentionalClose = false; beginSession(role, roomCode); return forceRelay;
      }
      if ((st === 'connecting' || st === 'waiting') && relayActive !== forceRelay) {
        relayActive = forceRelay;
        relayTried = forceRelay;
        relayRetries = 0;
        stopTimers();
        teardownTransport();
        emitStatus('connecting', {
          step: forceRelay ? 'relay' : 'broker',
          message: forceRelay
            ? 'Relay-Modus erzwungen – verbinde über Relay-Server …'
            : 'Relay aus – verbinde direkt …'
        });
        startTransport();
      }
      return forceRelay;
    },
    forceRelay: () => forceRelay,
    code: () => roomCode,
    isHost: () => role === 'host',
    // Gemessene Roundtrip-Zeit in ms (geglättet) oder null, solange kein
    // Pong da ist. Halbiert ist grob die Einweg-Latenz.
    pingMs: () => rttMs,
    jitterMs: () => jitterMs,
    peer: () => transport?.peer?.() || null,
    remotePeerId: () => transport?.remotePeerId?.() || null,

    // Host: Offer-Code erzeugen und dem Gast schicken (Copy & Paste / QR).
    async createManualOffer() {
      const pc = await beginManual('host');
      const channel = pc.createDataChannel('snr2', { ordered: true });
      wireManualChannel(channel);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await snrOnlineWaitIce(pc);
      emitStatus('waiting', {
        message: 'Offer-Code an den Mitspieler schicken und danach dessen Antwort-Code einfügen.'
      });
      return encodeManualCode({ kind: 'offer', sdp: pc.localDescription.sdp });
    },

    // Gast: Offer-Code des Hosts einfügen -> Antwort-Code für den Host.
    async acceptManualOffer(code) {
      const decoded = decodeManualCode(code);
      if (!decoded || decoded.kind !== 'offer') {
        const message = 'Das ist kein gültiger Offer-Code des Hosts.';
        emitStatus('error', { errorKind: 'invalid-code', message });
        throw new Error(message);
      }
      const pc = await beginManual('guest');
      snrOnlineOn(pc, 'datachannel', (ev) => {
        if (ev && ev.channel) wireManualChannel(ev.channel);
      });
      await pc.setRemoteDescription({ type: 'offer', sdp: decoded.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await snrOnlineWaitIce(pc);
      return encodeManualCode({ kind: 'answer', sdp: pc.localDescription.sdp });
    },

    // Host: Antwort-Code des Gastes einfügen -> Verbindung öffnet sich.
    async acceptManualAnswer(code) {
      const decoded = decodeManualCode(code);
      if (!decoded || decoded.kind !== 'answer') {
        const message = 'Das ist kein gültiger Antwort-Code des Mitspielers.';
        throw new Error(message);
      }
      if (!manualPc || role !== 'host') {
        throw new Error('Erst einen Offer-Code erzeugen (createManualOffer).');
      }
      await manualPc.setRemoteDescription({ type: 'answer', sdp: decoded.sdp });
    }
  };
}

// ---------------------------------------------------------------------------
// Einladungslink + Diagnose (rein, testbar)
// ---------------------------------------------------------------------------
export function buildInviteLink(baseUrl, code) {
  const c = normalizeRoomCode(code);
  if (!c) return null;
  const base = String(baseUrl || '').split(/[?#]/)[0];
  return base + '?join=' + c;
}
export function parseInviteCode(urlOrSearch) {
  const s = String(urlOrSearch || '');
  const m = s.match(/[?&#]join=([A-Za-z0-9-]{6,12})/);
  return m ? normalizeRoomCode(m[1]) : null;
}
export function diagnosisText(diag, extra = {}) {
  const d = diag || {};
  return [
    'Sprite N Run 2.0 Online-Diagnose',
    'Fehlercode: ' + (d.errorCode || '-') +
      ' · Relay: ' + (d.relay ? 'an' : 'aus') +
      ' (erzwungen: ' + (d.forceRelay ? 'ja' : 'nein') + ')',
    'Status: ' + (d.state || '-') + ' · Rolle: ' + (d.role || '-') +
      ' · Code: ' + (d.code || '-'),
    'Schritt: ' + (d.step || '-') + ' · Fehler: ' +
      (d.errorKind || '-') + ' · Ping: ' +
      (d.pingMs == null ? '-' : d.pingMs + ' ms'),
    'Dauer: ' + Math.round((d.elapsedMs || 0) / 100) / 10 +
      ' s · Zeiten: ' + JSON.stringify(d.stepTimes || {}),
    'Netz: ' + (extra.online === false ? 'offline' : 'online') +
      ' · Gerät: ' + (extra.userAgent || '-'),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Lockstep-Sync: Beide Geraete simulieren denselben festen Schritt
// mit denselben Inputs. Lokale Inputs werden mit fester
// Verzoegerung (Input-Delay) eingeplant, damit der Gegner-Input
// fuer denselben Frame rechtzeitig da ist. Ein Frame wird erst
// simuliert, wenn beide Inputs vorliegen - nie raten, nie
// still auseinanderlaufen.
// ---------------------------------------------------------------------------
export const LOCKSTEP_DELAY_FRAMES = 8; // 8 Frames bei 120 Hz
export const ONLINE_LAG_SPEC = Object.freeze({
  version: 'online-203', mechanicsChanged: false,
  catchUpExtraMax: 6, backlogCapFrames: 72,
  delayIncreaseStep: 3, delayIncreaseMax: 30,
  packetOnMaskChange: true, mqttLearnPeerBroker: true,
});
export function createLockstep(options = {}) {
  let delay = Math.max(0, Math.min(60,
    Math.round(options.delay ?? LOCKSTEP_DELAY_FRAMES)));
  const local = new Map(), remote = new Map();
  let frame = 0; // naechster zu simulierender Frame
  let scheduled = 0; // naechster lokal einzuplanender Frame
  return {
    get delay() { return delay; },
    frame: () => frame,
    scheduledFrame: () => scheduled,
    // Wie viele Frames die Sim hinter der Input-Planung liegt.
    // Normal = delay; nach einem Stall waechst das (online-203:
    // Catch-up in basic.js baut es wieder ab, statt dass die
    // Eingabe-Latenz fuer immer erhoeht bleibt).
    backlog: () => scheduled - frame,
    // Delay nur erhoehen (wackelige Verbindung): die Luecke
    // wird neutral (0) gefuellt - exakt das, was das Input-
    // Paket fuer nie eingeplante Frames ohnehin sendet
    // (history-Default 0), beide Seiten bleiben deterministisch.
    setDelay(next) {
      const target = Math.max(delay, Math.min(60,
        Math.round(next) || delay));
      if (target === delay) return null;
      const from = scheduled + delay, to = scheduled + target;
      for (let f = from; f < to; f++) if (!local.has(f)) local.set(f, 0);
      delay = target;
      return { from, to, delay };
    },
    // Lokalen Input fuer Frame scheduled+delay einplanen.
    // Rueckgabe {frame, mask} zum Senden an den Gegner.
    pushLocal(mask) {
      const f = scheduled + delay;
      scheduled++;
      local.set(f, mask | 0);
      return { frame: f, mask: mask | 0 };
    },
    pushRemote(f, mask) {
      if (!Number.isInteger(f) || f < frame) return false;
      if (remote.has(f)) return remote.get(f) === (mask | 0);
      remote.set(f, mask | 0);
      return true;
    },
    ready() {
      // Frames vor dem Delay sind beidseitig neutral (0).
      const l = frame < delay ? 0 : local.get(frame);
      const r = frame < delay ? 0 : remote.get(frame);
      return l !== undefined && r !== undefined;
    },
    waitingForRemote() {
      return frame >= delay && remote.get(frame) === undefined;
    },
    // Naechsten Frame entnehmen oder null, wenn Input fehlt.
    take() {
      if (!this.ready()) return null;
      const out = {
        frame,
        local: frame < delay ? 0 : local.get(frame),
        remote: frame < delay ? 0 : remote.get(frame),
      };
      local.delete(frame); remote.delete(frame);
      frame++;
      return out;
    },
    // Solo-Weiterspiel (Leon online-41): Mitspieler nur in
    // der Lobby, alle anderen spielen ohne Pause weiter.
    // Remote-Input neutral, lokaler Input wie eingeplant.
    takeSolo() {
      const l = frame < delay ? 0 : local.get(frame);
      if (l === undefined) return null;
      const out = { frame, local: l, remote: 0, solo: true };
      local.delete(frame); remote.delete(frame);
      frame++;
      return out;
    },
    bufferedRemote: () => remote.size,
  };
}
// Input-Pakete mit Redundanz (online-41): Statt jeden Frame
// einzeln zu senden (ein verlorenes Broker-Paket = Lockstep
// steht fuer immer), geht alle INPUT_PACKET_EVERY Frames ein
// Paket mit den letzten INPUT_PACKET_WINDOW Masken raus.
// Einzelne Verluste heilen sich im naechsten Paket selbst;
// groessere Luecken holt der Resync (history bleibt komplett).
export const INPUT_PACKET_EVERY = 3; // 25 ms bei 120 Hz
export const INPUT_PACKET_WINDOW = 30; // 250 ms Redundanz
// Adaptives Input-Delay (online-41): halbe RTT + Jitter-Puffer
// (2,5x gemessener Jitter, 35..110 ms) + Paket-Kadenz, statt
// pauschal +150 ms. Bei 497 ms Ping/Jitter 20: 39 statt 48
// Frames; bei 160 ms Ping: 17 statt 28 Frames.
export function adaptiveDelayFrames(rttMs, jitterMs = 0) {
  const rtt = Number.isFinite(rttMs) ? rttMs : 160;
  const jit = Number.isFinite(jitterMs) ? jitterMs : 0;
  // online-203: Puffer-Boden 35->50 ms, Jitter-Faktor 2,5->3.
  // 35 ms Margin (Delay minus One-Way minus 25 ms Paket-
  // Kadenz) riss bei jedem WLAN-Jitter-Spike -> Stall-Freeze.
  const buffer = Math.max(50, Math.min(120, jit * 3));
  return Math.max(12, Math.min(44,
    Math.ceil((rtt / 2 + buffer + 25) / (1000 / 120))));
}
// Kompakte RLE-Kodierung der Masken (online-41): Laeufe als
// "maske36.anzahl36,..." - gehaltene Richtung = 1 Lauf statt
// 30 Zahlen. Alt-Clients bekommen weiter ms[] (siehe menus.js).
export function encodeInputRuns(masks) {
  const runs = [];
  for (const m of masks) {
    const v = m | 0;
    if (runs.length && runs[runs.length - 1][0] === v)
      runs[runs.length - 1][1]++;
    else runs.push([v, 1]);
  }
  return runs.map(([v, c]) =>
    v.toString(36) + (c > 1 ? '.' + c.toString(36) : '')).join(',');
}
export function decodeInputRuns(r) {
  if (typeof r !== 'string' || !r || r.length > 4096) return null;
  const out = [];
  for (const part of r.split(',')) {
    const [vs, cs] = part.split('.');
    const v = parseInt(vs, 36), c = cs ? parseInt(cs, 36) : 1;
    if (!Number.isFinite(v) || !Number.isFinite(c) ||
        c < 1 || c > 4800) return null;
    for (let i = 0; i < c; i++) out.push(v | 0);
    if (out.length > 4800) return null;
  }
  return out;
}
export function inputPacketMessage(history, frame,
    window = INPUT_PACKET_WINDOW) {
  const end = Math.max(0, Math.floor(frame) || 0);
  const start = Math.max(0, end - Math.max(1, window) + 1);
  const ms = [];
  for (let f = start; f <= end; f++) ms.push((history?.[f] ?? 0) | 0);
  return { type: 'i', f: start, ms, r: encodeInputRuns(ms) };
}
// Resync-Antwort: Masken ab fromFrame, gedeckelt pro Nachricht.
export function inputResyncMessages(history, fromFrame,
    chunk = 240, maxFrames = 2400) {
  const out = [];
  const first = Math.max(0, Math.floor(fromFrame) || 0);
  const last = Math.min((history?.length || 0) - 1,
    first + maxFrames - 1);
  for (let f = first; f <= last; f += chunk) {
    const ms = [];
    for (let g = f; g <= Math.min(last, f + chunk - 1); g++)
      ms.push((history[g] ?? 0) | 0);
    if (ms.length) out.push({ type: 'i', f, ms });
  }
  return out;
}
// Wendet ein Input-Paket (neu ms[] oder alt m) auf push(frame,mask) an.
export function applyInputMessage(msg, push) {
  if (!msg || typeof push !== 'function') return 0;
  let applied = 0;
  const runs = Number.isInteger(msg.f) ? decodeInputRuns(msg.r) : null;
  if (runs) {
    runs.forEach((m, i) => { push(msg.f + i, m); applied++; });
  } else if (Array.isArray(msg.ms) && Number.isInteger(msg.f)) {
    msg.ms.forEach((m, i) => {
      if (Number.isFinite(m)) { push(msg.f + i, m | 0); applied++; }
    });
  } else if (Number.isInteger(msg.f) && Number.isFinite(msg.m)) {
    push(msg.f, msg.m | 0); applied = 1;
  }
  return applied;
}
// Voice ueber denselben 443-WSS-Weg (online-41, Leon-Test):
// PeerJS-ICE scheitert im Cloud-Browser wie beim Spiel, darum
// Audio als kleine Pakete ueber den Raum-Transport. 8 kHz
// mu-Law, 100 ms pro Paket (~1,1 KB Base64), nur bei Sprache
// gesendet (Gate in menus.js). Reine Logik, testbar.
export const VOICE_SAMPLE_RATE = 8000;
export const VOICE_CHUNK_SAMPLES = 800; // 100 ms
export function mulawEncodeSample(sample) {
  const MU = 255;
  const x = Math.max(-1, Math.min(1, Number(sample) || 0));
  const sign = x < 0 ? 0x80 : 0;
  const mag = Math.log1p(MU * Math.abs(x)) / Math.log1p(MU);
  return sign | Math.round(mag * 127);
}
export function mulawDecodeSample(byte) {
  const MU = 255;
  const b = byte & 0xff;
  const sign = b & 0x80 ? -1 : 1;
  const mag = (b & 0x7f) / 127;
  return sign * (Math.pow(1 + MU, mag) - 1) / MU;
}
// Eigenes Sprech-Feedback (Leon online-41): leise Stimme muss
// sofort gruen zeigen. lvl ist RMS*3; adaptive Schwelle ueber
// dem Rauschboden, absolute Untergrenze sehr niedrig.
export function speakingLevelDecision(lvl, noiseFloor = 0) {
  const level = Number.isFinite(lvl) ? lvl : 0;
  const floor = Number.isFinite(noiseFloor) ? noiseFloor : 0;
  const threshold = Math.max(0.008, floor * 2.2);
  return { speaking: level > threshold, threshold,
    display: Math.min(1, Math.max(0.15, level * 4)) };
}
export function voiceEncodeChunk(samples) {
  const bytes = new Uint8Array(samples.length);
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    bytes[i] = mulawEncodeSample(samples[i]);
    sum += samples[i] * samples[i];
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 4096)
    bin += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return { d: btoa(bin),
    lvl: Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 3) };
}
export function voiceDecodeChunk(b64) {
  if (typeof b64 !== 'string' || b64.length > 8192) return null;
  let bin;
  try { bin = atob(b64); } catch { return null; }
  if (!bin.length || bin.length > VOICE_CHUNK_SAMPLES * 2) return null;
  const out = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++)
    out[i] = mulawDecodeSample(bin.charCodeAt(i));
  return out;
}
// KI-Stimme (online-41, Leon): kurze Sprech-Nachricht, auf dem
// Empfaenger-Geraet per speechSynthesis (deutsch) gesprochen,
// klar als KI-Stimme gekennzeichnet, kein echtes Mikrofon.
export const TTS_MAX_CHARS = 400;
export function sanitizeTtsText(raw) {
  const text = String(raw || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, TTS_MAX_CHARS);
  return text || null;
}
// Zustands-Checksumme fuer Desync-Erkennung: nur Simulations-
// werte, gerundet, keine Sounds/Effekte/Kamera.
export function supportsCompactInput(version) {
  const m = /online-(\d+)/.exec(String(version || ''));
  return !!m && Number(m[1]) >= 41;
}
export function stateChecksum(state) {
  if (!state || !Array.isArray(state.players)) return 0;
  // Grob quantisieren: iPhone-Safari und Chrome rechnen
  // Floats minimal anders, 1/1000-Quantisierung gab falsche
  // Desyncs im Match (Leon-Test 3NQY7A). Echte Divergenz
  // faellt auch bei 1/50 noch sofort auf.
  const r = v => Math.round((Number(v) || 0) * 50);
  const im = state.roundIntermission;
  const parts = [state.mapId || '', state.round || 1,
    state.spritesToWin || 0, state.startPercent ?? '',
    im ? `im${im.winnerId}:${im.phase}:${im.matchOver?1:0}` : ''];
  parts.push(r(state.countdownT), state.seed || 0,
    (state.itemFlights || []).map(f =>
      [f.kind || '', r(f.x), r(f.y), f.owner ?? -1].join(':')).join(','),
    [...(state.blockBumps instanceof Map
      ? state.blockBumps.entries()
      : Object.entries(state.blockBumps || {}))]
      .sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
      .map(([k,b]) => [k, r(b?.t)].join(':')).join(','));
  for (const p of state.players) {
    parts.push(p.charId || '', r(p.x), r(p.y), r(p.vx), r(p.vy),
      r(p.percent), p.sprites || 0, p.coins || 0, p.lives ?? '',
      p.kos || 0, p.roundWins || 0, p.face || 1,
      p.football ? 1 : 0, p.doubleBall ? 1 : 0,
      p.fastFalling ? 1 : 0, p.jumpedAir ? 1 : 0,
      p.attackStartedAirborne ? 1 : 0, r(p.airQuickAgeT),
      p.climbing ? 1 : 0, r(p.shieldHp),
      p.holding ? 1 : 0, p.heldBy ?? -1, p.airGrab ? 1 : 0,
      p.spriteLassoMode ? 1 : 0, p.lassoPulling ? 1 : 0,
      p.enemyLassoMode ? 1 : 0, p.holdingEnemy ?? -1,
      p.lassoTargetKind || '', p.lassoTargetId || 0,
      p.airThrowPhase || '', p.airSpikeImpact ? 1 : 0,
      r(p.turnT), p.turnFrom || 1, p.turnTo || 1,
      r(p.grabTurn?.scaleX ?? 1), p.grabTurn?.face || 0,
      r(p.knockFlightT), r(p.knockFlightVx), r(p.knockFlightVy),
      r(p.knockRecoverT), p.attackKind || '', r(p.attackT),
      p.upWhirlHitsDone || 0, p.upWhirlHitMask || 0,
      r(p.spinAngleDeg), p.spinSide || 0, p.upQuickSideBuffer || 0,
      p.neutralKickHitMask || 0,
      r(p.upQuickUpBufferT), r(p.upQuickQuickBufferT),
      r(p.respawnWaitT), p.respawnShown || 0,
      r(p.reconnectT), r(p.hitstopT),
      p.edgeLassoMode ? 1 : 0, p.ledgeHang ? 1 : 0,
      r(p.edgePullT), r(p.ledgeRollT),
      p.ledgeEdge?.tx ?? -1, p.ledgeEdge?.ty ?? -1,
      p.ledgeEdge?.dir || 0, r(p.ledgeRollToX));
    // Anim-Felder (Runde2 C): alle Timer/Zustaende, die in
    // basic.js die Animation treiben (Atlas-Frame folgt der
    // Phase). Nur Simulationswerte - keine _vis*/_snd*-
    // Felder, kein away/reconnect (lokal), keine Kamera.
    // So faellt ein Anim-Desync (z. B. Dodge/Pound/Slide
    // auf einer Seite) sofort auf statt erst ueber x/y.
    parts.push(
      p.grounded ? 1 : 0, p.sprinting ? 1 : 0, p.ducking ? 1 : 0,
      p.wallSliding ? 1 : 0, p.wallDir || 0, r(p.wallContactT),
      p.jumpStage || 0, p.chainStage || 0, r(p.chainWindow),
      p.airJump ? 1 : 0, r(p.coyote), r(p.jumpBuffer),
      p.footballApex ? 1 : 0,
      r(((p.ballSpin || 0) % (Math.PI * 2) + Math.PI * 2)
        % (Math.PI * 2)),
      r(((p.runPhase || 0) % 1 + 1) % 1), r(p.landPulse),
      r(p.slideT), p.slideDir || 0, p.slideAir ? 1 : 0,
      r(p.climbT), r(p.ladderRegrabT),
      p.poundPhase || '', r(p.poundT), p.poundUsed ? 1 : 0,
      r(p.poundLandT), r(p.dropThroughT), p.passPlatforms ? 1 : 0,
      r(p.dodgeT), p.dodgeKind || '', p.dodgeDir || 0,
      r(p.dodgeInvulnT), p.dodgeChain || 0, r(p.dodgeChainT),
      r(p.parryAnswerT), p.hitConfirmSeq ?? -1,
      p.dodgeForm || '', r(p.dodgeSpin), p.airDodgeUsed ? 1 : 0,
      r(p.landingLag), r(p.invuln), r(p.attackCd),
      p.attackSeq || 0, p.comboStage || 0, r(p.comboWindow),
      p.charging ? 1 : 0, r(p.chargeT), r(p.specialCd),
      r(p.missileCd), r(p.bombCd), r(p.missileFreezeT),
      p.shielding ? 1 : 0, r(p.shieldBreakT), r(p.shieldStun),
      r(p.parryFreezeT), r(p.hitAnimT), p.hitPose || '',
      r(p.hitPoseT), r(p.damageTintT), r(p.blockedT), r(p.whiffT),
      r(p.clashStunT), r(p.throwStunT), r(p.canStunT),
      r(p.recoveryT), r(p.recoveryTotal), p.lastMoveOutcome || '',
      p.grabKind || '', p.grabDash ? 1 : 0, r(p.holdT),
      p.pummelCount || 0, r(p.pummelAnimT), r(p.whipPullT),
      p.airThrowChoice || '', p.airThrowDir || '',
      p.airThrowFace || 1, r(p.airThrowAnimT), r(p.airThrowPhaseT),
      p.screwTarget ?? -1, p.screwHitsDone || 0, r(p.screwStunT),
      r(p.headBonkBallT), r(p.coffinT), p.coffinBy ?? -1,
      r(p.victoryT), r(p.drinkT), p.drinkQueue || 0,
      r(p.eatT), r(p.vomitT), r(p.doseHealT), p.cans || 0,
      p.powerHits || 0, r(p.powerT), r(p.catchT), r(p.pocketT),
      r(p.portalCd), p.portalCount || 0, p.portalInside || '',
      r(p.ledgeT), p.ledgeRollDir || 0, r(p.edgePullDur),
      p.enemyLassoIdx ?? -1, r(p.spikeBounceT), r(p.downBounceT),
      r(p.knockCapT), p.knockCapBy ?? -1,
      r(p.rollCancelWindow), p.rollCancelDir || 0);
  }
  const sp = state.sprite || {};
  parts.push(r(sp.x), r(sp.y), sp.active ? 1 : 0,
    sp.lassoBy ?? -1, sp.lassoWrapped ? 1 : 0,
    (state.droppedSprites || []).length,
    (state.projectiles || []).length, (state.bombs || []).length,
    (state.emptyCans || []).length);
  for (const d of state.droppedSprites || [])
    parts.push(d.id || 0, r(d.x), r(d.y), d.lassoBy ?? -1,
      d.lassoWrapped ? 1 : 0);
  // Projektile/Bomben/leere Dosen einzeln statt nur Anzahl:
  // gleiche Anzahl an anderer Stelle ist ein Desync.
  for (const pr of state.projectiles || [])
    parts.push(pr.kind || '', pr.owner ?? -1, r(pr.x), r(pr.y),
      r(pr.vx), r(pr.vy), r(pr.r), r(pr.life), r(pr.ratio));
  for (const b of state.bombs || [])
    parts.push('bomb', b.owner ?? -1, r(b.x), r(b.y),
      r(b.vx), r(b.vy), r(b.fuse));
  for (const c of state.emptyCans || [])
    parts.push('can', c.owner ?? -1, r(c.x), r(c.y),
      r(c.vx), r(c.vy), r(c.life), c.armed ? 1 : 0,
      c.kickedBy ?? -1);
  for (const e of state.enemies || [])
    parts.push(e.type, r(e.x), r(e.y), r(e.vx), r(e.vy),
      e.state || '', e.hp ?? '', e.heldBy ?? -1,
      e.charId || '', r(e.phase));
  for (const c of state.coins || []) parts.push(c.taken ? 1 : 0);
  // Zerbrochene Bloecke inkl. Loch-Abdeckungen: beide Seiten
  // muessen denselben offenen/versperrten Zustand sehen.
  const broken = state.brokenBlocks instanceof Map
    ? [...state.brokenBlocks.keys()]
    : Object.keys(state.brokenBlocks || {});
  parts.push(broken.sort().join(','));
  // Angerissene Bloecke (1 von 2 Angriffs-Treffern, Leon
  // 20:30): beide Seiten muessen denselben Riss sehen.
  const cracked = state.blockHits instanceof Map
    ? [...state.blockHits.keys()] : Object.keys(state.blockHits || {});
  parts.push(cracked.sort().join(','));
  // Geoeffnete Truhen: beide Seiten sehen denselben
  // offen/leer-Zustand (Angriff aktiviert genau einmal).
  const used = state.usedItems instanceof Map
    ? [...state.usedItems.keys()] : Object.keys(state.usedItems || {});
  parts.push(used.sort().join(','));
  return hashState(parts.join('|'));
}

// ---------------------------------------------------------------------------
// QR-Code (Byte-Modus, ECC M, Version 1-10) fuer den
// Einladungslink. Eigene kleine Implementierung, keine Lib.
// Rueckgabe: {size, modules: boolean[][]} oder null (zu lang).
// ---------------------------------------------------------------------------
const QR_M_TABLE = [ // [Gesamt-CW, EC/Block, [[Bloecke,Daten-CW je Block],...]]
  [26,10,[[1,16]]],[44,16,[[1,28]]],[70,26,[[1,44]]],
  [100,18,[[2,32]]],[134,24,[[2,43]]],[172,16,[[4,27]]],
  [196,18,[[4,31]]],[242,22,[[2,38],[2,39]]],
  [292,22,[[3,36],[2,37]]],[346,26,[[4,43],[1,44]]],
];
const QR_ALIGN = [[],[6,18],[6,22],[6,26],[6,30],[6,34],
  [6,22,38],[6,24,42],[6,26,46],[6,28,50]];
const QR_REMAINDER = [0,7,7,7,7,7,0,0,0,0];
const qrGfExp = new Uint8Array(512), qrGfLog = new Uint8Array(256);
{ let x = 1;
  for (let i = 0; i < 255; i++) { qrGfExp[i] = x; qrGfLog[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) qrGfExp[i] = qrGfExp[i - 255]; }
const qrGfMul = (a, b) => a && b
  ? qrGfExp[qrGfLog[a] + qrGfLog[b]] : 0;
function qrRsDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = qrGfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = qrGfMul(root, 0x02);
  }
  return result;
}
function qrRsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= qrGfMul(coef, factor);
    });
  }
  return result;
}
export function qrEncode(text) {
  const bytes = [...new TextEncoder().encode(String(text || ''))];
  let version = 0, dataCwTotal = 0;
  for (let v = 1; v <= 10; v++) {
    const total = QR_M_TABLE[v - 1][2]
      .reduce((s, [n, d]) => s + n * d, 0);
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    if (headerBits + bytes.length * 8 <= total * 8) {
      version = v; dataCwTotal = total; break;
    }
  }
  if (!version) return null;
  // Bitstrom: Modus 0100, Laenge, Daten, Terminator, Padding
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4); push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  const cap = dataCwTotal * 8;
  push(0, Math.min(4, cap - bits.length));
  while (bits.length % 8) bits.push(0);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11)
    push(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8)
    data.push(bits.slice(i, i + 8)
      .reduce((a, b) => (a << 1) | b, 0));
  // Bloecke + EC, dann verschraenken
  const [, ecLen, groups] = QR_M_TABLE[version - 1];
  const divisor = qrRsDivisor(ecLen);
  const blocks = []; let off = 0;
  for (const [count, len] of groups)
    for (let i = 0; i < count; i++) {
      const block = data.slice(off, off + len); off += len;
      blocks.push({ data: block,
        ec: qrRsRemainder(block, divisor) });
    }
  const codewords = [];
  const maxData = Math.max(...blocks.map(b => b.data.length));
  for (let i = 0; i < maxData; i++)
    for (const b of blocks) if (i < b.data.length)
      codewords.push(b.data[i]);
  for (let i = 0; i < ecLen; i++)
    for (const b of blocks) codewords.push(b.ec[i]);
  const finalBits = [];
  for (const cw of codewords)
    for (let i = 7; i >= 0; i--) finalBits.push((cw >>> i) & 1);
  for (let i = 0; i < QR_REMAINDER[version - 1]; i++)
    finalBits.push(0);
  // Matrix
  const size = version * 4 + 17;
  const mod = Array.from({ length: size },
    () => new Array(size).fill(null));
  const set = (x, y, v) => {
    if (x >= 0 && x < size && y >= 0 && y < size) mod[y][x] = v;
  };
  const finder = (x, y) => {
    for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || xx >= size || yy < 0 || yy >= size) continue;
      const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      set(xx, yy, ring !== 2 && ring !== 4);
    }
  };
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  for (let i = 8; i < size - 8; i++) {
    set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0);
  }
  const centers = QR_ALIGN[version - 1];
  for (const cy of centers) for (const cx of centers) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) ||
        (cx === size - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++)
        set(cx + dx, cy + dy,
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Format-/Versionsbereiche reservieren
  for (let i = 0; i <= 8; i++) {
    if (mod[8][i] === null) set(i, 8, false);
    if (mod[i][8] === null) set(8, i, false);
  }
  for (let i = 0; i < 8; i++) {
    set(size - 1 - i, 8, false); set(8, size - 1 - i, false);
  }
  set(8, size - 8, true); // dunkles Modul
  if (version >= 7) {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
      set(size - 11 + j, i, false); set(i, size - 11 + j, false);
    }
  }
  // Daten im Zickzack, Maske danach
  const dataCells = [];
  let bitIdx = 0, upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const y = upward ? size - 1 - vert : vert;
      for (const x of [right, right - 1]) {
        if (mod[y][x] === null) {
          mod[y][x] = bitIdx < finalBits.length
            ? finalBits[bitIdx++] === 1 : false;
          dataCells.push([x, y]);
        }
      }
    }
    upward = !upward;
  }
  const maskFn = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x, y) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
    (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
    (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
  ];
  const drawFormat = (m, mask) => {
    // ECC M = 00, Format-BCH + Maske 0x5412
    let data5 = (0b00 << 3) | mask;
    let rem = data5;
    for (let i = 0; i < 10; i++)
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits15 = ((data5 << 10) | rem) ^ 0x5412;
    const bit = i => ((bits15 >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) m[8][size - 1 - i] = bit(i);
    for (let i = 8; i < 15; i++) m[size - 15 + i][8] = bit(i);
    m[size - 8][8] = true;
  };
  const drawVersion = m => {
    if (version < 7) return;
    let rem = version;
    for (let i = 0; i < 12; i++)
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits18 = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const v = ((bits18 >>> i) & 1) === 1;
      m[Math.floor(i / 3)][size - 11 + (i % 3)] = v;
      m[size - 11 + (i % 3)][Math.floor(i / 3)] = v;
    }
  };
  const penalty = m => {
    let score = 0;
    const runPenalty = line => {
      let s = 0, run = 1;
      for (let i = 1; i <= line.length; i++) {
        if (i < line.length && line[i] === line[i - 1]) run++;
        else { if (run >= 5) s += 3 + (run - 5); run = 1; }
      }
      return s;
    };
    for (let y = 0; y < size; y++) {
      score += runPenalty(m[y]);
      score += runPenalty(m.map(row => row[y]));
    }
    for (let y = 0; y < size - 1; y++)
      for (let x = 0; x < size - 1; x++)
        if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] &&
            m[y][x] === m[y + 1][x + 1]) score += 3;
    let dark = 0;
    for (const row of m) for (const c of row) if (c) dark++;
    const percent = dark * 100 / (size * size);
    score += Math.floor(Math.abs(percent - 50) / 5) * 10;
    return score;
  };
  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = mod.map(row => [...row]);
    for (const [x, y] of dataCells)
      if (maskFn[mask](x, y)) m[y][x] = !m[y][x];
    drawFormat(m, mask); drawVersion(m);
    const s = penalty(m);
    if (s < bestScore) { bestScore = s; best = m; }
  }
  return { size, version, modules: best };
}
export function drawQr(canvas, text) {
  const qr = qrEncode(text);
  if (!qr || !canvas?.getContext) return false;
  const quiet = 4, scale = Math.max(1,
    Math.floor(Math.min(canvas.width, canvas.height) /
      (qr.size + quiet * 2)));
  const drawn = (qr.size + quiet * 2) * scale;
  const ox = Math.floor((canvas.width - drawn) / 2);
  const oy = Math.floor((canvas.height - drawn) / 2);
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#111827';
  for (let y = 0; y < qr.size; y++)
    for (let x = 0; x < qr.size; x++)
      if (qr.modules[y][x])
        g.fillRect(ox + (x + quiet) * scale,
          oy + (y + quiet) * scale, scale, scale);
  return true;
}

// ---------------------------------------------------------------------------
// Freunde (lokal gespeichert, ehrlich: keine Server-Anfragen,
// Einladung laeuft ueber Raum-Code/Link wie bei jedem Spiel)
// ---------------------------------------------------------------------------
export function makeFriendCode(rand) {
  const next = typeof rand === 'function' ? rand : Math.random;
  let code = '';
  for (let i = 0; i < 8; i++)
    code += ROOM_CODE_ALPHABET[
      Math.floor(Math.min(0.999999, Math.max(0, next())) *
        ROOM_CODE_ALPHABET.length)];
  return code.slice(0, 4) + '-' + code.slice(4);
}
export function normalizeFriendCode(raw) {
  const c = String(raw || '').toUpperCase().replace(/[\s-]/g, '');
  if (c.length !== 8) return null;
  for (const ch of c) if (!ROOM_CODE_ALPHABET.includes(ch)) return null;
  return c.slice(0, 4) + '-' + c.slice(4);
}
export function sanitizeFriends(list) {
  if (!Array.isArray(list)) return [];
  const out = [], seen = new Set();
  for (const f of list) {
    const code = normalizeFriendCode(f?.code);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push({ code,
      name: String(f?.name || 'Freund').slice(0, 24) });
    if (out.length >= 50) break;
  }
  return out;
}
export function addFriendLocal(list, name, code) {
  const friends = sanitizeFriends(list);
  const c = normalizeFriendCode(code);
  if (!c) return { friends, error: 'Freundescode muss 8 Zeichen haben.' };
  if (friends.some(f => f.code === c))
    return { friends, error: 'Dieser Freund ist schon gespeichert.' };
  friends.push({ code: c,
    name: String(name || 'Freund').slice(0, 24) });
  return { friends, error: null };
}
// Spieler in der Lobby (Leon online-41): Status exakt aus den
// lokal gespeicherten Freunden/Blockierten. Kein Server noetig,
// der Freundescode kommt im Hello des Mitspielers mit.
export function lobbyPlayerRelation({ ownCode, code, friends,
    blocked } = {}) {
  const c = normalizeFriendCode(code);
  if (!c) return 'unknown';
  if (c === normalizeFriendCode(ownCode)) return 'self';
  if (sanitizeFriends(blocked).some(f => f.code === c))
    return 'blocked';
  if (sanitizeFriends(friends).some(f => f.code === c))
    return 'friend';
  return 'stranger';
}
export function lobbyFriendAction({ action, name, code, ownCode,
    friends, blocked, requests } = {}) {
  const c = normalizeFriendCode(code);
  const cleanName = String(name || 'Spieler').slice(0, 24);
  let nextFriends = sanitizeFriends(friends);
  let nextBlocked = sanitizeFriends(blocked);
  let nextRequests = sanitizeFriends(requests);
  if (!c || c === normalizeFriendCode(ownCode))
    return { ok:false, friends:nextFriends, blocked:nextBlocked,
      requests:nextRequests,
      relation:lobbyPlayerRelation({ownCode,code:c,
        friends:nextFriends,blocked:nextBlocked}) };
  if (action === 'add') {
    nextBlocked = nextBlocked.filter(f => f.code !== c);
    if (!nextFriends.some(f => f.code === c))
      nextFriends.push({ code:c, name:cleanName });
    else nextFriends = nextFriends.map(f => f.code === c
      ? { code:c, name:cleanName } : f);
    nextRequests = nextRequests.filter(f => f.code !== c);
  } else if (action === 'remove') {
    nextFriends = nextFriends.filter(f => f.code !== c);
  } else if (action === 'block') {
    nextFriends = nextFriends.filter(f => f.code !== c);
    nextRequests = nextRequests.filter(f => f.code !== c);
    if (!nextBlocked.some(f => f.code === c))
      nextBlocked.push({ code:c, name:cleanName });
  } else if (action === 'unblock') {
    nextBlocked = nextBlocked.filter(f => f.code !== c);
  } else {
    return { ok:false, friends:nextFriends, blocked:nextBlocked,
      requests:nextRequests,
      relation:lobbyPlayerRelation({ownCode,code:c,
        friends:nextFriends,blocked:nextBlocked}) };
  }
  return { ok:true, friends:nextFriends, blocked:nextBlocked,
    requests:nextRequests,
    relation:lobbyPlayerRelation({ownCode,code:c,
      friends:nextFriends,blocked:nextBlocked}) };
}
// Ein einziges Code-Kaestchen (Leon, 2026-12-29): Code mit oder
// ohne Bindestrich, Gross/Klein egal. Ergebnis immer mit klarer
// Benachrichtigung: Anfrage vorbereitet oder Grund, warum nicht.
export function friendRequestOutcome({ rawCode, ownCode, friends,
    blocked, sentRequests } = {}) {
  const code = normalizeFriendCode(rawCode);
  if (!code) return { ok: false, code: null, reason: 'invalid',
    message: '⚠️ Anfrage nicht rausgegangen: Der Freundescode ' +
      'muss 8 Zeichen haben, z. B. ABCD-2345.' };
  if (code === normalizeFriendCode(ownCode))
    return { ok: false, code, reason: 'own',
      message: '⚠️ Anfrage nicht rausgegangen: Das ist dein ' +
        'eigener Freundescode.' };
  if (sanitizeFriends(blocked).some(f => f.code === code))
    return { ok: false, code, reason: 'blocked',
      message: `⚠️ Anfrage nicht rausgegangen: ${code} ist ` +
        'bei dir blockiert. Erst unter „Blockiert“ entblocken.' };
  if (sanitizeFriends(friends).some(f => f.code === code))
    return { ok: false, code, reason: 'already-friend',
      message: `⚠️ Keine neue Anfrage nötig: ${code} ist ` +
        'schon in deiner Freundesliste.' };
  if (sanitizeFriends(sentRequests).some(f => f.code === code))
    return { ok: false, code, reason: 'already-open',
      message: `⚠️ Anfrage an ${code} ist schon offen. ` +
        'Schick dem Spieler deinen Anfrage-Link, damit er ' +
        'sie annehmen kann.' };
  return { ok: true, code, reason: 'ready',
    message: `✅ Anfrage an ${code} vorbereitet und ` +
      'Anfrage-Link kopiert. Schick den Link an den Spieler – ' +
      'erst dann kommt die Anfrage bei ihm an (kein Server).' };
}

// ---------------------------------------------------------------------------
// Lobby-Verzeichnis: Erster Peer claimt die Directory-ID und
// fuehrt die Liste oeffentlicher Raeume (temporär, Heartbeat,
// TTL). Kein Server, keine Kosten, kein GitHub-Key im Spiel.
// Faellt das Verzeichnis aus, geht Beitreten per Code immer.
// ---------------------------------------------------------------------------
export const OFFICIAL_SERVER_NAME =
  'Official Sprite n Run Server by Geesus1225';
export const OFFICIAL_ROOM_CODE = 'GEESUS';
export const LOBBY_TTL_MS = 45000;
export function sanitizeLobbyEntry(raw, now = Date.now()) {
  const code = normalizeRoomCode(raw?.code);
  if (!code) return null;
  return {
    code,
    host: String(raw?.host || 'Spieler').slice(0, 24),
    // Servername (Leon): Raum erscheint unter diesem Namen in
    // der Server-/Lobby-Liste; official nur Owner-Version.
    serverName: String(raw?.serverName || raw?.host ||
      'Spieler').slice(0, 48),
    official: raw?.official === true,
    map: String(raw?.map || '').slice(0, 40),
    sprites: Math.max(1, Math.min(99, Math.round(raw?.sprites) || 5)),
    lives: Math.max(1, Math.min(100, Math.round(raw?.lives) || 5)),
    rounds: Math.max(1, Math.min(99, Math.round(raw?.rounds) || 1)),
    startPercent: Math.max(0, Math.min(999,
      Math.round(raw?.startPercent) || 0)),
    // Vier Spots in der Lobby (Leon), belegt ehrlich zaehlen.
    players: Math.max(1, Math.min(4,
      Math.round(raw?.players) || 1)),
    maxPlayers: 4,
    // Nur offene Raeume gehoeren in die Lobby Liste (Leon):
    // voll/geschlossen/privat wird nie gelistet.
    open: raw?.open !== false,
    friendCode: normalizeFriendCode(raw?.friendCode) || null,
    updatedAt: now,
  };
}
export function createLobbyRegistry() {
  const entries = new Map();
  return {
    register(entry, now = Date.now()) {
      const clean = sanitizeLobbyEntry(entry, now);
      if (!clean) return false;
      if (entries.size >= 500 && !entries.has(clean.code))
        return false;
      entries.set(clean.code, clean);
      return true;
    },
    unregister(code) { return entries.delete(normalizeRoomCode(code)); },
    list(now = Date.now()) {
      for (const [code, e] of entries)
        if (now - e.updatedAt > LOBBY_TTL_MS) entries.delete(code);
      return [...entries.values()]
        .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100)
        .map(({ updatedAt, ...rest }) => rest);
    },
    size: () => entries.size,
  };
}
export function filterLobbies(list, filters = {}) {
  return (Array.isArray(list) ? list : []).filter(e =>
    e.open !== false &&
    (filters.map === 'any' || !filters.map || e.map === filters.map) &&
    (filters.sprites === 'any' || !filters.sprites ||
      e.sprites === Number(filters.sprites)) &&
    (filters.lives === 'any' || !filters.lives ||
      e.lives === Number(filters.lives)) &&
    (filters.rounds === 'any' || !filters.rounds ||
      e.rounds === Number(filters.rounds)));
}
// Directory ueber MQTT-WSS (online-41): Host publiziert seine
// offene Lobby retained auf snr2/lobby/<CODE> + Heartbeat,
// Liste abonniert snr2/lobby/+ und fuellt sich mit erstellten
// Lobbys; leer nur, wenn es keine gibt (Leon). TTL filtert
// veraltete Eintraege, Unregister loescht den Retained-Eintrag.
export function createDirectory(options = {}) {
  const registry = createLobbyRegistry();
  const cfBase = normalizeServerUrl(options.serverUrl);
  const cfHeaders = () => options.ownerCode
    ? { 'Content-Type': 'application/json',
        'X-Owner-Code': options.ownerCode }
    : { 'Content-Type': 'application/json' };
  let bus = null, role = null, heartbeat = null, ownEntry = null;
  const seenCodes = new Set();
  function ensureBus() {
    if (bus) return bus;
    bus = snrMqttBus({
      brokers: options.brokers,
      onReady: () => { if (ownEntry) publishOwn(); },
      onMessage: (topic, payload) => {
        if (topic.startsWith('snr2/lobby-query/')) {
          // Anfrage/Antwort, weil oeffentliche Broker Retained
          // nicht zuverlaessig ausliefern (EMQX gemessen).
          if (ownEntry) bus.publish(
            'snr2/lobby-resp/' + topic.slice(17),
            JSON.stringify({ ...ownEntry, ts: Date.now() }));
          return;
        }
        if (topic.startsWith('snr2/lobby-resp/')) {
          let entry; try { entry = JSON.parse(payload); }
          catch { return; }
          if (entry && Date.now() - (entry.ts || 0) <= LOBBY_TTL_MS)
            registry.register(entry);
          return;
        }
        if (!topic.startsWith('snr2/lobby/')) return;
        const code = normalizeRoomCode(topic.slice(11));
        if (!code) return;
        if (!payload) { registry.unregister(code); return; }
        let entry; try { entry = JSON.parse(payload); } catch { return; }
        if (entry && Date.now() - (entry.ts || 0) <= LOBBY_TTL_MS) {
          registry.register(entry);
          seenCodes.add(code);
        }
      }
    });
    bus.subscribe('snr2/lobby/+');
    bus.subscribe('snr2/lobby-query/+');
    return bus;
  }
  function publishOwn() {
    if (!ownEntry) return;
    if (cfBase && typeof fetch === 'function') {
      fetch(cfBase + '/lobby', { method: 'POST',
        headers: cfHeaders(),
        body: JSON.stringify(ownEntry) }).catch(() => {});
    }
    if (bus) bus.publish(mqttLobbyTopic(ownEntry.code),
      JSON.stringify({ ...ownEntry, ts: Date.now() }), true);
  }
  return {
    role: () => role,
    registry,
    async start() {
      if (role) return role;
      ensureBus();
      role = 'mqtt';
      return role;
    },
    async register(entry) {
      ownEntry = sanitizeLobbyEntry(entry);
      if (!ownEntry) return false;
      ensureBus();
      publishOwn();
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = setInterval(publishOwn, 15000);
      return true;
    },
    async unregister() {
      if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
      const code = ownEntry?.code; ownEntry = null;
      if (!code) return false;
      if (bus) bus.publish(mqttLobbyTopic(code), '', true);
      if (cfBase && typeof fetch === 'function')
        fetch(cfBase + '/lobby/' + code, { method: 'DELETE',
          headers: cfHeaders() }).catch(() => {});
      registry.unregister(code);
      // online-203: Bus schliessen statt 4 MQTT-WebSockets +
      // Ping-/Reconnect-Timer waehrend des Matches offen zu
      // lassen. ensureBus() baut ihn bei Bedarf neu auf.
      if (bus) { const b = bus; bus = null; role = null;
        setTimeout(() => b.close(), 250); }
      return true;
    },
    async list() {
      if (cfBase && typeof fetch === 'function') {
        try {
          const res = await fetch(cfBase + '/lobbies');
          if (res.ok) {
            const data = await res.json();
            for (const e of data.lobbies || [])
              registry.register(e);
          }
        } catch { /* MQTT-Fallback unten */ }
      }
      ensureBus();
      // Retained-Eintraege kommen kurz nach Subscribe an;
      // erst auf einen verbundenen Broker warten.
      const deadline = Date.now() + (options.listWaitMs ?? 4500);
      while (bus.readyCount() === 0 && Date.now() < deadline)
        await new Promise(r => setTimeout(r, 150));
      if (bus.readyCount() === 0) return registry.list().length ? registry.list() : null; // CF-Ergebnis behalten online-130
      const nonce = Math.random().toString(36).slice(2, 10);
      bus.subscribe('snr2/lobby-resp/' + nonce);
      bus.publish('snr2/lobby-query/' + nonce, 'list');
      await new Promise(r => setTimeout(r, 900));
      bus.publish('snr2/lobby-query/' + nonce, 'list');
      await new Promise(r => setTimeout(r, 900));
      return registry.list();
    },
    close() {
      if (heartbeat) clearInterval(heartbeat);
      heartbeat = null;
      if (ownEntry && cfBase && typeof fetch === 'function')
        fetch(cfBase + '/lobby/' + ownEntry.code,
          { method: 'DELETE', headers: cfHeaders() }).catch(() => {});
      if (ownEntry && bus)
        bus.publish(mqttLobbyTopic(ownEntry.code), '', true);
      ownEntry = null;
      bus?.close(); bus = null; role = null;
    },
  };
}
