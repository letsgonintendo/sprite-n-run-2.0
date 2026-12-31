# online-168 — Zwischenbilder Bewegung 9 Schritte, schwache Posen neu, Envelope neu gemessen
Run/Sprint/Pound/Grab/Slide/Dodge aller 19 von 6 Key-
Frames auf 9 Schritte (3 je Phase Lead/Key/Follow, je ein
echtes Atlas-Zwischenbild zwischen den Key-Paaren,
Silhouetten-Audit aller 19x96 Frames, Koerper ohne
Effekte, kein Morph/Ghosting, keine Duplikate in der
Sequenz). Jump/Fall von 3 Key-Frames auf 9 Schritte
(2 Zwischenbilder je Key-Paar + 2 Auslauf: Jump endet im
Fall-Start 21, Fall in Lande-Vorbereitung). Slide-Keys
immer 54-59 (Recovery steigt auf, kein Ping-Pong-
Duplikat mehr). Gait-Zyklus 9 Schritte bei gleicher
Zyklusdauer (distanzbasiert, kein Loop-Sprung mehr als
vorher: letztes->erstes Key-Paar wie bisher).
Schwache Posen auditiert (Sicht-Sheets + IoU-/Fragment-/
Zellkanten-Audit) und 8 neu generiert (1 Sheet, Magenta-
Key, Nachbar-Hoehe, Fussanker 246, Mitte 128, kein
Gesicht/Maske, keine Effekte): Marek Sprint 17 (stand
aufrecht), Magierin Slide 57/59 (exakte Duplikate von
56/54), Can/Rennfahrerin Slide 54 (stehend statt
Slide-Start), Mori/Ritter/Wikingerin Slide 59 (Recovery:
duenn-seitlich / nur liegend / Haufen). Magenta-Fringe
bereinigt. Ehrlich: Zwischenbilder sind eigene Atlas-
Posen, keine neu generierten Einzelbilder je Schritt.
CHAR_FRAME_BOX aller 19x96 neu gemessen (Alpha>128,
drawH 116, Hitbox=Frame, festes Scaling, kein Cut:
max 111,5x111,5, |cx|<=8). CHAR_STATE_BOX-Envelope der
8 Move-States aus den 9-Schritt-Sequenzen neu gemessen
(max Frame-Breite/-Hoehe, cx der breitesten Pose, min
bottomGap); Spezialformen Ball/Whirl/Screw unveraendert.
Lasso in Hand: Grab-Zwischenbild-Anker alpha-gemessen
(GRAB_INBETWEEN_ANCHOR), Grab-Hold = Key-Zwischenbild.
Bohrer gerade Pose Frame 0 (keine Kugel, Arme angelegt,
Beine gestreckt, 180 sofort) unveraendert geprueft.
Sprites ueberall neueste (ASSET_VERSION online-168,
Idle-Strip unveraendert, da Frame 0 unveraendert).
Sprite-Sheets je fertiger Animation:
screenshots/online-168-{run,sprint,jump,fall,pound,
grab,slide,dodge}-sheet.jpg (19x9), dazu
online-168-sprites.jpg.
Debugging: alle Tests docs+web gelaufen (149 je Baum),
alte 6-Schritt-Assertions auf 9-Schritt-Spec
aktualisiert, docs=web. Gefunden/behoben: docs-Can-
Atlas war nach abgebrochener Montage 0 Byte, aus web
wiederhergestellt und Sync geprueft. NICHT gepusht.
