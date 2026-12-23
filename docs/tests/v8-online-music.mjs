// V8 tests: Online (WebRTC-P2P-Logik mit Fake-Transport + Fake-RTC) und
// Musik (Themen-Daten + Engine mit Fake-AudioContext). Kein Browser nötig.
// Run: node tests/v8-online-music.mjs
import {
  createOnlineSession, makeRoomCode, normalizeRoomCode, isValidRoomCode,
  encodeMessage, decodeMessage, createStateMachine,
  inputToWire, wireToInput, hashState,
  encodeManualCode, decodeManualCode, INPUT_FIELDS, ROOM_CODE_ALPHABET
} from '../src/online.js';
import {
  createMusicEngine, MUSIC_THEMES, MUSIC_JINGLES,
  noteFreq, degreeToMidi, themeForCourse
} from '../src/music.js';

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// Deterministischer Seed-Rand (mulberry32) für reproduzierbare Codes.
function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('Room-Code');
{
  const rand = seededRand(42);
  const codes = new Set();
  let formatOk = true;
  for (let i = 0; i < 2000; i++) {
    const code = makeRoomCode(rand);
    if (!/^[A-Z2-9]{6}$/.test(code)) formatOk = false;
    for (const ch of code) if (!ROOM_CODE_ALPHABET.includes(ch)) formatOk = false;
    codes.add(code);
  }
  check('2000 Codes: Format 6 Zeichen aus tippbarem Alphabet', formatOk);
  check('2000 Codes praktisch eindeutig (>=1990 verschieden)', codes.size >= 1990,
    'verschieden: ' + codes.size);
  check('Seed-Rand reproduzierbar',
    makeRoomCode(seededRand(7)) === makeRoomCode(seededRand(7)));
  check('normalize: Prefix/Kleinbuchstaben/Leerzeichen',
    normalizeRoomCode(' snr-ab3k9z ') === 'AB3K9Z');
  check('normalize: ungültig -> null',
    normalizeRoomCode('ABC') === null && normalizeRoomCode('AB3K9O') === null &&
    normalizeRoomCode('AB3K91') === null && normalizeRoomCode(123456) === null &&
    normalizeRoomCode('') === null);
  check('isValidRoomCode', isValidRoomCode('AB3K9Z') && !isValidRoomCode('AB3K9'));
}

console.log('Message-Codec');
{
  const msg = { type: 'input', frame: 123, mask: 517, name: 'Grüße 🎮' };
  const wire = encodeMessage(msg);
  check('Roundtrip inkl. Unicode', JSON.stringify(decodeMessage(wire)) === JSON.stringify(msg));
  check('encode wirft bei fehlendem type', (() => {
    try { encodeMessage({ frame: 1 }); return false; } catch { return true; }
  })());
  check('encode wirft bei Nicht-Objekt', (() => {
    try { encodeMessage('input'); return false; } catch { return true; }
  })());
  const invalid = ['', 'kein json', '[]', '{}', '{"type":123}', '{"type":""}',
    '{"type":"mit leerzeichen"}', 'null', '42', null, undefined, 42, {},
    '{"type":"input","x":"' + 'a'.repeat(70000) + '"}'];
  check('decode lehnt Ungültiges ab (null statt Crash)',
    invalid.every(v => decodeMessage(v) === null));
}

console.log('Input-Bitmaske');
{
  const all = {};
  for (const f of INPUT_FIELDS) all[f] = true;
  check('alle Felder Roundtrip',
    JSON.stringify(wireToInput(inputToWire(all))) === JSON.stringify(all));
  const none = wireToInput(0);
  check('Maske 0 = alles false', INPUT_FIELDS.every(f => none[f] === false));
  for (const f of INPUT_FIELDS) {
    const one = { [f]: true };
    const back = wireToInput(inputToWire(one));
    check('einzeln: ' + f, back[f] === true &&
      INPUT_FIELDS.every(g => g === f || back[g] === false));
  }
  check('Vertragsfelder vorhanden (left..pause)',
    ['left', 'right', 'up', 'down', 'jump', 'run', 'action', 'item', 'push', 'pause']
      .every(f => INPUT_FIELDS.includes(f)));
  check('wireToInput akzeptiert [mask] und Müll',
    wireToInput([inputToWire({ jump: true })]).jump === true &&
    wireToInput('kaputt').jump === false && inputToWire(null) === 0);
}

