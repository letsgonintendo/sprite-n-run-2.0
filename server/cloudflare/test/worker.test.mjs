import assert from 'node:assert';
import worker, { Room, Lobby, sanitizeEntry, normalizeCode,
  originAllowed, sha256Hex, ownerOk, MAX_MSG_BYTES }
  from '../src/worker.js';
// Node kennt Status 101 nicht (Cloudflare schon): Test-Shim.
const RealResponse = globalThis.Response;
globalThis.Response = class extends RealResponse {
  constructor(body, init = {}) {
    if (init.status === 101) { super(body, { ...init, status: 200 });
      Object.defineProperty(this, 'status', { value: 101 }); }
    else super(body, init);
  }
};
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

ok(normalizeCode('geesus') === 'GEESUS', 'code');
ok(normalizeCode('ABCO1Z') === null, 'verwechsler raus');
ok(originAllowed('https://letsgonintendo.github.io'), 'origin ok');
ok(!originAllowed('https://evil.example'), 'origin fremd raus');
const e = sanitizeEntry({ code: 'AB3K9Z', host: 'Leon',
  serverName: 'Leons Server', map: 'Grasland' });
ok(e.serverName === 'Leons Server' && !e.official, 'entry');
const hash = await sha256Hex('GEESUS1225');
ok(await ownerOk({ OWNER_CODE_HASH: hash }, 'GEESUS1225'),
  'owner hash ok');
ok(!(await ownerOk({ OWNER_CODE_HASH: hash }, 'falsch')),
  'owner falsch raus');
ok(!(await ownerOk({}, 'GEESUS1225')), 'ohne secret kein official');

// Lobby DO mit Fake-Storage
const store = new Map();
const lobby = new Lobby({ storage: {
  get: async k => store.get(k), put: async (k, v) => store.set(k, v)
} }, { OWNER_CODE_HASH: hash });
let res = await lobby.fetch(new Request('https://x/lobby', {
  method: 'POST', body: JSON.stringify(e) }));
ok(res.status === 200, 'lobby register');
res = await lobby.fetch(new Request('https://x/lobby', {
  method: 'POST', body: JSON.stringify({ ...e, code: 'GEESUS',
    official: true,
    serverName: 'Official Sprite n Run Server by Geesus1225' }) }));
ok(res.status === 403, 'official ohne code abgelehnt');
res = await lobby.fetch(new Request('https://x/lobby', {
  method: 'POST', headers: { 'X-Owner-Code': 'GEESUS1225' },
  body: JSON.stringify({ ...e, code: 'GEESUS', official: true,
    serverName: 'Official Sprite n Run Server by Geesus1225' }) }));
ok(res.status === 200, 'official mit code ok');
res = await lobby.fetch(new Request('https://x/lobbies'));
const list = (await res.json()).lobbies;
ok(list.length === 2, 'zweite instanz + normal in liste');
ok(list.some(x => x.official), 'official in liste');

// Room Relay/Dedupe/Rate mit Fake-WebSockets
class FakeWS {
  constructor() { this.sent = []; this.handlers = {}; }
  accept() {}
  send(d) { this.sent.push(d); }
  addEventListener(t, f) { this.handlers[t] = f; }
  emit(data) { this.handlers.message?.({ data }); }
  close(code) { this.closedWith = code; }
}
const servers = [];
globalThis.WebSocketPair = class {
  constructor() { const s = new FakeWS(); servers.push(s);
    return { 0: {}, 1: s }; }
};
const room = new Room({}, {});
const mkReq = role => new Request(
  'https://x/room/AB3K9Z?role=' + role,
  { headers: { Upgrade: 'websocket' } });
res = await room.fetch(mkReq('host'));
ok(res.status === 101, 'host ws');
res = await room.fetch(mkReq('guest'));
ok(res.status === 101, 'guest ws');
const [hostWs, guestWs] = servers;
ok(JSON.parse(hostWs.sent.at(-1)).sys === 'peer-joined',
  'host sieht gast');
const env = JSON.stringify({ s: 'a', q: 1,
  d: ['{"type":"hello"}'] });
hostWs.emit(env); hostWs.emit(env);
ok(guestWs.sent.filter(x => x === env).length === 1,
  'relay + dedupe');
hostWs.emit('x'.repeat(MAX_MSG_BYTES + 1));
ok(guestWs.sent.length <= 3, 'groessenlimit');
res = await room.fetch(mkReq('host'));
// online-131/202: stale Same-Role wird ersetzt (Reconnect-
// Rennen), kein 409 mehr; alter Host wird geschlossen.
ok(res.status === 101, 'stale host ersetzt');
ok(hostWs.closedWith === 4001, 'alter host geschlossen');

// Worker-Routing Health
res = await worker.fetch(new Request('https://x/health'), {});
ok(res.status === 200 && (await res.json()).ok, 'health');
console.log(`worker.test.mjs: ${n} Checks gruen`);
