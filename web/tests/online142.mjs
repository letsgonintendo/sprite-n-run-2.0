import fs from 'node:fs'; import assert from 'node:assert';
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
assert.match(art,/ASSET_VERSION='online-202'/);
const m=await import('../src/art.js');
// Restposen: Leon Slide/Drink neu, Magierin ohne Schleier-Atlas, Wikingerin maskiert
for(const id of ['leon','magierin','wikingerin']){
  assert.equal(m.CHAR_FRAME_BOX[id].length,m.atlasFor(id).frames,id);
  for(const [w,h,cx,gap] of m.CHAR_FRAME_BOX[id]){
    assert.ok(w>10&&w<=112&&h>15&&h<=112,`${id} ${w}x${h}`);
    assert.ok(Math.abs(cx)<=12&&gap>=0&&gap<=20,`${id} cx${cx} gap${gap}`);
  }
}
// Leon Neutralkick nutzt keine Slide-Liegepose mehr
assert.deepEqual([...m.seqForState('leon','neutralkick')],[48,48,48,49,49,113,113,113,113,50,50,51,51,51,53,0]); // online-202 Zwischenbilder 16 Schritte
assert.equal(m.seqForState('leon','slide').length,16);assert.deepEqual([0,3,5,8,11,13].map(i=>m.seqForState('leon','slide')[i]),[54,55,56,57,58,59]); // online-202
assert.equal(m.seqForState('leon','drink').length,16);assert.deepEqual([0,5,11].map(i=>m.seqForState('leon','drink')[i]),[93,94,95]); // online-202
// Magierin Sequenzen zeigen auf neue Posen-Indizes
assert.equal(m.seqForState('magierin','run').length,32); // online-202
assert.equal(m.seqForState('magierin','grab').length,16);assert.deepEqual([0,3,5,8,11,13].map(i=>m.seqForState('magierin','grab')[i]),[66,67,115,69,70,71]); // online-202
// Slide-Box breit/flach (liegend), Drink aufrecht
const slide=m.CHAR_FRAME_BOX.leon[55]; assert.ok(slide[0]>65&&slide[1]<55,`slide ${slide}`);
const drink=m.CHAR_FRAME_BOX.leon[94]; assert.ok(drink[1]>95,`drink ${drink}`);
console.log('online142 ok');
