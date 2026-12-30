// Art-Overhaul + Start-Prozent + Up-Heavy-Hitbox (Leon,
// 2026-12-28): futuristische Charactere/Hintergruende (Namen
// bleiben), Regler ohne Prozent (1 Treffer) bis 999 %,
// Up-Heavy-Hitbox Radius 24 > sichtbarer Ball 20.
import assert from 'node:assert'; import fs from 'node:fs';
import { makeState, step, hurt, giveDose, handleKO, resetRound,
  hudPlayerValues, attackHitboxes, clampStartPercent,
  playerBodyBox, chargeBallRadius, chargePercentDamage,
  ATTACK_SPEC, PERCENT_SPEC, CHARGE_SPEC, DAMAGE_SPEC, DUCK_TOP,
  CHAR_ART, CHAR_IDS, PLAYER_TRIM, charArt,
  bgParallax, bgLayerY, decoKind, MAPS, BG_LAYER_H } from '../src/basic.js';
const idle = { left:false,right:false,up:false,down:false,jump:false,
  jumpPressed:false,quick:false,quickPressed:false,
  special:false,specialPressed:false,attack:false,attackPressed:false,
  shield:false,shieldPressed:false,grab:false,grabPressed:false,
  sprintPressed:false };
const DT = 1/120; let n = 0;
const ok = (c,m) => { assert(c,m); n++; };
const ground = s => { for (let i=0;i<40;i++) step(s,[idle,idle],DT); };

// 16 Charactere, Namen/Designs eindeutig, Spielerfarben
{
  ok(CHAR_IDS.length === 19 && CHAR_IDS[2] === 'can' && CHAR_IDS[3] === 'marek' && CHAR_IDS[4] === 'bollec' && CHAR_IDS[5] === 'eduard', '19 Character-Designs, Bollec zwischen Marek und Eduard');
  const helms = new Set(Object.values(CHAR_ART).map(d => d.helmStyle));
  ok(helms.size >= 12, 'Helmformen erkennbar verschieden: ' + helms.size);
  ok(PLAYER_TRIM.length === 4 &&
     new Set(PLAYER_TRIM).size === 4, 'P1-P4 Farben verschieden');
  const s = makeState('2p', { map:'Grasland',
    characters:['leon','cyberpunk'] });
  ok(s.players[0].charId === 'leon' &&
     s.players[1].charId === 'cyberpunk',
     'Gewaehle Charactere kommen ins Spiel');
  resetRound(s);
  ok(s.players[0].charId === 'leon', 'Character bleibt in Runde 2');
  // Regression online-111: charArt muss id/player liefern,
  // sonst teilen sich alle den Sprite-Cache (alle orange).
  const designs = CHAR_IDS.map(id => charArt(id, 0));
  ok(designs.every((d, i) => d.id === CHAR_IDS[i] && d.player === 0),
     'charArt liefert id/player fuer Cache-Schluessel');
  ok(new Set(designs.map(d => d.id)).size === 19 &&
     new Set(designs.map(d => d.armor)).size >= 14,
     '19 Designs, Farbwelten verschieden');
  ok(charArt('mori', 1).trim === PLAYER_TRIM[1] &&
     charArt('mori', 1).armor === CHAR_ART.mori.armor,
     'Spielerfarbe nur Trim, Eigenfarbe bleibt');
  const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
  ok(charArt('bollec',0).helmStyle==='headset' && charArt('bollec',0).pack==='laptop' && charArt('bollec',0).emblem==='code','Bollec Headset/Laptop/Code');
  ok(art.includes('drawMoriChair') && art.includes("d.id === 'mori'"),
     'Mori mit Stuhl/Schreibtisch/Holo-PC');
}
// Parallax: Loop-Naht exakt (Weltbreite*Faktor % Periode == 0)
for (const m of MAPS) {
  const pars = bgParallax(m.width);
  ok(pars.every(par => par > 0 && par <= 0.24),
     `Hintergrund weltfest statt Mitlaufen: ${m.name}`);
  ok(pars[0] < pars[1] && pars[1] < pars[2] && pars[2] < 1,
     `Tiefenebenen gestaffelt: ${m.name}`);
  ok(!!decoKind(m.theme.deco), `Futuristischer Hintergrund: ${m.name}`);
}
ok(MAPS.length === 17, '17 Maps, Namen bleiben');
// Naht-Fix (Leon, 2026-12-29): Wrap-Kopien an der Kachel-Naht
// identisch (eigener Seed pro Objekt, vor jeder Kopie reset),
// sonst gerade Schnittkanten durch Baeume/Gebaeude. Inseln nie
// oben von der Kachel abgeschnitten.
{
  const art = fs.readFileSync(new URL('../src/art.js', import.meta.url), 'utf8');
  ok(art.includes('const objSeed') &&
     art.includes('rng = seededRng(objSeed)'),
     'Wrap-Kopien identisch: Seed pro Objekt zurueckgesetzt');
  ok(art.includes('Inseln in Hoehenstufen') &&
     !art.includes('90 + rng() * 380'),
     'Schwebende Inseln vollstaendig in der Kachel');
}
// Hintergrund bis unten (Leon): Layer-Boden nie ueber Bildrand,
// horizontal + vertikal, jede Kamera-Hoehe/FOV-View.
for (const viewH of [430, 591, 720, 932, 1280])
  for (const camY of [-80, 0, 450, 900, 1100])
    for (let layer = 1; layer < 4; layer++) {
      const y = bgLayerY(viewH, camY, [0.25,0.5,0.75,1][layer], layer);
      ok(y + BG_LAYER_H >= viewH,
        `Hintergrund bis unten viewH=${viewH} camY=${camY} Layer=${layer}`);
    }

