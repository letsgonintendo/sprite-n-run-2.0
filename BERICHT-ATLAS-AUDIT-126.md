# Atlas-Audit 126 — Gesichter / Waffen / Posen (alle 19 Charaktere)

Stand: Snapshot der Atlanten vom 2026-12-31 01:30 UTC (02:30 CET),
`docs/assets/chars/*-atlas.webp`. Keine Code-/Asset-Aenderung, kein Commit.

## Methode

- Raster aus `docs/src/art.js` (`LEON_ATLAS.anims`, fuer alle 19 gleich):
  8x12 Zellen; idle 0-5, run 6-11, sprint 12-17, ftilt 30-35,
  upwhirl 48-53, grab 66-71.
- Pro Charakter ein Kontakt-Sheet mit allen 36 Frames dieser 6 Animationen
  erzeugt (Leon Zelle 256, alle anderen 192; Sheets nur in
  `/tmp/atlas-audit-126/sheets/<id>.png`, nicht im Repo) und jedes Sheet
  als Bild angesehen. Zusaetzlich Kopf-Zooms (Frames 0/32/68) fuer die
  unsicheren Faelle Wikingerin/Cowboy/Can/Cyberpunk/Waldlaeuferin/
  Piratin/Magierin.
- Alpha-Bounding-Boxen nur als Hilfsbeleg (Randberuehrung); Posenhoehe ist
  nicht gleich Skala (Ducken/Knien ist niedriger), deshalb zaehlt der
  visuelle Befund.
- Geprueft wurde nur, was auf den Sheets zu sehen ist. Andere Animationen
  (jump/charge/shield/slide usw.) wurden nicht auditiert.
- Waehrend des Audits (01:28-01:29 UTC) wurden mehrere Atlanten parallel
  neu geschrieben; bollec/cowboy/magierin waren dabei zeitweise 0 Bytes
  gross (nicht-atomares Schreiben). Auditiert wurde der danach stabile
  Snapshot; Hashes waren um 01:31 UTC unveraendert gegenueber dem Snapshot.

## Schweregrade

- **Hoch**: Leon-Regel verletzt (sichtbares Gesicht), Skalen-/Clipping-
  Fehler oder Pose fuer die Animation unbrauchbar.
- **Mittel**: Pose-Semantik falsch/inkonsistent, aber lesbar.
- **Niedrig**: nur Feinheiten. (Kein Charakter ohne Befund.)

## Ergebnis pro Charakter

