// YouTube parallel (Leon 22:18): ambient mischt statt playback
// zu verdraengen, MediaSession gibt Miniplayer frei, optionaler
// eingebetteter Player nur nach eigener Link-Wahl.
import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(menus.includes("key:'youtubeParallel'")&&menus.includes('audio:true'),
  'Parallel-Toggle in Audio');
ok(menus.includes("youtubeParallelNow()?'ambient':'playback'"),
  'ambient mischt mit YouTube, sonst playback');
ok(menus.includes('ms.metadata=null')&&menus.includes("ms.playbackState='none'"),
  'Spiel gibt Now-Playing/Miniplayer frei');
ok(!menus.includes('if (document.hidden) music.pause()'),
  'Hidden/PiP pausiert Musik nicht');
ok(html.includes('id="youtubeUrl"')&&html.includes('id="youtubeOpen"')&&
   html.includes('nichts wird ungefragt geladen'),
  'Link-Wahl statt ungefragtem Embed');
ok(html.includes('id="youtubeMini"')&&html.includes('picture-in-picture')&&
   html.includes('id="youtubeMiniClose"'),
  'Miniplayer-Fenster mit PiP-Erlaubnis + Schliessen');
ok(menus.includes('youtube-nocookie.com/embed/')&&
   menus.includes("playsinline:'1'")&&menus.includes('function youtubeVideoId'),
  'playsinline Embed, Link-Parser');
ok(menus.includes("panel?.addEventListener('pointerdown'")&&
   css.includes('.youtube-mini{position:fixed;z-index:85'),
  'Nur Fenster nimmt Touch, Spiel daneben frei');
ok(menus.includes('youtubeMiniPos')&&menus.includes('setPointerCapture'),
  'Verschiebbar + Position gespeichert');
ok(html.includes('Stummschalter aus lassen')&&
   html.includes('Externes PiP startet iOS/YouTube selbst'),
  'Ehrliche iOS-Grenzen in Audio');
console.log(`youtube-parallel: ${n} checks ok`);
