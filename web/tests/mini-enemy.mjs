// Mini-Gegner (Leon, 2026-12-29): 1:1 unser Moveset, aber nur
// halb so stark wie ein normaler Character - halber Prozent-
// Schaden und halber Knockback bei jedem Moveset-Treffer,
// One-Hit (hp 1), Bot-Stufe 4 als Standard.
import assert from 'node:assert';
import { makeState, step, hurt, DAMAGE_SPEC, percentDamageFor,
  MINI_ENEMY_SPEC, miniDamageFor, miniScaleDamage }
  from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0; const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };

ok(MINI_ENEMY_SPEC.strength === 0.5,'Mini-Staerke exakt 0,5');
ok(MINI_ENEMY_SPEC.hp === 1,'Mini-Gegner One-Hit');
ok(MINI_ENEMY_SPEC.botLevel === 4,'Mini-Gegner Bot-Stufe 4 Standard');
// Jeder Moveset-Schaden halbiert (gerundet, min. 1)
for (const kind of ['jab','jab2','jab3','ftilt','dash',
    'upswing','upwhirl','sidewhirl','slide','dair',
    'missile','bomb','stomp','poundHead','poundShock','pummel',
    'throwUp','throwDown','throwBack','throwForward']) {
  ok(miniDamageFor(kind) === ((kind === 'upwhirl' || kind === 'sidewhirl') ? 1.75 :
    Math.max(1, Math.round(percentDamageFor(kind) / 2))),
    `Mini-${kind} halb: ${miniDamageFor(kind)} statt ${percentDamageFor(kind)}`);
}
ok(miniDamageFor('missile') === 10,'Mini-Rakete 10 statt 20');
ok(miniDamageFor('upswing') === 6,'Mini-Waffenschwung 6 statt 12');
ok(miniDamageFor('upwhirl') === 1.75,'Mini-Wirbel 1,75 statt 3,5');
ok(miniScaleDamage(60) === 30,'Mini-Voll-Ladung 30 statt 60');
ok(miniScaleDamage(0) === 0,'Kein Schaden bleibt kein Schaden');

// hurt(): Mini-Angreifer halbiert Schaden + Knockback
{
  const s = makeState('2p'); ground(s);
  const v = s.players[0]; v.percent = 150; v.invuln = 0;
  const mini = { ...s.players[1], isEnemy: true, isMiniEnemy: true,
    name: 'Mini' };
  ok(hurt(s, mini, v, 1, { percentDamage: 20, x: 400, y: -300 }) === true,
    'Mini-Treffer landet');
  ok(v.percent === 140,'Mini macht 10 statt 20 Prozent-Schaden');
  ok(Math.abs(v.vx-216)<0.01 && Math.abs(v.vy+162)<0.01,'Mini-Knockback halbiert + Prozent-Skalierung');
}
// Normaler Character bleibt volle Staerke
{
  const s = makeState('2p'); ground(s);
  const v = s.players[0]; v.percent = 150; v.invuln = 0;
  ok(hurt(s, s.players[1], v, 1,
    { percentDamage: 20, x: 400, y: -300 }) === true,
    'Normaler Treffer landet');
  ok(v.percent === 130 && Math.abs(v.vx-464)<0.01 && Math.abs(v.vy+348)<0.01,
    'Normaler Character volle Staerke');
}
// Schild-Schaden des Mini-Treffers ebenfalls halb
{
  const s = makeState('2p'); ground(s);
  const v = s.players[0]; v.percent = 150; v.invuln = 0;
  v.shielding = true; v.shieldHp = 100; v.shieldAge = 1;
  const mini = { ...s.players[1], isEnemy: true, isMiniEnemy: true,
    name: 'Mini' };
  const r = hurt(s, mini, v, 1, { percentDamage: 20 });
  ok(r === 'blocked' && v.percent === 150,'Mini gegen Schild geblockt');
  ok(Math.abs(v.shieldHp - (100 - (5 + 10 * 0.35))) < 0.001,
    'Schild-Schaden aus halbiertem Prozent-Schaden');
}
// Gegner auf der Map sind als Mini markiert, hp 1
{
  const s = makeState('2p', { enemyCount: 6 });
  ok(s.enemies.length > 0,'Gegner gespawnt');
  ok(s.enemies.every(e => e.isMiniEnemy && e.hp === 1 &&
    e.strength === 0.5),'Alle Map-Gegner Mini, One-Hit, halb stark');
}

