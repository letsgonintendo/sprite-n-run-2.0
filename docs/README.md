# Sprite N Run 2.0 – Movement + Menüs wie 1.0

Neustart auf sauberer Basis. Das alte Spiel (V71) bleibt unverändert als
Backup im Repo `letsgonintendo/star-hop-pvp`:
https://letsgonintendo.github.io/star-hop-pvp/

**Spielen (2.0):** https://letsgonintendo.github.io/sprite-n-run-2.0/

## Stand

- **Keine Texturen.** Crash Dummy mit menschlicher Anatomie (für alle
  Spieler identisch), Cube-Standard-Blöcke, Plane-Boden, Sphere-Markierung.
- **Movement (Leons Spec 25.12., Frame-Werte bei 60 fps):**
  Triple Jump mit 12-Frame-Fenster nach der Landung (Sprung 2/3 höher,
  Sprung 3 mit Vorwärts-Boost), Doppelsprung einmal pro Luftphase,
  Wall Slide bei Richtung zur Wand, Instant Wall Jump nur Frames 0–6
  nach Wandkontakt, danach erst ab Slide-Frame 10, minimaler Abpraller
  bei Richtung zur Wand, Momentum-Lenkung in der Luft (Richtungswechsel
  baut Momentum langsam ab), Wand stoppt Momentum, Kopfstoß gegen Block
  beschleunigt nach unten.
- **Vormerkung Kampf:** Echte Mid-Air-Richtungswechsel später nur über
  Angriffe / spezielle Manöver.
- **Fighting Basic:** ein Angriffsknopf, Schlagarm-Animation exakt nach
  Arm-Maßen, Hitbox = dieselben Arm-Maße (aktive Frames rot umrandet),
  Treffer = −1 HP + Knockback, Stomp, 3 K.O. gewinnen, ?-Cube = +1 HP.
- **Menüs exakt aus 1.0 übernommen:** Startbildschirm, Hauptmenü,
  Versus Lokal/Online, Modus, Map-Wahl (17), Charakterwahl (16),
  Player Card, Foto-Modus, Steuerungs-Hub (Mobile/Controller/Tastatur),
  Einstellungen, Hilfe, Lobby, Items, Pause mit Foto-Modus und
  Einstellungen während des Spiels, Winner Screen (Stats, beide
  bestätigen, zurück zur Map-Wahl). Kategorien, Doppelt-Tap und
  Zurück wie 1.0. Online-Verbindung in 2.0 noch nicht verdrahtet.
- Modi: gegen einfache CPU oder 2 Spieler lokal. Touch, Tastatur und
  Controller (Basic). Map loopt, zwei Cube-Wände zum Testen.

## Steuerung

- P1: A/D laufen · W/Leertaste springen (Luft: Doppelsprung, Wand: Wall Jump) · F angreifen
- P2: ←/→ laufen · ↑ springen · . angreifen
- Touch: Buttons unten · Controller: Stick/D-Pad, A springen, X angreifen

## Struktur

- `docs/` – spielbare 2.0-Version (GitHub Pages, Branch `main`, Ordner `/docs`)
- `web/` – dieselbe Version (Capacitor-Vorbereitung bleibt liegen)
- `unity/`, `docs-unity/`, `referenzen/` – Altbestand, wird nicht ausgeliefert

Tests: `node docs/tests/basic.mjs && node docs/tests/movement.mjs && node docs/tests/menus.mjs`
