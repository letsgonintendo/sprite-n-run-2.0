# online-141 – Atlas-Posenqualität alle 19, Standbild/Stretch

Leon-Befund (06:04): Standbild über dem Charakter, Charakter gestrecht, Animation nicht sichtbar.
online-140 hatte Doppelrender (Einzelbild + Atlas) und Cache-Raster behoben. Diese Runde
prüft Texturen/Animationen aller 19 Charaktere erneut (19×96 Frames angesehen + Alpha gemessen).

## Gebaut
- Alle 19 Atlanten uniform normalisiert (docs=web, byte-identisch): Skalensprünge je Frame
  auf Zielhöhe je State-Kategorie korrigiert, nur uniform (kein Stretch), Inhaltsmitte =
  Zellmitte, Fußanker einheitlich 96,5 % Zellhöhe, kein Inhalt an Zellkante (Cut/Bleed weg,
  vorher Magierin 13 / Piratin 4 / Waldläuferin 1 Kanten-Frames), kleine Nachbar-Fragmente
  entfernt (Leon 2132 px, u. a. Sprint-/Grab-Cape-Fragmente).
- CHAR_FRAME_BOX (96×19) und CHAR_STATE_BOX (39×19) aus den neuen Atlanten neu gemessen:
  Hurtbox = gezeichneter Frame, cxOff ≤ 8, bottomGap ≤ 20 (Test online141).
- Pose-Audit Runde 2 in CHAR_POSE_SEQ/GRAB_POSE_SPEC: Idle-/Stand-/Liege-Frames aus Lauf
  (Bollec/Ninja/Waldläuferin/Magierin/Detektiv/Ritter/Piratin/Cowboy/Astronaut/Samurai/
  Wikingerin/Cyberpunk), Sprint (Leon fragmentfrei über Lauf-Sequenz, Marek Kick/Idle raus,
  Roboter/Magierin/Detektiv/Piratin/Astronaut/Cowboy/Samurai), Angriffen (ftilt/uppercut/
  upswing/neutralkick/charge Fehlposen aller betroffenen Charaktere), Slide-Follow-through
  steht nicht mehr auf, Dodge-Ball/Swirl (Bollec gebackener Wirbel raus), Cyberpunk Duck
  war aufrechter Stand, Grab-Leads Waldläuferin/Piratin/Detektiv/Wikingerin/Astronaut/
  Roboter/Cyberpunk, Leon Grab jetzt mit Reach-Frames 66/69 (Fragmente entfernt).
- Portrait (Auswahl/Menü/Foto/Player-Card) zeichnet jetzt den Atlas-Idle-Frame statt des
  Einzelbild-Standbilds: dieselbe Textur wie im Spiel, quadratisch/uniform, Trim-Silhouette
  aus dem Atlas-Frame. Kein Standbild mehr über/neben der Figur, kein falsches Seitenverhältnis
  (5 Einzelbilder waren quadratisch 576×576 gegen 640er-Modellbox).
- Asset-Version online-141, SW-Asset-Cache v5 (alte Atlanten werden nicht weiter serviert).

## Ehrlich offen
- Atlanten bleiben generierte Posen (kein Rig/Mesh, nicht frame-exakt); einzelne Posen
  (Wikingerin Gesicht/Haar, Magierin Schleier, Leon Slide-Bodenschatten, Drink ohne Becher)
  brauchen Neugenerierung, Code kann das nicht wegcroppen.
- Kein iPhone-/Zwei-Geräte-Test in dieser Runde; Leon-Playtest entscheidet, ob Standbild/
  Stretch auf seinem Gerät weg ist.
