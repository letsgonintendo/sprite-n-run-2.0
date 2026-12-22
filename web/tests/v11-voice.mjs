// V11 Teil H: Voice-Chat-Modul (src/voice.js) Tests.
// Run: node tests/v11-voice.mjs
//
// Alles mit Fakes: Fake-MediaDevices/Tracks/Stream, Fake-Peer (PeerJS-
// MediaConnection), Fake-RTCPeerConnection, Fake-Analyser/AudioContext,
// Fake-Timer + Fake-Uhr, Fake-Storage, Fake-Audio-Element.
// Kein echtes Mikrofon, kein Netz.
import {
  createVoiceChat,
  VOICE_PRIVACY_HINT,
  VOICE_IOS_HINT,
  VOICE_STORAGE_KEY,
  VOICE_SPEAKING_THRESHOLD
} from '../src/voice.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const flush = () => new Promise((r) => setTimeout(r, 0));

// --- Fakes -----------------------------------------------------------------

class FakeTrack {
  constructor(kind = 'audio') {
    this.kind = kind;
    this.enabled = true;
    this.stopped = false;
  }
  stop() { this.stopped = true; }
}

class FakeStream {
  constructor() { this.tracks = [new FakeTrack('audio')]; }
  getAudioTracks() { return this.tracks.filter((t) => t.kind === 'audio'); }
  getTracks() { return this.tracks.slice(); }
}

class FakeMediaDevices {
  constructor() {
    this.gumCalls = [];
    this.enumerateCalls = 0;
    this.devices = [];
    this.gumImpl = null; // (constraints) => Promise<stream>, sonst Standard
    this.streams = [];
  }
  async getUserMedia(constraints) {
    this.gumCalls.push(constraints);
    if (this.gumImpl) return this.gumImpl(constraints);
    const stream = new FakeStream();
    this.streams.push(stream);
    return stream;
  }
  async enumerateDevices() {
    this.enumerateCalls++;
    return this.devices;
  }
}

class FakeAnalyser {
  constructor() {
    this.fftSize = 2048;
    this.amplitude = 0; // 0..127, Abweichung von 128 (Stille)
    this.disconnected = false;
  }
  getByteTimeDomainData(arr) {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = 128 + (i % 2 === 0 ? this.amplitude : -this.amplitude);
    }
  }
  disconnect() { this.disconnected = true; }
}

class FakeAudioContext {
  constructor() {
    this.analysers = [];
    this.gains = [];
    this.sources = [];
    this.destination = { kind: 'destination' };
    this.state = 'running';
  }
  createMediaStreamSource(stream) {
    const source = {
      stream, connectedTo: [], disconnected: false,
      connect(node) { this.connectedTo.push(node); },
      disconnect() { this.disconnected = true; }
    };
    this.sources.push(source);
    return source;
  }
  createAnalyser() {
    const analyser = new FakeAnalyser();
    this.analysers.push(analyser);
    return analyser;
  }
  createGain() {
    const gain = { gain: { value: 1 }, connectedTo: null, connect(n) { this.connectedTo = n; } };
    this.gains.push(gain);
    return gain;
  }
  async resume() { this.state = 'running'; }
}

class FakeCall {
  constructor() {
    this.handlers = {};
    this.answeredWith = undefined;
    this.answerCalls = 0;
    this.closed = false;
    this.peerConnection = null;
  }
  on(event, fn) { (this.handlers[event] ||= []).push(fn); }
  emit(event, arg) { for (const fn of this.handlers[event] || []) fn(arg); }
  answer(stream) { this.answerCalls++; this.answeredWith = stream; }
  close() { this.closed = true; this.emit('close'); }
}

class FakePeer {
  constructor() { this.calls = []; this.destroyed = false; }
  call(remoteId, stream) {
    const call = new FakeCall();
    this.calls.push({ remoteId, stream, call });
    return call;
  }
  destroy() { this.destroyed = true; }
}

