import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const html=fs.readFileSync(root+'index.html','utf8');
const sw=fs.readFileSync(root+'sw.js','utf8');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Gelockte Inputs (Leon): Pause/Richtung/Sprint duerfen nicht haengen.
// Ursache war: Pause/Menue versteckt Touch-Ebene bei gehaltenem
// Finger -> pointerup kam nie am Button/Pad an, Zustand blieb an.
ok(basic.includes('function clearInputs()'),'clearInputs vorhanden');
ok(basic.includes('keys.clear()'),'Tasten werden geleert');
ok(basic.includes('touch.left = touch.right = touch.up = touch.down = touch.jump = touch.attack = touch.special = touch.shield = touch.grab = touch.pound = false'),
   'Richtung/Ducken/Sprung/Schnell/Spezial/Schild/Greifen losgelassen');
ok(basic.includes('touch.sprintPulse = false'),'Sprint-Puls verworfen');
ok(basic.includes('touchPointers.clear()')&&basic.includes('resetPad()'),
   'Touch-Pointer + Pad zurueckgesetzt');
// Pause/Resume/Start/Foto/Spielende setzen Inputs zurueck
ok(basic.includes('pause: () => { paused = true; clearInputs(); }'),'Pause loescht Inputs');
ok(basic.includes('clearInputs();\n      // Knoepfe'),'Resume loescht Inputs');
ok(basic.includes('prev = [0,1,2,3].map(i=>readRaw(i))'),
   'Resume uebernimmt gehaltene Knoepfe als prev (kein Feuern)');
ok((basic.match(/clearInputs\(\)/g)||[]).length>=7,
   'clearInputs an Pause/Resume/Start/Foto/Blur/Spielende');
// Loslassen global hoeren, auch wenn Button versteckt ist
ok(basic.includes("for (const type of ['pointerup', 'pointercancel'])")&&
   basic.includes('releaseTouchPointer(e.pointerId)'),
   'pointerup/cancel global');
ok(basic.includes('if (e.pointerId === padPointer) resetPad()'),
   'Pad-Loslassen global');
ok(basic.includes('touchPointers.set(e.pointerId, k)'),'Pointer je Button getrackt');
ok(basic.includes("![...touchPointers.values()].includes(k)"),
   'Multi-Touch: Aktion erst aus, wenn kein Finger sie haelt');
// Keine Spiel-Inputs aus Menue/Pause sammeln
ok(basic.includes('if (playingNow()) keys.add(e.code)'),'Tasten nur im Spiel');
ok(basic.includes('if (!playingNow()) return; // kein Sprint-Puls aus dem Menue'),
   'Sprint-Puls nur im Spiel');
// App-/Fensterwechsel ohne keyup
ok(basic.includes("addEventListener('blur', clearInputs)"),'Blur loescht Inputs');
ok(basic.includes('visibilitychange')&&basic.includes('document.hidden'),
   'Visibility loescht Inputs');
// Cache-Bust
ok(html.includes('bot-train-marek-bg-1')&&sw.includes('bot-train-marek-bg-1'),'Cache-Bust');
console.log(`input-lock tests ${n} ok`);
