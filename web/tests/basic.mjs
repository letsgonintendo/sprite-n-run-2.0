import assert from 'node:assert';
import { makeState, step, MOVE, FIGHT, MAP, blockAt, UNIT } from '../src/basic.js';
const idle = { left:false,right:false,jump:false,jumpPressed:false,attackPressed:false };
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Alle Spieler identischer Crash Dummy
let s=makeState('2p');
ok(s.players[0].w===s.players[1].w && s.players[0].h===s.players[1].h,'gleicher Dummy');
ok(!('signature' in s.players[0]) && !('profile' in s.players[0]),'keine Profile/Signatures');
// Standard-Blöcke vorhanden
for (const ch of ['#','=','?','B']) ok(MAP.some(r=>r.includes(ch)),'Block '+ch);
ok(blockAt(0,14).name==='Cube','Cube');
// Laufen + Reibung
for(let i=0;i<120;i++) step(s,[{...idle,right:true},idle],1/120);
ok(s.players[0].vx>200 && s.players[0].vx<=MOVE.maxSpeed,'laufen gedeckelt');
const x=s.players[0].x;
for(let i=0;i<240;i++) step(s,[idle,idle],1/120);
ok(Math.abs(s.players[0].vx)<5,'reibung stoppt');
// Sprung + Doppelsprung (Movement-Aufbau)
s=makeState('2p');
for(let i=0;i<30;i++) step(s,[idle,idle],1/120);
ok(s.players[0].grounded,'boden');
step(s,[{...idle,jump:true,jumpPressed:true},idle],1/120);
ok(s.players[0].vy<0,'sprung');
step(s,[{...idle,jump:true,jumpPressed:true},idle],1/120);
ok(s.players[0].lastJump==='Doppelsprung','doppelsprung');
// Basic Angriff trifft, Schaden+Knockback, Cooldown
s=makeState('2p');
s.players[0].x=500; s.players[1].x=560; s.players[0].face=1;
for(let i=0;i<10;i++) step(s,[idle,idle],1/120);
step(s,[{...idle,attackPressed:true},idle],1/120);
for(let i=0;i<30;i++) step(s,[idle,idle],1/120); // Windup -> aktive Frames
ok(s.players[1].hp===FIGHT.hp-1,'angriff -1 HP');
ok(s.players[1].vx>0,'knockback');
ok(s.players[0].attackCd>0,'cooldown');
// CPU bewegt sich / kein Crash lange Simulation
s=makeState('cpu');
for(let i=0;i<120*60;i++) step(s,[{...idle,right:i%240<120,jumpPressed:i%300===0,jump:i%300<40,attackPressed:i%200===0},idle],1/120);
ok(s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)),'60s sim endlich');
ok(s.players[1].x>=0,'cpu laeuft');
// Loop-Welt
s=makeState('2p'); s.players[0].x=39.9*UNIT;
for(let i=0;i<60;i++) step(s,[{...idle,right:true},idle],1/120);
ok(s.players[0].x<10*UNIT,'map loopt');
console.log(`basic tests ${n} ok`);
