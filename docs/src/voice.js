// Sprite n Run V11, Teil H: Online-Voice-Chat (WebRTC-Audio) als eigenstaendiges
// Modul. Die UI (Buttons, Push-to-Talk-Bindung, Mikrofon-Auswahl-Liste) baut
// main.js; hier lebt nur der State + die Browser-API-Logik.
//
// Datenschutz / Einwilligung (harte Regel dieses Moduls):
// - Beim Erstellen (createVoiceChat) wird NICHTS angefragt: kein getUserMedia,
//   kein enumerateDevices. Das Mikrofon wird erst in enable() bzw.
//   testMicrophone() angefordert, also erst nach einem Antippen in der UI.
// - Audio laeuft per WebRTC direkt zwischen den beiden Geraeten (P2P), wird
//   vom Spiel nicht aufgezeichnet und nicht auf einem Server gespeichert.
//   Der PeerJS-Broker vermittelt nur die Verbindung (Signaling), hoert aber
//   kein Audio mit. Wie bei jedem WebRTC-Call sieht der Mitspieler die
//   oeffentliche IP-Adresse des anderen Geraets.
// - disable() stoppt alle Mikrofon-Tracks und schliesst die Voice-
//   Verbindungen. Stummschalten / Push-to-Talk setzen track.enabled=false,
//   dann wird nichts gesendet (das Mikrofon bleibt aber vom System belegt,
//   bis disable() aufgerufen wird).
//
// iOS-Safari-Einschraenkungen (ehrlich, siehe auch VOICE_IOS_HINT):
// - Mikrofon-Namen (Labels) gibt es erst NACH erteilter Erlaubnis; vorher
//   liefert enumerateDevices leere Labels (und teils leere deviceIds).
//   listMicrophones() zeigt dann Platzhalter "Mikrofon 1..n" mit
//   needsPermission:true.
// - Geraetewechsel ist begrenzt: iOS zeigt oft nur das eingebaute Mikrofon
//   bzw. das gerade verbundene Headset; eine freie Auswahl wie am Desktop
//   gibt es nicht. Verschwindet das gewaehlte Geraet, faellt das Modul auf
//   das Standardgeraet zurueck.
// - getUserMedia geht nur ueber HTTPS (oder localhost) und am zuverlaessigsten
//   in der per "Zum Home-Bildschirm" installierten App; in einem normalen
//   Safari-Tab kann es fehlen oder beim Wechsel in den Hintergrund / bei
//   einem Anruf unterbrochen werden.
// - Audio-Ausgabe-Routing (Lautsprecher vs. Hoerer) steuert iOS selbst,
//   das Spiel kann nur die Lautstaerke des Remote-Audios regeln.
// - Autoplay: Remote-Audio darf erst nach einer Nutzer-Geste starten; da
//   enable() aus einem Antippen kommt, ist das normalerweise erfuellt.
//
// Single-File-Build: keine Importe, nur export-Statements (Bundler strippt
// sie), Browser-APIs nur in Funktionen -> Node-Import crasht nicht. Alle
// internen Namen sind mit snrVoice praefixiert (keine Kollisionen im Bundle).
// Das Modul wirft nie: jeder Fehler landet als deutscher Text in
// getState().error bzw. im Rueckgabewert. Alle Browser-APIs sind fuer Tests
// injizierbar (mediaDevices, storage, audioContextFactory,
// audioElementFactory, peerFactory, Timer, Uhr).

// ---------------------------------------------------------------------------
// Exportierte Hinweistexte (fuer die UI in main.js)
// ---------------------------------------------------------------------------

export const VOICE_PRIVACY_HINT =
  'Voice-Chat ist freiwillig: Dein Mikrofon wird erst eingeschaltet, wenn du ' +
  'es hier antippst und dem Browser die Erlaubnis gibst. Deine Stimme geht ' +
  'per WebRTC direkt an den anderen Spieler, wird nicht aufgezeichnet und ' +
  'nicht auf einem Server gespeichert. Der Verbindungsdienst (PeerJS) ' +
  'vermittelt nur den Kontakt und hört nicht mit. Wie bei jedem ' +
  'WebRTC-Anruf sieht der andere Spieler dabei die IP-Adresse deines ' +
  'Geräts. Mit Stummschalten oder Push-to-Talk sendest du nichts, und mit ' +
  '"Voice aus" wird das Mikrofon komplett abgeschaltet.';

export const VOICE_IOS_HINT =
  'Hinweis für iPhone/iPad (Safari): Mikrofon-Namen erscheinen erst, ' +
  'nachdem du die Mikrofon-Erlaubnis gegeben hast. Die Auswahl ist ' +
  'begrenzt – iOS bietet meist nur das eingebaute Mikrofon oder das ' +
  'verbundene Headset an, und ein Wechsel ist nicht immer möglich. ' +
  'Voice geht nur über eine sichere Verbindung (HTTPS) und am ' +
  'zuverlässigsten in der App vom Home-Bildschirm ("Teilen" → "Zum ' +
  'Home-Bildschirm"). Bei einem Anruf oder wenn du die App wechselst, ' +
  'kann iOS das Mikrofon unterbrechen. Wohin der Ton ausgegeben wird ' +
  '(Lautsprecher oder Hörer), entscheidet iOS selbst.';

// V14: plattformgerechte Hinweise (Desktop/Android/iOS).
export const VOICE_PLATFORM_HINTS = {
  ios: VOICE_IOS_HINT,
  android: 'Hinweis für Android: Mikrofon-Namen erscheinen nach der Erlaubnis, ' +
    'die Geräteliste zeigt eingebaute Mikrofone und Headsets, Wechsel geht ' +
    'live. Erlaubnis verweigert? Chrome-Menü > Website-Einstellungen > ' +
    'Mikrofon erlauben, dann hier erneut antippen.',
  desktop: 'Hinweis für Desktop: Alle Mikrofone/Headsets erscheinen in der ' +
    'Liste, Wechsel geht live. Erlaubnis verweigert? Schloss-Symbol in der ' +
    'Adressleiste > Mikrofon erlauben, dann hier erneut antippen.'
};
export const voiceHintForPlatform = kind =>
  VOICE_PLATFORM_HINTS[kind] || VOICE_PLATFORM_HINTS.desktop;

export const VOICE_STORAGE_KEY = 'sprite-n-run-voice';
// Pegel (0..1, normalisiert) ab dem "spricht gerade" gilt.
export const VOICE_SPEAKING_THRESHOLD = 0.1;

