# Star Battle V5

Jump-'n'-Run Battle PvP im Browser: **Sprite Bro Eins** (Astronaut) gegen
**Spuraito Bruo Zuwai** (Ninja). Sammle die **Sprites** – weiß-blaue
Pixel-Flammen mit Sonnenbrille – und klaue sie per Stomp (−1) und
Ground Pound (−3). Regeln und Spielgefühl orientieren sich am
Mario-vs.-Luigi-Battle-Mode; Grafik, Kurse und Code sind eigenständig.

**Spielen:** https://letsgonintendo.github.io/star-hop-pvp/

## V5-Highlights

- **Steuerung:** Floating Touch-Pad (erscheint unter dem Daumen, folgt ihm),
  Nintendo-Button-Layout (A rechts, B unten, X oben, Y links), echtes
  Multi-Touch, Gamepad-Support, Layout-Editor (Drag & Drop wie auf einer
  Leinwand, Größen, Deckkraft, Presets) und Mapping-Editor für Touch +
  Controller – alles in localStorage gespeichert.
- **Vollbild & Drehen:** Buttons mit ehrlichen Fallbacks (iOS-Safari kann
  kein echtes Vollbild/Drehen per Knopf → Home-Bildschirm-Modus).
- **Darstellung:** geblurrtes Gameplay als Hintergrund, gestrichelter
  Rahmen wenige Millimeter vom Displayrand.
- **Pixel-Art:** handdefinierte Pixel-Maps in `src/pixelart.js`
  (PNG-Export nach `assets/sprites/` via `tools/gen-sprites.py`).
- **Block-Raster:** Ein Block = eine Zelle (48px) ist das Maß für alles.
  Blöcke, ?-Blöcke, Münzen, Gegner und Spawnpunkte sitzen exakt auf
  Zellen, Hitboxen bleiben in ihrer Zelle – keine Überlappungen, kein
  Clipping. Corner-Correction und Step-Assist verhindern Hängenbleiben.
- **?-Blöcke als Mini-Anzeigen:** Alle Items rotieren schnell, aber
  timebar (Tempo einstellbar); das beim Dagegenspringen angezeigte Item
  kommt heraus.
- **Momentum:** Gut getimte Sprungketten (Double/Triple Jump, perfekte
  Landung) bauen Geschwindigkeit auf statt sie zu verlieren.
- **V5 Wonder-Movement:** gewichtiger und knackiger (weniger floaty),
  weicher Apex mit kurzem Schweben, proportionale variable Sprunghöhe,
  hohe Luftkontrolle mit schneller Richtungsumkehr, Skid mit Staub beim
  harten Drehen, langsames Wand-Rutschen + Wall Jump, Lean/Tilt in
  Bewegungsrichtung, Squash & Stretch, Triple-Jump-Twirl, Ground Pound
  mit Schwebe-Drehung und Aufprall-Ring, Speed-Lines bei Chain-Tempo,
  federnde Kamera mit Lookahead. Neue Pixel-Art für alle Elemente:
  freundlicher Astronaut mit Gesicht im Visier, grimmiger Ninja mit
  wehendem Stirnband/Schal, lächelnde Wolken/Sonne, Blumen-/Kristall-/
  Schnee-/Fackel-Deko pro Kurs (alles eigene Art, nur inspiriert).

## Architektur

```
index.html          Menü, HUD, Rahmen
styles.css          Blur-Backdrop, gestrichelter Rahmen, Touch-UI, Editor
src/config.js       Physik-Tuning, Regeln, Namen, Roulette
src/courses.js      5 Kurse strikt auf dem Block-Raster
src/pixelart.js     Pixel-Art-Maps (Charaktere, Flamme, Blöcke, Items)
src/assets.js       Asset-Manifest
src/game.js         Simulation (DOM-frei, testbar): Regeln, Physik, KI
src/render.js       Canvas-Renderer (Pixel-Art, Minimap, Blur-Backdrop)
src/controls.js     Touch-Pad, Buttons, Gamepad, Layout-/Mapping-Editor
src/main.js         Shell: Loop (120 Hz), HUD, Sound, Vollbild/Drehen
src/native.js       Capacitor-Brücke (iOS/Android, im Browser No-op)
tests/run.mjs       Headless-Tests (Raster, Roulette, Regeln, Movement)
tests/dom-smoke.mjs DOM-Stub-Smoke-Test der Shell
tools/              Single-File-Build, www-Build, Sprite-Export
```

## Regeln

- Sprite spawnt zufällig an festen Punkten; der nächste erscheint nach
  **10 Sekunden**. Münzen und ?-Blöcke resetten dann.
- **Sprites stehlen:** Stomp −1, Ground Pound −3, Feuerball/Panzer/
  Sprite-Power −1, Körperkontakt lässt beide einen fallen.
- 8 Münzen = Power-up; zweites Item landet im Item-Slot.
- Triple Jump, Wall Jump, Ground Pound; Long Jump + Sneak-Backflip als
  Custom-Moves-Toggle. Grube/Lava kostet ein Leben.
- CPU- oder lokaler 2-Spieler-Modus (Split-Screen + Minimap).

## Steuerung

- **Touch:** Pad links (laufen/ducken), A springen, B rennen, X Item,
  Y Aktion – frei belegbar und positionierbar (🎮 Steuerung).
- **Controller:** Stick/Kreuz bewegen, A springen, B rennen, X Item,
  Y Aktion, Plus Pause – frei belegbar.
- **Tastatur:** P1 A/D/W/S + Shift + F/G, P2 Pfeile + Shift + L/K,
  P Pause, R Neustart.

## Entwickeln

```
node tests/run.mjs && node tests/dom-smoke.mjs
node tools/build-single-file.mjs dist/star-battle.html
python3 tools/gen-sprites.py   # Pixel-Maps als PNG-Sheets exportieren
npm run cap:sync               # native Shells aktualisieren (Capacitor)
```
