# online-167 — Zwischenbilder Angriffe, Cyberpunk-Maske, Fragment-Audit
Alle 19 Atlanten auditiert (19x96 Frames, Komponenten-/
Zellkanten-/Haut-Audit + Sicht-Sheets): 210 Fragment-Frames
mit abgeloesten Nachbar-Teilen bereinigt (u.a. Can Ftilt
33/34, Magierin Shield 76, Grab 67-69 fast alle, Sprint
13-16, Slide 55-58), danach horizontal zentriert und auf
Fussanker 245 neu verankert (festes Scaling, kein Cut,
Magierin 39 Stabspitze in die Zelle geholt). Danach:
0 ferne Fragmente, 0 Zellkanten-Frames. Frame-Boxen der
210 Frames neu gemessen (Hitbox=Frame, cx/Fussanker fest).
Cyberpunk: Gesicht/Haut in allen uebrigen Frames als
dunkle Maske (Haare bleiben, max. Augen/Haare), Idle-Strip
aus neuester Atlas-Version regeneriert (Sprites ueberall
neueste, ASSET_VERSION online-167).
Echte Zwischenbilder Angriffe: Ftilt/Uppercut/Upswing/
Neutralkick/Charge aller 19 von 6 Key-Frames auf
9 Schritte (3 je Phase Lead/Key/Follow = Progress-
Drittel), je ein echtes Atlas-Zwischenbild im Lead- und
Key-Paar (Silhouetten-Audit, aufrechte Kampfpose, kein
Morph/Ghosting/Effekt, Koerper ohne Effekte) plus
Idle-Auslauf statt Follow->Idle-Sprung. Hold-Steal
stiehlt nicht ueber Phasengrenzen (2/5 bei 9 Schritten).
Bohrer gerade Pose Frame 0 (keine Kugel, Arme angelegt,
Beine gestreckt, 180 sofort), Lasso-Anker in Hand
unveraendert geprueft.
Sprite-Sheets je fertiger Animation:
screenshots/online-167-{ftilt,uppercut,upswing,
neutralkick,charge}-sheet.jpg (19x9), dazu
online-167-sprites.jpg und online-167-cyberpunk-sheet.jpg.
Debugging: alle Tests docs+web gelaufen, alte
6-Schritt-/cx-/Gap-Assertions auf neue Spec aktualisiert,
docs=web. NICHT gepusht.