console.log('hashState (FNV-1a)');
{
  check('bekannte Vektoren', hashState('') === 0x811c9dc5 && hashState('a') === 0xe40c292c);
  check('deterministisch + sensitiv',
    hashState('pos:100,200') === hashState('pos:100,200') &&
    hashState('pos:100,200') !== hashState('pos:100,201'));
  check('Unicode unterscheidet sich', hashState('ü') !== hashState('u'));
}

console.log('State-Machine');
{
  const sm = createStateMachine();
  check('startet idle, idle->connected verboten',
    sm.state() === 'idle' && sm.transition('connected') === false && sm.state() === 'idle');
  check('idle->connecting->waiting->connected',
    sm.transition('connecting') && sm.transition('waiting') && sm.transition('connected'));
  check('connected->waiting verboten, connected->connecting (Reconnect) erlaubt',
    sm.transition('waiting') === false && sm.transition('connecting') === true);
  check('connecting->error->connecting (Retry) erlaubt',
    sm.transition('error') && sm.transition('connecting'));
  check('closed->connecting (Wiederverwenden) erlaubt',
    sm.transition('closed') && sm.transition('connecting'));
}

console.log('Manuelle SDP-Codes (Codec)');
{
  const code = encodeManualCode({ kind: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' });
  const back = decodeManualCode(code);
  check('Roundtrip offer', back.kind === 'offer' && back.sdp.includes('v=0'));
  check('ungültige Codes -> null',
    decodeManualCode('hallo') === null && decodeManualCode('SNR1.!!!') === null &&
    decodeManualCode('') === null && decodeManualCode(null) === null);
}

// --- Fake-Transport: die Tests steuern die Callbacks von Hand ---------------
function fakeTransportFactory(instances) {
  return (opts) => {
    const t = {
      opts, sent: [], closed: false,
      send(str) { if (this.closed) return false; this.sent.push(str); return true; },
      close() { this.closed = true; }
    };
    instances.push(t);
    return t;
  };
}

console.log('Session: Host-Flow mit Fake-Transport');
{
  const instances = [];
  const statuses = [];
  const received = [];
  let fakeNow = 1000;
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    rand: seededRand(99),
    pingIntervalMs: 5,
    now: () => fakeNow,
    onStatus: (s, info) => statuses.push([s, info]),
    onMessage: (m) => received.push(m)
  });
  check('startet idle, pingMs null', session.state() === 'idle' && session.pingMs() === null);
  check('send vor Verbindung = false', session.send({ type: 'hello' }) === false);

  const hostPromise = session.host();
  check('host: connecting + Code sofort da',
    session.state() === 'connecting' && isValidRoomCode(session.code()) && session.isHost());
  check('Transport bekam Rolle/Code',
    instances[0].opts.role === 'host' && instances[0].opts.code === session.code());
  instances[0].opts.onWaiting();
  check('waiting nach Broker-Registrierung', session.state() === 'waiting');
  check('host()-Promise löst mit Code auf', (await hostPromise) === session.code());

  instances[0].opts.onOpen();
  check('connected nach Gast-Beitritt', session.state() === 'connected');
  check('send geht als JSON raus',
    session.send({ type: 'config', course: 'ice' }) === true &&
    decodeMessage(instances[0].sent.at(-1)).course === 'ice');
  check('send ungültig = false statt Crash', session.send({ kein: 'type' }) === false);

  instances[0].opts.onData(encodeMessage({ type: 'input', frame: 7, mask: 16 }));
  instances[0].opts.onData('kaputt{{{');
  instances[0].opts.onData('{"type":123}');
  check('gültige Nachricht an onMessage, Müll verworfen',
    received.length === 1 && received[0].frame === 7);

  // Ping/Pong: Session pingt selbst (5 ms), wir antworten mit Zeitversatz.
  await sleep(15);
  const ping = instances[0].sent.map(s => decodeMessage(s)).find(m => m && m.type === '__ping');
  check('Ping wird gesendet', !!ping);
  fakeNow = ping.t + 120;
  instances[0].opts.onData(encodeMessage({ type: '__pong', t: ping.t }));
  check('pingMs misst Roundtrip (120)', session.pingMs() === 120, 'war: ' + session.pingMs());
  check('Ping/Pong landen nicht in onMessage', received.length === 1);

  // Eingehender Ping wird mit Pong beantwortet.
  const before = instances[0].sent.length;
  instances[0].opts.onData(encodeMessage({ type: '__ping', t: 555 }));
  const pong = decodeMessage(instances[0].sent.at(-1));
  check('eingehender Ping -> Pong', instances[0].sent.length === before + 1 &&
    pong.type === '__pong' && pong.t === 555);

  session.close();
  await new Promise(r => setTimeout(r, 350)); // V13.4 Bye-Flush-Delay
  check('close: closed + Bye gesendet + Transport zu',
    session.state() === 'closed' && instances[0].closed &&
    instances[0].sent.some(s => decodeMessage(s)?.type === '__bye'));
  check('Statusfolge connecting->waiting->connected->closed',
    statuses.map(([s]) => s).join(',') === 'connecting,waiting,connected,closed',
    statuses.map(([s]) => s).join(','));
}

