# online-201 — Desktop-Lag in bestimmten Map-Regionen entfernt

Leon: Desktop-Version lagt hin und wieder, immer in bestimmten
Regionen auf der Map.

## Ursache (profiliert, Desktop 1280×720, FOV-Zoom 1.25,
sichtbare Welt 1024×576 = ~21×12 Tiles)

1. **Terrain wurde jeden Frame komplett prozedural neu gemalt**
   (Wellen, Wurzeln, Steine, Grashalme, Facetten, Panels).
   Schlimmste sichtbare Region je Map vor dem Fix:
   Jungle ~4.423, Volcano ~4.378, Cave ~4.271,
   Mushrooms ~4.181, Grasland ~3.699, Cybercity ~2.714,
   Night ~3.260 Canvas-Ops — nur Terrain/Plattformen.
   Darum regionsabhängig: dichte Plattform-/Boden-Regionen
   = Lag, leere Regionen = flüssig.
2. **Alle 30 Map-Zeilen wurden gezeichnet**, obwohl nur
   ~12 sichtbar sind (Terrain, Spezial-Blöcke, Leitern,
   Schatten-Werfer auch weit außerhalb des Bildes).
3. **Schattenbänder**: Clip + 3 Gradienten + 12 Füllungen
   je Empfänger-Segment; in dichten Plattform-Regionen
   hunderte Gradienten je Frame, Intervall-Splitting
   quadratisch.
4. **Leitern**: 4 Gradienten je sichtbarer Kachel und Frame.
5. **Hintergrund-Overdraw**: Atmosphäre = 2 Vollbild-
   Gradient-Füllungen je Frame, Licht-Glows als Vollbild-
   Rechtecke, shadowBlur im Hintergrund-Leben.

## Fix (keine Mechanikänderung)

- Terrain- und Plattform-Läufe werden in **weltfesten
  384px-Chunks einmal gebacken** (gleicher Painter, exakte
  Optik) und danach nur noch als `drawImage` gezeichnet.
  Tech-Puls-Lichter und Plattform-Schwebe-Licht bleiben live.
- **Vertikales Culling**: nur sichtbare Zeilen + 1 Reserve
  (2.5D-Kanten/Tropfen/Schatten), Schatten-Empfänger
  außerhalb des Bildes werden nicht projiziert,
  Editor-Elemente/Zeichnungen auch vertikal gecullt.
- Schattenband = **1 gebackenes Alpha-Sprite** je Band
  (vorher Clip + 3 Gradienten + 12 Fills).
- Leiter-Kachel = **1 Sprite** je Akzentfarbe.
- Atmosphäre (Grade+Vignette) = 1 gebackenes Sprite je
  Viewport/Licht; Glows nur noch begrenzte Rechtecke;
  shadowBlur im Hintergrund durch Halo-Kreise ersetzt.
- Terrain-Details zusätzlich gebatcht (ein Pfad je
  Farb-Bucket statt Fill/Stroke je Stein/Wurzel/Grashalm),
  Gradienten gecacht.

## Benchmark nachher (schlimmste Region, warm)

- Terrain/Plattformen: Jungle 4.423 → **41 Ops**,
  Grasland 3.699 → **35**, Volcano 4.378 → **35**,
  Cybercity 2.714 → **241** (Tech-Pulse live),
  Night 3.260 → **218**. Alle 17 Maps < 420 Ops.
- Hintergrund Desktop schlimmste Map (Cybercity):
  ~1.682 Ops, JS ~0,16 ms (Stub, ohne Raster/GPU).
- Schattenband: 1 drawImage, 0 Gradienten/Fills/Clip.
- Test: `online201` mit Op-Budgets aller 17 Maps.

Ehrlich: Headless-Stub misst Ops/JS, nicht Leons echte
Desktop-GPU. Erster Betreten einer Region backt die
Chunks einmal (ähnlich teuer wie ein alter Frame),
danach ist die Region dauerhaft billig. Geräte-Playtest
auf Leons Desktop steht aus.
