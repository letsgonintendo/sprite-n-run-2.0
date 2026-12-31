# online-182 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 181 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 423 schwache Slots
(min-IoU<0,34), 22 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5794, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-181 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
10 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Detektiv Pound Pos6 0,229->0,238 (Frame 96),
Rennfahrerin Ftilt Pos6 0,248->0,351 (Frame 104),
Ninja Pound Pos10 0,249->0,295 (Frame 101),
Magierin Ball Pos15 0,251->0,306 (Frame 100),
Ritter Slide Pos2 0,255->0,474 (Frame 100),
Cowboy Slide Pos4 0,256->0,779 (Frame 98),
Mori Hurt Pos4 0,256->0,304 (Frame 104),
Bollec Pound Pos6 0,256->0,270 (Frame 101),
Mori Pound Pos6 0,256->0,324 (Frame 105),
Rennfahrerin Slide Pos1 0,257->0,290 (Frame 105).
6 generierte verworfen, weil der Atlas besser war
(Ninja Pound Pos4 0,222->0,212),
(Mori Neutralkick Pos8 0,231->0,192),
(Bollec Neutralkick Pos4 0,247->0,200),
(Piratin Slide Pos2 0,256->0,213),
(Astronaut Duck Pos9 0,257->0,246),
(Roboter Slide Pos6 0,258->0,240) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
423 -> 425, min-IoU<0,25: 22 -> 21, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5794 -> 0,5795, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Mori Hurt Pos6 0,231.
CHAR_FRAME_BOX um die 10 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 1 Einträge
geändert: Rennfahrerin Ftilt 83,8x111,5 -> 90,2x111,5). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-182).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 182 gelb, frühere blau markiert):
screenshots/online-182-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-182-sprites.jpg, online-182-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-182-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (163 je
Baum, 326 gesamt, alle grün, inkl. neu online182
mit 23095 Assertions),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 182 übernommenen sind neu
generierte Einzelbilder; 425 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
