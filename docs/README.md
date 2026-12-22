# Sprite n Run V8

Jump-'n'-Run Battle PvP im Browser mit **12 Helden** (u. a. **Sprite Bro
Eins**, Astronaut, und **Spuraito Bruo Zuwai**, Ninja) auf **15 großen
Maps**, lokal gegen CPU/2 Spieler oder **online per Peer-to-Peer**.
Sammle die **Sprites** – weiß-blaue Pixel-Flammen mit Sonnenbrille –
jeder Treffer kostet den Gegner 1 Sprite. Grafik, Kurse, Musik und
Code sind eigenständig.

**Spielen:** https://letsgonintendo.github.io/star-hop-pvp/

## V8-Highlights

- **Sprite n Run:** neuer Name, Gameplay füllt den ganzen Handy-Bildschirm
  (kein Rahmen/Blur; Outline + reduzierter Blur nur im Layout-Editor).
- **Menü:** fliegende Kategorien **Versus Lokal / Versus Online /
  Einstellungen** mit Eintauch-Animationen, dann Map-Select, dann
  Charakter-Select mit Top-Panel (Map/Steuerung/Items) und feuriger
  **„Start Game?“**-Leiste.
- **Versus Online:** kostenloses WebRTC-Peer-to-Peer mit 6-stelligem
  Raum-Code (PeerJS-Broker, manueller SDP-Fallback), deterministische
  Simulation mit Input-Lockstep, Ping-Anzeige. Kein Account, kein Server.
- **12 Charaktere** mit eigenen Animationen für jede Situation inkl.
  Select-Pose; **Item-Raster** (Beide/Aus/Nur P1 blau/Nur P2 rot),
  Sprites/Leben/Runden bis **99** einstellbar.
- **Musik:** eigene synthetisierte Themen pro Map plus Menü-Musik und
  Jingles, Lautstärke in den Einstellungen.
- **Größere Maps** mit oberen Ebenen, Ranken und Seilpfeilen.

## V6/V7-Highlights

- **Startbildschirm + Menüs:** Titel-Screen, Hauptmenü, Charakterwahl
  (Sprite Bro Eins oder Spuraito Bruo Zuwai), Map-Wahl mit Vorschau,
  Einstellungen, Hilfe, Pause-Menü – per Touch, Tastatur und Gamepad.
- **15 Maps:** Grasland, Untergrund, Eiswelt, Röhrenland, Burg,
  Geisterhaus, Festung, Wolkenhimmel, Wüste, Dschungel, Strand, Vulkan,
  Pilzwald, Nacht, Höhle.
- **Neue Gegner:** Geist (durch Wände, friert ein wenn man ihn ansieht),
  Stachel, Flieger, Röhrenpflanze, Lava-Blase – plus schönere Walker/Turtles.
- **Tiefe & Licht:** 5 Parallax-Ebenen, atmosphärische Perspektive,
  Lichtstimmung pro Map, Glow, Schatten, Vignette, Nebel/Schnee/Glühwürmchen.
- **Item-Regeln:** Größe und Fähigkeit getrennt (Pilz überschreibt Feuer
  nicht); Treffer: Fähigkeit → groß → klein → Leben verlieren.
- **Physik:** bewegte Items prallen an allem ab und fallen nie durch;
  jede Wand (auch Grubenwände) ist wall-jumpbar; Movement per
  Stresstest gegen Wonder-Zielwerte geprüft (`tests/movement-stress.mjs`).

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
node tools/build-single-file.mjs dist/sprite-n-run.html
python3 tools/gen-sprites.py   # Pixel-Maps als PNG-Sheets exportieren
npm run cap:sync               # native Shells aktualisieren (Capacitor)
```
