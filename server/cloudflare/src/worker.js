// Sprite N Run 2.0 – Cloudflare Worker + Durable Objects.
// Kostenloser Plan reicht fuer private Raeume. WebSocket ueber
// 443, kein Secret im Client. Official-Praesenz nur mit
// Owner-Code, dessen SHA-256-Hash als Worker-Secret
// OWNER_CODE_HASH gesetzt wird (nie der Code selbst im Repo).
// Protokoll wie MQTT-Transport: Envelope {s,q,d:[strings]} oder
// Presence {s,q,p:1,t}. Server relayt an den anderen Peer,
// dedupliziert s:q, Rate-/Groessenlimit.
export const MAX_MSG_BYTES = 16384;
export const RATE_PER_SEC = 120; // online-131 Burst-Resync
export const LOBBY_TTL_MS = 45000;
const ALLOWED_ORIGINS = [
  'https://letsgonintendo.github.io',
  'http://localhost', 'http://127.0.0.1'
];
export function originAllowed(origin) {
  if (!origin) return true; // native Apps / curl
  return ALLOWED_ORIGINS.some(o => origin === o ||
    origin.startsWith(o + ':'));
}
function cors(origin) {
  return {
    'Access-Control-Allow-Origin':
      originAllowed(origin) && origin ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Owner-Code',
    'Vary': 'Origin'
  };
}
export function normalizeCode(raw) {
  const c = String(raw || '').toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return /^[A-HJ-KM-NP-Z2-9]{6}$/.test(c) ? c : null;
}
export function sanitizeEntry(raw, now = Date.now()) {
  const code = normalizeCode(raw?.code);
  if (!code) return null;
  return {
    code,
    host: String(raw?.host || 'Spieler').slice(0, 24),
    serverName: String(raw?.serverName || raw?.host ||
      'Spieler').slice(0, 48),
    official: raw?.official === true,
    map: String(raw?.map || '').slice(0, 40),
    sprites: Math.max(1, Math.min(99, Math.round(raw?.sprites) || 5)),
    lives: Math.max(1, Math.min(100, Math.round(raw?.lives) || 5)),
    rounds: Math.max(1, Math.min(99, Math.round(raw?.rounds) || 1)),
    startPercent: Math.max(0, Math.min(999,
      Math.round(raw?.startPercent) || 0)),
    players: Math.max(1, Math.min(4,
      Math.round(raw?.players) || 1)),
    maxPlayers: 4, open: raw?.open !== false,
    friendCode: String(raw?.friendCode||'').toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,16)||null, updatedAt: now
  };
}
export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(String(text || '')));
  return [...new Uint8Array(buf)]
    .map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function ownerOk(env, code) {
  if (!env?.OWNER_CODE_HASH || !code) return false;
  return (await sha256Hex(code)) ===
    String(env.OWNER_CODE_HASH).toLowerCase();
}

// Ein Raum = ein Durable Object. Host + Gast, Relay + Dedupe.
export class Room {
  constructor(state, env) {
    this.state = state; this.env = env;
    this.peers = new Map(); // ws -> {role,seen:Set,tokens,last}
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('WebSocket erwartet', { status: 426 });
    const role = url.searchParams.get('role') === 'host'
      ? 'host' : 'guest';
    // online-131: stale Same-Role ersetzen statt 409
    // (Reconnect-Rennen -> sonst Fallback-Split-Brain)
    for (const [oldWs,p] of [...this.peers])
      if (p.role === role) { this.peers.delete(oldWs);
        try{oldWs.close(4001,'replaced');}catch{} }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const peer = { role, seen: new Set(),
      tokens: RATE_PER_SEC, last: Date.now() };
    this.peers.set(server, peer);
    const other = [...this.peers.entries()]
      .find(([ws, p]) => ws !== server && p.role !== role);
    server.send(JSON.stringify({ sys: other
      ? 'peer-joined' : 'waiting', role }));
    if (other) other[0].send(JSON.stringify(
      { sys: 'peer-joined', role: other[1].role }));
    server.addEventListener('message', (ev) => {
      const data = typeof ev.data === 'string' ? ev.data : '';
      if (!data || data.length > MAX_MSG_BYTES) return;
      const now = Date.now();
      peer.tokens = Math.min(RATE_PER_SEC,
        peer.tokens + (now - peer.last) / 1000 * RATE_PER_SEC);
      peer.last = now;
      if (peer.tokens < 1) return; // Rate-Limit
      peer.tokens -= 1;
      let env; try { env = JSON.parse(data); } catch { return; }
      if (!env || typeof env.s !== 'string' ||
          typeof env.q !== 'number') return;
      const key = env.s + ':' + env.q;
      if (peer.seen.has(key)) return; // Dedupe
      peer.seen.add(key);
      if (peer.seen.size > 4000) { let i=0; for(const k of peer.seen){peer.seen.delete(k); if(++i>=2000)break;} }
      for (const [ws, p] of this.peers)
        if (ws !== server && p.role !== role) {
          try { ws.send(data); } catch {}
        }
    });
    const drop = () => {
      this.peers.delete(server);
      for (const [ws] of this.peers) {
        try { ws.send(JSON.stringify({ sys: 'peer-left' })); }
        catch {}
      }
    };
    server.addEventListener('close', drop);
    server.addEventListener('error', drop);
    return new Response(null, { status: 101, webSocket: client });
  }
}

