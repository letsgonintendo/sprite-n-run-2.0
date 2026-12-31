# online-184 — Weniger Stop-Motion: Kontinuität weiter, schwächste Slots neu generiert
Regeln online-172 bis 183 bleiben: 16 Schritte, Keys fest,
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
Drink/Ball inkl. Rück-Paar): 414 schwache Slots
(min-IoU<0,34), 21 mit <0,25, 1 mit <0,20, mittlere
Nachbar-IoU 0,5801, schwächstes Paar 0,138.
Nächste 16 schwächste Slots neu generiert (4 Sheets
à 4 Posen, Referenz = Vorgänger/Nachfolger desselben
Charakters, Magenta-Key, Despill, grösste Komponente,
Nachbar-Höhe, Fussanker 246, Mitte 128, keine
Effekte, kein Gesicht). Bereits übernommene Slots
(Frames 96+) und die in online-183 verworfenen Slots
wurden übersprungen, damit kein Slot doppelt
generiert wird; ältere verworfene Slots wurden nach
Abstand erneut versucht.
11 übernommen als Frames 96+ in der 13./14./15./16.
Atlas-Zeile (Loader zeilen-aware per ceil(extra/8)):
Bollec Neutralkick Pos4 0,247->0,253 (Frame 103),
Rennfahrerin Slide Pos7 0,249->0,276 (Frame 108),
Piratin Slide Pos2 0,256->0,378 (Frame 97),
Astronaut Duck Pos9 0,257->0,316 (Frame 98),
Roboter Slide Pos6 0,258->0,353 (Frame 119),
Marek Pound Pos6 0,261->0,287 (Frame 103),
Astronaut Neutralkick Pos8 0,262->0,320 (Frame 99),
Cyberpunk Sprint Pos10 0,262->0,380 (Frame 125),
Cyberpunk Run Pos9 0,263->0,338 (Frame 126),
Ninja Uppercut Pos8 0,263->0,410 (Frame 102),
Ritter Slide Pos6 0,265->0,392 (Frame 102).
5 generierte verworfen, weil der Atlas besser war
(Ninja Pound Pos4 0,222->0,184),
(Mori Neutralkick Pos8 0,231->0,217),
(Cyberpunk Slide Pos12 0,263->0,211),
(Ninja Pound Pos14 0,264->0,244),
(Marek Neutralkick Pos7 0,264->0,209) — nicht ins
Spiel übernommen, im Generiert-Sheet als verworfen
markiert.
Ergebnis Audit (gleiche Zählung): schwache Slots
414 -> 410, min-IoU<0,25: 21 -> 18, <0,20: 1 -> 1,
mittlere Nachbar-IoU 0,5801 -> 0,5802, schwächstes
Nachbar-Paar 0,138 (Ninja Angriffs-Key
-> Idle-Auslauf, kein Zwischenbild-Slot). Nächste
schwächste Stellen: Leon Hurt Pos12 0,191, Mori Hurt Pos1 0,203, Rennfahrerin Hurt Pos6 0,212, Cyberpunk Hurt Pos12 0,212, Cyberpunk Slide Pos10 0,214, Ninja Neutralkick Pos6 0,221, Ninja Pound Pos4 0,222, Mori Hurt Pos6 0,231.
CHAR_FRAME_BOX um die 11 neuen Frames erweitert
(Alpha>128 gemessen), CHAR_STATE_BOX-Envelope aller
16-Schritt-States neu gemessen (max Frame-w/h, cx
der breitesten Pose, min bottomGap, Ball/Screw
Spezialform unverändert, Ladder=Run; 4 Einträge
geändert: Bollec Neutralkick 84,7x105,6 -> 91,1x105,6; Astronaut Neutralkick 82,5x104,7 -> 97x111,5; Astronaut Duck 70,2x86,1 -> 87,5x86,1; Ninja Uppercut 92x111 -> 92x111,5). Frame 0 und Idle-Strip
unverändert, Sprites überall neueste
(ASSET_VERSION online-184).
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames 184 gelb, frühere blau markiert):
screenshots/online-184-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-184-sprites.jpg, online-184-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-184-generiert1..4.webp
(Generierungs-Sheets). Generiert-Sheet angesehen:
gleicher Helm/Körper je Zeile, übernommene Posen
sitzen zwischen den Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (165 je
Baum, 330 gesamt, alle grün, inkl. neu online184
mit 23335 Assertions; die Test-Blöcke für
online-180 bis 184 wurden hier nachträglich
vollständig eingefügt, sie fehlten in den
Tests 180-183 durch einen falschen Einfüge-Anker),
docs=web identisch (src, tests, index, sw).
Atlanten web kodiert (WebP q90), docs kopiert,
identisch.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters, nur die
in online-172 bis 184 übernommenen sind neu
generierte Einzelbilder; 410 schwache
Slots bleiben (eigene Zählung), weil Keys selbst
weit auseinanderliegen und der Atlas keine nähere
Pose hat.
NICHT gepusht.
