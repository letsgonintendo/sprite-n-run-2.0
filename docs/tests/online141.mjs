import fs from 'node:fs'; import assert from 'node:assert';
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
assert.match(art,/ASSET_VERSION='online-180'/);
assert.match(art,/atlas\.webp\?v=\$\{ASSET_VERSION\}/);
assert.match(art,/w!==atlasFor\(id\)\.cell\*8\|\|h!==atlasFor\(id\)\.cell\*atlasFor\(id\)\.rows/);
assert.match(art,/genau EIN Koerper/);
assert.doesNotMatch(art,/const _ri = !P\.miniVariant && renderImg/);
assert.match(sw,/assets-v6/);
assert.doesNotMatch(sw,/cache\.match\(e\.request, \{ ignoreSearch: true \}\)/);
// online-165: Portrait aus Atlas, keine Standbild-Textur
assert.match(art,/Portrait ANIMIERT/);
assert.match(art,/atlasFrameCanvas\(d\.id, 0\)/);
const m=await import('../src/art.js');
// alle 19: Frame-Boxen gemessen, kein Inhalt an Zellkante (Cut), Hoehen plausibel
for(const id of m.CHAR_IDS){
  assert.equal(m.CHAR_FRAME_BOX[id].length,m.atlasFor(id).frames,id);
  assert.equal(m.CHAR_STATE_BOX[id].length,39,id);
  for(const [w,h,cx,gap] of m.CHAR_FRAME_BOX[id]){
    assert.ok(w>10&&w<=112&&h>15&&h<=112,`${id} box ${w}x${h}`);
    assert.ok(Math.abs(cx)<=8,`${id} cx ${cx}`);
    assert.ok(gap>=0&&gap<=20,`${id} gap ${gap}`);
  }
  for(const st of m.CHAR_STATE_ORDER){
    const f=m.frameForState(id,st,1.3,0.5);
    assert.ok(f>=0&&f<m.atlasFor(id).frames,`${id} ${st} ${f}`);
  }
}
// Audit-Sequenzen: keine Idle-Frames im Lauf der Problemfaelle
assert.equal(m.seqForState('bollec','run').length,16);assert.deepEqual([0,3,5,8,11,13].map(i=>m.seqForState('bollec','run')[i]),[6,7,8,9,10,11]); // online-180
assert.equal(m.seqForState('cyberpunk','duck').length,16);assert.deepEqual([0,5,11].map(i=>m.seqForState('cyberpunk','duck')[i]),[72,73,74]); // online-180
assert.equal(m.seqForState('leon','sprint').length,16);assert.deepEqual([0,3,5,8,11,13].map(i=>m.seqForState('leon','sprint')[i]),[12,13,14,15,16,17]); // online-180
console.log('online141 ok');