// Lobby-/Serverliste = ein Durable Object mit TTL.
export class Lobby {
  constructor(state, env) {
    this.state = state; this.env = env; this.entries = null;
  }
  async load() {
    if (!this.entries)
      this.entries = (await this.state.storage.get('entries')) || {};
    return this.entries;
  }
  async save() {
    await this.state.storage.put('entries', this.entries);
  }
  prune(now = Date.now()) {
    for (const [code, e] of Object.entries(this.entries))
      if (now - e.updatedAt > LOBBY_TTL_MS)
        delete this.entries[code];
  }
  async fetch(request) {
    const url = new URL(request.url);
    const entries = await this.load();
    this.prune();
    if (request.method === 'GET' && url.pathname === '/lobbies') {
      const list = Object.values(entries)
        .filter(e => e.open !== false)
        .sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100)
        .map(({ updatedAt, ...rest }) => rest);
      return Response.json({ lobbies: list });
    }
    if (request.method === 'POST' && url.pathname === '/lobby') {
      let raw; try { raw = await request.json(); }
      catch { return Response.json({ error: 'json' },
        { status: 400 }); }
      const entry = sanitizeEntry(raw);
      if (!entry) return Response.json({ error: 'code' },
        { status: 400 });
      if (entry.official &&
          !(await ownerOk(this.env,
            request.headers.get('X-Owner-Code'))))
        return Response.json({ error: 'owner' }, { status: 403 });
      entries[entry.code] = entry;
      await this.save();
      return Response.json({ ok: true });
    }
    if (request.method === 'DELETE' &&
        url.pathname.startsWith('/lobby/')) {
      const code = normalizeCode(url.pathname.slice(7));
      if (code && entries[code]?.official &&
          !(await ownerOk(this.env,
            request.headers.get('X-Owner-Code'))))
        return Response.json({ error: 'owner' }, { status: 403 });
      if (code) delete entries[code];
      await this.save();
      return Response.json({ ok: true });
    }
    return Response.json({ error: 'not-found' }, { status: 404 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (!originAllowed(origin))
      return new Response('Origin nicht erlaubt', { status: 403 });
    if (request.method === 'OPTIONS')
      return new Response(null, { headers: cors(origin) });
    const json = async (res) => {
      const body = await res.text();
      return new Response(body, { status: res.status,
        headers: { 'Content-Type': 'application/json',
          ...cors(origin) } });
    };
    if (url.pathname === '/health')
      return Response.json({ ok: true, service: 'sprite-n-run',
        version: 1 }, { headers: cors(origin) });
    const roomMatch = url.pathname.match(/^\/room\/([A-Za-z0-9]{6})$/);
    if (roomMatch) {
      const code = normalizeCode(roomMatch[1]);
      if (!code) return new Response('Code ungueltig',
        { status: 400 });
      const id = env.ROOMS.idFromName(code);
      return env.ROOMS.get(id).fetch(request);
    }
    if (url.pathname === '/lobbies' ||
        url.pathname === '/lobby' ||
        url.pathname.startsWith('/lobby/')) {
      const id = env.LOBBY.idFromName('global');
      return json(await env.LOBBY.get(id).fetch(request));
    }
    return Response.json({ error: 'not-found' },
      { status: 404, headers: cors(origin) });
  }
};
