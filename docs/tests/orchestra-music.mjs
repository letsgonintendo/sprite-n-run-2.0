import assert from 'node:assert'; import fs from 'node:fs';
import { MUSIC_THEMES, MUSIC_GENRES, MUSIC_INSTRUMENTS, renderInstrumentSample, createMusicEngine } from '../src/music.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
for (const [id,t] of Object.entries(MUSIC_THEMES)) {
  ok(t.family && MUSIC_GENRES[id].family===t.family, id+' Familie');
  ok(!/8-Bit|Chiptune|Synthwave|Dojo|Banger/i.test(t.genre), id+' Genre: '+t.genre);
}
ok(MUSIC_THEMES.christmas.family==='christmas','Weihnachten');
ok(MUSIC_THEMES.cybercity.family==='cyber','Cyberpunk');
ok(MUSIC_THEMES.menu.family==='electroOrchestra','Intro');
ok(new Set(Object.values(MUSIC_THEMES).map(t=>t.family)).size>=10,'Arrangements');

// Jedes Instrument: klares Sample, kein Clipping, hoerbarer Pegel,
// Grundton dominant, aber echte Obertoene/Formanten statt Sinus-Bit.
for (const kind of Object.keys(MUSIC_INSTRUMENTS)) {
  const a=renderInstrumentSample(kind,440,0.8,32000);
  let peak=0,rms=0; for(const v of a){peak=Math.max(peak,Math.abs(v));rms+=v*v;}
  rms=Math.sqrt(rms/a.length);
  ok(a.length>20000 && peak<=0.87 && peak>0.25, kind+' Sample-Pegel '+peak.toFixed(2));
  ok(rms>0.08 && rms<0.45, kind+' RMS '+rms.toFixed(3));
  const mag=f=>{let re=0,im=0;const start=4000,end=Math.min(a.length,20000);for(let i=start;i<end;i++){const ph=2*Math.PI*f*i/32000;re+=a[i]*Math.cos(ph);im-=a[i]*Math.sin(ph);}return Math.hypot(re,im);};
  const fund=mag(440), harm=mag(880)+mag(1320)+mag(1760)+mag(440*2.02)+mag(440*2.74)+mag(440*3.92)+mag(440*5.43);
  ok(fund>0 && harm/fund>0.08, kind+' Obertoene '+(harm/fund).toFixed(2));
  console.log(kind,'rms',rms.toFixed(3),'harmonics',(harm/fund).toFixed(2));
}
// Unterschiedliche Instrumente klingen messbar verschieden.
const sig=k=>{const a=renderInstrumentSample(k,440,0.5,32000);let z=0;for(let i=1;i<a.length;i++)if((a[i-1]<0)!==(a[i]<0))z++;return z;};
ok(new Set(['strings','brass','woodwind','piano','bells','synthLead'].map(sig)).size>=4,'Instrumente unterscheidbar');

