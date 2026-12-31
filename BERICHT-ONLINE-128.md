# Bericht — online-128
- Grab-Semantik: Zellen 66-71 bei 16/19 Charakteren als
  Lead-in -> Reach -> Hold -> Hold -> Reach -> Lead-in aus
  eigenen Atlas-Posen neu belegt (GRAB_POSE_SPEC in art.js).
  Cowboy kein Cape-Ball/Ruecken mehr (67/48/66), Wikingerin
  kein Axtschwung/Kriechen (46/38/37 beidhaendig vor),
  Marek/Bollec/Astronaut/Cyberpunk kein Knien/Idle am Ende,
  Ritter kein Sitzen, Detektiv kein Crouch-Stand.
  Leon/Mori/Ninja griffen schon vorwaerts/beidarmig, Zellen
  unveraendert. Ehrlich: Bogen (Waldlaeuferin), Saebel
  (Piratin), Schwert (Ritter), Katana (Samurai) bleiben in
  der Hand — Pose ist jetzt Ausfall-Greifen statt Stand-
  Waffenstoss, keine offene Greifhand generiert.
- Cowboy: Duck/Shield Hut-Blob-Zellen 73-77 durch Crouch
  (57) / Guard (64/67) ersetzt; Portraet hellblaues
  Hintergrund-Rechteck hinter den Beinen entfernt
  (23.870 px); Gesicht war bereits schwarze Maske unter
  dem Hut, keine Haut/Zuege — verifiziert, nicht gepatcht.
- Wikingerin: Haut-Gesicht in Atlas (25.968 px, Kopfzone
  je Zelle) und Portraet (3.534 px) als Teal-Maske
  umgefaerbt, Zopf/Haare bleiben; ftilt 35 Doppel-Axt
  durch 34 ersetzt.
- Atlas-Qualitaet: Magenta-Chroma-Saum kanten-despillt
  (Alpha>128-Magenta: Wikingerin 5,22% -> 0,003%,
  Rennfahrerin 6,02% -> 0,007%, Detektiv 4,53% -> 0,001%,
  Magierin 1,07% -> 0,034%, Rest ~0); Transparenz-RGB mit
  naechster Randfarbe gefuellt (kein Pink-Bleed beim
  Skalieren/Downscale); Atlanten kleiner (z. B.
  Wikingerin 977 -> 844 KB, Cowboy 803 -> 744 KB).
- CHAR_STATE_BOX aller 19x39 + HAND_ANCHOR (Grab-Hold-
  Frame 69, obere 65% Inhalt) neu Alpha-gemessen.
Tests: 216 docs+web, nur online126-snapshot-bot rot
(parallele Bot-/Leiter-Audit-Aenderungen in basic.js,
nicht Atlas; HEAD-Version des Tests gruen), neuer
online128-atlas 121 Checks gruen. Ehrlich offen: keine neu generierten
Greifhand-Posen, kein iPhone/Zwei-Geraete-Test.
