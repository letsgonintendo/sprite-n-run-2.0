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
   css.includes('.youtube-mini{position:fixed;z-index:119'),
  'Nur Fenster nimmt Touch, Spiel daneben frei');
ok(menus.includes('youtubeMiniPos')&&menus.includes('setPointerCapture'),
  'Verschiebbar + Position gespeichert');
ok(html.includes('id="youtubeToggle"')&&html.includes('▶ YouTube')&&
   css.includes('.youtube-toggle{position:fixed;z-index:120'),
  'Sichtbarer YouTube-Knopf in Menue + Spiel');
ok(html.includes('id="youtubeMiniForm"')&&html.includes('id="youtubePaste"')&&
   html.includes('letztes Video')&&menus.includes('selection.youtubeUrl'),
  'Ein Tap: Panel, Link einfuegen, letztes Video');
ok(html.includes('id="youtubeMinimize"')&&menus.includes('youtubeMiniMinimized')&&
   css.includes('.youtube-mini.minimized'),
  'Minimieren ohne Video zu stoppen');
ok(!html.includes('youtubeMiniHead')&&!html.includes('youtubeSmaller')&&
   !html.includes('youtubeBigger')&&!html.includes('youtubeEdit')&&
   !css.includes('.youtube-mini-head'),
  'Keine fette Kopfleiste, keine eigenen Steuer-Elemente im Player');
ok((html.match(/data-yt-resize=/g)||[]).length===4&&
   menus.includes("querySelectorAll('[data-yt-resize]')")&&
   css.includes('.youtube-resize{position:absolute'),
  'Vier unsichtbare Eck-Griffe zum freien Verformen');
ok(menus.includes('Number(pos.h)')&&menus.includes('selection.youtubeMiniPos={x,y,w,h}')&&
   css.includes('.youtube-mini iframe{display:block;width:100%;height:100%')&&
   !css.includes('aspect-ratio:16/9;border:0;background:#000'),
  'Frame frei verformbar, Video fuellt ihn komplett (Letterbox statt Verzug)');
ok(menus.includes("if(e.target!==panel) return;")&&
   menus.includes("startDrag(e,'move')"),
  'Rand ziehen bewegt, Videoflaeche bleibt YouTube-Bedienung');
ok(html.indexOf('id="youtubeMiniClose"')>html.indexOf('id="youtubeMiniForm"')&&
   menus.includes("$('youtubeMiniForm')?.classList.toggle('hidden')"),
  'Schliessen/Link/Minimieren nur ueber Panel, Video laeuft dahinter');
ok(menus.includes("data?.event==='onError'")&&
   menus.includes('darf nicht eingebettet werden')&&
   menus.includes('youtubeReadyTimer'),
  'Fehleranzeige bei verbotener Einbettung');
ok(menus.includes('enableYoutubeParallel')&&
   menus.includes('selection.youtubeParallel=true'),
  'Parallel/ambient automatisch an');
ok(html.includes('Stummschalter aus lassen')&&
   html.includes('Externes PiP startet iOS/YouTube selbst'),
  'Ehrliche iOS-Grenzen in Audio');

// online-90 Regression: Leon konnte Player nicht mehr oeffnen.
// Gespeichertes offen/minimiert ohne gueltiges Video liess
// .hidden am Panel; Toggle toggelte nur das Formular innen.
ok(menus.includes("panel?.classList.toggle('hidden',!selection.youtubeMiniOpen)"),
  'Sichtbarkeit folgt Zustand, kein hidden-Gefaengnis');
ok(menus.includes('function handleYoutubeToggle')&&
   menus.includes("addEventListener('pointerup'")&&
   menus.includes("e.pointerType==='touch'")&&
   menus.includes('youtubeToggleHandledAt<350'),
  'Echter Touch-Tap plus Click, ohne Doppel-Toggle');
ok(menus.includes('panelVisible')&&
   menus.includes('openYoutubePanel(true)')&&
   menus.includes('Offen gespeichert, aber kein Video'),
  'Offen-ohne-Video und minimiert oeffnen wieder');
ok(menus.includes("panel.classList.remove('hidden','minimized')")&&
   menus.indexOf("panel.classList.remove('hidden','minimized')")<
   menus.indexOf('enableYoutubeParallel();',menus.indexOf('function openYoutubePanel')),
  'Panel sichtbar bevor Audio-Seiteneffekte laufen');
ok(menus.includes('for(const fn of [refreshAudioSession')&&
   menus.includes('try{ fn(); }catch{}'),
  'Audio-Fehler blockiert Oeffnen nicht');
ok(menus.includes('selection.youtubeMiniPos={x,y,w,h}')&&
   menus.includes('Number.isFinite(Number(pos.x))'),
  'Gespeicherte Position wird geclampt und sanitisiert');
ok(css.includes('z-index:120;pointer-events:auto!important')&&
   css.includes('.youtube-mini{position:fixed;z-index:119'),
  'Knopf/Panel ueber Chat- und Touch-Overlays');
ok(html.includes('online-90'),'cache online-90');
console.log(`youtube-parallel: ${n} checks ok`);
