// V67 (Leon): Foto-Orbit im Spiel wie im Menue um den Character,
// Kamera nur auf Kugeloberflaeche um Character/anvisierten Punkt;
// Menues fuer Horizontale (Querformat) angepasst.
import { readFileSync } from 'node:fs';
import { PHOTO_ORBIT_V67, photoItemOrbit, photoSphereCamera,
  characterPhotoFocus } from '../src/model3d.js';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
t(html.includes('V67')&&sw.includes('sprite-n-run-v67'),'Version V67 + Cache');
t(PHOTO_ORBIT_V67.aroundCharacter&&PHOTO_ORBIT_V67.sameAsMenuPhoto,'Orbit um Character wie Menue');
t(PHOTO_ORBIT_V67.camera==='sphere-surface-only','Kamera nur Kugeloberflaeche');
t(PHOTO_ORBIT_V67.target==='character-or-aimed-point','Ziel Character/anvisierter Punkt');
t(!PHOTO_ORBIT_V67.worldShear,'keine Welt-Scherung');
// Kamera bleibt exakt auf Kugeloberflaeche um Ziel, jeder Winkel.
for(const [yaw,pitch,dist] of [[0,0,5.9],[.42,.16,5.9],[2.1,-1,3],[-3,1.35,9],[1,9,4]]){
  const cam=photoSphereCamera(yaw,pitch,dist,[10,20,30]);
  const d=Math.hypot(cam.position[0]-10,cam.position[1]-20,cam.position[2]-30);
  t(Math.abs(d-cam.radius)<1e-9,'Kugelradius exakt '+yaw+'/'+pitch);
  t(cam.pitch>=-1.35&&cam.pitch<=1.35,'Pitch begrenzt (Pole)');
}
const orb=photoItemOrbit({yaw:.5,pitch:.2,roll:.1},false);
t(orb.yaw===.5&&orb.pitch===.2&&orb.roll===.1&&orb.centered,'Item-Orbit zentriert');
t(photoItemOrbit({yaw:.5},true).yaw===-.5,'Flip spiegelt Yaw');
t(photoItemOrbit(null)===null,'kein Orbit ausserhalb Foto');
for(const id of ['leon','mori','eduard','astronaut']){
  const c=characterPhotoFocus(id).center;
  t(c.every(Number.isFinite)&&c[1]>0.5&&c[1]<1.6,'Mittelpunkt '+id);
}
t(render.includes('orbit: photoCam ?'),'Ingame-Foto gibt Orbit ans Modell');
t(!render.includes('Perspektiv-Scherung'),'Welt-Scherung entfernt');
t(main.includes('Kugeloberfläche um deinen Character'),'Hinweis Ingame Kugeloberflaeche');
t(html.includes('Kugeloberfläche um den Character'),'Hinweis Menue Kugeloberflaeche');
// Horizontale: Querformat-Block fuer alle Menues.
t(css.includes('@media (orientation:landscape) and (max-height:560px)'),'Querformat-Block');
t(css.includes('.fly-item,.cat-bar{width:100%'),'Balken bleiben im Bild');
t(css.includes('.screen{width:min(1040px,100%)'),'Screens nutzen Breite/Hoehe');
t(css.includes('.menu-backdrop-chars img{max-height:15vmin}'),'Backdrop kompakt');
t(css.includes('.photo-stage{width:min(100%,calc(52dvh*1.5))'),'Foto-Anzeige passt in Hoehe');
t(css.includes('.char-cards{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))'),'Char-Grid quer');
t(css.includes('.map-grid{grid-template-columns:repeat(auto-fill,minmax(118px,1fr))'),'Map-Grid quer');
console.log('v67',ok,'ok');
