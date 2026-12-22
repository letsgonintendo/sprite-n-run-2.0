// V10.2 Lobby: Sanitierung, Registry, Filter, Freunde, Invite-Links,
// Directory-Flow mit Fake-Peers (Claim/Client/Heartbeat/Ablauf/Takeover).
import assert from 'node:assert/strict';
import {
  LOBBY_VISIBILITIES, LOBBY_ITEM_PRESETS, DIRECTORY_PEER_ID,
  LOBBY_MAX_LIST, MAX_FRIENDS, FRIENDS_STORAGE_KEY,
  sanitizeLobby, createLobbyRegistry, filterLobbies,
  loadFriends, saveFriends, addFriend, removeFriend,
  buildInviteLink, parseInviteCode, createLobbyDirectory
} from '../src/lobby.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codeAt = i => {
  let code = '';
  let x = i;
  for (let k = 0; k < 6; k++) { code += ALPHABET[x % ALPHABET.length]; x = Math.floor(x / ALPHABET.length); }
  return code;
};
const baseLobby = (over = {}) => ({
  code: 'AB3K9Z', hostName: 'Leon', mapId: 'grassland',
  starsToWin: 5, lives: 5, roundsToWin: 2, itemPreset: 'alle',
  players: 1, visibility: 'public', characterId: 'ninja', level: 7,
  ...over
});

// --- Konstanten -------------------------------------------------------------
eq(LOBBY_VISIBILITIES.map(v => v.id), ['public', 'friends', 'code', 'private'],
  'vier Sichtbarkeiten');
ok(LOBBY_VISIBILITIES.every(v => v.label && v.desc), 'deutsche Labels + Beschreibung');
eq(LOBBY_ITEM_PRESETS.map(p => p.id), ['alle', 'keine', 'klassiker', 'custom'],
  'vier Item-Presets');
ok(DIRECTORY_PEER_ID === 'snr-lobby-directory-v1', 'Directory-ID');

// --- sanitizeLobby: gültig + Defaults + Deckel ------------------------------
{
  const now = 1_700_000_000_000;
  const lobby = sanitizeLobby(baseLobby({ createdAt: now - 5000, updatedAt: now - 1000 }), now);
  ok(lobby && lobby.code === 'AB3K9Z' && lobby.hostName === 'Leon', 'gültige Lobby');
  ok(lobby.maxPlayers === 2 && lobby.region === null, 'maxPlayers/region-Default');
  eq(Object.keys(lobby).sort(), [
    'characterId', 'code', 'createdAt', 'hostName', 'itemPreset', 'level',
    'lives', 'mapId', 'maxPlayers', 'players', 'region', 'roundsToWin',
    'starsToWin', 'updatedAt', 'visibility'
  ], 'exakt die dokumentierten Felder');

  ok(sanitizeLobby(baseLobby({ code: ' snr-ab3k9z ' }), now).code === 'AB3K9Z',
    'Code normalisiert (Präfix/Kleinschreibung)');
  ok(sanitizeLobby(baseLobby({ mapId: ' CyberCity ' }), now).mapId === 'cybercity',
    'mapId normalisiert');
  ok(sanitizeLobby(baseLobby({ lives: 'Infinity' }), now).lives === 'Infinity', 'lives Infinity');
  ok(sanitizeLobby(baseLobby({ lives: Infinity }), now).lives === 'Infinity', 'lives Infinity (Zahl)');
  ok(sanitizeLobby(baseLobby({ lives: 'infinity' }), now).lives === 'Infinity', 'lives infinity klein');

  const clamped = sanitizeLobby(baseLobby({
    starsToWin: 500, lives: 0, roundsToWin: -3, players: 9, level: 1234,
    createdAt: now + 10 ** 12, updatedAt: now + 10 ** 12
  }), now);
  ok(clamped.starsToWin === 99 && clamped.lives === 1 && clamped.roundsToWin === 1,
    'Werte auf 1..99 gedeckelt');
  ok(clamped.players === 2 && clamped.level === 99, 'players/level gedeckelt');
  ok(clamped.createdAt === now && clamped.updatedAt === now, 'Zeitstempel auf now gedeckelt');

  const defaults = sanitizeLobby({
    code: 'AB3K9Z', hostName: 'Leon', mapId: 'ice', starsToWin: 3,
    lives: 3, roundsToWin: 1, itemPreset: 'keine', visibility: 'code'
  }, now);
  ok(defaults.players === 1 && defaults.level === 1 && defaults.characterId === '' &&
     defaults.createdAt === now && defaults.updatedAt === now, 'Defaults für Kosmetik');
  ok(sanitizeLobby(baseLobby({ characterId: 'KEIN CHAR!' }), now).characterId === '',
    'ungültige characterId verworfen statt Lobby abzulehnen');
  ok(sanitizeLobby(baseLobby({ region: 'EU-West' }), now).region === 'EU-West', 'region ok');
  ok(sanitizeLobby(baseLobby({ region: '<b>EU</b> '.repeat(10) }), now).region.length <= 16,
    'region gedeckelt + HTML raus');

  // Fremde Zusatzfelder / Objekte werden nie durchgereicht.
  const foreign = JSON.parse(JSON.stringify(baseLobby()));
  foreign.evil = { nested: true };
  foreign.__proto__ = { polluted: true };
  const cleanForeign = sanitizeLobby(foreign, now);
  ok(!('evil' in cleanForeign) && !({}).polluted, 'Zusatzfelder verworfen, kein Proto-Pollution');
}

