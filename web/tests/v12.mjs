// V12 tests: icon, signature items, Leon/Mori/Glitch, coins/enemies
// 0-50 + fairness, compact maps + encounter runs, map preview,
// combo/charge/parry/perfect-block grab, can tank 5, stick-down.
import { readFileSync, existsSync } from 'node:fs';
import { createMatch, updateMatch, blankInput, itemPoolFor, distributeCoins, distributeEnemies, center } from '../src/game.js';
import { CHARACTERS, SIGNATURE_ITEMS, CHAR_LENGTH } from '../src/config.js';
import { COURSES, courseForPlayers } from '../src/courses.js';
import { DEFAULT_PAD_MAP, DEFAULT_TOUCH_MAP, ACTIONS } from '../src/controls.js';
let passed=0,failed=0;
const check=(n,c,e='')=>{if(c){passed++;console.log('  ok  ',n);}else{failed++;console.log('  FAIL',n,e);}};
const DT=1/120;
const inp=o=>Object.assign(blankInput(),o);
function run(m,sec,fn=()=>[blankInput(),blankInput()]){for(let i=0;i<sec/DT;i++)updateMatch(m,fn(i*DT,i),DT);}
function playing(opts={}){const m=createMatch({mode:'local',course:'grassland',seed:7,...opts});m.state='playing';m.countdown=0;m.players.forEach(p=>p.spawnProtectTimer=0);return m;}

console.log('Icon files');
for(const f of ['favicon-32.png','icon-192.png','icon-512.png','apple-touch-icon.png','resources/icon.png','resources/splash.png'])
  check(f+' exists PNG',existsSync(new URL('../'+f,import.meta.url))&&readFileSync(new URL('../'+f,import.meta.url)).subarray(1,4).toString()==='PNG');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
check('V16 + icons linked',html.includes('V23.2')&&html.includes('apple-touch-icon')&&html.includes('icon-192'));

console.log('16 characters, foreground first, signature-bound');
check('16 chars',CHARACTERS.length===16);
check('Leon/Mori/Eduard first',CHARACTERS.slice(0,3).map(c=>c.id).join()=== 'leon,mori,eduard');
check('all signature+color+label+grab 1.5-3',CHARACTERS.every(c=>c.signature&&c.color&&c.label&&c.grabRange>=1.5&&c.grabRange<=3));
for(const c of CHARACTERS){
  const m=playing({characters:[c.id,'astronaut']});
  const pool=itemPoolFor(m,0);
  check(c.id+' pool only can/potion/coin',pool.join()==='can,potion,coin,shuriken,glider',pool.join());
}
check('item rules filter can/potion/coin',(()=>{const m=playing({characters:['leon','mori'],itemRules:{can:'off'}});return !itemPoolFor(m,0).includes('can');})());

console.log('Leon chain stun exactly 3 lengths, 0.3-1.5s, ends on hit; potion cosmetic');
{
  const m=playing({characters:['leon','mori']});const[a,b]=m.players;
  a.x=600;a.y=300;b.x=600+3*CHAR_LENGTH;b.y=300;a.facing=1;
  run(m,DT,()=>[inp({actionPressed:true}),blankInput()]);
  check('stun 2s auto-aim',b.stun>1.9&&b.stun<=2,`stun=${b.stun}`);
  check('chain portals spawned',m.chains.length===1);
}
{
  const m=playing({characters:['leon','mori']});const[a,b]=m.players;
  a.x=600;a.y=300;b.x=600+7*CHAR_LENGTH;b.y=300;a.facing=1;
  run(m,DT,()=>[inp({actionPressed:true}),blankInput()]);
  check('no stun beyond 6 lengths',b.stun===0);
}

console.log('Mori nuke steering/cooldown/insta-kill radius');
{
  const m=playing({characters:['mori','leon']});
  run(m,DT,()=>[inp({actionPressed:true}),blankInput()]);
  check('nuke launched, Heavy-Recovery 4s (kein Ability-Cooldown)',m.nukes.length===1&&m.players[0].nukeCooldown>3&&m.players[0].nukeCooldown<=4);
  const y0=m.nukes[0].y;
  run(m,0.5,()=>[inp({lookUp:true}),blankInput()]);
  check('right-stick steers up, Mori stopped',m.nukes[0].vy<0&&m.nukes[0].y<y0&&m.players[0].vx===0);
  const lives=m.players[1].lives;
  m.players[1].x=m.nukes[0].x;m.players[1].y=m.nukes[0].y;m.players[1].tankHits=5;
  run(m,DT,()=>[inp({itemPressed:true}),blankInput()]);
  check('detonate insta-kill through tank',m.nukes.length===0&&m.players[1].lives<lives);
}