| Charakter | Gesicht sichtbar? (Regel: nein, Maske/Tuch, max. Augen/Haare) | Waffe logisch in Hand? | Posen-Semantik / Fehler | Schwere |
|---|---|---|---|---|
| leon | Nein — weisse Maske/Helm, Halo | Teilweise — keine Handwaffe, Armkanone integriert (ftilt 30-32 logisch am Arm) | **Skalensturz**: ftilt 30 gross → 33-35 ca. halb so gross (Ducken/Laufen statt Ueberkopfhieb); upwhirl 48-53 winzig, stehender Kick statt Wirbel, 51 Ruecken; grab 66 gross → 67-71 winzig. **Nachbar-Fragmente** (Cape-Splitter rechts in 3, 4, 6-10, 30, 32, 66-71), sprint 12-17 am Zellrand angeschnitten mit Fremdfragmenten. Idle extrem schmal Seitenprofil | **Hoch** |
| mori | Nein — Helm, gruener Visier-Schlitz | Nein — Faust, keine Waffe sichtbar | run 6-11 und sprint 12-17 praktisch identisch; ftilt gerader Punch statt Ueberkopfhieb; upwhirl 48 geduckt mit hellgrauem Artefakt an den Fuessen, 49 Kick, 50-53 kopfueber Drehung (plausibel), 52/53 fast Duplikat; grab beide Arme vor, plausibel. Skala stabil, kein Clipping | Mittel |
| can | Nein — Ushanka + tuerkise Maske/Visier, keine Haut (Zoom bestaetigt) | Nein — Faeuste | idle 3-5 geht in Gehen/Laufen ueber; run/sprint fast identisch; ftilt Ueberkopf-Fausthieb plausibel; upwhirl 48-51 stehender hoher Sidekick, 52-53 Stand+Punch, kein Wirbel; grab einarmig punch-artig, 69-70 Faeuste unten ohne Reichweite; sprint 17 kleiner | Mittel-Hoch |
| marek | Nein — taktischer Helm, oranges Visier | Nein — kein Gewehr, Faeuste | idle 2-5 laeuft bereits; sprint 13-15 hoher Kick statt Sprint, 16-17 Ducken/Landung; ftilt Arm hoch, 34 beide Arme hoch (Siegpose), kein Ueberkopfhieb; upwhirl Stand-Punch, nur 52 Kick; grab 67 Kriechen, 69-71 Knien/Hurt, nur 66/68 greif-aehnlich. Fuss oft exakt an Zellunterkante, sichtbar nicht abgeschnitten | Hoch |
| bollec | Nein — blauer Helm, Visier | Nein — Faeuste, kein Geraet in Hand | idle schmal Seitenprofil, fast Duplikate; run 6-7 noch Stand, erst 8-11 Anlauf; ftilt inkohaerent (30 Punch, 31 beide Arme hoch + Sprung, 32 Guard, 33 Diagonal-Punch); upwhirl Stand-Punch, 53 Kriechen; grab nur 66-67 Reichweite, 68-71 Idle-Stand ohne Greifen | Hoch |
| eduard | Nein — weisse Maske, roter Mohawk (Haare ok) | Nein — Faeuste | idle fast Duplikate; run und sprint praktisch identische Posen; ftilt horizontaler Punch statt Ueberkopfhieb; upwhirl hoher Sidekick, fast Duplikate, keine Drehung; grab geschlossene Faust statt offener Greifhand. Skala stabil | Mittel |
| astronaut | Nein — dunkles Helmvisier | Nein — Faeuste | run 6-7 Gehen/Idle; ftilt 30-31 beide Arme hoch (Siegpose), 32-35 Punch/Zeigen; upwhirl Stand-Punch, 50 Arme verschraenkt; grab inkohaerent (67 Guard, 68 Arm hoch, 70 Diagonal-Stretch, 71 Knien); grab 66 beruehrt linken+rechten Zellrand | Hoch |
| ninja | Nein — Maske/Helm, rote Augen | Nein in Hand — Katana nur auf dem Ruecken, ftilt Faust | idle schmal Duplikate; run 6-7 Idle-Stand; run/sprint aehnlich; ftilt Lauf-Punch statt Ueberkopfhieb; upwhirl 48-49 Kick, 50-53 eingerollte Ballpose (Wirbel-Andeutung, deutlich breiter); grab beide Arme vor, gut | Mittel |
| cowboy | Teilweise — Hut, hautfarbene Gesichtspartie ohne Zuege (Zoom), keine Augen/Mund erkennbar | Ja — Pistole logisch in Hand, ftilt 32-35 Zielen | ftilt ist Schusspose statt Ueberkopfhieb, 30-31 Arm hoch; run 6-7 Idle/Gehen; upwhirl Cape-Wirbel/Ruecken 50-51, 52-53 deutlich kleiner; grab 66 Knien+Reach, 67-69 kein Greifen, 70-71 Ruecken/Cape-Ball | Hoch |
| waldlaeuferin | **Ja** — Hautgesicht unter Kapuze, Augen/Nase/Mund (bes. 48-52, 66-71; Zoom bestaetigt) | Ja, aber verschwindet — Bogen meist logisch in Hand, fehlt run 10-11 und sprint 12-16; Pfeil schwebt losgeloest 66/69 | idle 5 Rueckenansicht; run 6-9 Idle/Gehen, 11 Kapuze weg + riesige Haarmasse (Designbruch); ftilt Bogen-Zielen nach oben, deutlich kleiner; upwhirl Bogen-Zielen statt Wirbel, 53 liegend/gefallen; grab = Bogen spannen, kein Greifen | **Hoch** |
| piratin | **Ja** — klares Hautgesicht, Augen/Mund, lange Haare (Zoom bestaetigt) | Ja, aber verschwindet — Saebel logisch in Hand, fehlt sprint 12-17 und run 10 | run 6-7 Idle; sprint 13 Flip/kopfueber, 14-16 Ducken; ftilt Ueberkopf-Saebel gut, aber 31 Knien, 32-34 kleiner; upwhirl Stand-Saebelstoss-Duplikate, 50 Ruecken, 53 liegend/Slide; grab Saebelstoss statt Greifen | **Hoch** |
| ritter | Nein — Helm, blaue Augen im Visier | Ja — Schwert logisch in Hand, sprint 16-17 winzig/verschwindet | run 8-9 Idle/Gehen mitten im Lauf; ftilt gerader Schwertstoss statt Ueberkopfhieb; upwhirl Cape-Ball/Drehung, plausibelster Wirbel im Set, fast Duplikate; grab 66 sitzend/gefallen, 67-71 Ausfall mit Schwert, keine Greifhand | Mittel-Hoch |
| roboter | Nein — Roboter-Helm/Visier | Nein — Faeuste | idle dreht Front/Seite, Duplikate; sprint 12 Kriech/Slide am Boden; ftilt Arm hoch (30-31, 35) / Punch (32-34); upwhirl Stand-Punch, 50 Ruecken, 51 Fall-Kick, 53 weiter Spagat; grab Zeigen/Punch, 68 kleiner geduckt | Mittel-Hoch |
| magierin | **Ja** — Hautgesicht unter Hexenhut, Haare (Zoom bestaetigt) | Nein — kein Stab/Zauberstab, leere zeigende Hand | run 6-7 Idle, 11 Ducken; sprint 12 sitzend/geduckt am Boden; ftilt Arm hoch/Zeigen, 34-35 kleiner geduckt (30 beruehrt Zelloberkante); upwhirl Zeigen statt Wirbel, 50 Ruecken, 53 liegend; grab Ausfall+Zeigen, kein Greifen | **Hoch** |
| samurai | Nein — Kabuto + Menpo-Maske | Ja — Katana logisch (idle/run in Scheide an Huefte, ftilt Ueberkopfhieb gut; Zweitklinge an Huefte bleibt) | run 6 Idle; ftilt 35 Knien; upwhirl Stand-Katanastoss-Duplikate, 50 Ruecken ohne Kabuto-Hoerner, 53 kleiner geduckt; grab Katanastoss statt Greifen, 71 Ueberkopf mit Schwertspitze am oberen Zellrand | Mittel-Hoch |
| wikingerin | Teilweise — Hoernerhelm + Zoepfe, in idle 0 kleine Haut-Gesichtspartie im Profil (Zoom), keine klaren Zuege | Ja — Axt logisch in Hand; ftilt 35 ploetzlich zwei Aexte | run 6-7 Idle; ftilt kleiner, 32 Ruecken; upwhirl Axt-Ueberkopfschwung statt Wirbel, 53 gefallen/Spagat; grab Axtschwung statt Greifen, 66 klein kriechend. Magenta-Saum an der Silhouette | Mittel-Hoch |
| detektiv | Nein — Hut + Maske, goldene Augen | Teilweise — grosse Kanone/Gewehr nur ftilt 30-32 ueber Kopf in Haenden, verschwindet 33-35 (Punch/Zeigen), sonst nirgends | idle 5 Ruecken; run wechselt Idle/Lauf (6, 8, 9, 11 Idle); ftilt 30-32, 34-35 beruehren Zelloberkante; upwhirl Zeigen-Duplikate statt Wirbel; grab geduckt mit Reichweite, plausibel | Mittel-Hoch |
| rennfahrerin | Nein — Rennhelm/Visier | Nein — Faeuste | idle schmal Duplikate; run/sprint aehnlich; ftilt Arm hoch 30-31, Hochkick 32, Punch 33-35; upwhirl Zeigen/Punch, 52 vertikaler Spagat-Kick, 53 gefallen; grab Punch-Reichweite, geschlossene Faust | Mittel |
| cyberpunk | **Ja** — Hautgesicht im Profil mit Bart, pinker Mohawk (Zoom bestaetigt) | Nein — Faeuste | run 6-7 Idle; run/sprint aehnlich; ftilt 30 Punch, 31-35 kleiner Idle/Guard; upwhirl Idle dann Arm hoch, 53 geduckt/gefallen; grab Punch, dann Knien, 71 Kriechen | **Hoch** |

