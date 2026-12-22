// V12.3: Online-Debug. CDN-Fallback, ICE-Config mit TURN, Schritt-Diagnose,
// ICE-Fehler ist final (keine falsche Code-Meldung, kein Reconnect-Loop),
// Retry mit gleichem Code, Lobby-Loader-Fallback im Quelltext.
import { readFileSync } from 'node:fs';
import { createOnlineSession, PEERJS_CDN_URLS, ONLINE_ICE_SERVERS,
  preloadPeerJs } from '../src/online.js';
let passed = 0, failed = 0;
const check = (n, c, e = '') => { if (c) { passed++; console.log('  ok  ', n); }
  else { failed++; console.log('  FAIL', n, e); } };

console.log('CDN + ICE config');
check('vendored PeerJS first, CDN fallbacks after',
  PEERJS_CDN_URLS.length === 3 &&
  PEERJS_CDN_URLS[0].includes('vendor/peerjs') &&
  PEERJS_CDN_URLS[1].includes('unpkg.com') &&
  PEERJS_CDN_URLS[2].includes('jsdelivr'));
check('ICE keeps free TURN relay',
  ONLINE_ICE_SERVERS.some(s => JSON.stringify(s.urls).includes('turn:eu-0.turn.peerjs.com')));
check('ICE has multiple STUN',
  ONLINE_ICE_SERVERS.filter(s => String(s.urls).startsWith('stun:')).length >= 3);
check('preloadPeerJs resolves false without browser', await preloadPeerJs() === false);

function fakeFactory(instances, behavior) {
  return opts => {
    const inst = { opts, sent: [], closed: false };
    instances.push(inst);
    queueMicrotask(() => behavior(inst, opts));
    return { send: s => { inst.sent.push(s); return true; },
             close: () => { inst.closed = true; },
             peer: () => null, remotePeerId: () => null };
  };
}

console.log('Step diagnostics');
{
  const instances = []; const statuses = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts) => {
      opts.onStep('cdn'); opts.onStep('broker'); opts.onWaiting();
    }),
    onStatus: (st, d) => statuses.push([st, d]),
    onMessage: () => {}
  });
  const code = await session.host('AB3K9Z');
  check('host code', code === 'AB3K9Z');
  check('steps reported', statuses.some(([, d]) => d.step === 'cdn') &&
    statuses.some(([, d]) => d.step === 'broker'));
  const diag = session.diagnostics();
  check('diagnostics shape', diag.state === 'waiting' && diag.role === 'host' &&
    diag.code === 'AB3K9Z' && diag.step === 'broker' &&
    typeof diag.stepTimes.cdn === 'number' && diag.errorKind === null);
  session.close();
}

console.log('ICE error is final + honest');
{
  const instances = []; const statuses = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts) => {
      opts.onStep('room');
      opts.onError({ kind: 'ice', message: 'Direktverbindung hängt (Netz/NAT).' });
    }),
    relayRetryDelayMs: 5,
    reconnectDelays: [10, 10, 10],
    onStatus: (st, d) => statuses.push([st, d]),
    onMessage: () => {}
  });
  await session.join('AB3K9Z').catch(() => {});
  await new Promise(r => setTimeout(r, 60));
  check('ICE -> one relay restart, then final (V12.4)', instances.length === 2 && instances[1].opts.relay === true);
  check('error state with ice kind', session.state() === 'error' &&
    session.diagnostics().errorKind === 'ice');
  check('message blames network not code',
    statuses.some(([st, d]) => st === 'error' && /NAT/.test(d.message || '')));
  session.close();
}

console.log('Retry reuses code');
{
  const instances = [];
  let n = 0;
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts) => {
      n++;
      if (n <= 2) opts.onError({ kind: 'ice', message: 'hängt' });
      else opts.onOpen();
    }),
    onStatus: () => {}, onMessage: () => {}
  });
  await session.join('AB3K9Z').catch(() => {});
  await session.retry();
  check('retry connected with same code', session.state() === 'connected' &&
    session.code() === 'AB3K9Z' && instances.length === 3 &&
    instances[2].opts.code === 'AB3K9Z');
  check('diagnostics connected step', session.diagnostics().step === 'connected');
  session.close();
}

console.log('Source guards (main/lobby)');
{
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const lobby = readFileSync(new URL('../src/lobby.js', import.meta.url), 'utf8');
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  check('no window.Peer override in directory factory',
    !main.includes('peerFactory: id => new window.Peer'));
  check('preload on online screen', main.includes('preloadPeerJs()'));
  check('cancel/retry/diagnose wired',
    main.includes("onlineCancel") && main.includes("onlineRetry") &&
    main.includes("onlineDiagnose") && index.includes('id="onlineDiagnose"'));
  check('lobby CDN fallback', lobby.includes('cdn.jsdelivr.net'));
  check('directory restart when offline', main.includes("directoryMode === 'offline'"));
}

console.log(`\nV12.3: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
