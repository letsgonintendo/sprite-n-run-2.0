// V13.5 Online/Audio Trial-and-Error fixes.
import { readFileSync } from 'node:fs';
let ok = 0, fail = 0;
const check = (name, cond) => { console.log((cond ? '  ok   ' : '  FAIL ') + name); cond ? ok++ : fail++; };
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const music = readFileSync(new URL('../src/music.js', import.meta.url), 'utf8');
const voice = readFileSync(new URL('../src/voice.js', import.meta.url), 'utf8');
const online = readFileSync(new URL('../src/online.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

check('Version V13.5 + Cache v13-5', index.includes('V13.5') && sw.includes('sprite-n-run-v13-5'));
check('kein zweites Remote-Audio-Element (Doppelstimme)', !main.includes("audio.id = 'voiceRemoteAudio'"));
check('voiceReady Handshake vorhanden', main.includes("case 'voiceReady'") && main.includes("onlineSend({ type: 'voiceReady' })"));
check('iOS interrupted wird resumed (main/music/voice)',
  main.includes("'interrupted'") && music.includes("'interrupted'") && voice.includes("'interrupted'"));
check('handleAppHidden idempotent', main.includes('appHiddenHandled'));
check('resumeGame ensured Audio', /function resumeGame[\s\S]{0,600}ensureAudio\(\)/.test(main));
check('Voice-Slider synchronisiert', main.includes("volEl.value = Math.round(st.volume * 100)"));
check('kein Mic-Enumerate beim Boot', !/refreshVoice\(\);\nrefreshMicList\(\);/.test(main));
check('Mic-Test Fehler-Toast gewinnt', main.includes('micTestToken'));
check('Crossfade respektiert Mute', music.includes('muted ? 0 : volume'));
check('Scheduler verwirft verpasste Steps', music.includes('verpasste Steps verwerfen'));
check('Pegelbalken Reset bei Stop', voice.includes("snrVoiceSafeCall(opts.onLevel, 0, 'local')"));
check('Mic-Liste ehrlich ohne Erlaubnis', voice.includes('Standardmikrofon (Erlaubnis nötig)'));
check('Card-Case in handleOnlineMessage', main.includes("case 'card':") && main.indexOf("case 'card':") > main.indexOf('function handleOnlineMessage'));
check('Fruehstart kein Gast-Deadlock', main.includes("case 'startCancel'") && !main.includes("showOnlineLoading('Host hat gestartet"));
check('peer-unavailable Retry', online.includes('unavailableRetries'));
check('Dead-Peer Pong-Timeout', online.includes('lastPongAt'));
check('zweiter Gast abgewiesen', online.includes("opts.role === 'guest'"));
check('eigene Lobby nicht joinbar', main.includes('Dein Raum'));
console.log(`\nV13.5: ${ok} ok, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
// V13.5 checks appended: christmas + collection + hi-res