class FakePeerConnection {
  constructor() {
    this.addedTracks = [];
    this.listeners = {};
    this.closed = false;
    this.senders = [];
  }
  addTrack(track, stream) {
    this.addedTracks.push({ track, stream });
    const sender = {
      track, replacedWith: null,
      replaceTrack(newTrack) { this.replacedWith = newTrack; this.track = newTrack; return Promise.resolve(); }
    };
    this.senders.push(sender);
    return sender;
  }
  getSenders() { return this.senders; }
  addEventListener(event, fn) { (this.listeners[event] ||= []).push(fn); }
  emitTrack(stream) { for (const fn of this.listeners.track || []) fn({ streams: [stream] }); }
  close() { this.closed = true; }
}

class FakeAudioElement {
  constructor() {
    this.volume = 1;
    this.srcObject = null;
    this.autoplay = false;
    this.playsInline = false;
    this.playCalls = 0;
    this.paused = false;
  }
  play() { this.playCalls++; return Promise.resolve(); }
  pause() { this.paused = true; }
}

function makeStorage(initial) {
  const map = new Map(Object.entries(initial || {}));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v))
  };
}

// Voice-Instanz mit allen Fakes + Aufzeichnungen.
function makeVoice(extraOpts = {}) {
  const mediaDevices = new FakeMediaDevices();
  const storage = makeStorage();
  const ctx = new FakeAudioContext();
  const element = new FakeAudioElement();
  const timers = new Map();
  let timerSeq = 0;
  let now = 100000;
  const states = [];
  const levels = [];
  const remoteStreams = [];
  const voice = createVoiceChat({
    mediaDevices,
    storage,
    audioContextFactory: () => ctx,
    audioElementFactory: () => element,
    setIntervalFn: (fn) => { const id = ++timerSeq; timers.set(id, fn); return id; },
    clearIntervalFn: (id) => timers.delete(id),
    nowFn: () => now,
    onState: (s) => states.push(s),
    onLevel: (level, kind) => levels.push({ level, kind }),
    onRemoteStream: (s) => remoteStreams.push(s),
    ...extraOpts
  });
  return {
    voice, mediaDevices, storage, ctx, element, states, levels, remoteStreams,
    tickTimers: () => { for (const fn of Array.from(timers.values())) fn(); },
    advanceNow: (ms) => { now += ms; }
  };
}

const namedError = (name, message) => Object.assign(new Error(message || name), { name });

// --- Hinweistexte ----------------------------------------------------------

console.log('Hinweistexte');
check('Privacy-Hint: Einwilligung + P2P + keine Aufzeichnung',
  /erst eingeschaltet/.test(VOICE_PRIVACY_HINT) &&
  /direkt an den anderen Spieler/.test(VOICE_PRIVACY_HINT) &&
  /nicht aufgezeichnet/.test(VOICE_PRIVACY_HINT) &&
  /IP-Adresse/.test(VOICE_PRIVACY_HINT));
check('iOS-Hint: Labels erst nach Erlaubnis, Auswahl begrenzt, HTTPS/Home-Bildschirm',
  /erst,?\s*nachdem du die Mikrofon-Erlaubnis/.test(VOICE_IOS_HINT) &&
  /begrenzt/.test(VOICE_IOS_HINT) &&
  /HTTPS/.test(VOICE_IOS_HINT) &&
  /Home-Bildschirm/.test(VOICE_IOS_HINT));
check('Storage-Key + Speaking-Schwelle exportiert',
  VOICE_STORAGE_KEY === 'sprite-n-run-voice' && VOICE_SPEAKING_THRESHOLD > 0);

// --- Einwilligung: nichts beim Erstellen -----------------------------------