console.log('Session: Join, Fehlerfälle, Reconnect');
{
  const instances = [];
  const statuses = [];
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    reconnectDelays: [5, 5],
    pingIntervalMs: 60000,
    onStatus: (s, info) => statuses.push([s, info])
  });

  let rejected = false;
  await session.join('zu-kurz!').catch(() => { rejected = true; });
  check('join mit ungültigem Code: error + abgelehnte Promise',
    rejected && session.state() === 'error' && instances.length === 0);

  const joinPromise = session.join('snr-ab3k9z');
  check('join normalisiert Code, Rolle guest',
    session.code() === 'AB3K9Z' && !session.isHost() && session.state() === 'connecting');
  instances[0].opts.onOpen();
  await joinPromise;
  check('join verbunden', session.state() === 'connected');

  // Abbruch -> Reconnect-Versuch -> wieder verbunden.
  instances[0].opts.onClose();
  check('Abbruch -> connecting (Reconnect)', session.state() === 'connecting');
  await sleep(20);
  check('neuer Transport für Reconnect', instances.length === 2 &&
    instances[1].opts.code === 'AB3K9Z');
  instances[1].opts.onOpen();
  check('nach Reconnect wieder connected', session.state() === 'connected');

  // Gegner sagt sauber Tschüss -> closed, kein Reconnect.
  instances[1].opts.onData(encodeMessage({ type: '__bye' }));
  await sleep(20);
  check('Bye vom Gegner -> closed ohne Reconnect',
    session.state() === 'closed' && instances.length === 2);
}
{
  // Raum nicht gefunden: sofort error, keine Reconnect-Versuche.
  const instances = [];
  let lastInfo = null;
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    reconnectDelays: [5, 5, 5],
    pingIntervalMs: 60000,
    onStatus: (s, info) => { if (s === 'error') lastInfo = info; }
  });
  const p = session.join('AB3K9Z');
  // V13.4: erst 3 Warte-Versuche (Host erstellt/reconnectet), dann error.
  for (let i = 0; i < 4; i++) {
    instances.at(-1).opts.onError({ kind: 'peer-unavailable', message: 'Raum nicht gefunden.' });
    await sleep(1400);
  }
  let rejected = false;
  await p.catch(() => { rejected = true; });
  check('peer-unavailable: 3 Retries, dann error mit deutscher Meldung',
    session.state() === 'error' && rejected && instances.length === 4 &&
    /Raum nicht gefunden/.test(lastInfo.message));
}
{
  // Reconnect-Budget erschöpft -> error.
  const instances = [];
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    reconnectDelays: [5],
    pingIntervalMs: 60000
  });
  session.join('AB3K9Z');
  instances[0].opts.onOpen();
  instances[0].opts.onClose();
  await sleep(20);
  instances[1].opts.onClose();
  check('Reconnect erschöpft -> error', session.state() === 'error');
}
{
  // Host-Code vergeben -> automatisch neuer Code.
  const instances = [];
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    rand: seededRand(5),
    pingIntervalMs: 60000
  });
  session.host();
  const firstCode = session.code();
  instances[0].opts.onError({ kind: 'unavailable-id', message: 'vergeben' });
  check('unavailable-id: neuer Code + neuer Transport',
    session.code() !== firstCode && instances.length === 2 &&
    instances[1].opts.code === session.code());
  instances[1].opts.onWaiting();
  check('danach waiting', session.state() === 'waiting');
  session.close();
}
{
  // CDN/Broker nicht erreichbar -> error mit Hinweis, kein Retry-Loop.
  const instances = [];
  let info = null;
  const session = createOnlineSession({
    transportFactory: fakeTransportFactory(instances),
    reconnectDelays: [5],
    pingIntervalMs: 60000,
    onStatus: (s, i) => { if (s === 'error') info = i; }
  });
  session.host();
  instances[0].opts.onError({ kind: 'cdn', message: 'PeerJS konnte nicht geladen werden.' });
  await sleep(20);
  check('cdn-Fehler: error ohne Retry', session.state() === 'error' &&
    instances.length === 1 && info.errorKind === 'cdn');
}

