// Online PvP (V8): kostenloses WebRTC-P2P für 2 Spieler, ohne eigenen Server.
//
// Transport: PeerJS (dynamisch vom öffentlichen CDN geladen) + öffentlicher
// PeerJS-Broker (0.peerjs.com) nur für die Verbindungsvermittlung. Die
// eigentlichen Spieldaten laufen direkt per WebRTC-DataChannel zwischen den
// beiden Geräten. Fallback ohne Broker: manuelle SDP-Codes (Copy & Paste),
// siehe createManualOffer/acceptManualOffer/acceptManualAnswer.
//
// Ehrliche Grenzen:
// - Hängt am öffentlichen PeerJS-Broker und am unpkg-CDN. Sind die down,
//   gibt es Status 'error' (deutsche Meldung) und der manuelle SDP-Weg bleibt.
// - Kein eigener (bezahlter) TURN-Server, aber das kostenlose PeerJS-TURN
//   (EU/US, UDP+TCP) ist als Relay eingebaut: Hängt die Direktverbindung
//   (ICE) >8 s, wechselt die Session automatisch in den Relay-Modus
//   (iceTransportPolicy 'relay', V12.4). Hinter sehr striktem NAT kann es
//   trotzdem scheitern; dann hilft gleiches WLAN oder Hotspot wechseln.
// - Der 6-Zeichen-Raum-Code ist kein Passwort: Wer ihn kennt/errät, kann
//   beitreten. Für ein Freundschaftsspiel ok, nicht für Ranglisten.
//
// Single-File-Build: keine Importe, nur export-Statements (Bundler strippt
// sie), Browser-APIs nur in Funktionen -> Node-Import crasht nicht.
// Alle internen Namen sind mit snrOnline/snrPeerJs präfixiert, damit es im
// gebündelten Single-File keine Namenskollisionen gibt.

// ---------------------------------------------------------------------------
// Reine Logik (in Node testbar)
// ---------------------------------------------------------------------------

// Gut tippbares Alphabet ohne Verwechsler (kein 0/O, 1/I/L).
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_PREFIX = 'snr-';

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
  if (c.length === ROOM_CODE_LENGTH + 3 && c.startsWith('SNR')) c = c.slice(3);
  if (c.length !== ROOM_CODE_LENGTH) return null;
  for (const ch of c) if (!ROOM_CODE_ALPHABET.includes(ch)) return null;
  return c;
}

