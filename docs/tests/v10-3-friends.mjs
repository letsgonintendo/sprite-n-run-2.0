// V10.3 Freunde: Spieler-ID/Freundescode, Freunde-Status/Blockieren,
// nur-Freunde-Filter über hostFriendCode, Directory-Presence +
// Freundschaftsanfragen/-antworten/-einladungen mit Fake-Peers
// (zwei Clients + Directory, Blockieren, offline, Spoof, böse Payloads).
import assert from 'node:assert/strict';
import {
  DIRECTORY_PEER_ID, MAX_FRIENDS, FRIENDS_STORAGE_KEY,
  PLAYER_ID_STORAGE_KEY, FRIEND_STATUSES,
  sanitizeLobby, filterLobbies,
  loadPlayerIdentity, normalizeFriendCode, formatFriendCode,
  sanitizeFriend, sanitizeFriends, loadFriends, saveFriends,
  addFriend, removeFriend, setFriendStatus, blockFriend, isBlocked,
  friendCodesOf, createLobbyDirectory
} from '../src/lobby.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const friendCodeAt = i => {
  let code = '';
  let x = i;
  for (let k = 0; k < 8; k++) { code += ALPHABET[x % ALPHABET.length]; x = Math.floor(x / ALPHABET.length); }
  return code;
};
const baseLobby = (over = {}) => ({
  code: 'AB3K9Z', hostName: 'Leon', mapId: 'grassland',
  starsToWin: 5, lives: 5, roundsToWin: 2, itemPreset: 'alle',
  players: 1, visibility: 'public', characterId: 'ninja', level: 7,
  ...over
});
const memStorage = () => {
  const store = new Map();
  return {
    store,
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v)
  };
};

// --- Freundescode normalisieren/formatieren ----------------------------------
{
  eq(FRIEND_STATUSES, ['friend', 'pending-out', 'pending-in', 'blocked'], 'Status-Liste');
  ok(normalizeFriendCode('ABCD2345') === 'ABCD2345', 'gültiger Freundescode');
  ok(normalizeFriendCode(' abcd-2345 ') === 'ABCD2345', 'klein + Bindestrich tolerant');
  ok(normalizeFriendCode('AB CD 23 45') === 'ABCD2345', 'Leerzeichen tolerant');
  ok(normalizeFriendCode('ABCD234') === null, '7 Zeichen -> null');
  ok(normalizeFriendCode('ABCD23456') === null, '9 Zeichen -> null');
  ok(normalizeFriendCode('ABCI2345') === null, 'I (Verwechsler) -> null');
  ok(normalizeFriendCode('ABCO2345') === null, 'O (Verwechsler) -> null');
  ok(normalizeFriendCode('ABC02345') === null, '0 (Verwechsler) -> null');
  ok(normalizeFriendCode('ABC12345') === null, '1 (Verwechsler) -> null');
  ok(normalizeFriendCode('ABCL2345') === null, 'L (Verwechsler) -> null');
  ok(normalizeFriendCode(12345678) === null && normalizeFriendCode(null) === null,
    'Nicht-String -> null');
  ok(formatFriendCode('ABCD2345') === 'ABCD-2345', 'format XXXX-XXXX');
  ok(formatFriendCode('abcd-2345') === 'ABCD-2345', 'format normalisiert erst');
  ok(formatFriendCode('kaputt') === null, 'format ungültig -> null');
  ok(normalizeFriendCode(formatFriendCode('WXYZ6789')) === 'WXYZ6789', 'Roundtrip');
}

