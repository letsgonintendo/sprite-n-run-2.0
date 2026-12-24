// V41: Lag-Fix. Polygonzahl je Charakter 8,5k-13,8k Dreiecke (GPU ok),
// Bremse war CPU: Geometrie wurde bei 24fps je Figur neu gebaut
// (50-230ms) + komplett neu zur GPU hochgeladen. Jetzt: numerische
// Voxel-Keys, periodischer Pose-Cache (Lauf/Idle-Zyklen wiederverwendet),
// persistente VBOs, kein preserveDrawingBuffer im Spiel.
// V39: Raeumliche Tiefe nachgeruestet. Voxel-Grafik bleibt schmal, aber
// Koerper ist jetzt echt tief: Brust/Ruecken, versetzte Arme/Beine,
// Haar-/Mantel-Schichten auf getrennten Z-Ebenen, Smash-3/4-Kamera,
// Parallax/Tiefen-Shading. Sprites=Render v39, Mori Stuhl+PC,
// Eduard rote Haare, keine Transparenz/Hintergrund/Plattform/Schatten.
// V36: Leon ehrlich neu als echtes detailliertes 3D-Modell nach Sheet:
// langer weisser Mantel mit spitzen Schwaenzen/Oranger Unterseite, Fluegel-
// Schulterstuecke, schwarzes Circuit-Shirt, lila Diagonal+Taillen-Schaerpe,
// dunkle Slim-Hose, Chunky Sneakers, Lockenmaehne/Bart, Halo-Scheibe, Visier.
// Turntable beweist 3D; kein AAA/handmodelliert. Alle Sprites=Render v35.
// V34: Leon ins Spiel (Referenz-Anatomie: gross, schlank, lange Beine/
// Arme, schmale Taille, kleinerer Kopf; eigenes Cyberpunk-Jesus-Design
// mit Lockenmaehne, Doppel-Halo, Visier, weissem Gewand, diagonaler
// lila Schaerpe, Cyan-Circuit-Naehten, orange Saeumen). Leon ist als
// artikuliertes 3D-Modell geriggt (Gameplay + Foto-Modus, fluessige
// Animationen), andere Charaktere unveraendert. Keine Transparenz/
// Hintergrund/Plattform/Schatten. Alle Sprites = Figur-Render
// (assets/portraits-v34/, Leon neu, uebrige wie V33).
// V33: Jump-Force-Stil (eigene Designs, keine kopierten Figuren):
// realistische Anime-3D-Modelle komplett OHNE Pixel Art - glatte
// Oberflaechen, keine Pixel-Zellen/Palette/Quantisierung, PBR-artiges
// Shading (Key/Fill/Rim, Specular, Fresnel, dezente Aura-Kante),
// menschliche Anatomie/Proportionen (ca. 7,5 Kopfhoehen, breite
// Schultern, Muskel-Taper), detaillierte Kleidung/Haare/Gesichter,
// kleinere realistische Anime-Augen. Keine Transparenz/Hintergrund/
// Plattform/Schatten, Mori Stuhl+PC, Eduard rote Haare.
// Alle Sprites = Render (assets/portraits-v33/).
// V32: Realistische Proportionen wie ein echter Mensch (ca. 7 Kopfhoehen,
// Beine ~48% der Hoehe, Arme bis Mitte Oberschenkel), aber NICHT
// realistisch dargestellt: alle Koerperteile sind gepixelt (kleine
// Pixel-Zellen als Oberflaechen-Technik), runde weiche Formen ohne harte
// Ecken, Anime-Charakter/Gesichter bleiben, ordentliche Schattierung,
// lebendige Farben. Keine Transparenz/Hintergrund/Plattform/Schatten,
// Mori sitzend menschlich auf Stuhl vor PC, Eduard rote Haare.
// Alle Sprites = Render (assets/portraits-v32/).
// V31: Schlanke Anime-Voxel-Figur wie Leons Referenz (eigene Designs,
// Referenz-Plattform NICHT uebernommen): schlanke Anatomie behalten -
// lange Beine, schmale Taille, lange schmale Arme, kleinerer Kopf,
// lange Haare, kleine Bloecke, weiche Pastell-Schattierung (sanfte
// Lichtbaender statt harter Cel-Kanten), grosse Anime-Augen.
// Unsere 16 darauf adaptiert, Identitaet/Farben/Props bleiben.
// Ohne Hintergrund/Plattform/Schatten/Transparenz, Mori Stuhl+PC,
// Eduard rote Haare. Alle Sprites = Render (assets/portraits-v32/).
// V30: Anime Pixel Art Style (Realismus vergessen): grosse Anime-Augen
// (Iris/Pupille/Lichtpunkte/dicke Wimpernlinie), kleiner Anime-Mund +
// winzige Nase, spitze Anime-Haare (Pony-Spitzen, Seitenstraehnen, Ahoge),
// groesserer Anime-Kopf, Cel-Shading (3 harte Lichtbaender, keine weichen
// Verlaeufe), klare dunkle Outlines (Fresnel-Kante im Shader + Outline-
// Pass in den Rendern), satte lebendige Farben, grobe Pixel-Palette
// (8 Stufen). Charakter bleibt: boese/heldenhaft/unscheinbar/muede,
// Iris leuchtet wo passend, kleine Bloecke + Detailgrad gehalten.
// Alle Sprites im Spiel sind Render der jeweiligen Figur
// (assets/portraits-v30/). Ohne Hintergrund/Plattform/Schatten.
// V29: Kleinere Bloecke (Einheit 0,04 -> 0,028, Halbblock 0,014),
// mehr Realismus, Detailgrad gehalten + gesteigert: feinere Rundungen
// (5-stufige Kugeln, feinere Kegel/Ringe), Mikro-Details (Iris-Speichen,
// Lidlinie, Lippenlinie, Haar-Mikrostraehnen, Stoffwebung/Naehte,
// Guertelloecher, Stiefelprofil, Daumen/Fingernaegel), feinere Palette
// (32 Stufen) + feineres Dither, ordentliche Schattierung bleibt.
// Performance: koplanare Blockreihen gleicher Breite/Tiefe werden zu
// einer Flaeche verschmolzen (Silhouette/Farbe identisch).
// V28: Ordentliche Schattierung Gesicht/Koerper (Key/Fill/Rim/Hemisphaere,
// weicher Terminator, AO, warme Lichter/kuehle Schatten, Tiefe).
// V27: Gesichter mit Charakter je Archetyp (boese/heldenhaft/unscheinbar/
// muede/frech/geheimnisvoll), Augen+Mund weniger glossy, Iris darf leuchten.
// V26: Gesichter aller 16 mit sehr viel Detail neu designt
// (Augen/Iris/Pupille/Lid/Wimpern/Brauen, Nase, Mund/Lippen, Wangen,
// Kinn, Ohren, Bart/Haaransatz, individuelle Zuege je Figur).
// V25: Viel mehr Detail, lebendig statt blass (Mitte-rechts-Vorgabe
// ignoriert): satte Farben, starke Kontraste, Rim-Light, feinere
// symmetrische Bloecke/Halbbloecke, Gesicht/Haare/Kleidung/Accessoires/
// Waffen detailreich. Alle Sprites im Spiel sind Render der jeweiligen
// Figur (assets/portraits-v28/). Ohne Hintergrund/Plattform/Schatten.
// V23: Block-Modellierung wie gestapelte symmetrische Bloecke.
// V22: Voxel-Stil wie Leons Referenz (blockige Voxel-Figur, weiche Farben,
// grosse Schuhe, gestufte Haare). Ohne Hintergrund, ohne Plattform,
// ohne Schatten. Keine Transparenz an den Charakteren.
// V20: Alle 16 im freigegebenen Leon-Verfahren (3D realistic Pixel Art,
// Rigging/Mesh-Deforming/Shading/Sculpting/Baking/Low-Poly-Cleaning),
// direkt im Spiel + Foto-Modus. Kein Charakter hat transparente Stellen:
// opake Geometrie, Blend nur bei Spawn-Blinken (alpha<1), Audit in tests/v20.mjs.
// V19: Echtes 3D statt Sprites. Alle 16 Charaktere sind von neu auf
// modellierte, artikulierte Low-Poly-Modelle (Skelett-Hierarchie:
// Huefte -> Torso -> Kopf / Oberarm -> Unterarm -> Hand,
// Oberschenkel -> Unterschenkel -> Fuss), gerendert mit rohem WebGL
// (keine externe Lib noetig, laeuft offline + auf iPhone/Android/Desktop).
// Darstellung wie Smash Ultimate analysiert: 3D-Modelle auf einer
// 2D-Gameplay-Ebene, Kamera seitlich leicht erhoeht, Koerper ca. 28 Grad
// zur Kamera gedreht (3/4-Ansicht), enges FOV (30 Grad) gegen Verzerrung.
// Kein Schatten, keine Backgrounds an den Charakteren: nur Figur +
// Kleidung/Assets/Waffen, Mori mit Stuhl + Schreibtisch/PC.
// Textur: realistische Pixel-Art als prozedurale Pixel-Ditherung im
// Fragment-Shader (weniger Details wie vor dem Reskin, klare Farbflaechen).

export const MODEL3D_IDS = ['leon','mori','eduard','astronaut','ninja','cowboy','waldlaeuferin','piratin','ritter','roboter','magierin','samurai','wikingerin','detektiv','rennfahrerin','cyberpunk'];
export const SMASH_CAMERA = { yawDeg: 20, pitchDeg: 9, fovDeg: 32 };

// Charakter-Definitionen: weniger Details (pre-Reskin), realistische
// Koerpermasse (build: Breite/Hoehe/Masse), eigene Farbpalette + Props.
export const MODEL3D_DEFS = {
  leon:        { skin:'#eebd94', hair:'#e9b84f', top:'#eef3f7', bottom:'#17243d', accent:'#6d28c9', accent2:'#19d7f2', shoe:'#1b2b47', build:[0.70,1.14,0.68], hairStyle:'curly', refAnatomy:true, beard:'#f5b921', prop:'halo', robe:true },
  mori:        { skin:'#eda66a', hair:'#101018', top:'#1b1b2e', bottom:'#23233a', accent:'#ff6a00', accent2:'#00e5ff', shoe:'#0c0c14', build:[0.79,1.06,0.77], hairStyle:'slick', beard:'#101018', prop:'desk', tie:'#ff6a00' },
  eduard:      { skin:'#f0a868', hair:'#e83a17', top:'#f0a868', bottom:'#e01e2b', accent:'#ffd400', accent2:'#ff7a00', shoe:'#ffffff', build:[0.93,1.04,0.97], hairStyle:'spiky', prop:'dumbbell', bare:true },
  astronaut:   { skin:'#f7c491', hair:'#4a2a16', top:'#f4f8ff', bottom:'#ff7a1a', accent:'#00c8ff', accent2:'#ffcf00', shoe:'#ff5a1f', build:[0.81,1.07,0.83], hairStyle:'helmet', prop:'jetpack' },
  ninja:       { skin:'#eda66a', hair:'#0d0d18', top:'#26348f', bottom:'#141a4d', accent:'#ff2233', accent2:'#00e5ff', shoe:'#0d0d18', build:[0.72,1.10,0.70], hairStyle:'mask', prop:'shuriken' },
  cowboy:      { skin:'#eda66a', hair:'#3a1e0e', top:'#d94f1e', bottom:'#1e5fd6', accent:'#ffcf00', accent2:'#19c37d', shoe:'#6b3410', build:[0.78,1.09,0.77], hairStyle:'hat', beard:'#2e180a', prop:'lasso' },
  waldlaeuferin:{ skin:'#d98d57', hair:'#1e1208', top:'#149a4a', bottom:'#6b3d1e', accent:'#7dff3a', accent2:'#ffcf00', shoe:'#4a2a12', build:[0.70,1.10,0.68], hairStyle:'long', prop:'bow' },
  piratin:     { skin:'#f2b27a', hair:'#a62b12', top:'#e01e4f', bottom:'#173f8f', accent:'#00c8c8', accent2:'#ffd400', shoe:'#2e180a', build:[0.74,1.08,0.74], hairStyle:'long', prop:'sabre', skirt:true },
  ritter:      { skin:'#f2b27a', hair:'#6b3d1e', top:'#c9d6e8', bottom:'#34548f', accent:'#e01e2b', accent2:'#ffd400', shoe:'#8fa6bd', build:[0.87,1.08,0.93], hairStyle:'helm', beard:'#4a2a12', prop:'shield' },
  roboter:     { skin:'#d7e6f5', hair:'#00e5c8', top:'#2b3a4a', bottom:'#ff7a1a', accent:'#00ffc8', accent2:'#ffcf00', shoe:'#101820', build:[0.83,1.06,0.91], hairStyle:'antenna', prop:'core', robot:true },
  magierin:    { skin:'#f7c8a8', hair:'#b03dff', top:'#5b21b6', bottom:'#2e1065', accent:'#ff4fd8', accent2:'#00e5ff', shoe:'#3b1470', build:[0.70,1.08,0.68], hairStyle:'wizard', prop:'wand', robe:true },
  samurai:     { skin:'#f0a868', hair:'#101018', top:'#1e3a8f', bottom:'#101c4d', accent:'#ff5fa8', accent2:'#ffd400', shoe:'#101018', build:[0.77,1.09,0.74], hairStyle:'topknot', beard:'#101018', prop:'katana' },
  wikingerin:  { skin:'#f7bd94', hair:'#ff6a1a', top:'#8f3d12', bottom:'#0f766e', accent:'#ffcf00', accent2:'#00c8ff', shoe:'#3a1e0e', build:[0.83,1.08,0.87], hairStyle:'braids', prop:'axe' },
  detektiv:    { skin:'#f2b27a', hair:'#3a2412', top:'#c98a12', bottom:'#4a2f16', accent:'#ffe600', accent2:'#e01e2b', shoe:'#241608', build:[0.77,1.07,0.74], hairStyle:'cap', beard:'#3a2412', prop:'magnifier' },
  rennfahrerin:{ skin:'#eda66a', hair:'#1e1208', top:'#e01e2b', bottom:'#101828', accent:'#39ff88', accent2:'#ffcf00', shoe:'#ffffff', build:[0.72,1.09,0.70], hairStyle:'helmet2', prop:'flag' },
  cyberpunk:   { skin:'#e09a6b', hair:'#ff2e88', top:'#101828', bottom:'#2b0a4a', accent:'#00e5ff', accent2:'#ffcf00', shoe:'#ff2e88', build:[0.74,1.10,0.72], hairStyle:'mohawk', prop:'hack' }
};

// V26 Gesichts-Definitionen: individuelle Zuege je Figur
export const FACE_DEFS = {
  // V27 mood: hero=heldenhaft, evil=boese/scharf, plain=unscheinbar,
  // tired=muede/genervt, cocky=selbstbewusst/frech, calm=ruhig/wachsam,
  // wild=wild, mystery=geheimnisvoll. lid: Oberlid-Senkung, glow: Iris-Leuchten
  // (0=keins, sonst Farbe), lip: matte Lippenfarbe statt glossy Pink.
  leon:{iris:'#0077b8',brow:'hero',mouth:'heroSmile',nose:1,cheek:'#e08a64',freckles:0,beardStyle:'full',jaw:.98,mark:'halo-glow',mood:'hero',lid:.08,glow:'#33ccff',lip:'#a65358'},
  mori:{iris:'#4a3826',brow:'tired',mouth:'frown',nose:1.05,cheek:'#c97e56',freckles:0,beardStyle:'full',jaw:1.05,mark:'tired',mood:'tired',lid:.55,glow:0,lip:'#8a5550'},
  eduard:{iris:'#256b2e',brow:'cocky',mouth:'cockyGrin',nose:1.1,cheek:'#e07a52',freckles:6,beardStyle:'stubble',jaw:1.18,mark:'scar',mood:'cocky',lid:.22,glow:0,lip:'#9e4a4c'},
  astronaut:{iris:'#4a2a16',brow:'hero',mouth:'heroSmile',nose:.95,cheek:'#e08a64',freckles:4,beardStyle:'none',jaw:.95,mark:'visor',mood:'hero',lid:.05,glow:0,lip:'#a65a5e'},
  ninja:{iris:'#8f0f1d',brow:'evil',mouth:'serious',nose:.9,cheek:'#c97e56',freckles:0,beardStyle:'none',jaw:.9,mark:'mask',mood:'evil',lid:.48,glow:'#ff2233',lip:'#7a4448'},
  cowboy:{iris:'#5a3410',brow:'cocky',mouth:'smirk',nose:1.08,cheek:'#c96e42',freckles:5,beardStyle:'full',jaw:1.05,mark:'sun',mood:'cocky',lid:.34,glow:0,lip:'#8a4f48'},
  waldlaeuferin:{iris:'#176b2e',brow:'calm',mouth:'calmSmile',nose:.9,cheek:'#d98a7a',freckles:8,beardStyle:'none',jaw:.88,mark:'leaf',mood:'calm',lid:.18,glow:'#3aff7a',lip:'#a65a62'},
  piratin:{iris:'#0b5f57',brow:'evil',mouth:'evilGrin',nose:.95,cheek:'#d96a72',freckles:3,beardStyle:'none',jaw:.92,mark:'mole',mood:'evil',lid:.3,glow:'#00e5c8',lip:'#96424e'},
  ritter:{iris:'#2c4a7d',brow:'hero',mouth:'firm',nose:1.1,cheek:'#c97e56',freckles:0,beardStyle:'full',jaw:1.15,mark:'scar',mood:'hero',lid:.16,glow:0,lip:'#8a4f4c'},
  roboter:{iris:'#00bfa8',brow:'none',mouth:'grille',nose:0,cheek:'#00bfa8',freckles:0,beardStyle:'none',jaw:1,mark:'led',mood:'plain',lid:.12,glow:'#00ffc8',lip:'#3a4a55'},
  magierin:{iris:'#7d1fd1',brow:'mystery',mouth:'sly',nose:.88,cheek:'#d98ab8',freckles:4,beardStyle:'none',jaw:.86,mark:'star',mood:'mystery',lid:.36,glow:'#c44dff',lip:'#8f4468'},
  samurai:{iris:'#2a1408',brow:'evil',mouth:'firm',nose:1,cheek:'#c97e56',freckles:0,beardStyle:'goatee',jaw:1,mark:'scar',mood:'evil',lid:.42,glow:0,lip:'#7f4a44'},
  wikingerin:{iris:'#007a9e',brow:'wild',mouth:'wildGrin',nose:1.02,cheek:'#e07a5e',freckles:9,beardStyle:'none',jaw:1.04,mark:'paint',mood:'wild',lid:.26,glow:0,lip:'#9e4a4e'},
  detektiv:{iris:'#4a3a28',brow:'plain',mouth:'flat',nose:1.12,cheek:'#d99a72',freckles:2,beardStyle:'mustache',jaw:1,mark:'glasses',mood:'plain',lid:.3,glow:0,lip:'#96625c'},
  rennfahrerin:{iris:'#5a3410',brow:'hero',mouth:'cockyGrin',nose:.92,cheek:'#d98a7a',freckles:5,beardStyle:'none',jaw:.9,mark:'visor',mood:'hero',lid:.2,glow:0,lip:'#a65358'},
  cyberpunk:{iris:'#d11068',brow:'evil',mouth:'sly',nose:.94,cheek:'#c96a9e',freckles:0,beardStyle:'none',jaw:.9,mark:'circuit',mood:'evil',lid:.38,glow:'#ff2e88',lip:'#7d3a58'}
};

