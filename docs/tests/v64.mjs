// V64 Foto-Steuerung (Leon): 1 Finger durch den Raum X/Y, 2 Finger
// Kamera wie um eine Kugel (alle Achsen), Pinch Zoom wie bisher,
// Wechsel 1<->2 Finger ohne Sprung (erst Winkel, dann weiterfahren).
import { readFileSync } from 'node:fs';
const m3 = await import('../src/model3d.js');
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
t(m3.PHOTO_CONTROL_V64.oneFinger==='move-xy','1 Finger X/Y');
t(m3.PHOTO_CONTROL_V64.twoFinger==='orbit-sphere-all-axes','2 Finger Orbit-Kugel alle Achsen');
t(m3.PHOTO_CONTROL_V64.pinch==='zoom'&&m3.PHOTO_CONTROL_V64.twist==='roll','Pinch Zoom, Twist Roll');
t(m3.PHOTO_CONTROL_V64.seamlessFingerSwitch,'Wechsel ohne Sprung');
{ const o=m3.photoOrbitDelta(100,50,.2);
  t(o.yaw>0&&o.pitch>0&&o.roll===.2,'Orbit Yaw/Pitch/Roll Richtung');
  const q=m3.photoOrbitDelta(-100,-50,-.2);
  t(q.yaw===-o.yaw&&q.pitch===-o.pitch&&q.roll===-.2,'Orbit symmetrisch');
  t(Math.abs(m3.photoTwistDelta(3.0,-3.0)-(Math.PI*2-6))<1e-9,'Twist Wrap ueber Pi');
  t(Math.abs(m3.photoTwistDelta(.5,.8)-.3)<1e-9,'Twist normal');
  const [px,py]=m3.photoPanDelta(80,-40,5.9,30,640);
  t(px>0&&py>0,'1 Finger X/Y folgt Finger'); }
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
// Hauptmenue: 2 Finger Orbit+Twist+Pinch, 1 Finger Pan
t(main.includes('photoState.yaw += o.yaw')&&main.includes('photoState.roll += o.roll'),'Hauptmenue Orbit Yaw/Roll');
t(main.includes('photoState.panX += px; photoState.panY += py'),'Hauptmenue 1 Finger X/Y');
t(!main.includes('photoPanDelta(centroid[0]-pinchCentroid[0]'),'Altes 2-Finger-Pan weg');
t(main.includes('photoState.dist * cv._pinch / d'),'Pinch Zoom wie bisher Hauptmenue');
// Ingame: 2 Finger Orbit, 1 Finger X/Y, Pinch Zoom
t(main.includes('gamePhoto.yaw += o.yaw')&&main.includes('gamePhoto.roll += o.roll'),'Ingame Orbit Yaw/Roll');
t(main.includes('gamePhoto.zoom * d / pinch'),'Pinch Zoom wie bisher Ingame');
t(main.includes('gamePhoto.yaw = 0; gamePhoto.pitch = 0; gamePhoto.roll = 0'),'Ingame Winkel Reset bei Start');
t(render.includes('PHOTO_ORBIT_V64')&&render.includes('c.rotate(roll)'),'Render Orbit-Transform');
t(html.includes('1 Finger: durch den Raum X/Y bewegen'),'Hinweis Hauptmenue');
t(html.includes('2 Finger: Kamera um die Kugel drehen'),'Hinweis Kugel');
t(html.includes('V64')&&sw.includes('sprite-n-run-v64'),'Version V64 + Cache');
console.log('v64',ok,'ok');
