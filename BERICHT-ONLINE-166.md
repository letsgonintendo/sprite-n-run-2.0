# online-166 — Animationen mehr Bilder, Smear/Shield/HUD/Backdrop
Duck/Shield alle 19: 1 Frame -> 3 Frames Ping-Pong (72-74/75-77,
6 Schritte, Zeit-Anim statt Progress-0-Freeze). Schwache Posen:
Fragment-Frames aus Duck-Sequenz raus (Piratin/Bollec/Mori 73,
Ritter/Samurai 74). Alle Moves jetzt >=3, Angriffe/Run/Sprint 6
Frames, Idle/Ladder/Duck/Shield Ping-Pong ohne Loop-Sprung.
Smear/Trail/Blade-Trail am Atlas-Glied (atlasLimbSeg: gemessene
Frame-Box + Hand-Anker, Tip=Frame-Kante) statt Rig-Geist-Punkten.
Shield-Farbe = eigene Spieler-Trim P1 orange/P2 blau/P3 rot/
P4 gelb (Blase+Glow, vorher P3/P4 wie P2 rot).
HUD: animiertes Charakter-Sprite (neueste Atlas-Version, Trim)
links in der Prozent-Pille, Text versetzt.
Intermission: Welt-Spieler ausgeblendet, nur grosse Gewinner-
Figur (keine Doppel-Figur).
Menue-Backdrop: 19er Breite calc(100%/19) statt 6.25%=1/16
(Randfiguren abgeschnitten).
Portrait Rim uniform: Silhouette je Frame (Cache-Bug: erste
Pose fuer alle), gleiche Dicke 4 Seiten, keine Streckung.
Idle-Strip uniform aus Atlas-Frame0 (halb, festes Scaling):
Wikingerin Hoehe 120->113 im Atlas-Mass, Roboter nicht mehr
an Kante abgeschnitten, kein Hoehensprung Frame0->1.
Cyberpunk Shield 75-77: Gesicht/Haut als dunkle Maske
(Haare bleiben), kein Gesicht.
Audit: alle Tests gelaufen, alte 1-Frame-Duck/Shield- und
Rig-Smear-Assertions auf neue Spec aktualisiert, docs=web.
Bohrer gerade Pose, Lasso in Hand, Hitbox=Frame unveraendert.
Screenshot: screenshots/online-166-sprites.jpg
