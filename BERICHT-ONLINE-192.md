# online-192 Beine abwechselnd vorne/hinten, feste Tiefe

## Leons Korrektur
- Das andere Bein muss auch immer abwechselnd vorne sein.
- Beine gehen von der Pose vorne in die Pose nach hinten, fuer alle Animationen.
- Danach dasselbe rueckwaerts: Bein winkelt sich wieder an und zieht sich nach vorne.
- Dadurch wechseln die Beine ihre Positionen, aber nicht Vordergrund/Hintergrund.
- Das Vordergrund-Bein ueberdeckt bei Ueberlappung immer das hintere Bein.

## Umsetzung
- Schrittposition und Tiefenlage sind jetzt getrennte Begriffe:
  - Schrittposition: vorne -> Passing -> hinten -> angewinkelte Rueckfuehrung -> vorne.
  - Tiefenidentitaet: Nahbein/Aussenseite bleibt innerhalb einer Blickrichtung immer Vordergrund; Fernbein/Innenseite bleibt immer Hintergrund.
- Beide Beine nutzen dieselbe Animation um einen halben Zyklus versetzt. Ist das Nahbein vorne, ist das Fernbein hinten; spaeter ist das Nahbein hinten und das Fernbein vorne. Die Tiefenordnung tauscht dabei nicht.
- Jedes Bein folgt kontinuierlich der Standphase von vorne nach hinten und danach der Schwungphase angewinkelt zurueck nach vorne; kein Sprung von hinten direkt in die Frontpose.
- Zeichenreihenfolge in allen Animationen: Fernbein/Hintergrund -> Koerper -> Nahbein/Vordergrund. Das ganze naechste Gangbild wird nicht mehr ueber den Koerper geblendet; Zwischenbilder werden getrennt fuer Fernbein hinten und Nahbein vorne gezeichnet.
- Aussenseite/Innenseite aus online-191 passt dazu so: Aussenseite ist das feste Nahbein im Vordergrund, Innenseite das feste Fernbein im Hintergrund. „Vorne/hinten“ beschreibt nur noch die Schrittposition, nicht die Zeichenebene.
- Umdrehen: gemeinsame Achse/Paper-Look und richtiger Arm vorne bleiben. Nach der Kante wird die andere Koerperhaelfte gezeigt; deren Nahbein ist dann der feste Vordergrund dieser Blickrichtung.
- Arme diagonal zu den Beinen, Fastfall-Fenster und Neutral Quick 2,5x aus online-190/191 unveraendert.
- Hitbox folgt weiterhin dem gezeichneten Hauptframe; Beinzonen sind auf die Frame-Box geclippt.

## Ehrliche Grenzen
- Keine neuen Posen generiert und kein Rig/Mesh. Leon Lauf/Sprint nutzt vorhandene eigene Posen, jetzt mit getrennter Fern-/Nahbein-Zeichenlogik kompositiert.
- Andere Charaktere bekommen dieselbe Tiefen-/Gegenphasen-Logik; ihre Atlas-Posen wurden nicht einzeln neu kompositiert.
- Nicht frame-exakt, kein Geraete-Playtest.
