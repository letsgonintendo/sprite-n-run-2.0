# online-169 — Zwischenbilder Rest-States 9 Schritte, schwache Posen neu, Envelope neu gemessen
Idle/Duck/Shield/Victory/Drink/Hurt/Ladder/Wall/Ball/
Screw aller 19 auf 9 Schritte (echte Atlas-Zwischen-
bilder, Silhouetten-IoU-Audit aller 19x96 Frames,
semantische Pools: kein Kick im Idle, Guard-Posen im
Shield, kein Ball/Stand im Duck, Koerper ohne Effekte,
kein Morph/Ghosting, keine Duplikate in der Sequenz).
Zyklische States (Idle/Duck/Shield/Victory/Drink)
schliessen ueber Rueck-Zwischenbilder zum ersten Key
statt Ping-Pong/Loop-Sprung; Hold-Steal stiehlt jetzt
auch ueber die Loop-Grenze. Hurt endet im Idle-Auslauf
Frame 0, Wall folgt vy-Progress 18->19 in 9 Schritten,
Ladder = Run-9-Schritt-Sequenz, Ball/Screw Tuck-Zyklus
78-82 ohne Stand-Frame 83 (Screw vorher 83 stehend),
Ball-Frame folgt Spin feiner (pi/4 statt pi/2). FPS an
9 Schritte angepasst, Zyklusdauer erhalten (Idle 7,
Duck 12, Shield 11, Ladder 18).
Schwache Posen auditiert (Sicht-Sheets aller 19) und 8
neu generiert (1 Sheet, Magenta-Key, Nachbar-Hoehe,
Fussanker 246, Mitte 128, kein Gesicht/Maske, keine
Effekte): Marek Slide 55 (54-56 fast identisch
sitzend, jetzt dynamischer Slide), Magierin/Cowboy/
Piratin Duck 73 (Blob/Fragment, jetzt lesbare Hocke
mit Stab/Poncho/Saebel, Piratin-Gesicht maskiert),
Wikingerin Slide 58, Samurai Slide 56, Waldlaeuferin
Slide 55 (liegend, jetzt Slide/Aufstehen), Astronaut
Hurt 85 (kriechend, jetzt Rueckstoss in der Luft).
Magenta-Fringe bereinigt, Piratin Duck 73 wieder in
der Sequenz, Fragment-Frames Mori/Bollec 73 und
Ritter/Samurai 74 bleiben draussen. Ehrlich:
Zwischenbilder sind eigene Atlas-Posen, keine neu
generierten Einzelbilder je Schritt; Idle-Zwischen-
bilder sind Victory/Shield-Flourish-Posen, Duck-
Zwischenbilder teils Tuck-/Charge-Hocken.
CHAR_FRAME_BOX der 8 geaenderten Atlanten neu gemessen
(Alpha>128, drawH 116, Hitbox=Frame, festes Scaling,
kein Cut), CHAR_STATE_BOX-Envelope der Rest-States
plus Slide aus den 9-Schritt-Sequenzen neu gemessen
(max Frame-Breite/-Hoehe, cx der breitesten Pose, min
bottomGap); Spezialformen Ball/Screw unveraendert.
Lasso in Hand unveraendert geprueft, Bohrer gerade
Pose Frame 0 (keine Kugel, Arme angelegt, Beine
gestreckt, 180 sofort) unveraendert geprueft.
Sprites ueberall neueste (ASSET_VERSION online-169,
Idle-Strip unveraendert, da Frame 0 unveraendert).
Sprite-Sheets je fertiger Animation:
screenshots/online-169-{idle,duck,shield,victory,
drink,hurt,ladder,wall,ball,screw}-sheet.jpg (19x9),
dazu online-169-sprites.jpg, online-169-neue-posen.jpg
und online-169-generiert.webp (Generierungs-Sheet).
Debugging: alle Tests docs+web gelaufen (150 je Baum,
alle gruen), alte Assertions auf 9-Schritt-Spec
aktualisiert, docs=web identisch. Gefunden/behoben:
Screw-Stand-Frame 83, Ping-Pong-Loop-Sprung, Ball-
Spin zu grob, Duck-Blob-Frames. NICHT gepusht.