## Muster ueber alle 19

1. **Gesichter**: 4x klar ja (waldlaeuferin, piratin, magierin, cyberpunk),
   2x teilweise (cowboy, wikingerin), 13x nein (Maske/Helm/Visier).
   Die 4 klaren Faelle verletzen die Leon-Regel direkt.
2. **Waffen**: Nur 6 Charaktere halten ihre Waffe durchgehend logisch in
   der Hand (cowboy, waldlaeuferin, piratin, ritter, samurai, wikingerin)
   — und auch dort verschwindet sie in einzelnen Reihen (Bogen/Saebel im
   Sprint, Schwert im Sprint winzig, zweite Axt aus dem Nichts).
   Ninja traegt das Katana nur auf dem Ruecken, Detektiv hat die Kanone
   nur in 3 ftilt-Frames, Leon eine integrierte Armkanone. 10 Charaktere
   (mori, can, marek, bollec, eduard, astronaut, roboter, magierin,
   rennfahrerin, cyberpunk) haben gar keine Waffe — Faust/Zeigen.
3. **upwhirl ist fast nie ein Wirbel**: Stand-Punch/Zeigen/Waffenstoss/
   Sidekick bei 16 von 19. Ausnahmen mit Drehungs-Andeutung: mori
   (kopfueber), ninja (Ballpose), ritter (Cape-Ball).
