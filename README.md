# Sprite n Run V8

Jump-'n'-Run Battle PvP im Browser mit **12 Helden** (u. a. **Sprite Bro
Eins**, Astronaut, und **Spuraito Bruo Zuwai**, Ninja) auf **15 großen
Maps** – lokal gegen CPU/2 Spieler oder **online per Peer-to-Peer**
(Raum-Code, kein Account, kostenlos). Sammle die **Sprites**
(weiß-blaue Pixel-Flammen mit Sonnenbrille), jeder Treffer kostet den
Gegner 1 Sprite. V8: Gameplay im Vollbild ohne Rahmen, fliegendes
Kategorien-Menü (Versus Lokal / Versus Online / Einstellungen),
Map- und Charakter-Select mit feuriger „Start Game?“-Leiste,
Item-Raster (Beide/Aus/Nur P1/Nur P2), Sprites/Leben/Runden bis 99,
Musik pro Map, Mapping-Editor mit Mehrfach-Kästchen und Lösch-X.
PC, iOS und Android (Floating Touch-Pad, Nintendo-Button-Layout,
Controller, Layout-/Mapping-Editor). Grafik, Kurse, Musik und Code
sind eigenständig.

## Spielen

**https://letsgonintendo.github.io/star-hop-pvp/** – die V8-Web-Version
aus `docs/`, ausgeliefert über GitHub Pages. Einfach öffnen, kein Download.

## Struktur

- `docs/` – V8-Web-Version (GitHub Pages, Hauptversion)
- `web/` – dieselbe Web-Version inkl. Capacitor-Vorbereitung für native
  iOS/Android-Apps, Tests und Tools
- `unity/` – Unity-Projekt (C#): Simulation, Kurse, Bootstrap, BuildScript
- `docs-unity/` – fertiger Unity-WebGL-Build (frühere Pages-Version)
- `.github/workflows/unity-webgl.yml` – optionaler CI-Build (manuell,
  braucht Unity-Lizenz-Secrets)

Grafik (Pixel-Art), Kurse und Code sind eigenständig und per
Asset-Manifest/Pixel-Maps austauschbar.