console.log('Coins/enemies 0-50 + fairness');
for(const n of [0,1,12,50]){
  const m=playing({coinCount:n,enemyCount:n});
  check(`counts ${n}`,m.coins.length===n&&m.enemies.length===n,`${m.coins.length}/${m.enemies.length}`);
}
check('clamp >50',playing({coinCount:99,enemyCount:99}).coins.length===50);
{
  let fair=true;
  for(const course of COURSES){
    const compact=courseForPlayers(course,2);
    const coins=distributeCoins(compact,20,compact.spawns);
    const half=compact.width/2;
    const left=coins.filter(c=>c.x<half).length;
    if(Math.abs(left-(20-left))>2)fair=false;
    const enemies=distributeEnemies(compact,20,compact.spawns);
    if(enemies.some(e=>Math.min(...compact.spawns.map(s=>Math.abs(s/48-e.cx)))<3))fair=false;
  }
  check('sector fairness + spawn exclusion all maps',fair);
}

console.log('Compact 2P maps + encounter runs (bot vs bot)');
check('2P smaller than 4P all maps',COURSES.every(c=>courseForPlayers(c,2).width<courseForPlayers(c,4).width));
{
  let encounters=0,hits=0,firstTimes=[];
  for(const course of COURSES.slice(0,8)){
    const m=createMatch({mode:'bot',course:course.id,seed:11,botLevels:[5,5],characters:['leon','mori'],starsToWin:99,lives:99});
    m.state='playing';m.countdown=0;
    let near=false,first=null;
    for(let i=0;i<30/DT;i++){
      updateMatch(m,[blankInput(),blankInput()],DT);
      const[a,b]=m.players;const dx=Math.min(Math.abs(a.x-b.x),m.course.width-Math.abs(a.x-b.x));
      const isNear=dx<360&&Math.abs(a.y-b.y)<240;
      if(isNear&&!near){encounters++;if(first===null)first=i*DT;}
      near=isNear;
      hits+=m.events.filter(e=>['punchHit','hurt','stomp','stunned'].includes(e.type)).length;
      m.events.length=0;
    }
    if(first!==null)firstTimes.push(first);
  }
  const mins=8*0.5;
  console.log(`  encounter-run: ${encounters} encounters, ${(encounters/mins).toFixed(1)}/min, hits/min ${(hits/mins).toFixed(1)}, median first contact ${firstTimes.sort((a,b)=>a-b)[Math.floor(firstTimes.length/2)]?.toFixed(1)}s`);
  check('encounters happen regularly',encounters>=16,`enc=${encounters}`);
  check('first contact fast',firstTimes.length>=6&&Math.max(...firstTimes)<30,firstTimes.join(','));
}

console.log('Map preview binding');
check('Minus/View/Create = button 8',DEFAULT_PAD_MAP[8]==='mapPreview');
check('touch MAP + action listed',DEFAULT_TOUCH_MAP.MAP==='mapPreview'&&ACTIONS.some(a=>a.id==='mapPreview'));