export function isValidRoomCode(code) {
  return normalizeRoomCode(code) !== null;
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
  'left', 'right', 'up', 'down', 'jump', 'run', 'action', 'item', 'push',
  'pause', 'sneak', 'jumpPressed', 'actionPressed', 'itemPressed', 'pushPressed',
  'pound', 'poundPressed',
  'longJump', 'longJumpPressed', 'lookLeft', 'lookRight', 'lookUp', 'lookDown',
  'mapPreview', 'mapPreviewPressed', 'pushToTalk'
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
  // Kostenloses PeerJS-TURN (EU/US). TCP-Varianten dazu: Netze, die UDP
  // blockieren (manches Mobilfunk-/Hotel-WLAN), kommen so trotzdem durch.
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478',
           'turn:eu-0.turn.peerjs.com:3478?transport=tcp',
           'turn:us-0.turn.peerjs.com:3478?transport=tcp'],
    username: 'peerjs', credential: 'peerjsp' }
];
// RTCConfiguration für PeerJS + manuelle Verbindung. Safari/iOS:
// - mDNS-Host-Kandidaten (.local) sind geräteübergreifend oft nicht
//   auflösbar und verzögern ICE -> Relay-Modus umgeht sie komplett.
// - bundlePolicy/rtcpMuxPolicy explizit, weil Safari sonst gern eigene
//   Defaults wählt; iceCandidatePoolSize beschleunigt den Start.
export function onlineRtcConfig(relay) {
  return {
    iceServers: ONLINE_ICE_SERVERS,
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

function snrPeerJsTransport(opts) {
  let peer = null;
  let conn = null;
  let closed = false;
  let opened = false;
  let connectTimer = null;
  let iceTimer = null;
  const relay = opts.relay === true;
  const iceTimeoutMs = opts.iceTimeoutMs ?? 8000;

  const fail = (kind, message) => { if (!closed) opts.onError({ kind, message }); };
  const step = (name) => { if (!closed && typeof opts.onStep === 'function') { try { opts.onStep(name); } catch { /* egal */ } } };
  let peerOpened = false;
  const clearConnectTimer = () => {
    if (connectTimer !== null) { clearTimeout(connectTimer); connectTimer = null; }
  };
  const clearIceTimer = () => {
    if (iceTimer !== null) { clearTimeout(iceTimer); iceTimer = null; }
  };
  // V12.4: Hängt ICE (Gast: nach Beitritt, Host: eingehende Verbindung
  // öffnet nicht), meldet der Transport 'ice' -> Session wechselt in den
  // Relay-Modus, statt 12+ s zu laden und dann falsch zu meckern.
  const armIceTimer = () => {
    clearIceTimer();
    iceTimer = setTimeout(() => {
      if (closed || opened) return;
      fail('ice', relay
        ? 'Auch über Relay keine Verbindung (Netz/NAT). Gleiches WLAN oder Hotspot wechseln und erneut versuchen.'
        : 'Direktverbindung hängt (Netz/NAT) – wechsle in den Relay-Modus …');
    }, iceTimeoutMs);
  };

  function wireConnection(c) {
    conn = c;
    armIceTimer();
    c.on('open', () => {
      if (closed) return;
      opened = true;
      clearConnectTimer();
      clearIceTimer();
      opts.onOpen();
    });
    c.on('data', (data) => {
      if (closed) return;
      opts.onData(typeof data === 'string' ? data : JSON.stringify(data));
    });
    c.on('close', () => { if (!closed) opts.onClose(); });
    c.on('error', (err) => fail('unknown', String((err && err.message) || err || 'Verbindungsfehler')));
    const pc = c.peerConnection;
    if (pc && typeof pc.addEventListener === 'function') {
      pc.addEventListener('iceconnectionstatechange', () => {
        if (closed || opened) return;
        step('ice:' + pc.iceConnectionState);
        if (pc.iceConnectionState === 'failed') {
          clearIceTimer();
          fail('ice', relay
            ? 'Relay-Verbindung fehlgeschlagen (Netz/NAT). Gleiches WLAN oder Hotspot wechseln und erneut versuchen.'
            : 'Direktverbindung fehlgeschlagen (Netz/NAT) – wechsle in den Relay-Modus …');
        }
      });
    }
  }

  if (relay) step('relay');
  step('cdn');
  snrPeerJsLoad().then((Peer) => {
    step('broker');
    if (closed) return;
    try {
      const peerOpts = { debug: 0, config: onlineRtcConfig(relay) };
      peer = opts.role === 'host'
        ? new Peer(ROOM_CODE_PREFIX + opts.code.toLowerCase(), peerOpts)
        : new Peer(peerOpts);
    } catch (err) {
      fail('fatal', 'PeerJS konnte nicht starten: ' + String((err && err.message) || err));
      return;
    }

    connectTimer = setTimeout(() => {
      if (closed || opened || peerOpened) return;
      // Broker selbst antwortet nicht (ICE-Hänger fängt der iceTimer).
      fail('network', 'Der Vermittlungs-Server antwortet nicht. Internet prüfen und erneut versuchen.');
    }, 10000);

    peer.on('open', () => {
      if (closed) return;
      peerOpened = true;
      clearConnectTimer();
      step(opts.role === 'host' ? 'waiting' : 'room');
      if (opts.role === 'host') {
        clearConnectTimer();
        opts.onWaiting();
      } else {
        const c = peer.connect(ROOM_CODE_PREFIX + opts.code.toLowerCase(), { reliable: true });
        if (!c) { fail('unknown', 'Verbindung konnte nicht erstellt werden'); return; }
        wireConnection(c);
      }
    });

    peer.on('call', (call) => {
      // Voice Chat (V11): eingehender Audio-Call an die Session melden.
      if (!closed && typeof opts.onCall === 'function') opts.onCall(call);
      else { try { call.close(); } catch { /* ignore */ } }
    });
    peer.on('connection', (c) => {
      if (closed) return;
      if (conn || opts.role === 'guest') { try { c.close(); } catch { /* V13.4: zweiter Gast/Fremder abgewiesen, auch waehrend ICE */ } return; }
      wireConnection(c);
    });

    peer.on('disconnected', () => {
      // Broker-Verbindung weg. Eine offene DataChannel läuft oft weiter;
      // nur ohne offene Verbindung ist das ein Fehler.
      if (closed || (conn && conn.open)) return;
      try { peer.reconnect(); } catch { /* unten greift der Timer */ }
      setTimeout(() => {
        if (!closed && !(conn && conn.open) && peer && peer.disconnected) {
          fail('network', 'Verbindung zum Vermittlungs-Server verloren.');
        }
      }, 5000);
    });

    peer.on('error', (err) => {
      if (closed) return;
      const type = err && err.type;
      if (type === 'peer-unavailable') {
        fail('peer-unavailable', 'Raum nicht gefunden. Code prüfen und ob der Host noch wartet.');
      } else if (type === 'unavailable-id') {
        fail('unavailable-id', 'Dieser Raum-Code ist schon vergeben.');
      } else if (type === 'browser-incompatible') {
        fail('fatal', 'Dieser Browser unterstützt kein WebRTC.');
      } else if (type === 'network' || type === 'server-error' ||
                 type === 'socket-error' || type === 'socket-closed') {
        fail('network', 'Netzwerkfehler beim Vermittlungs-Server.');
      } else {
        fail('unknown', String((err && err.message) || type || 'Unbekannter Verbindungsfehler'));
      }
    });
  }).catch(() => {
    fail('cdn', 'Die Online-Bibliothek (PeerJS) konnte nicht geladen werden. ' +
      'Internetverbindung prüfen und erneut versuchen.');
  });

  return {
    peer: () => peer,
    remotePeerId: () => conn?.peer || null,
    send(str) {
      if (closed || !conn || !conn.open) return false;
      try { conn.send(str); return true; } catch { return false; }
    },
    close() {
      closed = true;
      clearConnectTimer();
      clearIceTimer();
      try { if (conn) conn.close(); } catch { /* egal */ }
      try { if (peer) peer.destroy(); } catch { /* egal */ }
      conn = null;
      peer = null;
    }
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
    ? options.transportFactory : snrPeerJsTransport;
  const rand = typeof options.rand === 'function' ? options.rand : Math.random;
  const now = typeof options.now === 'function' ? options.now : Date.now;
  const pingIntervalMs = options.pingIntervalMs ?? 2000;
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

  function rawSend(str) {
    if (manualChannel) {
      if (manualChannel.readyState !== 'open') return false;
      try { manualChannel.send(str); return true; } catch { return false; }
    }
    if (transport) {
      try { return transport.send(str) === true; } catch { return false; }
    }
    return false;
  }

  function startPing() {
    if (pingTimer !== null) clearInterval(pingTimer);
    if (!(pingIntervalMs > 0)) return;
    pingTimer = setInterval(() => {
      if (sm.state() !== 'connected') return;
      // V13.4 Dead-Peer: >6s kein Pong -> Drop + Reconnect statt ewig warten
      if (lastPongAt && now() - lastPongAt > 6000) { handleDrop('network', 'Verbindung zum Mitspieler verloren.'); return; }
      rawSend(encodeMessage({ type: '__ping', t: now() }));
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
      rawSend(encodeMessage({ type: '__pong', t: msg.t }));
      return;
    }
    if (msg.type === '__pong') {
      lastPongAt = now();
      if (Number.isFinite(msg.t)) {
        const sample = Math.max(0, now() - msg.t);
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
      ? () => new Ctor(onlineRtcConfig(forceRelay)) : null;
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

  function beginManual(newRole) {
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
    manualPc = factory();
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
    send(obj) {
      if (sm.state() !== 'connected') return false;
      let str;
      try { str = encodeMessage(obj); } catch { return false; }
      return rawSend(str);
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
    peer: () => transport?.peer?.() || null,
    remotePeerId: () => transport?.remotePeerId?.() || null,

    // Host: Offer-Code erzeugen und dem Gast schicken (Copy & Paste / QR).
    async createManualOffer() {
      const pc = beginManual('host');
      const channel = pc.createDataChannel('snr', { ordered: true });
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
      const pc = beginManual('guest');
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