console.log('Einwilligung / Enable');
{
  const { voice, mediaDevices } = makeVoice();
  check('Erstellen fragt kein Mikrofon an (kein getUserMedia/enumerate)',
    mediaDevices.gumCalls.length === 0 && mediaDevices.enumerateCalls === 0);
  check('Start-State off, Defaults', (() => {
    const s = voice.getState();
    return s.state === 'off' && s.muted === false && s.pushToTalk === false &&
      s.speaking === false && s.remoteSpeaking === false &&
      s.volume === 1 && s.deviceId === 'default' && s.error === null;
  })());

  const ok = await voice.enable();
  check('enable() -> true, State on, Track enabled',
    ok === true && voice.getState().state === 'on' &&
    voice.getLocalStream().tracks[0].enabled === true);
  check('getUserMedia erst bei enable, mit echoCancellation/noiseSuppression, kein Video',
    mediaDevices.gumCalls.length === 1 &&
    mediaDevices.gumCalls[0].audio.echoCancellation === true &&
    mediaDevices.gumCalls[0].audio.noiseSuppression === true &&
    mediaDevices.gumCalls[0].video === false &&
    !('deviceId' in mediaDevices.gumCalls[0].audio));
  check('enable() erneut ohne Geraet = kein zweites getUserMedia',
    (await voice.enable()) === true && mediaDevices.gumCalls.length === 1);
  voice.disable();
}

{
  // Ablehnung -> error + Grund, kein Crash, erneuter Versuch moeglich.
  const { voice, mediaDevices, states } = makeVoice();
  mediaDevices.gumImpl = async () => { throw namedError('NotAllowedError'); };
  const ok = await voice.enable();
  const s = voice.getState();
  check('Ablehnung -> false, State error, deutscher Grund',
    ok === false && s.state === 'error' && /abgelehnt/.test(s.error || ''));
  check('requesting wurde als State gemeldet',
    states.some((x) => x.state === 'requesting'));
  mediaDevices.gumImpl = null;
  check('Nach Ablehnung erneut enable() moeglich',
    (await voice.enable()) === true && voice.getState().state === 'on' &&
    voice.getState().error === null);
  voice.disable();
  check('disable() -> off, Fehler geloescht',
    voice.getState().state === 'off' && voice.getState().error === null);
}

{
  // Kein getUserMedia (z. B. iOS ohne HTTPS) -> error statt Crash.
  const voice = createVoiceChat({ mediaDevices: {}, storage: makeStorage() });
  check('Ohne getUserMedia -> false + error mit iOS-Hinweis',
    (await voice.enable()) === false &&
    voice.getState().state === 'error' &&
    /Home-Bildschirm/.test(voice.getState().error || ''));
  const bare = createVoiceChat(); // Node ohne Browser-APIs
  check('createVoiceChat() ganz ohne Optionen crasht nicht (Node)',
    bare.getState().state === 'off' && (await bare.enable()) === false);
  check('listMicrophones ohne enumerateDevices -> Standard-Platzhalter',
    JSON.stringify(await bare.listMicrophones()) ===
    JSON.stringify([{ deviceId: 'default', label: 'Standardmikrofon', isDefault: true, needsPermission: true }]));
}

// --- Mute / Push-to-Talk ----------------------------------------------------

console.log('Mute / Push-to-Talk');
{
  const { voice } = makeVoice();
  await voice.enable();
  const track = voice.getLocalStream().tracks[0];

  voice.setMuted(true);
  check('setMuted(true): Track aus, State muted',
    track.enabled === false && voice.getState().state === 'muted' &&
    voice.getState().muted === true && voice.getState().sending === false);
  voice.toggleMute();
  check('toggleMute(): Track an, State on',
    track.enabled === true && voice.getState().state === 'on');

  voice.setPushToTalk(true);
  check('PTT an, Taste los: sendet nicht (State muted, muted-Flag false)',
    track.enabled === false && voice.getState().state === 'muted' &&
    voice.getState().muted === false && voice.getState().pushToTalk === true);
  voice.setTalking(true);
  check('PTT gedrueckt: sendet (State on, talking true)',
    track.enabled === true && voice.getState().state === 'on' &&
    voice.getState().talking === true);
  voice.setMuted(true);
  check('PTT gedrueckt aber stumm: sendet nicht',
    track.enabled === false && voice.getState().state === 'muted');
  voice.setMuted(false);
  voice.setTalking(false);
  check('PTT losgelassen: sendet nicht',
    track.enabled === false && voice.getState().talking === false);
  voice.setPushToTalk(false);
  check('PTT aus + nicht stumm: sendet wieder',
    track.enabled === true && voice.getState().state === 'on');
  voice.disable();
}