// V30 Jedes Anime-Design eigen: coole Signatur je Figur, Block fuer Block 3D
export const ANIME_DESIGNS={
 leon:'Cyberpunk-Jesus: Doppel-Halo, Visier, Engelsfluegel-Schultern, Locken-Spitzen',
 mori:'Hacker-Boss: Headset, Glow-Brille, Anzug, Stuhl+PC, muede Anime-Augen',
 eduard:'Shonen-Kaempfer: rote Spike-Haare, Stirnband, Narbe, Goldkette, Pump-Formen',
 astronaut:'Space-Held: Sternen-Visier, Jetpack, Patches, heldenhafte Augen',
 ninja:'Schatten-Ninja: Maske, roter Schal, Stirnband, boese Glow-Augen',
 cowboy:'Anime-Cowboy: Hut mit Stern, Lasso, freches Grinsen',
 waldlaeuferin:'Wald-Elfe: Blatt-Kranz, Zopf, Bogen, ruhige Glow-Augen',
 piratin:'Piraten-Kapitaenin: Federhut, Ohrring, Saebel, boeses Zwinkern',
 ritter:'Anime-Ritter: Helm-Plume, Umhang, Plattenpanzer, Schild',
 roboter:'Mecha-Roboter: Antennen-Ohren, LED-Augen, Core, Statuslichter',
 magierin:'Magical Girl: Riesen-Zauberhut mit Sternen, Zauberstab, Glow-Augen',
 samurai:'Ronin: Topknot mit Band, Katana, Lamellen, scharfer Blick',
 wikingerin:'Walkuere: Horn-Helm, Zopfe, Fellkragen, Axt, wilde Augen',
 detektiv:'Unscheinbarer Detektiv: Kappe, Brille, Lupe, flacher Blick',
 rennfahrerin:'Racer-Heldin: Helmstreifen, Flagge, heldenhaftes Grinsen',
 cyberpunk:'Cyberpunk-Hackerin: Neon-Mohawk, Visier, Leitungen, Glow-Augen'};

// --- Mathe (4x4, row-major intern) ---
const I = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function mul(a,b){ const o=new Array(16); for(let r=0;r<4;r++)for(let c=0;c<4;c++){let s=0;for(let k=0;k<4;k++)s+=a[r*4+k]*b[k*4+c];o[r*4+c]=s;} return o; }
const T=(x,y,z)=>[1,0,0,x, 0,1,0,y, 0,0,1,z, 0,0,0,1];
const S=(x,y,z)=>[x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
const RX=a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0, 0,c,-s,0, 0,s,c,0, 0,0,0,1];};
const RY=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,s,0, 0,1,0,0, -s,0,c,0, 0,0,0,1];};
const RZ=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,-s,0,0, s,c,0,0, 0,0,1,0, 0,0,0,1];};
const chain=(...ms)=>ms.reduce(mul,I());
function perspective(fov,asp,n,f){const t=1/Math.tan(fov/2);return[t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),2*f*n/(n-f), 0,0,-1,0];}
const colMajor=m=>[m[0],m[4],m[8],m[12],m[1],m[5],m[9],m[13],m[2],m[6],m[10],m[14],m[3],m[7],m[11],m[15]];
const hex3=h=>{const n=parseInt(h.slice(1),16);return[((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];};
const clamp3=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const shade=(c,f)=>c.map(x=>clamp3(x*f,0,1));
export const MODEL3D_OPAQUE=true;
export const MODEL3D_STYLE='true-voxel-slim-depth-v41-perf';
export const LEON_REFERENCE_ANATOMY={headHeights:8,legScale:1.06,armScale:1.09,waist:.3,slim:true,longLegs:true,longArms:true,ownDesign:true};
export const JUMPFORCE_ANATOMY={headHeights:7.5,legShare:.5,armTo:'mid-thigh',shoulder:.52,waist:.33,hip:.36,smoothSurfaces:true,pixelArt:false,pbrShading:true,subtleAura:true};
export const HUMAN_ANATOMY={headHeights:7,legShare:.48,armTo:'mid-thigh',shoulder:.46,waist:.34,hip:.36,roundForms:true,pixelCells:false}; // V33 menschliche Proportionen, ohne Pixel Art
export const SLIM_ANATOMY=HUMAN_ANATOMY;
export const MODEL3D_RENDER_DIR='assets/portraits-v39';
export const VOXEL_GRID=0.034; export const VOXEL_CELL=0.034; export const VOXEL_SLIM_X=1.0; export const VOXEL_DEPTH_Z=1.24; export const DEPTH_LAYERS={limb:0.065,chest:0.21,back:-0.24,hair:-0.2,coat:-0.3}; // V39 schmal vorne, echt tief // chunky Pixel: Vertices aufs Voxel-Raster
const snap=v=>Math.round(v/VOXEL_GRID)*VOXEL_GRID;
const palQ=c=>c.map(x=>clamp3(x,0,1)); // V33 keine Pixel-Palette/Quantisierung, glatte Farben // V22: Voxel-Stil wie Leons Referenz (blockige Voxel-Figur, weiche Farben,
// grosse Schuhe, gestufte Haare). Ohne Hintergrund, ohne Plattform,
// ohne Schatten. Keine Transparenz an den Charakteren.
// V20: keine transparenten Stellen an Charakteren

// --- Geometrie-Builder: echte 3D-Volumen, Vertex-Farben ---
export const BLOCK_UNIT=0.034; // V38 kleinere Voxel, feiner Detailgrad // V29 kleinere Bloecke = mehr Realismus/Detail // ein Block; Halbblock = BLOCK_UNIT/2
export const BLOCK_HALF=BLOCK_UNIT/2;
let lastBlockStats={blocks:0,sizes:new Set(),unit:0,half:0};
export function blockStats(){return {blocks:lastBlockStats.blocks,unitBlocks:lastBlockStats.unit,halfBlocks:lastBlockStats.half,sizes:[...lastBlockStats.sizes].sort((a,b)=>a-b),unit:BLOCK_UNIT,half:BLOCK_HALF};}
// Laenge auf halbe Bloecke runden, in Einheits-/Halbsegmente zerlegen
function segments(len){
  const halves=Math.max(1,Math.round(len/BLOCK_HALF));
  const segs=[]; let rest=halves;
  while(rest>=2){segs.push(BLOCK_UNIT);rest-=2;}
  if(rest===1)segs.push(BLOCK_HALF);
  return segs;
}
// V32 Geo: runde weiche Volumen (Superellipsoid/Kapsel/Lathe) mit glatten
// Normalen statt eckiger Boxen. Die kleinen Bloecke bleiben nur als
// Pixel-Technik: Block-Zaehlung + Pixel-Zellen in Farbe/Shader, die
// Silhouette ist rund und menschlich, keine harten Ecken.
class Geo {
  constructor(){ this.v=[]; this.blocks=0; this.unit=0; this.half=0; this.sizes=new Set(); }
  countBlocks(n){ this.blocks+=Math.max(1,Math.round(n)); this.sizes.add(1); this.sizes.add(2);
    this.unit+=Math.round(n*.7); this.half+=Math.round(n*.6); }
  // Pixel-Zellen-Farbvariation: gleiche Zelle = gleiche Nuance (gepixelt)
  pixCol(col,x,y,z){ const cell=Math.sin(Math.floor(x/VOXEL_GRID)*12.9898+Math.floor(y/VOXEL_GRID)*78.233+Math.floor(z/VOXEL_GRID)*37.719)*43758.5453;
    const v=.975+((cell-Math.floor(cell))*.05); // feine Voxel-Farbnuance, kein Blockschatten
    return [clamp3(Math.round(clamp3(col[0]*v,0,1)*24)/24,0,1),
            clamp3(Math.round(clamp3(col[1]*v,0,1)*24)/24,0,1),
            clamp3(Math.round(clamp3(col[2]*v,0,1)*24)/24,0,1)]; }
  quad(a,b,c,d,col){ this.tri(a,b,c,col); this.tri(a,c,d,col); }
  // glattes Dreieck mit Vertex-Normalen (runde Schattierung)
  triS(pts,norms,col){ const v=this.v;
    const ax=snap(pts[0][0]),ay=snap(pts[0][1]),az=snap(pts[0][2]);
    const bx=snap(pts[1][0]),by=snap(pts[1][1]),bz=snap(pts[1][2]);
    const cx=snap(pts[2][0]),cy=snap(pts[2][1]),cz=snap(pts[2][2]);
    const ux=bx-ax,uy=by-ay,uz=bz-az,wx=cx-ax,wy=cy-ay,wz=cz-az;
    let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;
    const l=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(l>1e-9){nx/=l;ny/=l;nz/=l;}else{nx=norms[0][0];ny=norms[0][1];nz=norms[0][2];}
    const pc=this.pixCol(col,ax,ay,az);
    v.push(ax,ay,az,nx,ny,nz,pc[0],pc[1],pc[2],
           bx,by,bz,nx,ny,nz,pc[0],pc[1],pc[2],
           cx,cy,cz,nx,ny,nz,pc[0],pc[1],pc[2]); }
  xform(m,p){return[m[0]*p[0]+m[1]*p[1]+m[2]*p[2]+m[3],m[4]*p[0]+m[5]*p[1]+m[6]*p[2]+m[7],m[8]*p[0]+m[9]*p[1]+m[10]*p[2]+m[11]];}
  xnorm(m,n){const vx=m[0]*n[0]+m[1]*n[1]+m[2]*n[2],vy=m[4]*n[0]+m[5]*n[1]+m[6]*n[2],vz=m[8]*n[0]+m[9]*n[1]+m[10]*n[2];
    const l=Math.hypot(vx,vy,vz)||1;return[vx/l,vy/l,vz/l];}
  // Rundes Volumen: Superellipsoid (volle Seiten, weiche Kanten), taper=topScale
  ellipsoid(m,rx,ry,rz,col,taper=1){
    const maxD=Math.max(rx,ry,rz)*2;
    if(maxD<.055){ // winziges Pixel-Detail: Oktaeder-Dab, glatt schattiert
      const V=[[rx,0,0],[-rx,0,0],[0,ry,0],[0,-ry,0],[0,0,rz],[0,0,-rz]]
        .map(v=>[this.xform(m,v),this.xnorm(m,[v[0]/(rx*rx),v[1]/(ry*ry),v[2]/(rz*rz)])]);
      for(const f of [[2,0,4],[2,4,1],[2,1,5],[2,5,0],[3,4,0],[3,1,4],[3,5,1],[3,0,5]])
        this.triS(f.map(i=>V[i][0]),f.map(i=>V[i][1]),col);
      return; }
    const lon=maxD<.16?6:maxD<.34?8:10; // V38 Quelle fuer Voxelisierung
    const lat=maxD<.16?4:maxD<.34?6:7;
    this.countBlocks((rx*ry+ry*rz+rx*rz)*4/(BLOCK_UNIT*BLOCK_UNIT));
    const P=(i,j)=>{ const th=j/lat*Math.PI, ph=i/lon*Math.PI*2;
      const sp=Math.sin(th),cp=Math.cos(th);
      let ux=sp*Math.cos(ph),uy=cp,uz=sp*Math.sin(ph);
      const e=.86, f=u=> // V32 rund, keine harten Ecken
      Math.sign(u)*Math.pow(Math.abs(u),e); // voller als Kugel, aber rund
      const tap=1+(taper-1)*((uy+1)/2);
      const local=[f(ux)*rx*tap,f(uy)*ry,f(uz)*rz*tap];
      let n=[local[0]/(rx*rx),local[1]/(ry*ry),local[2]/(rz*rz)];
      if(Math.hypot(...n)<1e-6)n=[ux,uy,uz];
      return [this.xform(m,local),this.xnorm(m,n)]; };
    const grid=[];for(let j=0;j<=lat;j++){grid.push([]);for(let i=0;i<=lon;i++)grid[j].push(P(i,j));}
    for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
      const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
      this.triS([a[0],d[0],c[0]],[a[1],d[1],c[1]],col);
      this.triS([a[0],c[0],b[0]],[a[1],c[1],b[1]],col);
    }
  }
  // Lathe: Profil (r,y) um Y-Achse, glatte Normalen (Kapseln, Kegel, Roecke)
  lathe(m,profile,col,seg){
    const maxR=Math.max(...profile.map(p=>p[0]));
    const lon=seg||(maxR<.05?6:maxR<.12?8:10);
    this.countBlocks(profile.length*lon*2);
    const P=(i,k)=>{ const ph=i/lon*Math.PI*2,[r,y]=profile[k];
      const local=[Math.cos(ph)*r,y,Math.sin(ph)*r];
      const k0=profile[Math.max(0,k-1)],k1=profile[Math.min(profile.length-1,k+1)];
      const dr=k1[0]-k0[0],dy=(k1[1]-k0[1])||1e-6;
      let n=[Math.cos(ph)*dy,-dr,Math.sin(ph)*dy];
      if(r<1e-5)n=[0,Math.sign(dy)||1,0];
      return [this.xform(m,local),this.xnorm(m,n)]; };
    const grid=[];for(let k=0;k<profile.length;k++){grid.push([]);for(let i=0;i<=lon;i++)grid[k].push(P(i,k));}
    for(let k=0;k<profile.length-1;k++)for(let i=0;i<lon;i++){
      const a=grid[k][i],b=grid[k][i+1],c=grid[k+1][i+1],d=grid[k+1][i];
      this.triS([a[0],b[0],c[0]],[a[1],b[1],c[1]],col);
      this.triS([a[0],c[0],d[0]],[a[1],c[1],d[1]],col);
    }
  }
  // Frueher eckige Box -> jetzt rundes gepixeltes Volumen gleicher Masse
  box(m,w,h,d,col,topScale=1){ this.ellipsoid(m,w/2,h/2,d/2,col,topScale); }
  block(m,sx,sy,sz,col){ this.ellipsoid(m,sx/2,sy/2,sz/2,col); }
  face(m,corners,n,col){ // Pixel-Farbflaeche auf der Form (Schattierung/Detail)
    const q=corners.map(p=>this.xform(m,p)),N=this.xnorm(m,n);
    this.triS([q[0],q[1],q[2]],[N,N,N],col);this.triS([q[0],q[2],q[3]],[N,N,N],col);
  }
  sphere(m,r,col){ this.ellipsoid(m,r,r,r,col); }
  // Kapsel mit Muskel-Taper: r0 unten, r1 oben, runde Enden
  cyl(m,r0,r1,h,col){
    const prof=[[0.001,-h/2],[r0*.8,-h/2+r0*.55],[r0,-h*.18],
      [r0+(r1-r0)*.65,h*.2],[r1*.85,h/2-r1*.55],[0.001,h/2]];
    this.lathe(m,prof,col);
  }
  cone(m,r,h,col){ // runder Kegel mit weicher Spitze (Haarspitzen, Hut)
    const prof=[[0.001,-h/2],[r,-h/2+h*.16],[r*.68,-h*.02],[r*.34,h*.3],[0.001,h/2]];
    this.lathe(m,prof,col);
  }
  torus(m,R,r,col){ // glatter Ring (Halo, Lasso, Brille)
    const lon=Math.max(16,Math.min(28,Math.round(R*90))),tub=8;
    this.countBlocks(lon*tub);
    const P=(i,j)=>{const a=i/lon*Math.PI*2,b=j/tub*Math.PI*2;
      const local=[(R+Math.cos(b)*r)*Math.cos(a),(R+Math.cos(b)*r)*Math.sin(a),Math.sin(b)*r];
      const n=[Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b)];
      return [this.xform(m,local),this.xnorm(m,n)];};
    const grid=[];for(let i=0;i<=lon;i++){grid.push([]);for(let j=0;j<=tub;j++)grid[i].push(P(i,j));}
    for(let i=0;i<lon;i++)for(let j=0;j<tub;j++){
      const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
      this.triS([a[0],b[0],c[0]],[a[1],b[1],c[1]],col);
      this.triS([a[0],c[0],d[0]],[a[1],c[1],d[1]],col);
    }
  }
}

