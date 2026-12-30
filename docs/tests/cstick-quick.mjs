// Rechter Stick = Quick Attack (Leon 22:59, online-107):
// Luft exakt wie Richtung+Quick, Boden Reihenfolge
// nicht laufen = Quick zuerst, laufen = Fast Attack.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, rightStickQuickDirection,
  cstickQuickKindFor, cstickHeavyKindFor, quickKindFor, specialKindFor,
  rstickModeForDir, normalizeRstickDirs } from '../src/basic.js';
import { inputToWire, wireToInput } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
 jumpPressed:false,quick:false,quickPressed:false,special:false,
 specialPressed:false,attack:false,attackPressed:false,shield:false,
 shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false,
 cstickLeft:false,cstickRight:false,cstickUp:false,cstickDown:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
function setup(){const s=makeState('2p',{enemyCount:0});
 for(let i=0;i<40;i++)step(s,[idle,idle],DT);
 const [p,foe]=s.players;p.x=720;foe.x=1500;foe.y=p.y;
 p.face=1;p.vx=p.vy=0;foe.vx=foe.vy=0;s.sprite.active=false;
 return{s,p,foe};}
const flick=dir=>({...idle,quick:true,quickPressed:true,
 attack:true,attackPressed:true,
 ['cstick'+dir[0].toUpperCase()+dir.slice(1)]:true});