// --- Lautstaerke ------------------------------------------------------------

console.log('Lautstaerke');
{
  const { voice, storage, element } = makeVoice();
  check('setVolume klemmt oben/unten', voice.setVolume(2.5) === 1 && voice.setVolume(-1) === 0);
  check('setVolume(0.4) gilt + wird gespeichert',
    voice.setVolume(0.4) === 0.4 &&
    JSON.parse(storage.map.get(VOICE_STORAGE_KEY)).volume === 0.4);
  check('setVolume(NaN/Text) laesst Wert stehen',
    voice.setVolume(NaN) === 0.4 && voice.setVolume('laut') === 0.4);

  // Persistenz: neue Instanz mit gleichem Storage laedt Volume/PTT/Geraet.
  voice.setPushToTalk(true);
  voice.selectMicrophone('mic-42');
  const reloaded = createVoiceChat({
    mediaDevices: new FakeMediaDevices(), storage,
    audioContextFactory: () => new FakeAudioContext()
  });
  const s = reloaded.getState();
  check('Gespeicherte Werte werden geladen (Volume, PTT, Mikrofon)',
    s.volume === 0.4 && s.pushToTalk === true && s.deviceId === 'mic-42' &&
    reloaded.getSelectedMicrophone() === 'mic-42');

  // Volume wirkt aufs Remote-Audio-Element.
  await voice.enable();
  const peer = new FakePeer();
  voice.callPeer(peer, 'spieler-2');
  peer.calls[0].call.emit('stream', new FakeStream());
  check('Remote-Stream -> Element srcObject + Volume + play()',
    element.srcObject !== null && element.volume === 0.4 && element.playCalls === 1);
  voice.setVolume(0.9);
  check('setVolume wirkt sofort aufs Element', element.volume === 0.9);
  voice.disable();
}

// --- Mikrofon-Liste / Auswahl / Fallback ------------------------------------

