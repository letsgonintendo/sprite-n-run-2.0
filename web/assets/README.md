# Assets

Die V4-Grafik ist eigenständige Pixel-Art, definiert als Pixel-Maps in
`src/pixelart.js` (eine Zeichenkette pro Pixelzeile, Palette daneben).
Der Renderer macht daraus zur Laufzeit Sprites mit Nearest-Neighbour-
Skalierung.

`assets/sprites/*.png` sind Exporte derselben Maps als Sprite Sheets
(astronaut, ninja, flame, tiles, enemies, items), erzeugt mit:

```
python3 tools/gen-sprites.py
```

V6: Gegner neu gezeichnet (walker, turtle, shell, ghost, spiky, flyer,
plant, lavaBubble; eigene `enemies`-Palette in `src/pixelart.js`). Das
Skript validiert die Maps (Zeilenlängen, Paletten-Keys) und erzeugt
zusätzlich einen beschrifteten Kontaktbogen
(`assets/sprites/contact-sheet.png`, Ziel per `--contact PATH` änderbar).

Zum Ändern eines Sprites die Pixel-Map in `src/pixelart.js` editieren
und den Export erneut laufen lassen. Animationsnamen (idle, walkA/B,
jump, fall, crouch, sneakA/B, skid, pound, stun, win) sind der Vertrag
zwischen Gameplay und Grafik; `src/assets.js` ist das Manifest.
