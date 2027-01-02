// online-203 Desktop-Lag in bestimmten Map-Regionen:
// Terrain/Plattform-Chunk-Cache, Schattenband-Sprite,
// Leiter-Sprite, vertikales Culling. Op-Budgets Desktop
// 1280x720, sichtbare Welt 1024x576 (FOV-Zoom 1.25).
import assert from 'node:assert';
import fs from 'node:fs';
let n=0; const ok=(c,m)=>{assert(c,m);n++};
const METHODS=['save','restore','translate','scale','rotate','setTransform','transform','beginPath','closePath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','arc','ellipse','rect','roundRect','fill','stroke','clip','fillRect','strokeRect','clearRect','fillText','strokeText','drawImage','setLineDash','arcTo'];
function stub(counts){const grad={addColorStop(){counts.addColorStop=(counts.addColorStop||0)+1}};const ctx={canvas:{width:1280,height:720},createLinearGradient(){counts.grad=(counts.grad||0)+1;return grad},createRadialGradient(){counts.grad=(counts.grad||0)+1;return grad},createPattern(){return{}},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){counts.putImageData=(counts.putImageData||0)+1},measureText:()=>({width:10})};for(const m of METHODS)ctx[m]=()=>{counts[m]=(counts[m]||0)+1};return ctx}
const shared={};
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>stub(shared)})};
globalThis.Image=class{constructor(){this.complete=false;this.naturalWidth=0}};
const art=await import('../src/art.js');
const {MAPS}=await import('../src/maps.js');
ok(art.DESKTOP_LAG_SPEC.version==='online-203','spec version');
ok(art.DESKTOP_LAG_SPEC.mechanicsChanged===false,'keine Mechanik');
ok(art.ASSET_VERSION==='online-203','asset version');
const UNIT=48,visW=1024,visH=576;
// Terrain aller Maps, schlimmste Region, warm (Cache) + kalt
for(const map of MAPS){
  const grid=map.grid; let worstWarm=0,worstCold=0;
  const render=(camX,centerY)=>{
    const counts={};const ctx=stub(counts);
    const visT=centerY-visH/2,visB=centerY+visH/2;
    const tx0=Math.floor((camX+128)/UNIT)-1,tx1=Math.floor((camX+128+visW)/UNIT)+1;
    const ty0=Math.max(0,Math.floor(visT/UNIT)-1),ty1=Math.min(29,Math.ceil(visB/UNIT)+1);
    for(let ty=ty0;ty<=ty1;ty++){let run=null;
      const flush=()=>{if(!run)return;const h=run.ch==='='?24:ty===29?Math.max(48,visB-run.y+2):48;const r={...run,h,unit:UNIT};run.ch==='='?art.drawPlatformRun(ctx,r,map.theme,0):art.drawTerrainRun(ctx,r,map.theme,0);run=null};
      for(let tx=tx0;tx<=tx1;tx++){const wtx=((tx%map.width)+map.width)%map.width;const ch=grid[ty][wtx];
        if(ch!=='#'&&ch!=='='){flush();continue}
        const cell={x:tx*UNIT-camX,w:UNIT,aboveEmpty:!grid[ty-1]?.[wtx]||grid[ty-1][wtx]==='.',belowEmpty:ty===29?false:(!grid[ty+1]?.[wtx]||grid[ty+1][wtx]==='.'),leftEmpty:grid[ty][((tx-1)%map.width+map.width)%map.width]!==ch,rightEmpty:grid[ty][((tx+1)%map.width+map.width)%map.width]!==ch};
        if(run&&run.ch===ch){run.w+=UNIT;run.cells.push(cell)}else{flush();run={ch,x:cell.x,y:ty*UNIT,w:UNIT,worldX:tx*UNIT,worldY:ty*UNIT,cells:[cell]}}}
      flush()}
    return Object.values(counts).reduce((a,b)=>a+b,0)};
  for(const centerY of [576,1152]){
    for(let camX=0;camX<map.width*UNIT;camX+=240){
      worstCold=Math.max(worstCold,render(camX,centerY));
      worstWarm=Math.max(worstWarm,render(camX,centerY));
    }
  }
  console.log(`terrain ${map.id} worst warm=${worstWarm} cold=${worstCold}`);
  ok(worstWarm<420,`terrain warm ${map.id} ${worstWarm}<420 (vorher bis ~6400)`);
}
// Schattenband: genau 1 drawImage, keine Gradienten/Fills
{
  const counts={};const ctx=stub(counts);
  const light={intensity:1,slope:0.4,bx:900,by:80};
  art.drawCastShadowBand(ctx,100,500,300,700,light,{slope:0.4,clipX:80,clipW:400});
  art.drawCastShadowBand(ctx,100,500,300,700,light,{slope:0.4,clipX:80,clipW:400});
  ok(counts.drawImage===2,'schatten 1 drawImage je band');
  ok(!counts.grad&&!counts.fillRect&&!counts.clip,'schatten keine gradienten/fills/clip');
}
// Leiter: 1 drawImage je Kachel
{
  const counts={};const ctx=stub(counts);
  art.drawLadderTile(ctx,0,0,48,'#f97316');
  art.drawLadderTile(ctx,48,0,48,'#f97316');
  ok(counts.drawImage===2,'leiter sprite je kachel');
  ok(!counts.grad,'leiter keine gradienten je kachel');
}
// Backdrop Desktop-Budget schlimmste Map
{
  let worst=0,worstId='';
  for(const map of MAPS){
    const counts={};const ctx=stub(counts);
    art.drawBackdrop(ctx,map,0,600,{w:1280,h:720},0);
    for(let camX=0;camX<map.width*UNIT;camX+=480){
      for(const k of Object.keys(counts))delete counts[k];
      art.drawBackdrop(ctx,map,camX,600,{w:1280,h:720},1);
      const ops=Object.values(counts).reduce((a,b)=>a+b,0);
      if(ops>worst){worst=ops;worstId=map.id}
    }
  }
  console.log(`backdrop desktop worst ${worstId}=${worst}`);
  ok(worst<1800,'backdrop desktop <1800');
}
// Vertikales Culling im Renderer vorhanden
{
  const src=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(src.includes('Math.max(0, Math.floor(visT / UNIT) - 1)'),'ty0 sichtbar');
  ok(src.includes('Math.min(MAP.length - 1, Math.ceil(visB / UNIT) + 1)'),'ty1 sichtbar');
  ok(src.includes('groundY > visB + UNIT'),'schatten-empfaenger culling');
  ok(src.includes('drawLadderTile'),'leiter sprite im renderer');
}
console.log('online201 ok',n,'checks');