// Fake-AudioContext: Musik spielt Buffer-Samples, keine Roh-Oszillatoren
// als Hauptinstrumente (nur Percussion/Jingle-Reste duerfen Sinus sein).
function fakeCtx(stats){
  const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}});
  const node=()=>({connect(){},disconnect(){}});
  return { currentTime:0,sampleRate:48000,state:'running',destination:node(),resume:async()=>{},
    createGain:()=>({gain:param(),connect(){},disconnect(){}}),
    createOscillator:()=>{const o={type:'sine',frequency:param(),detune:param(),connect(){},disconnect(){stats.disconnects=(stats.disconnects||0)+1;},start(){stats.types[o.type]=(stats.types[o.type]||0)+1;},stop(){stats.stopped=(stats.stopped||0)+1;}};return o;},
    createBiquadFilter:()=>({type:'lowpass',frequency:param(),Q:param(),connect(){},disconnect(){}}),
    createWaveShaper:()=>({curve:null,connect(){},disconnect(){}}),
    createStereoPanner:()=>({pan:param(),connect(){},disconnect(){}}),
    createConvolver:()=>({buffer:null,connect(){},disconnect(){}}),
    createDelay:()=>({delayTime:param(),connect(){},disconnect(){}}),
    createDynamicsCompressor:()=>({threshold:param(),ratio:param(),attack:param(),release:param(),connect(){}}),
    createBuffer:(ch,len)=>({getChannelData:()=>new Float32Array(len)}),
    createBufferSource:()=>({buffer:null,connect(){},disconnect(){stats.disconnects=(stats.disconnects||0)+1;},start(){stats.buffers++;},stop(){stats.stopped=(stats.stopped||0)+1;}}) };
}
async function render(themeId,seconds=6){
  const stats={buffers:0,types:{}}; const ctx=fakeCtx(stats);
  const eng=createMusicEngine({volume:0.7,audioContextFactory:()=>ctx});
  ok(eng.start(themeId)===true,themeId+' startet');
  for(let t=0;t<seconds;t+=0.5){ctx.currentTime+=0.5;await new Promise(r=>setTimeout(r,30));}
  eng.stop(); return stats;
}
for (const id of ['menu','grassland','christmas','cybercity','castle','settings']) {
  const st=await render(id);
  ok(st.buffers>5,id+' Sample-Noten: '+st.buffers);
  ok(!st.types.square && !st.types.sawtooth,id+' kein Bit-Oszillator '+JSON.stringify(st.types));
  console.log(id,'samples',st.buffers,'osc',JSON.stringify(st.types));
}
const src=fs.readFileSync(new URL('../src/music.js',import.meta.url),'utf8');
ok(!src.includes("'square'") && !src.includes("'sawtooth'"),'keine Rechteck/Saegezahn-Oszillatoren im Code');
ok(src.includes('padBus.gain.value = 1'),'Pad-Bus Gain 1, kein Ducking');
ok(!/duck/i.test(src.replace(/kein Ducking|ohne Ducking|Kein Ducking|Ducking \(Leon|Master-Dip\/Ducking|duck\|wallslide|Ducken/g,'')),'kein Ducking-Code');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const version=sw.match(/src\/music\.js\?v=(online-\d+)/)?.[1];
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
ok(version && menus.includes('music.js?v='+version) && sw.includes('sprite-n-run-2-'+version),'Cache-Bust '+version);

// Leon 2026-12-29: keine schrillen Orgel-Toene. Hohe Energie
// (ueber 4 kHz) bleibt klein, Spektral-Schwerpunkt warm.
for (const kind of Object.keys(MUSIC_INSTRUMENTS)) {
  const a=renderInstrumentSample(kind,660,0.8,32000);
  const mag=f=>{let re=0,im=0;const start=4000,end=Math.min(a.length,20000);
    for(let i=start;i<end;i++){const ph=2*Math.PI*f*i/32000;
      re+=a[i]*Math.cos(ph);im-=a[i]*Math.sin(ph);}return Math.hypot(re,im);};
  const fund=mag(660), high=mag(4620)+mag(5940)+mag(7260);
  ok(high/fund<0.22,kind+' nicht schrill high/fund='+(high/fund).toFixed(3));
}
// Harter Wechsel ohne Transition: sofort neues Thema, alte
// Quellen gestoppt, kein Warten auf Taktanfang/Crossfade.
{
  const stats={buffers:0,types:{},stopped:0,disconnects:0};
  const ctx=fakeCtx(stats);
  const eng=createMusicEngine({volume:0.7,audioContextFactory:()=>ctx});
  ok(eng.start('menu')===true && eng.current()==='menu','Menu sofort');
  ctx.currentTime+=0.4; await new Promise(r=>setTimeout(r,40));
  const before=stats.stopped;
  ok(eng.start('grassland')===true && eng.current()==='grassland',
    'Map-Musik sofort statt Transition');
  ok(stats.stopped>before,'alte Noten hart gestoppt: '+stats.stopped);
  const beforeStop=stats.stopped;
  eng.stop();
  ok(eng.current()===null && stats.stopped>beforeStop,'Stop sofort still');
}
// Countdown-Stille / Start!-Bing-Verdrahtung in Menues+Basic.
{
  const menusSrc=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
  const basicSrc=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(menusSrc.includes('waitForGameMusic(themeForCourse(mapId'),
    'Match wartet mit Musik bis Start');
  ok(menusSrc.includes("addEventListener('snr-game-start'"),
    'Musik startet auf Start-Event');
  ok(menusSrc.includes('musicWaitingForStart&&!musicStartReached'),
    'Countdown bleibt still');
  ok(!/startMatch\(\)\{[\s\S]{0,1800}music\.jingle\('start'\)/.test(menusSrc),
    'kein Start-Jingle vor Countdown');
  ok(/dispatchEvent\(new CustomEvent\('snr-game-start'\)\);[\s\S]{0,120}playStartBing\(\)/.test(basicSrc),
    'Musik-Event exakt mit Start-Bing');
  ok(basicSrc.includes("dispatchEvent(new CustomEvent('snr-countdown-start'))"),
    'naechste Runde Musik aus bis Start');
}

console.log(`orchestra-music ${n} ok`);
