import assert from 'node:assert'; import fs from 'node:fs';
import { MUSIC_THEMES, MUSIC_GENRES, createMusicEngine } from '../src/music.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

// Jedes Thema hat Familie + Orchester-/Electro-Genre, keine 8-Bit-Genres.
for (const [id,t] of Object.entries(MUSIC_THEMES)) {
  ok(t.family && MUSIC_GENRES[id].family===t.family, id+' Familie');
  ok(!/8-Bit|Chiptune|Synthwave|Dojo|Banger/i.test(t.genre), id+' Genre neu: '+t.genre);
}
ok(MUSIC_THEMES.christmas.family==='christmas' && /Glocken/.test(MUSIC_THEMES.christmas.genre),'Weihnachten Glocken/Streicher/Chor');
ok(MUSIC_THEMES.cybercity.family==='cyber' && /Industrial Electro/.test(MUSIC_THEMES.cybercity.genre),'Cyberpunk Industrial Electro');
ok(MUSIC_THEMES.menu.family==='electroOrchestra','Intro Elektro-Orchester');
ok(MUSIC_THEMES.settings.family==='loungeOrchestra','Settings Orchester-Lounge');
ok(new Set(Object.values(MUSIC_THEMES).map(t=>t.family)).size>=10,'mind. 10 Arrangements');

// Fake-AudioContext: zaehlt Knoten, kein echter Sound.
function fakeCtx(stats){
  const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},
    exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
  const node=()=>({connect(){},disconnect(){}});
  return {
    currentTime:0, sampleRate:48000, state:'running', destination:node(),
    resume:async()=>{},
    createGain:()=>({gain:param(),connect(){},disconnect(){}}),
    createOscillator:()=>{stats.osc++;const o={type:'sine',frequency:param(),detune:param(),
      connect(){},disconnect(){},start(){stats.types[o.type]=(stats.types[o.type]||0)+1;},stop(){}};return o;},
    createBiquadFilter:()=>{stats.filters++;const f={type:'lowpass',frequency:param(),Q:param(),
      connect(){},disconnect(){}};stats.filterTypes.push(f);return f;},
    createWaveShaper:()=>{stats.shapers++;return {curve:null,connect(){},disconnect(){}};},
    createStereoPanner:()=>({pan:param(),connect(){},disconnect(){}}),
    createConvolver:()=>({buffer:null,connect(){},disconnect(){}}),
    createDelay:()=>({delayTime:param(),connect(){},disconnect(){}}),
    createDynamicsCompressor:()=>({threshold:param(),ratio:param(),attack:param(),release:param(),connect(){}}),
    createBuffer:(ch,len)=>({getChannelData:()=>new Float32Array(len)}),
    createBufferSource:()=>({buffer:null,connect(){},disconnect(){},start(){},stop(){}})
  };
}
async function render(themeId, seconds=6){
  const stats={osc:0,filters:0,shapers:0,types:{},filterTypes:[]};
  const ctx=fakeCtx(stats);
  const eng=createMusicEngine({volume:0.7,audioContextFactory:()=>ctx});
  ok(eng.start(themeId)===true,themeId+' startet');
  // Scheduler-Zeit vorspulen: Intervall laeuft echt, currentTime springt.
  for(let t=0;t<seconds;t+=0.5){ ctx.currentTime+=0.5; await new Promise(r=>setTimeout(r,30)); }
  eng.stop();
  stats.bandpass=stats.filterTypes.filter(f=>f.type==='bandpass').length;
  return stats;
}
for (const id of ['menu','grassland','christmas','cybercity','castle','settings']) {
  const st=await render(id);
  ok(st.osc>100, id+' reichhaltig: '+st.osc+' Oszillatoren');
  ok(!st.types.square, id+' kein Square/8-Bit ('+JSON.stringify(st.types)+')');
  console.log(id, JSON.stringify(st.types), 'bandpass',st.bandpass,'shaper',st.shapers);
  if (id==='cybercity'||id==='menu') ok(st.shapers>5,id+' Distortion-Bass');
  if (id==='christmas'||id==='castle'||id==='menu') ok(st.bandpass>10,id+' Chor-Formanten');
}
// Lautstaerke exakt, kein Ducking im Code.
const src=fs.readFileSync(new URL('../src/music.js',import.meta.url),'utf8');
ok(src.includes('padBus.gain.value = 1'),'Pad-Bus Gain 1, kein Ducking');
ok(!/duck/i.test(src.replace(/kein Ducking|ohne Ducking|Kein Ducking|Ducking \(Leon/g,'')),'kein Ducking-Code');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok(html.includes('online-41')&&sw.includes('src/music.js?v=online-41'),'Cache-Bust online-41');
console.log(`orchestra-music ${n} ok`);
