# online-177 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 176 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 440 schwache Slots
(min-IoU<0,34; online-176-Bericht: 442, Zähldefinition
um 2 Slots abweichend, hier durchgehend eigene
Zählung), 72 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5794, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172 bis 176
übernommene Slots, die in online-176 verworfenen Slots
(Ninja Pound Pos4/6, Roboter Duck Pos8, Detektiv
Pound Pos6, Mori Neutralkick Pos8, Astronaut Duck
Pos10) und direkt benachbarte Slots innerhalb dieser
Auswahl wurden übersprungen, damit kein Slot doppelt
generiert wird; die in online-173/175 verworfenen
Slots (Mori Hurt Pos1, Cyberpunk Hurt Pos12,
Cyberpunk Slide Pos10) wurden nach Abstand erneut
versucht.
11 übernommen als Frames 96+ in der 13./14./15.
Atlas-Zeile (Cyberpunk neu 15 Zeilen, Can neu 14
Zeilen, Roboter 14 Zeilen, Loader zeilen-aware per
ceil(extra/8)):
Cyberpunk Slide Pos10 0,213->0,214 (Frame 110),
Roboter Dodge Pos6 0,233->0,463 (111),
Marek Ball Pos14 0,234->0,244 (97),
Can Hurt Pos1 0,234->0,266 (104),
Marek Neutralkick Pos10 0,234->0,288 (98),
Cyberpunk Pound Pos6 0,235->0,272 (111),
Cyberpunk Sprint Pos7 0,236->0,261 (112),
Cyberpunk Jump Pos10 0,236->0,321 (113),
Can Slide Pos7 0,236->0,598 (105),
Waldläuferin Duck Pos14 0,238->0,420 (97),
Ninja Ftilt Pos12 0,238->0,268 (97).
5 generierte verworfen, weil der Atlas besser war
(Mori Hurt Pos1 0,200->0,164, Cyberpunk Hurt Pos12
0,212->0,210, Cyberpunk Grab Pos2 0,235->0,146,
Astronaut Ball Pos10 0,237->0,202, Rennfahrerin
Slide Pos6 0,237->0,156) — nicht ins Spiel
übernommen, im Generiert-Sheet als verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
440 -> 433, min-IoU<0,25: 72 -> 61, <0,20:
1 -> 1, mittlere Nachbar-IoU 0,5794 -> 0,5795,
schwächstes Nachbar-Paar 0,138 unverändert (Ninja
Angriffs-Key -> Idle-Auslauf, kein Zwischenbild-Slot).
Auch Nachbar-Slots verbessern sich mit. Nächste
schwächste Stellen: Leon Hurt Pos12 0,191 (generiert
online-172), Mori Hurt Pos1 0,200 (verworfen
online-173/175/177), Rennfahrerin Hurt Pos6 0,212
(generiert online-172), Cyberpunk Hurt Pos12 0,212
(verworfen online-173/175/177), Cyberpunk Slide
Pos10 0,214 (generiert online-177), Ninja
Neutralkick Pos6 0,221 (generiert online-174), Ninja
Pound Pos4 0,222 (verworfen online-176), Roboter
Duck Pos7/8 0,228 (Pos7 generiert online-175, Pos8
verworfen online-176).
CHAR_FRAME_BOX um die 11 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run). Frame 0 und
Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-177).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 177 gelb, frühere blau markiert):
screenshots/online-177-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-177-sprites.jpg, online-177-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-177-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen
(Generiert + Slide + Generierungs-Sheets 1-4):
gleicher Helm/Körper je Zeile, generierte Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (158 je
Baum, alle grün, inkl. neu online177 mit 22882
Assertions), docs=web identisch. Gefunden/behoben:
Magenta-Key Sheet 1 (Hot-Pink statt Magenta) über
Eckfarben-Sampling behoben; Klammerfehler in
INBETWEEN_177 (weak20) vor den Tests gefunden und
behoben; FULLPOWER_SPEC-Version auf online-177
nachgezogen (3 Tests je Baum rot, danach grün); Atlanten web kodiert (WebP q90), docs
kopiert, identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
+ 13 (online-175) + 10 (online-176) + 11
(online-177) sind neu generierte Einzelbilder; 433
schwache Slots bleiben (eigene Zählung), weil Keys
selbst weit auseinanderliegen und der Atlas keine
nähere Pose hat.
NICHT gepusht.
