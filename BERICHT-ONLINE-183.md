# online-183 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 182 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 425 schwache Slots
(min-IoU<0,34), 21 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5795, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-182 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
12 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Rennfahrerin Slide Pos6 0,237->0,249 (Frame 106),
Detektiv Pound Pos7 0,238->0,242 (Frame 97),
Rennfahrerin Fall Pos1 0,246->0,259 (Frame 107),
Roboter Dodge Pos10 0,259->0,385 (Frame 118),
Mori Slide Pos9 0,259->0,332 (Frame 106),
Mori Ball Pos6 0,259->0,535 (Frame 107),
Mori Ball Pos4 0,260->0,632 (Frame 108),
Ritter Duck Pos1 0,260->0,466 (Frame 101),
Cyberpunk Sprint Pos6 0,261->0,684 (Frame 123),
Cyberpunk Ball Pos9 0,261->0,359 (Frame 124),
Can Slide Pos2 0,261->0,424 (Frame 107),
Bollec Sprint Pos2 0,261->0,748 (Frame 102).
4 generierte verworfen, weil der Atlas besser war
(Cyberpunk Hurt Pos12 0,212->0,149),
(Rennfahrerin Ftilt Pos10 0,244->0,095),
(Roboter Neutralkick Pos12 0,250->0,224),
(Rennfahrerin Neutralkick Pos7 0,254->0,243) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
425 -> 414, min-IoU<0,25: 21 -> 21, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5795 -> 0,5801, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Mori Hurt Pos6 0,231.
CHAR_FRAME_BOX um die 12 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 3 Einträge
geändert: Detektiv Pound 75,2x110,6 -> 94,7x110,6; Rennfahrerin Fall 79,8x103,8 -> 79,8x109,2; Cyberpunk Sprint 98,3x105,1 -> 98,3x103,8). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-183).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 183 gelb, frühere blau markiert):
screenshots/online-183-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-183-sprites.jpg, online-183-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-183-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (164 je
Baum, 328 gesamt, alle grün, inkl. neu online183
mit 23131 Assertions),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 183 übernommenen sind neu
generierte Einzelbilder; 414 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