// Hysterese: Flick, Halten kein Dauerfeuer, Neutral scharf
{
 let r=rightStickQuickDirection(0.9,0.1,'');
 ok(r.pressed==='right'&&r.state==='right','Flick rechts loest aus');
 r=rightStickQuickDirection(0.95,0,r.state);
 ok(r.pressed===''&&r.state==='right','Halten feuert nicht erneut');
 r=rightStickQuickDirection(0.5,0.4,r.state);
 ok(r.pressed===''&&r.state==='right','diagonal gehalten kein neuer Flick');
 r=rightStickQuickDirection(0.1,0.05,r.state);
 ok(r.state===''&&r.pressed==='','Neutral setzt Hysterese zurueck');
 r=rightStickQuickDirection(-0.9,0,r.state);
 ok(r.pressed==='left','neuer Flick links nach Neutral');
 ok(rightStickQuickDirection(0.2,0.2,'').pressed==='',
  'Neutral/unter Schwelle keine Attacke');
 ok(rightStickQuickDirection(0.7,0.85,'').pressed==='down',
  'Diagonale dominante Achse runter');
 // online-107: Diagonal-unten ist eigene Spin-Eingabe
 const dd=rightStickQuickDirection(-0.85,0.7,'');
 ok(dd.pressed==='down'&&dd.diagonalDownSide===-1,
  'Diagonal-unten Flick links erkannt');
 ok(rightStickQuickDirection(-0.95,0.3,'').pressed==='left',
  'fast horizontal bleibt links (Puffer)');
 ok(cstickQuickKindFor('down',{grounded:false},false,-1)==='sidewhirl'&&
  cstickQuickKindFor('down',{grounded:false},false,0)==='dair'&&
  cstickQuickKindFor('down',{grounded:true},false,-1)==='slide',
  'Diagonal-unten Luft Spin, gerade Spike, Boden Slide');
}
// Boden nicht laufen: Quick zuerst, dann Laufen = Ftilt + Stopp
{
 const {s,p}=setup(); p.vx=60;
 step(s,[flick('right'),idle],DT);
 ok(p.attackKind==='ftilt'&&p.face===1&&p.vx===0,
  'Stand Flick rechts = Beinkick, stoppt kind='+p.attackKind);
 ok(p.lastCstickWasRunning===false,'Reihenfolge Quick zuerst');
}
{
 const {s,p}=setup(); p.face=1; p.vx=0;
 step(s,[flick('left'),idle],DT);
 ok(p.attackKind==='ftilt'&&p.face===-1,
  'Stand Flick links = Beinkick links');
}
// Boden laufen: Laufen zuerst, dann Quick = Fast Attack/Dash
{
 const {s,p}=setup(); p.vx=420;
 step(s,[flick('right'),idle],DT);
 ok(p.attackKind==='dash'&&p.vx>500,
  'Lauf Flick rechts = Dash/Fast Attack vx='+p.vx);
 ok(p.lastCstickWasRunning===true,'Reihenfolge Laufen zuerst');
}
{
 const {s,p}=setup(); p.vx=420; p.face=1;
 step(s,[flick('left'),idle],DT);
 ok(p.attackKind==='dash'&&p.face===-1&&p.vx<-500,
  'Lauf Flick links = Fast Attack in Flick-Richtung');
}
// Boden hoch/runter
{
 const {s,p}=setup(); step(s,[flick('up'),idle],DT);
 ok(p.attackKind==='upswing','Boden Stick hoch = Waffenschwung');
}
{
 const {s,p}=setup(); p.vx=420; step(s,[flick('down'),idle],DT);
 ok(p.attackKind==='slide','Boden Stick runter = Slide');
}
// Luft exakt wie Richtung+Quick, alle Richtungen
for(const [dir,kind] of [['up','upwhirl'],['down','dair'],
    ['right','sidewhirl'],['left','sidewhirl']]){
 const {s,p}=setup(); p.y-=240; p.grounded=false; p.vy=0; p.vx=0;
 const normal={up:dir==='up',down:dir==='down',
   left:dir==='left',right:dir==='right'};
 // Normal Richtung+Quick: Seite dreht erst in Richtung
 const probe={...p,face:dir==='left'?-1:1};
 ok(quickKindFor(normal,probe)===kind,
  'normal '+dir+'+Quick = '+kind);
 step(s,[flick(dir),idle],DT);
 ok(p.attackKind===kind,
  'Luft Stick '+dir+' exakt wie normal = '+kind+' got '+p.attackKind);
 if(dir==='left') ok(p.face===-1,'Luft Flick links dreht links = Fair');
}
// Luft Stick hoch = exakt Wirbel online-87 (145 Grad sofort)
{
 const {s,p}=setup(); p.y-=240; p.grounded=false;
 step(s,[flick('up'),idle],DT);
 ok(p.attackKind==='upwhirl','Stick hoch Luft = Up-Quick Wirbel');
}
// Neutral kein Angriff, Schild nur hoch raus, Leiter-Klick bleibt
{
 const {s,p}=setup(); step(s,[idle,idle],DT);
 ok(p.attackT<=0,'neutral keine Attacke');
}
{
 const {s,p}=setup(); p.shielding=true; p.shieldAge=1;
 step(s,[{...flick('right'),shield:true},idle],DT);
 ok(p.attackKind!=='ftilt','Schild blockt Stick-Seite wie Quick');
}
{
 const {s,p}=setup(); p.shielding=true; p.shieldAge=1;
 step(s,[{...flick('up'),shield:true},idle],DT);
 ok(p.attackKind==='upswing','Stick hoch aus Schild wie hoch+Quick');
}
// Online-Wire traegt Stick-Richtungen
{
 const inp=flick('up'); const out=wireToInput(inputToWire(inp));
 ok(out.cstickUp&&out.quickPressed&&!out.cstickDown,
  'Online-Wire cstickUp');
}
// Belegung/Hilfe
{
 const root=new URL('../',import.meta.url).pathname;
 const basic=fs.readFileSync(root+'src/basic.js','utf8');
 const menus=fs.readFileSync(root+'src/menus.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 ok(basic.includes('Schnellangriff:[2]')&&
  !basic.includes('rstickLeft')&&!menus.includes('rstickLeft')&&
  basic.includes('Leiter:[11]'),
  'Stick nicht in Belegung, Klick Leiter');
 ok(menus.includes('nicht löschbar')&&
  menus.includes('Rechter Stick reindrücken bleibt'),
  'nicht entbindbar + Hinweis');
 ok(html.includes('Rechter Stick = Quick Attack')&&
  html.includes('in der Luft ohne Abweichung')&&
  html.includes('Fast Attack'),
  'Hilfe erklaert Stick-Quick + Reihenfolge');
 ok(cstickQuickKindFor('right',{grounded:true},false)==='ftilt'&&
  cstickQuickKindFor('right',{grounded:true},true)==='dash'&&
  cstickQuickKindFor('up',{grounded:false},false)==='upwhirl',
  'Kind-Logik Boden/Luft');
}

// Optional Heavy statt Quick (Leon): gleiche Richtungen/
// Reihenfolge, Luft exakt Richtung+Heavy
const heavy=dir=>({...flick(dir),quick:false,quickPressed:false,
 attack:false,attackPressed:false,special:true,specialPressed:true,
 cstickHeavy:true});
