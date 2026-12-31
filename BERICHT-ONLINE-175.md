# online-175 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 174 bleiben: 16 Schritte, Keys fest,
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
zyklische States Run/Sprint/Idle/Duck/Shield/Victory/
Drink/Ball inkl. Rück-Paar): 447 schwache Slots
(min-IoU<0,34), 97 mit <0,25, 3 mit <0,20, mittlere
Nachbar-IoU 0,5791, schwächstes Paar 0,138 (Bericht
online-174: 445/97/3, Zählweise leicht anders).
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172 bis 174
übernommene Slots, der in online-174 verworfene Slot
(Bollec Slide Pos6) und direkt benachbarte Slots
innerhalb dieser Auswahl wurden übersprungen, damit
kein Slot doppelt generiert wird; in online-173
verworfene Slots (Mori Hurt Pos1, Cyberpunk Hurt
Pos12) wurden nach einer Runde Abstand erneut
versucht.
13 übernommen als Frames 96+ in der 13./14.
Atlas-Zeile (Cyberpunk und Roboter jetzt 14 Zeilen,
Loader zeilen-aware per ceil(extra/8), 14 Charaktere
mit Extra-Zeile):
Cyberpunk Sprint Pos14 0,199->0,359 (Frame 106),
Roboter Duck Pos7 0,205->0,228 (104),
Roboter Dodge Pos1 0,211->0,276 (105),
Wikingerin Slide Pos7 0,212->0,334 (97),
Roboter Sprint Pos1 0,213->0,313 (106),
Cyberpunk Hurt Pos10 0,216->0,240 (107),
Cyberpunk Sprint Pos12 0,216->0,730 (108),
Cyberpunk Slide Pos1 0,219->0,493 (109),
Rennfahrerin Sprint Pos15 0,220->0,277 (98),
Roboter Ball Pos3 0,220->0,491 (107),
Roboter Hurt Pos10 0,220->0,233 (108),
Can Ball Pos9 0,220->0,298 (101),
Bollec Sprint Pos1 0,221->0,298 (96).
3 generierte verworfen, weil der Atlas besser war
(Mori Hurt Pos1 0,200->0,159, Cyberpunk Hurt Pos12
0,212->0,105, Cyberpunk Slide Pos10 0,213->0,211) —
nicht ins Spiel übernommen, im Generiert-Sheet als
verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
447 -> 445, min-IoU<0,25: 97 -> 84, <0,20:
3 -> 2, mittlere Nachbar-IoU 0,5791 -> 0,5794,
schwächstes Nachbar-Paar 0,138 unverändert (Ninja
Angriffs-Key -> Idle-Auslauf, kein Zwischenbild-Slot).
Auch Nachbar-Slots verbessern sich mit. Nächste
schwächste Stellen: Leon Hurt Pos12 0,191 (generiert
online-172), Bollec Slide Pos6 0,193 (verworfen
online-172/174), Mori Hurt Pos1 0,200 (verworfen
online-173/175), Rennfahrerin Hurt Pos6 0,212
(generiert online-172), Cyberpunk Hurt Pos12 0,212
(verworfen online-173/175), Cyberpunk Slide Pos9/10
0,213 (Pos9 generiert online-174, Pos10 verworfen
online-175).
CHAR_FRAME_BOX um die 13 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; Formel vorher
399/399 gegen online-174 verifiziert). Frame 0 und
Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-175).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 175 gelb, frühere blau markiert):
screenshots/online-175-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-175-sprites.jpg, online-175-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-175-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen
(Generiert + Sprint): gleicher Helm/Körper je Zeile,
generierte Posen sitzen zwischen den Nachbarn,
Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (156 je
Baum, alle grün, inkl. neu online175 mit 22750
Assertions), docs=web identisch. Gefunden/behoben:
Klammerfehler in INBETWEEN_175 (weak20) vor den
Sheets gefunden und behoben; Atlanten web kodiert
(WebP q90), docs kopiert, identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
+ 13 (online-175) sind neu generierte Einzelbilder;
445 schwache Slots bleiben (eigene Zählung), weil
Keys selbst weit auseinanderliegen und der Atlas
keine nähere Pose hat.
NICHT gepusht.