// --- Fake-RTC für den manuellen SDP-Fallback ---------------------------------
const fakeRtcRegistry = new Map();
let fakeRtcSeq = 0;
class FakeChannel {
  constructor() { this.readyState = 'connecting'; this.peer = null; this.listeners = {}; }
  addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, arg) { for (const fn of this.listeners[ev] || []) fn(arg); }
  send(data) { if (this.readyState === 'open' && this.peer) this.peer.emit('message', { data }); }
  close() { this.readyState = 'closed'; }
}
class FakePeerConnection {
  constructor() {
    this.listeners = {};
    this.iceGatheringState = 'complete';
    this.localDescription = null;
    this.channel = null;
    this.sessionId = null;
  }
  addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, arg) { for (const fn of this.listeners[ev] || []) fn(arg); }
  createDataChannel() {
    this.channel = new FakeChannel();
    return this.channel;
  }
  async createOffer() {
    this.sessionId = 's' + (++fakeRtcSeq);
    fakeRtcRegistry.set(this.sessionId, { host: this });
    return { type: 'offer', sdp: 'fake-offer-' + this.sessionId };
  }
  async createAnswer() {
    return { type: 'answer', sdp: 'fake-answer-' + this.sessionId };
  }
  async setLocalDescription(desc) { this.localDescription = desc; }
  async setRemoteDescription(desc) {
    if (desc.type === 'offer') {
      this.sessionId = desc.sdp.replace('fake-offer-', '');
      const entry = fakeRtcRegistry.get(this.sessionId);
      entry.guest = this;
      this.channel = new FakeChannel();
      this.channel.peer = entry.host.channel;
      entry.host.channel.peer = this.channel;
      this.emit('datachannel', { channel: this.channel });
    } else if (desc.type === 'answer') {
      const entry = fakeRtcRegistry.get(this.sessionId);
      for (const pc of [entry.host, entry.guest]) {
        pc.channel.readyState = 'open';
        pc.channel.emit('open');
      }
    }
  }
  close() {}
}