ok(cstickHeavyKindFor('up')==='screw'&&
 cstickHeavyKindFor('down')==='bomb'&&
 cstickHeavyKindFor('left')==='missile'&&
 cstickHeavyKindFor('')==='','Heavy-Kinds, Neutral nichts');
for(const [dir,kind] of [['up','screw'],['down','bomb'],
    ['right','missile'],['left','missile']]){
 const {s,p}=setup(); p.y-=240; p.grounded=false; p.vy=0;
 const normal={up:dir==='up',down:dir==='down',
   left:dir==='left',right:dir==='right'};
 ok(specialKindFor(normal,p)===kind,'normal '+dir+'+Heavy = '+kind);
 step(s,[heavy(dir),idle],DT);
 ok(p.attackKind===kind&&p.lastCstickMode==='heavy',
  'Luft Stick-Heavy '+dir+' exakt wie normal = '+kind+
  ' got '+p.attackKind);
 if(dir==='left') ok(p.face===-1,'Heavy Flick links Rakete links');
 if(dir==='up') ok(p.football,'Heavy hoch Luft = Fussball');
}
{
 const {s,p}=setup(); p.x=300; p.vx=0; step(s,[heavy('right'),idle],DT);
 ok(p.attackKind==='missile'&&p.lastCstickWasRunning===false&&
  s.projectiles.some(q=>q.kind==='missile'&&q.vx>0),
  'Boden Stand Heavy rechts = Rakete, Heavy zuerst kind='+p.attackKind+' proj='+JSON.stringify(s.projectiles));
}
{
 const {s,p}=setup(); p.x=900; p.vx=420; step(s,[heavy('left'),idle],DT);
 ok(p.attackKind==='missile'&&p.face===-1&&
  p.lastCstickWasRunning===true&&
  p.missileCd>0,
  'Boden Lauf Heavy links = Laufen zuerst, Rakete links');
}
{
 const inp=heavy('down'); const out=wireToInput(inputToWire(inp));
 ok(out.cstickDown&&out.cstickHeavy,'Online-Wire cstickHeavy');
}
{
 const root=new URL('../',import.meta.url).pathname;
 const menus=fs.readFileSync(root+'src/menus.js','utf8');
 const basic=fs.readFileSync(root+'src/basic.js','utf8');
 const html=fs.readFileSync(root+'index.html','utf8');
 const css=fs.readFileSync(root+'styles.css','utf8');
 const panelAt=menus.indexOf('edRstickAttack');
 const tableAt=menus.indexOf('mapping-head mapping-header-row');
 ok(panelAt>0&&panelAt<tableAt&&
  menus.includes('Rechter Stick: Quick / Heavy Attacks'),
  'Panel genau ueber der Tastenbelegung');
 for(const d of ['up','down','left','right'])
   ok(menus.includes(`data-rstick-dir="${d}"`),
     'Switch je Richtung '+d);
 ok(menus.includes('rstick-live')&&menus.includes('edRstickDot')&&
  !menus.includes('edRstickModeStatus')&&
  !menus.includes('data-rstick-mode'),
  'Stick Mitte live, keine Beschreibung/alte Anzeige');
 ok(menus.includes('rstickAttackDirs')&&
  basic.includes('rstickAttackDirs')&&
  css.includes('.rstick-cross')&&css.includes('.rstick-switch'),
  'Richtungs-Einstellung Auto-Save + Style');
 ok(html.includes('nicht entbindbar')&&
  html.includes('über der Tastenbelegung')&&
  html.includes('Switch in jede Richtung'),
  'Hilfe Panel je Richtung');
 // Migration alte globale Einstellung + individuell
 ok(normalizeRstickDirs(null,'heavy').up==='heavy'&&
  normalizeRstickDirs({up:'heavy'},'quick').down==='quick'&&
  normalizeRstickDirs({up:'heavy'},'quick').up==='heavy',
  'Migration global -> je Richtung');
 const dirs={up:'heavy',down:'quick',left:'heavy',right:'quick'};
 ok(rstickModeForDir(dirs,'up')==='heavy'&&
  rstickModeForDir(dirs,'down')==='quick'&&
  rstickModeForDir(dirs,'left')==='heavy'&&
  rstickModeForDir(dirs,'right')==='quick'&&
  rstickModeForDir(null,'up')==='quick',
  'Gameplay Modus exakt je Richtung');
}

console.log(`cstick-quick tests ${n} ok`);
