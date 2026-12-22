// V12.4: Relay-Fallback. ICE hängt -> automatisch Relay (gleicher Code),
// Relay erzwingen, Warten auf Gegenseite während Relay-Neustart,
// Fehlercode, RTC-Config (Safari), UI-Verdrahtung.
import { readFileSync } from 'node:fs';
import { createOnlineSession, onlineRtcConfig, onlineErrorCode,
  ONLINE_ICE_SERVERS } from '../src/online.js';
let passed = 0, failed = 0;
const check = (n, c, e = '') => { if (c) { passed++; console.log('  ok  ', n); }
  else { failed++; console.log('  FAIL', n, e); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

console.log('RTC config');
{
  const direct = onlineRtcConfig(false), relay = onlineRtcConfig(true);
  check('direct policy all', direct.iceTransportPolicy === 'all');
  check('relay policy relay', relay.iceTransportPolicy === 'relay');
  check('safari bundle/rtcp explicit',
    relay.bundlePolicy === 'max-bundle' && relay.rtcpMuxPolicy === 'require');
  check('TURN tcp variants present',
    JSON.stringify(ONLINE_ICE_SERVERS).includes('transport=tcp'));
  check('error codes short', onlineErrorCode({ errorKind: 'ice', relay: true }) === 'SNR-ICE-RELAY' &&
    onlineErrorCode({ state: 'connected' }) === 'SNR-OK');
}

function fakeFactory(instances, behavior) {
  return opts => {
    const inst = { opts, closed: false };
    instances.push(inst);
    queueMicrotask(() => behavior(inst, opts, instances.length));
    return { send: () => true, close: () => { inst.closed = true; },
             peer: () => null, remotePeerId: () => null };
  };
}

console.log('Guest: ICE hang -> relay -> connected');
{
  const instances = []; const statuses = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts, n) => {
      if (n === 1) opts.onError({ kind: 'ice', message: 'hängt' });
      else opts.onOpen();
    }),
    relayRetryDelayMs: 5,
    onStatus: (st, d) => statuses.push([st, d]), onMessage: () => {}
  });
  await session.join('AB3K9Z');
  check('connected via relay', session.state() === 'connected' &&
    instances.length === 2 && instances[0].opts.relay === false &&
    instances[1].opts.relay === true && instances[1].opts.code === 'AB3K9Z');
  check('relay status visible', statuses.some(([, d]) => d.step === 'relay'));
  check('diagnostics relay', session.diagnostics().relay === true);
  session.close();
}

console.log('Host: incoming ICE hang -> relay, same code');
{
  const instances = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts, n) => {
      if (n === 1) { opts.onWaiting(); opts.onError({ kind: 'ice', message: 'hängt' }); }
      else if (n === 2) opts.onError({ kind: 'unavailable-id', message: 'id belegt' });
      else { opts.onWaiting(); opts.onOpen(); }
    }),
    relayRetryDelayMs: 5, onStatus: () => {}, onMessage: () => {}
  });
  const code = await session.host('AB3K9Z');
  await wait(60);
  check('host kept code through relay restart', code === 'AB3K9Z' &&
    session.code() === 'AB3K9Z' && session.state() === 'connected' &&
    instances.every(i => i.opts.code === 'AB3K9Z'));
  session.close();
}

console.log('Guest relay: host briefly gone -> waits, no false code error');
{
  const instances = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts, n) => {
      if (n === 1) opts.onError({ kind: 'ice', message: 'hängt' });
      else if (n === 2) opts.onError({ kind: 'peer-unavailable', message: 'weg' });
      else opts.onOpen();
    }),
    relayRetryDelayMs: 5, onStatus: () => {}, onMessage: () => {}
  });
  await session.join('AB3K9Z');
  check('connected after host re-register wait',
    session.state() === 'connected' && instances.length === 3);
  session.close();
}

console.log('Force relay from start + final error code');
{
  const instances = [];
  const session = createOnlineSession({
    forceRelay: true,
    transportFactory: fakeFactory(instances, (inst, opts) => {
      opts.onError({ kind: 'ice', message: 'auch relay hängt' });
    }),
    relayRetryDelayMs: 5, onStatus: () => {}, onMessage: () => {}
  });
  await session.join('AB3K9Z').catch(() => {});
  await wait(30);
  check('force relay first transport relay, no loop',
    instances.length === 1 && instances[0].opts.relay === true &&
    session.state() === 'error');
  check('diagnostics error code', session.diagnostics().errorCode === 'SNR-ICE-RELAY');
  session.close();
}

console.log('setForceRelay restarts running attempt');
{
  const instances = [];
  const session = createOnlineSession({
    transportFactory: fakeFactory(instances, (inst, opts, n) => {
      if (n === 1) opts.onWaiting(); else { opts.onWaiting(); }
    }),
    relayRetryDelayMs: 5, onStatus: () => {}, onMessage: () => {}
  });
  await session.host('AB3K9Z');
  session.setForceRelay(true);
  await wait(30);
  check('toggle restarts with relay same code', instances.length === 2 &&
    instances[1].opts.relay === true && instances[1].opts.code === 'AB3K9Z' &&
    session.forceRelay() === true);
  session.close();
}

console.log('Source guards (UI)');
{
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const online = readFileSync(new URL('../src/online.js', import.meta.url), 'utf8');
  const lobby = readFileSync(new URL('../src/lobby.js', import.meta.url), 'utf8');
  check('relay toggle in UI + persisted', index.includes('id="onlineRelay"') &&
    main.includes('snr-force-relay') && main.includes('setForceRelay'));
  check('relay step text', main.includes('Relay-Modus: Verbindung über Relay-Server'));
  check('diagnose error code', main.includes('Fehlercode:'));
  check('host ice timer', online.includes('armIceTimer'));
  check('lobby TURN config', lobby.includes('LOBBY_ICE_SERVERS'));
  check('version 12.4', index.includes('V12.4'));
}

console.log(`\nV12.4: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