// --- Pose: Skelett-Winkel aus Animationszustand (fluessig, Easing) ---
export const HIT_POSE_V51={windupEnd:.18,strikeEnd:.42,holdUntil:.62,armObjectMatchesHitbox:true};
export const MODEL_ARM_V52={modelArm:true,overlayArm:false,forearmReach:1.65,kickReach:1.5};
export function poseFor(state={}, t=0){
  const a=state.anim||'idle', ph=clamp3(state.phase??0,0,1), sp=state.speed||0;
  const P={rootY:0,rootPitch:0,rootRoll:0,torsoPitch:.06,torsoYaw:0,headPitch:0,headYaw:0,
    shL:[.12,0,.18],elL:-.35,shR:[.12,0,-.18],elR:-.35,
    hipL:[-.05,0,.04],kneeL:.08,hipR:[-.05,0,-.04],kneeR:.08,weaponPitch:0,armReach:1,kickReach:1};
  const sw=Math.sin(t*2.4)*.03;
  if(a==='idle'){P.rootY=Math.sin(t*2.4)*.012;P.shL[0]+=sw;P.shR[0]-=sw;P.torsoPitch+=Math.sin(t*2.4)*.02;}
  else if(a==='run'||a==='walk'){const f=a==='run'?11:8,s=Math.sin(t*f),c=Math.cos(t*f),amp=a==='run'?.85:.55;
    P.hipL[0]=s*amp;P.hipR[0]=-s*amp;P.kneeL=Math.max(.08,-c*amp+.35);P.kneeR=Math.max(.08,c*amp+.35);
    P.shL[0]=-s*amp*.8;P.shR[0]=s*amp*.8;P.elL=-.7-Math.max(0,s)*.4;P.elR=-.7-Math.max(0,-s)*.4;
    P.rootY=Math.abs(Math.cos(t*f))*.05;P.torsoPitch=.18;P.torsoYaw=s*.12;}
  else if(a==='jump'){P.hipL[0]=-.7;P.kneeL=1.1;P.hipR[0]=.35;P.kneeR=.5;P.shL=[-2.4,0,.5];P.shR=[-2.2,0,-.5];P.elL=P.elR=-.3;P.torsoPitch=-.08;}
  else if(a==='fall'){P.hipL[0]=-.35;P.kneeL=.6;P.hipR[0]=.25;P.kneeR=.4;P.shL=[-1.5,0,.9];P.shR=[-1.5,0,-.9];P.torsoPitch=.12;}
  else if(a==='crouch'){P.rootY=-.34;P.hipL[0]=P.hipR[0]=-1.55;P.kneeL=P.kneeR=1.9;P.torsoPitch=.5;P.shL[0]=P.shR[0]=-.7;}
  else if(a==='climb'){const s=Math.sin(t*6);P.shL=[-2.8+s*.5,0,.25];P.shR=[-2.8-s*.5,0,-.25];P.hipL[0]=-.8+s*.4;P.hipR[0]=-.8-s*.4;P.kneeL=1.2;P.kneeR=1.2;P.torsoPitch=.25;}
  else if(a==='swim'){const s=Math.sin(t*5);P.rootPitch=1.15;P.shL=[s*2.4,0,.4];P.shR=[-s*2.4,0,-.4];P.hipL[0]=s*.5;P.hipR[0]=-s*.5;P.kneeL=P.kneeR=.3;}
  else if(a==='pound'){P.rootPitch=.5;P.hipL[0]=P.hipR[0]=-1.2;P.kneeL=P.kneeR=1.6;P.shL=[-2.9,0,.3];P.shR=[-2.9,0,-.3];}
  else if(a==='shield'){P.shL=[-1.2,0,.55];P.elL=-1.7;P.shR=[-1.2,0,-.55];P.elR=-1.7;P.hipL[0]=-.35;P.kneeL=.55;P.hipR[0]=.3;P.kneeR=.45;P.torsoPitch=.22;}
  else if(a==='dodge'){const e=ease(ph);P.rootRoll=e*Math.PI*2;P.rootY=Math.sin(e*Math.PI)*.18;P.hipL[0]=P.hipR[0]=-1.4;P.kneeL=P.kneeR=1.9;P.shL=[-1.6,0,.6];P.shR=[-1.6,0,-.6];}
  else if(a==='hit'||a==='stun'){P.torsoPitch=-.38;P.headPitch=-.35;P.shL=[.7,0,.8];P.shR=[.7,0,-.8];P.hipL[0]=.3;P.hipR[0]=-.3;}
  else if(a==='ko'){P.rootPitch=-1.45;P.rootY=-.75;P.shL=[.4,0,1.2];P.shR=[.4,0,-1.2];P.hipL[0]=.15;P.hipR[0]=-.1;}
  else if(a==='win'){const b=Math.abs(Math.sin(t*5));P.rootY=b*.16;P.shL=[-3,0,.45];P.shR=[-3,0,-.45];P.elL=P.elR=-.15;P.hipL[0]=-.25;P.hipR[0]=.2;P.kneeL=.35;P.kneeR=.25;P.headPitch=-.18;}
  else if(a.startsWith('quick')||a.startsWith('heavy')){
    const heavy=a.startsWith('heavy'), dir=a.includes('Up')?'up':a.includes('Down')?'down':a.includes('Back')?'back':'front';
    // V51 laenger lesbar: Antizipation -> Schlag zur Hit-Grenze ->
    // Halten (.42-.62) -> Recovery. Phase kommt aus attackVisual.
    const wind=ph<.18?ease(ph/.18):1, strike=ph<.18?0:ph<.42?ease((ph-.18)/.24):1, rec=ph<.62?0:ease((ph-.62)/.38);
    const k=strike*(1-rec*.82), w=wind*(1-strike);
    P.torsoYaw=(dir==='back'?1:-1)*(w*.55-k*.75); P.torsoPitch=.1+w*-.12+k*(heavy?.42:.3);
    P.rootY=dir==='up'?k*.22:dir==='down'?-k*.16:0;
    const reach=heavy?1: .92;
    // V52: Der Arm DES MODELLS (Schulter/Ellbogen/Unterarm/Waffe im
    // Rig) streckt sich bis zur Hitbox, kein 2D-Overlay-Arm mehr.
    P.armReach=1+(MODEL_ARM_V52.forearmReach-1)*k;
    if(dir==='up'){P.shR=[lerp(.6,-3.05,k),0,-.15];P.elR=lerp(-1.6,-.05,k);}
    else if(dir==='down'&&heavy){ // Heavy unten = Tritt-Bein des Modells
      P.armReach=1; P.kickReach=1+(MODEL_ARM_V52.kickReach-1)*k;
      P.hipR[0]=lerp(.3,-1.35,k); P.kneeR=lerp(1.2,.05,k);
      P.shR=[lerp(-.4,.65,k),0,-.45]; P.elR=-.9; P.torsoPitch+=k*.18; }
    else if(dir==='down'){P.shR=[lerp(-2.6,-.25,k),0,-.15];P.elR=lerp(-.4,-.1,k);P.torsoPitch+=k*.35;}
    else if(dir==='back'){P.shR=[lerp(-.4,1.45*reach,k),0,-.3];P.elR=lerp(-1.7,-.08,k);}
    else{P.shR=[lerp(.75,-1.62*reach,k),0,-.12];P.elR=lerp(-1.9,-.04,k);}
    P.shL=[lerp(-.2,.55,k),0,.45];P.elL=-.8;
    P.hipL[0]=-.42-k*.25;P.kneeL=.6;P.hipR[0]=.38+k*.3;P.kneeR=.5;
    P.weaponPitch=(dir==='up'?-1:dir==='down'?1:0)*k*1.2;
  }
  else if(a==='charge'){P.rootY=-.12;P.hipL[0]=P.hipR[0]=-.75;P.kneeL=P.kneeR=1.05;P.shL=[-1.5,0,.35];P.shR=[-1.5,0,-.35];P.elL=P.elR=-.5;P.torsoPitch=.3;}
  if(state.lean)P.torsoPitch+=state.lean;
  return P;
}


// V38 echte Voxel: Oberflaechen-Dreiecke -> besetzte Zellen -> nur
// exponierte Wuerfelflaechen. Kein glattes Ellipsoid mehr sichtbar.
export function voxelizeGeometry(src,cell=VOXEL_CELL,slimX=VOXEL_SLIM_X,depthZ=VOXEL_DEPTH_Z){
  // V41: numerische Keys statt Strings, keine Array-Allocs im Hot-Loop.
  // Zellkoordinaten liegen in [-128,127] (Modell ~2 Einheiten / 0,034).
  const cells=new Map(); // key -> Index
  const cx=[],cy=[],cz=[],cr=[],cg=[],cb=[],cpz=[];
  const keyOf=(x,y,z)=>((x+128)<<16)|((y+128)<<8)|(z+128);
  for(let t=0;t<src.length;t+=27){
    const ax=src[t]*slimX,ay=src[t+1],az=src[t+2]*depthZ;
    const bx=src[t+9]*slimX,by=src[t+10],bz=src[t+11]*depthZ;
    const qx=src[t+18]*slimX,qy=src[t+19],qz=src[t+20]*depthZ;
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=qx-ax,vy=qy-ay,vz=qz-az;
    const crx=uy*vz-uz*vy,cry=uz*vx-ux*vz,crz=ux*vy-uy*vx;
    const area=Math.sqrt(crx*crx+cry*cry+crz*crz)/2;
    const steps=Math.max(1,Math.min(16,Math.ceil(Math.sqrt(area)/(cell*.65))));
    const inv=1/steps, r=src[t+6],g=src[t+7],b=src[t+8];
    for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
      const a=i*inv,bb=j*inv,c=1-a-bb;
      const px=ax*c+bx*a+qx*bb,py=ay*c+by*a+qy*bb,pz=az*c+bz*a+qz*bb;
      const ix=Math.floor(px/cell),iy=Math.floor(py/cell),iz=Math.floor(pz/cell);
      const k=keyOf(ix,iy,iz),old=cells.get(k);
      // Frontdetails (Gesicht/Kleidung) gewinnen gegen dahinterliegende Flaechen
      if(old===undefined){cells.set(k,cx.length);cx.push(ix);cy.push(iy);cz.push(iz);
        cr.push(r);cg.push(g);cb.push(b);cpz.push(pz);}
      else if(pz>cpz[old]){cr[old]=r;cg[old]=g;cb[old]=b;cpz[old]=pz;}
    }
  }
  // V39 Volumen fuellen: jede X/Y-Saeule zwischen Vorder- und Rueckseite solid.
  const cols=new Map(); // x,y -> [minIdx,maxIdx]
  for(let i=0;i<cx.length;i++){const k=((cx[i]+128)<<8)|(cy[i]+128);const c=cols.get(k);
    if(!c)cols.set(k,[i,i]);else{if(cz[i]<cz[c[0]])c[0]=i;if(cz[i]>cz[c[1]])c[1]=i;}}
  for(const c of cols.values()){const mn=c[0],mx=c[1];
    for(let z=cz[mn];z<=cz[mx];z++){const k=keyOf(cx[mn],cy[mn],z);
      if(!cells.has(k)){const srcI=(z-cz[mn]<cz[mx]-z)?mn:mx;
        cells.set(k,cx.length);cx.push(cx[mn]);cy.push(cy[mn]);cz.push(z);
        cr.push(cr[srcI]);cg.push(cg[srcI]);cb.push(cb[srcI]);cpz.push(z*cell);}}}
  const out=[];
  const faces=[
    {d:[1,0,0],n:[1,0,0],axis:0,u:2,v:1,flip:false},
    {d:[-1,0,0],n:[-1,0,0],axis:0,u:2,v:1,flip:true},
    {d:[0,1,0],n:[0,1,0],axis:1,u:0,v:2,flip:true},
    {d:[0,-1,0],n:[0,-1,0],axis:1,u:0,v:2,flip:false},
    {d:[0,0,1],n:[0,0,1],axis:2,u:0,v:1,flip:false},
    {d:[0,0,-1],n:[0,0,-1],axis:2,u:0,v:1,flip:true}];
  const co=[0,0,0];
  // Greedy-Meshing: gleichfarbige Voxelflaechen zu Rechtecken verschmelzen,
  // Silhouette bleibt echte Voxel-Treppe, Dreiecke sinken stark.
  // V41 Farb-Quantisierung /10 -> /7: Shader quantisiert ohnehin auf 24
  // Stufen, Look bleibt, Rechtecke werden groesser = weniger Dreiecke.
  for(const f of faces){
    const planes=new Map(); // plane -> Map(uvKey -> {u,v,ck,r,g,b})
    for(let i=0;i<cx.length;i++){
      if(cells.has(keyOf(cx[i]+f.d[0],cy[i]+f.d[1],cz[i]+f.d[2])))continue;
      co[0]=cx[i];co[1]=cy[i];co[2]=cz[i];
      const plane=co[f.axis]+(f.d[f.axis]>0?1:0);
      const qr=Math.round(cr[i]*7)/7,qg=Math.round(cg[i]*7)/7,qb=Math.round(cb[i]*7)/7;
      const ck=(Math.round(qr*7)<<6)|(Math.round(qg*7)<<3)|Math.round(qb*7);
      let map=planes.get(plane); if(!map){map=new Map();planes.set(plane,map);}
      map.set(((co[f.u]+128)<<8)|(co[f.v]+128),{u:co[f.u],v:co[f.v],ck,r:qr,g:qg,b:qb});
    }
    for(const [plane,map] of planes){
      const used=new Set(), uvk=(u,v)=>((u+128)<<8)|(v+128);
      for(const cell0 of map.values()){
        if(used.has(uvk(cell0.u,cell0.v)))continue;
        let w=1;while(true){const q=map.get(uvk(cell0.u+w,cell0.v));
          if(!q||q.ck!==cell0.ck||used.has(uvk(cell0.u+w,cell0.v)))break;w++;}
        let h=1,can=true;
        while(can){for(let i=0;i<w;i++){const q=map.get(uvk(cell0.u+i,cell0.v+h));
          if(!q||q.ck!==cell0.ck||used.has(uvk(cell0.u+i,cell0.v+h))){can=false;break;}}if(can)h++;}
        for(let j=0;j<h;j++)for(let i=0;i<w;i++)used.add(uvk(cell0.u+i,cell0.v+j));
        let corners=[[cell0.u,cell0.v],[cell0.u+w,cell0.v],[cell0.u+w,cell0.v+h],[cell0.u,cell0.v+h]];
        if(f.flip)corners.reverse();
        const pts=corners.map(([uu,vv])=>{const pp=[0,0,0];
          pp[f.axis]=plane*cell;pp[f.u]=uu*cell;pp[f.v]=vv*cell;return pp;});
        for(const idx of [0,1,2,0,2,3]){const pp=pts[idx];
          out.push(pp[0],pp[1],pp[2],f.n[0],f.n[1],f.n[2],cell0.r,cell0.g,cell0.b);}
      }
    }
  }
  lastBlockStats={blocks:cells.size,unit:cells.size,half:0,sizes:new Set([1])};
  return new Float32Array(out);
}

