# Star Battle

Neubau des Jump-’n’-Run-Battle-Spiels als saubere Basis für ein
competitive Game, das später veröffentlicht werden soll. Gameplay, Regeln
und Spielgefühl orientieren sich am Mario-vs.-Luigi-Battle-Mode aus
*New Super Mario Bros.* (DS); Grafik, Map-Layouts, Musik und Code sind
eigenständig (Platzhalter-Assets, jederzeit austauschbar – siehe
`assets/README.md`).

## Architektur

```
index.html          Menü, HUD, Touch-Controls
styles.css          16:9-Layout, responsive
src/config.js       Physik-Tuning + Match-Regeln (zentral)
src/courses.js      5 Battle-Kurse (Grasland, Untergrund, Eis, Röhren, Burg)
src/assets.js       Asset-Manifest: Sprites/Animationen/Audio austauschen
src/game.js         Simulation (DOM-frei, testbar): Regeln, Physik, KI
src/render.js       Canvas-Renderer (Platzhalter oder Sprite Sheets)
src/main.js         Eingaben, Fixed-Step-Loop, HUD, Sound
assets/             Platz für finale Grafiken/Sounds
```

## Regeln (wie im Original)

- Großer Stern spawnt an festen Punkten zufällig; nach dem Einsammeln
  erscheint der nächste nach **10 Sekunden**. Münzen und `?`-Blöcke
  resetten dann.
- **Sterne stehlen:** Stomp −1, Ground Pound −3, Feuerball/Panzer/Stern
  −1, Körperkontakt lässt beide einen fallen. Lose Sterne springen über
  die Map und können wieder eingesammelt werden.
- **Münzen:** Alle 8 Münzen spawnt ein Power-up (Pilz, Feuerblume,
  Blauer Panzer, Mini-Pilz, Stern, Mega-Pilz nur bei Rückstand).
  Ein zweites Item landet im **Item-Slot** (unten an der Minimap) und
  wird per Taste/Touch benutzt.
- **Match-Optionen** wie auf dem DS: Sterne zum Rundensieg (3/5/10,
  Standard 5), Rundensiege (1/2/3, Standard 2), Leben (3/5/∞),
  Kursauswahl oder Zufall. Grube/Lava kostet ein Leben, Respawn an der
  Startposition.
- Minimap unten zeigt Strecke, beide Spieler, Sterne und Item-Slots.
- Optional zuschaltbar: Leons Custom Moves (Long Jump + Backflip aus
  dem Sneaken), standardmäßig aus für originalgetreues Spielgefühl.

## Movement

NSMB-Feeling: Beschleunigungskurven, Skid, variable Sprunghöhe mit
Apex-Hangtime, Triple Jump, Wall Jump, Ground Pound, Hang-Gravitation,
Coyote Time, Jump Buffering, Eis-Physik auf dem Eis-Kurs, feste
120-Hz-Simulation (identisch auf 60/120/144 Hz).

## Steuerung

| Aktion | Spieler 1 | Spieler 2 |
| --- | --- | --- |
| Laufen | `A` / `D` | `←` / `→` |
| Springen | `W` | `↑` |
| Ducken / Ground Pound | `S` | `↓` |
| Rennen | `Shift` links | `Shift` rechts |
| Aktion (Feuerball/Panzer-Dash) | `F` | `L` |
| Item benutzen | `G` | `K` |

Touch-Buttons auf Handy/Tablet, Gamepads werden unterstützt.
`P`/`Esc` = Pause, `R` = Neustart.

## Spielen / Veröffentlichen

`index.html` über einen lokalen Server oder GitHub Pages ausliefern
(ES-Module brauchen HTTP, kein `file://`). Als PWA installierbar und
offline spielbar. Für eine Einzeldatei-Version siehe
`tools/build-single-file.mjs`.

## Roadmap

- Playtest-Feinschliff: Movement-Timing, Stern-Spawns, Item-Balance
- Eigene finale Assets über das Manifest einbauen
- Online-PvP (PC gegen Handy) mit Server/WebRTC
- Weitere Kurse, Matchmaking, Ranglisten