// --- Spieler-Identität ---------------------------------------------------------
{
  const storage = memStorage();
  // Deterministisches rng: 0, 1/16, 2/16, ... zyklisch.
  let seq = 0;
  const rng = () => (seq++ % 16) / 16;
  const id1 = loadPlayerIdentity(storage, rng);
  ok(/^p_[0-9a-f]{16}$/.test(id1.playerId), `playerId-Format: ${id1.playerId}`);
  ok(id1.playerId === 'p_0123456789abcdef', 'playerId deterministisch aus rng');
  ok(normalizeFriendCode(id1.friendCode) === id1.friendCode &&
     id1.friendCode.length === 8, `friendCode gültig: ${id1.friendCode}`);
  ok(typeof id1.createdAt === 'number' && id1.createdAt > 0 &&
     id1.createdAt <= Date.now(), 'createdAt gesetzt');
  ok(storage.store.has(PLAYER_ID_STORAGE_KEY), 'Identität unter eigenem Key persistiert');

  const id2 = loadPlayerIdentity(storage, () => 0.99);
  eq(id2, id1, 'persistent: zweiter Load liefert dieselbe Identität');

  // Formatierter Code im Storage wird normalisiert wiederverwendet.
  const storage2 = memStorage();
  storage2.setItem(PLAYER_ID_STORAGE_KEY, JSON.stringify({
    playerId: 'p_aaaaaaaaaaaaaaaa', friendCode: 'abcd-2345', createdAt: 1700000000000
  }));
  eq(loadPlayerIdentity(storage2),
    { playerId: 'p_aaaaaaaaaaaaaaaa', friendCode: 'ABCD2345', createdAt: 1700000000000 },
    'gespeicherte Identität normalisiert übernommen');

  // Kaputtes Storage -> frische, gültige Identität, kein Wurf.
  for (const [label, broken] of [
    ['kaputtes JSON', '{nope'],
    ['falsche Typen', JSON.stringify({ playerId: 42, friendCode: 'x' })],
    ['Verwechsler-Code', JSON.stringify({ playerId: 'p_aaaaaaaaaaaaaaaa', friendCode: 'ABCI2345' })],
    ['playerId zu kurz', JSON.stringify({ playerId: 'p_abc', friendCode: 'ABCD2345' })]
  ]) {
    const s = memStorage();
    s.setItem(PLAYER_ID_STORAGE_KEY, broken);
    const fresh = loadPlayerIdentity(s, rng);
    ok(/^p_[0-9a-f]{16}$/.test(fresh.playerId) &&
       normalizeFriendCode(fresh.friendCode) === fresh.friendCode,
      `kaputtes Storage (${label}) -> frische Identität`);
    eq(loadPlayerIdentity(s), fresh, `frische Identität danach persistent (${label})`);
  }

  const throwing = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const fromThrowing = loadPlayerIdentity(throwing, rng);
  ok(/^p_[0-9a-f]{16}$/.test(fromThrowing.playerId), 'werfendes Storage -> Identität, kein Wurf');
  ok(/^p_[0-9a-f]{16}$/.test(loadPlayerIdentity(null, rng).playerId),
    'kein Storage -> Identität');
  const plain = {};
  const fromPlain = loadPlayerIdentity(plain, rng);
  eq(loadPlayerIdentity(plain), fromPlain, 'Plain-Object-Storage persistent');
  const badRng = loadPlayerIdentity(memStorage(), () => { throw new Error('x'); });
  ok(/^p_[0-9a-f]{16}$/.test(badRng.playerId), 'werfendes rng -> Fallback');
}

