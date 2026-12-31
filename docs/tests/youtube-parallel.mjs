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
  'YouTube-Knopf vorhanden, standardmaessig versteckt (online-195)');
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
ok(menus.includes('Number(pos?.h)')&&menus.includes('selection.youtubeMiniPos=clean')&&
   css.includes('.youtube-mini iframe{position:absolute;inset:0;display:block;width:100%;height:100%')&&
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

// online-130 Regression: Leon konnte Player nicht mehr oeffnen.
// Gespeichertes offen/minimiert ohne gueltiges Video liess
// .hidden am Panel; Toggle toggelte nur das Formular innen.
ok(menus.includes("!modeOn||!selection.youtubeMiniOpen")&&
   menus.includes("toggle?.classList.toggle('hidden',!modeOn)"),
  'Sichtbarkeit folgt YouTube Mode + Zustand, kein hidden-Gefaengnis');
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
ok(menus.includes('selection.youtubeMiniPos=clean')&&
   menus.includes('Number.isFinite(rawX)'),
  'Gespeicherte Position wird geclampt und sanitisiert');
ok(css.includes('z-index:120;pointer-events:auto!important')&&
   css.includes('.youtube-mini{position:fixed;z-index:119'),
  'Knopf/Panel ueber Chat- und Touch-Overlays');
ok(html.includes('online-195'),'cache online-165');

// online-130: Video verrutschte horizontal (Landscape).
// Geometrie-Funktion echt ausfuehren: Portrait/Landscape,
// Safe-Area (Notch), visualViewport-Offset, kein Ueberschreiben.
const rectSrc=menus.slice(menus.indexOf('function youtubeMiniRect'),
  menus.indexOf('function youtubeStoredPos'));
const youtubeMiniRect=eval('('+rectSrc.replace(
  'function youtubeMiniRect','function')+')');
const land=youtubeMiniRect({x:700,y:250,w:320,h:204},
  {width:852,height:393},{left:47,right:47,top:0,bottom:21});
ok(land.x===479&&land.y===162&&land.w===320&&land.h===204,
  'Landscape: exakt in Safe-Area geclampt, Groesse bleibt');
const port=youtubeMiniRect({x:40,y:500,w:300,h:190},
  {width:393,height:852},{left:0,right:0,top:47,bottom:34});
ok(port.x===40&&port.y===500&&port.w===300&&port.h===190,
  'Portrait: gespeicherte Position unveraendert');
const wide=youtubeMiniRect({x:6,y:6,w:900,h:500},
  {width:852,height:393},{left:47,right:47,top:0,bottom:21});
ok(wide.w===746&&wide.h===360&&wide.x===53&&wide.y===6,
  'Horizontaler Frame: nur auf sichtbare Flaeche begrenzt');
ok(menus.includes('youtubeMiniPosByOrientation')&&
   menus.includes('youtubeStoredPos(vp.orientation)')&&
   !menus.includes('selection.youtubeMiniPos={x,y,w,h};\n}\nlet youtubeReadyTimer'),
  'Position je Ausrichtung, Apply ueberschreibt nichts');
ok(menus.includes('vp.offsetLeft+rect.x')&&
   menus.includes('vp.offsetTop+rect.y')&&
   menus.includes('box.left-vp.offsetLeft'),
  'visualViewport-Offset in Anzeige und Drag');
ok(menus.includes("addEventListener('orientationchange'")&&
   menus.includes("visualViewport?.addEventListener('resize',scheduleYoutubePos)")&&
   menus.includes("visualViewport?.addEventListener('scroll',scheduleYoutubePos)")&&
   menus.includes('setTimeout(scheduleYoutubePos,280)'),
  'Rotation/Resize/visualViewport setzen Position neu');
ok(css.includes('left:12px;right:12px;top:12px;bottom:12px')&&
   css.includes('margin:0;border:0;background:#000;transform:none'),
  'Letterbox-Flaeche zentriert, kein Transform-Versatz');
ok(html.includes('online-195'),'cache online-165');

console.log(`youtube-parallel: ${n} checks ok`);
