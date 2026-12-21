# Star Battle

Jump-'n'-Run Battle PvP im Browser: Triple Jump, Sterne sammeln und per
Stomp/Ground Pound stehlen, Münzen, Power-ups, Item-Slot, 5 Kurse,
CPU- und lokaler 2-Spieler-Modus mit Split-Screen und Minimap.
PC, iOS und Android (Touch-Controls).

## Spielen

Die Unity-WebGL-Version liegt in `docs/` und wird über GitHub Pages
ausgeliefert. Die Web-Version (HTML/JS, inkl. Capacitor-Vorbereitung
für native iOS/Android-Apps) liegt in `web/`.

## Struktur

- `unity/` – Unity-Projekt (C#): Simulation, Kurse, Bootstrap, BuildScript
- `web/` – Web-Version mit PWA und Capacitor (iOS/Android)
- `docs/` – fertiger Unity-WebGL-Build für GitHub Pages
- `.github/workflows/unity-webgl.yml` – optionaler CI-Build (manuell,
  braucht Unity-Lizenz-Secrets)

Grafik, Kurse und Code sind eigenständig (Platzhalter-Art, per
Asset-Manifest austauschbar).
