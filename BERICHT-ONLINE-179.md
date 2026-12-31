# online-179 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 178 bleiben: 16 Schritte, Keys fest,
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
(min-IoU<0,34), 48 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5796, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits in online-172 bis 178
übernommene Slots und die in online-178 verworfenen
Slots (Ninja/Detektiv Pound, Mori/Rennfahrerin
Neutralkick, Bollec Duck Pos13, Cyberpunk Ftilt)
wurden übersprungen, damit kein Slot doppelt
generiert wird; die in online-177 verworfenen Slots
(Mori Hurt Pos1, Cyberpunk Hurt Pos12, Cyberpunk
Grab Pos2, Rennfahrerin Slide Pos6) wurden nach
Abstand erneut versucht.
10 übernommen als Frames 96+ in der 13./15.
Atlas-Zeile (Cyberpunk/Roboter 15 Zeilen, Can 14,
Loader zeilen-aware per ceil(extra/8)):
Mori Hurt Pos1 0,200->0,203 (Frame 102),
Cyberpunk Dodge Pos9 0,242->0,362 (116),
Cowboy Slide Pos6 0,242->0,334 (97),
Cyberpunk Ball Pos13 0,243->0,410 (117),
Leon Ball Pos4 0,243->0,349 (97),
Marek Ball Pos13 0,244->0,291 (99),
Magierin Duck Pos15 0,245->0,359 (99),
Rennfahrerin Neutralkick Pos8 0,245->0,254 (101),
Marek Pound Pos4 0,246->0,284 (100),
Roboter Hurt Pos4 0,246->0,316 (115).
6 generierte verworfen, weil der Atlas besser war
(Cyberpunk Hurt Pos12 0,212->0,192, Cyberpunk Grab
Pos2 0,235->0,193, Rennfahrerin Slide Pos6
0,237->0,161, Bollec Duck Pos14 0,238->0,164,
Rennfahrerin Ftilt Pos10 0,244->0,201,
Rennfahrerin Fall Pos1 0,246->0,233) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
435 -> 431, min-IoU<0,25: 48 -> 37, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5796 -> 0,5795 (praktisch
gleich: alte Frames duplizierten oft einen Nachbarn
fast, hohe IoU auf einer und niedrige auf der
anderen Seite; die neuen Zwischenbilder balancieren
beide Seiten aus, min-IoU steigt), schwächstes
Nachbar-Paar 0,138 unverändert (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191
(generiert online-172), Mori Hurt Pos1 0,203
(generiert online-179), Rennfahrerin Hurt Pos6
0,212 (generiert online-172), Cyberpunk Hurt Pos12
0,212 (verworfen online-173/175/177/179),
Cyberpunk Slide Pos10 0,214 (generiert online-177),
Ninja Neutralkick Pos6 0,221 (generiert online-174),
Ninja Pound Pos4 0,222 (verworfen online-176/178),
Detektiv Pound Pos6 0,229 (verworfen
online-176/178).
CHAR_FRAME_BOX um die 10 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 1 Eintrag
geändert: Rennfahrerin Neutralkick 79,8x104,2 ->
89,7x108,8). Frame 0 und Idle-Strip unverändert,
Sprites überall neueste (ASSET_VERSION online-179).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 179 gelb, frühere blau markiert):
screenshots/online-179-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-179-sprites.jpg, online-179-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-179-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (160 je
Baum, 320 gesamt, alle grün, inkl. neu online179
mit 23008 Assertions), docs=web identisch (src,
tests, index, sw). Atlanten web kodiert (WebP
q90), docs kopiert, identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur
11 (online-172) + 13 (online-173) + 15 (online-174)
+ 13 (online-175) + 10 (online-176) + 11
(online-177) + 10 (online-178) + 10 (online-179)
sind neu generierte Einzelbilder; 431 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
