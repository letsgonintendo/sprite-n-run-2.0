import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path';
let n=0; const ok=(c,m)=>{n++; if(!c) throw new Error(m)};
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../..');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
// docs/web Drift (online-130)
for(const f of fs.readdirSync(path.join(root,'docs/src')).filter(f=>f.endsWith('.js')))
  ok(hash(path.join(root,'docs/src',f))===hash(path.join(root,'web/src',f)),'drift src/'+f);
for(const f of ['index.html','sw.js'])
  ok(hash(path.join(root,'docs',f))===hash(path.join(root,'web',f)),'drift '+f);
const basic=fs.readFileSync(path.join(root,'docs/src/basic.js'),'utf8');
ok(basic.includes("k.startsWith('_bot')"),'voller bot snapshot');
ok(basic.includes('oscillating'),'oszillation');
ok(basic.includes('farPenalty'),'waypoint fernziel');
const maps=fs.readFileSync(path.join(root,'docs/src/maps.js'),'utf8');
ok(maps.includes('m._expanded'),'expandMap idempotent');
console.log('online129-bot-drift',n,'ok');
