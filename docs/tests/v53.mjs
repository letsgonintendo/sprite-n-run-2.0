// V53: Doppelsprung Luft, Kombi-Angriffe, Sprint-Toggle, Geraete-Menues,
// Menue-Hintergrund, Main Theme Start, keine Vordergrund-Objekte.
import {createMatch,updateMatch,blankInput,COMBO_ATTACKS_V53,COMBO_SEQUENCES_V53,comboAttackFor} from '../src/game.js';
import {readFileSync} from 'node:fs';
const DT=1/120;let ok=0;const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const inp=o=>Object.assign(blankInput(),o);
function match(chars=['leon','ninja']){const m=createMatch({mode:'local',course:'grassland',seed:7,lives:Infinity,characters:chars});
 m.state='playing';m.countdown=0;m.enemies=[];m.looseStars=[];
 for(const p of m.players){p.spawnProtectTimer=0;p.invulnTimer=0;p.x=1000+p.index*500;p.y=500;p.vx=p.vy=0;p.grounded=true;p.facing=1;}return m;}
const step=(m,n,a=blankInput(),b=blankInput())=>{for(let i=0;i<n;i++)updateMatch(m,[a,b],DT);};
const quick=m=>{step(m,2,inp({push:true}));step(m,2);step(m,34);};
const heavy=(m,o={})=>{step(m,1,inp({action:true,actionPressed:true,...o}));step(m,1,inp({action:true,...o}));};
// Zweiter Sprung in der Luft, nur 1x, Reset am Boden
{const m=match();const p=m.players[0];
 step(m,1,inp({jump:true,jumpPressed:true}));step(m,8);
 t(!p.grounded,'erster Sprung Luft');
 step(m,1,inp({jump:true,jumpPressed:true}));
 t(p.airJumpsUsed===1&&p.vy<-600,'zweiter Sprung Luft vy='+p.vy);
 t(m.events.some(e=>e.type==='airJump'),'airJump Event');
 step(m,8);const vy=p.vy;step(m,1,inp({jump:true,jumpPressed:true}));
 t(p.airJumpsUsed===1,'kein dritter Sprung');
 p.grounded=true;step(m,1);t(p.airJumpsUsed===0,'Reset am Boden');}
// Kombos je Charakter, max 4, Beispiele
{const chars=Object.keys(COMBO_ATTACKS_V53);t(chars.length===16,'16 Charaktere Kombos');
 for(const id of chars){t(Object.keys(COMBO_ATTACKS_V53[id]).length===COMBO_SEQUENCES_V53.length,id+' alle Folgen');
  for(const seq of ['QH','QQH','QQQH','HQQ'])t(!!comboAttackFor(id,seq),id+' '+seq);
  t(COMBO_SEQUENCES_V53.every(s=>s.length<=4),'max 4 Inputs');}
 const names=new Set(chars.map(id=>comboAttackFor(id,'QQH').name));t(names.size===16,'eigene Kombi-Namen je Charakter');}
for(const [seq,fn] of [['QH',m=>{quick(m);heavy(m,{lookRight:true});}],
 ['QQH',m=>{quick(m);quick(m);heavy(m,{lookRight:true});}],
 ['QQQH',m=>{quick(m);quick(m);quick(m);heavy(m,{lookRight:true});}],
 ['HQQ',m=>{heavy(m,{lookRight:true});step(m,70);quick(m);quick(m);}]]){
 const m=match();fn(m);
 t(m.events.some(e=>e.type==='comboAttack'&&e.sequence===seq),seq+' Kombi-Angriff ausgeloest');
}
// Heavy nie ueber Quick-Knopf
{const m=match();quick(m);quick(m);
 t(!m.events.some(e=>e.type==='heavyAttack'||e.type==='comboAttack'),'Quick allein loest kein Heavy/Kombi aus');}
// Sprint-Toggle pure + Settings Default
{globalThis.localStorage={getItem:()=>null,setItem:()=>{}};
 const {sprintToggleStep,loadSettings}=await import('../src/controls.js');
 let st=sprintToggleStep({},true,true,0);t(st.run,'Sprint einmal druecken an');
 st=sprintToggleStep(st,false,true,100);t(st.run,'Sprint bleibt ohne Halten an');
 st=sprintToggleStep(st,true,true,200);t(!st.run,'Sprint nochmal druecken aus');
 t(loadSettings().sprintToggle===true,'Sprint-Toggle Standard an');}
// Menues/Hintergrund/Main Theme/Vordergrund
{const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
 const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
 const controls=readFileSync(new URL('../src/controls.js',import.meta.url),'utf8');
 t(html.includes('V54')&&html.includes('Mobile Settings')&&html.includes('Controller Setting')&&html.includes('Tastatur Setting'),'Geraete-Menues');
 t((html.match(/menu-backdrop-chars/g)||[]).length===1&&(html.match(/portraits-v39\//g)||[]).length===16,'alle 16 Charaktere im Menue-Hintergrund');
 t(html.includes('menu-backdrop-logo')&&css.includes('body[data-screen]:not([data-screen="title"])'),'Schriftzug-Hintergrund, Start gleich');
 t(main.includes('refreshControlsHub')&&main.includes("openEditor('controlsHub','touch')")&&main.includes("openEditor('controlsHub','pad')")&&main.includes("openEditor('controlsHub','key')"),'nur jeweiliges Geraet');
 t(controls.includes('editor-fade-window')&&css.includes('mask-composite:intersect'),'transparent ausfadendes Fenster');
 t(controls.includes('edSprintToggle')&&controls.includes('Einmal drücken'),'Sprint im Steuerungsmenue umstellbar');
 t(html.includes('Main Theme')&&main.includes("setMusic('menu')")&&main.includes('Main Theme läuft'),'Main Theme Startbildschirm');
 t(render.includes('FOREGROUND_OBJECTS_V53=false')&&!render.includes('drawStrip(c, strips.fore'),'keine Objekte vor Spielebene');
 t(render.includes('paintIsoVoxelLayer(g, theme, deco, 2)'),'Hintergrundkulissen unveraendert');}
console.log('v53',ok,'ok');