// --- Freunde-Modell: Status, Blockieren, Rückwärtskompatibilität --------------
{
  // Alte Einträge (V10.2: {name, code 6, addedAt}) -> status 'friend'.
  const legacy = sanitizeFriend({ name: 'Mia', code: 'cd4m8y', addedAt: 1700000000000 });
  eq(legacy, { name: 'Mia', code: 'CD4M8Y', status: 'friend', addedAt: 1700000000000 },
    'alter Eintrag rückwärtskompatibel');
  const storage = memStorage();
  storage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify([
    { name: 'Alt', code: 'AAAAAA' },
    { name: 'Neu', code: 'ABCD2345', status: 'pending-in', level: 12 }
  ]));
  eq(loadFriends(storage).map(f => [f.code, f.status]),
    [['AAAAAA', 'friend'], ['ABCD2345', 'pending-in']],
    'loadFriends mischt alt (6) und neu (8)');

  // Optionalfelder sanieren.
  const full = sanitizeFriend({
    name: '<b>Ben</b>', code: 'wxyz-6789', status: 'pending-out',
    playerId: 'p_bbbbbbbbbbbbbbbb', level: 500, characterId: 'Ninja',
    evil: { x: 1 }
  });
  eq(Object.keys(full).sort(),
    ['addedAt', 'characterId', 'code', 'level', 'name', 'playerId', 'status'],
    'exakt die dokumentierten Felder, Zusatzfelder verworfen');
  ok(full.code === 'WXYZ6789' && full.status === 'pending-out' && full.level === 99 &&
     full.characterId === 'ninja' && !/[<>]/.test(full.name), 'Felder saniert/gedeckelt');
  const stripped = sanitizeFriend({
    name: 'Eva', code: 'ABCD2345', status: 'verheiratet',
    playerId: 'kein-format', level: 'hoch', characterId: 'KEIN CHAR!'
  });
  ok(stripped.status === 'friend' && !('playerId' in stripped) &&
     !('level' in stripped) && !('characterId' in stripped),
    'ungültiger Status -> friend, ungültige Optionals fallen weg');
  ok(sanitizeFriend({ name: 'X', code: 'ABCI2345' }) === null, 'Verwechsler-Code -> null');
  ok(sanitizeFriend({ name: 'X', code: 'ABC234' }) === null ||
     sanitizeFriend({ name: 'X', code: 'ABC234' }).code === 'ABC234',
    '6-stelliger Code bleibt Raum-Code');

  // Status-Flows.
  let friends = [];
  friends = addFriend(friends, { name: 'Mia', code: 'ABCD2345', status: 'pending-out' });
  eq(friendCodesOf(friends), [], 'pending-out ist noch kein Freund');
  friends = setFriendStatus(friends, 'abcd-2345', 'friend');
  eq(friendCodesOf(friends), ['ABCD2345'], 'setFriendStatus -> friend');
  friends = addFriend(friends, { name: 'Ben', code: 'WXYZ6789', status: 'pending-in' });
  friends = addFriend(friends, { name: 'Ben', code: 'WXYZ6789', status: 'friend', level: 3 });
  ok(friends.length === 2 && friends[1].status === 'friend' && friends[1].level === 3,
    'Annehmen per addFriend(status friend) aktualisiert Eintrag');
  friends = addFriend(friends, { name: 'Ben Neu', code: 'WXYZ6789' });
  ok(friends[1].name === 'Ben Neu' && friends[1].status === 'friend',
    'addFriend ohne Status lässt Status in Ruhe');
  eq(setFriendStatus(friends, 'ZZZZ2345', 'friend'), friends, 'unbekannter Code unverändert');
  eq(setFriendStatus(friends, 'ABCD2345', 'kaputt'), friends, 'ungültiger Status unverändert');

  // Blockieren.
  friends = blockFriend(friends, 'ABCD2345');
  ok(isBlocked(friends, 'abcd-2345') === true, 'blockFriend vorhandener Eintrag');
  eq(friendCodesOf(friends), ['WXYZ6789'], 'Blockierte nicht in friendCodesOf');
  friends = blockFriend(friends, 'GHJK3456', 'Spam');
  ok(isBlocked(friends, 'GHJK3456') &&
     friends.find(f => f.code === 'GHJK3456').name === 'Spam',
    'blockFriend legt neuen Eintrag an');
  ok(isBlocked(friends, 'WXYZ6789') === false && isBlocked(friends, 'kaputt') === false,
    'isBlocked false für Freund/ungültig');
  friends = setFriendStatus(friends, 'ABCD2345', 'friend');
  ok(isBlocked(friends, 'ABCD2345') === false, 'Entblocken per setFriendStatus');
  friends = removeFriend(friends, 'ghjk-3456');
  ok(!friends.some(f => f.code === 'GHJK3456'), 'removeFriend mit formatiertem Code');

  // Max 50 gilt für alle Status zusammen.
  let many = [];
  for (let i = 0; i < MAX_FRIENDS; i++) {
    many = addFriend(many, { name: `F${i}`, code: friendCodeAt(i), status: 'pending-in' });
  }
  ok(many.length === MAX_FRIENDS, `max. ${MAX_FRIENDS} Einträge`);
  ok(addFriend(many, { name: 'X', code: 'ZZZZ2345' }).length === MAX_FRIENDS,
    'voll: neuer Freund abgelehnt');
  ok(blockFriend(many, 'ZZZZ2345').length === MAX_FRIENDS,
    'voll: neuer Block-Eintrag abgelehnt');
  ok(isBlocked(blockFriend(many, friendCodeAt(0)), friendCodeAt(0)),
    'voll: vorhandenen blockieren geht weiter');
  eq(sanitizeFriends([...many, { name: 'Y', code: 'ZZZZ2345' }]).length, MAX_FRIENDS,
    'sanitizeFriends deckelt auf MAX_FRIENDS');

  // Persistenz-Roundtrip mit Status.
  const store2 = memStorage();
  ok(saveFriends(store2, friends) === true, 'saveFriends ok');
  eq(loadFriends(store2), sanitizeFriends(friends), 'Roundtrip erhält Status/Felder');
}