console.log('Mikrofon-Liste und Auswahl');
{
  const { voice, mediaDevices, storage } = makeVoice();
  mediaDevices.devices = [
    { kind: 'audioinput', deviceId: 'default', label: 'Standard - Headset' },
    { kind: 'audioinput', deviceId: 'mic-a', label: 'Headset Mikrofon' },
    { kind: 'audioinput', deviceId: 'mic-b', label: 'Webcam Mikrofon' },
    { kind: 'videoinput', deviceId: 'cam-1', label: 'Kamera' },
    { kind: 'audiooutput', deviceId: 'spk-1', label: 'Lautsprecher' }
  ];
  const list = await voice.listMicrophones();
  check('Liste filtert audioinput, Labels + isDefault korrekt',
    list.length === 3 &&
    list[0].isDefault === true && list[1].isDefault === false &&
    list[1].label === 'Headset Mikrofon' &&
    list.every((d) => d.needsPermission === false));

  check('selectMicrophone speichert Auswahl',
    voice.selectMicrophone('mic-b') === 'mic-b' &&
    JSON.parse(storage.map.get(VOICE_STORAGE_KEY)).deviceId === 'mic-b');
  check('Auswahl ohne Voice startet kein getUserMedia',
    mediaDevices.gumCalls.length === 0);

  // Gewaehltes Geraet verschwindet -> Fallback default.
  mediaDevices.devices = [
    { kind: 'audioinput', deviceId: 'default', label: 'Standard' },
    { kind: 'audioinput', deviceId: 'mic-a', label: 'Headset Mikrofon' }
  ];
  await voice.listMicrophones();
  check('Verschwundenes Geraet -> Fallback default (gespeichert)',
    voice.getSelectedMicrophone() === 'default' &&
    JSON.parse(storage.map.get(VOICE_STORAGE_KEY)).deviceId === 'default');

  // Ohne Erlaubnis: leere Labels -> Platzhalter + needsPermission.
  mediaDevices.devices = [
    { kind: 'audioinput', deviceId: '', label: '' },
    { kind: 'audioinput', deviceId: '', label: '' }
  ];
  voice.selectMicrophone('mic-a');
  const preList = await voice.listMicrophones();
  check('Ohne Labels: Platzhalter Mikrofon 1..n + needsPermission',
    preList.length === 2 &&
    preList[0].label === 'Mikrofon 1' && preList[1].label === 'Mikrofon 2' &&
    preList.every((d) => d.needsPermission === true));
  check('Liste vor Erlaubnis loescht gespeicherte Auswahl nicht',
    voice.getSelectedMicrophone() === 'mic-a');

  check('Ungueltige deviceId (Zahl / >256 Zeichen) laesst Auswahl stehen',
    voice.selectMicrophone(42) === 'mic-a' &&
    voice.selectMicrophone('x'.repeat(300)) === 'mic-a');
  check('selectMicrophone(null) -> Standardgeraet',
    voice.selectMicrophone(null) === 'default');

  // enable({deviceId}) nutzt exact-Constraint und speichert die Auswahl.
  const ok = await voice.enable({ deviceId: 'mic-a' });
  check('enable({deviceId}) -> exact-Constraint + Auswahl gespeichert',
    ok === true &&
    mediaDevices.gumCalls.at(-1).audio.deviceId.exact === 'mic-a' &&
    voice.getSelectedMicrophone() === 'mic-a');
  voice.disable();
}

{
  // Geraet beim Start weg (Overconstrained) -> Retry mit Standardgeraet.
  const { voice, mediaDevices } = makeVoice();
  voice.selectMicrophone('weg-mic');
  mediaDevices.gumImpl = async (constraints) => {
    if (constraints.audio.deviceId) throw namedError('OverconstrainedError');
    return new FakeStream();
  };
  const ok = await voice.enable();
  check('Overconstrained -> Fallback Standardgeraet, State on, Auswahl default',
    ok === true && voice.getState().state === 'on' &&
    voice.getSelectedMicrophone() === 'default' &&
    mediaDevices.gumCalls.length === 2 &&
    !('deviceId' in mediaDevices.gumCalls[1].audio));
  voice.disable();
}

{
  // Live-Wechsel waehrend Voice an ist.
  const { voice, mediaDevices } = makeVoice();
  await voice.enable();
  const oldTrack = voice.getLocalStream().tracks[0];
  voice.selectMicrophone('mic-neu');
  await flush(); await flush();
  check('selectMicrophone bei aktivem Voice wechselt Stream (alter Track gestoppt)',
    oldTrack.stopped === true &&
    voice.getState().state === 'on' &&
    mediaDevices.gumCalls.at(-1).audio.deviceId.exact === 'mic-neu' &&
    voice.getLocalStream().tracks[0] !== oldTrack);
  voice.disable();
}

// --- Call / Answer Flow -----------------------------------------------------

