// Mindmap (Debug 2026-12-31): Seed-Knoten eindeutig, Eltern
// vorhanden, online-129/132/133 + Bot10-Knoten da, Bericht-
// Links existieren, Load mergt neue Seed-Knoten in einen
// gespeicherten Stand (sonst erscheinen neue Versionen nie).
import assert from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const html = readFileSync(join(root, 'mindmap.html'), 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const seed = html.slice(html.indexOf('var SEED'),
  html.indexOf('];', html.indexOf('var SEED')));
const nodes = [...seed.matchAll(
  /\["([^"]+)",\s*(?:"([^"]*)"|null),\s*"([^"]*)",\s*"((?:[^"\\]|\\.)*)",\s*(-?\d+),\s*(-?\d+),\s*(?:"([^"]*)"|[A-Z_]+)/g)]
  .map(m => ({ id: m[1], parent: m[2] || '', title: m[3],
    x: +m[5], y: +m[6], link: m[7] || '' }));
ok(nodes.length >= 60, 'Seed-Knoten: ' + nodes.length);
const ids = new Set(nodes.map(v => v.id));
ok(ids.size === nodes.length, 'Knoten-IDs eindeutig');
for (const v of nodes)
  ok(!v.parent || ids.has(v.parent),
    'Eltern vorhanden: ' + v.id + ' -> ' + v.parent);
for (const id of ['online129', 'online132', 'online133', 'bot10-detour', 'online134', 'online135', 'online136', 'online137', 'online138',
  'online138final'])
  ok(ids.has(id), 'Knoten vorhanden: ' + id);
for (const v of nodes)
  if (v.link && v.link.endsWith('.md'))
    ok(existsSync(join(root, v.link)), 'Bericht existiert: ' + v.link);
// Keine zwei Knoten exakt aufeinander
const pos = new Set(nodes.map(v => v.x + ',' + v.y));
ok(pos.size === nodes.length, 'Keine Knoten-Position doppelt');
// Entzerrt (naechste Runde online-153): Knoten sind 188 px
// breit, Zentren unter 70 px Abstand lagen sichtbar
// uebereinander (kampf-grab/audit-p1 40 px, Versions-Spalte
// 80 px Zeilenabstand bei langen Beschreibungen).
for (let i = 0; i < nodes.length; i++)
  for (let j = i + 1; j < nodes.length; j++)
    ok(Math.hypot(nodes[i].x - nodes[j].x,
      nodes[i].y - nodes[j].y) >= 70,
      'Knoten-Abstand ' + nodes[i].id + '/' + nodes[j].id);
// Merge-Logik: gespeicherter Stand + fehlende Seed-Knoten
ok(html.includes('seedNodes().forEach') &&
   html.includes('if (!have[n.id])'),
  'Load mergt neue Seed-Knoten');
ok(!html.includes('{ state = parsed; return true; }'),
  'Kein reines Ersetzen des Seeds mehr');
console.log('mindmap', n, 'ok');