// Start-Prozent: Standard 150 (Leon 2026-12-29), Grenzen, Respawn, Heil-Cap
{
  ok(clampStartPercent(undefined) === 150 &&
     clampStartPercent(0) === 0 && clampStartPercent(999) === 999 &&
     clampStartPercent(5000) === 999 && clampStartPercent(-5) === 0,
     'Start-Prozent clamp 0..999, Standard 150');
  const s = makeState('2p', { map:'Grasland', startPercent:999 });
  ok(s.players.every(p => p.percent === 999), 'Start 999 %');
  s.players[0].percent = 995; giveDose(s, s.players[0]);
  ok(s.players[0].percent === 999, 'Dose heilt gedeckelt bis 999');
  handleKO(s, s.players[1], s.players[0]);
  ok(s.players[0].percent === 999, 'Respawn mit 999 %');
  resetRound(s);
  ok(s.players[0].percent === 999, 'Rundenstart mit 999 %');
  const s5 = makeState('2p', { map:'Grasland' });
  ok(s5.players[0].percent === 150, 'Standard ist 150 %');
  s5.players[0].percent = 145; giveDose(s5, s5.players[0]);
  ok(s5.players[0].percent === 150, 'Dose-Cap = Startwert 150');
}
// Ohne Prozent: 1 Treffer = tot mit Kill-Inszenierung,
// Schild blockt, Clash ohne Schaden toetet nicht, HUD-Label
{
  const s = makeState('2p', { map:'Grasland', startPercent:0 });
  const [p, foe] = s.players; ground(s);
  ok(p.percent === 0 && p.coffinT <= 0, 'Ohne Prozent: lebend bei 0');
  ok(hudPlayerValues(s, p).percentLabel === '1 Treffer',
     'HUD zeigt 1 Treffer statt 0 %');
  foe.shielding = true; foe.invuln = 0;
  hurt(s, p, foe, 1, { percentDamage:20 });
  ok(foe.coffinT <= 0 && !s.killFx, 'Schild-Block toetet nicht');
  foe.shielding = false; foe.invuln = 0;
  hurt(s, p, foe, 1, { percentDamage:6 });
  ok(foe.coffinT > 0 && s.killFx && s.killFx.victimId === 1,
     'Ein Treffer = tot, Kill-Zoom startet');
  giveDose(s, p);
  ok(p.percent === 0 && p.powerHits === 2,
     'Dose heilt nicht ueber 1-Treffer, Tank bleibt');
  handleKO(s, foe, p);
  ok(p.percent === 0 && p.coffinT <= 0, 'Respawn ohne Prozent, lebend');
}
// Up-Heavy-Hitbox: trifft minimal vor Beruehrung, nicht weiter
{
  ok(ATTACK_SPEC.footballR === 20 && ATTACK_SPEC.footballHitR === 24,
     'Sichtbarer Ball 40 px, Hitbox 48 px (+4 je Seite)');
  const s = makeState('2p', { map:'Grasland' });
  const [p, foe] = s.players; ground(s);
  p.football = true; p.attackKind = 'screw'; p.attackT = 0.5;
  p.footballApex = false; p.vy = -600; p.face = 1;
  const box = attackHitboxes(p)[0];
  ok(box.w === 48 && box.h === 48, 'Hitbox 48x48');
  // Gegner-Kante 3 px ausserhalb des sichtbaren Balls (20),
  // aber innerhalb der Hitbox (24): muss treffen.
  const ballCx = p.x + p.w / 2;
  foe.x = ballCx + 20 + 3; foe.y = p.y + 24; foe.invuln = 0;
  const foeBox = { x: foe.x, y: foe.y, w: foe.w, h: foe.h };
  const overlap = box.x < foeBox.x + foeBox.w &&
    box.x + box.w > foeBox.x && box.y < foeBox.y + foeBox.h &&
    box.y + box.h > foeBox.y;
  ok(overlap, 'Treffer bei 3 px Abstand ohne Beruehrung');
  foe.x = ballCx + 20 + 9; // 9 px Abstand: ausserhalb Hitbox
  const overlap2 = box.x + box.w > foe.x;
  ok(!overlap2, 'Kein Treffer bei 9 px Abstand');
}
// Menue: Regler + neue Figuren statt alter Portraits
{
  const menus = fs.readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  ok(menus.includes("key:'startPercent'") &&
     menus.includes('Ohne % – 1 Treffer') &&
     menus.includes('numeric:[0,999]'),
     'Regler in Match-Einstellungen: ohne Prozent bis 999');
  ok(menus.includes('startPercent:selection.startPercent') &&
     menus.includes('characters:selection.characters'),
     'Start-Prozent + Charactere ins Spiel uebergeben');
  ok(!menus.includes('portraits-v39'),
     'Keine alten Portraits mehr in Menues');
  const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  ok(!index.includes('portraits-v39') && index.includes('menuBackdropChars'),
     'Titel/Backdrop: nur neue Sprites, keine alten Bilder im HTML');
  const basic = fs.readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  ok(basic.includes('drawBackdrop') && basic.includes('drawCharacterBody') &&
     basic.includes('drawBlock'), 'Neuer Renderer im Spiel verdrahtet');
}