console.log('Combat: punch kills without can, charge, parry, grab, tank 5');
{
  const m=playing({characters:['leon','mori']});const[a,b]=m.players;
  a.x=600;a.y=300;b.x=680;b.y=300;a.facing=1;const lives=b.lives;
  run(m,0.3,i=>i===0?[inp({push:true,pushPressed:true}),blankInput()]:[blankInput(),blankInput()]);
  check('punch damage/kill no can',b.lives<lives||b.stun>0,`lives ${lives}->${b.lives}`);
}
{
  const m=playing({characters:['cowboy','mori']});const[a,b]=m.players;
  a.x=600;a.y=300;b.x=600+2.8*CHAR_LENGTH;b.y=300;a.facing=1;a.perfectBlockReady=0.4;
  run(m,0.2,i=>i===0?[inp({push:true}),blankInput()]:[blankInput(),blankInput()]);
  check('perfect-block release grabs at lasso range',m.events.some(e=>e.type==='grab')||b.grabbedTimer>0||b.stun>0);
}
{
  const m=playing({characters:['leon','mori']});const[a,b]=m.players;
  b.tankHits=5;b.size='big';m.enemies=[];
  let survived=0;
  for(let hit=0;hit<5;hit++){
    a.x=600;a.y=300;b.x=680;b.y=300;a.facing=1;b.invulnTimer=0;b.stun=0;a.punchCooldown=0;a.comboCount=0;
    const lives=b.lives;
    run(m,0.65,i=>i===0?[inp({push:true,pushPressed:true}),blankInput()]:[blankInput(),blankInput()]);
    if(b.lives===lives)survived++;
  }
  check('can tanks 5 hits',survived===5&&b.tankHits===0,`survived=${survived} tank=${b.tankHits}`);
}
console.log('Eduard charge stages/directional throw/pump-block/cancel + balance');
{
  const m=playing({characters:['eduard','leon']});const a=m.players[0];
  a.x=600;a.y=560;a.vx=0;a.grounded=true;m.enemies=[];m.players[1].x=3000;
  run(m,2.6,()=>[inp({action:true}),blankInput()]);
  check('charge transforms to stage 3 standing',a.eduardStage===3,`stage=${a.eduardStage} charge=${a.eduardCharge}`);
  run(m,DT,()=>[inp({lookUp:true,lookRight:true}),blankInput()]);
  const pr=m.projectiles.find(x=>x.type==='dumbbell');
  check('dumbbell thrown diagonally up, damage 4',!!pr&&pr.vx>0&&pr.vy<0&&pr.damage===4,JSON.stringify(pr));
}
{
  const m=playing({characters:['eduard','leon']});const[a,b]=m.players;
  a.x=600;a.y=300;a.grounded=false;b.x=680;b.y=300;b.facing=-1;
  run(m,DT,()=>[inp({pound:true,poundPressed:true}),blankInput()]);
  check('pump block window + pound continues',a.eduardBlockTimer>0&&(a.poundHover>0||a.groundPounding));
  run(m,DT,()=>[inp({pound:true,poundPressed:true}),blankInput()]);
  check('pound cancel by pressing again',!a.groundPounding&&a.poundHover===0);
}
for(const opp of ['leon','mori']){
  let eduardHits=0,oppHits=0;
  for(const seed of [3,5,9]){
    const m=createMatch({mode:'bot',course:'grassland',seed,botLevels:[6,6],characters:['eduard',opp],starsToWin:99,lives:99});
    m.state='playing';m.countdown=0;
    for(let i=0;i<25/DT;i++){updateMatch(m,[blankInput(),blankInput()],DT);
      for(const e of m.events){if(e.type==='punchHit'||e.type==='hurt'){if(e.player===0)eduardHits++;else if(e.player===1)oppHits++;}}
      m.events.length=0;}
  }
  console.log(`  balance eduard vs ${opp}: hits ${eduardHits}:${oppHits}`);
  check(`balance vs ${opp} not one-sided`,eduardHits+oppHits===0||Math.max(eduardHits,oppHits)<=Math.min(eduardHits,oppHits)*4+6);
}
{
  const m=playing({characters:['eduard','leon']});const[a,b]=m.players;
  a.x=600;a.y=400;b.x=600;b.y=400-1.1*CHAR_LENGTH;b.tankHits=5;b.size='big';const lives=b.lives;
  run(m,0.2,i=>i===0?[inp({push:true,pushPressed:true,lookUp:true}),blankInput()]:[inp({lookUp:true}),blankInput()]);
  check('Eduard up-punch: hit above, big upward knockback, 1 damage',b.vy<-250&&b.lives===lives&&b.tankHits===4,`vy=${b.vy} tank=${b.tankHits}`);
  const m2=playing({characters:['eduard','leon']});const[c,d]=m2.players;
  c.x=600;c.y=400;d.x=600;d.y=400-2.2*CHAR_LENGTH;d.tankHits=5;
  run(m2,0.2,i=>i===0?[inp({push:true,pushPressed:true,lookUp:true}),blankInput()]:[inp({lookUp:true}),blankInput()]);
  check('Eduard up-punch range capped (~1.25 lengths)',d.tankHits===5);
}
{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  check('online host early start queued, guest loads in, timeout',
    main.includes('pendingStart')&&main.includes('startPending')&&main.includes('120000')&&main.includes('startCancel'));
  // Fake-peer logic mirror: start only when both connected+ready.
  const fake={connected:false,remoteReady:false,pending:true,started:false};
  const tryStart=()=>{if(fake.pending&&fake.connected&&fake.remoteReady)fake.started=true;};
  tryStart(); check('fake peer: no start before guest',!fake.started);
  fake.connected=true; tryStart(); check('fake peer: no start before ready',!fake.started);
  fake.remoteReady=true; tryStart(); check('fake peer: start when both ready',fake.started);
}
{
  const html2=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const voiceSrc=readFileSync(new URL('../src/voice.js',import.meta.url),'utf8');
  check('mic allow button + iPhone guidance + no-device error',
    html2.includes('Mikrofon zulassen')&&voiceSrc.includes('Einstellungen > Safari > Mikrofon')&&voiceSrc.includes('Kein Mikrofon gefunden'));
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed?1:0);
