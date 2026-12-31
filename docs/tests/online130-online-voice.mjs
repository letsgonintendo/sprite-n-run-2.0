import fs from 'node:fs';let n=0;const ok=(c,m)=>{n++;if(!c)throw new Error(m)};
const on=fs.readFileSync(new URL('../src/online.js',import.meta.url),'utf8');
ok(on.includes('SNAPSHOT_CHUNK_THRESHOLD = 8000'),'chunk threshold');
ok(on.includes('15000'),'envelope budget');
ok(on.includes('CF-Ergebnis behalten'),'directory cf');
const me=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(me.includes('Floor darf langsam steigen'),'noise floor');
ok(me.includes('voiceLastSeq'),'voice dedupe');
console.log('online130-online-voice',n,'ok');
