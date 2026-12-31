# online-170 — Weniger Stop-Motion: alle Animationen 12 Schritte, schwache Zwischenbilder/Posen neu
Angriffe (Ftilt/Uppercut/Upswing/Neutralkick/Charge)
9 -> 12 Schritte (4 je Phase Lead/Key/Follow, 5 echte
Zwischenbilder je Angriff zwischen jedem Key-Paar plus
Idle-Recovery-Auslauf, Hold-Steal stiehlt nicht ueber
Phasengrenzen 3/7). Schwache Zwischenbilder neu
gewaehlt (37 ersetzt: Idle/Run/Sprint-Bilder und
min-IoU<0,34, u.a. Neutralkick ohne Trittpose, Leon/
Waldlaeuferin/Samurai Neutralkick Duplikat Frame 0).
Bewegung (Run/Sprint/Jump/Fall/Pound/Grab/Slide/Dodge/
Ladder) und Rest-States (Idle/Duck/Shield/Victory/
Drink/Hurt/Wall/Ball/Screw) ebenfalls 9 -> 12 Schritte
(je 3 neue Zwischenbilder, 912 neue Zwischenbild-
Wahlen, Silhouetten-IoU-Audit aller 19x96 Frames,
semantische Pools, keine Duplikate in der Sequenz,
zyklische States schliessen ueber Rueck-Zwischenbilder
statt Loop-Sprung/Ping-Pong, Ball/Screw ohne Stand-
Frame 83, Ball-Spin pi/6 = 12 Schritte je Drehung).
Kontinuitaet: Helm/Koerperteile bleiben optisch gleich,
nur Position/Animation aendert sich - Zwischenbilder
sind eigene Atlas-Posen desselben Charakters, Koerper
ohne Effekte, kein Morph/Ghosting, kein Gesicht/Maske.
Schwache Angriffs-Posen neu generiert (1 Sheet,
Magenta-Key, gleiches Design, Nachbar-Hoehe, Fussanker
246, Mitte 128, keine Effekte): Cowboy/Piratin/
Magierin Neutralkick 51 (Tritt jetzt lesbar statt
Ruecken/Arm), Can/Eduard Neutralkick 49 (Knie-Ausholen
statt schon Volltritt), Cyberpunk Ftilt 34 (Lunge
statt Hock-Blob), Piratin Ftilt 33 (Slash statt duenn
seitlich), Detektiv Neutralkick 52 (Bein-Rueckzug).
Magenta-Fringe/Fragmente bereinigt (Piratin 51).
FPS proportional angepasst, Zyklusdauer erhalten
(Idle 9,33, Duck 16, Shield 14,67, Ladder 24), Gait
distanzbasiert 12 Schritte je Gangzyklus.
CHAR_FRAME_BOX der 7 geaenderten Atlanten und
CHAR_STATE_BOX-Envelope aller 12-Schritt-States neu
gemessen (Alpha>128, drawH 116, Hitbox=Frame, festes
Scaling, kein Cut). Lasso in Hand: Anker aller 6
Grab-Zwischenbilder neu alpha-gemessen, Grab-Hold =
Hold-Key 69. Bohrer gerade Pose Frame 0 (keine Kugel,
Arme angelegt, Beine gestreckt, 180 sofort) unveraendert
geprueft. Sprites ueberall neueste (ASSET_VERSION
online-170, Idle-Strip unveraendert, Frame 0 gleich).
Sprite-Sheets je fertiger Animation (19x12):
screenshots/online-170-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-170-sprites.jpg, online-170-neue-posen.jpg und
online-170-generiert.webp (Generierungs-Sheet).
Debugging: alle Tests docs+web gelaufen (151 je Baum,
alle gruen, inkl. neu online170 mit 12811 Assertions),
alte 9-Schritt-Assertions auf 12-Schritt-Spec
aktualisiert, docs=web identisch. Gefunden/behoben:
Duck-Fragment-Frames (Mori/Bollec 73, Ritter/Samurai
74) waeren ueber neue Zwischenbilder zurueckgekommen -
ausgeschlossen; Grab-Hold zeigte Zwischenbild statt
Hold-Key; Ball-Spin pi/4 passte nicht zu 12 Schritten.
Ehrlich: Zwischenbilder sind eigene Atlas-Posen, keine
neu generierten Einzelbilder je Schritt; einzelne
Zwischenbilder kommen aus anderen Posen-Reihen
desselben Charakters. NICHT gepusht.