console.log('Call / Answer');
{
  const { voice, remoteStreams, element } = makeVoice();
  const peer = new FakePeer();
  check('callPeer vor enable() -> null + Fehler, kein Crash',
    voice.callPeer(peer, 'spieler-2') === null &&
    /noch nicht eingeschaltet/.test(voice.getState().error || '') &&
    peer.calls.length === 0);
  check('callPeer mit ungueltiger ID -> null',
    voice.callPeer(peer, '') === null && voice.callPeer(peer, 123) === null);

  await voice.enable();
  const call = voice.callPeer(peer, 'spieler-2');
  check('callPeer ruft peer.call(id, lokaler Stream) auf',
    call !== null && peer.calls.length === 1 &&
    peer.calls[0].remoteId === 'spieler-2' &&
    peer.calls[0].stream === voice.getLocalStream());

  const remote = new FakeStream();
  call.emit('stream', remote);
  check('Remote-Stream -> onRemoteStream + getRemoteStream + Element spielt',
    remoteStreams.at(-1) === remote && voice.getRemoteStream() === remote &&
    element.srcObject === remote && element.playCalls >= 1);

  call.emit('error', new Error('Netz weg'));
  check('Call-Fehler -> error-Text, Voice bleibt an',
    /Netz weg/.test(voice.getState().error || '') &&
    voice.getState().state === 'on');

  call.close();
  check('Call close -> Remote-Stream weg, onRemoteStream(null), Element leer',
    voice.getRemoteStream() === null && remoteStreams.at(-1) === null &&
    element.srcObject === null && voice.getState().remoteSpeaking === false);
  voice.disable();
}

{
  const { voice } = makeVoice();
  await voice.enable();
  const incoming = new FakeCall();
  check('answerCall beantwortet mit lokalem Stream',
    voice.answerCall(incoming) === true &&
    incoming.answerCalls === 1 &&
    incoming.answeredWith === voice.getLocalStream());
  const remote = new FakeStream();
  incoming.emit('stream', remote);
  check('answerCall: Remote-Stream kommt an', voice.getRemoteStream() === remote);
  check('answerCall doppelt / ungueltig -> kein zweites answer',
    voice.answerCall(incoming) === true && incoming.answerCalls === 1 &&
    voice.answerCall(null) === false && voice.answerCall({}) === false);
  voice.disable();
  check('disable schliesst den Call', incoming.closed === true);
}

{
  // answerCall ohne Mikrofon: nur-hoerend statt Anruf verlieren.
  const { voice } = makeVoice();
  const incoming = new FakeCall();
  check('answerCall ohne enable -> answer() ohne Stream (nur hoeren)',
    voice.answerCall(incoming) === true &&
    incoming.answerCalls === 1 && incoming.answeredWith === undefined);
  voice.disable();
}

{
  // peerFactory: callPeer(null, id) erzeugt Peer, disable zerstoert ihn.
  const ownPeer = new FakePeer();
  const { voice } = makeVoice({ peerFactory: () => ownPeer });
  await voice.enable();
  const call = voice.callPeer(null, 'spieler-9');
  check('callPeer(null, id) nutzt peerFactory',
    call !== null && ownPeer.calls.length === 1 &&
    ownPeer.calls[0].remoteId === 'spieler-9');
  voice.disable();
  check('disable zerstoert selbst erzeugten Peer + schliesst Call',
    ownPeer.destroyed === true && call.closed === true);
}

// --- attachToPeer (RTCPeerConnection) ---------------------------------------

console.log('attachToPeer');
{
  const { voice } = makeVoice();
  const pc = new FakePeerConnection();
  check('attachToPeer vor enable ok, noch keine Tracks',
    voice.attachToPeer(pc) === true && pc.addedTracks.length === 0);
  check('attachToPeer ungueltig -> false',
    voice.attachToPeer(null) === false && voice.attachToPeer({}) === false);
  await voice.enable();
  check('Nach enable: lokaler Track an PC angehaengt',
    pc.addedTracks.length === 1 &&
    pc.addedTracks[0].track === voice.getLocalStream().tracks[0]);
  const remote = new FakeStream();
  pc.emitTrack(remote);
  check('PC track-Event -> Remote-Stream', voice.getRemoteStream() === remote);
  voice.disable();
  check('disable schliesst angehaengte PeerConnection + stoppt Tracks',
    pc.closed === true &&
    pc.addedTracks[0].track.stopped === true &&
    voice.getState().state === 'off');
}

// --- Pegel + Speaking -------------------------------------------------------