// Sprite-Drop bei jedem Prozent-Treffer (Leon, 2026-12-28)
{
  const s = makeState('2p', { map:'Grasland', enemyCount:0 }); ground(s);
  const [p, foe] = s.players;
  foe.sprites = 3;
  hurt(s, p, foe, 1, { percentDamage: 6 });
  ok(foe.sprites === 2 && s.droppedSprites.length === 1,
     'Spieler-Treffer mit Prozent droppt Sprite');
  ok(foe.damageTintT > 0, 'Getroffener wird leicht roetlich (Tint)');
  ok((s.thudCount || 0) >= 1, 'Dumpfer Schlag-Sound ausgeloest');
  foe.invuln = 0;
  hurt(s, { isEnemy:true, face:-1, name:'Gegner' }, foe, -1,
    { percentDamage: DAMAGE_SPEC.enemy.ground });
  ok(foe.sprites === 1 && foe.percent === 150 - 6 - 6,
     'Mini-Gegner-Kontakt (Jab) droppt Sprite');
  ok(Object.values(DAMAGE_SPEC.enemy).every(v => v === 6) &&
     Object.keys(DAMAGE_SPEC.enemy).length === 4,
     'Nur 4 Mini-Gegner-Arten, Kontakt = Jab (wird halbiert)');
  // Schild-Block: kein Drop, kein Tint
  foe.invuln = 0; foe.shielding = true; foe.damageTintT = 0;
  const drops0 = s.droppedSprites.length;
  hurt(s, p, foe, 1, { percentDamage: 10, shieldDamage: 10 });
  ok(foe.sprites === 1 && s.droppedSprites.length === drops0 &&
     foe.damageTintT === 0, 'Schild-Block: kein Drop, kein Rot');
  foe.shielding = false;
  // Dose-Tank: kein Prozent-Abzug, kein Drop
  foe.powerHits = 1; foe.invuln = 0;
  hurt(s, p, foe, 1, { percentDamage: 10 });
  ok(foe.sprites === 1 && s.droppedSprites.length === drops0,
     'Dose-Tank ohne Prozent-Abzug: kein Drop');
  // 0 Sprites: kein Minus
  foe.sprites = 0; foe.invuln = 0;
  hurt(s, p, foe, 1, { percentDamage: 6 });
  ok(foe.sprites === 0 && s.droppedSprites.length === drops0,
     '0 Sprites: kein Drop, kein Minus');
}
// Ducken unter Projektile + Wirbel-Ball (Leon, 2026-12-28)
{
  ok(CHARGE_SPEC.duration === 2.4 && CHARGE_SPEC.maxPercentDamage === 60,
     'Ball: 2,4 s Ladezeit, max 60 %');
  ok(chargeBallRadius(1) === 62 && chargeBallRadius(0) === 6,
     'Ball-Radius 6 bis 62');
  // Lineares Wachstum (Leon): gleiche Vergroesserung bis Ende
  ok(chargeBallRadius(0.25) === 20 && chargeBallRadius(0.5) === 34 &&
     chargeBallRadius(0.75) === 48,
     'Radius linear 6/20/34/48/62');
  // Schulter y+30: voll Unterkante y+92 = Boden. Linearer Ball
  // ist frueher gross: nur ganz kleine Ladung duckbar.
  ok(30 + chargeBallRadius(1) === 92, 'Voller Ball beruehrt Boden');
  ok(30 + chargeBallRadius(0.1) <= DUCK_TOP &&
     chargePercentDamage(0.24) === 6,
     'Nur kleine Ladung unter Ball durchducken');
  ok(30 + chargeBallRadius(0.5) > DUCK_TOP,
     'Halbe Ladung trifft Duckende (linear gross)');
  const s = makeState('2p', { map:'Grasland' }); ground(s);
  const [p, foe] = s.players;
  p.x = 1100; p.face = 1; foe.x = 1420; foe.y = p.y; foe.ducking = true;
  ok(playerBodyBox(foe).y === foe.y + DUCK_TOP,
     'Duck-Hitbox = Duck-Pose');
  // Rakete ueber Duckendem: kein Treffer
  s.projectiles.push({ kind:'missile', owner:0, x:1200, y:p.y + 30,
    vx:620, r:9, w:36, h:16, life:1.6 });
  for (let i=0;i<90;i++) step(s,[idle,{...idle,down:true}],DT);
  ok(foe.percent === 150, 'Rakete geht ueber Duckendem hinweg');
  // Kleiner Ball ueber Duckendem: kein Treffer
  foe.ducking = true; foe.x = 1420; foe.y = p.y;
  s.projectiles.push({ kind:'charge', owner:0, x:1200, y:p.y + 30,
    vx:700, r:chargeBallRadius(0.1), life:1.6, ratio:0.1,
    percentDamage:6 });
  for (let i=0;i<90;i++) step(s,[idle,{...idle,down:true}],DT);
  ok(foe.percent === 150, 'Kleiner Ball geht ueber Duckendem hinweg');
  // Linear gewachsener Ball trifft Duckenden
  foe.ducking = true; foe.x = 1420; foe.y = p.y; foe.invuln = 0;
  s.projectiles.push({ kind:'charge', owner:0, x:1200, y:p.y + 30,
    vx:700, r:chargeBallRadius(0.75), life:1.6, ratio:0.75,
    percentDamage:45 });
  for (let i=0;i<90;i++) step(s,[idle,{...idle,down:true}],DT);
  ok(foe.percent === 105, 'Ball 45 % trifft Duckenden');
  // Voller Ball trifft Hineingeclippten hinter Schuetzen
  const s2 = makeState('2p', { map:'Grasland' }); ground(s2);
  const [a, b] = s2.players;
  a.x = 500; a.face = 1; b.x = 486; b.y = a.y; // hinter/in a geclippt
  a.chargeT = CHARGE_SPEC.duration;
  step(s2,[{...idle,special:true,specialPressed:true},idle],DT);
  ok(s2.chargeFireCount === 1,
     'Voller Ball abgeschossen (Entladungs-Sound)');
  for (let i=0;i<10;i++) step(s2,[idle,idle],DT);
  ok(b.percent === 90,
     'Voller Ball trifft Hineingeclippten hinter Schuetzen (60 %)');
}
console.log(`cyber-art: ${n} checks ok`);