// --- nur-Freunde über hostFriendCode -------------------------------------------
{
  const now = Date.now();
  const withHost = sanitizeLobby(baseLobby({
    visibility: 'friends', hostFriendCode: 'abcd-2345',
    createdAt: now, updatedAt: now
  }), now);
  ok(withHost.hostFriendCode === 'ABCD2345', 'hostFriendCode saniert aufgenommen');
  ok(!('hostFriendCode' in sanitizeLobby(baseLobby(), now)),
    'ohne hostFriendCode fehlt das Feld (V10.2-Form bleibt)');
  ok(!('hostFriendCode' in sanitizeLobby(baseLobby({ hostFriendCode: 'ABCI2345' }), now)),
    'ungültiger hostFriendCode wird weggelassen, Lobby bleibt');

  const lobbies = [
    baseLobby({ code: 'AAAAAA', hostName: 'Freundin', visibility: 'friends',
      hostFriendCode: 'ABCD2345', createdAt: now - 1000, updatedAt: now - 1000 }),
    baseLobby({ code: 'BBBBBB', hostName: 'Fremd', visibility: 'friends',
      hostFriendCode: 'WXYZ6789', createdAt: now - 500, updatedAt: now - 500 }),
    baseLobby({ code: 'CCCCCC', hostName: 'Offen', visibility: 'public',
      hostFriendCode: 'WXYZ6789', createdAt: now - 100, updatedAt: now - 100 }),
    baseLobby({ code: 'DDDDDD', hostName: 'AltFreund', visibility: 'friends',
      createdAt: now - 2000, updatedAt: now - 2000 })
  ];
  const codes = list => list.map(l => l.code);
  eq(codes(filterLobbies(lobbies)), ['CCCCCC'],
    'friends-Lobbys ohne Freundesliste unsichtbar');
  eq(codes(filterLobbies(lobbies, { friendCodes: ['ABCD2345'] })),
    ['AAAAAA', 'CCCCCC'],
    'friends-Lobby über hostFriendCode sichtbar, Freund zuerst');
  eq(codes(filterLobbies(lobbies, { friendCodes: ['abcd-2345'] })),
    ['AAAAAA', 'CCCCCC'], 'friendCodes formatiert/klein tolerant');
  eq(codes(filterLobbies(lobbies, { friendCodes: ['DDDDDD'] })),
    ['DDDDDD', 'CCCCCC'], 'alter Weg über Raum-Code geht weiter');
  eq(codes(filterLobbies(lobbies,
    { friendCodes: ['ABCD2345', 'DDDDDD'], friendsOnly: true })),
    ['AAAAAA', 'DDDDDD'], 'friendsOnly über hostFriendCode UND Raum-Code');
  eq(codes(filterLobbies(lobbies,
    { friendCodes: friendCodesOf([
        { name: 'Mia', code: 'ABCD2345', status: 'friend' },
        { name: 'Ben', code: 'WXYZ6789', status: 'pending-in' }
      ]) })),
    ['AAAAAA', 'CCCCCC'], 'pending-in macht friends-Lobby nicht sichtbar');
  eq(codes(filterLobbies(lobbies, { query: 'abcd' })), [],
    'Suche findet unsichtbare friends-Lobby nicht');
  eq(codes(filterLobbies(lobbies, { query: 'abcd', friendCodes: ['ABCD2345'] })),
    ['AAAAAA'], 'Suche trifft hostFriendCode');
}

// --- Fake-Peer-Broker (wie v10-2) ----------------------------------------------
function createFakeBroker() {
  const peers = new Map();
  let seq = 0;
  class FakeConn {
    constructor() { this.handlers = {}; this.open = false; this.closed = false; this.other = null; }
    on(ev, cb) { (this.handlers[ev] ??= []).push(cb); }
    emit(ev, arg) { for (const cb of this.handlers[ev] ?? []) cb(arg); }
    send(obj) {
      if (this.closed || !this.open) throw new Error('conn nicht offen');
      const data = JSON.parse(JSON.stringify(obj));
      const other = this.other;
      queueMicrotask(() => { if (other && !other.closed) other.emit('data', data); });
    }
    close() {
      if (this.closed) return;
      this.closed = true; this.open = false;
      const other = this.other;
      queueMicrotask(() => {
        this.emit('close');
        if (other && !other.closed) { other.closed = true; other.open = false; other.emit('close'); }
      });
    }
  }
  class FakePeer {
    constructor(id) {
      this.handlers = {}; this.id = id; this.destroyed = false;
      setTimeout(() => {
        if (this.destroyed) return;
        if (id && peers.has(id)) this.emit('error', { type: 'unavailable-id' });
        else {
          this.id = id ?? `fake-peer-${++seq}`;
          peers.set(this.id, this);
          this.emit('open', this.id);
        }
      }, 0);
    }
    on(ev, cb) { (this.handlers[ev] ??= []).push(cb); }
    emit(ev, arg) { for (const cb of this.handlers[ev] ?? []) cb(arg); }
    connect(targetId) {
      const conn = new FakeConn();
      setTimeout(() => {
        const target = peers.get(targetId);
        if (!target || target.destroyed) {
          this.emit('error', { type: 'peer-unavailable' });
          conn.emit('error', { type: 'peer-unavailable' });
          return;
        }
        const other = new FakeConn();
        conn.other = other; other.other = conn;
        target.emit('connection', other);
        setTimeout(() => {
          conn.open = true; other.open = true;
          other.emit('open'); conn.emit('open');
        }, 0);
      }, 0);
      return conn;
    }
    destroy() {
      this.destroyed = true;
      if (peers.get(this.id) === this) peers.delete(this.id);
    }
  }
  return { peerFactory: id => new FakePeer(id), peers };
}