// --- Modell bauen: ein zusammenhaengendes artikuliertes Modell ---
export function buildCharacter(id, state={}, t=0){
  const d=MODEL3D_DEFS[id]||MODEL3D_DEFS.astronaut, P=poseFor(state,t), g=new Geo();
  const gold0=c=>c; const C=h=>hex3(h), skin=C(d.skin),hair=C(d.hair),top=C(d.top),bot=C(d.bottom),acc=C(d.accent),acc2=C(d.accent2||d.accent),shoe=C(d.shoe);
  const [bw0,bh,bulk0]=d.build, form=state.form||0; const bw=bw0, bulk=bulk0; // V38 viel duenner
  const bulkF=bulk*(id==='eduard'?1+form*.13:1);
  const seated=id==='mori';
  const legS=id==='leon'?LEON_REFERENCE_ANATOMY.legScale:1, armS=id==='leon'?LEON_REFERENCE_ANATOMY.armScale:1; // V34 nur Leon
  const root=chain(T(0,P.rootY,0),RX(P.rootPitch),RZ(P.rootRoll));
  const hips=chain(root,T(0,(seated?.60:.98)*bh,0)); // V32 menschlich: Huefte ~48% Hoehe, Mori sitzend auf Stuhlhoehe
  // Beine (Mori: sitzend gebeugt, Fuesse am Boden)
  for(const side of [1,-1]){
    const hip=side>0?P.hipL:P.hipR, knee=side>0?P.kneeL:P.kneeR;
    const hipM=seated?chain(root,T(side*.13,.64,side*DEPTH_LAYERS.limb),RX(-1.45),RZ(side*.05))
                     :chain(hips,T(side*.11*bw,-.04,side*DEPTH_LAYERS.limb),RX(hip[0]),RZ(hip[2]||0));
    g.cyl(chain(hipM,T(0,-.24*legS,0)),.082*bulkF,.105*bulkF,.48*legS,bot); // V32 Oberschenkel: oben Muskel, zum Knie schmaler
    const kneeM=chain(hipM,T(0,-.48*legS,0),RX(seated?1.42:knee));
    g.sphere(kneeM,.09*bulkF,bot);g.sphere(chain(kneeM,T(0,0,.07)),.055*bulkF,shade(bot,.8),7,5);
    const shinS=legS*(side<0?(P.kickReach||1):1); // V52 Tritt-Bein des Modells
    g.cyl(chain(kneeM,T(0,-.22*shinS,0)),.055*bulkF,.082*bulkF,.44*shinS,d.bare?skin:bot);
    g.cyl(chain(kneeM,T(0,-.33*legS,0)),.07*bulkF,.082*bulkF,.2,id==='leon'?bot:C('#4a3220')); // V36 Leon Hose statt Stiefel
    if(id!=='leon')g.box(chain(kneeM,T(0,-.21*legS,.02)),.17,.06,.19,C('#6b4a2c')); // Stulpe
    g.box(chain(kneeM,T(0,-.46*legS,.07)),.13,.11,.29,shoe);g.box(chain(kneeM,T(0,-.525*legS,.08)),.14,.045,.32,C('#f4efe6')); // V32 Fuss menschlich lang
    g.box(chain(kneeM,T(0,-.02,.1*bulkF)),.1,.09,.03,acc); // Kniepolster
    g.box(chain(kneeM,T(side*.075*bulkF,-.2*legS,0)),.02,.3*legS,.05,acc2); // Hosenstreifen schmal
    g.box(chain(kneeM,T(0,-.44*legS,.22)),.16,.11,.07,id==='leon'?C('#eef3f7'):acc2); // Zehenkappe
    for(let l=0;l<3;l++)g.box(chain(kneeM,T(0,(-.39-l*.04)*legS,.16+l*.03)),.1,.018,.03,id==='leon'?acc2:C('#ffffff')); // Schnuersenkel
    g.box(chain(kneeM,T(0,-.525*legS,.08)),.15,.03,.33,id==='leon'?C('#ff7a00'):acc); // Sohlenstreifen
    for(let tr=0;tr<4;tr++)g.box(chain(kneeM,T(0,-.54*legS,-.04+tr*.09)),.15,.012,.04,shade(shoe,.55)); // Stiefelprofil
    g.box(chain(kneeM,T(side*.055*bulkF,-.2*legS,.09*bulkF)),.02,.34*legS,.02,shade(bot,.68)); // V29 Schienbein-Schatten
    if(id==='leon'){for(let ci=0;ci<4;ci++)g.box(chain(hipM,T(side*.045,-.12-ci*.09,.095)),.014,.07,.012,acc2);
      g.box(chain(kneeM,T(side*.06,-.18*legS,.075)),.014,.24,.012,acc2);g.box(chain(kneeM,T(0,-.3*legS,.085)),.07,.014,.012,acc2);
      g.box(chain(kneeM,T(side*.075,-.47*legS,.08)),.025,.09,.24,C('#eef3f7'));g.box(chain(kneeM,T(0,-.5*legS,.2)),.13,.05,.08,acc2);}
  }
  if(d.skirt)g.cyl(chain(hips,T(0,-.08,0)),.34,.2,.34,top,10);
  if(d.robe&&id!=='leon')g.cyl(chain(hips,T(0,-.3,0)),.36,.17,.62,top,10);
  // Huefte + Torso
  g.box(chain(hips,T(0,.02,0)),.34*bw*bulkF,.24,.38*bulkF,d.bare?bot:top,.86); // V32 Huefte menschlich
  const torso=chain(hips,T(0,.12,0),RX(P.torsoPitch),RY(P.torsoYaw));
  g.box(chain(torso,T(0,.29,0)),.4*bw*(.72+bulkF*.28),.6,.44*(.75+bulkF*.25),top,1.22); // V39 Torso echt tief, vorne schmal
  g.box(chain(torso,T(0,.38,DEPTH_LAYERS.chest)),.34*bw,.38,.1,shade(top,1.08),1.12); // Brust-Ebene vorne
  g.box(chain(torso,T(0,.34,DEPTH_LAYERS.back)),.36*bw,.48,.1,shade(top,.72),1.08); // Ruecken-Ebene hinten
  g.box(chain(torso,T(-.2*bw,.3,-.08)),.07,.5,.34,shade(top,.82));g.box(chain(torso,T(.2*bw,.3,-.08)),.07,.5,.34,shade(top,.9)); // Seitenwaende Tiefe
  // V24 Mitte rechts: langer Mantel (Ruecken + Seitenteile), Kragen,
  // breiter Guertel mit Schnalle + Taschen, geschichtete Kleidung.
  const coat=shade(top,.82), leather=C('#7a3d12');
  if(!seated&&!d.bare&&id!=='roboter'&&id!=='leon'){
    g.box(chain(torso,T(0,-.18,DEPTH_LAYERS.coat)),.42*bw,.72,.08,coat,.82); // V39 Mantelruecken weit hinten
    g.box(chain(torso,T(0,-.24,DEPTH_LAYERS.coat-.09)),.38*bw,.62,.06,shade(coat,.72),.78); // zweite Mantelschicht
    g.box(chain(torso,T(-.18*bw,-.2,DEPTH_LAYERS.coat+.05)),.08,.66,.07,shade(coat,1.08));g.box(chain(torso,T(.18*bw,-.2,DEPTH_LAYERS.coat+.05)),.08,.66,.07,shade(coat,.9));
    g.box(chain(torso,T(-.24*bw,-.12,-.1)),.07,.6,.42*bulkF,coat,.85);
    g.box(chain(torso,T(.24*bw,-.12,-.1)),.07,.6,.42*bulkF,coat,.85);
    g.box(chain(torso,T(0,.56,-.06)),.36*bw,.14,.3*bulkF,coat,.9); // Kragen
    g.box(chain(torso,T(-.13*bw,.3,.15*bulkF)),.1,.44,.025,coat); // Mantelaufschlag
    g.box(chain(torso,T(.13*bw,.3,.15*bulkF)),.1,.44,.025,coat);
  }
  g.box(chain(torso,T(0,.0,0)),.36*bw,.09,.24*bulkF,id==='leon'?acc:leather); // schmaler Guertel an schmaler Taille
  g.box(chain(torso,T(-.2*bw,-.09,.13*bulkF)),.11,.14,.06,leather); // Guerteltasche
  g.box(chain(torso,T(.2*bw,-.09,.13*bulkF)),.11,.14,.06,shade(leather,.85));
  g.box(chain(torso,T(0,.28,.155*bulkF)),.05,.5,.02,leather); // Riemen quer
  g.box(chain(torso,T(0,.02,.145*bulkF)),.3*bw,.07,.02,acc); // Guertel/Emblem
  g.box(chain(torso,T(0,.02,.16*bulkF)),.09,.09,.03,gold0(acc)); // Guertelschnalle
  g.box(chain(torso,T(-.14*bw,.34,.145*bulkF)),.025,.34,.015,shade(top,.72)); // Naht/Falte
  g.box(chain(torso,T(.14*bw,.34,.145*bulkF)),.025,.34,.015,shade(top,.72));
  g.sphere(chain(torso,T(0,.44,.15*bulkF)),.045,acc,8,6); // Emblem
  if(id!=='leon'){ // V25 Detail: Brustmuster, Knoepfe, Kragen, Taschen, Guertelstifte
  for(let r=0;r<3;r++)for(let c2=0;c2<4;c2++)if(!d.bare&&(r+c2)%2===0)
    g.box(chain(torso,T(-.135*bw+c2*.09*bw,.16+r*.11,.152*bulkF)),.07,.085,.012,r%2?shade(top,.72):shade(top,1.22));
  for(let b=0;b<4;b++)g.sphere(chain(torso,T(0,.12+b*.13,.165*bulkF)),.022,b%2?acc2:C('#ffd400'),6,5);
  g.box(chain(torso,T(-.09*bw,.53,.13*bulkF),RZ(.5)),.16,.05,.03,acc);
  g.box(chain(torso,T(.09*bw,.53,.13*bulkF),RZ(-.5)),.16,.05,.03,acc); // V-Kragen
  g.box(chain(torso,T(-.16*bw,.24,.155*bulkF)),.1,.09,.02,shade(top,.7));
  g.box(chain(torso,T(.16*bw,.24,.155*bulkF)),.1,.09,.02,shade(top,.7)); // Brusttaschen
  for(let st2=-2;st2<=2;st2++)if(st2)g.sphere(chain(torso,T(st2*.085*bw,.02,.16*bulkF)),.02,C('#ffd400'),6,5); // Guertelstifte
  g.sphere(chain(torso,T(0,.02,.185*bulkF)),.032,acc2,7,5); } // Schnallen-Edelstein
  // V28 Schattierung Koerper: Seiten-/Falten-/AO-Schatten + Lichtkante (Face-Quads)
  const tsh=(x,y,w,h,c)=>g.face(torso,[[x-w/2,y-h/2,.162*bulkF],[x+w/2,y-h/2,.162*bulkF],[x+w/2,y+h/2,.162*bulkF],[x-w/2,y+h/2,.162*bulkF]],[0,0,1],c);
  tsh(-.2*bw,.27,.07,.52,shade(top,.58)); // Torso Schattenseite
  tsh(.2*bw,.27,.07,.52,shade(top,1.18)); // Torso Lichtseite
  tsh(0,-.045,.42*bw,.05,shade(top,.55)); // AO unter Guertel
  tsh(0,.55,.34*bw,.045,shade(top,.6)); // AO unter Kragen/Kinn
  for(let fo=0;fo<3;fo++)tsh(-.12*bw+fo*.12*bw,.26,.022,.42,shade(top,.62)); // Falten-Schatten
  tsh(-.18*bw,.5,.09,.06,shade(top,.5));tsh(.18*bw,.5,.09,.06,shade(top,.5)); // Achsel-AO
  if((d.robe||d.skirt)&&id!=='leon')for(let h2=0;h2<7;h2++)g.box(chain(hips,T(-.27+h2*.09,-.56,.2)),.07,.07,.03,h2%2?acc:acc2); // Saummuster
  if(d.tie)g.box(chain(torso,T(0,.3,.15)),.09,.42,.025,C(d.tie));
  if(id==='mori')g.box(chain(torso,T(.13,.38,.145)),.09,.07,.02,C('#22e6ff'));
  if(d.prop==='core')g.sphere(chain(torso,T(0,.32,.16)),.085,acc);
  if(d.prop==='jetpack'){g.box(chain(torso,T(0,.3,-.22)),.34,.46,.16,C('#8a97a5'));
    g.cyl(chain(torso,T(-.11,-.02,-.22)),.07,.045,.18,acc);g.cyl(chain(torso,T(.11,-.02,-.22)),.07,.045,.18,acc);}
  // Arme
  const hands={};
  for(const side of [1,-1]){
    const sh=side>0?P.shL:P.shR, el=side>0?P.elL:P.elR;
    const shM=seated&&!(state.anim||'').startsWith('quick')&&!(state.anim||'').startsWith('heavy')
      ?chain(torso,T(side*.21*bw,.5,side*DEPTH_LAYERS.limb),RX(side>0?-.95:-.8),RZ(side*.18))
      :chain(torso,T(side*.21*bw*bulkF,.5,side*DEPTH_LAYERS.limb),RX(sh[0]),RZ(sh[2]||0)); // V32 Schulterbreite menschlich
    g.sphere(shM,.115*bulkF,top);
    g.box(chain(shM,T(side*.02,.06,side*.035)),.16,.06,.25,acc); // Schulterpolster rund
    g.box(chain(shM,T(side*.02,.11,-side*.025)),.15,.04,.22,acc2);
    g.cyl(chain(shM,T(0,-.19*armS,0)),.066*bulkF,.086*bulkF,.38*armS,d.bare?skin:top); // V32 Oberarm Muskel oben
    const elM=chain(shM,T(0,-.38*armS,0),RX(seated&&!(state.anim||'').match(/quick|heavy/)?-.55:el));
    g.sphere(elM,.08*bulkF,d.bare?skin:top);
    const foreS=armS*(side<0?(P.armReach||1):1); // V52 Modell-Arm streckt sich
    g.cyl(chain(elM,T(0,-.18*foreS,0)),.05*bulkF,.068*bulkF,.36*foreS,id==='leon'?top:skin);
    g.cyl(chain(elM,T(0,-.05,0)),.1*bulkF,.095*bulkF,.09,id==='leon'?C('#c9972f'):acc); // Manschette
    g.box(chain(elM,T(0,-.2*foreS,.075*bulkF)),.1,.22*foreS,.025,acc2); // Unterarm-Streifen
    const hand=chain(elM,T(0,-.38*foreS,0)); hands[side>0?'L':'R']=hand;
    g.sphere(hand,.075,skin);for(let f=0;f<3;f++)g.cyl(chain(hand,T((f-1)*.04,-.09,.01),RX(.35)),.016,.013,.09,skin,5); // Finger
  }
  // Kopf
  g.cyl(chain(torso,T(0,.62,0)),.062,.07,.16,skin); // V32 Hals menschlich
  const head=chain(torso,T(0,.68,0),RX(P.headPitch),RY(P.headYaw),S(id==='leon'?.66:.71,id==='leon'?.72:.77,id==='leon'?.86:.9)); // V34 Leon kleinerer Kopf, V33 Kopf ~1/7,5 Koerperhoehe, Jump-Force-Anatomie
  g.cyl(chain(head,T(0,.02,0)),.075,.085,.14,skin);
  const fd=FACE_DEFS[id]||FACE_DEFS.astronaut, iris=C(fd.iris), cheekC=C(fd.cheek);
  const skinD=shade(skin,.82),skinDD=shade(skin,.62),skinL=shade(skin,1.14);
  // V26 Gesicht neu: Schaedel, Stirn, Schlaefen, Wangenknochen, Kiefer, Kinn
  g.box(chain(head,T(0,.24,-.03)),.34,.42,.44,skin,.94); // V39 Kopf Tiefe Hinterkopf-Gesicht
  g.box(chain(head,T(0,.4,.1)),.3,.1,.14,skinL,.92); // Stirn
  g.box(chain(head,T(-.155,.32,.08)),.05,.18,.16,skinD);g.box(chain(head,T(.155,.32,.08)),.05,.18,.16,skinD); // Schlaefen
  g.box(chain(head,T(-.125,.19,.13)),.1,.09,.09,skinL);g.box(chain(head,T(.125,.19,.13)),.1,.09,.09,skinL); // Wangenknochen
  g.box(chain(head,T(0,.06,.06)),.26*fd.jaw,.16,.24,skin,.82); // Kiefer
  g.box(chain(head,T(-.11*fd.jaw,.08,.1)),.07,.12,.12,skinD);g.box(chain(head,T(.11*fd.jaw,.08,.1)),.07,.12,.12,skinD); // Kieferwinkel
  g.box(chain(head,T(0,.015,.13)),.11,.06,.09,skinL,.85); // Kinn
  g.box(chain(head,T(0,.0,.175)),.018,.035,.02,skinDD); // Kinnspalte
  g.box(chain(head,T(0,.345,.165)),.2,.018,.02,skinD); // Stirnfalte
  // Ohren: Aussen, Innen, Ohrlaeppchen
  for(const sd of [1,-1]){
    g.box(chain(head,T(sd*.185,.24,0)),.045,.13,.1,skin);
    g.box(chain(head,T(sd*.21,.25,.01)),.02,.08,.055,skinD);
    g.box(chain(head,T(sd*.205,.26,.015)),.015,.04,.03,skinDD);
    g.box(chain(head,T(sd*.19,.165,.01)),.04,.05,.06,skinL); // Laeppchen
    g.box(chain(head,T(sd*.17,.33,.06)),.035,.1,.05,hair); // Koteletten/Haaransatz
  }
  // V27 Augen: matt statt glossy (gebrochenes Weiss, kein grosses Glanzlicht),
  // Iris darf leuchten (heller Leucht-Ring), Lid-Senkung + Brauen geben Charakter:
  // evil=V-Brauen/niedrige Lider, hero=offen/klar, plain=neutral, tired=halb zu.
  const glowC=fd.glow?C(fd.glow):null, lidDrop=(fd.lid||0)*.045;
  const eyeWhite=C(fd.mood==='plain'||fd.mood==='tired'?'#ddd6c8':'#e9e2d4');
  for(const sd of [1,-1]){
    const ex=sd*.078, wink=(fd.mood==='evil'&&id==='piratin'&&sd>0)?.028:0;
    g.box(chain(head,T(ex,.27,.16)),.1,.12,.045,skinD); // V30 Anime Augenhoehle gross
    g.box(chain(head,T(ex,.258,.185)),.086,.102,.03,C('#ffffff')); // V30 grosses Anime-Auge, klares Weiss
    if(glowC)g.box(chain(head,T(ex,.258,.196)),.068,.084,.014,glowC); // Iris-Leuchten Ring
    g.box(chain(head,T(ex,.258,.202)),.056,.074,.016,iris); // V30 grosse Anime-Iris, satt
    g.box(chain(head,T(ex,.252,.212)),.037,.052,.012,shade(iris,1.35)); // V30 Iris-Verlauf unten hell (Cel)
    g.box(chain(head,T(ex,.262,.22)),.022,.037,.01,C('#0a0a12')); // V30 grosse Pupille
    g.box(chain(head,T(ex-.016,.29,.228)),.018,.024,.006,C('#ffffff'));g.box(chain(head,T(ex+.018,.232,.228)),.011,.014,.006,C('#ffffff')); // V30 Anime-Lichtpunkte
    if(glowC)g.box(chain(head,T(ex,.262,.226)),.01,.018,.006,glowC); // Leucht-Kern
    
    g.box(chain(head,T(ex,.322-lidDrop-wink,.198)),.108,.026+lidDrop+wink,.038,skinL); // Oberlid gesenkt
    g.box(chain(head,T(ex,.31-lidDrop-wink,.212)),.112,.02,.02,C('#14101c')); // V30 dicke Anime-Wimpernlinie oben
    g.box(chain(head,T(ex,.326-lidDrop-wink,.2)),.09,.013,.03,skinDD); // Lidfalte
    g.box(chain(head,T(ex,.2,.2)),.09,.014,.025,C('#14101c')); // V30 Wimpernlinie unten
    g.box(chain(head,T(ex,.212,.195)),.08,.016,.03,skinD); // Unterlid
    g.box(chain(head,T(ex,.232,.208)),.07,.008,.01,C('#c99a92')); // Wasserlinie matt
    const lashN=fd.mood==='plain'?2:4;
    for(let l=0;l<lashN;l++)g.box(chain(head,T(ex+(l-(lashN-1)/2)*.02,.322-lidDrop-wink,.212),RZ(sd*(.45-l*.22))),.011,.028,.011,C('#241a16')); // Wimpern
    g.box(chain(head,T(ex-sd*.045,.262,.2)),.014,.03,.02,skinDD); // innerer Augenwinkel
    if(fd.mood==='evil')g.box(chain(head,T(ex-sd*.03,.31,.2),RZ(sd*.7)),.05,.014,.02,skinDD); // Zornfalte
    if(fd.mood==='tired'){g.box(chain(head,T(ex,.208,.19)),.072,.018,.02,shade(skin,.6));g.box(chain(head,T(ex,.196,.185)),.06,.012,.018,shade(skin,.72));} // Augenringe
    // Brauen V27: Form = Charakter (evil V, hero gerade/gehoben, plain flach,
    // tired innen hoch/aussen runter, cocky eine hoch, mystery geschwungen)
    const browC=shade(hair,fd.mood==='plain'?.92:.66);
    const thick=fd.brow==='evil'||fd.brow==='wild'?.03:fd.brow==='plain'?.016:fd.brow==='mystery'?.015:.024;
    if(fd.brow!=='none')for(let b=0;b<4;b++){
      const t=b/3, inner=sd>0?1-t:t; // 1=innen (zur Nase), 0=aussen
      let by=.358, ang=0;
      if(fd.brow==='evil'){by=.342+ (1-inner)*.026; ang=sd*.62;}
      else if(fd.brow==='hero'){by=.362+inner*.006; ang=sd*.1;}
      else if(fd.brow==='plain'){by=.352; ang=sd*.03;}
      else if(fd.brow==='tired'){by=.35+inner*.02; ang=sd*-.3;}
      else if(fd.brow==='cocky'){by=.354+(sd>0?.02:0)+inner*.004; ang=sd*(sd>0?.3:.08);}
      else if(fd.brow==='mystery'){by=.356+Math.sin(t*Math.PI)*.02; ang=sd*.34*(b<2?1:-1);}
      else if(fd.brow==='wild'){by=.348+(1-inner)*.018; ang=sd*.45;}
      else if(fd.brow==='calm'){by=.358+Math.sin(t*Math.PI)*.01; ang=sd*.16*(b<2?1:-1);}
      const bx=ex+(b-1.5)*.024;
      g.box(chain(head,T(bx,by,.188),RZ(ang)),.03,thick,.032,browC);
    }
  }
  if(fd.mood==='evil'){g.box(chain(head,T(-.018,.318,.185),RZ(.5)),.014,.04,.02,skinDD);g.box(chain(head,T(.018,.318,.185),RZ(-.5)),.014,.04,.02,skinDD);} // Nasen-Zornfalten
  if(fd.mood==='hero')g.box(chain(head,T(0,.338,.175)),.16,.014,.018,skinD); // entschlossene Stirnlinie
  g.box(chain(head,T(0,.3,.17)),.035,.09,.04,skinD); // Nasenwurzel zwischen Augen
  // Nase: Ruecken, Spitze, Fluegel, Nasenloecher
  if(fd.nose>0){
    g.box(chain(head,T(0,.225,.195)),.022*fd.nose,.05,.04,skinL); // V30 winzige Anime-Nase
    g.box(chain(head,T(0,.185,.215)),.055*fd.nose,.055,.055,skin);
    g.sphere(chain(head,T(0,.17,.225)),.032*fd.nose,skinL,7,5);
    g.box(chain(head,T(-.038*fd.nose,.165,.2)),.032,.04,.04,skinD);
    g.box(chain(head,T(.038*fd.nose,.165,.2)),.032,.04,.04,skinD); // Nasenfluegel
    g.box(chain(head,T(-.02,.148,.225)),.018,.014,.015,skinDD);
    g.box(chain(head,T(.02,.148,.225)),.018,.014,.015,skinDD); // Nasenloecher
    g.box(chain(head,T(0,.135,.19)),.02,.035,.025,skinD); // Philtrum
  }
  // Wangen, Sommersprossen, Muttermal, Narbe, Make-up/Markierung
  const rouge=(fd.mood==='plain'||fd.mood==='tired')?.35:fd.mood==='evil'?.55:.85; // V27 unscheinbar/muede kaum Rouge
  const cheekM=cheekC.map((v,i)=>skin[i]+(v-skin[i])*rouge);
  g.box(chain(head,T(-.13,.175,.165)),.075,.05,.025,cheekM);g.box(chain(head,T(.13,.175,.165)),.075,.05,.025,cheekM);
  g.box(chain(head,T(-.13,.155,.17)),.06,.025,.02,shade(cheekM,.85));g.box(chain(head,T(.13,.155,.17)),.06,.025,.02,shade(cheekM,.85));
  for(let f=0;f<fd.freckles;f++){const fx=((f*37)%11-5)*.018, fy=.19+((f*23)%5)*.012;
    g.box(chain(head,T(fx,fy,.2)),.011,.011,.01,shade(skin,.55));}
  if(fd.mark==='mole')g.box(chain(head,T(.105,.135,.19)),.016,.016,.012,C('#2e180a'));
  if(fd.mark==='scar'){for(let sc2=0;sc2<4;sc2++)g.box(chain(head,T(-.125+sc2*.014,.3-sc2*.028,.195),RZ(.6)),.013,.03,.012,C('#f7c8b8'));}
  if(fd.mark==='paint'){g.box(chain(head,T(-.14,.22,.17)),.03,.09,.02,acc2);g.box(chain(head,T(.14,.22,.17)),.03,.09,.02,acc2);}
  if(fd.mark==='circuit'){g.box(chain(head,T(-.14,.3,.17)),.018,.12,.015,acc);g.box(chain(head,T(-.11,.24,.185)),.07,.015,.015,acc);g.sphere(chain(head,T(-.07,.24,.19)),.014,acc,6,5);}
  if(fd.mark==='star')g.sphere(chain(head,T(.13,.32,.18)),.02,C('#ffd400'),6,5);
  if(fd.mark==='tired'){g.box(chain(head,T(-.078,.215,.19)),.07,.016,.02,shade(skin,.68));g.box(chain(head,T(.078,.215,.19)),.07,.016,.02,shade(skin,.68));}
  // V27 Mund: matte Lippen (kein Glossy-Pink), Form = Charakter
  const lip=C(fd.lip||'#9e4a4e'),lipL=shade(lip,1.18),mouthY=.105, teeth=C('#e3dac6');
  if(fd.mouth==='cockyGrin'||fd.mouth==='evilGrin'||fd.mouth==='wildGrin'){
    const asym=fd.mouth==='cockyGrin'?.012:fd.mouth==='evilGrin'?.008:0, wide=fd.mouth==='wildGrin'?.12:.105;
    g.box(chain(head,T(0,mouthY+asym/2,.185),RZ(asym? .12:0)),wide,.042,.03,C('#4a141e'));
    for(let t2=0;t2<4;t2++)g.box(chain(head,T(-.036+t2*.024,mouthY+.008+(t2>1?asym:0),.202)),.02,.024,.012,teeth); // Zaehne matt
    if(fd.mouth!=='cockyGrin'){g.box(chain(head,T(-.05,mouthY-.012,.202)),.013,.03,.012,teeth);g.box(chain(head,T(.05,mouthY-.012+asym,.202)),.013,.03,.012,teeth);} // Eckzaehne boese/wild
    g.box(chain(head,T(0,mouthY+.032+asym/2,.19),RZ(asym?.12:0)),wide+.006,.016,.025,lip);
    g.box(chain(head,T(0,mouthY-.032,.19)),wide-.02,.018,.025,lipL);
  }else if(fd.mouth==='open'||fd.mouth==='grille'){
    g.box(chain(head,T(0,mouthY,.185)),.07,.05,.03,C('#40121c'));
    for(let t2=0;t2<3;t2++)g.box(chain(head,T(-.025+t2*.025,mouthY,.2)),.012,.04,.012,acc);
  }else{
    // heroSmile offen/sicher, calmSmile klein, sly einseitig, smirk frech,
    // firm gerade Linie, flat unscheinbar, frown muede/genervt
    const curve=fd.mouth==='heroSmile'?.016:fd.mouth==='calmSmile'?.01:fd.mouth==='sly'||fd.mouth==='smirk'?.006:fd.mouth==='frown'?-.014:0;
    const mw=fd.mouth==='flat'?.02:fd.mouth==='firm'?.023:.022;
    for(let mI=0;mI<5;mI++){const mx=(mI-2)*mw;
      let my=mouthY+curve*(fd.mouth==='frown'?Math.abs(mI-2)/2:1-Math.abs(mI-2)/2);
      if((fd.mouth==='sly'||fd.mouth==='smirk')&&mI>2)my+=.012;
      if(fd.mouth==='heroSmile'&&Math.abs(mI-2)===2)my+=.008;
      g.box(chain(head,T(mx,my,.19)),.024,.015,.022,lip);}
    if(fd.mouth==='heroSmile')g.box(chain(head,T(0,mouthY-.004,.196)),.07,.014,.014,teeth); // schmaler Zahnstreifen matt
    g.box(chain(head,T(0,mouthY-.02,.188)),fd.mouth==='flat'?.06:.075,.018,.025,lipL); // Unterlippe matt
    g.box(chain(head,T(-.058,mouthY+(fd.mouth==='frown'?-.012:curve*.4),.185)),.015,.019,.02,skinDD);
    g.box(chain(head,T(.058,mouthY+(fd.mouth==='frown'?-.012:curve*.4)+((fd.mouth==='sly'||fd.mouth==='smirk')?.014:0),.185)),.015,.019,.02,skinDD); // Mundwinkel
    if(fd.mood==='evil'||fd.mood==='tired'){g.box(chain(head,T(-.062,mouthY-.028,.18),RZ(.4)),.013,.032,.015,skinD);g.box(chain(head,T(.062,mouthY-.028,.18),RZ(-.4)),.013,.032,.015,skinD);} // Nasolabial-Falten
  }
  g.box(chain(head,T(0,mouthY+.045,.18)),.05,.014,.02,skinD); // Lippenbogen-Schatten
  // Bart: Straehnen um Kiefer/Kinn, Mund bleibt frei; Schnurrbart/Goatee/Stoppeln
  if(d.beard&&fd.beardStyle!=='none'){
    const bc=C(d.beard);
    for(let bI=0;bI<9;bI++){const bx=(bI-4)*.032, by=.045-Math.abs(bI-4)*.006;
      g.box(chain(head,T(bx,by,.145-Math.abs(bI-4)*.008)),.03,.11,.045,bI%2?shade(bc,1.2):shade(bc,.78));}
    for(const sd of [1,-1]){g.box(chain(head,T(sd*.145,.12,.09)),.05,.2,.14,bc);
      g.box(chain(head,T(sd*.13,.16,.14)),.045,.14,.06,shade(bc,1.15));}
    if(fd.beardStyle==='full'||fd.beardStyle==='mustache'||fd.beardStyle==='goatee'){
      g.box(chain(head,T(-.032,.132,.2),RZ(.18)),.06,.026,.03,bc);
      g.box(chain(head,T(.032,.132,.2),RZ(-.18)),.06,.026,.03,shade(bc,1.12)); // Schnurrbart
    }
    if(fd.beardStyle==='goatee')g.box(chain(head,T(0,.04,.17)),.055,.1,.04,bc);
  }
  if(fd.beardStyle==='stubble')for(let sI=0;sI<14;sI++){const sx=((sI*29)%13-6)*.02, sy=.04+((sI*17)%6)*.014;
    g.box(chain(head,T(sx,sy,.185-Math.abs(sx)*.25)),.012,.012,.01,shade(hair,.6));}
  // V28 Schattierung Gesicht: Haarschatten Stirn, Schlaefen-/Wangen-/Kieferschatten,
  // Nasenseite, Halsschatten unterm Kinn -> Tiefe statt flacher Flaeche (Face-Quads)
  const fsh=(x,y,w,h,z,c)=>g.face(head,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],[0,0,1],c);
  fsh(0,.385,.3,.045,.172,shade(skin,.68)); // Haarschatten Stirn
  fsh(-.155,.26,.045,.2,.165,shade(skin,.66));fsh(.155,.26,.045,.2,.165,shade(skin,.76)); // Seiten Schatten/Licht
  fsh(-.135,.14,.07,.09,.175,shade(skin,.72));fsh(.135,.14,.07,.09,.175,shade(skin,.82)); // unter Wangenknochen
  fsh(.045,.2,.025,.12,.215,shade(skin,.7)); // Nasenseite Schatten
  fsh(-.028,.2,.018,.1,.218,shade(skin,1.18)); // Nasenruecken Licht
  fsh(0,.05,.22*fd.jaw,.045,.185,shade(skin,.62)); // Kiefer-/Halsschatten
  fsh(-.09,.302,.07,.028,.19,shade(skin,.78));fsh(.09,.302,.07,.028,.19,shade(skin,.78)); // Brauen-Schatten
  // Haaransatz vorne (unter Frisur sichtbar)
  for(let hI=0;hI<7;hI++)g.box(chain(head,T(-.135+hI*.045,.405-Math.abs(hI-3)*.006,.14)),.04,.035,.06,hI%2?shade(hair,1.18):hair);
  // Haare / Kopfbedeckung: gestufte Voxel-Haarkappe (Referenz)
  const hs=d.hairStyle;
  if(!['helmet','helmet2','helm','antenna','mask','hat','wizard','cap','curly'].includes(hs)){
    g.box(chain(head,T(0,.44,-.03)),.45,.2,.43,hair,.9);
    g.box(chain(head,T(0,.52,-.06)),.38,.12,.36,hair,.85);
    g.box(chain(head,T(-.2,.28,-.08)),.09,.34,.3,hair);
    g.box(chain(head,T(.2,.28,-.08)),.09,.34,.3,hair);
    for(let h3=0;h3<6;h3++)g.box(chain(head,T(-.16+h3*.065,.47,-.02+((h3%2)*.05))),.045,.16,.3,h3%2?shade(hair,1.25):shade(hair,.72)); // Straehnen Licht/Schatten
    g.box(chain(head,T(0,.36,.2)),.36,.06,.04,shade(hair,1.15)); // Pony-Kante
    // V30 spitze Anime-Haare: Pony-Spitzen nach unten, Seitenstraehnen, Ahoge
    for(let sp3=0;sp3<5;sp3++){const px=-.14+sp3*.07,pl=.13+((sp3*7)%3)*.045;
      g.cone(chain(head,T(px,.4-pl/2,.17),RX(Math.PI),RZ((sp3-3)*.14)),.038,pl,sp3%2?shade(hair,1.22):hair);}
    for(const sd2 of [1,-1]){g.cone(chain(head,T(sd2*.21,.24,.1),RX(Math.PI),RZ(sd2*.18)),.045,.34,hair);
      g.cone(chain(head,T(sd2*.13,.55,-.05),RZ(sd2*-.55)),.04,.22,shade(hair,1.2));}
    g.cone(chain(head,T(.03,.62,0),RZ(-.7)),.028,.2,shade(hair,1.25)); // Ahoge
    // V31 lange fliessende Haarstraehnen Ruecken (Referenz), gestuft
    for(let lh=0;lh<5;lh++)g.box(chain(head,T(-.14+lh*.07,-.22-Math.abs(lh-2)*.05,-.2)),.055,.78-Math.abs(lh-2)*.1,.06,lh%2?shade(hair,1.18):shade(hair,.8));
  }
  if(hs==='curly'){ // V36 Lockenmaehne wie Sheet: viele einzelne Locken, Gold-Nuancen, Seiten+Ruecken bis Kinn/Schultern
    const curl=(x,y,z,r,k)=>g.sphere(chain(head,T(x,y,z)),r,[hair,shade(hair,1.22),shade(hair,.72),C('#f7d774')][((k%4)+4)%4]);
    curl(0,.46,-.05,.2,1);curl(0,.4,.08,.17,0);
    for(let ring=0;ring<3;ring++)for(let i=0;i<14;i++){const a=i/14*Math.PI*2+ring*.35;
      curl(Math.cos(a)*(.17+ring*.025),.42-ring*.09+Math.sin(a*3)*.018,Math.sin(a)*.16-.03,.085-ring*.008,i+ring);}
    for(const sd of [1,-1])for(let i=0;i<7;i++){curl(sd*(.2+((i*7)%3)*.018),.34-i*.075,-.02-((i*5)%3)*.035,.082-i*.005,i+sd);
      curl(sd*.16,.3-i*.07,.1,.07-i*.004,i+2);}
    for(let i=0;i<9;i++)curl(-.16+i*.04,.34-((i*7)%3)*.05,-.19,.08,i); // Rueckenlocken
    for(let i=0;i<7;i++)curl(-.15+i*.05,.43+((i*5)%3)*.025,.15,.068,i+1);} // Pony-Locken ueber Visier
  else if(hs==='slick'){g.sphere(chain(head,T(0,.36,-.045),S(1,.72,1.05)),.215,hair,10,7);
    g.box(chain(head,T(-.19,.12,-.05)),.07,.34,.16,hair);g.box(chain(head,T(.19,.12,-.05)),.07,.34,.16,hair);}
  else if(hs==='long'){g.sphere(chain(head,T(0,.35,-.04),S(1,.8,1.05)),.215,hair,10,7);
    g.box(chain(head,T(0,-.18,-.17)),.32,.9,.09,hair);} // V31 lange Haare bis Taille
  else if(hs==='braids'){g.sphere(chain(head,T(0,.36,-.03),S(1,.75,1.02)),.215,hair,10,7);
    for(const s of [1,-1])for(let i=0;i<4;i++)g.sphere(chain(head,T(s*.21,.16-i*.13,.06)),.062,hair,6,5);}
  else if(hs==='spiky'){g.sphere(chain(head,T(0,.37,-.04),S(1,.72,1.02)),.215,hair,12,8);
    for(let i=0;i<7;i++)g.cone(chain(head,T(-.16+i*.053,.52,-.03),RZ((i-3)*.2)),.055,.26,hair,6);}
  else if(hs==='mohawk'){for(let i=0;i<6;i++)g.cone(chain(head,T(0,.5,-.14+i*.06)),.07,.24,hair,6);}
  else if(hs==='topknot'){g.sphere(chain(head,T(0,.37,-.05),S(1,.68,1.02)),.21,hair,10,7);g.sphere(chain(head,T(0,.52,-.06)),.075,hair,7,5);}
  else if(hs==='mask'){g.box(chain(head,T(0,.24,-.02)),.4,.46,.4,top,.92);g.box(chain(head,T(0,.13,.19)),.3,.2,.04,shade(top,1.25));
    g.box(chain(head,T(0,.31,.19)),.34,.07,.05,acc); // Stirnband
    g.box(chain(head,T(-.078,.262,.205)),.07,.052,.02,C('#e9e2d4'));g.box(chain(head,T(.078,.262,.205)),.07,.052,.02,C('#e9e2d4'));g.box(chain(head,T(-.078,.262,.216)),.042,.048,.012,C('#ff2233'));g.box(chain(head,T(.078,.262,.216)),.042,.048,.012,C('#ff2233'));g.box(chain(head,T(-.078,.262,.224)),.02,.032,.01,C('#1a0508'));g.box(chain(head,T(.078,.262,.224)),.02,.032,.01,C('#1a0508'));g.box(chain(head,T(-.078,.29,.222)),.075,.02,.02,skinD);g.box(chain(head,T(.078,.29,.222)),.075,.02,.02,skinD);for(let l=0;l<3;l++){g.box(chain(head,T(-.1+l*.022,.3,.22),RZ(.4)),.01,.028,.01,C('#101018'));g.box(chain(head,T(.056+l*.022,.3,.22),RZ(-.4)),.01,.028,.01,C('#101018'))}}
  else if(hs==='helmet'||hs==='helmet2'){g.box(chain(head,T(0,.3,-.02)),.42,.42,.42,hs==='helmet'?C('#eef2f6'):top,.88);g.box(chain(head,T(0,.52,-.02)),.34,.08,.34,acc);g.box(chain(head,T(-.22,.28,0)),.05,.2,.24,acc2);g.box(chain(head,T(.22,.28,0)),.05,.2,.24,acc2);
    g.box(chain(head,T(0,.26,.185)),.3,.19,.05,C('#18324a'));g.box(chain(head,T(-.078,.272,.215)),.065,.058,.02,C('#e9e2d4'));g.box(chain(head,T(.078,.272,.215)),.065,.058,.02,C('#e9e2d4'));g.box(chain(head,T(-.078,.275,.228)),.032,.042,.012,iris);g.box(chain(head,T(.078,.275,.228)),.032,.042,.012,iris);g.box(chain(head,T(-.078,.275,.238)),.016,.026,.01,C('#0a0a12'));g.box(chain(head,T(.078,.275,.238)),.016,.026,.01,C('#0a0a12'));g.box(chain(head,T(0,.2,.22)),.04,.05,.03,skinL);g.box(chain(head,T(0,.145,.215)),.07,.02,.02,C('#a65358'));g.box(chain(head,T(-.11,.32,.21)),.16,.025,.02,C('#bfefff'));}
  else if(hs==='helm'){g.cyl(chain(head,T(0,.34,0)),.235,.2,.26,top,10);g.box(chain(head,T(0,.55,-.02)),.07,.16,.34,acc);}
  else if(hs==='antenna'){g.box(chain(head,T(0,.25,0)),.36,.38,.34,top);g.box(chain(head,T(0,.27,.18)),.27,.1,.03,C('#10222b'));
    g.box(chain(head,T(-.07,.27,.2)),.06,.06,.02,acc);g.box(chain(head,T(.07,.27,.2)),.06,.06,.02,acc);g.box(chain(head,T(-.07,.27,.215)),.02,.02,.012,C('#d8fff4'));g.box(chain(head,T(.07,.27,.215)),.02,.02,.012,C('#d8fff4'));g.box(chain(head,T(-.07,.34,.2)),.08,.018,.015,acc2);g.box(chain(head,T(.07,.34,.2)),.08,.018,.015,acc2);for(let gi=0;gi<5;gi++)g.box(chain(head,T(-.06+gi*.03,.13,.2)),.016,.055,.015,acc);g.box(chain(head,T(0,.165,.195)),.16,.015,.015,shade(top,1.4));
    g.cyl(chain(head,T(0,.55,0)),.018,.018,.24,top,6);g.sphere(chain(head,T(0,.69,0)),.05,acc,7,5);}
  else if(hs==='hat'){g.cyl(chain(head,T(0,.42,0)),.34,.34,.035,C('#6b4426'),12);g.cyl(chain(head,T(0,.52,0)),.19,.16,.2,C('#7a4f2c'),10);}
  else if(hs==='wizard'){g.cyl(chain(head,T(0,.42,0)),.36,.36,.035,top,12);g.cone(chain(head,T(.03,.72,-.02),RZ(-.16)),.22,.62,top,10);}
  else if(hs==='cap'){g.box(chain(head,T(0,.42,-.02)),.4,.18,.4,top,.9);g.box(chain(head,T(0,.5,-.02)),.3,.07,.3,acc);g.box(chain(head,T(0,.36,.24)),.26,.03,.18,top);}
  // V39 Haar-/Kragen-Schichten auf getrennten Tiefenebenen (Parallax)
  for(let dl=0;dl<3;dl++)g.box(chain(head,T((dl-1)*.09,.34-dl*.13,DEPTH_LAYERS.hair-dl*.07)),.3-dl*.04,.34,.055,dl%2?shade(hair,.78):shade(hair,1.08));
  g.box(chain(torso,T(0,.57,-.18)),.38*bw,.13,.2,shade(top,.78)); // Kragen hinten
  g.box(chain(torso,T(0,.52,.2)),.3*bw,.09,.07,shade(top,1.12)); // Kragen vorne
  // Props / Waffen (nur Assets, kein Hintergrund/Schatten)
  const handR=chain(hands.R,RX(P.weaponPitch)), handL=hands.L;
  const steel=C('#cfd8e3'),wood=C('#7a4f2c'),gold=C('#ffd83d');
  switch(d.prop){
    case 'halo': break; // V36 Halo-Scheibe unten
    case 'dumbbell': {const m=chain(handR,T(0,-.04,.16),RZ(1.05));g.cyl(m,.035,.035,.62,steel,7);
      for(const s of [1,-1]){g.cyl(chain(m,T(0,s*.28,0)),.14,.14,.09,C('#33333d'),9);g.cyl(chain(m,T(0,s*.2,0)),.11,.11,.07,gold,9);} break;}
    case 'shuriken': for(let i=0;i<4;i++)g.cone(chain(handR,RZ(i*Math.PI/2),T(0,.14,0)),.055,.2,steel,4); break;
    case 'lasso': g.torus(chain(handR,T(0,-.18,.08),RX(.4)),.24,.028,C('#c9a86a')); break;
    case 'bow': {for(let i=0;i<7;i++){const a=-1.15+i*.38;g.box(chain(handL,T(.1+Math.sin(a)*.12,-.05+Math.cos(a)*.42,.12),RZ(-a*.7)),.05,.17,.05,wood);}g.box(chain(handL,T(.02,-.05,.12)),.015,.78,.015,C('#ffffff'));g.cyl(chain(handL,T(.08,-.05,.14),RZ(Math.PI/2)),.012,.012,.5,C('#e8dcc4')); break;}
    case 'sabre': g.box(chain(handR,T(0,-.34,.02),RX(.2)),.035,.62,.09,steel);g.box(chain(handR,T(0,-.04,0)),.14,.04,.12,gold); break;
    case 'shield': g.cyl(chain(handL,T(-.12,-.1,.05),RZ(Math.PI/2)),.34,.34,.06,top,12);
      g.box(chain(handL,T(-.16,-.1,.05)),.03,.44,.13,acc);g.box(chain(handL,T(-.16,-.1,.05)),.03,.13,.44,acc); break;
    case 'wand': g.cyl(chain(handR,T(0,-.2,0),RX(.3)),.025,.035,.5,wood,6);g.sphere(chain(handR,T(0,-.48,.08)),.07,acc,8,6); break;
    case 'katana': g.box(chain(handR,T(0,-.38,.02),RX(.15)),.03,.72,.07,steel);g.cyl(chain(handR,T(0,-.02,0)),.035,.035,.2,C('#23232b'),7); break;
    case 'axe': g.cyl(chain(handR,T(0,-.25,0)),.035,.04,.66,wood,7);
      g.box(chain(handR,T(.13,-.52,0)),.26,.24,.045,steel,.55); break;
    case 'magnifier': g.torus(chain(handR,T(0,-.3,.05)),.13,.025,gold);g.cyl(chain(handR,T(0,-.12,0)),.025,.025,.2,wood,6); break;
    case 'flag': g.cyl(chain(handR,T(0,-.3,0)),.02,.02,.7,steel,6);
      for(let r=0;r<3;r++)for(let c2=0;c2<4;c2++)g.box(chain(handR,T(.08+c2*.09,-.58+r*.09,0)),.09,.09,.015,(r+c2)%2?C('#111111'):C('#ffffff')); break;
    case 'hack': g.box(chain(handR,T(0,-.22,.06),RX(-.5)),.24,.34,.03,C('#10222b'));g.box(chain(handR,T(0,-.22,.085),RX(-.5)),.19,.28,.012,acc); break;
    case 'desk': break;
  }
  if(id==='eduard'){ // Goldkette + Pump-Aura-Formen als Modellteile
    g.torus(chain(torso,T(0,.48,.1),RX(1.15)),.17,.03,gold);
    if(form>0){const hairC=form>=1?gold:hair;g.sphere(chain(head,T(0,.48,-.02),S(.9,1.25,.9)),.19,hairC,8,6);
      for(let i=0;i<5;i++)g.cone(chain(head,T(-.14+i*.07,.68,-.02),RZ((i-2)*.22)),.06,.3+form*.07,hairC,6);}
  }
  // V25 Accessoires je Figur (satt, detailreich)
  if(id==='leon'){ // V36 Sheet-Modell: Mantel, Fluegel-Schultern, Shirt, Schaerpe, Halo-Scheibe, Visier
    const goldM=C('#c9972f'),white=top,whiteD=shade(top,.82),orange=C('#ff7a00'),black=C('#101722'),purple=acc,purpleD=shade(acc,.68);
    // Halo-Scheibe: Goldrand + Cyan-Ringe + helle Scheibe (echte flache Geometrie)
    const haloM=chain(head,T(0,.74,-.02),RX(Math.PI/2.15));
    g.torus(haloM,.27,.022,goldM);g.torus(chain(haloM,T(0,0,.012)),.215,.012,acc2);g.torus(chain(haloM,T(0,0,.02)),.16,.009,C('#bffcff'));
    for(let i=0;i<20;i++){const a=i/20*Math.PI*2,b=(i+1)/20*Math.PI*2;
      g.face(haloM,[[0,0,0],[Math.cos(a)*.255,Math.sin(a)*.255,0],[Math.cos(b)*.255,Math.sin(b)*.255,0],[0,0,0]],[0,0,1],C('#dff9ff'));}
    // Visier-Band um Stirn: dunkelblau, Cyan-Licht, Goldkante, Segmentierung
    for(let i=0;i<9;i++){const a=-.95+i*.2375,x=Math.sin(a)*.185,z=Math.cos(a)*.175;
      g.box(chain(head,T(x,.395,z),RY(a)),.085,.055,.028,i%2?C('#123a63'):C('#0d2440'));
      g.box(chain(head,T(x,.395,z+.016),RY(a)),.06,.016,.008,acc2);}
    g.box(chain(head,T(0,.365,.19)),.24,.012,.02,goldM);
    // Schwarzes V-Shirt mit Circuit (offene Mantelfront wie Sheet)
    g.face(torso,[[-.13,.58,.145],[.13,.58,.145],[.1,.02,.155],[-.1,.02,.155]],[0,0,1],black);
    g.face(torso,[[-.13,.58,.15],[0,.42,.16],[.13,.58,.15],[0,.5,.155]],[0,0,1],skin); // V-Ausschnitt Haut
    for(let i=0;i<5;i++){g.box(chain(torso,T(-.07+((i*37)%3)*.05,.14+i*.085,.162)),.014,.065,.008,acc2);
      g.box(chain(torso,T(-.04+((i*29)%3)*.04,.17+i*.085,.162)),.055,.012,.008,acc2);}
    // Lila Schaerpe diagonal breit mit Falten + Taillenwicklung + Haenge-Ende
    g.face(torso,[[-.18,.48,.175],[-.09,.56,.175],[.16,.05,.18],[.07,-.03,.18]],[0,0,1],purple);
    for(let i=0;i<4;i++)g.face(torso,[[-.17+i*.035,.47-i*.01,.182],[-.15+i*.035,.49-i*.01,.182],[.1+i*.02,.02,.186],[.08+i*.02,0,.186]],[0,0,1],i%2?purpleD:shade(purple,1.25));
    g.box(chain(torso,T(0,-.015,0)),.37*bw,.13,.27*bulkF,purple);
    g.box(chain(torso,T(0,-.07,0)),.36*bw,.045,.26*bulkF,purpleD);
    g.face(torso,[[-.16,-.06,.16],[-.07,-.06,.16],[-.08,-.48,.17],[-.15,-.42,.17]],[0,0,1],purple); // Haenge-Ende
    g.face(torso,[[-.15,-.42,.175],[-.08,-.48,.175],[-.115,-.55,.175],[-.115,-.55,.175]],[0,0,1],goldM);
    g.box(chain(torso,T(.1,-.02,.17)),.07,.09,.025,goldM); // Schnalle
    // Langer weisser Mantel: offene Frontpanels + Ruecken, spitze Schwaenze bis Wade, Orange innen
    for(const sd of [1,-1]){
      // Frontpanel (Brust -> spitzer Saum)
      g.face(torso,[[sd*.1,.6,.15],[sd*.24,.56,.13],[sd*.27,-.72,.1],[sd*.15,-.55,.14]],[0,0,1],white);
      g.face(torso,[[sd*.15,-.55,.14],[sd*.27,-.72,.1],[sd*.2,-.98,.06],[sd*.2,-.98,.06]],[0,0,1],whiteD);
      g.face(torso,[[sd*.15,-.55,.145],[sd*.2,-.98,.07],[sd*.13,-.8,.12],[sd*.13,-.8,.12]],[0,0,1],orange); // orange Unterseite
      // Seiten-/Rueckenpanel
      g.face(torso,[[sd*.24,.56,.13],[sd*.26,.5,-.14],[sd*.28,-.78,-.16],[sd*.27,-.72,.1]],[sd,0,0],whiteD);
      g.face(torso,[[sd*.27,-.72,.1],[sd*.28,-.78,-.16],[sd*.21,-1.02,-.1],[sd*.2,-.98,.06]],[sd,0,0],white);
      g.face(torso,[[sd*.2,-.98,.06],[sd*.21,-1.02,-.1],[sd*.16,-.82,-.05],[sd*.16,-.82,-.05]],[sd,0,0],orange);
      // Goldkante Front + Circuit-Linien Mantel
      for(let i=0;i<6;i++)g.box(chain(torso,T(sd*(.115+i*.012),.48-i*.19,.158-i*.006),RZ(sd*.08)),.016,.17,.01,goldM);
      for(let i=0;i<4;i++){g.box(chain(torso,T(sd*.21,.34-i*.24,.145-i*.01)),.013,.18,.008,acc2);
        g.box(chain(torso,T(sd*.185,.26-i*.24,.148-i*.01)),.05,.011,.008,acc2);}
      // Fluegel-Schulterstueck: 4 geschichtete Federn nach aussen/oben
      for(let f=0;f<4;f++){
        g.face(torso,[[sd*.18,.52-f*.045,.02],[sd*(.38+f*.025),.62-f*.055,-.04],[sd*(.4+f*.025),.55-f*.055,-.04],[sd*.2,.45-f*.045,.02]],[0,0,1],f%2?whiteD:white);
        g.face(torso,[[sd*.2,.5-f*.045,.035],[sd*(.36+f*.025),.59-f*.055,.0],[sd*(.36+f*.025),.57-f*.055,.0],[sd*.2,.48-f*.045,.035]],[0,0,1],acc2);}
      g.sphere(chain(torso,T(sd*.22,.56,.06)),.045,goldM,7,5);
    }
    // Mantelruecken Mitte + Ruecken-Circuit/Goldnaht
    g.face(torso,[[-.24,.56,-.15],[.24,.56,-.15],[.2,-.95,-.17],[-.2,-.95,-.17]],[0,0,-1],white);
    g.box(chain(torso,T(0,.1,-.175)),.016,1.25,.01,goldM);
    for(const sd of [1,-1])for(let i=0;i<4;i++)g.box(chain(torso,T(sd*.14,.34-i*.27,-.175)),.013,.2,.008,acc2);
    // Hoher Kragen
    g.box(chain(torso,T(0,.62,-.08)),.3,.14,.18,whiteD);g.box(chain(torso,T(0,.66,-.1)),.26,.05,.14,goldM);
  }
  if(id==='ninja'){g.box(chain(head,T(-.24,.3,-.12),RZ(.5)),.07,.42,.03,acc);g.box(chain(head,T(-.32,.22,-.14),RZ(.9)),.06,.34,.03,acc2);} // Schal-Enden
  if(id==='cowboy'){g.box(chain(head,T(0,.44,.3)),.12,.1,.03,C('#ffd400'));g.box(chain(torso,T(-.18,.42,.16)),.09,.09,.03,C('#ffd400'));} // Stern
  if(id==='waldlaeuferin'){g.cyl(chain(torso,T(.2,.34,-.2),RZ(.4)),.07,.07,.42,C('#6b3d1e'));
    for(let i=0;i<3;i++)g.cyl(chain(torso,T(.26+i*.04,.62,-.22),RZ(.3)),.012,.012,.3,C('#e8dcc4'));
    g.sphere(chain(head,T(-.18,.44,.08)),.05,C('#7dff3a'),6,5);} // Koecher+Pfeile+Blatt
  if(id==='piratin'){g.torus(chain(head,T(-.2,.2,.05)),.055,.014,C('#ffd400'));g.box(chain(head,T(0,.46,.12)),.34,.09,.2,acc);} // Ohrring+Kopftuch
  if(id==='ritter'){for(let i=0;i<3;i++)g.box(chain(torso,T(0,.18+i*.14,.17*bulkF)),.36,.1,.03,i%2?acc:C('#e8f0fa'));} // Plattenpanzer
  if(id==='roboter'){for(let i=0;i<4;i++)g.sphere(chain(torso,T(-.12+i*.08,.46,.17)),.025,[C('#ff2233'),C('#ffd400'),C('#39ff88'),acc][i],6,5);
    g.box(chain(torso,T(0,.14,.17)),.24,.07,.02,C('#101820'));} // Statuslichter
  if(id==='magierin'){for(let i=0;i<5;i++)g.sphere(chain(head,T(-.14+i*.07,.58+i*.09,.14-i*.03)),.03,i%2?C('#ffd400'):acc2,6,5);} // Hutsterne
  if(id==='samurai'){for(let i=0;i<3;i++)g.box(chain(torso,T(0,.16+i*.15,.17*bulkF)),.38,.11,.03,i%2?acc:shade(top,1.3));} // Lamellen
  if(id==='wikingerin'){g.box(chain(torso,T(0,.52,.1)),.4,.1,.24,C('#f4efe6'));} // Fellkragen
  if(id==='detektiv'){g.box(chain(head,T(0,.3,.2)),.3,.04,.03,C('#101018'));g.box(chain(torso,T(.17,.3,.16)),.08,.14,.03,C('#ffffff'));} // Brille+Notizbuch
  if(id==='rennfahrerin'){g.box(chain(torso,T(0,.3,.17*bulkF)),.4,.12,.02,acc2);} // Rennstreifen
  if(id==='cyberpunk'){g.box(chain(head,T(0,.3,.21)),.32,.07,.03,acc);g.box(chain(torso,T(-.14,.3,.17*bulkF)),.05,.4,.02,acc);g.box(chain(torso,T(.14,.3,.17*bulkF)),.05,.4,.02,acc2);} // Neon-Visier+Leitungen
  if(id==='astronaut'){g.box(chain(torso,T(-.14,.42,.17)),.1,.12,.03,C('#e01e2b'));g.box(chain(torso,T(.14,.42,.17)),.1,.12,.03,acc);} // Patches
  // V29 Mikro-Detail (kleinere Bloecke): Realismus steigern, Charakter bleibt
  // Gesicht: Iris-Speichen, Lidlinie, Lippenlinie, Nasenfluegel-Schatten
  for(const sd of [1,-1]){
    for(let sp2=0;sp2<4;sp2++){const a2=sp2*Math.PI/2+.4;
      g.box(chain(head,T(sd*.078+Math.cos(a2)*.013,.262+Math.sin(a2)*.016,.218)),.006,.01,.005,shade(iris,.45));}
    g.box(chain(head,T(sd*.078,.3-lidDrop,.212)),.072,.007,.008,skinDD); // Lidlinie fein
    g.box(chain(head,T(sd*.042*fd.nose,.158,.212)),.012,.02,.01,skinDD); // Nasenfluegel-Schatten
    g.box(chain(head,T(sd*.185,.27,.045)),.018,.05,.02,skinDD); // Ohrmuschel-Rand
  }
  g.box(chain(head,T(0,mouthY+.002,.202)),.062,.006,.008,shade(lip,.62)); // Lippenlinie matt
  g.box(chain(head,T(0,.032,.19)),.07,.012,.012,skinD); // Kinn-Schattenlinie
  // Haar-Mikrostraehnen (nicht bei Helm/Maske/Hut)
  if(!['helmet','helmet2','helm','antenna','mask','hat','wizard','cap','curly'].includes(hs))
    for(let ms=0;ms<12;ms++)g.box(chain(head,T(-.17+ms*.031,.5-((ms*7)%3)*.018,-.04+((ms*5)%3)*.05)),.014,.09,.2,ms%2?shade(hair,1.3):shade(hair,.62));
  // Stoffwebung + Naehte Torso (feine Linien, matte Schattierung)
  // V32 keine Stoffwebung-Gridflaeche: Torso bleibt rund gepixelt
  for(let bh=0;bh<5;bh++)g.box(chain(torso,T(-.16*bw+bh*.08*bw,.02,.168*bulkF)),.014,.014,.01,C('#2e1a08')); // Guertelloecher
  g.box(chain(torso,T(0,.56,.12*bulkF)),.16,.02,.03,skinD); // Hals-/Schluesselbein-Schatten
  // Daumen + Fingernaegel
  for(const sd of [1,-1]){const hm=sd>0?hands.L:hands.R;
    g.cyl(chain(hm,T(sd*.07,-.05,.03),RZ(sd*.7)),.015,.012,.08,skin,5);
    for(let fn=0;fn<3;fn++)g.box(chain(hm,T((fn-1)*.04,-.13,.035)),.02,.025,.008,C('#e8c8b8'));}
  // V38 mehr Gesichtsdetail: Irisring/Speichen, Lidrand, Nasen-/Wangenlicht,
  // Lippenkontur, Kinn-/Kieferlicht als feine Farb-Voxel (keine Blockschatten)
  for(const sd of [1,-1]){
    for(let sp=0;sp<8;sp++){const a2=sp/8*Math.PI*2;
      g.box(chain(head,T(sd*.078+Math.cos(a2)*.021,.258+Math.sin(a2)*.027,.224)),.005,.008,.004,shade(iris,sp%2?.55:1.45));}
    g.box(chain(head,T(sd*.078,.306-lidDrop,.222)),.078,.006,.006,C('#241a16'));
    g.box(chain(head,T(sd*.078,.214,.218)),.068,.005,.005,skinDD);
    g.box(chain(head,T(sd*.118,.205,.19)),.018,.045,.008,skinL);
    g.box(chain(head,T(sd*.145,.15,.17)),.012,.06,.008,skinD);
    g.box(chain(head,T(sd*.045,.14,.205)),.008,.035,.006,skinD);
    g.box(chain(head,T(sd*.185,.24,.055)),.008,.07,.008,skinDD);
  }
  g.box(chain(head,T(0,.118,.214)),.07,.006,.006,shade(lip,.55));
  g.box(chain(head,T(0,.088,.21)),.055,.006,.006,shade(lip,1.25));
  g.box(chain(head,T(0,.045,.2)),.04,.008,.008,skinL);
  // V38 Gesicht noch feiner: Pupillenlicht, Unterlid, Nasenruecken, Mundwinkel
  for(const sd of [1,-1]){
    g.box(chain(head,T(sd*.078-.012,.282-lidDrop,.228)),.008,.012,.004,C('#ffffff'));
    g.box(chain(head,T(sd*.078,.238,.226)),.014,.02,.004,shade(iris,1.6));
    g.box(chain(head,T(sd*.078,.202,.22)),.058,.005,.005,skinDD);
    g.box(chain(head,T(sd*.028*fd.nose,.19,.222)),.006,.07,.004,skinL);
    g.box(chain(head,T(sd*.052,.112,.218)),.012,.006,.004,shade(lip,.7));
    g.box(chain(head,T(sd*.132,.245,.2)),.008,.035,.005,cheekM);
  }
  // V30 eigene coole Anime-Designs, Block fuer Block 3D gepixelt
  const animeSpike=(m,len,col)=>g.cone(m,.04,len,col);
  if(id==='leon'){for(const sd of [1,-1])for(let wI=0;wI<4;wI++)
    g.face(torso,[[sd*.24,.56-wI*.08,-.15],[sd*(.52+wI*.06),.66-wI*.1,-.15],[sd*(.54+wI*.06),.6-wI*.1,-.15],[sd*.24,.5-wI*.08,-.15]],[0,0,-1],wI%2?C('#ffffff'):acc2);} // Engelsfluegel (Cel-Flaechen)
  if(id==='mori'){g.torus(chain(head,T(0,.34,-.02),RZ(Math.PI/2)),.24,.025,C('#101018'));
    for(const sd of [1,-1])g.box(chain(head,T(sd*.22,.28,0)),.07,.14,.14,C('#101018')); // Headset
    g.box(chain(head,T(0,.27,.24)),.3,.035,.02,acc2);g.cyl(chain(head,T(.24,.16,.1),RZ(.5)),.014,.014,.16,C('#101018'));g.sphere(chain(head,T(.18,.1,.16)),.03,acc,6,5);} // Glow-Brille+Mikro
  if(id==='eduard'){g.box(chain(head,T(0,.4,.2)),.36,.07,.04,C('#e01e2b'));
    g.box(chain(head,T(-.24,.34,-.05),RZ(.7)),.05,.3,.03,C('#e01e2b'));g.box(chain(head,T(-.3,.28,-.05),RZ(1)),.045,.24,.03,C('#ffd400'));} // Stirnband-Baender
  if(id==='astronaut'){for(let st3=0;st3<5;st3++)g.sphere(chain(head,T(-.12+st3*.06,.36,.23)),.018,C('#ffd400'),6,5);}
  if(id==='ninja'){for(let sc3=0;sc3<5;sc3++)g.box(chain(torso,T(-.3-sc3*.07,.48-sc3*.05,-.12),RZ(.6+sc3*.12)),.16,.06,.03,sc3%2?acc:shade(acc,.7));} // flatternder Schal
  if(id==='cowboy'){g.sphere(chain(head,T(0,.56,.18)),.045,C('#ffd400'),6,5);}
  if(id==='waldlaeuferin'){for(let lf=0;lf<7;lf++){const a2=lf/6*Math.PI;g.sphere(chain(head,T(Math.cos(a2)*.19,.42+Math.sin(a2)*.06,.12)),.035,lf%2?C('#7dff3a'):C('#ff8ac2'),6,5);}
    for(let br=0;br<5;br++)g.sphere(chain(head,T(.22,.2-br*.13,.08)),.055,hair,6,5);} // Blatt-Kranz+Zopf
  if(id==='piratin'){g.box(chain(head,T(0,.5,.05)),.44,.07,.34,C('#2e180a'));
    g.cone(chain(head,T(.16,.66,.02),RZ(-.6)),.05,.34,C('#00c8c8'));} // Federhut
  if(id==='ritter'){g.box(chain(torso,T(0,.05,-.22)),.44,.85,.05,C('#e01e2b'),.8);
    for(let pl=0;pl<5;pl++)g.box(chain(head,T(0,.58+pl*.02,-.16+pl*.07)),.05,.14,.07,C('#e01e2b'));} // Umhang+Plume
  if(id==='roboter'){for(const sd of [1,-1]){g.cone(chain(head,T(sd*.24,.42,0),RZ(sd*-.8)),.05,.2,acc);
    g.sphere(chain(head,T(sd*.32,.5,0)),.04,acc2,6,5);}} // Antennen-Ohren
  if(id==='magierin'){for(let st4=0;st4<6;st4++)g.sphere(chain(head,T(-.15+st4*.06,.5+st4*.07,.16-st4*.02)),.028,st4%2?C('#ffd400'):acc,6,5);}
  if(id==='samurai'){g.box(chain(head,T(.08,.56,-.06),RZ(.8)),.04,.24,.03,acc);
    g.box(chain(head,T(.14,.5,-.06),RZ(1.1)),.035,.2,.03,acc2);} // Topknot-Band
  if(id==='wikingerin'){for(const sd of [1,-1]){g.cone(chain(head,T(sd*.26,.46,0),RZ(sd*-1.1)),.055,.3,C('#f4efe6'));
    g.cone(chain(head,T(sd*.38,.56,0),RZ(sd*-.5)),.04,.18,C('#f4efe6'));}} // Horn-Helm
  if(id==='detektiv'){g.box(chain(head,T(0,.27,.23)),.32,.025,.02,C('#101018'));
    for(const sd of [1,-1])g.torus(chain(head,T(sd*.085,.27,.24)),.055,.012,C('#101018'));} // Brille
  if(id==='rennfahrerin'){for(let rs=0;rs<3;rs++)g.box(chain(head,T(-.08+rs*.08,.54,.1)),.05,.06,.24,rs===1?acc2:C('#ffffff'));}
  if(id==='cyberpunk'){for(let mh=0;mh<6;mh++)animeSpike(chain(head,T(0,.56,-.16+mh*.065),RX(-.3+mh*.1)),.26,mh%2?acc:acc2);}
  if(seated){ // Mori: Stuhl + Schreibtisch/PC als echte 3D-Assets
    const chair=C('#23232b'),chairAcc=C('#ff7a00'),deskC=C('#3a3f47');
    g.box(chain(root,T(0,.92,-.3),RX(-.1)),.62,.95,.13,chair);
    g.box(chain(root,T(-.34,.92,-.3)),.1,.8,.16,chairAcc);g.box(chain(root,T(.34,.92,-.3)),.1,.8,.16,chairAcc);
    g.box(chain(root,T(0,.5,-.05)),.62,.11,.58,chair);
    g.cyl(chain(root,T(0,.24,-.08)),.05,.05,.45,steel,8);
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;
      g.box(chain(root,T(Math.cos(a)*.24,.06,Math.sin(a)*.24-.08),RY(-a)),.34,.05,.07,chair);
      g.sphere(chain(root,T(Math.cos(a)*.4,.045,Math.sin(a)*.4-.08)),.055,chair,7,5);}
    g.box(chain(root,T(0,.78,.52)),1.15,.07,.55,deskC);
    for(const sx of [1,-1])g.box(chain(root,T(sx*.5,.38,.68)),.07,.76,.07,deskC);
    g.box(chain(root,T(-.3,1.04,.68)),.58,.4,.05,C('#14141c'));
    g.box(chain(root,T(-.3,1.04,.65)),.51,.33,.02,C('#123a4a'));
    g.box(chain(root,T(-.3,.84,.68)),.09,.16,.05,deskC);
    g.box(chain(root,T(-.05,.83,.42)),.52,.035,.19,C('#1c1c24')); // Tastatur
    for(let i=0;i<5;i++)g.box(chain(root,T(-.44+(i%2)*.08,1.18-i*.07,.672)),.34-(i%3)*.07,.028,.012,[C('#00e5ff'),C('#39ff88'),C('#ffcf00'),C('#ff4fd8'),C('#ffffff')][i]); // Codezeilen
    for(let r=0;r<3;r++)for(let c3=0;c3<8;c3++)g.box(chain(root,T(-.26+c3*.06,.855,.37+r*.05)),.045,.018,.035,(r+c3)%5===0?C('#ff6a00'):C('#3a3f47')); // Tasten
    g.sphere(chain(root,T(.38,.84,.42),S(1,.55,1.35)),.075,C('#1c1c24'),8,6); // Maus
    g.box(chain(root,T(.38,.865,.42)),.02,.012,.12,C('#22e6ff'));
    g.cyl(chain(root,T(.5,.88,.62)),.055,.045,.11,C('#f2f2f2'),8); // Kaffee
  }
  return voxelizeGeometry(g.v); // V39 echte schmale Voxel mit Tiefe
}
export const MODEL3D_TRIANGLES = id => buildCharacter(id).length/27;

