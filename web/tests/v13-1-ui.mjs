// V13.1 Teil B (UI/Controls/Online/Lobby/Voice) Audit-Fixes.
// Run: node tests/v13-1-ui.mjs
import { readFileSync } from 'node:fs';
import {
  makeRoomCode, normalizeRoomCode, INPUT_FIELDS, inputToWire, wireToInput,
  ROOM_CODE_ALPHABET
} from '../src/online.js';
import {
  addFriend, sanitizeFriends, createLobbyRegistry, MAX_FRIENDS,
  LOBBY_REGISTRY_MAX, parseInviteCode, buildInviteLink
} from '../src/lobby.js';
import { createVoiceChat } from '../src/voice.js';

// loadSettings liest localStorage erst beim Aufruf.
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
const { loadSettings, sanitizeLayout } = await import('../src/controls.js');

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('  ok  ', name); }
  else { failed++; console.log('  FAIL', name, extra); }
}
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

console.log('8 Raum-Code SNR: Generator + Normalizer konsistent');
{
  const randFor = chars => {
    let i = 0;
    return () => (ROOM_CODE_ALPHABET.indexOf(chars[i++ % chars.length]) + 0.5) /
      ROOM_CODE_ALPHABET.length;
  };
  check('makeRoomCode würfelt SNR-Anfang neu',
    makeRoomCode(randFor('SNRABCAB3K9Z')) === 'AB3K9Z');
  check('makeRoomCode pathologisches rand endet (kein SNR)',
    !makeRoomCode(randFor('SNRABC')).startsWith('SNR'));
  check('Alt-Code SNRABC eintippbar', normalizeRoomCode('SNRABC') === 'SNRABC');
  check('snr-SNRABC -> SNRABC', normalizeRoomCode(' snr-SNRABC ') === 'SNRABC');
  check('snr-AB3K9Z -> AB3K9Z', normalizeRoomCode('snr-AB3K9Z') === 'AB3K9Z');
  check('Invite-Link mit SNR-Alt-Code roundtrippt',
    parseInviteCode(buildInviteLink('https://example.test/', 'SNRABC')) === 'SNRABC');
  let allTypable = true;
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 5000; i++) {
    const code = makeRoomCode(rand);
    if (code.startsWith('SNR') || normalizeRoomCode(code) !== code) allTypable = false;
  }
  check('5000 generierte Codes: kein SNR-Anfang, alle eintippbar', allTypable);
}

console.log('4 Online INPUT_FIELDS vollständig + rückwärtskompatibel');
{
  const old17 = ['left', 'right', 'up', 'down', 'jump', 'run', 'action', 'item',
    'push', 'pause', 'sneak', 'jumpPressed', 'actionPressed', 'itemPressed',
    'pushPressed', 'pound', 'poundPressed'];
  check('erste 17 Bits unverändert (Wire-Vertrag)',
    JSON.stringify(INPUT_FIELDS.slice(0, 17)) === JSON.stringify(old17));
  for (const f of ['longJump', 'lookLeft', 'lookRight', 'lookUp', 'lookDown',
                   'mapPreview', 'pushToTalk']) {
    const back = wireToInput(inputToWire({ [f]: true }));
    check(`${f} roundtrippt`, back[f] === true &&
      INPUT_FIELDS.every(g => g === f || back[g] === false));
  }
  const oldMask = (1 << 4) | (1 << 16); // jump + poundPressed, alter Client
  const decoded = wireToInput(oldMask);
  check('alte Maske: neue Felder false, alte korrekt',
    decoded.jump && decoded.poundPressed && !decoded.longJump &&
    !decoded.mapPreview && !decoded.pushToTalk && !decoded.lookLeft);
  check('Maske bleibt < 2^31', inputToWire(Object.fromEntries(
    INPUT_FIELDS.map(f => [f, true]))) < 2 ** 31);
}

