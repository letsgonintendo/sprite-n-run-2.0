// Leon 2026-12-29 16:56: Hintergrund sitzt fest in der Welt,
// bewegt sich nicht mit dem Spieler mit. Messung: Kamera
// +1000 px -> jede Ebene verschiebt sich nur um par*1000 px
// zurueck (Spieler laeuft sichtbar vorbei), alle 17 Maps.
import assert from 'node:assert'; import fs from 'node:fs';
import { MAPS, bgParallax, BG_PARALLAX, bgScreenOffset,
  celestialState } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(BG_PARALLAX.photo<=0.05&&BG_PARALLAX.sky<=0.03,'Foto/Himmel fast fest');
ok(BG_PARALLAX.ground<=0.3&&BG_PARALLAX.weather<=0.05,'Boden/Wetter deutlich <1');
for(const m of MAPS){
  const pars=bgParallax(m.width);
  ok(pars.length===4,'4 alte Ebenen: '+m.name);
  pars.forEach((par,i)=>{
    ok(par>0&&par<=0.24&&par<1,`Ebene ${i} weltfest: ${m.name} ${par}`);
    // Gemessene Verschiebung bei Kamera +1000 (mod Periode 211)
    const period=10000, a=bgScreenOffset(1234,par,period);
    const b=bgScreenOffset(2234,par,period);
    let d=b-a; while(d>0)d-=period; while(d<=-period)d+=period;
    ok(Math.abs(d+1000*par)<1e-9,
      `Kamera+1000 Ebene ${i} nur ${1000*par}px: ${m.name}`);
    ok(Math.abs(d)<300,'Spieler laeuft vorbei: '+m.name+' '+i);
  });
  // Mond/Sonne springt nicht mit der Kamera (kein Modulo-Sprung)
  const v={w:852,h:393};
  const s0=celestialState(m,v,0,900,10), s1=celestialState(m,v,5000,900,10);
  ok(Math.abs(s1.bx-s0.bx)<=12,'Himmelskoerper fest: '+m.name);
}
const art=fs.readFileSync(new URL('../src/art.js',import.meta.url),'utf8');
ok(art.includes('BG_PARALLAX.photo'),'Foto nutzt festen Faktor');
ok(art.includes('BG_PARALLAX.ground'),'Bodenebene fester Faktor');
ok(!art.includes('Math.min(0.82'),'keine 0.82-Bodenebene mehr');
ok(!art.includes('camX * 0.03 % 34'),'kein Mond-Modulo-Sprung');
ok(art.includes('camX * par / scale'),'Leben exakt auf seiner Ebene');
ok(art.includes('drawSnowman(ctx, ox + BG_PERIOD * 0.34, H - 38, 0.92, t, 0)'),
  'Schneemaenner tanzen ueber t, nicht ueber Spieler');
console.log('bg-world-anchored:',n,'checks ok');
