# online-176 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 175 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 445 schwache Slots
(min-IoU<0,34), 84 mit <0,25, 2 mit <0,20, mittlere
Nachbar-IoU 0,5794, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172 bis 175
übernommene Slots, die in online-175 verworfenen Slots
(Mori Hurt Pos1, Cyberpunk Hurt Pos12, Cyberpunk
Slide Pos10) und direkt benachbarte Slots innerhalb
dieser Auswahl wurden übersprungen, damit kein Slot
doppelt generiert wird; der in online-172/174
verworfene Slot (Bollec Slide Pos6) wurde nach Abstand
erneut versucht und diesmal klar übernommen.
10 übernommen als Frames 96+ in der 13./14.
Atlas-Zeile (Cowboy neu mit Extra-Zeile, 15
Charaktere mit Extra-Zeile, Cyberpunk/Roboter
14 Zeilen, Loader zeilen-aware per ceil(extra/8)):
Bollec Slide Pos6 0,193->0,450 (Frame 97),
Rennfahrerin Slide Pos4 0,222->0,297 (99),
Can Duck Pos2 0,224->0,340 (102),
Magierin Slide Pos1 0,224->0,280 (98),
Mori Hurt Pos6 0,224->0,231 (101),
Can Duck Pos4 0,228->0,274 (103),
Roboter Ball Pos6 0,230->0,495 (109),
Cowboy Slide Pos2 0,231->0,260 (96),
Roboter Hurt Pos9 0,233->0,275 (110),
Bollec Neutralkick Pos6 0,233->0,307 (98).
6 generierte verworfen, weil der Atlas besser war
(Ninja Pound Pos4 0,222->0,195, Roboter Duck Pos8
0,228->0,184, Detektiv Pound Pos6 0,229->0,160,
Ninja Pound Pos6 0,230->0,164, Mori Neutralkick
Pos8 0,231->0,153, Astronaut Duck Pos10
0,232->0,188) — nicht ins Spiel übernommen, im
Generiert-Sheet als verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
445 -> 442, min-IoU<0,25: 84 -> 72, <0,20:
2 -> 1, mittlere Nachbar-IoU 0,5794 -> 0,5794
(gerundet gleich), schwächstes Nachbar-Paar 0,138
unverändert (Ninja Angriffs-Key -> Idle-Auslauf,
kein Zwischenbild-Slot). Auch Nachbar-Slots
verbessern sich mit. Nächste schwächste Stellen:
Leon Hurt Pos12 0,191 (generiert online-172),
Mori Hurt Pos1 0,200 (verworfen online-173/175),
Rennfahrerin Hurt Pos6 0,212 (generiert online-172),
Cyberpunk Hurt Pos12 0,212 (verworfen
online-173/175), Cyberpunk Slide Pos9/10 0,213
(Pos9 generiert online-174, Pos10 verworfen
online-175), Ninja Neutralkick Pos6 0,221
(generiert online-174), Ninja Pound Pos4 0,222
(verworfen online-176), Roboter Duck Pos7/8 0,228
(Pos7 generiert online-175, Pos8 verworfen
online-176).
CHAR_FRAME_BOX um die 10 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run). Frame 0 und
Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-176).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 176 gelb, frühere blau markiert):
screenshots/online-176-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-176-sprites.jpg, online-176-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-176-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen
(Generiert + Generierungs-Sheet 1/3): gleicher
Helm/Körper je Zeile, generierte Posen sitzen
zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (157 je
Baum, alle grün, inkl. neu online176 mit 22813 Assertions),
docs=web identisch. Gefunden/behoben: Klammerfehler
in INBETWEEN_176 (weak20) vor den Sheets gefunden
und behoben; Atlanten web kodiert (WebP q90), docs
kopiert, identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
+ 13 (online-175) + 10 (online-176) sind neu
generierte Einzelbilder; 442 schwache Slots bleiben
(eigene Zählung), weil Keys selbst weit
auseinanderliegen und der Atlas keine nähere Pose hat.
NICHT gepusht.
