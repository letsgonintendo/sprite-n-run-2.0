# online-180 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 179 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 431 schwache Slots
(min-IoU<0,34), 37 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5795, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-179 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
10 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Bollec Duck Pos13 0,238->0,394 (Frame 99),
Cyberpunk Ftilt Pos8 0,240->0,287 (Frame 118),
Rennfahrerin Neutralkick Pos10 0,241->0,369 (Frame 102),
Cyberpunk Jump Pos1 0,246->0,407 (Frame 119),
Marek Ball Pos15 0,246->0,358 (Frame 101),
Ritter Slide Pos9 0,246->0,462 (Frame 98),
Roboter Sprint Pos2 0,247->0,394 (Frame 116),
Ninja Neutralkick Pos4 0,247->0,265 (Frame 99),
Cyberpunk Run Pos15 0,248->0,319 (Frame 120),
Bollec Pound Pos4 0,248->0,413 (Frame 100).
6 generierte verworfen, weil der Atlas besser war
(Ninja Pound Pos4 0,222->0,179),
(Detektiv Pound Pos6 0,229->0,201),
(Mori Neutralkick Pos8 0,231->0,218),
(Bollec Neutralkick Pos4 0,247->0,223),
(Rennfahrerin Ftilt Pos6 0,248->0,245),
(Ninja Pound Pos10 0,249->0,205) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
431 -> 424, min-IoU<0,25: 37 -> 26, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5795 -> 0,5796, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Detektiv Pound Pos6 0,229.
CHAR_FRAME_BOX um die 10 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 7 Einträge
geändert: Bollec Pound 76,6x103,3 -> 82,9x103,3; Bollec Duck 73x89,3 -> 76,6x89,3; Ninja Neutralkick 90,2x111,5 -> 85,2x111,5; Rennfahrerin Neutralkick 89,7x108,8 -> 93,3x108,8; Cyberpunk Ftilt 87,9x111,5 -> 88,4x111,5; Cyberpunk Run 85,2x110,1 -> 97,9x110,1; Cyberpunk Ladder 85,2x110,1 -> 97,9x110,1). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-180).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 180 gelb, frühere blau markiert):
screenshots/online-180-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-180-sprites.jpg, online-180-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-180-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (161 je
Baum, 322 gesamt, alle grün, inkl. neu online180
mit 23038 Assertions),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 180 übernommenen sind neu
generierte Einzelbilder; 424 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