4. **grab greift selten**: meist Waffenstoss, Punch oder Zeigen.
   Beide Arme nach vorn nur bei mori und ninja. Haeufig enden grab/upwhirl
   mit Knien/Kriechen/Liegen (z. B. bollec 53, cowboy 70-71, marek 67-71,
   cyberpunk 71) — wirkt wie falsch zugeordnete Land-/Hurt-/Victory-
   Posen in diesen Reihen (auch ftilt-Siegposen: marek 34, astronaut
   30-31, bollec 31).
5. **idle/run/sprint-Grenzen verwischt**: idle laeuft los (can, marek),
   run beginnt mit Idle-Stand (bollec, ninja, cowboy, piratin,
   magierin, wikingerin, cyberpunk u. a.), run und sprint sind bei
   mori/can/eduard/ninja/rennfahrerin/cyberpunk kaum unterscheidbar.
   Rueckenansichten in idle 5 (waldlaeuferin, detektiv) und upwhirl 50
   (piratin, magierin, roboter, samurai, cowboy).
6. **Skala/Clipping**: Am schlimmsten leon (Skalensturz ftilt/upwhirl/grab,
   Nachbar-Fragmente, Sprint angeschnitten). Sichtbares Kleinerwerden
   sonst v. a. cowboy upwhirl/grab, piratin/waldlaeuferin ftilt,
   cyberpunk ftilt/upwhirl, wikingerin ftilt/grab 66. Zelloberkante
   beruehrt: detektiv ftilt, magierin 30, marek run 8-9. Magenta-Saum
   (Chroma-Key-Rest) an vielen Silhouetten, am deutlichsten wikingerin,
   detektiv, cyberpunk, rennfahrerin.
7. **Duplikate statt Animation**: idle und mehrere Reihen sind fast
   identische Frames (eduard, rennfahrerin, cyberpunk idle; upwhirl-
   Duplikate bei piratin, samurai, detektiv, astronaut).

## Ehrliche Grenzen

- Nur die 6 genannten Animationen (36 Frames/Charakter) wurden angesehen,
  nicht der ganze 96-Frame-Atlas und nicht das Spiel selbst.
- „Waffe logisch“ ist am sichtbaren Design gemessen (z. B. Samurai ohne
  Katana in der Hand waere unlogisch); ob ein Charakter laut Design
  ueberhaupt eine Handwaffe haben soll, steht nicht in den Atlanten.
- Skalenangaben sind visueller Vergleich innerhalb des Sheets, keine
  Messung im Spiel (dort kommen Draw-Groesse/Anker dazu).