console.log('2 Korruptes Touch-Layout crasht Boot nicht');
{
  const layout = sanitizeLayout({
    buttons: { A: null, B: { x: 500, y: -50, size: 1000 }, X: 'kaputt' },
    pad: null, scale: 1000, opacity: -5
  });
  check('buttons.A=null -> Standardposition',
    layout.buttons.A.x === 92 && layout.buttons.A.y === 68);
  check('x/y/size geklemmt', layout.buttons.B.x === 97 &&
    layout.buttons.B.y === 5 && layout.buttons.B.size === 1.8);
  check('scale/opacity geklemmt', layout.scale === 1.4 && layout.opacity === 0.25);
  check('pad=null -> Standard', layout.pad.x === 14 && layout.pad.size === 1);
  check('sanitizeLayout(null/{}) ok',
    sanitizeLayout(null).buttons.MAP.x === 50 &&
    sanitizeLayout({}).opacity === 0.92);
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 4,
    layout: { buttons: { A: null }, scale: 1000, opacity: -5 },
    players: [{ padMap: { 8: null }, touchMap: { MAP: null } }]
  }));
  const loaded = loadSettings();
  check('loadSettings mit korruptem Layout ok + geklemmt',
    loaded.layout.buttons.A.x === 92 && loaded.layout.scale === 1.4 &&
    loaded.layout.opacity === 0.25);
  console.log('7 Map-Preview-Migration mit Gate');
  check('gelöschte Map-Preview-Belegung bleibt gelöscht (Pad+Touch)',
    loaded.players[0].padMap[8] === null &&
    loaded.players[0].touchMap.MAP === null);
  check('Migrations-Marker gesetzt', loaded.mapPreviewMigrated === true);
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 3, players: [{ padMap: {}, touchMap: {} }]
  }));
  const legacy = loadSettings();
  check('Legacy-Save ohne Belegung bekommt Map-Preview migriert',
    legacy.players[0].padMap[8] === 'mapPreview' &&
    legacy.players[0].touchMap.MAP === 'mapPreview');
  store.set('sprite-n-run-v8-settings', JSON.stringify({
    version: 4, mapPreviewMigrated: true,
    players: [{ padMap: { 8: 'jump' }, touchMap: { MAP: null } }]
  }));
  const gated = loadSettings();
  check('Marker + Löschung: keine Rücksetzung',
    gated.players[0].padMap[8] === 'jump' &&
    gated.players[0].touchMap.MAP === null);
}

console.log('9 Freunde: addFriend destruktiv -> geschützt, Cap erhält Blockierte');
{
  let friends = [{ name: 'Mia', code: 'ABCD2345', status: 'friend', addedAt: 1 }];
  friends = addFriend(friends, { name: 'Mia', code: 'ABCD2345', status: 'pending-in' });
  check('friend wird nicht zu pending-in', friends[0].status === 'friend');
  friends = addFriend(friends, { code: 'ABCD2345', status: 'pending-out' });
  check('Name bleibt ohne mitgegebenen Namen', friends[0].name === 'Mia' &&
    friends[0].status === 'friend');
  let blocked = [{ name: 'Spam', code: 'WXYZ6789', status: 'blocked', addedAt: 1 }];
  blocked = addFriend(blocked, { name: 'Nett', code: 'WXYZ6789', status: 'friend' });
  check('blocked wird per addFriend nicht aufgehoben/umbenannt',
    blocked[0].status === 'blocked' && blocked[0].name === 'Spam');
  let pending = addFriend([], { name: 'Ben', code: 'GHJK3456', status: 'pending-in' });
  pending = addFriend(pending, { name: 'Ben', code: 'GHJK3456', status: 'friend' });
  check('pending-in -> friend (Annehmen) geht weiter',
    pending[0].status === 'friend');
  const codeAt = i => {
    let c = '';
    let n = i;
    for (let k = 0; k < 8; k++) { c += ROOM_CODE_ALPHABET[n % 31]; n = Math.floor(n / 31); }
    return c;
  };
  const many = [];
  for (let i = 0; i < MAX_FRIENDS + 10; i++) {
    many.push({ name: `F${i}`, code: codeAt(i + 100), status: 'friend', addedAt: 1 });
  }
  many.push({ name: 'Blockiert', code: 'ZZZZ2345', status: 'blocked', addedAt: 1 });
  const capped = sanitizeFriends(many);
  check('sanitizeFriends-Cap erhält Blockierte',
    capped.length === MAX_FRIENDS &&
    capped.some(f => f.code === 'ZZZZ2345' && f.status === 'blocked'));
  const dup = sanitizeFriends([
    { name: 'A', code: 'ABCD2345', status: 'pending-in', addedAt: 1 },
    { name: 'A', code: 'ABCD2345', status: 'blocked', addedAt: 1 }
  ]);
  check('Duplikat: blocked gewinnt gegen pending', dup.length === 1 &&
    dup[0].status === 'blocked');
}

console.log('9 Lobby-Registry gedeckelt');
{
  check('Default-Cap 500', LOBBY_REGISTRY_MAX === 500);
  let t = 100000;
  const registry = createLobbyRegistry({ now: () => t, maxEntries: 3 });
  const lobby = code => ({ code, hostName: 'H', mapId: 'grassland',
    starsToWin: 5, lives: 5, roundsToWin: 2, players: 1,
    visibility: 'public', itemPreset: 'alle', characterId: 'ninja', level: 7 });
  registry.register(lobby('AAAAAA')); t += 1000;
  registry.register(lobby('BBBBBB')); t += 1000;
  registry.register(lobby('CCCCCC')); t += 1000;
  registry.register(lobby('DDDDDD'));
  check('Registry bleibt am Cap, ältester verdrängt',
    registry.size() === 3 && registry.get('AAAAAA') === null &&
    registry.get('DDDDDD') !== null);
  registry.register(lobby('DDDDDD'));
  check('Update vorhandener Lobby am Cap ok', registry.size() === 3);
}

