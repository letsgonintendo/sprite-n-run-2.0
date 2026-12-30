// HUD konfigurieren pro Spieler + 3P/4P Split (Leon 27.12.)
import assert from 'node:assert'; import fs from 'node:fs';
import { splitScreenViewports, makeState, step, cameraForPlayer,
  normalizeHudByPlayer, defaultHudConfig, hudElementBox,
  hudElementCenter, pauseButtonLayouts, spriteCompassLayout,
  wonderHudLayout, percentHudLayout, foeFor, handleKO }
  from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');

// Geometrie 2P/3P/4P
ok(JSON.stringify(splitScreenViewports(1280,720,'2p').map(v=>[v.x,v.y,v.w,v.h]))==='[[0,0,640,720],[640,0,640,720]]','2P vertikal halbiert');
ok(JSON.stringify(splitScreenViewports(1280,720,'3p').map(v=>[v.x,v.y,v.w,v.h]))==='[[0,0,1280,240],[0,240,1280,240],[0,480,1280,240]]','3P drei horizontale Streifen');
ok(JSON.stringify(splitScreenViewports(1280,720,'4p').map(v=>[v.x,v.y,v.w,v.h]))==='[[0,0,640,360],[640,0,640,360],[0,360,640,360],[640,360,640,360]]','4P Viertel');
for(const mode of ['3p','4p']){
  const s=makeState(mode,{}); const vps=splitScreenViewports(1280,720,mode);
  ok(s.players.length===vps.length,mode+' spieleranzahl');
  vps.forEach((vp,i)=>{const p=s.players[i]; p.y=312; // Map-Mitte, sonst klemmt Kamera an Unterkante
    const c=cameraForPlayer(p,null,vp.w,vp.h);
    ok(Math.abs(p.x+p.w/2-(c.x+vp.w/2))<1e-9,mode+' kamera mitte x P'+(i+1));
    ok(Math.abs(p.y+p.h/2-(c.y+vp.h/2))<1e-9,mode+' kamera mitte y P'+(i+1));});
  const idle={}; for(let i=0;i<30;i++) step(s,[idle,idle,idle,idle],1/120);
  ok(s.players.every(p=>Number.isFinite(p.x)),mode+' step laeuft');
  ok(foeFor(s,s.players[0]).id!==0,mode+' gegnerwahl');
}
// KO-Elimination 4P: erst letzter gewinnt Runde
{ const s=makeState('4p',{lives:1,roundsToWin:1});
  handleKO(s,s.players[0],s.players[1]);
  ok(s.players[1].out&&!s.over,'4P einer raus, runde laeuft');
  handleKO(s,s.players[0],s.players[2]);
  handleKO(s,s.players[0],s.players[3]);
  ok(s.over&&s.winner===s.players[0],'4P letzter gewinnt'); }

// HUD-Konfig pro Spieler: Position/Groesse/Deckkraft, Reset-Standard
const hud=normalizeHudByPlayer([
  {badge:{x:20,y:20,scale:1.5,opacity:0.5},
   percent:{x:80,y:80,scale:0.5,opacity:0.2},
   pause:{x:90,y:10,scale:2,opacity:0.7}},
  null,null,{pause:{x:10,y:90,scale:1,opacity:0.3}}]);
ok(hud[0].badge.x===20&&hud[0].badge.scale===1.5&&hud[0].badge.opacity===0.5,'P1 badge konfig');
ok(hud[1].badge.x===null&&hud[1].badge.opacity===1,'P2 standard unberuehrt');
ok(hud[3].pause.opacity===0.3,'P4 pause deckkraft');
ok(normalizeHudByPlayer([{badge:{x:999,scale:9,opacity:0}}])[0].badge.x===98,'position geklemmt');
ok(defaultHudConfig().percent.opacity===1,'reset standard');
const vp4=splitScreenViewports(1280,720,'4p')[3];
const box=hudElementBox(vp4,hud[3],'pause',3,'4p');
ok(box.cx===vp4.x+vp4.w*0.1&&box.opacity===0.3,'P4 pause nur in seinem Viertel');
const badges=wonderHudLayout(1280,720,'4p',hud);
ok(badges.length===4&&badges[0].opacity===0.5,'4P badges mit deckkraft');
const pcts=percentHudLayout(1280,720,'3p',hud);
ok(pcts.length===3,'3P prozente je streifen');
const pauses=pauseButtonLayouts(1280,720,'4p',hud);
ok(pauses.length===4&&pauses[0].opacity===0.7,'pause je spieler');
const needles=spriteCompassLayout(1280,720,'4p',hud);
ok(needles.length===4&&Math.abs(needles[0].cx-pauses[0].cx)<1,'kompass folgt pause P1');
ok(hudElementCenter(hud[0],'percent',0,'4p').x===80,'prozent position gespeichert');

// Menue-Verdrahtung
ok(html.includes('id="hudConfigButton"')&&html.includes('id="pauseAllSettings"'),'HUD Kategorie, Pause ueber Einstellungen');
ok(html.includes('data-screen="hudConfig"')&&html.includes('id="hudPreview"'),'HUD editor screen');
ok(menus.includes('renderHudConfig')&&menus.includes('hudPlayerTabs'),'spieler-tabs editor');
ok(menus.includes("mkSlider('Deckkraft'")&&menus.includes("mkSlider('Größe'"),'groesse+deckkraft regler');
ok(menus.includes('hudResetPlayer')&&menus.includes('hudResetAll'),'reset');
ok(menus.includes("modePick('3p')")&&menus.includes("modePick('4p')"),'3P/4P starten echt');
ok(basic.includes('botInput(state,dt,i)'),'CPU fuellt freie slots');
ok(html.includes('Drei horizontale Streifen')&&html.includes('2×2 Viertel'),'modus beschreibung');
ok(css.includes('.hud-preview-el')&&css.includes('.hud-slider'),'editor css');
ok(html.includes('online-102'),'cache online-102');
console.log(`hud-split: ${n} ok`);