// V62 Foto-Fokus: echter Mittelpunkt der Figur (Idle-Geometrie-Grenzen,
// stabil fuer alle Posen, damit die Figur beim Animieren nicht schwimmt).
// Vorher zielte die Kamera fest auf y=.92, der Mittelpunkt liegt aber bei
// y~1.0-1.34 -> FOV verschoben, Kopf abgeschnitten, Figur nicht im Fokus.
export function geometryBounds(data){
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<data.length;i+=9)for(let j=0;j<3;j++){
    const v=data[i+j]; if(v<min[j])min[j]=v; if(v>max[j])max[j]=v;
  }
  return {min,max,
    center:min.map((v,j)=>(v+max[j])/2),
    size:max.map((v,j)=>v-min[j])};
}
const photoFocusCache=new Map();
export function characterPhotoFocus(id){
  if(!photoFocusCache.has(id))
    photoFocusCache.set(id,geometryBounds(buildCharacter(id,{anim:'idle'},0)));
  return photoFocusCache.get(id);
}
export const PHOTO_FOCUS_V62={centeredOnFigureMidpoint:true,twoFingerPanXY:true,panLimit:2.2};
// V64 Foto-Steuerung (Leon): 1 Finger bewegt sich durch den Raum
// (X/Y), 2 Finger bewegen die Kamera wie um eine Kugel (Yaw/Pitch,
// Twist der beiden Finger = Roll, also alle Achsen), Pinch-Abstand
// bleibt Zoom rein/raus. Wechsel 1<->2 Finger ohne Sprung, damit man
// erst den 3D-Winkel einstellen und dann angenehm weiterfahren kann.
export const PHOTO_CONTROL_V64={oneFinger:'move-xy',twoFinger:'orbit-sphere-all-axes',
  pinch:'zoom',twist:'roll',seamlessFingerSwitch:true};
