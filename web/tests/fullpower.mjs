import assert from 'node:assert';import fs from 'node:fs';
import {FULLPOWER_SPEC,LEON_MOVE_AUDIT,CHAR_IDS,CHAR_ATLAS,atlasFor,decoKind,landscapePlan,WEATHER_BY_KIND,NO_CELESTIAL_KINDS,PHOTO_BG_KINDS} from '../src/art.js';
import {planSfxQueue,bellGainFor,SFX_EXTRA_SPEC} from '../src/music.js';
assert.equal(FULLPOWER_SPEC.allCharacters,19);assert.equal(CHAR_IDS.length,19);
assert.ok(Object.keys(LEON_MOVE_AUDIT).length>=16); // Audit A: tote Moves entferntassert.ok(FULLPOWER_SPEC.parallaxMax<0.5);
assert.equal(FULLPOWER_SPEC.version,'online-123');
assert.equal(FULLPOWER_SPEC.atlasCharacters,19);
assert.equal(CHAR_ATLAS.transformAtlas,false); // ehrlich: 19 generierte Posen, 0 Transform (generiert, kein Rig/Mesh)
assert.equal(FULLPOWER_SPEC.generatedPoseAtlases,19);
assert.equal(FULLPOWER_SPEC.transformAtlases,0);
assert.deepEqual([...CHAR_ATLAS.generatedPoses],[...CHAR_IDS]);
assert.equal(CHAR_ATLAS.generatedPoseAtlases,19);assert.equal(CHAR_ATLAS.transformAtlases,0);
for(const id of CHAR_IDS) assert.equal(atlasFor(id).kind,
  CHAR_ATLAS.generatedPoses.includes(id)?'generated-poses':'transform',id+' Atlas-Art');
for(const id of CHAR_IDS){const a=atlasFor(id);
  const f=fs.readFileSync(new URL('../'+a.src,import.meta.url));
  assert.ok(f.length>200000,id+' Atlas vorhanden');
  assert.equal(f.toString('ascii',0,4),'RIFF',id+' webp');
  // docs=web byte-identisch
  const other=new URL('../../web/'+a.src,import.meta.url);
  if(fs.existsSync(other)) assert.ok(f.equals(fs.readFileSync(other)),id+' Atlas docs=web');}
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
assert.ok(art.includes('atlasImg(d.id)'),'Draw nutzt Atlas fuer alle 19 statt Band-Slicing');
assert.equal(decoKind('underground'),'underground');
assert.ok(landscapePlan('underground').open.includes('kein Himmel'));
assert.equal(WEATHER_BY_KIND.underground.clouds,0);
assert.ok(NO_CELESTIAL_KINDS.includes('underground'));
assert.ok(PHOTO_BG_KINDS.includes('underground'));
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
assert.ok(sw.includes('assets/bg/underground.webp'),'sw precache underground');
assert.ok(sw.includes('assets/chars/mori-atlas.webp'),'sw precache Atlanten');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
assert.ok(basic.includes('planSfxQueue(queued'),'Mixer-Plan verdrahtet');
assert.ok(basic.includes('createSfxMixer({ audioContext: bellCtx })'),'Mixer teilt bellCtx');
assert.ok(basic.includes('playBell(state.soundVolume'),'Glocke an soundVolume');
assert.ok(!planSfxQueue(['charge'],{soundVolume:.7}).length,'charge-Beep weg');
assert.equal(bellGainFor(.1),.05);
for(const k of ['shieldhold','shieldshrink','grabhold','grabstruggle','hurthead','ladderslide','ballroll'])
  assert.ok(SFX_EXTRA_SPEC[k]&&basic.includes(k),'SFX_EXTRA Ausloeser '+k);
assert.ok(basic.includes("'throw' + throwDir"),'SFX_EXTRA Richtungs-Wuerfe');
console.log('fullpower ok');
