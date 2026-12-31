# online-174 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172/173 bleiben: 16 Schritte, Keys fest,
Angriffe Phasen 5/6/5, Progress-Drittel exakt,
Hold-Steal nicht über Phasengrenzen, zyklische States
über Rück-Zwischenbilder, Ball/Screw ohne Stand 83,
Spin pi/8, Bohrer gerade Frame 0, Lasso in Hand,
Hitbox=Frame, festes Scaling, kein Morph/Ghosting,
kein Gesicht/Maske, Körper ohne Effekte, keine
Duplikate, Helm/Körperteile optisch gleich, nur
Position/Animation ändert sich.
Ausgangslage: eigene Nachzählung aller 19x21 States
(Silhouetten-IoU Alpha>128, nur Zwischenbild-Slots,
zyklische States inkl. Rück-Paar): 451 schwache Slots
(min-IoU<0,34), 110 mit <0,25, 20 mit <0,20, mittlere
Nachbar-IoU 0,5788, schwächstes Paar 0,138 (Bericht
online-173: 452/110/20, Zählweise leicht anders).
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172/173
generierte Slots und direkt benachbarte Slots wurden
übersprungen, damit kein Slot doppelt generiert wird.
15 übernommen als Frames 96+ in der 13./14.
Atlas-Zeile (Cyberpunk jetzt 14 Zeilen/106 Frames,
Loader zeilen-aware per ceil(extra/8), 13 Charaktere
mit Extra-Zeile):
Ninja Neutralkick Pos6 0,155->0,221 (Frame 96),
Cyberpunk Slide Pos6 0,163->0,485 (101),
Mori Slide Pos2 0,171->0,340 (99),
Cyberpunk Sprint Pos15 0,172->0,226 (102),
Can Slide Pos6 0,177->0,325 (98),
Roboter Duck Pos9 0,178->0,262 (102),
Can Hurt Pos12 0,179->0,268 (99),
Can Slide Pos10 0,190->0,235 (100),
Cyberpunk Duck Pos15 0,193->0,280 (103),
Mori Slide Pos4 0,193->0,685 (100),
Cyberpunk Slide Pos9 0,197->0,213 (104),
Magierin Slide Pos7 0,198->0,485 (97),
Roboter Ball Pos2 0,199->0,341 (103),
Rennfahrerin Hurt Pos7 0,201->0,251 (97),
Cyberpunk Slide Pos4 0,202->0,506 (105).
1 generierte verworfen, weil der Atlas besser war
(Bollec Slide Pos6 0,193->0,159) — nicht ins Spiel
übernommen, im Generiert-Sheet als verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
451 -> 445, min-IoU<0,25: 110 -> 97, <0,20:
20 -> 3, mittlere Nachbar-IoU 0,5788 -> 0,5791,
schwächstes Nachbar-Paar 0,138 unverändert (Ninja
Angriffs-Key -> Idle-Auslauf, kein Zwischenbild-Slot).
Auch Nachbar-Slots verbessern sich mit. Nächste
schwächste Stellen: Leon Hurt Pos12 0,191 (generiert
online-172), Bollec Slide Pos6 0,193 (verworfen 174),
Cyberpunk Sprint Pos14 0,199, Mori Hurt Pos1 0,200
(verworfen online-173), Roboter Duck Pos7/8 0,205.
CHAR_FRAME_BOX um die 15 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; Formel vorher
399/399 gegen online-173 verifiziert). Frame 0 und
Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-174).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 174 gelb, frühere blau markiert):
screenshots/online-174-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-174-sprites.jpg, online-174-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-174-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen
(Generiert + Slide): gleicher Helm/Körper je Zeile,
generierte Posen sitzen zwischen den Nachbarn,
Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (155 je
Baum, alle grün, inkl. neu online174 mit 22716
Assertions), docs=web identisch. Gefunden/behoben:
Magenta-Key frass zuerst die lila Magierin-Pose an
(min(R,B)-G zu hoch bei Lila), Key auf reines
Magenta verschärft (min(R,B)>180), danach Magierin
0,198->0,485 und alle Zellen neu gemessen; ein
docs-Atlas war durch einen abgebrochenen
Encoding-Lauf 0 Byte, Atlanten aus Git wiederher-
gestellt und sauber neu kodiert (web kodiert, docs
kopiert, identisch); Atlas-Zeilen-Formel von fest
13 auf 12+ceil(extra/8) verallgemeinert (Cyberpunk
14 Zeilen), Alt-Tests online172/173 angepasst.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
sind neu generierte Einzelbilder; 445 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
