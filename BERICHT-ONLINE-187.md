# online-187 – Lauf-Flackern weg, Jogger/Sprinter, Peace bleibt

Leon 2026-12-31: Idle und Schlag-Animationen gut, aber
Charakter flackert stark beim Laufen. Arme beim Laufen wie
Jogger, beim Sprinten wie Sprinter (Smash-Referenz).
Bilder duerfen nicht flackern, muessen logisch aufeinander
folgen, fluessige Bewegung in allen Animationen.
Peace-Position nach Auswahl bleibt stehen.

## Ursache
Die 16-Schritt-Sequenzen fuellten Zwischenbilder per
Silhouetten-Aehnlichkeit aus fremden States: Leons Lauf
mischte Sprung/Fall/Lade-/Zielposen und einen anderen Helm
mit ca. 21 fps – das war das Flackern. Gleiches System in
allen Move-/State-/Angriffs-Tabellen aller 19 Charaktere.

## Fix
- Jede Animation zeigt nur ihre eigenen Bilder in
  logischer Reihenfolge (16-Schritt-Takt, eigene Posen
  gehalten, generierte eigene Zwischenbilder 96+ an ihrer
  Position). Keine Fremdbilder mehr, in keiner Animation.
- Leon neu generiert: 8 Jogger-Laufposen (Ellenbogen ca.
  90 Grad, Arme gegenlaeufig zu Beinen, aufrechte Haltung,
  Kontakt/Down/Passing/Push-off/Flug) und 4 Sprinter-
  Sprintposen (starke Vorlage, Wange-zu-Huefte-Armpumpen,
  Flugphase, Cape nicht abgeschnitten). Gleicher Helm/
  Halo, Silberhaar, Gold-Orange-Ruestung, blaues Cape,
  Armkanone, kein Gesicht. Atlas-Frames 6-11+96/97 Lauf,
  12-15 Sprint (16/17 ebenfalls Sprintposen).
- Ducken/Schild halten ihre Pose statt Zeit-Loop durch
  3 Posen.
- Peace: confirmPose haelt Peace (hold=true), Menues
  uebergeben confirm auch nach 0,9 s, nur ausgewaehlte
  Karte bleibt in Peace, andere Karten zurueck zu Idle.
- Hitbox folgt neuem Frame (Frame-Boxen Lauf/Sprint neu
  gemessen, Fussanker 4,5).

## Tests
docs 168/168, web 168/168 (neuer online187-Test: alle
19 x alle States nur eigene Bilder, Leon Jogger/Sprinter,
Duck/Schild Hold, Peace bleibt, Hitbox/Fussanker).
Historische Tests auf eigene-Bilder-Logik umgestellt.

## Ehrlich offen
Nur Leon bekam neue Lauf/Sprint-Posen; andere Charaktere
nutzen ihre eigenen vorhandenen Key-Posen ohne Fremd-
Zwischenbilder (Arme dort nicht neu generiert).
Generierte Atlas-Posen, kein Rig/Mesh, nicht frame-exakt.
Leons Geraete-Urteil zum Lauf-Gefuehl steht aus.
