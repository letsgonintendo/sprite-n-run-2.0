// Fastfall + Lasso-Glow + Quick-Cancel (Leon 2026-12-29 22:07)
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, MOVE, lassoTimingGlow, botInput }
  from '../src/basic.js';
import { stateChecksum } from '../src/online.js';
const idle={left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,special:false,
  specialPressed:false,attack:false,attackPressed:false,shield:false,
  shieldPressed:false,grab:false,grabPressed:false,sprintPressed:false};
const DT=1/120; let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const run=(s,i,k)=>{for(let j=0;j<k;j++)step(s,[i,idle],DT);};
function setup(){const s=makeState('2p',{enemyCount:0});
  run(s,idle,40); const p=s.players[0];
  p.x=400;p.face=1;p.vx=p.vy=0;s.players[1].x=1100;
  s.sprite.active=false; return {s,p};}
ok(MOVE.fastFallFactor===3.5,'Fastfall exakt 3,5x');
// Sprung, dann frisch runter: doppelte Schwerkraft + Kappe
{
  const {s,p}=setup();
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(!p.grounded&&p.jumpedAir,'Sprung ausgefuehrt');
  run(s,{...idle,jump:true},20);
  ok(p.vy<0,'noch Aufstieg vor Hoehepunkt');
  step(s,[{...idle,down:true},idle],DT);
  ok(!p.fastFalling,'kein Fastfall vor Hoehepunkt');
  step(s,[idle,idle],DT);
  for(let i=0;i<80&&p.vy<0;i++)step(s,[{...idle,jump:true},idle],DT);
  ok(p.vy>=0,'Hoehepunkt erreicht');
  const vy0=p.vy;
  step(s,[{...idle,down:true},idle],DT);
  ok(p.fastFalling,'frisch runter = Fastfall');
  ok(Math.abs(p.vy-(Math.max(vy0,0)+MOVE.gravity*3.5*DT))<0.01,
    'Schwerkraft exakt 3,5x vy='+p.vy);
  ok(s.moveSoundQueue.includes('fastfall'),'Fastfall-Sound');
  for(let i=0;i<240&&!p.grounded;i++)step(s,[{...idle,down:true},idle],DT);
  ok(p.grounded&&!p.fastFalling,'Landung beendet Fastfall');
}
// Gehaltenes Runter vor Sprung zaehlt nicht
{
  const {s,p}=setup();
  step(s,[{...idle,down:true},idle],DT); // ducken, Kante verbraucht
  step(s,[{...idle,down:true,jump:true,jumpPressed:true},idle],DT);
  run(s,{...idle,down:true,jump:true},55);
  ok(!p.fastFalling,'gehaltenes Runter kein Fastfall, auch am Hoehepunkt');
  step(s,[idle,idle],DT);
  step(s,[{...idle,down:true},idle],DT);
  ok(p.fastFalling,'loslassen + frisch runter ab Hoehepunkt = Fastfall');
}
// Jederzeit neu aktivierbar (Leon 22:37)
{
  const {s,p}=setup();
  p.y-=220;p.grounded=false;p.jumpedAir=false;p.vy=100;
  step(s,[{...idle,down:true},idle],DT);
  ok(p.fastFalling,'im Fall frisch aktivierbar, auch ohne Sprung');
}
// Kappe exakt 2x maxFall
{
  const {s,p}=setup();
  p.y=-400; // nicht in Top-Death-Zone (online-130)
  p.grounded=false;p.jumpedAir=true;p.vy=MOVE.maxFall;
  step(s,[{...idle,down:true},idle],DT);
  run(s,{...idle,down:true},10);
  p.vy=MOVE.maxFall*3.5-5; step(s,[{...idle,down:true},idle],DT);
  ok(p.vy<=MOVE.maxFall*3.5+0.01&&p.vy>MOVE.maxFall,
    'Fallkappe 3,5x vy='+p.vy.toFixed(0));
}
// Lasso-Glow: Sprite in Reichweite, ausgefahren, Fastfall-Timing
{
  const {s,p}=setup();
  s.sprite.active=true;s.sprite.x=p.x+p.w/2+260;
  s.sprite.y=p.y+p.h/2;s.sprite.r=26;s.sprite.lassoBy=-1;
  ok(lassoTimingGlow(s,p).active,'Glow: Sprite in Reichweite');
  p.spriteLassoMode=true;p.attackKind='grab';
  ok(lassoTimingGlow(s,p).intensity===1,'Glow auch ausgefahren');
  p.spriteLassoMode=false;p.attackKind='';p.lassoPulling=true;
  ok(lassoTimingGlow(s,p).active,'Glow beim Ziehen');
  p.lassoPulling=false;s.sprite.active=false;
  p.grounded=false;p.jumpedAir=true;p.vy=0;p.y-=160;
  ok(lassoTimingGlow(s,p).reason==='fastfall','Glow Fastfall-Timing');
  const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
  ok(art.includes('whipGlow'),'Hueft-Lasso zeichnet Glow');
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(basic.includes('glowPulse'),'ausgefahrene Schnur leuchtet');
}
// Quick direkt nach Doppelsprung cancelt Ball sofort (alle Richtungen)
for(const [name,extra] of [['neutral',{}],['vorne',{right:true}],
    ['hinten',{left:true}],['oben',{up:true}],['unten',{down:true}]]){
  const {s,p}=setup();
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  run(s,{...idle,jump:true},12);
  step(s,[{...idle,jump:true,jumpPressed:true},idle],DT);
  ok(p.football&&p.doubleBall,'Doppelsprung-Ball '+name);
  step(s,[{...idle,...extra,quick:true,quickPressed:true},idle],DT);
  ok(!p.football&&!p.doubleBall,'Ball sofort gecancelt '+name);
  ok(p.attackT>0&&p.attackKind,'Quick startet sofort '+name+' '+p.attackKind);
  ok(s.moveSoundQueue.includes('ballcancel'),'Cancel-Sound '+name);
}
// Up-Heavy-Fussball wird NICHT per Quick gecancelt
{
  const {s,p}=setup();
  p.y-=200;p.grounded=false;p.football=true;p.doubleBall=false;
  p.footballApex=false;p.vy=-600;
  step(s,[{...idle,quick:true,quickPressed:true},idle],DT);
  ok(p.football,'Up-Heavy-Ball bleibt');
}
// Bots: Ball-Cancel + Fastfall als legale Inputs
{
  const {s,p}=setup(); const bot=s.players[1];
  s.botLevels={1:10}; bot.x=p.x+110;bot.y=p.y;bot.face=-1;
  bot.grounded=false;bot.football=true;bot.doubleBall=true;bot.vy=-300;
  let inp=null;
  for(let i=0;i<40&&!inp?.quickPressed;i++)inp=botInput(s,DT,1);
  ok(inp.quickPressed,'Bot cancelt Ball per Quick');
  bot.football=false;bot.doubleBall=false;bot.jumpedAir=true;
  bot.fastFalling=false;bot.vy=0;bot.y=p.y-260;bot.attackT=0;
  inp=null;
  for(let i=0;i<40&&!inp?.down;i++)inp=botInput(s,DT,1);
  ok(inp.down,'Bot Fastfall-Input');
}
// Online-Checksum sieht Fastfall/Ball-Zustand
{
  const {s,p}=setup(); const a=stateChecksum(s);
  p.fastFalling=true;p.jumpedAir=true;
  ok(stateChecksum(s)!==a,'Checksum Fastfall');
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  ok(html.includes('Fastfall')&&html.includes('3,5× so schnell'),
    'Hilfe Fastfall');
  ok(html.includes('cancelt die Ball-Animation'),'Hilfe Ball-Cancel');
  ok(html.includes('Aufleuchten des Lassos'),'Hilfe Lasso-Glow');
}
console.log('fastfall-ballcancel',n,'ok');
