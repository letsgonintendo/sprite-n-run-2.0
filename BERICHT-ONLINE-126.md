# Bericht — online-126
- CHAR_STATE_BOX: alle 19 Charaktere x 39 AnimStates, Alpha>128-Envelope
  [w,h,cxOff,bottomGap] bei drawH 116 gemessen; modelBoxFor/playerBodyBox
  nutzen sie fuer Hurtbox + Fussanker (pixelgenau statt Idle-Einzelbild).
- 111 abgeschnittene Atlas-Zellen (Astronaut 33, Marek 30, Piratin 13,
  Waldlaeuferin 11, Bollec 10, Magierin 5, Roboter 4, Samurai 3, Cowboy 2)
  um 8% um den Fussanker eingepasst: kein Cut/Bleed an Zellkante mehr.
- HAND_ANCHOR je Charakter aus Grab-Frames gemessen; Lasso-Griff sitzt an
  der Atlas-Greifhand statt Rig-Punkt.
- Snapshot-Chunking: >16KB in Chunks <=12.000 Zeichen, Reassembly beliebige
  Reihenfolge/Duplikate, Timeout 10s, alte Einzel-Snapshots kompatibel.
  Alte Clients verstehen snapshot-chunk nicht (grosse Snapshots kommen
  dort nicht an) — bekannter Trade-off.
- Bot-Navigation vertikal: Waypoints Plattformkante/Leiter bei Blockade,
  nur legitime Inputs, Press-Abstand >=0,10s, Punish/Lasso nicht ueberstimmt.
- Stomp-Guard: Air-Spike-Opfer wird bis Aufprall nicht gestompt (9% Bug).
- Atlas-Audit Gesichter/Waffen/Posen: BERICHT-ATLAS-AUDIT-126.md.
  Gesicht sichtbar (Regel verletzt): Piratin, Waldlaeuferin, Magierin,
  Cyberpunk; teilweise Cowboy/Wikingerin. Posen-Semantik vielerorts falsch
  (upwhirl kein Wirbel, grab kein Greifen, Skalenstuerze Leon).
  Masken-Edit-Test Piratin verworfen: Stil/Grid/Alpha kaputt.
Tests 105/105 docs+web (neu online126-atlas 804, online126-snapshot-bot 43).
Ehrlich offen: Gesichter/Posen neu generieren, kein iPhone/Zwei-Geraete-Test.
