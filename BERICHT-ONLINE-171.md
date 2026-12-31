# online-171 — Weniger Stop-Motion: alle Animationen 16 Schritte, Kontinuität, schwache Zwischenbilder neu
Alle Haupt-Animationen 12 -> 16 Schritte (je 4 neue
Zwischenbilder, 1596 neue Zwischenbild-Wahlen über
19 Charaktere x 21 States, Ladder=Run und Screw=Ball
als 22./23. Animation): Angriffe (Ftilt/Uppercut/
Upswing/Neutralkick/Charge) Phasen 5/6/5 statt 4/4/4,
Keys fest an 0,3,5,9,11,14 plus Idle-Recovery-Auslauf
an 15, Progress-Drittel exakt auf die Phasen
abgebildet (progressU), Hold-Steal stiehlt nicht über
Phasengrenzen 4/10. Bewegung (Run/Sprint/Pound/Grab/
Slide/Dodge) Keys fest an 0,3,5,8,11,13 (Grab-Hold 69
und Pound-Key 63 bei Progress 0,5), Jump/Fall Keys an
0,5,11 plus Auslauf (Jump endet Fall-Start 21). Rest-
States (Idle/Duck/Shield/Victory/Drink/Hurt/Wall/
Ball/Screw/Ladder) Keys fest (3-Key-States an 0,5,11,
Idle an 0,3,5,8,11,13, Hurt 84/85/86/0 an 0,5,11,15,
Wall 18->19), zyklische States schliessen über Rück-
Zwischenbilder statt Loop-Sprung/Ping-Pong, Ball/Screw
ohne Stand-Frame 83, Ball-Spin pi/8 = 16 Schritte je
Drehung.
Kontinuität: Helm/Körperteile bleiben optisch gleich,
nur Position/Animation ändert sich — Zwischenbilder
sind eigene Atlas-Posen desselben Charakters, Körper
ohne Effekte, kein Morph/Ghosting, kein Gesicht/Maske,
keine Duplikate in der Sequenz. Auswahl per
Silhouetten-IoU-Audit aller 19x96 Frames (nächste Pose
zwischen den Nachbarn, semantische Pools: kein Kick
im Idle, Guard-Posen im Shield, kein Ball im Duck,
Angriffs-Zwischenbilder >= Frame 18). Schwache
Zwischenbilder neu gewählt: 54 ersetzt (min-IoU<0,34
und bessere Alternative im Pool, v.a. Slide 16, Hurt
14, Shield 7, Pound 4, Wall 3), 249 schwache Stellen
geprüft, Rest ohne bessere Alternative im Pool.
Cyberpunk Jump-Auslauf 21 als semantischer Fall-Start
bewusst behalten statt ersetzt. Neue Zwischenbilder
min-IoU im Mittel 0,485.
FPS proportional angepasst (x16/12), Zyklusdauer
erhalten (Idle 12,44, Duck 21,33, Shield 19,56,
Ladder 32, Angriffe 32, Dodge/Screw 35,56), Gait
distanzbasiert 16 Schritte je Gangzyklus.
CHAR_STATE_BOX-Envelope aller 16-Schritt-States neu
gemessen (204 Einträge geändert, Alpha>128, drawH
116, Hitbox=Frame, festes Scaling, kein Cut, Ball/
Screw Spezialform unverändert, Ladder=Run). Lasso in
Hand: Anker aller 10 Grab-Zwischenbilder neu alpha-
gemessen (vorderste Hand/Waffe Band y40-175), Grab-
Hold = Hold-Key 69. Bohrer gerade Pose Frame 0 (keine
Kugel, Arme angelegt, Beine gestreckt, 180 sofort)
unverändert geprüft. Sprites überall neueste
(ASSET_VERSION online-171, Idle-Strip unverändert,
Frame 0 gleich, keine neuen Atlas-Dateien nötig).
Sprite-Sheets je fertiger Animation (19x16):
screenshots/online-171-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-171-sprites.jpg und
online-171-schwache-neu.jpg (54 alte->neue
Zwischenbilder mit IoU alt->neu). Sheets angesehen
(Ftilt/Run): gleicher Helm/Körper je Zeile, Verlauf
lesbar.
Debugging: alle Tests docs+web gelaufen (152 je Baum,
alle grün, inkl. neu online171 mit 15385 Assertions),
alte 12-Schritt-Assertions auf 16-Schritt-Spec
aktualisiert, docs=web identisch. Gefunden/behoben:
Pound/Run/Grab-Key-Positionen in Alt-Tests falsch
als Angriffs-Keys angenommen; Cyberpunk Jump-Auslauf
wäre durch ein schwaches Zwischenbild ersetzt worden
— wiederhergestellt; Idle/Victory/Drink/Shield-Pools
für 16 Schritte um stehende Posen erweitert (sonst
Pool erschöpft).
Ehrlich: Zwischenbilder sind eigene Atlas-Posen,
keine neu generierten Einzelbilder je Schritt;
einzelne Zwischenbilder kommen aus anderen Posen-
Reihen desselben Charakters (wie online-170). Die
mittlere Nachbar-IoU bleibt ähnlich (0,552 -> 0,542
über mehr Paare), der Gewinn ist die Schrittzahl
(+33 % Bilder je Zyklus bei gleicher Dauer).
NICHT gepusht.
