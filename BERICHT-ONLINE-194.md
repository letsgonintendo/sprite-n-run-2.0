# online-194 YouTube Mode Kategorie

## Leons Anweisung
„Der Knopf für den YouTube Zugriff soll standardmäßig ausgeblendet sein.
Man kann es in den Einstellungen an machen als Toggle Kategorie,
YouTube Mode an aus.“

## Umsetzung
- Neue eigene Kategorie **YouTube Mode** in den Einstellungen
  (Hauptmenü und Pause über Einstellungen erreichbar).
- Darin ein Toggle **YouTube Mode: Aus/An**, Standard **Aus**.
- Aus: ▶ YouTube-Knopf ist im Menü und im Spiel ausgeblendet,
  auch der Miniplayer bleibt versteckt und lässt sich nicht öffnen.
  Ein alter gespeicherter Miniplayer-Stand startet nicht mehr.
- An: Knopf wird sofort eingeblendet, Miniplayer funktioniert wie
  bisher (Link, letztes Video, minimieren, frei bewegen/verformen).
- Die Wahl wird gespeichert (Auto-Save) und bleibt in folgenden
  Versionen erhalten. Nur ein ausdrücklich gespeichertes An zählt;
  Altstand ohne Feld ist Aus.
- „YouTube parallel“ in Audio bleibt als eigene Audio-Einstellung
  bestehen und wurde nicht entfernt.

## Ehrliche Grenzen
- Kein Geräte-Playtest; geprüft per Tests und Code.
- Externes iOS-Bild-in-Bild startet weiterhin iOS/YouTube selbst,
  nicht die Website.

## Bein-Korrektur (gleiche Version)
- Hinteres Bein (Innenseite) wird vor dem vorderen Bein
  (Außenseite) gezeichnet: Körper/Frontbein zuerst, dann
  hinteres Innenbein als dunkleres Beinband der Gegenphase
  auf der hinteren X-Seite darüber. Gilt auch für Leon.
- Leon Lauf/Sprint-Loop von 16 auf 32 Schritte verlängert:
  erste Hälfte hinteres Bein A mit vorderem Bein kombiniert,
  zweite Hälfte beginnt mit vertauschten Positionen.
- Beine wechseln die Positionsanimation; auf der X-Achse
  (nicht Y-Achse) nimmt jedes Bein die Anfangsposition des
  anderen ein: A startet vorne/+X, B hinten/-X, nach halbem
  Loop A auf B-Anfang-X und B auf A-Anfang-X.
- Ehrlich: keine neuen Posen generiert, kein Rig/Mesh;
  vorhandene A/B-Posen kombiniert und Beinband kompositiert.
  Andere Charaktere bekommen dieselbe Zeichenreihenfolge,
  ihre Posen wurden nicht neu generiert.