const snrVoiceMaxDeviceIdLength = 256;
const snrVoiceDefaultLevelIntervalMs = 80;
const snrVoiceDefaultSpeakingHoldMs = 250;

// ---------------------------------------------------------------------------
// Kleine Helfer (rein, werfen nie)
// ---------------------------------------------------------------------------

function snrVoiceIsObject(v) {
  return v !== null && typeof v === 'object';
}

// deviceId nur als String bis 256 Zeichen; sonst null. '' -> null.
function snrVoiceSanitizeDeviceId(v) {
  if (typeof v !== 'string') return null;
  const id = v.trim();
  if (!id || id.length > snrVoiceMaxDeviceIdLength) return null;
  return id;
}

// Lautstaerke auf 0..1 klemmen; nicht-endlich -> null (Aufrufer behaelt alt).
function snrVoiceClampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(1, Math.max(0, n));
}

function snrVoiceErrorText(err) {
  const name = snrVoiceIsObject(err) && typeof err.name === 'string' ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    if (/Android/.test(ua)) return 'Mikrofon abgelehnt. Android: Chrome-Menü > Website-Einstellungen > Mikrofon erlauben. Dann hier erneut „Mikrofon zulassen“ tippen.';
    if (/iPhone|iPad|iPod/.test(ua)) return 'Mikrofon abgelehnt. iPhone: Einstellungen > Safari > Mikrofon erlauben, oder Website-Einstellungen (aA) > Mikrofon. Dann hier erneut „Mikrofon zulassen“ tippen.';
    return 'Mikrofon abgelehnt. Desktop: Schloss-Symbol in der Adressleiste > Mikrofon erlauben. Dann hier erneut „Mikrofon zulassen“ klicken.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Kein Mikrofon gefunden. Prüfe, ob ein Mikrofon angeschlossen/erlaubt ist, dann erneut versuchen.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Das Mikrofon ist gerade von einer anderen App belegt.';
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'Das gewählte Mikrofon ist nicht verfügbar.';
  }
  if (name === 'AbortError') {
    return 'Mikrofon-Start wurde abgebrochen.';
  }
  const msg = snrVoiceIsObject(err) && typeof err.message === 'string' ? err.message.trim() : '';
  return msg ? 'Voice-Fehler: ' + msg : 'Voice konnte nicht gestartet werden.';
}

function snrVoiceIsDeviceGoneError(err) {
  const name = snrVoiceIsObject(err) && typeof err.name === 'string' ? err.name : '';
  return name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError' ||
    name === 'NotFoundError' || name === 'DevicesNotFoundError';
}

function snrVoiceSafeCall(fn, arg1, arg2) {
  if (typeof fn !== 'function') return;
  try { fn(arg1, arg2); } catch (e) { /* Callback-Fehler duerfen nie crashen */ }
}

function snrVoiceStreamTracks(stream) {
  if (!snrVoiceIsObject(stream)) return [];
  try {
    if (typeof stream.getAudioTracks === 'function') {
      const t = stream.getAudioTracks();
      if (Array.isArray(t) && t.length) return t.filter(snrVoiceIsObject);
    }
  } catch (e) { /* weiter unten */ }
  try {
    if (typeof stream.getTracks === 'function') {
      const t = stream.getTracks();
      if (Array.isArray(t)) return t.filter(snrVoiceIsObject);
    }
  } catch (e) { /* leer */ }
  return [];
}

function snrVoiceStopStream(stream) {
  for (const track of snrVoiceStreamTracks(stream)) {
    try { if (typeof track.stop === 'function') track.stop(); } catch (e) { /* egal */ }
  }
}

// Pegel 0..1 aus Byte-Zeitdaten (128 = Stille). RMS, leicht verstaerkt,
// damit normale Sprache die Anzeige gut aussteuert.
function snrVoiceLevelFromByteSamples(data) {
  if (!data || !data.length) return 0;
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = (Number(data[i]) - 128) / 128;
    if (Number.isFinite(v)) sum += v * v;
  }
  const rms = Math.sqrt(sum / data.length);
  return Math.min(1, Math.max(0, rms * 2.5));
}