// --- sanitizeLobby: ungültig -> null, XSS -----------------------------------
{
  const now = Date.now();
  for (const [raw, msg] of [
    [null, 'null'], [undefined, 'undefined'], [[], 'Array'], ['AB3K9Z', 'String'],
    [baseLobby({ code: 'AB3K9' }), 'Code zu kurz'],
    [baseLobby({ code: 'AB3K90' }), 'Code mit 0 (Verwechsler)'],
    [baseLobby({ code: 'AB3K9O' }), 'Code mit O (Verwechsler)'],
    [baseLobby({ code: 123456 }), 'Code keine Zahl'],
    [baseLobby({ hostName: '' }), 'Host leer'],
    [baseLobby({ hostName: '<><>' }), 'Host nur HTML-Zeichen'],
    [baseLobby({ hostName: 42 }), 'Host keine Zahl'],
    [baseLobby({ mapId: 'gras land' }), 'mapId mit Leerzeichen'],
    [baseLobby({ mapId: 'gras_land' }), 'mapId mit Unterstrich'],
    [baseLobby({ mapId: '-grassland' }), 'mapId beginnt mit Bindestrich'],
    [baseLobby({ mapId: 'a'.repeat(33) }), 'mapId zu lang'],
    [baseLobby({ starsToWin: '5' }), 'starsToWin als String'],
    [baseLobby({ starsToWin: NaN }), 'starsToWin NaN'],
    [baseLobby({ lives: 'viele' }), 'lives ungültig'],
    [baseLobby({ lives: null }), 'lives null'],
    [baseLobby({ roundsToWin: undefined }), 'roundsToWin fehlt'],
    [baseLobby({ itemPreset: 'alles' }), 'itemPreset unbekannt'],
    [baseLobby({ visibility: 'offen' }), 'visibility unbekannt'],
    [baseLobby({ players: '1' }), 'players als String']
  ]) {
    ok(sanitizeLobby(raw, now) === null, `ungültig -> null: ${msg}`);
  }

  const xss = sanitizeLobby(baseLobby({ hostName: '<script>alert(1)</script>' }), now);
  ok(xss && !/[<>&"'`]/.test(xss.hostName) && xss.hostName.length <= 16,
    `XSS-Hostname entschärft: ${xss?.hostName}`);
  const ctrl = sanitizeLobby(baseLobby({ hostName: 'Le\u0000on\u202E\u200B X' }), now);
  ok(ctrl.hostName === 'Leon X', 'Control-/Bidi-Zeichen entfernt');
  const long = sanitizeLobby(baseLobby({ hostName: 'A'.repeat(40) }), now);
  ok(long.hostName.length === 16, 'Hostname max. 16');
}

// --- Registry: register/heartbeat/Ablauf/remove -----------------------------
{
  let t = 1_700_000_000_000;
  const registry = createLobbyRegistry({ now: () => t, ttlMs: 45000 });
  ok(registry.register(baseLobby({ visibility: 'offen' })) === null, 'ungültig nicht registriert');
  ok(registry.size() === 0, 'Registry leer');

  const first = registry.register(baseLobby({ createdAt: t - 10000, updatedAt: t - 10000 }));
  ok(first && first.updatedAt === t && first.createdAt === t - 10000,
    'register stempelt updatedAt auf Empfangszeit');
  ok(registry.size() === 1 && registry.get('snr-ab3k9z').code === 'AB3K9Z', 'get normalisiert');

  t += 5000;
  const replaced = registry.register(baseLobby({ hostName: 'Leon2', starsToWin: 10 }));
  ok(registry.size() === 1 && replaced.hostName === 'Leon2' && replaced.starsToWin === 10,
    'gleicher Code ersetzt');
  ok(replaced.createdAt === t - 15000, 'createdAt bleibt beim Ersetzen frühester Wert');

  // Kopien: Mutation außen ändert Registry nicht.
  const listed = registry.list();
  listed[0].hostName = 'Gehackt';
  ok(registry.get('AB3K9Z').hostName === 'Leon2', 'list() gibt Kopien');

  ok(registry.heartbeat('ZZZZZZ') === false, 'Heartbeat unbekannt -> false');
  ok(registry.heartbeat('AB3K9Z') === true, 'Heartbeat ok');
  t += 45000; // genau TTL seit Heartbeat: noch lebendig
  ok(registry.size() === 1, 'bei exakt TTL noch da');
  t += 1; // TTL überschritten
  ok(registry.size() === 0 && registry.list().length === 0, 'nach TTL abgelaufen');
  ok(registry.heartbeat('AB3K9Z') === false, 'Heartbeat belebt Abgelaufenes nicht');

  registry.register(baseLobby());
  registry.register(baseLobby({ code: 'CD4M8Y', hostName: 'Mia' }));
  ok(registry.size() === 2, 'zwei Lobbys');
  ok(registry.remove('cd4m8y') === true && registry.remove('CD4M8Y') === false, 'remove');
  t += 46000;
  ok(registry.prune() === 1 && registry.size() === 0, 'prune zählt Entfernte');
}

// --- filterLobbies ------------------------------------------------------------
{
  const now = Date.now();
  const mk = (over, ageMs) => baseLobby({
    createdAt: now - ageMs, updatedAt: now - ageMs, ...over
  });
  const lobbies = [
    mk({ code: 'AAAAAA', hostName: 'Alt', mapId: 'ice' }, 30000),
    mk({ code: 'BBBBBB', hostName: 'Neu', mapId: 'castle', starsToWin: 10, lives: 'Infinity', roundsToWin: 3, itemPreset: 'keine' }, 10000),
    mk({ code: 'CCCCCC', hostName: 'Freundin', visibility: 'friends' }, 20000),
    mk({ code: 'DDDDDD', hostName: 'Geheim', visibility: 'private' }, 1000),
    mk({ code: 'EEEEEE', hostName: 'CodeOnly', visibility: 'code' }, 1000),
    mk({ code: 'FFFFFF', hostName: 'FremdFriends', visibility: 'friends' }, 1000),
    { kaputt: true },
    mk({ code: 'BBBBBB', hostName: 'Neu', mapId: 'castle', starsToWin: 10, lives: 'Infinity', roundsToWin: 3, itemPreset: 'keine' }, 5000) // Duplikat, neuer
  ];
  const codes = list => list.map(l => l.code);

  eq(codes(filterLobbies(lobbies)), ['BBBBBB', 'AAAAAA'],
    'ohne Freunde: nur public, neueste zuerst, Duplikat/ungültig raus');
  eq(codes(filterLobbies(lobbies, { friendCodes: ['CCCCCC'] })),
    ['CCCCCC', 'BBBBBB', 'AAAAAA'], 'friends-Lobby nur für Freunde, Freunde zuerst');
  eq(codes(filterLobbies(lobbies, { friendCodes: new Set(['snr-cccccc']) })),
    ['CCCCCC', 'BBBBBB', 'AAAAAA'], 'friendCodes als Set + Präfix ok');
  eq(codes(filterLobbies(lobbies, { friendCodes: ['AAAAAA', 'CCCCCC'], friendsOnly: true })),
    ['CCCCCC', 'AAAAAA'], 'friendsOnly: nur Freunde-Lobbys');
  ok(!codes(filterLobbies(lobbies, { friendCodes: ['DDDDDD', 'EEEEEE'] }))
      .some(c => c === 'DDDDDD' || c === 'EEEEEE'),
    'private/code nie in Liste, auch nicht für Freunde');

  eq(codes(filterLobbies(lobbies, { mapId: 'ice' })), ['AAAAAA'], 'Filter mapId');
  eq(codes(filterLobbies(lobbies, { mapId: 'any', starsToWin: null })).length, 2,
    "'any'/null = egal");
  eq(codes(filterLobbies(lobbies, { starsToWin: 10 })), ['BBBBBB'], 'Filter starsToWin');
  eq(codes(filterLobbies(lobbies, { starsToWin: '10' })), ['BBBBBB'], 'Filter Zahl als String');
  eq(codes(filterLobbies(lobbies, { lives: 'Infinity' })), ['BBBBBB'], 'Filter lives Infinity');
  eq(codes(filterLobbies(lobbies, { lives: Infinity })), ['BBBBBB'], 'Filter lives Infinity-Zahl');
  eq(codes(filterLobbies(lobbies, { roundsToWin: 3 })), ['BBBBBB'], 'Filter roundsToWin');
  eq(codes(filterLobbies(lobbies, { itemPreset: 'keine' })), ['BBBBBB'], 'Filter itemPreset');
  eq(codes(filterLobbies(lobbies, { visibility: 'public' })), ['BBBBBB', 'AAAAAA'],
    'Filter visibility public');
  eq(codes(filterLobbies(lobbies, { visibility: 'friends', friendCodes: ['CCCCCC'] })),
    ['CCCCCC'], 'Filter visibility friends');
  eq(codes(filterLobbies(lobbies, { visibility: 'private' })), [],
    'Filter visibility private bleibt leer');
  eq(codes(filterLobbies(lobbies, { query: 'neu' })), ['BBBBBB'], 'Suche Hostname');
  eq(codes(filterLobbies(lobbies, { query: 'aaaa' })), ['AAAAAA'], 'Suche Code');
  eq(codes(filterLobbies(lobbies, { query: 'ICE' })), ['AAAAAA'], 'Suche Map');
  eq(codes(filterLobbies(lobbies, { query: 'gibtsnicht' })), [], 'Suche ohne Treffer');
  eq(filterLobbies(null), [], 'kein Array -> []');
  eq(filterLobbies(lobbies, { mapId: 'ice', starsToWin: 10 }), [], 'Kriterien kombiniert (UND)');
}

// --- Freunde: CRUD + Persistenz ----------------------------------------------
{
  let friends = [];
  friends = addFriend(friends, { name: 'Mia', code: 'snr-cd4m8y' });
  eq(friends.map(f => [f.name, f.code]), [['Mia', 'CD4M8Y']], 'addFriend normalisiert');
  friends = addFriend(friends, { name: 'Mia Neu', code: 'CD4M8Y' });
  ok(friends.length === 1 && friends[0].name === 'Mia Neu', 'Dedupe per Code, Name aktualisiert');
  friends = addFriend(friends, { name: '<b>Ben</b>', code: 'GH5N7P' });
  ok(friends[1].name === 'bBenb', 'Freund-Name saniert');
  eq(addFriend(friends, { name: 'X', code: 'kaputt!' }), friends, 'ungültiger Freund abgelehnt');
  ok(friends.length === 2, 'Eingabe nicht mutiert (neues Array)');

  let many = [];
  for (let i = 0; i < MAX_FRIENDS + 5; i++) many = addFriend(many, { name: `F${i}`, code: codeAt(i) });
  ok(many.length === MAX_FRIENDS, `max. ${MAX_FRIENDS} Freunde`);
  many = addFriend(many, { name: 'Umbenannt', code: codeAt(0) });
  ok(many[0].name === 'Umbenannt', 'Umbenennen geht auch bei voller Liste');

  friends = removeFriend(friends, 'snr-cd4m8y');
  eq(friends.map(f => f.code), ['GH5N7P'], 'removeFriend');
  eq(removeFriend(friends, 'ZZZZZZ'), friends, 'removeFriend unbekannt = unverändert');

  const store = new Map();
  const storage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v)
  };
  ok(saveFriends(storage, friends) === true, 'saveFriends ok');
  ok(store.has(FRIENDS_STORAGE_KEY), 'Storage-Key benutzt');
  eq(loadFriends(storage).map(f => f.code), ['GH5N7P'], 'loadFriends Roundtrip');

  store.set(FRIENDS_STORAGE_KEY, '{kaputt');
  eq(loadFriends(storage), [], 'kaputtes JSON -> []');
  store.set(FRIENDS_STORAGE_KEY, JSON.stringify([{ name: 'A', code: 'AAAAAA' }, { name: 'B', code: 'AAAAAA' }, { x: 1 }]));
  eq(loadFriends(storage).map(f => f.code), ['AAAAAA'], 'loadFriends saniert + dedupliziert');
  const throwing = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  eq(loadFriends(throwing), [], 'werfendes Storage load -> []');
  ok(saveFriends(throwing, friends) === false, 'werfendes Storage save -> false');
  eq(loadFriends(null), [], 'kein Storage -> []');
}