console.log('Pegel / Speaking');
{
  const { voice, ctx, levels, tickTimers, advanceNow } = makeVoice();
  await voice.enable();
  const localAnalyser = ctx.analysers[0];
  check('enable startet lokales Meter (Analyser vorhanden)', !!localAnalyser);

  localAnalyser.amplitude = 2; // leise: Pegel ~0.04 < Schwelle
  voice.pollLevel();
  check('Leise -> Pegel unter Schwelle, speaking false',
    voice.getState().level < VOICE_SPEAKING_THRESHOLD &&
    voice.getState().speaking === false);

  localAnalyser.amplitude = 60; // laut: Pegel ~1.0
  tickTimers();
  check('Laut -> onLevel hoch, speaking true',
    levels.at(-1).level > 0.9 && levels.at(-1).kind === 'local' &&
    voice.getState().speaking === true);

  voice.setMuted(true);
  voice.pollLevel();
  check('Stumm geschaltet -> speaking false trotz lautem Pegel',
    voice.getState().speaking === false && voice.getState().level > 0.9);
  voice.setMuted(false);

  localAnalyser.amplitude = 0;
  voice.pollLevel();
  check('Speaking-Haltezeit: kurz nach Stille noch true',
    voice.getState().speaking === true);
  advanceNow(1000);
  voice.pollLevel();
  check('Nach Haltezeit -> speaking false, Pegel 0',
    voice.getState().speaking === false && voice.getState().level === 0);

  voice.stopLevelMeter();
  const levelCount = levels.length;
  localAnalyser.amplitude = 60;
  tickTimers();
  check('stopLevelMeter: keine weiteren onLevel-Callbacks',
    levels.length === levelCount);
  check('startLevelMeter startet wieder',
    voice.startLevelMeter() === true && levels.length > levelCount);
  voice.disable();
}

{
  // Remote-Speaking ueber eigenen Analyser.
  const { voice, ctx, advanceNow } = makeVoice();
  await voice.enable();
  const peer = new FakePeer();
  const call = voice.callPeer(peer, 'spieler-2');
  call.emit('stream', new FakeStream());
  const remoteAnalyser = ctx.analysers.at(-1);
  check('Remote-Meter eigener Analyser', remoteAnalyser !== ctx.analysers[0]);
  remoteAnalyser.amplitude = 60;
  voice.pollLevel();
  check('Mitspieler laut -> remoteSpeaking true, lokales speaking false',
    voice.getState().remoteSpeaking === true &&
    voice.getState().speaking === false &&
    voice.getState().remoteLevel > 0.9);
  remoteAnalyser.amplitude = 0;
  advanceNow(1000);
  voice.pollLevel();
  check('Mitspieler still -> remoteSpeaking false',
    voice.getState().remoteSpeaking === false);
  voice.disable();
}

// --- Mikrofon-Test ohne Voice -----------------------------------------------

