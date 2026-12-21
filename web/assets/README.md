# Assets ersetzen

Das Spiel läuft aktuell mit Platzhalter-Grafik (Vektorformen), damit es
später ohne Code-Änderungen mit eigenen Assets veröffentlicht werden kann.
Alle Grafiken werden über `src/assets.js` (Asset-Manifest) referenziert.

## Sprite Sheets einbauen

1. PNG-Dateien in diesen Ordner legen, z. B. `hero1.png`, `hero2.png`,
   `walker.png`, `turtle.png`, `big-star.png`, `coin.png`, `tiles.png`.
2. In `src/assets.js` beim jeweiligen Eintrag `sheet: 'assets/hero1.png'`
   setzen (statt `null`).
3. Frame-Größe (`frameW`/`frameH`) und Animationslisten anpassen, falls
   dein Sheet anders aufgebaut ist.

## Erwartetes Sheet-Layout (Standard)

Frames werden von links nach rechts, dann zeilenweise gelesen.
Die Animationsnamen sind der Vertrag zwischen Gameplay und Grafik:

| Animation | Frames (Standard) | Bedeutung |
| --- | --- | --- |
| `idle` | 0–1 | Stehen |
| `walk` | 2–5 | Gehen |
| `run` | 2–5 | Rennen (schneller) |
| `skid` | 6 | Abbremsen / Richtungswechsel |
| `jump` | 7 | Sprung aufwärts |
| `fall` | 8 | Fallen |
| `crouch` | 9 | Ducken |
| `sneak` | 9–10 | Sneaken |
| `pound` | 11 | Ground Pound |
| `flip` | 12–15 | Triple Jump / Dash |
| `stun` | 16 | Betäubt |
| `win` | 17–18 | Sieg |

- Helden: Frame 64×64, Figur steht auf der Unterkante des Frames,
  Blickrichtung nach rechts (wird automatisch gespiegelt).
- Gegner: Frame 48×48 (`walker`) bzw. 48×56 (`turtle`).
- Großer Stern: 64×64, Münze: 32×32.

Solange `sheet: null` ist oder die Datei fehlt, zeichnet der Renderer
automatisch die Platzhalter. So kann man Assets einzeln austauschen und
jederzeit testen.

## Audio ersetzen

Sound-Cues sind benannte Events (`jump`, `coin`, `stomp`, …). In
`src/assets.js` unter `AUDIO_FILES` kann jedem Cue eine Audiodatei
zugeordnet werden; ohne Datei wird ein Platzhalter-Sound synthetisiert.

## Wichtig für die Veröffentlichung

Nur eigene oder lizenzierte Assets verwenden – keine Sprites, Musik oder
Level-Layouts aus kommerziellen Spielen übernehmen.
