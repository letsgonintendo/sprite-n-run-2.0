// iOS Miniplayer/Game-Mode-Signale (Leon 2026-12-29): Musik wird
// durch Miniplayer/PiP/Dynamic Island/Fokus nicht gecancelt.
// Ehrlich: Web/PWA kann iOS Game Mode nicht selbst aktivieren
// (nativ LSSupportsGameMode); hier nur unterstuetzte Signale.
import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const music=fs.readFileSync(root+'src/music.js','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const manifest=JSON.parse(fs.readFileSync(root+'manifest.webmanifest','utf8'));
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(!menus.includes('if (document.hidden) music.pause()'),
  'Hidden/Miniplayer pausiert Musik nicht');
ok(menus.includes("document.addEventListener('visibilitychange'")&&
   menus.includes("addEventListener('focus'")&&
   menus.includes("addEventListener('pageshow'"),
  'Visibility/Fokus/Pageshow resumen statt canceln');
ok(menus.includes('function musicShouldPlay()')&&
   menus.includes("screen!=='pause'")&&
   menus.includes('musicWaitingForStart&&!musicStartReached'),
  'Pause-Menue/Sound aus/Countdown bleiben hart');
ok(menus.includes('navigator.mediaSession')&&
   menus.includes("['play','pause','stop']")&&
   menus.includes('ms.playbackState=')&&
   menus.includes('new MediaMetadata'),
  'MediaSession Miniplayer-Handler + Status');
ok(menus.includes('refreshAudioSession();\n    applyMusic();')&&
   menus.includes("?'play-and-record':youtubeParallelNow()?'ambient':'playback'"),
  'AudioSession synchron in Geste, Mic-Ausnahme bleibt');
ok(music.includes("ctx.state === 'interrupted'")&&
   music.includes('ctx.resume()')&&
   music.includes('ohne Thema'),
  'AudioContext Interruption Resume ohne Cancel');
ok(manifest.display==='fullscreen'&&
   manifest.display_override.includes('standalone')&&
   manifest.categories.includes('games')&&
   manifest.icons.some(i=>i.sizes==='512x512')&&
   manifest.icons.some(i=>i.sizes==='192x192'),
  'PWA Manifest Fullscreen/Icons/Games-Kategorie');
ok(html.includes('apple-mobile-web-app-capable')&&
   html.includes('mobile-web-app-capable')&&
   html.includes('rel="manifest"'),
  'iOS Home-Screen Web-App Meta + Manifest');
ok(!menus.includes('LSSupportsGameMode')&&
   !JSON.stringify(manifest).includes('GameMode'),
  'Kein Fake-Game-Mode im Web');
console.log(`ios-audio-session: ${n} checks ok`);