console.log('5 Voice-Race: disable während requesting');
{
  let resolveGum;
  let gumCalls = 0;
  const track = { kind: 'audio', enabled: true, stopped: false,
    stop() { this.stopped = true; } };
  const stream = { getAudioTracks: () => [track], getTracks: () => [track] };
  const voice = createVoiceChat({
    mediaDevices: {
      getUserMedia: () => {
        gumCalls++;
        if (gumCalls === 1) return new Promise(r => { resolveGum = r; });
        return Promise.resolve(stream);
      },
      enumerateDevices: async () => []
    },
    storage: { getItem: () => null, setItem: () => {} },
    audioContextFactory: () => null,
    setIntervalFn: () => 0, clearIntervalFn: () => {}
  });
  const enabling = voice.enable();
  check('State requesting', voice.getState().state === 'requesting');
  voice.disable();
  resolveGum(stream);
  check('enable löst false auf, Voice bleibt aus, Track gestoppt',
    (await enabling) === false && voice.getState().state === 'off' &&
    track.stopped === true);
  track.stopped = false;
  check('erneutes enable nach Race funktioniert',
    (await voice.enable()) === true &&
    ['on', 'muted'].includes(voice.getState().state));
  voice.disable();
}

console.log('1/3/5/6/10/11/12/13 Source-Guards (main/styles/sw/controls)');
{
  const main = read('src/main.js');
  const visIdx = main.indexOf("$('lobbyVisibility').addEventListener");
  const voiceIdx = main.indexOf("$('voiceToggle').addEventListener");
  const visBlock = main.slice(visIdx, main.indexOf('});', visIdx));
  check('Voice-Listener nicht im lobbyVisibility-Handler',
    voiceIdx > visIdx && !visBlock.includes('voiceToggle'));
  check('Deep-Link gewinnt gegen Titel',
    main.includes('deepLinkScreen') &&
    main.includes("if (!deepLinkScreen) showScreen('title')"));
  check('answerCall nur Voice an + verbundener Gegner',
    main.includes('call?.peer === remoteId') &&
    main.includes("st.state === 'on' || st.state === 'muted'"));
  check('PTT auch im Online-Zweig (stepOnline)',
    /function stepOnline[\s\S]{0,600}updateVoicePtt\(localIn\.pushToTalk\)/.test(main));
  check('Editor-Focusables filtern display:none',
    main.includes('isVisibleEditorEl') &&
    main.includes("node.style?.display === 'none'"));
  check('Editor-Gamepad typabhängig (confirm/back)',
    main.includes("edgeKind('confirm')") && main.includes("edgeKind('back')") &&
    main.includes('getControllerTypeInfo'));
  check('Queue/Online-Ausstieg schaltet Voice ab',
    /function closeOnline\(\) \{[\s\S]{0,300}voice\.disable\(\)/.test(main));
  check('Toolbar-Menü schließt waiting/connecting-Session',
    main.includes('onlineState.session || onlineState.pendingStart'));
  check('onlineRetry nur im Error-Zustand',
    main.includes("session.state() !== 'error'"));
  check('itemPresetOf kennt keine/klassiker bei 5 Items',
    main.includes("return 'keine'") && main.includes("return 'klassiker'") &&
    main.includes('CLASSIC_ITEMS') && !main.includes('vals.length >= 8'));
  const css = read('styles.css');
  const toastZ = Number(css.match(/\.toast \{\s*position: absolute;[^}]*z-index: (\d+)/)?.[1]);
  const loadingZ = Number(css.match(/\.online-loading \{[^}]*z-index: (\d+)/)?.[1]);
  check('Toast z-index über Ladebanner', toastZ > loadingZ, `${toastZ} > ${loadingZ}`);
  const sw = read('sw.js');
  check('SW Cache v13-3 + nur response.ok cachen',
    sw.includes("'sprite-n-run-v13-3'") && sw.includes('if (response.ok)'));
  const controls = read('src/controls.js');
  check('Deadzone/Kalibrierung/Reset nicht versteckt (Pad/Key)',
    controls.includes("show('.ed-stick-controls,#edResetRow',true)") &&
    !controls.includes("'.editor-row:not(#edInputKind)'"));
}

console.log(`\nV13.1 UI: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
