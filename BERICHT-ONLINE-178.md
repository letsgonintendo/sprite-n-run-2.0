# online-178 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 177 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 435 schwache Slots
(min-IoU<0,34; online-177-Bericht: 433, Zähldefinition
um 2 Slots abweichend, hier durchgehend eigene
Zählung), 61 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5795, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172 bis 177
übernommene Slots, die in online-177 verworfenen Slots
(Mori Hurt Pos1, Cyberpunk Hurt Pos12, Cyberpunk
Grab Pos2, Astronaut Ball Pos10, Rennfahrerin Slide
Pos6) und direkt benachbarte Slots innerhalb dieser
Auswahl wurden übersprungen, damit kein Slot doppelt
generiert wird; die in online-176 verworfenen Slots
(Ninja Pound Pos4/6, Roboter Duck Pos8, Detektiv
Pound Pos6, Mori Neutralkick Pos8, Astronaut Duck
Pos10) wurden nach Abstand erneut versucht.
10 übernommen als Frames 96+ in der 13./14./15.
Atlas-Zeile (Roboter neu 15 Zeilen, Astronaut neu 13
Zeilen, Cyberpunk 15 Zeilen, Loader zeilen-aware per
ceil(extra/8)):
Roboter Duck Pos8 0,228->0,357 (Frame 112),
Ninja Pound Pos6 0,230->0,237 (98),
Astronaut Duck Pos10 0,232->0,257 (96),
Astronaut Ball Pos11 0,237->0,322 (97),
Cyberpunk Hurt Pos4 0,238->0,296 (114),
Roboter Ball Pos11 0,238->0,443 (113),
Roboter Hurt Pos6 0,240->0,254 (114),
Rennfahrerin Upswing Pos6 0,241->0,295 (100),
Ritter Slide Pos12 0,241->0,270 (97),
Cyberpunk Ball Pos14 0,241->0,263 (115).
6 generierte verworfen, weil der Atlas besser war
(Ninja Pound Pos4 0,222->0,196, Detektiv Pound Pos6
0,229->0,203, Mori Neutralkick Pos8 0,231->0,162,
Bollec Duck Pos13 0,238->0,183, Cyberpunk Ftilt
Pos8 0,240->0,222, Rennfahrerin Neutralkick Pos10
0,241->0,166) — nicht ins Spiel übernommen, im
Generiert-Sheet als verworfen markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
435 -> 435 (übernommene Slots bleiben meist unter
0,34, Nachbar-Slots rutschen nach), min-IoU<0,25:
61 -> 48, <0,20: 1 -> 1, mittlere Nachbar-IoU
0,5795 -> 0,5796, schwächstes Nachbar-Paar 0,138
unverändert (Ninja Angriffs-Key -> Idle-Auslauf,
kein Zwischenbild-Slot). Nächste schwächste Stellen:
Leon Hurt Pos12 0,191 (generiert online-172), Mori
Hurt Pos1 0,200 (verworfen online-173/175/177),
Rennfahrerin Hurt Pos6 0,212 (generiert online-172),
Cyberpunk Hurt Pos12 0,212 (verworfen
online-173/175/177), Cyberpunk Slide Pos10 0,214
(generiert online-177), Ninja Neutralkick Pos6
0,221 (generiert online-174), Ninja Pound Pos4
0,222 (verworfen online-176/178), Detektiv Pound
Pos6 0,229 (verworfen online-176/178).
CHAR_FRAME_BOX um die 10 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 1 Eintrag
geändert: Astronaut Duck Breite 71,1->70,2). Frame 0
und Idle-Strip unverändert, Sprites überall neueste
(ASSET_VERSION online-178).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 178 gelb, frühere blau markiert):
screenshots/online-178-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-178-sprites.jpg, online-178-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-178-generiert1..4.webp
(Generierungs-Sheets). Sheets angesehen (Generiert
+ Generierungs-Sheets): gleicher Helm/Körper je
Zeile, generierte Posen sitzen zwischen den
Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (159 je
Baum, alle grün, inkl. neu online178 mit 22945
Assertions),
docs=web identisch. Atlanten web kodiert (WebP
q90), docs kopiert, identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
+ 13 (online-175) + 10 (online-176) + 11
(online-177) + 10 (online-178) sind neu generierte
Einzelbilder; 435 schwache Slots bleiben (eigene
Zählung), weil Keys selbst weit auseinanderliegen
und der Atlas keine nähere Pose hat.
NICHT gepusht.