console.log('Session: manuelle SDP-Verbindung (Fake-RTC)');
{
  const hostMsgs = [], guestMsgs = [];
  const host = createOnlineSession({
    rtcFactory: () => new FakePeerConnection(), pingIntervalMs: 60000,
    onMessage: m => hostMsgs.push(m)
  });
  const guest = createOnlineSession({
    rtcFactory: () => new FakePeerConnection(), pingIntervalMs: 60000,
    onMessage: m => guestMsgs.push(m)
  });
  const offerCode = await host.createManualOffer();
  check('Host erzeugt Offer-Code, wartet', offerCode.startsWith('SNR1.') &&
    host.state() === 'waiting' && host.isHost());
  const answerCode = await guest.acceptManualOffer(offerCode);
  check('Gast erzeugt Antwort-Code', answerCode.startsWith('SNR1.') && !guest.isHost());
  await host.acceptManualAnswer(answerCode);
  check('beide connected', host.state() === 'connected' && guest.state() === 'connected');
  check('Nachrichten fließen beidseitig',
    host.send({ type: 'config', course: 'castle' }) === true &&
    guest.send({ type: 'input', frame: 1, mask: 16 }) === true &&
    guestMsgs[0].course === 'castle' && hostMsgs[0].mask === 16);
  let threw = false;
  try { await guest.acceptManualOffer('SNR1.kaputt'); } catch { threw = true; }
  check('kaputter Offer-Code wirft + error-Status', threw && guest.state() === 'error');
  host.close();
  check('Host close -> closed', host.state() === 'closed');
}

console.log('Musik: Themen-Daten');
{
  const expectedThemes = ['menu', 'grassland', 'underground', 'ice', 'portal',
    'castle', 'ghost', 'fortress', 'sky', 'desert', 'jungle', 'beach',
    'volcano', 'mushroom', 'night', 'cave', 'generic'];
  check('alle Themen vorhanden (16 + generic)',
    expectedThemes.every(id => MUSIC_THEMES[id]));
  const courses = ['grassland', 'underground', 'ice', 'pipes', 'castle',
    'ghosthouse', 'fortress', 'sky', 'desert', 'jungle', 'beach', 'volcano',
    'mushrooms', 'night', 'cave'];
  check('alle 15 Course-Ids mappen auf echtes Thema (nicht generic)',
    courses.every(c => MUSIC_THEMES[themeForCourse(c)] && themeForCourse(c) !== 'generic'));
  check('Aliase pipes/ghosthouse/mushrooms',
    themeForCourse('pipes') === 'portal' && themeForCourse('ghosthouse') === 'ghost' &&
    themeForCourse('mushrooms') === 'mushroom');
  check('menu direkt, unbekannt -> generic',
    themeForCourse('menu') === 'menu' && themeForCourse('gibtsnicht') === 'generic' &&
    themeForCourse(null) === 'generic');

  const waves = ['sine', 'square', 'sawtooth', 'triangle'];
  let patternsOk = true, metaOk = true;
  for (const theme of Object.values(MUSIC_THEMES)) {
    for (const key of ['lead', 'bass', 'arp']) {
      const p = theme[key];
      if (p.length !== theme.totalSteps || p.length < 256) patternsOk = false;
      if (!p.every(n => n === null || (Number.isInteger(n) && n >= -14 && n <= 24))) patternsOk = false;
      if (!p.some(n => n !== null)) patternsOk = false; // keine leere Spur
    }
    for (const key of ['kick', 'hat', 'snare']) {
      const p = theme[key];
      if (p.length !== theme.totalSteps || !p.every(n => n === 0 || n === 1)) patternsOk = false;
    }
    if (!(theme.bpm >= 60 && theme.bpm <= 180)) metaOk = false;
    if (!(theme.root >= 36 && theme.root <= 60)) metaOk = false;
    if (theme.scale[0] !== 0 || !theme.scale.every(n => n >= 0 && n <= 11)) metaOk = false;
    if (!waves.includes(theme.waves.lead) || !waves.includes(theme.waves.bass) ||
        !waves.includes(theme.waves.arp)) metaOk = false;
  }
  check('Patterns: lange Tracks (>=32 Takte Loop), gültige Stufen, keine leere Spur', patternsOk);
  check('Meta: bpm/root/Skala/Wellenformen gültig', metaOk);
  check('Themen sind unterschiedlich (bpm oder Melodie)',
    new Set(Object.values(MUSIC_THEMES).map(t => t.bpm + ':' + t.lead.join(','))).size >= 15);
}

