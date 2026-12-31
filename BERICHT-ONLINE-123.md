# Bericht — online-123

Integrator-Lauf: 14 neue generierte Posen-Atlanten (Runde 3/4a/4b) plus
Perf-Backdrop-Ops zusammengeführt, Version `online-122` → `online-123`
(Cache-Bust in index/sw/Imports/Tests, docs+web), Spec und Mindmap
aktualisiert, Tests docs+web, Screenshot, Commit. Push versucht der
Parent (hier nur lokal committet, nicht gepusht).

## 14 neue generierte Atlanten — jetzt 19/19, Transform 0

- Runde 3 (5/19 → 10/19): Can, Marek, Bollec, Astronaut, Cowboy.
- Runde 4a (10/19 → 15/19): Waldläuferin, Piratin, Roboter, Magierin,
  Samurai (erstes Waldläuferin-Sheet mit 13 Reihen verworfen/neu
  generiert; Samurai ohne grosse Rückenfahne, Katana eng am Körper;
  Roboter nur kleine Armor-Lichter; Magierin ohne schwebende Kristalle).
- Runde 4b (15/19 → 19/19): Wikingerin, Detektiv, Rennfahrerin,
  Cyberpunk (Cyberpunk-Sheet 104 Posen, Grab-/Stand-Duplikat-Reihe
  verworfen, Rest auf 96 Indizes gemappt — wie Ninja in Runde 2).
- Verfahren wie Runde 2A: echt per Bildgenerierung/-editierung aus dem
  Einzelbild (Einzelbild = Identität, Leon-Atlas nur Posen-/Raster-
  vorlage, Magenta-Key), je 96 Frames, 8×12, Zelle 192 (1536×2304),
  gleiche Anim-Indizes wie LEON_ATLAS, keine Effekte/Gesichter in den
  Frames, Alpha. Nachbearbeitung nur Montage: Chroma-Key mit Despill
  (0 opake Magenta-Pixel), Figuren-Komponenten extrahiert
  (Rasterdrift korrigiert), nahe Kleinstteile der Figur zugeordnet,
  einheitliche Skalierung (Idle-Höhe 177/192), Fussanker y=188,
  Zellmitte x=96, einzelne Posen auf max. 188 px gedeckelt statt
  abgeschnitten. Keine Transform-Posen.
- Spec ehrlich: `generatedPoseAtlases: 19`, `transformAtlases: 0`
  (CHAR_ATLAS + FULLPOWER_SPEC, `transformAtlas: false`,
  GENERATED_POSE_ATLAS_IDS = alle 19 in CHAR_IDS-Reihenfolge, `kind`
  je Charakter `generated-poses`). Test `tests/fullpower.mjs` prüft
  19/0 und die Art je Charakter.
- Geprüft: alle 19 Atlanten docs=web byte-identisch, RGBA, alle
  96/96 Zellen gefüllt (Leon 5120×7680 Zelle 640, Rest 1536×2304
  Zelle 192, 0,71–0,99 MB, 73–83 % transparent).
- Ehrlich: generiert heisst NICHT Rig/Mesh und nicht frame-exakt.
  Die Posen folgen dem Leon-Raster, einzelne Reihen/Frames weichen
  ab (z. B. Marek Idle mit Schrittposen, Piratin/Magierin einzelne
  Reihen, einzelne Spin-/Slide-/Grab-Frames). Es gibt keine
  ein-/ausblendbaren Rig-Teile und kein Mesh — nur generierte
  Frame-Bilder im Atlas. Roh-Sheets/Check-Bilder/Reports der
  Arbeiter liegen uncommittet unter `assets-src/pose-atlas-r3/`,
  `assets-src/pose-atlas-r4a/`, `assets-src/pose-atlas-r4b/`.

## Perf: Backdrop-Ops reduziert (aus PERF-RUNDE2-C umgesetzt)

- BgLife-Entitäten (Crowd, Tiere, Schneemann, tinyPerson, Vogel u. a.)
  als Anim-Frame-Sprites gebacken (4–6 Frames) — Position/Wander/Bob
  bleibt live, nur die Pose kommt aus dem Sprite; im Frame 1 drawImage
  statt tausender Pfad-Ops. Perioden-Wiederholung auf sichtbare
  Perioden gecullt (vorher jede Periode 3×, 2 davon offscreen).
  GroundPlane-Sprenkel/Flecken als Perioden-Sprite. Gradienten
  gecacht (gerundete Geometrie/Alpha-Buckets). Wetter/Partikel/Sterne
  nach Farb-/Alpha-Buckets gebatcht bzw. als Tile. Split-LOD:
  Partikel-/Crowd-Dichte skaliert mit der Viewport-Fläche
  (Handy-4P-Viertel LOD 0,50).
- Atlas-Downscale-Cache: Atlas mit Zelle > 256 wird nach dem Laden
  stufenweise heruntergerechnet (Leon 640→320→256, dekodiert
  ~150 MB → ~25 MB, Zeichen-Code nutzt die effektive Zellgrösse);
  192er-Atlanten unverändert. Tint-Offscreen gepoolt statt
  createElement je Treffer-Frame. BG-Foto-Y an denselben `lift` wie
  groundY gekoppelt (beide sättigen ab camY 900, Drift 0 statt
  5,6 px).
- Gemessen (headless, Stub-Canvas, `tests/perf-frame-budget.mjs`,
  Budgets als Regressions-Wächter auf die neuen Werte gesenkt):
  Backdrop je 4P-Viertel 640×360 Grasland 4.337 → 526 Canvas-Ops,
  Cybercity 11.344 → 1.272, Underground 1.119 → 547; Gradienten-
  Erzeugungen je Frame 155/29 → 0; Handy-4P Cybercity 869 Ops
  (LOD 0,50) statt 1.298 im Desktop-Viertel. Zielwerte des
  Perf-Reports (<1.500 Ops je 4P-Viertel, Cybercity <2.500) erreicht.
  Sim-Step unverändert ~0,25 ms/60-fps-Frame (4P headless).

## Verifikation

- Tests: docs 101/101, web 101/101 (alle `tests/*.mjs` einzeln
  per Node, inkl. fullpower 19/0 und perf-frame-budget 73 Checks).
- Screenshot: `screenshots/online-123-start.png` (lokal headless,
  docs/ per HTTP serviert).
- Live-Check nach Push durch den Parent gegen
  https://letsgonintendo.github.io/sprite-n-run-2.0/ (fester Link,
  Version online-123 im ausgelieferten HTML/JS) — hier nicht
  gepusht, also noch nicht live geprüft.

## Ehrliche Grenzen

- Alle 19 Atlanten sind generierte Frame-Bilder, kein Rig/Mesh,
  nicht frame-exakt; Leons Urteil zu den 14 neuen Atlanten und zum
  Backdrop-Bild (gebakene BgLife-Posen, Split-LOD-Dichte) steht aus.
- Perf-Messung headless (Node, Stub-Canvas ohne Raster): echte
  GPU-/Rasterkosten und iPhone-Verhalten so nicht messbar,
  Canvas-Op-Zahlen sind der Proxy. Terrain/Charaktere/HUD nicht
  mitgezählt.
- Atlas-Speicher: alle 19 geladen ~393 MB dekodiert vor Downscale;
  der Cache senkt Leon auf ~25 MB, die 18×192er bleiben ~13,5 MB
  je Atlas, wenn sie geladen werden (Preload lädt gezielt
  Auswahl/Match).
- Kein Test auf Leons Geräten, kein Zwei-Geräte-Online-Test in
  dieser Runde.
