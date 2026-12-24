// V56 Menue-Fix (Leon): Punkte oeffnen beim ersten Antippen, nicht erst
// beim zweiten. Ursachen: emuliertes mouseenter verschob den Punkt
// unter dem Finger (Click verloren) + Tap-Shield schluckte 260 ms.
import { readFileSync } from 'node:fs';
let ok=0; const t=(c,m)=>{if(!c)throw new Error(m);ok++;};
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
t(main.includes("el.addEventListener('pointerenter'")&&
  main.includes("e.pointerType !== 'mouse'"),'Hover-Fokus nur echte Maus, kein Touch-mouseenter');
t(!main.includes("addEventListener('mouseenter'"),'kein mouseenter mehr in Menues');
const shield=main.slice(main.indexOf('function armTapShield()'),
  main.indexOf('function showScreen'));
t(shield.includes('return;')&&shield.indexOf('return;')<shield.indexOf('tapShieldUntil ='),
  'Tap-Shield deaktiviert, erster Tap oeffnet');
t(html.includes('V56')&&sw.includes('sprite-n-run-v56'),'Version V56 + Cache');
console.log('v56',ok,'ok');