console.log('Musik: noteFreq / degreeToMidi / Jingles');
{
  check('A4 = 440 Hz', noteFreq(69) === 440);
  check('A5 = 880, A3 = 220', Math.abs(noteFreq(81) - 880) < 1e-9 &&
    Math.abs(noteFreq(57) - 220) < 1e-9);
  check('C4 ≈ 261.63', Math.abs(noteFreq(60) - 261.6256) < 0.001);
  check('degreeToMidi: Grundton/Oktave/negativ',
    degreeToMidi(48, [0, 2, 4, 5, 7, 9, 11], 0) === 48 &&
    degreeToMidi(48, [0, 2, 4, 5, 7, 9, 11], 7) === 60 &&
    degreeToMidi(48, [0, 2, 4, 5, 7, 9, 11], -1) === 47);
  check('Jingles start/win/lose/round vorhanden + gültig',
    ['start', 'win', 'lose', 'round'].every(name =>
      Array.isArray(MUSIC_JINGLES[name]) && MUSIC_JINGLES[name].length >= 3 &&
      MUSIC_JINGLES[name].every(([midi, len]) => midi >= 40 && midi <= 96 && len > 0)));
}

console.log('Musik: Engine ohne AudioContext (Node) + mit Fake-Context');
{
  const silent = createMusicEngine();
  check('Node: start/jingle false statt Crash, current null',
    silent.start('grassland') === false && silent.jingle('win') === false &&
    silent.current() === null);
  check('Lautstärke wird auf 0..1 begrenzt',
    silent.setVolume(2) === 1 && silent.setVolume(-1) === 0 && silent.setVolume(0.5) === 0.5);
  check('Mute schaltbar', silent.setMuted(true) === true && silent.isMuted() === true);

  let oscStarted = 0;
  const fakeParam = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {}, setTargetAtTime() {}
  });
  const fakeCtx = {
    currentTime: 0, sampleRate: 44100, state: 'running', destination: {},
    createGain: () => ({ gain: fakeParam(), connect() {} }),
    createOscillator: () => ({
      type: 'sine', frequency: fakeParam(), connect() {},
      start() { oscStarted++; }, stop() {}
    }),
    createBiquadFilter: () => ({ type: 'lowpass', frequency: fakeParam(), connect() {} }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() {}, stop() {} })
  };
  const engine = createMusicEngine({ audioContextFactory: () => fakeCtx, volume: 0.8 });
  check('start mit Course-Id pipes -> portal, Noten geplant',
    engine.start('pipes') === true && engine.current() === 'portal' && oscStarted > 0);
  const beforeRestart = oscStarted;
  check('gleiches Thema erneut = kein Neustart',
    engine.start('portal') === true && oscStarted === beforeRestart);
  check('Themenwechsel + Jingle',
    engine.start('castle') === true && engine.current() === 'castle' &&
    engine.jingle('win') === true && engine.jingle('gibtsnicht') === false);
  engine.stop();
  check('stop -> current null', engine.current() === null);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