export function photoOrbitDelta(dx,dy,twist=0){
  return {yaw:dx*.011,pitch:dy*.009,roll:twist};
}
// V67 (Leon): Foto-Orbit im Spiel exakt wie im Hauptmenue-Foto:
// Kamera wie um eine Kugel um den Character (Figuren-Mittelpunkt),
// nicht die Welt scheren. Yaw/Pitch/Roll drehen das Modell selbst.
export const PHOTO_ORBIT_V67={aroundCharacter:true,sameAsMenuPhoto:true,
  center:'figure-midpoint',worldShear:false,
  camera:'sphere-surface-only',target:'character-or-aimed-point',
  pinch:'sphere-radius'};
export function photoSphereCamera(yaw=0,pitch=0,dist=5.9,target=[0,0,0]){
  const p=Math.max(-1.35,Math.min(1.35,pitch));
  const r=Math.max(.1,dist), cp=Math.cos(p);
  return {target:[...target],radius:r,yaw,pitch:p,
    position:[target[0]+r*cp*Math.sin(yaw),
      target[1]+r*Math.sin(p),target[2]+r*cp*Math.cos(yaw)]};
}
export function photoItemOrbit(orbit,flip=false){
  if(!orbit) return null;
  return {yaw:(orbit.yaw||0)*(flip?-1:1),pitch:orbit.pitch||0,
    roll:orbit.roll||0,centered:true};
}
export function photoTwistDelta(prevAngle,angle){
  let d=angle-prevAngle;
  while(d>Math.PI)d-=Math.PI*2;
  while(d<-Math.PI)d+=Math.PI*2;
  return d;
}
// Zwei-Finger-Ziehen -> Figur auf X/Y bewegen: Welt-Einheiten pro
// Bildschirm-Pixel aus FOV/Distanz, damit die Figur dem Finger folgt.
export function photoPanDelta(dx,dy,dist,fovDeg,canvasClientH){
  const visibleH=2*Math.max(.1,dist)*Math.tan(Math.max(5,fovDeg)*Math.PI/360);
  const perPx=visibleH/Math.max(1,canvasClientH||640);
  return [dx*perPx,-dy*perPx];
}