// Hit-Stufen (Leon, 2026-12-29): <6 One-Hit, ab 6 zwei, ab 9 drei
{
  const { enemyHpForLevel, clampEnemyLevel, hitEnemy, makeEnemies } =
    await import('../src/basic.js');
  for (const [lvl, hp] of [[1,1],[4,1],[5,1],[6,2],[8,2],[9,3],[10,3]])
    ok(enemyHpForLevel(lvl) === hp, `Stufe ${lvl} = ${hp} Hit(s)`);
  ok(clampEnemyLevel(undefined) === 4 && clampEnemyLevel(99) === 10 &&
     clampEnemyLevel(0) === 4, 'Stufe Standard 4, gedeckelt 1-10');
  for (const [lvl, hp] of [[4,1],[6,2],[9,3]]) {
    const s = makeState('2p', { enemyCount: 6, enemyLevel: lvl });
    ok(s.enemyLevel === lvl && s.enemies.every(e =>
      e.hp === hp && e.maxHp === hp && e.level === lvl),
      `Match Stufe ${lvl}: alle Gegner ${hp} HP`);
  }
  // Zwei Hits auf Stufe 6: erster nicht toedlich mit Feedback,
  // Sofort-Wiederholung zaehlt nicht (hitInvuln), zweiter toetet
  const s = makeState('2p', { enemyCount: 6, enemyLevel: 6 });
  const e = s.enemies[0], pl = s.players[0];
  const coinsBefore = pl.coins || 0;
  ok(hitEnemy(s, e, pl, 1) === 'hit' && e.hp === 1 &&
     e.state !== 'dead' && e.hitT > 0 && e.stunT > 0,
     'Stufe 6: 1. Hit nicht toedlich, Feedback/Stun');
  ok(s.message.includes('❤️') && s.hitFx.length > 0,
     'Herz-Anzeige + Hit-Burst als Feedback');
  ok(hitEnemy(s, e, pl, 1) === false && e.hp === 1,
     'Gleicher Angriff zaehlt nicht doppelt');
  e.hitInvuln = 0;
  ok(hitEnemy(s, e, pl, 1) === 'dead' && e.state === 'dead' &&
     (pl.coins || 0) === coinsBefore + 1,
     'Stufe 6: 2. Hit toetet, Coin wie bisher');
  // Stufe 9 braucht drei, Respawn stellt volle HP wieder her
  const s9 = makeState('2p', { enemyCount: 6, enemyLevel: 9 });
  const e9 = s9.enemies[0];
  for (let i = 0; i < 2; i++) {
    ok(hitEnemy(s9, e9, s9.players[0], 1) === 'hit',
       `Stufe 9: Hit ${i + 1} nicht toedlich`);
    e9.hitInvuln = 0; e9.stunT = 0;
  }
  ok(hitEnemy(s9, e9, s9.players[0], 1) === 'dead',
     'Stufe 9: 3. Hit toetet');
  e9.respawnT = 0.01;
  for (let i = 0; i < 10; i++) step(s9, [idle, idle], DT);
  ok(e9.state !== 'dead' && e9.hp === 3 && e9.maxHp === 3,
     'Respawn mit vollen 3 HP');
  // Einstellung direkt unter Gegner-Anzahl, Standard 4
  const fs = await import('node:fs');
  const menus = fs.readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  const iCount = menus.indexOf("key:'enemyCount'");
  const iLevel = menus.indexOf("key:'enemyLevel'");
  ok(iCount >= 0 && iLevel > iCount &&
     menus.slice(iCount, iLevel).split('\n').length <= 4,
     'Gegner-Schwierigkeit direkt unter Gegner-Anzahl');
  ok(menus.includes('enemyLevel:4'), 'Standard Gegner-Stufe 4');
}

// Varianten/KI (Leon): Mini-Character, Vogel/Ninja-Schildkroete/Geist
{
  const { enemyProfile, updateEnemies, ENEMY_VARIANT_POOLS } =
    await import('../src/basic.js');
  const art = await import('../src/art.js');
  ok(art.MINI_ENEMY_VARIANTS.length >= 12,'mindestens 12 Kopf-Varianten');
  ok(ENEMY_VARIANT_POOLS.flyer.includes('bird'),'Flieger Vogelkopf');
  ok(ENEMY_VARIANT_POOLS.ground[0] === 'turtle','Boden Ninja-Schildkroete');
  ok(ENEMY_VARIANT_POOLS.ghost[0] === 'ghost','Geist-Variante');
  const s = makeState('2p',{map:'Grasland',enemyCount:18,enemyLevel:4});
  ok(s.enemies.every(e=>e.variant&&e.charId&&e.h===62&&e.mini),
    'Alle Mini-Character mit Variante + Character-Koerper');
  ok(new Set(s.enemies.map(e=>e.variant)).size>=5,'Varianten gemischt');
  ok(s.enemies.filter(e=>e.type==='flyer').every(e=>['bird','owl','bat'].includes(e.variant)),
    'Flieger nur Vogel/Eule/Fledermaus');
  ok(enemyProfile(4).level===4&&enemyProfile(10).speedScale>enemyProfile(4).speedScale&&
     enemyProfile(10).detect>enemyProfile(1).detect,'KI skaliert mit Stufe');
  // Boden-Mini jagt Spieler in Reichweite (Bot Stufe 4)
  const g=s.enemies.find(e=>e.type==='ground');
  const pl=s.players[0]; pl.x=g.x+180; pl.y=g.y; pl.vx=0; pl.vy=0;
  g.aiT=0; g.attackCd=0;
  for(let i=0;i<30;i++) updateEnemies(s,DT);
  ok(g.targetSeen&&g.dir===1&&g.vx>0,'Boden-Mini jagt Spieler');
  // Geist greift normal an, erstarrt nicht beim Anschauen
  const s2=makeState('2p',{map:'Geisterhaus',enemyCount:12,enemyLevel:4});
  const gh=s2.enemies.find(e=>e.type==='ghost');
  ok(!!gh&&gh.variant==='ghost','Geist gespawnt');
  const p2=s2.players[0]; p2.x=gh.x+150; p2.y=gh.y; p2.face=-1;
  gh.aiT=0;
  for(let i=0;i<40;i++) updateEnemies(s2,DT);
  ok(!gh.frozen&&gh.vx>0,'Geist fliegt Angriff statt Erstarren');
  const fs=await import('node:fs');
  const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  const artSrc=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
  ok(basic.includes('miniVariant: variant')&&!artSrc.includes('drawMiniEnemyHead'),
    'Mini-Koerper + Ninja-Stirnband verdrahtet');
}

console.log(`mini-enemy: ${n} Checks ok`);
