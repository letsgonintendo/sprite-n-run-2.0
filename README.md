# Star Battle V6

Jump-'n'-Run Battle PvP im Browser: **Sprite Bro Eins** (Astronaut) gegen
**Spuraito Bruo Zuwai** (Ninja). Sammle die **Sprites** (weiß-blaue
Pixel-Flammen mit Sonnenbrille) und klaue sie per Stomp (−1) und
Ground Pound (−3). Triple Jump, Münzen, Power-ups, Item-Slot, 15 Kurse
auf striktes Block-Raster, ?-Blöcke als Item-Mini-Anzeigen, CPU- und
lokaler 2-Spieler-Modus mit Split-Screen und Minimap.
PC, iOS und Android (Floating Touch-Pad, Nintendo-Button-Layout,
Controller, Layout-/Mapping-Editor). V6: Startbildschirm mit Menüs und Charakterwahl, 15 Maps (u.a.
Geisterhaus, Festung, Wolkenhimmel, Vulkan), neue Gegner (Geist,
Stachel, Flieger, Röhrenpflanze, Lava-Blase), Parallax-Tiefe mit
Lichtstimmung pro Map, getrennte Größen-/Fähigkeits-Items und ein
Movement-Stresstest gegen Wonder-Zielwerte.

## Spielen

**https://letsgonintendo.github.io/star-hop-pvp/** – die V6-Web-Version
aus `docs/`, ausgeliefert über GitHub Pages. Einfach öffnen, kein Download.

## Struktur

- `docs/` – V6-Web-Version (GitHub Pages, Hauptversion)
- `web/` – dieselbe Web-Version inkl. Capacitor-Vorbereitung für native
  iOS/Android-Apps, Tests und Tools
- `unity/` – Unity-Projekt (C#): Simulation, Kurse, Bootstrap, BuildScript
- `docs-unity/` – fertiger Unity-WebGL-Build (frühere Pages-Version)
- `.github/workflows/unity-webgl.yml` – optionaler CI-Build (manuell,
  braucht Unity-Lizenz-Secrets)

Grafik (Pixel-Art), Kurse und Code sind eigenständig und per
Asset-Manifest/Pixel-Maps austauschbar.
