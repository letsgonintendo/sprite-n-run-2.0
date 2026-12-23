// V14 Kulisse-Kontaktbogen: zeichnet Sky+Parallax-Strips aller Maps
// mit dem echten Render-Code in einen SVG-Recorder (Headless-Chrome
// startet in dieser Sandbox nicht). Ausgabe: HTML mit eingebetteten
// SVGs + Detail-Crops. Aufruf: node tools/gen-kulisse-contact.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { __v9Visual } from '../src/render.js';
import { COURSES } from '../src/courses.js';

function svgCtx(out) {
  let m = [1, 0, 0, 1, 0, 0]; // a b c d e f
  const stack = [];
  let path = [];
  const state = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, lineCap: 'butt', font: '16px sans-serif', textAlign: 'left' };
  const pt = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const col = v => {
    if (v && typeof v === 'object' && v.stops) return v.stops[Math.floor(v.stops.length / 2)][1];
    return String(v || '#000');
  };
  const alphaOf = v => {
    const mm = /rgba\([^,]+,[^,]+,[^,]+,([\d.]+)\)/.exec(String(v));
    return (mm ? parseFloat(mm[1]) : 1) * state.globalAlpha;
  };
  const emit = (d, fill) => {
    if (!d) return;
    const c = fill ? state.fillStyle : state.strokeStyle;
    out.push(fill
      ? `<path d="${d}" fill="${col(c)}" fill-opacity="${alphaOf(c).toFixed(2)}"/>`
      : `<path d="${d}" fill="none" stroke="${col(c)}" stroke-opacity="${alphaOf(c).toFixed(2)}" stroke-width="${state.lineWidth}" stroke-linecap="${state.lineCap}"/>`);
  };
  const arcPath = (x, y, rx, ry, a0, a1) => {
    const steps = 10; let d = '';
    let end = a1;
    if (end - a0 >= Math.PI * 2 - 0.01) end = a0 + Math.PI * 2;
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (end - a0) * i / steps;
      const [px, py] = pt(x + Math.cos(a) * rx, y + Math.sin(a) * ry);
      d += (i === 0 ? `M${px.toFixed(0)},${py.toFixed(0)}` : `L${px.toFixed(0)},${py.toFixed(0)}`);
    }
    return d;
  };
  return {
    ...state,
    get fillStyle() { return state.fillStyle; }, set fillStyle(v) { state.fillStyle = v; },
    get strokeStyle() { return state.strokeStyle; }, set strokeStyle(v) { state.strokeStyle = v; },
    get lineWidth() { return state.lineWidth; }, set lineWidth(v) { state.lineWidth = v; },
    get globalAlpha() { return state.globalAlpha; }, set globalAlpha(v) { state.globalAlpha = v; },
    get lineCap() { return state.lineCap; }, set lineCap(v) { state.lineCap = v; },
    get font() { return state.font; }, set font(v) { state.font = v; },
    get textAlign() { return state.textAlign; }, set textAlign(v) { state.textAlign = v; },
    imageSmoothingEnabled: true,
    save() { stack.push({ m: [...m], state: { ...state } }); },
    restore() { const s = stack.pop(); if (s) { m = s.m; Object.assign(state, s.state); } },
    translate(x, y) { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]; },
    scale(x, y) { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; },
    rotate(a) {
      const c = Math.cos(a), s = Math.sin(a);
      m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]];
    },
    beginPath() { path = []; },
    closePath() { path.push('Z'); },
    moveTo(x, y) { const [px, py] = pt(x, y); path.push(`M${px.toFixed(0)},${py.toFixed(0)}`); },
    lineTo(x, y) { const [px, py] = pt(x, y); path.push(`L${px.toFixed(0)},${py.toFixed(0)}`); },
    quadraticCurveTo(cx, cy, x, y) {
      const [a, b] = pt(cx, cy); const [px, py] = pt(x, y);
      path.push(`Q${a.toFixed(0)},${b.toFixed(0)} ${px.toFixed(0)},${py.toFixed(0)}`);
    },
    arc(x, y, r, a0, a1) { path.push(arcPath(x, y, r, r, a0, a1)); },
    ellipse(x, y, rx, ry, rot, a0, a1) { path.push(arcPath(x, y, rx, ry, a0, a1)); },
    rect(x, y, w, h) {
      const [x1, y1] = pt(x, y); const [x2, y2] = pt(x + w, y + h);
      path.push(`M${x1},${y1}L${x2},${y1}L${x2},${y2}L${x1},${y2}Z`);
    },
    roundRect(x, y, w, h) { this.rect(x, y, w, h); },
    fill() { emit(path.join('') + 'Z', true); },
    stroke() { emit(path.join(''), false); },
    clip() {},
    fillRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.fill(); },
    strokeRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.stroke(); },
    clearRect() {},
    fillText() {}, strokeText() {},
    drawImage() {},
    createLinearGradient() { const g = { stops: [], addColorStop(o, c) { g.stops.push([o, c]); } }; return g; },
    createRadialGradient() { const g = { stops: [], addColorStop(o, c) { g.stops.push([o, c]); } }; return g; },
    measureText(s) { return { width: String(s).length * 8 }; },
    setLineDash() {}
  };
}

function mapSvg(course, viewBox = '0 0 1280 720') {
  const theme = __v9Visual.themeOf({ course });
  const mood = __v9Visual.moodOf(theme);
  const out = [];
  const g = svgCtx(out);
  g.save(); g.scale(1280 / 1536, 1);
  __v9Visual.paintSky(g, theme, theme.deco, mood);
  for (let layer = 1; layer < 3; layer++) __v9Visual.paintLayer(g, theme, theme.deco, layer);
  g.restore();
  return `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${course.name}">${out.join('')}</svg>`;
}

mkdirSync(new URL('../../your_files/star-battle/', import.meta.url), { recursive: true });
const cards = COURSES.map(c =>
  `<figure>${mapSvg(c)}<figcaption>${c.name} – ${__v9Visual.kulisseOf(__v9Visual.themeOf({ course: c }).deco).town}</figcaption></figure>`).join('\n');
const closeIds = ['christmas', 'grassland', 'cybercity', 'beach'];
const close = closeIds.map(id => {
  const c = COURSES.find(x => x.id === id);
  return `<figure>${mapSvg(c, '150 300 980 420')}<figcaption>${c.name} – Detail-Crop Kulisse</figcaption></figure>`;
}).join('\n');
const html = `<!doctype html><meta charset="utf-8"><title>Sprite n Run V14 – Lebendige Kulisse</title>
<style>body{margin:0;background:#0e1626;color:#fff;font-family:system-ui}h1{margin:16px 18px 2px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:14px}
.close{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;padding:14px}
figure{margin:0}svg{width:100%;display:block;border-radius:10px;background:#87bfe8}
figcaption{font-weight:800;padding:6px 2px}</style>
<h1>Sprite n Run V14 – Lebendige Kulisse, alle 17 Maps</h1>
<p style="margin:0 18px">Echter Render-Code (Sky + Stadt-Kulissen der Parallax-Layer), SVG-Recorder statt Screenshot.</p>
<div class="grid">${cards}</div><h1>Detail-Close-ups</h1><div class="close">${close}</div>`;
const dest = new URL('../../your_files/star-battle/v14-kulisse-maps.html', import.meta.url);
writeFileSync(dest, html);
console.log('written', dest.pathname, html.length, 'bytes');
