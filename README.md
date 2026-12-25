# Sprite N Run 2.0 – Basic Reset

Neustart auf sauberer Basis. Das alte Spiel (V71) bleibt unverändert als
Backup im Repo `letsgonintendo/star-hop-pvp`:
https://letsgonintendo.github.io/star-hop-pvp/

**Spielen (2.0):** https://letsgonintendo.github.io/sprite-n-run-2.0/

## Basic Reset

- **Keine Texturen.** Nur Unity-Standard-Platzhalter: **Capsule** als
  Charakter (für alle Spieler identisch), **Cube** als Standard-Blöcke
  (solid, Plattform, Item-Cube `?`, bröckeliger Cube), **Plane**-Boden,
  **Sphere** als Markierung. Flache Farben + Unit-Gitter.
- **Movement komplett zurückgesetzt:** nur Laufen, ein einfacher Sprung,
  Schwerkraft, Reibung. Kein Doppelsprung, Sprint, Long Jump, Wall Jump,
  Schwimmen, Klettern, Stampfen, Schild oder Dodge.
- **Fighting komplett Basic:** ein Angriffsknopf, Treffer = −1 HP +
  Knockback, von oben draufspringen, 3 K.O. gewinnen, ?-Cube = +1 HP.
  Keine Quick/Heavy, Kombos, Signatures oder Items.
- Modi: gegen einfache CPU oder 2 Spieler lokal. Touch, Tastatur und
  Controller (Basic). Map loopt.

## Steuerung

- P1: A/D laufen · W/Leertaste springen · F angreifen
- P2: ←/→ laufen · ↑ springen · . angreifen
- Touch: Buttons unten · Controller: Stick/D-Pad, A springen, X angreifen

## Struktur

- `docs/` – spielbare 2.0-Version (GitHub Pages, Branch `main`, Ordner `/docs`)
- `web/` – dieselbe Basic-Version (Capacitor-Vorbereitung bleibt liegen)
- `unity/`, `docs-unity/`, `referenzen/` – Altbestand, wird nicht ausgeliefert

Tests: `node docs/tests/basic.mjs`