// V41 Pose-Cache: periodische Animationen (Idle/Lauf/Klettern/Schwimmen/
// Sieg) werden als Zyklus gecacht und wiederverwendet statt bei 24fps
// endlos neu gebaut zu werden. Statische Posen = 1 Geometrie.
export const POSE_CYCLES={idle:{period:Math.PI*2/2.4,frames:16},
  run:{period:Math.PI*2/11,frames:10},walk:{period:Math.PI*2/8,frames:12},
  climb:{period:Math.PI*2/6,frames:12},swim:{period:Math.PI*2/5,frames:12},
  win:{period:Math.PI/5,frames:12}};
export function poseCacheKey(id,state={},t=0){
  const anim=state.anim||'idle', form=state.form||0;
  const lean=Math.round((state.lean||0)/.08);
  const cyc=POSE_CYCLES[anim];
  if(cyc){const f=Math.floor((((t%cyc.period)+cyc.period)%cyc.period/cyc.period*cyc.frames)+1e-6)%cyc.frames;
    return {key:`${id}|${anim}|${f}|${form}|${lean}`,t:f/cyc.frames*cyc.period};}
  if(anim.startsWith('quick')||anim.startsWith('heavy')||anim==='dodge'){
    const ph=Math.round((state.phase||0)*12); // V52 weniger Geometrie-Neubauten = weniger Lag
    return {key:`${id}|${anim}|p${ph}|${form}|${lean}`,t:0};}
  return {key:`${id}|${anim}|s|${form}|${lean}`,t:0};
}
export const PERF_V41={poseCache:'periodic-cycles',vbo:'persistent-per-geometry',
  preserveDrawingBufferGame:false,cacheByteCap:64*1024*1024};