// --- Invite-Link ---------------------------------------------------------------
{
  ok(buildInviteLink('https://example.com/spiel/', 'ab3k9z') ===
     'https://example.com/spiel/?lobby=AB3K9Z', 'Invite-Link einfach');
  ok(buildInviteLink('https://example.com/?foo=1&lobby=ZZZZZZ#start', 'AB3K9Z') ===
     'https://example.com/?foo=1&lobby=AB3K9Z#start', 'Query/Hash bleiben, lobby ersetzt');
  ok(buildInviteLink('', 'AB3K9Z') === '?lobby=AB3K9Z', 'Invite ohne Basis');
  ok(buildInviteLink('https://example.com/', 'kaputt!') === null, 'Invite ungültiger Code -> null');

  ok(parseInviteCode('https://example.com/?lobby=AB3K9Z') === 'AB3K9Z', 'parse URL');
  ok(parseInviteCode('?lobby=snr-ab3k9z&foo=1') === 'AB3K9Z', 'parse Query mit Präfix');
  ok(parseInviteCode('#lobby=AB3K9Z') === 'AB3K9Z', 'parse Hash');
  ok(parseInviteCode('lobby=AB3K9Z') === 'AB3K9Z', 'parse nackte Query');
  ok(parseInviteCode('https://example.com/?foo=1') === null, 'parse ohne lobby -> null');
  ok(parseInviteCode('?lobby=XXXX') === null, 'parse ungültiger Code -> null');
  ok(parseInviteCode(null) === null && parseInviteCode(42) === null, 'parse Nicht-String -> null');
  const link = buildInviteLink('https://letsgonintendo.github.io/star-hop-pvp/', 'GH5N7P');
  ok(parseInviteCode(link) === 'GH5N7P', 'Invite Roundtrip');
}

