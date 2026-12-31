# online-185 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 184 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 410 schwache Slots
(min-IoU<0,34), 18 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5802, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-184 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
9 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Roboter Sprint Pos15 0,265->0,329 (Frame 120),
Bollec Slide Pos1 0,266->0,356 (Frame 104),
Bollec Dodge Pos6 0,266->0,340 (Frame 105),
Cyberpunk Duck Pos12 0,266->0,341 (Frame 127),
Piratin Slide Pos7 0,268->0,319 (Frame 98),
Wikingerin Slide Pos2 0,268->0,287 (Frame 98),
Can Dodge Pos2 0,268->0,549 (Frame 108),
Can Hurt Pos13 0,268->0,407 (Frame 109),
Magierin Slide Pos4 0,268->0,365 (Frame 101).
7 generierte verworfen, weil der Atlas besser war
(Cyberpunk Hurt Pos12 0,212->0,151),
(Rennfahrerin Ftilt Pos10 0,244->0,197),
(Roboter Neutralkick Pos12 0,250->0,177),
(Rennfahrerin Neutralkick Pos7 0,254->0,162),
(Cyberpunk Neutralkick Pos10 0,266->0,261),
(Waldlaeuferin Slide Pos6 0,267->0,249),
(Ninja Upswing Pos10 0,267->0,156) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
410 -> 405, min-IoU<0,25: 18 -> 18, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5802 -> 0,5802, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Mori Hurt Pos6 0,231.
CHAR_FRAME_BOX um die 9 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 4 Einträge
geändert: Can Dodge 81,1x104,2 -> 79,3x104,2; Bollec Slide 77x103,3 -> 85,6x103,3; Bollec Dodge 73x103,3 -> 68,9x103,3; Cyberpunk Duck 79,3x106,5 -> 91,1x106,5). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-185).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 185 gelb, frühere blau markiert):
screenshots/online-185-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-185-sprites.jpg, online-185-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-185-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (166 je
Baum, 332 gesamt, alle grün, inkl. neu online185
mit 23392 Assertions),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 185 übernommenen sind neu
generierte Einzelbilder; 405 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