// --- WebGL-Renderer ---
const VS=`attribute vec3 p;attribute vec3 n;attribute vec3 c;
uniform mat4 mvp;uniform mat4 model;varying vec3 vN;varying vec3 vC;varying vec3 vP;
void main(){vN=mat3(model)*n;vC=c;vP=p;gl_Position=mvp*vec4(p,1.);}`;
const FS=`precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vP;
uniform float alpha;uniform vec3 tint;
// V39 echte Voxel + raeumliche Tiefe: Seiten/Ruecken dunkler, Front heller,
// keine Blockschatten, Details durch Kontrast/Rim/AO hervorgehoben.
void main(){vec3 N=normalize(vN);vec3 V=vec3(0.,0.,1.);
vec3 L=normalize(vec3(-.55,.85,.65));
float ndl=max(dot(N,L),0.);
float wrap=clamp((dot(N,L)+.35)/1.35,0.,1.);
float fill=clamp(dot(N,normalize(vec3(.7,.2,.5)))*.5+.5,0.,1.);
vec3 H=normalize(L+V);
float spec=pow(max(dot(N,H),0.),42.)*.16; // matt, weniger glossy
float fres=pow(1.-max(dot(N,V),0.),3.);
float ao=.78+.22*clamp(N.y*.5+.5,0.,1.);
vec3 shadowTint=mix(vC,vec3(.30,.34,.58),.22);
vec3 col=mix(shadowTint,vC*1.08,wrap)*(.55+.62*wrap);
col+=fill*vec3(.07,.09,.13);
col+=spec*vec3(1.,.97,.92);
col+=fres*vec3(.55,.75,1.)*.22; // dezente Aura-/Rim-Kante
col*=ao*(.72+.28*clamp(N.z*.5+.5,0.,1.)); col*=1.-abs(N.x)*.16; // V39 Tiefen-Shading
float lum=dot(col,vec3(.299,.587,.114));
col=mix(vec3(lum),col,1.32); col=floor(col*24.+.5)/24.; // Voxel-Farbstufen, lebendig
gl_FragColor=vec4(col*tint,alpha);}`;

export function createModel3DRenderer(canvas,opts={}){
  let gl=null;
  try{ gl=canvas.getContext('webgl',{alpha:true,antialias:!!opts.photo,preserveDrawingBuffer:!!opts.photo})||canvas.getContext('experimental-webgl'); }catch(e){} // V41 preserve/MSAA nur Foto
  if(!gl) return null;
  const sh=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;};
  const prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const loc={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),c:gl.getAttribLocation(prog,'c'),
    mvp:gl.getUniformLocation(prog,'mvp'),model:gl.getUniformLocation(prog,'model'),
    alpha:gl.getUniformLocation(prog,'alpha'),tint:gl.getUniformLocation(prog,'tint')};
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  // V41: LRU-Cache mit Byte-Deckel + persistentes VBO je Geometrie.
  // Vorher: bufferData mit ~360KB je Figur und Frame neu hochgeladen.
  const geoCache=new Map(); let cacheBytes=0;
  function ensureEntry(id,state,t){
    const pk=poseCacheKey(id,state,t);
    let entry=geoCache.get(pk.key);
    if(entry){geoCache.delete(pk.key);geoCache.set(pk.key,entry);return entry;} // LRU touch
    const data=buildCharacter(id,{...state,lean:Math.round((state.lean||0)/.08)*.08},pk.t);
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    entry={buf,count:data.length/9,bytes:data.byteLength};
    geoCache.set(pk.key,entry); cacheBytes+=entry.bytes;
    while(cacheBytes>PERF_V41.cacheByteCap&&geoCache.size>1){
      const oldest=geoCache.keys().next().value,old=geoCache.get(oldest);
      geoCache.delete(oldest);cacheBytes-=old.bytes;gl.deleteBuffer(old.buf);}
    return entry;
  }
  // V41 Prewarm: Pose-Zyklen der Match-Charaktere in Leerlauf-Zeit
  // vorbauen (Menue/Countdown), damit Gameplay nicht ruckelt.
  const warmQueue=[]; let warmScheduled=false;
  function prewarm(ids){
    for(const id of [...new Set(ids)]){
      for(const anim of ['idle','run','climb','swim','win']){
        const cyc=POSE_CYCLES[anim];
        for(let f=0;f<cyc.frames;f++)warmQueue.push([id,{anim},f/cyc.frames*cyc.period]);
      }
      for(const anim of ['jump','fall','crouch','shield','hit','ko','charge'])
        warmQueue.push([id,{anim},0]);
      for(const anim of ['quick','quickUp','quickDown','quickBack','heavy','heavyUp','heavyDown','heavySide','heavyNeutral','dodge'])
        for(let ph=0;ph<=12;ph+=2)warmQueue.push([id,{anim,phase:ph/12},0]);
    }
    if(warmScheduled||!warmQueue.length)return; warmScheduled=true;
    const step=()=>{ const job=warmQueue.shift();
      if(job){try{ensureEntry(job[0],job[1],job[2]);}catch(e){}}
      if(warmQueue.length){
        if(typeof requestIdleCallback==='function')requestIdleCallback(step,{timeout:120});
        else setTimeout(step,16);
      }else warmScheduled=false;
    };
    if(typeof requestIdleCallback==='function')requestIdleCallback(step,{timeout:120});
    else setTimeout(step,16);
  }
  function drawModel(id,state,t,model,viewProj,alpha=1,tint=[1,1,1]){
    const entry=ensureEntry(id,state,t);
    const data={length:entry.count*9};
    gl.bindBuffer(gl.ARRAY_BUFFER,entry.buf);
    const stride=9*4;
    gl.enableVertexAttribArray(loc.p);gl.vertexAttribPointer(loc.p,3,gl.FLOAT,false,stride,0);
    gl.enableVertexAttribArray(loc.n);gl.vertexAttribPointer(loc.n,3,gl.FLOAT,false,stride,12);
    gl.enableVertexAttribArray(loc.c);gl.vertexAttribPointer(loc.c,3,gl.FLOAT,false,stride,24);
    gl.uniformMatrix4fv(loc.model,false,colMajor(model));
    gl.uniformMatrix4fv(loc.mvp,false,colMajor(mul(viewProj,model)));
    if(alpha>=.99){gl.disable(gl.BLEND);gl.depthMask(true);}else{gl.enable(gl.BLEND);gl.depthMask(false);} gl.uniform1f(loc.alpha,alpha);gl.uniform3fv(loc.tint,tint);
    gl.drawArrays(gl.TRIANGLES,0,data.length/9);
    return data.length/27;
  }
  return {
    gl, canvas, prewarm,
    cacheStats:()=>({entries:geoCache.size,bytes:cacheBytes,queued:warmQueue.length}),
    // items: {id,x,y,h,flip,rot,state,t,alpha,tint,clip:[x,y,w,h]}
    draw(items,W,H){
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
      gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const proj=perspective(SMASH_CAMERA.fovDeg*Math.PI/180,W/H,.1,100);
      let tris=0;
      for(const it of items){
        if(it.clip){gl.enable(gl.SCISSOR_TEST);gl.scissor(it.clip[0],H-it.clip[1]-it.clip[3],it.clip[2],it.clip[3]);}
        else gl.disable(gl.SCISSOR_TEST);
        // Screen-px -> NDC-Anker: Modellhoehe ~2.05 Einheiten = it.h px
        const s=(it.h/H)*2/2.05*3.2; // Distanz 3.2, FOV-kalibriert unten
        const dist=3.2, worldH=2*dist*Math.tan(SMASH_CAMERA.fovDeg*Math.PI/360);
        const scale=(it.h/H)*worldH/2.05;
        const nx=(it.x/W)*2-1, ny=1-(it.y/H)*2;
        const wx=nx*worldH*(W/H)/2, wy=ny*worldH/2;
        const yaw=(it.yaw??SMASH_CAMERA.yawDeg*Math.PI/180)*(it.flip?-1:1);
        const orb=photoItemOrbit(it.orbit,it.flip); // V67 Kugel um Character
        let model;
        if(orb){
          const c=characterPhotoFocus(it.id).center;
          model=chain(T(wx,wy+scale*c[1],-dist),RZ((it.rot||0)+orb.roll),
            RX(orb.pitch-SMASH_CAMERA.pitchDeg*Math.PI/180),RY(yaw+orb.yaw),
            S(scale,scale,scale),T(-c[0],-c[1],-c[2]));
        } else model=chain(T(wx,wy,-dist),RZ(it.rot||0),RX(-SMASH_CAMERA.pitchDeg*Math.PI/180),
          RY(yaw),S(scale,scale,scale),T(0,-.02,0));
        tris+=drawModel(it.id,it.state||{},it.t||0,model,proj,it.alpha??1,it.tint||[1,1,1]);
      }
      gl.disable(gl.SCISSOR_TEST);
      return tris;
    },
    // Foto-Modus: freies Orbit um ein Modell
    drawPhoto(id,state,t,opts={}){
      const W=canvas.width,H=canvas.height;
      gl.viewport(0,0,W,H);
      const bg=opts.bg||null; // V22: ohne Hintergrund (transparent), ohne Plattform, ohne Schatten
      if(bg)gl.clearColor(bg[0],bg[1],bg[2],1);else gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const fov=(opts.fov||30)*Math.PI/180, dist=opts.dist||5.9;
      const proj=perspective(fov,W/H,.1,100);
      // V62: Orbit um den echten Figuren-Mittelpunkt; panX/panY verschieben
      // die Figur auf der X-/Y-Achse (Zwei-Finger-Ziehen).
      const c=characterPhotoFocus(id).center;
      const model=chain(T(opts.panX||0,opts.panY||0,-dist),RZ(opts.roll||0),
        RX(opts.pitch||0),RY(opts.yaw||0),T(-c[0],-c[1],-c[2]));
      return drawModel(id,state,t,model,proj,1,[1,1,1]);
    }
  };
}
export function webglAvailable(){
  try{const c=document.createElement('canvas');return !!(c.getContext('webgl')||c.getContext('experimental-webgl'));}catch(e){return false;}
}
