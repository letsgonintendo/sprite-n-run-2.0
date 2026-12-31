# online-181 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 180 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 424 schwache Slots
(min-IoU<0,34), 26 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5796, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-180 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
9 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Cyberpunk Grab Pos2 0,235->0,366 (Frame 121),
Rennfahrerin Pound Pos12 0,249->0,312 (Frame 103),
Can Dodge Pos1 0,250->0,364 (Frame 106),
Mori Ball Pos3 0,250->0,271 (Frame 103),
Ninja Pound Pos7 0,252->0,260 (Frame 100),
Roboter Ftilt Pos12 0,253->0,276 (Frame 117),
Ritter Ball Pos15 0,255->0,272 (Frame 99),
Marek Ball Pos10 0,255->0,369 (Frame 102),
Cyberpunk Run Pos10 0,255->0,263 (Frame 122).
7 generierte verworfen, weil der Atlas besser war
(Cyberpunk Hurt Pos12 0,212->0,155),
(Rennfahrerin Slide Pos6 0,237->0,151),
(Rennfahrerin Ftilt Pos10 0,244->0,132),
(Rennfahrerin Fall Pos1 0,246->0,230),
(Roboter Neutralkick Pos12 0,250->0,217),
(Magierin Ball Pos14 0,251->0,248),
(Rennfahrerin Neutralkick Pos7 0,254->0,238) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
424 -> 423, min-IoU<0,25: 26 -> 22, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5796 -> 0,5794, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Detektiv Pound Pos6 0,229.
CHAR_FRAME_BOX um die 9 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 5 Einträge
geändert: Ninja Pound 92,4x111 -> 109,7x111; Roboter Ftilt 81,6x111 -> 109,7x111; Cyberpunk Run 97,9x110,1 -> 97,9x111,5; Cyberpunk Grab 87,9x110,1 -> 91,5x110,1; Cyberpunk Ladder 97,9x110,1 -> 97,9x111,5). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-181).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 181 gelb, frühere blau markiert):
screenshots/online-181-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-181-sprites.jpg, online-181-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-181-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (162 je
Baum, 324 gesamt, alle grün, inkl. neu online181
mit 23065 Assertions),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 181 übernommenen sind neu
generierte Einzelbilder; 423 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