// --- Fake-Peer-Broker -----------------------------------------------------------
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

async function directoryTests() {
  // Phase A: Claim, Client, Publish, Liste, private, Heartbeat, Unpublish.
  {
    const broker = createFakeBroker();
    let t = Date.now();
    const opts = () => ({
      peerFactory: broker.peerFactory, now: () => t,
      heartbeatMs: 15, ttlMs: 1000, connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());
    const client = createLobbyDirectory(opts());
    const seenByClient = [];
    client.onList(list => seenByClient.push(list.map(l => l.code)));

    ok(await host.start() === 'directory' && host.role() === 'directory',
      'Erster claimt Directory-ID');
    ok(host.publish(baseLobby({ code: 'AAAAAA', hostName: 'Host' })) === true,
      'Directory-Host veröffentlicht eigene Lobby');
    ok(await client.start() === 'client' && client.role() === 'client',
      'Zweiter wird Client (unavailable-id)');
    ok(client.publish(baseLobby({ code: 'BBBBBB', hostName: 'Gast', visibility: 'friends' })) === true,
      'Client veröffentlicht friends-Lobby');
    await sleep(40);

    let list = await client.requestList();
    eq(list.map(l => l.code).sort(), ['AAAAAA', 'BBBBBB'], 'Client sieht beide Lobbys');
    ok(seenByClient.some(codes => codes.includes('BBBBBB')), 'onList-Callback feuert');
    list = await host.requestList();
    eq(list.map(l => l.code).sort(), ['AAAAAA', 'BBBBBB'], 'Host sieht beide Lobbys');

    // private/code werden nie veröffentlicht.
    ok(client.publish(baseLobby({ code: 'CCCCCC', visibility: 'private' })) === false,
      'private publish -> false');
    ok(client.publish(baseLobby({ code: 'DDDDDD', visibility: 'code' })) === false,
      'code publish -> false');
    await sleep(30);
    list = await host.requestList();
    ok(!list.some(l => l.code === 'CCCCCC' || l.code === 'DDDDDD'),
      'private/code nicht im Directory');
    // Sichtbarkeitswechsel public -> private zieht Lobby zurück.
    ok(client.publish(baseLobby({ code: 'BBBBBB', visibility: 'private' })) === false,
      'Wechsel zu private -> false');
    await sleep(30);
    list = await host.requestList();
    ok(!list.some(l => l.code === 'BBBBBB'), 'private-Wechsel zieht Lobby zurück');
    ok(client.publish(baseLobby({ code: 'BBBBBB', hostName: 'Gast' })) === true,
      'erneut public veröffentlichen');
    await sleep(30);

    // Heartbeat hält am Leben: 600ms vor, Ticks, weitere 600ms (> TTL gesamt).
    t += 600;
    await sleep(60);
    t += 600;
    list = await host.requestList();
    ok(list.some(l => l.code === 'BBBBBB') && list.some(l => l.code === 'AAAAAA'),
      'Heartbeat hält Lobbys über TTL hinaus am Leben');

    ok(client.unpublish('BBBBBB') === true, 'unpublish ok');
    await sleep(30);
    list = await host.requestList();
    eq(list.map(l => l.code), ['AAAAAA'], 'unpublish entfernt aus Directory');
    ok(client.unpublish('BBBBBB') === false, 'unpublish doppelt -> false');

    client.stop(); host.stop();
    ok(host.role() === 'offline' && client.role() === 'offline', 'stop -> offline');
  }

  // Phase B: Ablauf ohne Heartbeat entfernt die Lobby.
  {
    const broker = createFakeBroker();
    let t = Date.now();
    const opts = () => ({
      peerFactory: broker.peerFactory, now: () => t,
      heartbeatMs: 10000, ttlMs: 1000, connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());
    const client = createLobbyDirectory(opts());
    ok(await host.start() === 'directory', 'B: Host claimt');
    ok(await client.start() === 'client', 'B: Client verbindet');
    client.publish(baseLobby({ code: 'EEEEEE' }));
    await sleep(40);
    ok((await client.requestList()).some(l => l.code === 'EEEEEE'), 'B: Lobby gelistet');
    t += 2000; // TTL überschritten, kein Heartbeat-Tick (10s)
    eq(await client.requestList(), [], 'B: Ablauf entfernt Lobby');
    client.publish(baseLobby({ code: 'EEEEEE' }));
    await sleep(40);
    ok((await client.requestList()).some(l => l.code === 'EEEEEE'),
      'B: erneutes publish registriert wieder');
    client.stop(); host.stop();
  }

  // Phase C: Fremder Raw-Client: private verworfen, XSS saniert,
  // Ownership (fremdes Remove ignoriert), Listen-Deckel, Müll-Nachrichten.
  {
    const broker = createFakeBroker();
    const host = createLobbyDirectory({
      peerFactory: broker.peerFactory, heartbeatMs: 10000,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    ok(await host.start() === 'directory', 'C: Host claimt');

    const rawPeer = broker.peerFactory(null);
    await new Promise(r => rawPeer.on('open', r));
    const rawConn = rawPeer.connect(DIRECTORY_PEER_ID);
    await new Promise(r => rawConn.on('open', r));

    rawConn.send({ type: 'lobby-register', lobby: baseLobby({ code: 'FFFFFF', visibility: 'private' }) });
    rawConn.send({ type: 'lobby-register', lobby: baseLobby({ code: 'GGGGGG', visibility: 'code' }) });
    rawConn.send(null); rawConn.send('müll'); rawConn.send({ type: 123 });
    rawConn.send({ type: 'lobby-register', lobby: null });
    rawConn.send({ type: 'unbekannt', lobby: baseLobby({ code: 'HHHHHH' }) });
    await sleep(40);
    eq(await host.requestList(), [], 'C: private/code/Müll vom Raw-Client verworfen');

    rawConn.send({
      type: 'lobby-register',
      lobby: baseLobby({ code: 'JJJJJJ', hostName: '<script>x</script>', evil: { a: 1 } })
    });
    await sleep(40);
    let list = await host.requestList();
    ok(list.length === 1 && !/[<>&]/.test(list[0].hostName) && !('evil' in list[0]),
      'C: XSS-Lobby saniert übernommen');

    const rawPeer2 = broker.peerFactory(null);
    await new Promise(r => rawPeer2.on('open', r));
    const rawConn2 = rawPeer2.connect(DIRECTORY_PEER_ID);
    await new Promise(r => rawConn2.on('open', r));
    rawConn2.send({ type: 'lobby-remove', code: 'JJJJJJ' });
    rawConn2.send({ type: 'lobby-register', lobby: baseLobby({ code: 'JJJJJJ', hostName: 'Dieb' }) });
    await sleep(40);
    list = await host.requestList();
    ok(list.length === 1 && list[0].hostName !== 'Dieb',
      'C: fremdes Remove/Überschreiben ignoriert (Ownership)');

    for (let i = 0; i < LOBBY_MAX_LIST + 5; i++) {
      rawConn.send({ type: 'lobby-register', lobby: baseLobby({ code: codeAt(i + 1000) }) });
    }
    await sleep(60);
    list = await host.requestList();
    ok(list.length === LOBBY_MAX_LIST, `C: Liste auf ${LOBBY_MAX_LIST} gedeckelt`);

    rawConn.close(); rawConn2.close();
    rawPeer.destroy(); rawPeer2.destroy();
    host.stop();
  }

  // Phase D: Directory-Host geht weg -> Client übernimmt beim nächsten Request.
  {
    const broker = createFakeBroker();
    const opts = () => ({
      peerFactory: broker.peerFactory, heartbeatMs: 15,
      connectTimeoutMs: 2000, requestTimeoutMs: 2000
    });
    const host = createLobbyDirectory(opts());
    const client = createLobbyDirectory(opts());
    ok(await host.start() === 'directory', 'D: Host claimt');
    ok(await client.start() === 'client', 'D: Client verbindet');
    client.publish(baseLobby({ code: 'KKKKKK', hostName: 'Erbe' }));
    await sleep(40);
    host.stop();
    await sleep(40);
    ok(client.role() === 'offline', 'D: Client merkt Directory-Verlust');
    const list = await client.requestList();
    ok(client.role() === 'directory', 'D: Client claimt Directory neu');
    ok(list.some(l => l.code === 'KKKKKK'), 'D: eigene Lobby im neuen Directory');
    client.stop();
  }

  // Phase E: Fehler -> offline, wirft nie.
  {
    const throwing = createLobbyDirectory({
      peerFactory: () => { throw new Error('kaputt'); },
      connectTimeoutMs: 500, requestTimeoutMs: 500
    });
    ok(await throwing.start() === 'offline' && throwing.role() === 'offline',
      'E: werfende peerFactory -> offline');
    eq(await throwing.requestList(), [], 'E: offline requestList -> []');
    throwing.stop();

    const errorPeer = createLobbyDirectory({
      peerFactory: () => {
        const handlers = {};
        setTimeout(() => (handlers.error ?? []).forEach(cb => cb({ type: 'network' })), 0);
        return { on: (ev, cb) => { (handlers[ev] ??= []).push(cb); }, destroy() {} };
      },
      connectTimeoutMs: 500, requestTimeoutMs: 500
    });
    ok(await errorPeer.start() === 'offline', 'E: Peer-Fehler -> offline');
    errorPeer.stop();

    const silent = createLobbyDirectory({
      peerFactory: () => ({ on() {}, destroy() {} }),
      connectTimeoutMs: 150, requestTimeoutMs: 150
    });
    ok(await silent.start() === 'offline', 'E: stummer Peer -> Timeout -> offline');
    silent.stop();
  }
}

try {
  await directoryTests();
  console.log(`v10-2-lobby: ${n} Checks OK`);
  process.exit(0);
} catch (err) {
  console.error(`v10-2-lobby FEHLER nach ${n} Checks:`, err);
  process.exit(1);
}