// ---------------------------------------------------------------------------
// Voice-Chat
// ---------------------------------------------------------------------------
//
// Optionen (alle optional, alle injizierbar):
//   mediaDevices        navigator.mediaDevices-Ersatz {getUserMedia, enumerateDevices}
//   peerFactory         () -> PeerJS-Peer, nur falls callPeer(null, id) genutzt wird
//   storage             {getItem,setItem} (localStorage) oder {get,set} (Map-aehnlich)
//   audioContextFactory () -> AudioContext-Ersatz (Analyser/Gain fuer Pegel+Speaking)
//   audioElementFactory () -> HTMLAudioElement-Ersatz fuer Remote-Wiedergabe
//   remoteAudioElement  fertiges Audio-Element fuer Remote-Wiedergabe
//   onState(snapshot)   bei jeder State-Aenderung (siehe getState)
//   onLevel(level,kind) Pegel 0..1, kind: 'local' | 'test'
//   onRemoteStream(stream|null)
//   onError(message)
//   setIntervalFn/clearIntervalFn/nowFn/levelIntervalMs/speakingHoldMs (Tests)
//
// State-Machine (getState().state):
//   'off'        kein Mikrofon aktiv (Startzustand, nach disable())
//   'requesting' getUserMedia laeuft (Erlaubnis-Dialog offen)
//   'on'         Mikrofon aktiv und sendet (nicht muted, PTT ggf. gedrueckt)
//   'muted'      Mikrofon aktiv, sendet aber nicht (Mute oder PTT losgelassen)
//   'error'      Start fehlgeschlagen (Grund in getState().error); enable()
//                versucht es erneut, disable() geht zurueck auf 'off'
// speaking / remoteSpeaking sind unabhaengige Booleans daneben.
export function createVoiceChat(options) {
  const opts = snrVoiceIsObject(options) ? options : {};

  const snrVoiceMediaDevices = snrVoiceIsObject(opts.mediaDevices)
    ? opts.mediaDevices
    : (typeof navigator !== 'undefined' && snrVoiceIsObject(navigator.mediaDevices)
      ? navigator.mediaDevices : null);
  const snrVoicePeerFactory = typeof opts.peerFactory === 'function' ? opts.peerFactory : null;
  const snrVoiceAudioContextFactory = typeof opts.audioContextFactory === 'function'
    ? opts.audioContextFactory : null;
  const snrVoiceAudioElementFactory = typeof opts.audioElementFactory === 'function'
    ? opts.audioElementFactory : null;
  const snrVoiceSetInterval = typeof opts.setIntervalFn === 'function'
    ? opts.setIntervalFn
    : (typeof setInterval === 'function' ? setInterval : null);
  const snrVoiceClearInterval = typeof opts.clearIntervalFn === 'function'
    ? opts.clearIntervalFn
    : (typeof clearInterval === 'function' ? clearInterval : null);
  const snrVoiceNow = typeof opts.nowFn === 'function' ? opts.nowFn : () => Date.now();
  const snrVoiceLevelIntervalMs = Number.isFinite(Number(opts.levelIntervalMs)) && Number(opts.levelIntervalMs) > 0
    ? Number(opts.levelIntervalMs) : snrVoiceDefaultLevelIntervalMs;
  const snrVoiceSpeakingHoldMs = Number.isFinite(Number(opts.speakingHoldMs)) && Number(opts.speakingHoldMs) >= 0
    ? Number(opts.speakingHoldMs) : snrVoiceDefaultSpeakingHoldMs;

  let snrVoiceStorage = snrVoiceIsObject(opts.storage) ? opts.storage : null;
  if (!snrVoiceStorage) {
    try {
      if (typeof localStorage !== 'undefined') snrVoiceStorage = localStorage;
    } catch (e) { snrVoiceStorage = null; }
  }

  // --- persistierte Einstellungen laden (kein Mikrofon-Zugriff!) ---
  let snrVoiceDeviceId = 'default';
  let snrVoiceVolume = 1;
  let snrVoicePushToTalk = false;
  (function snrVoiceLoadSettings() {
    if (!snrVoiceStorage) return;
    try {
      let raw = null;
      if (typeof snrVoiceStorage.getItem === 'function') raw = snrVoiceStorage.getItem(VOICE_STORAGE_KEY);
      else if (typeof snrVoiceStorage.get === 'function') raw = snrVoiceStorage.get(VOICE_STORAGE_KEY);
      if (typeof raw !== 'string' || !raw) return;
      const data = JSON.parse(raw);
      if (!snrVoiceIsObject(data)) return;
      const id = snrVoiceSanitizeDeviceId(data.deviceId);
      if (id) snrVoiceDeviceId = id;
      const vol = snrVoiceClampVolume(data.volume);
      if (vol !== null) snrVoiceVolume = vol;
      if (typeof data.pushToTalk === 'boolean') snrVoicePushToTalk = data.pushToTalk;
    } catch (e) { /* kaputte Daten -> Defaults */ }
  })();

  function snrVoiceSaveSettings() {
    if (!snrVoiceStorage) return;
    try {
      const raw = JSON.stringify({
        deviceId: snrVoiceDeviceId,
        volume: snrVoiceVolume,
        pushToTalk: snrVoicePushToTalk
      });
      if (typeof snrVoiceStorage.setItem === 'function') snrVoiceStorage.setItem(VOICE_STORAGE_KEY, raw);
      else if (typeof snrVoiceStorage.set === 'function') snrVoiceStorage.set(VOICE_STORAGE_KEY, raw);
    } catch (e) { /* z. B. privater Modus: Auswahl gilt dann nur fuer die Sitzung */ }
  }

  // --- Laufzeit-State ---
  let snrVoicePhase = 'off'; // 'off' | 'requesting' | 'active' | 'error'
  let snrVoiceMuted = false;
  let snrVoiceTalking = false; // Push-to-Talk-Taste gedrueckt
  let snrVoiceError = null;
  let snrVoiceLocalStream = null;
  let snrVoiceRemoteStream = null;
  let snrVoiceSpeaking = false;
  let snrVoiceRemoteSpeaking = false;
  let snrVoiceLevel = 0;
  let snrVoiceRemoteLevel = 0;
  let snrVoiceEnablePromise = null;
  // V13.1 Generation-Guard: disable() während 'requesting' entwertet den
  // laufenden enable()/testMicrophone()-Versuch. Ohne Guard schaltete
  // das spät auflösende getUserMedia das Mikrofon wieder an, obwohl der
  // Spieler Voice schon ausgeschaltet hatte.
  let snrVoiceGeneration = 0;
  let snrVoiceTestStream = null;
  let snrVoiceAudioCtx = null;
  let snrVoiceRemoteElement = snrVoiceIsObject(opts.remoteAudioElement) ? opts.remoteAudioElement : null;
  let snrVoiceRemoteGain = null;
  let snrVoiceOwnPeer = null;
  const snrVoiceCalls = new Set(); // PeerJS-MediaConnections
  const snrVoicePeerConnections = new Set(); // attachToPeer()-Verbindungen
  const snrVoiceMeters = new Map(); // 'local' | 'test' | 'remote' -> Meter
  let snrVoiceLastSnapshotJson = '';

  function snrVoiceIsSending() {
    return snrVoicePhase === 'active' && !!snrVoiceLocalStream &&
      !snrVoiceMuted && (!snrVoicePushToTalk || snrVoiceTalking);
  }

  function snrVoiceDerivedState() {
    if (snrVoicePhase === 'active') return snrVoiceIsSending() ? 'on' : 'muted';
    return snrVoicePhase; // 'off' | 'requesting' | 'error'
  }

  function getState() {
    return {
      state: snrVoiceDerivedState(),
      muted: snrVoiceMuted,
      pushToTalk: snrVoicePushToTalk,
      talking: snrVoiceTalking,
      speaking: snrVoiceSpeaking,
      remoteSpeaking: snrVoiceRemoteSpeaking,
      volume: snrVoiceVolume,
      deviceId: snrVoiceDeviceId,
      error: snrVoiceError,
      // Zusatzfelder fuer die UI:
      sending: snrVoiceIsSending(),
      level: snrVoiceLevel,
      remoteLevel: snrVoiceRemoteLevel,
      hasRemoteStream: !!snrVoiceRemoteStream
    };
  }

  function snrVoiceEmitState(force) {
    const snapshot = getState();
    let json = '';
    try { json = JSON.stringify(snapshot); } catch (e) { json = ''; }
    if (!force && json && json === snrVoiceLastSnapshotJson) return snapshot;
    snrVoiceLastSnapshotJson = json;
    snrVoiceSafeCall(opts.onState, snapshot);
    return snapshot;
  }

  function snrVoiceSetError(message) {
    snrVoiceError = message || null;
    if (snrVoiceError) snrVoiceSafeCall(opts.onError, snrVoiceError);
  }

  // Track.enabled an Mute/PTT angleichen + State ableiten.
  function snrVoiceApplySending() {
    const sending = snrVoiceIsSending();
    for (const track of snrVoiceStreamTracks(snrVoiceLocalStream)) {
      try { track.enabled = sending; } catch (e) { /* egal */ }
    }
    if (!sending && snrVoiceSpeaking) snrVoiceSpeaking = false;
    return snrVoiceEmitState(false);
  }

  // --- AudioContext / Pegel-Meter / Speaking-Erkennung ---

  function snrVoiceGetAudioContext() {
    if (snrVoiceAudioCtx) {
      try {
        if ((snrVoiceAudioCtx.state === 'suspended' || snrVoiceAudioCtx.state === 'interrupted') &&
            typeof snrVoiceAudioCtx.resume === 'function') {
          const p = snrVoiceAudioCtx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (e) { /* egal */ }
      return snrVoiceAudioCtx;
    }
    try {
      if (snrVoiceAudioContextFactory) snrVoiceAudioCtx = snrVoiceAudioContextFactory();
      else if (typeof AudioContext !== 'undefined') snrVoiceAudioCtx = new AudioContext();
      else if (typeof webkitAudioContext !== 'undefined') snrVoiceAudioCtx = new webkitAudioContext();
    } catch (e) { snrVoiceAudioCtx = null; }
    if (snrVoiceAudioCtx && (snrVoiceAudioCtx.state === 'suspended' ||
        snrVoiceAudioCtx.state === 'interrupted') &&
        typeof snrVoiceAudioCtx.resume === 'function') {
      try { const p = snrVoiceAudioCtx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    }
    return snrVoiceIsObject(snrVoiceAudioCtx) ? snrVoiceAudioCtx : null;
  }

  function snrVoiceStopMeter(kind) {
    const meter = snrVoiceMeters.get(kind);
    if (!meter) return;
    snrVoiceMeters.delete(kind);
    if (meter.timer !== null && snrVoiceClearInterval) {
      try { snrVoiceClearInterval(meter.timer); } catch (e) { /* egal */ }
    }
    try { if (meter.source && meter.source.disconnect) meter.source.disconnect(); } catch (e) { /* egal */ }
    try { if (meter.analyser && meter.analyser.disconnect) meter.analyser.disconnect(); } catch (e) { /* egal */ }
    if (kind === 'remote') {
      snrVoiceRemoteSpeaking = false;
      snrVoiceRemoteLevel = 0;
      snrVoiceRemoteGain = null;
    }
    if (kind === 'local') {
      snrVoiceSpeaking = false;
      snrVoiceLevel = 0;
      snrVoiceSafeCall(opts.onLevel, 0, 'local'); // Balken nicht einfrieren
    }
  }

  // Ein Poll-Schritt eines Meters: Pegel messen, Speaking mit Haltezeit.
  function snrVoicePollMeter(meter) {
    let level = 0;
    try {
      const size = Number(meter.analyser.fftSize) > 0 ? Number(meter.analyser.fftSize) : 2048;
      if (!meter.buffer || meter.buffer.length !== size) meter.buffer = new Uint8Array(size);
      if (typeof meter.analyser.getByteTimeDomainData === 'function') {
        meter.analyser.getByteTimeDomainData(meter.buffer);
        level = snrVoiceLevelFromByteSamples(meter.buffer);
      } else if (typeof meter.analyser.getFloatTimeDomainData === 'function') {
        const buf = new Float32Array(size);
        meter.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        level = Math.min(1, Math.sqrt(sum / buf.length) * 2.5);
      }
    } catch (e) { level = 0; }

    const now = snrVoiceNow();
    if (level >= VOICE_SPEAKING_THRESHOLD) meter.lastAboveAt = now;
    const speakingNow = now - meter.lastAboveAt <= snrVoiceSpeakingHoldMs;

    if (meter.kind === 'remote') {
      snrVoiceRemoteLevel = level;
      snrVoiceRemoteSpeaking = speakingNow;
    } else {
      snrVoiceLevel = level;
      // Lokales "spricht" nur, wenn wirklich gesendet wird (nicht muted/PTT aus)
      // bzw. beim reinen Mikrofon-Test, damit die Anzeige dort reagiert.
      snrVoiceSpeaking = speakingNow && (meter.kind === 'test' || snrVoiceIsSending());
      snrVoiceSafeCall(opts.onLevel, level, meter.kind);
    }
    snrVoiceEmitState(false);
    return level;
  }

  function snrVoiceStartMeter(kind, stream, withGainPlayback) {
    snrVoiceStopMeter(kind);
    if (!snrVoiceIsObject(stream)) return false;
    const ctx = snrVoiceGetAudioContext();
    if (!ctx || typeof ctx.createMediaStreamSource !== 'function' ||
        typeof ctx.createAnalyser !== 'function') return false;
    try {
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      try { analyser.fftSize = 2048; } catch (e) { /* egal */ }
      if (source && typeof source.connect === 'function') source.connect(analyser);
      if (withGainPlayback && typeof ctx.createGain === 'function' && ctx.destination) {
        // Nur wenn kein Audio-Element spielt: Wiedergabe ueber Gain-Node,
        // damit setVolume() auch dann wirkt.
        const gain = ctx.createGain();
        try { gain.gain.value = snrVoiceVolume; } catch (e) { /* egal */ }
        if (source && typeof source.connect === 'function') source.connect(gain);
        if (gain && typeof gain.connect === 'function') gain.connect(ctx.destination);
        snrVoiceRemoteGain = gain;
      }
      const meter = {
        kind, stream, source, analyser,
        buffer: null, timer: null, lastAboveAt: -Infinity
      };
      snrVoiceMeters.set(kind, meter);
      if (snrVoiceSetInterval) {
        meter.timer = snrVoiceSetInterval(() => snrVoicePollMeter(meter), snrVoiceLevelIntervalMs);
        // In Node soll ein Meter den Prozess nicht am Leben halten.
        try { if (meter.timer && typeof meter.timer.unref === 'function') meter.timer.unref(); } catch (e) { /* egal */ }
      }
      snrVoicePollMeter(meter);
      return true;
    } catch (e) {
      return false;
    }
  }

  // Manuell einen Pegel-Schritt ausloesen (z. B. aus requestAnimationFrame
  // oder in Tests). Gibt den lokalen Pegel zurueck.
  function pollLevel() {
    let level = snrVoiceLevel;
    for (const meter of Array.from(snrVoiceMeters.values())) {
      const l = snrVoicePollMeter(meter);
      if (meter.kind !== 'remote') level = l;
    }
    return level;
  }

  // Pegelanzeige starten. Ohne Argument auf dem aktiven Mikrofon-Stream,
  // mit Argument auf einem beliebigen Stream (z. B. Test-Stream).
  // enable() startet das lokale Meter bereits automatisch.
  function startLevelMeter(stream) {
    const target = snrVoiceIsObject(stream) ? stream : snrVoiceLocalStream;
    if (!target) return false;
    const kind = target === snrVoiceLocalStream ? 'local' : 'test';
    return snrVoiceStartMeter(kind, target, false);
  }

  // Stoppt Pegel-/Speaking-Meter (lokal + Test). Das Mikrofon selbst bleibt
  // an; speaking wird dann nicht mehr aktualisiert.
  function stopLevelMeter() {
    snrVoiceStopMeter('local');
    snrVoiceStopMeter('test');
    snrVoiceEmitState(false);
  }

  // --- Remote-Stream: Wiedergabe + Speaking ---

  function snrVoiceEnsureRemoteElement() {
    if (snrVoiceRemoteElement) return snrVoiceRemoteElement;
    try {
      if (snrVoiceAudioElementFactory) snrVoiceRemoteElement = snrVoiceAudioElementFactory();
      else if (typeof Audio !== 'undefined' && typeof document !== 'undefined') {
        snrVoiceRemoteElement = new Audio();
      }
    } catch (e) { snrVoiceRemoteElement = null; }
    return snrVoiceIsObject(snrVoiceRemoteElement) ? snrVoiceRemoteElement : null;
  }

  function snrVoiceApplyVolume() {
    if (snrVoiceRemoteElement) {
      try { snrVoiceRemoteElement.volume = snrVoiceVolume; } catch (e) { /* egal */ }
    }
    if (snrVoiceRemoteGain) {
      try { snrVoiceRemoteGain.gain.value = snrVoiceVolume; } catch (e) { /* egal */ }
    }
  }

  function snrVoiceHandleRemoteStream(stream) {
    snrVoiceRemoteStream = snrVoiceIsObject(stream) ? stream : null;
    if (!snrVoiceRemoteStream) {
      snrVoiceStopMeter('remote');
      if (snrVoiceRemoteElement) {
        try { snrVoiceRemoteElement.srcObject = null; } catch (e) { /* egal */ }
        try { if (snrVoiceRemoteElement.pause) snrVoiceRemoteElement.pause(); } catch (e) { /* egal */ }
      }
      snrVoiceSafeCall(opts.onRemoteStream, null);
      snrVoiceEmitState(false);
      return;
    }
    const element = snrVoiceEnsureRemoteElement();
    if (element) {
      try {
        element.autoplay = true;
        element.playsInline = true;
        element.srcObject = snrVoiceRemoteStream;
      } catch (e) { /* egal */ }
      snrVoiceApplyVolume();
      try {
        if (typeof element.play === 'function') {
          const p = element.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (e) { /* Autoplay erst nach Geste; UI kann erneut play() rufen */ }
    }
    // Speaking-Erkennung fuer den Mitspieler; Gain-Wiedergabe nur ohne Element.
    snrVoiceStartMeter('remote', snrVoiceRemoteStream, !element);
    snrVoiceSafeCall(opts.onRemoteStream, snrVoiceRemoteStream);
    snrVoiceEmitState(false);
  }

  // --- Verbindungen (PeerJS-MediaConnection + RTCPeerConnection) ---

  function snrVoiceAttachStreamToPc(pc, stream) {
    if (!snrVoiceIsObject(pc) || !snrVoiceIsObject(stream)) return false;
    const tracks = snrVoiceStreamTracks(stream);
    if (!tracks.length) return false;
    let ok = false;
    for (const track of tracks) {
      try {
        let replaced = false;
        if (typeof pc.getSenders === 'function') {
          const senders = pc.getSenders() || [];
          const sender = senders.find((s) => s && s.track && s.track.kind === track.kind) ||
            senders.find((s) => s && !s.track);
          if (sender && typeof sender.replaceTrack === 'function') {
            const p = sender.replaceTrack(track);
            if (p && typeof p.catch === 'function') p.catch(() => {});
            replaced = true;
            ok = true;
          }
        }
        if (!replaced && typeof pc.addTrack === 'function') {
          pc.addTrack(track, stream);
          ok = true;
        }
      } catch (e) { /* einzelne Tracks duerfen scheitern */ }
    }
    return ok;
  }

  function snrVoiceRefreshConnectionTracks() {
    if (!snrVoiceLocalStream) return;
    for (const pc of snrVoicePeerConnections) snrVoiceAttachStreamToPc(pc, snrVoiceLocalStream);
    for (const call of snrVoiceCalls) {
      if (snrVoiceIsObject(call) && snrVoiceIsObject(call.peerConnection)) {
        snrVoiceAttachStreamToPc(call.peerConnection, snrVoiceLocalStream);
      }
    }
  }

  function snrVoiceCloseCalls(except) {
    for (const call of Array.from(snrVoiceCalls)) {
      if (call === except) continue;
      snrVoiceCalls.delete(call);
      try { if (call && typeof call.close === 'function') call.close(); } catch (e) { /* egal */ }
    }
  }

  function snrVoiceRegisterCall(call) {
    if (!snrVoiceIsObject(call) || typeof call.on !== 'function') return false;
    if (snrVoiceCalls.has(call)) return true;
    snrVoiceCalls.add(call);
    try {
      call.on('stream', (remoteStream) => {
        if (snrVoiceCalls.has(call)) snrVoiceHandleRemoteStream(remoteStream);
      });
      call.on('close', () => {
        snrVoiceCalls.delete(call);
        if (snrVoiceCalls.size === 0 && snrVoiceRemoteStream) snrVoiceHandleRemoteStream(null);
        snrVoiceEmitState(false);
      });
      call.on('error', (err) => {
        snrVoiceSetError(snrVoiceErrorText(err));
        snrVoiceEmitState(false);
      });
    } catch (e) {
      snrVoiceCalls.delete(call);
      return false;
    }
    return true;
  }

  // Eigenen (Voice-)RTCPeerConnection anhaengen: lokale Tracks werden
  // hinzugefuegt (oder beim Geraetewechsel per replaceTrack getauscht),
  // Remote-Tracks kommen ueber 'track' herein. Achtung: disable() schliesst
  // diese Verbindung (pc.close()) - also keine Verbindung uebergeben, die
  // noch fuer den Spieldaten-Kanal gebraucht wird. Darf vor enable()
  // aufgerufen werden; Tracks folgen dann beim Aktivieren.
  function attachToPeer(peerConnection) {
    if (!snrVoiceIsObject(peerConnection) ||
        (typeof peerConnection.addTrack !== 'function' &&
         typeof peerConnection.addEventListener !== 'function')) return false;
    if (!snrVoicePeerConnections.has(peerConnection)) {
      snrVoicePeerConnections.add(peerConnection);
      const snrVoiceOnTrack = (event) => {
        let stream = null;
        if (event && Array.isArray(event.streams) && event.streams[0]) stream = event.streams[0];
        else if (event && event.track && typeof MediaStream !== 'undefined') {
          try { stream = new MediaStream([event.track]); } catch (e) { stream = null; }
        }
        if (stream) snrVoiceHandleRemoteStream(stream);
      };
      try {
        if (typeof peerConnection.addEventListener === 'function') {
          peerConnection.addEventListener('track', snrVoiceOnTrack);
        } else {
          peerConnection.ontrack = snrVoiceOnTrack;
        }
      } catch (e) { /* egal */ }
    }
    if (snrVoiceLocalStream) snrVoiceAttachStreamToPc(peerConnection, snrVoiceLocalStream);
    return true;
  }

  // Ausgehender PeerJS-Call. Vorher enable() aufrufen (Einwilligung!).
  // peer darf null sein, wenn eine peerFactory uebergeben wurde.
  // Gibt die MediaConnection zurueck oder null bei Fehler.
  function callPeer(peer, remoteId) {
    const id = snrVoiceSanitizeDeviceId(remoteId);
    if (!id) {
      snrVoiceSetError('Ungültige Spieler-ID für den Voice-Anruf.');
      snrVoiceEmitState(false);
      return null;
    }
    if (!snrVoiceLocalStream || snrVoicePhase !== 'active') {
      snrVoiceSetError('Voice ist noch nicht eingeschaltet. Bitte zuerst das Mikrofon aktivieren.');
      snrVoiceEmitState(false);
      return null;
    }
    let actualPeer = snrVoiceIsObject(peer) ? peer : snrVoiceOwnPeer;
    if (!actualPeer && snrVoicePeerFactory) {
      try { actualPeer = snrVoicePeerFactory(); } catch (e) { actualPeer = null; }
      if (snrVoiceIsObject(actualPeer)) snrVoiceOwnPeer = actualPeer;
    }
    if (!actualPeer || typeof actualPeer.call !== 'function') {
      snrVoiceSetError('Keine Verbindung zum Mitspieler möglich (Peer fehlt).');
      snrVoiceEmitState(false);
      return null;
    }
    try {
      const call = actualPeer.call(id, snrVoiceLocalStream);
      if (!snrVoiceIsObject(call)) throw new Error('Anruf konnte nicht aufgebaut werden.');
      snrVoiceCloseCalls(call); // 1-gegen-1: alter Call wird ersetzt
      if (!snrVoiceRegisterCall(call)) throw new Error('Anruf konnte nicht aufgebaut werden.');
      snrVoiceSetError(null);
      snrVoiceEmitState(false);
      return call;
    } catch (err) {
      snrVoiceSetError(snrVoiceErrorText(err));
      snrVoiceEmitState(false);
      return null;
    }
  }

  // Eingehenden PeerJS-Call beantworten. Ohne aktives Mikrofon wird
  // nur-hoerend geantwortet (answer() ohne Stream), damit der Anruf nicht
  // verloren geht; mit enable() vorher sendet man auch selbst.
  function answerCall(call) {
    if (!snrVoiceIsObject(call) || typeof call.answer !== 'function') return false;
    if (snrVoiceCalls.has(call)) return true;
    snrVoiceCloseCalls(call);
    if (!snrVoiceRegisterCall(call)) return false;
    try {
      if (snrVoiceLocalStream && snrVoicePhase === 'active') call.answer(snrVoiceLocalStream);
      else call.answer();
    } catch (err) {
      snrVoiceCalls.delete(call);
      snrVoiceSetError(snrVoiceErrorText(err));
      snrVoiceEmitState(false);
      return false;
    }
    snrVoiceSetError(null);
    snrVoiceEmitState(false);
    return true;
  }

  // --- Mikrofon aktivieren / deaktivieren ---

  function snrVoiceConstraints(deviceId) {
    const audio = { echoCancellation: true, noiseSuppression: true };
    if (deviceId && deviceId !== 'default') audio.deviceId = { exact: deviceId };
    return { audio, video: false };
  }

  async function snrVoiceAcquireStream(deviceId, updateSelection) {
    // Wirft bewusst an den Aufrufer, der in State/Error uebersetzt.
    try {
      return await snrVoiceMediaDevices.getUserMedia(snrVoiceConstraints(deviceId));
    } catch (err) {
      // Gewaehltes Geraet verschwunden -> einmal mit Standardgeraet erneut.
      if (deviceId && deviceId !== 'default' && snrVoiceIsDeviceGoneError(err)) {
        if (updateSelection) {
          snrVoiceDeviceId = 'default';
          snrVoiceSaveSettings();
        }
        return snrVoiceMediaDevices.getUserMedia(snrVoiceConstraints('default'));
      }
      throw err;
    }
  }

  function snrVoiceStopTestStream() {
    snrVoiceStopMeter('test');
    if (snrVoiceTestStream) {
      snrVoiceStopStream(snrVoiceTestStream);
      snrVoiceTestStream = null;
    }
  }

  // Mikrofon einschalten. ERST hier wird getUserMedia aufgerufen
  // (Einwilligung per Antippen in der UI). enable({deviceId}) waehlt
  // zugleich dieses Mikrofon (wird gespeichert). Gibt Promise<boolean>.
  function enable(enableOptions) {
    const wanted = snrVoiceIsObject(enableOptions)
      ? snrVoiceSanitizeDeviceId(enableOptions.deviceId) : null;
    if (wanted) {
      snrVoiceDeviceId = wanted;
      snrVoiceSaveSettings();
    }
    if (snrVoicePhase === 'active' && snrVoiceLocalStream) {
      // Schon an: nur bei ausdruecklich anderem Geraet neu starten (Wechsel).
      const activeId = snrVoiceLocalStream.__snrVoiceDeviceId || 'default';
      if (!wanted || wanted === activeId) {
        snrVoiceEmitState(false);
        return Promise.resolve(true);
      }
      snrVoiceStopMeter('local');
      snrVoiceStopStream(snrVoiceLocalStream);
      snrVoiceLocalStream = null;
      snrVoicePhase = 'off';
    }
    if (snrVoiceEnablePromise) return snrVoiceEnablePromise;

    const generation = ++snrVoiceGeneration;
    snrVoiceEnablePromise = (async () => {
      snrVoiceStopTestStream();
      if (!snrVoiceMediaDevices || typeof snrVoiceMediaDevices.getUserMedia !== 'function') {
        snrVoicePhase = 'error';
        snrVoiceSetError('Dieses Gerät bzw. dieser Browser unterstützt kein Mikrofon (getUserMedia fehlt). Auf dem iPhone hilft HTTPS und die App vom Home-Bildschirm.');
        snrVoiceEmitState(false);
        return false;
      }
      snrVoicePhase = 'requesting';
      snrVoiceSetError(null);
      snrVoiceEmitState(false);
      try {
        const stream = await snrVoiceAcquireStream(snrVoiceDeviceId, true);
        if (generation !== snrVoiceGeneration) {
          // disable() kam dazwischen: Stream sofort freigeben, State
          // bleibt 'off', kein Fehler, kein Meter, keine Tracks senden.
          snrVoiceStopStream(stream);
          return false;
        }
        if (!snrVoiceIsObject(stream) || !snrVoiceStreamTracks(stream).length) {
          snrVoiceStopStream(stream);
          throw new Error('Kein Mikrofon-Track erhalten.');
        }
        try { stream.__snrVoiceDeviceId = snrVoiceDeviceId; } catch (e) { /* egal */ }
        snrVoiceLocalStream = stream;
        snrVoicePhase = 'active';
        snrVoiceSetError(null);
        snrVoiceApplySending();
        snrVoiceStartMeter('local', stream, false);
        snrVoiceRefreshConnectionTracks();
        snrVoiceEmitState(true);
        return true;
      } catch (err) {
        if (generation !== snrVoiceGeneration) return false; // disable() war schneller
        snrVoiceLocalStream = null;
        snrVoicePhase = 'error';
        snrVoiceSpeaking = false;
        snrVoiceSetError(snrVoiceErrorText(err));
        snrVoiceEmitState(false);
        return false;
      } finally {
        // Nur den eigenen Versuch aufräumen; ein neuerer enable() nach
        // disable() darf nicht von diesem finally gelöscht werden.
        if (generation === snrVoiceGeneration) snrVoiceEnablePromise = null;
      }
    })();
    return snrVoiceEnablePromise;
  }

  // Alles aus: Tracks stoppen, Calls + angehaengte PeerConnections
  // schliessen, Meter stoppen, State 'off'. Auswahl/Lautstaerke/PTT-
  // Einstellung bleiben gespeichert; Mute wird zurueckgesetzt.
  function disable() {
    snrVoiceGeneration++; // laufendes enable()/testMicrophone() entwerten
    snrVoiceEnablePromise = null;
    snrVoiceStopTestStream();
    snrVoiceStopMeter('local');
    snrVoiceStopMeter('remote');
    snrVoiceCloseCalls(null);
    for (const pc of Array.from(snrVoicePeerConnections)) {
      try { if (pc && typeof pc.close === 'function') pc.close(); } catch (e) { /* egal */ }
    }
    snrVoicePeerConnections.clear();
    if (snrVoiceOwnPeer) {
      try {
        if (typeof snrVoiceOwnPeer.destroy === 'function') snrVoiceOwnPeer.destroy();
        else if (typeof snrVoiceOwnPeer.disconnect === 'function') snrVoiceOwnPeer.disconnect();
      } catch (e) { /* egal */ }
      snrVoiceOwnPeer = null;
    }
    snrVoiceStopStream(snrVoiceLocalStream);
    snrVoiceLocalStream = null;
    if (snrVoiceRemoteStream) snrVoiceHandleRemoteStream(null);
    snrVoicePhase = 'off';
    snrVoiceMuted = false;
    snrVoiceTalking = false;
    snrVoiceSpeaking = false;
    snrVoiceRemoteSpeaking = false;
    snrVoiceLevel = 0;
    snrVoiceRemoteLevel = 0;
    snrVoiceSetError(null);
    return snrVoiceEmitState(true);
  }

  // --- Mute / Push-to-Talk / Lautstaerke ---

  function setMuted(muted) {
    snrVoiceMuted = !!muted;
    return snrVoiceApplySending();
  }

  function toggleMute() {
    return setMuted(!snrVoiceMuted);
  }

  // Push-to-Talk an/aus (wird gespeichert). An = nur senden, solange
  // setTalking(true) gehalten wird; aus = senden, wenn nicht stumm.
  function setPushToTalk(enabled) {
    snrVoicePushToTalk = !!enabled;
    if (!snrVoicePushToTalk) snrVoiceTalking = false;
    snrVoiceSaveSettings();
    return snrVoiceApplySending();
  }

  // PTT-Taste gedrueckt/losgelassen (Bindung macht die UI in main.js).
  function setTalking(pressed) {
    snrVoiceTalking = !!pressed;
    return snrVoiceApplySending();
  }

  // Remote-Lautstaerke 0..1 (geklemmt, gespeichert, wirkt sofort auf
  // Audio-Element bzw. Gain-Node). Ungueltige Werte lassen sie unveraendert.
  function setVolume(volume) {
    const clamped = snrVoiceClampVolume(volume);
    if (clamped !== null) {
      snrVoiceVolume = clamped;
      snrVoiceSaveSettings();
      snrVoiceApplyVolume();
    }
    snrVoiceEmitState(false);
    return snrVoiceVolume;
  }

  // --- Mikrofon-Liste / Auswahl / Test ---

  // Alle Mikrofone auflisten: [{deviceId, label, isDefault, needsPermission}].
  // Ohne Erlaubnis sind Labels leer -> Platzhalter "Mikrofon 1..n" mit
  // needsPermission:true (besonders iOS). Ist das gespeicherte Geraet
  // verschwunden, faellt die Auswahl auf 'default' zurueck (gespeichert) -
  // aber nur, wenn die Liste echte deviceIds enthaelt, damit eine Liste vor
  // der Erlaubnis die Auswahl nicht loescht.
  async function listMicrophones() {
    const fallback = [{
      deviceId: 'default', label: 'Standardmikrofon',
      isDefault: true, needsPermission: true
    }];
    if (!snrVoiceMediaDevices || typeof snrVoiceMediaDevices.enumerateDevices !== 'function') {
      return fallback;
    }
    let devices;
    try {
      devices = await snrVoiceMediaDevices.enumerateDevices();
    } catch (e) {
      return fallback;
    }
    if (!Array.isArray(devices)) return fallback;
    const inputs = devices.filter((d) => snrVoiceIsObject(d) && d.kind === 'audioinput');
    if (!inputs.length) return fallback;

    // V13.3: ohne Erlaubnis (keine Labels/IDs) nur ein ehrlicher Eintrag
    // statt n Fake-Mikrofonen mit derselben deviceId.
    if (!inputs.some((d) => typeof d.label === 'string' && d.label.trim())) {
      return [{ deviceId: 'default', label: 'Standardmikrofon (Erlaubnis nötig)',
        isDefault: true, needsPermission: true }];
    }
    const hasDefaultEntry = inputs.some((d) => snrVoiceSanitizeDeviceId(d.deviceId) === 'default');
    const list = inputs.map((d, i) => {
      const rawId = snrVoiceSanitizeDeviceId(d.deviceId);
      const label = typeof d.label === 'string' ? d.label.trim() : '';
      return {
        deviceId: rawId || 'default',
        label: label || ('Mikrofon ' + (i + 1)),
        isDefault: rawId === 'default' || (!hasDefaultEntry && i === 0),
        needsPermission: !label
      };
    });

    const realIds = inputs.map((d) => snrVoiceSanitizeDeviceId(d.deviceId)).filter(Boolean);
    if (snrVoiceDeviceId !== 'default' && realIds.length &&
        !realIds.includes(snrVoiceDeviceId)) {
      snrVoiceDeviceId = 'default';
      snrVoiceSaveSettings();
      snrVoiceEmitState(false);
    }
    return list;
  }

  // Mikrofon auswaehlen (gespeichert). null/''/'default' = Standardgeraet.
  // Ungueltige Werte (kein String, >256 Zeichen) lassen die Auswahl stehen.
  // Laeuft Voice schon, wird live aufs neue Geraet gewechselt (auf iOS nur
  // begrenzt moeglich; bei Fehlschlag greift der Standard-Fallback).
  // Gibt die gespeicherte deviceId zurueck.
  function selectMicrophone(deviceId) {
    let next;
    if (deviceId === null || deviceId === undefined || deviceId === '') next = 'default';
    else {
      next = snrVoiceSanitizeDeviceId(deviceId);
      if (!next) return snrVoiceDeviceId;
    }
    const changed = next !== snrVoiceDeviceId;
    snrVoiceDeviceId = next;
    snrVoiceSaveSettings();
    snrVoiceEmitState(false);
    if (changed && snrVoicePhase === 'active' && snrVoiceLocalStream) {
      // Live-Wechsel anstossen, ohne den Aufrufer zu blockieren.
      enable({ deviceId: next });
    }
    return snrVoiceDeviceId;
  }

  function getSelectedMicrophone() {
    return snrVoiceDeviceId;
  }

  // Mikrofon testen, OHNE Voice zu aktivieren: fordert (nach Antippen) das
  // Mikrofon an, meldet den Pegel ueber onLevel(level,'test') und gibt
  // {ok, error, stream, stop()} zurueck. stop() beendet den Test und gibt
  // das Mikrofon wieder frei. Laeuft Voice schon, wird der aktive Stream
  // gemessen (stop() schaltet dann nichts ab). State bleibt unveraendert.
  async function testMicrophone(deviceId) {
    const noop = () => {};
    if (snrVoicePhase === 'active' && snrVoiceLocalStream) {
      snrVoiceStartMeter('local', snrVoiceLocalStream, false);
      return { ok: true, error: null, stream: snrVoiceLocalStream, alreadyActive: true, stop: noop };
    }
    if (snrVoicePhase === 'requesting') {
      return { ok: false, error: 'Mikrofon wird gerade angefordert.', stream: null, stop: noop };
    }
    if (!snrVoiceMediaDevices || typeof snrVoiceMediaDevices.getUserMedia !== 'function') {
      return {
        ok: false,
        error: 'Dieses Gerät bzw. dieser Browser unterstützt kein Mikrofon (getUserMedia fehlt).',
        stream: null, stop: noop
      };
    }
    const wanted = snrVoiceSanitizeDeviceId(deviceId) || snrVoiceDeviceId;
    snrVoiceStopTestStream();
    const generation = snrVoiceGeneration;
    try {
      const stream = await snrVoiceAcquireStream(wanted, wanted === snrVoiceDeviceId);
      if (generation !== snrVoiceGeneration) {
        snrVoiceStopStream(stream); // disable() während des Tests
        return { ok: false, error: 'Mikrofon-Test abgebrochen.', stream: null, stop: noop };
      }
      if (!snrVoiceIsObject(stream) || !snrVoiceStreamTracks(stream).length) {
        snrVoiceStopStream(stream);
        return { ok: false, error: 'Kein Mikrofon-Track erhalten.', stream: null, stop: noop };
      }
      snrVoiceTestStream = stream;
      snrVoiceStartMeter('test', stream, false);
      return {
        ok: true, error: null, stream, alreadyActive: false,
        stop: () => { if (snrVoiceTestStream === stream) snrVoiceStopTestStream(); }
      };
    } catch (err) {
      return { ok: false, error: snrVoiceErrorText(err), stream: null, stop: noop };
    }
  }

  function stopTestMicrophone() {
    snrVoiceStopTestStream();
  }

  return {
    enable,
    disable,
    setMuted,
    toggleMute,
    setPushToTalk,
    setTalking,
    setVolume,
    attachToPeer,
    callPeer,
    answerCall,
    startLevelMeter,
    stopLevelMeter,
    pollLevel,
    testMicrophone,
    stopTestMicrophone,
    listMicrophones,
    selectMicrophone,
    getSelectedMicrophone,
    getState,
    getLocalStream: () => snrVoiceLocalStream,
    getRemoteStream: () => snrVoiceRemoteStream
  };
}
