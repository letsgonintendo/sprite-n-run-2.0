# online-197 Ein Körper für alle Animationen

## Leons Anweisung
Alle Lauf- und Sprint-Animationen so ändern, dass nicht
mehrere Beine, Arme und Oberkörper darüber oder dahinter
animiert werden, sondern alles von einem Körper mit
2 Beinen, 2 Armen und einem Kopf ausgeführt wird.

## Umsetzung
- Ursache entfernt: Das zusätzliche hintere Beinband
  (`drawRearInside`) wurde über den eigentlichen Körper
  gezeichnet und erzeugte ein weiteres Beinpaar.
- `drawBody` zeichnet jetzt genau einen Atlas-Frame.
  Dieser eine Körper hat 2 Beine, 2 Arme und 1 Kopf.
- Gilt für Lauf, Sprint, Leiter und alle anderen
  Animationen aller Charaktere, weil alle denselben
  Draw-Pfad nutzen.
- Keine zusätzlichen Beine, Arme oder Oberkörper
  darüber oder dahinter. Effekte, Lasso und Gegenstände
  bleiben getrennte Objekte und sind keine Körperteile.
- Gang-Loop, Armwinkel, langsamere Bewegung, Angriffe,
  Hits, Fastfall, Neutral Quick, YouTube Mode und
  Map Editor unverändert.
- Neuer Test `online197.mjs` prüft Ein-Körper-Spec,
  genau einen Atlas-Draw und kein `drawRearInside`.

## Ehrliche Grenzen
- Generierte Atlas-Posen, kein Rig/Mesh, nicht
  frame-exakt. Einzelne Posen können anatomisch
  schwächer sein, aber es wird kein zweiter Körper
  darüber/dahinter gezeichnet.
- Kein Geräte-Playtest.

## Map-Editor Vorschau
- Vorschau-Leiste oben im Viewport, standardmäßig
  16:9 gelockt.
- Verhältnisse: 16:9, 16:10, 4:3, 9:16, 10:16, 3:4.
- Auflösung manuell in Pixeln einstellbar; bei Lock
  rechnet die andere Seite automatisch mit.
- Anzeige wird auf verfügbare Breite heruntergerechnet,
  immer ganze Pixel, ab .5 nach oben und darunter
  nach unten (round half up).
- Einstellung wird im Editor-Entwurf gespeichert.
