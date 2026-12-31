# online-172 — Weniger Stop-Motion: Kontinuität ausführlich, schwache Zwischenbilder neu generiert wo Atlas nicht reicht
16 Schritte bleiben (Regeln online-171: Keys fest,
Angriffe Phasen 5/6/5, Progress-Drittel exakt,
Hold-Steal nicht über Phasengrenzen, zyklische States
über Rück-Zwischenbilder, Ball/Screw ohne Stand 83,
Spin pi/8, Bohrer gerade Frame 0, Lasso in Hand,
Hitbox=Frame, festes Scaling, kein Morph/Ghosting,
kein Gesicht/Maske, Körper ohne Effekte, keine
Duplikate). Neu ist die Auswahl: alle Zwischenbilder
segmentweise gemeinsam optimiert (DP über jedes
Segment zwischen zwei Keys statt Einzelwahl wie
online-167..171, inkl. Recovery-Schwanz
Slide/Dodge/Pound/Grab -> Idle-Frame 0, der vorher
nie optimiert war). Ziel: Silhouetten-IoU der
Nachbarn + Farb-Kontinuität (gleicher Helm/gleiche
Körperteile optisch, nur Position/Animation ändert
sich), Form-Interpolation der Körperausdehnung
zwischen den Segment-Endpunkten, semantische Pools
und Verbote (kein Shield-Stehen 75-77 als
Zwischenbild in Duck/Ball/Pound/Dodge, Duck/Ball-
Höhenkappe an den Keys, Angriffs-Zwischenbilder
>= Frame 18, Duck-Fragmente Mori/Bollec 73 und
Ritter/Samurai 74 bleiben draussen).
Ergebnis (Silhouetten-IoU-Audit aller 19x21 States,
4336 Zwischenbild-Slots): 1807 Slots neu gewählt,
mittlere Nachbar-IoU 0,530 -> 0,583, schwächstes
Nachbar-Paar 0,093 -> 0,139, schwache Slots
(min-IoU<0,34) 523 -> 443, min-IoU<0,25: 135 -> 100,
<0,20: 48 -> 22. Vorher z. B. Mori Duck Ende
liegend (56) -> stehend (24), Ball mit Liege-Posen,
Slide zwischendurch stehend; jetzt bleibt Duck/Ball
tief und Slide steigt lesbar auf.
Schwache Zwischenbilder neu generiert, wo der Atlas
nicht reichte: 16 Ziele (schwächste Stellen nach der
Optimierung), 2 Generierungs-Sheets mit Referenz-
Posen desselben Charakters (gleiches Design/Helm,
Magenta-Key, Despill, grösste Komponente, Nachbar-
Höhe, Fussanker 246, Mitte 128, keine Effekte, kein
Gesicht). 11 übernommen als Frames 96/97 in neuer
13. Atlas-Zeile (9 Charaktere, Loader/Downscale
zeilen-aware, CHAR_FRAME_BOX erweitert):
Cyberpunk Slide Pos2 min-IoU 0,132->0,219 und Ball
Pos7 0,095->0,311, Roboter Pound Pos4 0,142->0,343
und Ball Pos9 0,354->0,372, Mori Slide Pos7
0,153->0,262, Leon Hurt Pos12 0,178->0,191,
Rennfahrerin Hurt Pos6 0,188->0,201, Wikingerin
Slide Pos6 0,190->0,212, Magierin Slide Pos6
0,196->0,198, Piratin Slide Pos6 0,216->0,268,
Ritter Slide Pos10 0,241->0,399. 5 generierte
verworfen, weil der Atlas nach der Optimierung
besser war (Ninja Neutralkick, Can Hurt, Can Slide,
Bollec Slide, Mori Ball) — nicht ins Spiel
übernommen, im Generiert-Sheet als verworfen
markiert. Übrige 10 Charaktere bleiben 12
Zeilen/96 Frames, Frame 0 und Idle-Strip unverändert,
Sprites überall neueste (ASSET_VERSION online-172).
CHAR_STATE_BOX-Envelope aller 16-Schritt-States neu
gemessen (171 Einträge geändert, Alpha>128, drawH
116, cx der breitesten Pose, min bottomGap, Ball/
Screw Spezialform unverändert, Ladder=Run). Lasso in
Hand: Anker aller 10 Grab-Zwischenbilder je
Charakter neu alpha-gemessen (vorderste Hand/Waffe
Band y40-175, Fussanker 246), Grab-Hold = Key 69,
Pound-Key 63 bei Progress 0,5.
Sprite-Sheets je fertiger Animation (19x16,
generierte Frames gelb markiert):
screenshots/online-172-{ftilt,uppercut,upswing,
neutralkick,charge,run,sprint,jump,fall,pound,grab,
slide,dodge,idle,duck,shield,victory,drink,hurt,
ladder,wall,ball,screw}-sheet.jpg, dazu
online-172-sprites.jpg, online-172-generiert.jpg
(alle 16 Ziele prev/generiert/next, übernommen/
verworfen) und online-172-generiert1/2.webp
(Generierungs-Sheets). Sheets angesehen
(Slide/Duck/Generiert): gleicher Helm/Körper je
Zeile, generierte Posen sitzen tief zwischen den
Nachbarn, Verlauf lesbar.
Debugging: alle Tests docs+web gelaufen (153 je
Baum, alle grün, inkl. neu online172 mit 22581
Assertions), docs=web identisch. Gefunden/behoben:
Ball-Key 82 sitzt an Pos 12 (nicht 11) — erste
Optimierung hätte ihn verschoben, korrigiert und
neu gerechnet; Recovery-Schwanz Pos14/15 bei
Slide/Dodge/Pound/Grab war nie optimiert (u. a.
Shield-Stehen im Dodge-Ende), jetzt gegen Idle
optimiert; Frame-Box-Append traf zuerst die
State-Box-Zeile, auf den Frame-Box-Block begrenzt;
Atlas-Loader/Downscale nahmen fest 12 Zeilen an,
jetzt per Charakter (rows/frames), Alt-Tests auf
Frame-Zahl je Atlas aktualisiert.
Ehrlich: die meisten Zwischenbilder sind weiter
eigene Atlas-Posen desselben Charakters (teils aus
anderen Posen-Reihen), nur 11 sind neu generierte
Einzelbilder; 443 schwache Slots bleiben, weil Keys
selbst weit auseinanderliegen (z. B. Slide liegend
-> sitzend) und der Atlas keine nähere Pose hat.
NICHT gepusht.