const LEON = { name: 'Leon', friendCode: 'ABCD2345', playerId: 'p_aaaaaaaaaaaaaaaa', level: 7, characterId: 'ninja' };
const MIA = { name: 'Mia', friendCode: 'WXYZ6789', playerId: 'p_bbbbbbbbbbbbbbbb', level: 12, characterId: 'nova' };
const BEN = { name: 'Ben', friendCode: 'GHJK3456', playerId: 'p_cccccccccccccccc', level: 3, characterId: 'frost' };

async function directoryTests() {
  // Phase A: Directory + zwei Clients, Presence, Anfrage/Antwort/Einladung.
  {
    const broker = createFakeBroker();
    const opts = () => ({
      peerFactory: broker.peerFactory, heartbeatMs: 15, ttlMs: 1000,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());   // Leon, wird Directory
    const mia = createLobbyDirectory(opts());
    const ben = createLobbyDirectory(opts());

    const miaRequests = [], miaInvites = [];
    const leonResponses = [], benRequests = [], benResponses = [];
    const miaPresenceSeen = [];
    mia.onFriendRequest(p => miaRequests.push(p));
    mia.onFriendInvite(p => miaInvites.push(p));
    mia.onPresence(list => miaPresenceSeen.push(list.map(p => p.friendCode)));
    host.onFriendResponse(p => leonResponses.push(p));
    ben.onFriendRequest(p => benRequests.push(p));
    ben.onFriendResponse(p => benResponses.push(p));

    ok(await host.start() === 'directory', 'A: Leon claimt Directory');
    ok(host.registerPresence(LEON) === true, 'A: Host-Presence registriert');
    ok(await mia.start() === 'client' && await ben.start() === 'client',
      'A: Mia + Ben werden Clients');
    ok(mia.registerPresence(MIA) === true && ben.registerPresence(BEN) === true,
      'A: Client-Presence registriert');
    ok(mia.registerPresence({ friendCode: 'kaputt', name: 'X' }) === false,
      'A: ungültige Presence abgelehnt');
    await sleep(50);

    let presence = await mia.requestPresence();
    eq(presence.map(p => p.friendCode).sort(),
      [LEON.friendCode, MIA.friendCode, BEN.friendCode].sort(),
      'A: Presence-Liste zeigt alle drei');
    const miaEntry = presence.find(p => p.friendCode === MIA.friendCode);
    eq(miaEntry, { friendCode: MIA.friendCode, name: 'Mia', level: 12, characterId: 'nova', online: true },
      'A: Presence-Eintrag exakt {friendCode,name,level,characterId,online}');
    ok(miaPresenceSeen.some(codes => codes.includes(BEN.friendCode)),
      'A: onPresence-Callback feuert');
    presence = await host.requestPresence();
    ok(presence.length === 3, 'A: Host sieht Presence auch');
    ok(ben.presenceList().length === 3, 'A: presenceList() synchron aktuell');

    // Anfrage Client -> Client, Antwort annehmen Client -> Directory-Host.
    ok(await mia.sendFriendRequest(BEN.friendCode, MIA) === true,
      'A: Anfrage Mia->Ben zugestellt');
    await sleep(30);
    ok(benRequests.length === 1 &&
       benRequests[0].from.friendCode === MIA.friendCode &&
       benRequests[0].from.name === 'Mia' &&
       benRequests[0].from.playerId === MIA.playerId &&
       benRequests[0].toFriendCode === BEN.friendCode,
      'A: Ben bekommt Anfrage mit Absender-Daten');
    ok(await ben.respondFriendRequest(MIA.friendCode, BEN, true) === true,
      'A: Antwort Ben->Mia zugestellt');
    await sleep(30);
    // (Mia hat keinen Response-Callback registriert – Ben->Leon unten prüft Payload.)

    ok(await host.sendFriendRequest(MIA.friendCode, LEON) === true,
      'A: Anfrage Host->Mia zugestellt');
    await sleep(30);
    ok(miaRequests.length === 1 && miaRequests[0].from.friendCode === LEON.friendCode,
      'A: Mia bekommt Host-Anfrage');
    ok(await mia.respondFriendRequest(LEON.friendCode, MIA, true) === true,
      'A: Antwort Mia->Host zugestellt');
    await sleep(30);
    ok(leonResponses.length === 1 && leonResponses[0].accepted === true &&
       leonResponses[0].from.friendCode === MIA.friendCode,
      'A: Host bekommt Annahme');

    // Ablehnen.
    ok(await mia.sendFriendRequest(BEN.friendCode, MIA) === true, 'A: zweite Anfrage');
    await sleep(30);
    ok(await ben.respondFriendRequest(MIA.friendCode, BEN, false) === true,
      'A: Ablehnung zugestellt');
    await sleep(30);
    ok(benRequests.length === 2, 'A: Ben bekam beide Anfragen');

    // Einladung mit Raum-Code.
    ok(await ben.sendFriendInvite(MIA.friendCode, BEN, 'snr-ab3k9z') === true,
      'A: Einladung Ben->Mia zugestellt');
    await sleep(30);
    ok(miaInvites.length === 1 && miaInvites[0].lobbyCode === 'AB3K9Z' &&
       miaInvites[0].from.friendCode === BEN.friendCode,
      'A: Mia bekommt Einladung mit normalisiertem Raum-Code');
    ok(await ben.sendFriendInvite(MIA.friendCode, BEN, 'kaputt!') === false,
      'A: Einladung mit ungültigem Raum-Code -> false');
    ok(await ben.sendFriendRequest(BEN.friendCode, BEN) === false,
      'A: Anfrage an sich selbst -> false');
    ok(await ben.sendFriendRequest('kaputt', BEN) === false,
      'A: Anfrage an ungültigen Code -> false');

    // Offline-Empfänger.
    ok(await mia.sendFriendRequest('ZZZZ2345', MIA) === false,
      'A: offline-Empfänger -> false');
    ok(await host.sendFriendInvite('ZZZZ2345', LEON, 'AB3K9Z') === false,
      'A: Host-Einladung an offline -> false');

    // Blockieren: Mia blockiert Ben -> dessen Anfrage/Einladung verworfen.
    eq(mia.setBlockedCodes([BEN.friendCode, 'kaputt', 'ghjk-3456']),
      [BEN.friendCode], 'A: setBlockedCodes normalisiert + dedupliziert');
    const reqBefore = miaRequests.length, invBefore = miaInvites.length;
    await ben.sendFriendRequest(MIA.friendCode, BEN);
    await ben.sendFriendInvite(MIA.friendCode, BEN, 'AB3K9Z');
    await sleep(40);
    ok(miaRequests.length === reqBefore && miaInvites.length === invBefore,
      'A: blockierter Absender verworfen (Anfrage + Einladung)');
    mia.setBlockedCodes([]);
    ok(await ben.sendFriendRequest(MIA.friendCode, BEN) === true, 'A: entblockt sendet wieder');
    await sleep(30);
    ok(miaRequests.length === reqBefore + 1, 'A: nach Entblocken kommt Anfrage an');

    // Blockieren auf dem Directory-Host (Empfänger = Host).
    host.setBlockedCodes([BEN.friendCode]);
    const hostReq = [];
    host.onFriendRequest(p => hostReq.push(p));
    await ben.sendFriendRequest(LEON.friendCode, BEN);
    await sleep(40);
    eq(hostReq.length, 0, 'A: Host verwirft blockierten Absender');
    host.setBlockedCodes([]);
    await ben.sendFriendRequest(LEON.friendCode, BEN);
    await sleep(30);
    ok(hostReq.length === 1, 'A: Host empfängt nach Entblocken');

    // Abmelden eines Callbacks.
    const off = mia.onFriendRequest(() => { throw new Error('darf nicht laufen'); });
    off();
    await ben.sendFriendRequest(MIA.friendCode, BEN);
    await sleep(30);
    ok(true, 'A: abgemeldeter Callback feuert nicht');

    mia.stop(); ben.stop(); host.stop();
    eq(await mia.requestPresence(), [], 'A: nach stop Presence leer');
    ok(await mia.sendFriendRequest(BEN.friendCode, MIA) === false,
      'A: nach stop Senden -> false');
  }

  // Phase B: Raw-Client – Spoofing + böse Payloads.
  {
    const broker = createFakeBroker();
    const opts = () => ({
      peerFactory: broker.peerFactory, heartbeatMs: 15, ttlMs: 1000,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());
    const mia = createLobbyDirectory(opts());
    const miaRequests = [], miaInvites = [], miaResponses = [];
    mia.onFriendRequest(p => miaRequests.push(p));
    mia.onFriendInvite(p => miaInvites.push(p));
    mia.onFriendResponse(p => miaResponses.push(p));
    ok(await host.start() === 'directory', 'B: Host claimt');
    host.registerPresence(LEON);
    ok(await mia.start() === 'client', 'B: Mia Client');
    mia.registerPresence(MIA);
    await sleep(40);

    const rawPeer = broker.peerFactory(null);
    await new Promise(r => rawPeer.on('open', r));
    const rawConn = rawPeer.connect(DIRECTORY_PEER_ID);
    await new Promise(r => rawConn.on('open', r));
    const acks = [];
    rawConn.on('data', msg => { if (msg?.type === 'friend-ack') acks.push(msg); });

    // Ohne eigene Presence: Absender-Code behaupten geht nicht.
    rawConn.send({ type: 'friend-request', id: 'spoof1',
      toFriendCode: MIA.friendCode, from: { ...LEON } });
    // Presence von Mia übernehmen geht nicht (gehört ihrer Verbindung).
    rawConn.send({ type: 'presence-register',
      presence: { friendCode: MIA.friendCode, name: 'FakeMia', level: 99, characterId: 'nova' } });
    // Presence des Hosts übernehmen geht auch nicht.
    rawConn.send({ type: 'presence-register',
      presence: { friendCode: LEON.friendCode, name: 'FakeLeon', level: 99, characterId: 'ninja' } });
    await sleep(50);
    eq(miaRequests.length, 0, 'B: Spoof ohne Presence verworfen');
    ok(acks.some(a => a.id === 'spoof1' && a.delivered === false),
      'B: Spoof bekommt delivered=false');
    let presence = await host.requestPresence();
    ok(presence.find(p => p.friendCode === MIA.friendCode)?.name === 'Mia' &&
       presence.find(p => p.friendCode === LEON.friendCode)?.name === 'Leon',
      'B: fremde Presence kann nicht übernommen werden');

    // Eigene Presence, aber fremden Absender-Code behaupten.
    rawConn.send({ type: 'presence-register',
      presence: { friendCode: 'EVA23456', name: 'Eva', level: 5, characterId: 'frost' } });
    await sleep(30);
    rawConn.send({ type: 'friend-request', id: 'spoof2',
      toFriendCode: MIA.friendCode, from: { ...LEON } });
    await sleep(40);
    eq(miaRequests.length, 0, 'B: Absender != eigene Presence verworfen');
    ok(acks.some(a => a.id === 'spoof2' && a.delivered === false),
      'B: delivered=false bei Absender-Mismatch');

    // Böse, aber formal eigene Payload: wird hart saniert zugestellt.
    rawConn.send({ type: 'friend-request', id: 'evil1',
      toFriendCode: MIA.friendCode,
      from: { name: '<script>alert(1)</script>Eva\u0000\u202E', friendCode: 'EVA23456',
        playerId: 'kein-format', level: 9999, characterId: 'KEIN CHAR!', evil: 1 } });
    await sleep(40);
    ok(miaRequests.length === 1, 'B: eigene Anfrage kommt an');
    const evilFrom = miaRequests[0].from;
    ok(!/[<>&"'`]/.test(evilFrom.name) && evilFrom.name.length <= 16 &&
       evilFrom.level === 99 && evilFrom.characterId === '' &&
       !('playerId' in evilFrom) && !('evil' in evilFrom),
      `B: böse Payload saniert: ${JSON.stringify(evilFrom)}`);
    ok(acks.some(a => a.id === 'evil1' && a.delivered === true),
      'B: sanierte Zustellung bestätigt');

    // Ungültige Nachrichten werden verworfen.
    rawConn.send({ type: 'friend-invite', id: 'bad1',
      toFriendCode: MIA.friendCode,
      from: { name: 'Eva', friendCode: 'EVA23456' }, lobbyCode: 'kaputt!' });
    rawConn.send({ type: 'friend-response', id: 'bad2',
      toFriendCode: MIA.friendCode,
      from: { name: 'Eva', friendCode: 'EVA23456' }, accepted: 'ja' });
    rawConn.send({ type: 'friend-request', id: 'bad3',
      toFriendCode: 'ABCI2345',
      from: { name: 'Eva', friendCode: 'EVA23456' } });
    rawConn.send({ type: 'friend-request', id: 'bad4',
      toFriendCode: MIA.friendCode,
      from: { name: '<><>', friendCode: 'EVA23456' } });
    rawConn.send(null); rawConn.send('müll'); rawConn.send({ type: 42 });
    await sleep(50);
    eq(miaInvites.length + miaResponses.length, 0,
      'B: ungültige Einladung/Antwort verworfen');
    eq(miaRequests.length, 1, 'B: ungültige Anfragen verworfen');
    ok(['bad1', 'bad2', 'bad3', 'bad4'].every(id =>
      acks.some(a => a.id === id && a.delivered === false)),
      'B: alle ungültigen mit delivered=false quittiert');

    rawConn.close(); rawPeer.destroy();
    await sleep(40);
    presence = await host.requestPresence();
    ok(!presence.some(p => p.friendCode === 'EVA23456'),
      'B: Presence verschwindet bei Verbindungsende');
    mia.stop(); host.stop();
  }

  // Phase C: Presence-TTL ohne Heartbeat + Auto-Start.
  {
    const broker = createFakeBroker();
    let t = Date.now();
    const opts = () => ({
      peerFactory: broker.peerFactory, now: () => t,
      heartbeatMs: 10000, ttlMs: 1000,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());
    const mia = createLobbyDirectory(opts());
    ok(await host.start() === 'directory', 'C: Host claimt');
    host.registerPresence(LEON);
    ok(await mia.start() === 'client', 'C: Mia Client');
    mia.registerPresence(MIA);
    await sleep(40);
    ok((await host.requestPresence()).some(p => p.friendCode === MIA.friendCode),
      'C: Presence gelistet');
    t += 2000; // TTL überschritten, kein Heartbeat-Tick (10s)
    const after = await host.requestPresence();
    ok(!after.some(p => p.friendCode === MIA.friendCode) &&
       after.some(p => p.friendCode === LEON.friendCode),
      'C: Client-Presence läuft ab, Host bleibt');
    ok(await host.sendFriendRequest(MIA.friendCode, LEON) === false,
      'C: abgelaufene Presence = offline -> false');
    // Mia frischt per requestPresence selbst auf.
    const refreshed = await mia.requestPresence();
    ok(refreshed.some(p => p.friendCode === MIA.friendCode),
      'C: requestPresence registriert eigene Presence neu');
    mia.stop(); host.stop();
  }
  {
    // registerPresence vor start(): startet automatisch, wird Directory.
    const broker = createFakeBroker();
    const solo = createLobbyDirectory({
      peerFactory: broker.peerFactory, heartbeatMs: 15,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    ok(solo.registerPresence(LEON) === true, 'C: Presence vor Start akzeptiert');
    const presence = await solo.requestPresence();
    ok(solo.role() === 'directory' &&
       presence.some(p => p.friendCode === LEON.friendCode),
      'C: Auto-Start, eigene Presence sichtbar');
    // Senden ohne vorherige Presence-Registrierung registriert aus from.
    const broker2 = createFakeBroker();
    const host2 = createLobbyDirectory({
      peerFactory: broker2.peerFactory, heartbeatMs: 15,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const mia2 = createLobbyDirectory({
      peerFactory: broker2.peerFactory, heartbeatMs: 15,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    await host2.start(); host2.registerPresence(LEON);
    await mia2.start();
    ok(await mia2.sendFriendRequest(LEON.friendCode, MIA) === true,
      'C: Senden registriert eigene Presence aus from');
    ok((await host2.requestPresence()).some(p => p.friendCode === MIA.friendCode),
      'C: Absender danach in Presence-Liste');
    solo.stop(); mia2.stop(); host2.stop();
  }

  // Phase D: Fehler -> offline, wirft nie.
  {
    const broken = createLobbyDirectory({
      peerFactory: () => { throw new Error('kaputt'); },
      connectTimeoutMs: 500, requestTimeoutMs: 500
    });
    ok(broken.registerPresence(LEON) === true, 'D: Presence lokal akzeptiert');
    eq(await broken.requestPresence(), [], 'D: offline Presence -> []');
    ok(await broken.sendFriendRequest(MIA.friendCode, LEON) === false,
      'D: offline Senden -> false');
    broken.stop();
  }
}

try {
  await directoryTests();
  console.log(`v10-3-friends: ${n} Checks OK`);
  process.exit(0);
} catch (err) {
  console.error(`v10-3-friends FEHLER nach ${n} Checks:`, err);
  process.exit(1);
}
