// Audio/Mikrofon-Ausrichtung (Leon online-116): Lautstaerke
// und Mikrofon exakt uebereinander, gleiche Kanten.
import assert from 'node:assert';
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const css = fs.readFileSync(root + 'styles.css', 'utf8');
const html = fs.readFileSync(root + 'index.html', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
ok(css.includes('--audio-settings-width:min(680px,100%)'),
  'gemeinsame Audio-Breite iPhone');
ok(css.includes('--audio-settings-width:min(1100px,100%)'),
  'gemeinsame Audio-Breite Desktop');
ok(css.includes('#screenAudio>#audioList,#screenAudio>.voice-box'),
  'Lautstaerke und Mikrofon gleiche Spalte');
ok(/width:var\(--audio-settings-width\);\s*max-width:var\(--audio-settings-width\);\s*margin-inline:auto;align-self:center;box-sizing:border-box/.test(css),
  'gleiche linke/rechte Kante');
ok(html.indexOf('id="audioList"') < html.indexOf('id="voiceAllow"'),
  'Mikrofon unter Lautstaerke');
ok(css.includes('#screenAudio>*{flex:none}'), 'Lautstaerke-Tabelle wird nicht zusammengedrueckt');
console.log(`audio-layout: ${n} checks ok`);

// Kein Ducking (Leon online-116): Musik/Sounds bleiben beim
// Sprechen, bei /t und STT exakt auf den eingestellten
// Lautstaerken. iOS-Audio-Session explizit, Mikrofon ohne
// Voice-Processing, keine Sidechain-/Master-Absenkung.
const menus = fs.readFileSync(root + 'src/menus.js', 'utf8');
const music = fs.readFileSync(root + 'src/music.js', 'utf8');
ok(menus.includes("youtubeParallelNow()?'ambient':'playback'") &&
   menus.includes("?'play-and-record':youtubeParallelNow()?'ambient':'playback'") &&
   menus.includes('navigator.audioSession.type=type'),
  'Audio-Session Playback ohne Mic, Play-and-Record nur Capture');
ok(menus.includes('echoCancellation:false') &&
   menus.includes('noiseSuppression:false') &&
   menus.includes('autoGainControl:false') &&
   !menus.includes('echoCancellation:true') &&
   !menus.includes('noiseSuppression:true'),
  'Mikrofon ohne Voice-Processing-Ducking');
ok((menus.match(/getUserMedia\(/g)||[]).length===2 &&
   menus.includes('async function getMicStream()') &&
   (menus.match(/await getMicStream\(\)/g)||[]).length===3,
  'Alle Mikrofon-Captures ueber No-Ducking-Helper');
ok(menus.includes("setAudioSessionType('play-and-record');\n    voiceRecognition=new SR()") &&
   menus.includes('function stopTranscriptRelay()') &&
   menus.includes('refreshAudioSession();\n}'),
  'STT setzt Session vor Start und stellt Playback wieder her');
ok(menus.includes('refreshAudioSession();\n    ensureVoiceCtx();') &&
   menus.includes('const volume=Math.max(0,Math.min(1,') &&
   !menus.includes('Math.max(0.05,Math.min(1,'),
  '/t ohne Ducking und Stimmen-Lautstaerke exakt eingestellt');
ok(menus.includes('music.setVolume((selection.musicVolume ?? 70) / 100)') &&
   menus.includes('music.setMuted(!selection.sound)'),
  'Musik-Lautstaerke exakt Einstellung');
ok(!music.includes('duckBus') && !music.includes('Sidechain') &&
   music.includes('padBus.gain.value = 1') &&
   !music.includes('g.value*0.55') &&
   music.includes('ohne Master-Dip/Ducking'),
  'Musik ohne Sidechain-Ducking und ohne Master-Dip');
console.log(`audio-no-ducking: ${n} checks ok`);
