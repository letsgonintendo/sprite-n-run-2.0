// Switch-2-GameCube-Controller (Leon): Erkennung, Layout, Mapping,
// ehrliche iPhone-Bluetooth-Grenze, USB-C-PC-Weg, kein Fake-Pairing.
import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const css=fs.readFileSync(root+'styles.css','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Erkennung: Name + Nintendo Vendor/Product 057e/2073, vor Switch
for(const frag of ["gamecube:{name:'Nintendo Switch 2 GameCube Controller'",
  'game ?cube','057e','2073',"'gamecube'","['gamecube','GameCube']"])
  ok(menus.includes(frag),'erkennung '+frag);
ok(menus.indexOf("return 'gamecube'")<menus.indexOf("return 'switch'"),
  'gamecube vor switch erkannt');
// Layout: grosses A Mitte, B links unten, X rechts, Y oben, C-Stick
for(const frag of ["0:'A (groß, Mitte)'","1:'B (links unten)'",
  "2:'X (rechts)'","3:'Y (oben)'","4:'ZL'","5:'Z'",
  "6:'L (analog)'","7:'R (analog)'","11:'C-Stick'",
  'facePositions','data-controller-type="gamecube"'])
  ok(menus.includes(frag)||css.includes(frag),'layout '+frag);
// Mapping: A Sprung, X Schnell, B Spezial, Y Sprint, L/R Schild,
// Z/ZL Greifen, Start Pause, Menue A/B
ok(basic.includes('Sprung:[0]')&&basic.includes("Schnellangriff:[2,'rstickLeft'")&&
   basic.includes("Spezialangriff:[1,'rstickLeft'")&&basic.includes('Sprint:[3]')&&
   basic.includes('Schild:[6,7]')&&basic.includes('Greifen:[4,5]')&&
   basic.includes('Pause:[9]'),'gamecube defaults');
ok(menus.includes('A Sprung · X ⚔ Schnell · B ✦ Spezial'),
  'gamecube mapping text');
ok(basic.includes('(pad?.buttons?.[b]?.value||0)>0.35'),
  'analoge L/R trigger zaehlen');
// Ehrliche Hilfe: nur Switch 2, iPhone Bluetooth nicht erzwingbar,
// USB-C PC + Steam Input, kein Fake-Pairing
for(const frag of ['nur mit Switch 2 kompatibel',
  'Bluetooth ans iPhone kann eine Webseite nicht',
  'keinen Fake-Pairing-Knopf','WebHID: GameCube per USB-C öffnen',
  'Steam Input','als GameCube erkannt','0 Reports'])
  ok(html.includes(frag)||menus.includes(frag),'hilfe '+frag);
ok(html.includes('online-88'),'cache online-88');
console.log(`gamecube-controller ${n} ok`);