console.log('Mikrofon-Test');
{
  const { voice, mediaDevices, ctx, levels } = makeVoice();
  const result = await voice.testMicrophone();
  check('testMicrophone ok, Voice bleibt off',
    result.ok === true && voice.getState().state === 'off' &&
    mediaDevices.gumCalls.length === 1);
  const testAnalyser = ctx.analysers.at(-1);
  testAnalyser.amplitude = 60;
  voice.pollLevel();
  check('Test meldet Pegel ueber onLevel(kind=test)',
    levels.at(-1).kind === 'test' && levels.at(-1).level > 0.9 &&
    voice.getState().state === 'off');
  const testTrack = result.stream.tracks[0];
  result.stop();
  check('Test stop() stoppt Tracks, gibt Mikrofon frei',
    testTrack.stopped === true);

  // Test mit bestimmtem Geraet nutzt exact-Constraint.
  const result2 = await voice.testMicrophone('mic-test');
  check('testMicrophone(deviceId) -> exact-Constraint',
    result2.ok === true &&
    mediaDevices.gumCalls.at(-1).audio.deviceId.exact === 'mic-test');
  voice.stopTestMicrophone();
  check('stopTestMicrophone stoppt den Test-Stream',
    result2.stream.tracks[0].stopped === true);

  // Ablehnung beim Test: ok=false, State bleibt off (kein error-State).
  mediaDevices.gumImpl = async () => { throw namedError('NotAllowedError'); };
  const denied = await voice.testMicrophone();
  check('Test-Ablehnung -> ok false + Grund, State bleibt off',
    denied.ok === false && /abgelehnt/.test(denied.error || '') &&
    voice.getState().state === 'off');
  mediaDevices.gumImpl = null;

  // Test bei laufendem Voice misst den aktiven Stream, schaltet nichts ab.
  await voice.enable();
  const gumBefore = mediaDevices.gumCalls.length;
  const active = await voice.testMicrophone();
  check('Test bei aktivem Voice: kein zweites getUserMedia',
    active.ok === true && active.alreadyActive === true &&
    mediaDevices.gumCalls.length === gumBefore);
  active.stop();
  check('Test-stop bei aktivem Voice laesst Mikrofon an',
    voice.getState().state === 'on' &&
    voice.getLocalStream().tracks[0].stopped === false);
  voice.disable();
}

// --- Disable / Robustheit ---------------------------------------------------

console.log('Disable / Robustheit');
{
  const { voice } = makeVoice();
  await voice.enable();
  const track = voice.getLocalStream().tracks[0];
  voice.setMuted(true);
  voice.disable();
  const s = voice.getState();
  check('disable stoppt Tracks, State off, Mute zurueckgesetzt',
    track.stopped === true && s.state === 'off' && s.muted === false &&
    voice.getLocalStream() === null && s.speaking === false);
  check('disable doppelt / im off-Zustand wirft nicht',
    voice.disable().state === 'off');
  check('Mute/PTT/Volume im off-Zustand werfen nicht',
    voice.setMuted(true).state === 'off' &&
    voice.setTalking(true).state === 'off' &&
    voice.setVolume(0.5) === 0.5);
}

{
  // Kaputte Callbacks + kaputter Storage duerfen nie crashen.
  const mediaDevices = new FakeMediaDevices();
  const voice = createVoiceChat({
    mediaDevices,
    storage: {
      getItem: () => { throw new Error('kaputt'); },
      setItem: () => { throw new Error('kaputt'); }
    },
    audioContextFactory: () => { throw new Error('kein AudioContext'); },
    onState: () => { throw new Error('UI kaputt'); },
    onLevel: () => { throw new Error('UI kaputt'); },
    onRemoteStream: () => { throw new Error('UI kaputt'); }
  });
  check('Werfende Callbacks/Storage/AudioContext: enable geht trotzdem',
    (await voice.enable()) === true && voice.getState().state === 'on');
  const peer = new FakePeer();
  const call = voice.callPeer(peer, 'spieler-2');
  call.emit('stream', new FakeStream());
  check('Remote-Stream ohne AudioContext/Element crasht nicht (Gain-Fallback entfaellt)',
    voice.getRemoteStream() !== null);
  voice.disable();
  check('disable nach Fehlern ok', voice.getState().state === 'off');
}

{
  // onState meldet die State-Machine-Reihenfolge.
  const { voice, states } = makeVoice();
  await voice.enable();
  voice.setMuted(true);
  voice.setMuted(false);
  voice.disable();
  const seq = states.map((s) => s.state);
  check('State-Folge requesting -> on -> muted -> on -> off',
    seq.includes('requesting') &&
    seq.indexOf('on') > seq.indexOf('requesting') &&
    seq.indexOf('muted') > seq.indexOf('on') &&
    seq.at(-1) === 'off',
    seq.join(','));
}

console.log(`\n${passed} bestanden, ${failed} fehlgeschlagen`);
process.exit(failed ? 1 : 0);
