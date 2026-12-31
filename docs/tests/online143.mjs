import fs from 'node:fs'; import assert from 'node:assert';
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
assert.match(art,/ASSET_VERSION='online-196'/);
const m=await import('../src/art.js');
for(const id of ['magierin','wikingerin']){
  assert.equal(m.CHAR_FRAME_BOX[id].length,m.atlasFor(id).frames,id);
  assert.equal(m.CHAR_STATE_BOX[id].length,39,id);
  for(const [w,h,cx,gap] of m.CHAR_FRAME_BOX[id]){
    assert.ok(w>10&&w<=112&&h>15&&h<=112,`${id} ${w}x${h}`);
    assert.ok(Math.abs(cx)<=8&&gap>=0&&gap<=20,`${id} cx${cx} gap${gap}`);
  }
}
// Magierin Zwischenposen: keine identischen Nachbar-Frames in Kern-Sequenzen
for(const st of ['idle','run','sprint','ftilt','uppercut','neutralkick','slide']){
  const seq=m.seqForState('magierin',st);
  const keys=seq.map(String);
  assert.ok(new Set(keys).size>=Math.min(4,seq.length),`${st} ${keys}`);
}
// Wikingerin Schwachposen ersetzt: Slide flach/breit, Victory aufrecht, Duck niedrig
const slide=m.CHAR_FRAME_BOX.wikingerin[59]; assert.ok(slide[0]>65&&slide[1]>75,`slide recovery kneel online-168 ${slide}`);
const vic=m.CHAR_FRAME_BOX.wikingerin[90]; assert.ok(vic[1]>85,`victory ${vic}`);
const duck=m.CHAR_FRAME_BOX.wikingerin[73]; assert.ok(duck[1]<100,`duck ${duck}`);
console.log('online143 ok');
