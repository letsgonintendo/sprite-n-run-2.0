# online-173 — Weniger Stop-Motion: Kontinuität weiter, schwache Slots neu generiert
Regeln online-172 bleiben: 16 Schritte, Keys fest,
Angriffe Phasen 5/6/5, Progress-Drittel exakt,
Hold-Steal nicht über Phasengrenzen, zyklische States
über Rück-Zwischenbilder, Ball/Screw ohne Stand 83,
Spin pi/8, Bohrer gerade Frame 0, Lasso in Hand,
Hitbox=Frame, festes Scaling, kein Morph/Ghosting,
kein Gesicht/Maske, Körper ohne Effekte, keine
Duplikate, Helm/Körperteile optisch gleich, nur
Position/Animation ändert sich.
Ausgangslage: 443 schwache Slots nach online-172
(Bericht online-172). Eigene Nachzählung aller
19x21 States (Silhouetten-IoU Alpha>128, nur
Zwischenbild-Slots, zyklische States inkl. Rück-
Paar): 458 schwache Slots (min-IoU<0,34),
120 mit <0,25, 30 mit <0,20, mittlere Nachbar-IoU
0,578, schwächstes Paar 0,132. Die Differenz zu
443 ist die Zählweise; verglichen wird unten
innerhalb derselben Zählung.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Verworfen aus online-172
(Ninja Neutralkick, Can Hurt/Slide, Bollec Slide,
Mori Ball) nicht erneut versucht.
13 übernommen als Frames 96+ in der 13. Atlas-Zeile
(jetzt 12 Charaktere mit 13. Zeile):
Cyberpunk Ball Pos6 0,132->0,426 (Frame 98),
Roboter Pound Pos6 0,139->0,313 (98),
Roboter Ball Pos10 0,142->0,240 (99),
Cyberpunk Slide Pos7 0,146->0,179 (99),
Mori Slide Pos6 0,161->0,322 (97),
Mori Ball Pos14 0,166->0,874 (98),
Waldläuferin Ball Pos14 0,174->0,521 (96),
Roboter Duck Pos10 0,179->0,180 (100),
Can Slide Pos9 0,188->0,190 (96),
Cyberpunk Dodge Pos12 0,194->0,291 (100),
Can Slide Pos4 0,198->0,653 (97),
Roboter Neutralkick Pos8 0,204->0,249 (101),
Marek Neutralkick Pos8 0,214->0,266 (96).
3 generierte verworfen, weil der Atlas besser war
(Cyberpunk Hurt Pos12 0,212->0,167, Mori Hurt Pos1
0,200->0,192, Ninja Pound Pos4 0,222->0,198) —
nicht ins Spiel übernommen, im Generiert-Sheet als
verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
458 -> 452, min-IoU<0,25: 120 -> 110, <0,20:
30 -> 20, mittlere Nachbar-IoU 0,578 -> 0,579,
schwächstes Nachbar-Paar 0,132 -> 0,138. Auch
Nachbar-Slots verbessern sich mit (z. B. Roboter
Ball Pos11 war 0,142). Nächste schwächste Stellen:
Ninja Neutralkick Pos6 0,155, Cyberpunk Slide Pos6
0,163, Mori Slide Pos2 0,171, Cyberpunk Sprint
Pos15 0,172, Can Slide Pos6 0,177 (verworfen 172),
Can Hurt Pos12 0,179 (verworfen 172).
CHAR_FRAME_BOX um die 13 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run). Frame 0 und
Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-173).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 173 gelb, 172 blau markiert):
screenshots/online-173-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-173-sprites.jpg, online-173-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-173-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen
(Generiert + Slide/Ball): gleicher Helm/Körper je
Zeile, generierte Posen sitzen zwischen den
Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (154 je
Baum, alle grün, inkl. neu online173 mit 22664
Assertions), docs=web identisch. Gefunden/behoben:
Angriffs-Pool-Test nahm Frames <96 an, generierte
Neutralkick-Frames 96/101 sind jetzt erlaubt
(Pool >=18 und < Atlas-Frames, ebenso online141
Frame-Check); Frame-Box-Append landete zuerst
verschachtelt im letzten Eintrag (Regex traf
Eintrags- statt Array-Klammer), korrigiert und
Frame-Box-Längen = Atlas-Frames verifiziert;
State-Box-Parser zählte zuerst falsch (erstes [[),
korrigiert und Envelope-Formel gegen online-172
verifiziert (399/399 gleich), danach 3 Envelope-
Einträge durch neue Frames geändert.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) sind neu
generierte Einzelbilder; 452 schwache Slots bleiben
(eigene Zählung), weil Keys selbst weit auseinander-
liegen und der Atlas keine nähere Pose hat.
NICHT gepusht.
