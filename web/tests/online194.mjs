// online-194: YouTube-Knopf standardmaessig ausgeblendet,
// eigene Einstellungs-Kategorie YouTube Mode mit An/Aus-Toggle.
import assert from 'node:assert';
import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

ok(html.includes('id="youtubeModeButton"')&&
   html.includes('data-cat="youtube-mode"')&&
   html.includes('>YouTube Mode</span>'),
  'Eigene Kategorie YouTube Mode in Einstellungen');
ok(html.includes('data-screen="youtubeMode"')&&
   html.includes('id="youtubeModeToggle"')&&
   html.includes('YouTube Mode: Aus'),
  'Kategorie-Screen mit An/Aus-Toggle, Start Aus');
ok(menus.includes('youtubeMode:false')&&
   menus.includes("selection.youtubeMode=store.get('selection',{}).youtubeMode===true"),
  'Standard Aus, nur ausdruecklich gespeichertes An zaehlt');
ok(html.includes('class="youtube-toggle hidden" id="youtubeToggle"')&&
   css.includes('.youtube-toggle.hidden{display:none!important}'),
  'Knopf schon im HTML versteckt, kein Aufblitzen');
ok(menus.includes("toggle?.classList.toggle('hidden',!modeOn)")&&
   menus.includes("!modeOn||!selection.youtubeMiniOpen"),
  'Aus versteckt Knopf und Miniplayer immer');
ok(menus.includes('function setYoutubeMode(on)')&&
   menus.includes("setYoutubeMode(selection.youtubeMode!==true)")&&
   menus.includes('syncYoutubeUi(); saveSelection();'),
  'Toggle wirkt sofort und wird gespeichert');
ok(menus.includes("if(open&&selection.youtubeMode!==true)")&&
   menus.includes('YouTube Mode erst in den Einstellungen anmachen'),
  'Miniplayer laesst sich bei Aus nicht oeffnen');
ok(menus.includes("case 'youtubeMode': showScreen('settings'); break;")&&
   menus.includes("showScreen('youtubeMode'); refreshYoutubeMode();"),
  'Kategorie oeffnen und Zurueck zu Einstellungen');
ok(menus.includes('selection.youtubeMode&&selection.youtubeMiniOpen&&youtubeVideoId'),
  'Gespeicherter Miniplayer startet nur im YouTube Mode');
ok(html.includes('standardmäßig aus')&&
   html.includes('Einstellungen → YouTube Mode'),
  'Erklaerung in Kategorie und Audio');
console.log(`online194: ${n} checks ok`);
// Bein-Korrektur online-194 (gleiche Version)
import { seqForState, gaitLegLayersFor, GAIT_LEG_LAYERS }
  from '../src/art.js';
ok(seqForState('leon','run').length===32&&
   seqForState('leon','sprint').length===32,
  'Leon Lauf/Sprint Loop auf 32 Schritte verlaengert');
{
 const a=gaitLegLayersFor('leon','run',0,1);
 const half=gaitLegLayersFor('leon','run',16/21.33,1);
 ok(a.legA.x===1&&a.legB.x===-1&&
    half.legA.x===-1&&half.legB.x===1&&
    half.legA.xAxisStartSwapped&&half.legB.xAxisStartSwapped,
   'Beine nehmen Anfangs-X-Position des anderen ein');
 ok(a.rearLeg.surface==='inside'&&a.rearLeg.depth>a.frontLeg.depth&&
    half.rearLeg.surface==='inside'&&
    half.rearLeg.depth>half.frontLeg.depth,
   'Hinteres Innenbein vor vorderem Aussenbein');
 ok(GAIT_LEG_LAYERS.rearInsideInFrontOfFrontOutside&&
    GAIT_LEG_LAYERS.xAxisStartPositionSwap,
   'Spec Innenbein vorne + X-Tausch');
}
console.log('online194-legs',n,'checks ok');
