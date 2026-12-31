# Bericht — online-137 (uncommitted, Basis online-136)
- Animation: Gegner-Grab (holdingEnemy) fiel auf den
  Weltzeit-Loop (Frame flackerte 68<->70 bei 14 fps),
  während Item-Grab (holding) die Pose hielt. Jetzt hält
  jeder Grab-State Progress 0,5 bzw. folgt dem Pummel-
  Timer. Ball bleibt Spin-getrieben, Idle/Run/Sprint/
  Leiter bleiben Distanz-/Zeit-Loops (geprüft).
- Sound: projectilewall (Projektil schlägt an die Wand,
  wie wallbump/blockbump) und spikebounce (Spike-Aufprall
  mit Bounce) waren Whiff-Stufe 2, jetzt Hit-Stufe 6;
  canexpire (Dosen-Verfall) Signal-Stufe 3 wie chestempty
  statt Default 2. Audit aller 99 emittierten SFX-Arten:
  jede hat eine Spec (MOVE_SOUND_SPEC/SFX_EXTRA_SPEC),
  keine fällt auf den generischen Fallback-Beep.
- Maps: Audit alle 17 — Grid-Zeilenlänge = Breite, alle
  161 ?-Blöcke von unten frei (Kopfstoß), keine Coin-/
  Sprite-Überlappung, Spawns eindeutig, Portal-Paare
  1-3 je Map nie in solidem Block (102 Paare). Kein Map-Defekt
  gefunden; Invarianten im Test online137 festgehalten
  statt Map-Design ohne Anlass zu ändern.
- Bot ehrlich gemessen (45 s, Map-Rotation, legitime
  Inputs): Basis Seeds 401-416 vs5 8-3-5 Sprites 17:7,
  vs9 4-5-7 Sprites 24:22. Gefunden: Pipes Seed 7 —
  Bot10 schlug 5x denselben Neutral-Quick, Bot9 riss
  jedes Mal +0,15 s reaktiv das Schild hoch, geblockt,
  3,5 s Standoff (beim nächsten Press war das Schild
  schon unten, foe.shielding also false; Combo-Plan
  plante Uppercut weiter). Fix: Schild-Gedächtnis Stufe
  >=8 (nahes Schild 0,9 s merken, Grab als einziger
  Schild-Konter in Deny/Combo-Plan/Grab-Punish/Reaktiv-
  Nahkampf). Danach Grab schon bei der 1. Wiederholung
  (16,83 s), Pipes-Stall aus dem Hang-Scan verschwunden.
  Hang-Scan alle 17 Maps x Seeds 7/99/123, 30 s, Bot10
  vs9: kein Stillstand >4 s (max. 3,4 s Mushrooms 7 /
  Night 99). A/B Seeds 401-416: vs5 8-2-6 Sprites 18:8,
  vs9 4-5-7 Sprites 22:21 — kleine Stichprobe, ehrlich
  weiter nicht unbesiegbar.
- Debug/Mindmap: Knoten + Bericht online-136 fehlten,
  nachgetragen; Knoten online-137 neu (Versions-Spalte
  180 px Abstand); SW-Assets existieren alle, docs=web.
- Tests: neuer Test online137 (Animation/Sound/Maps/Bot/
  Debug), Mindmap-Test um online136/137 erweitert.
  Tests 119/119 docs und 119/119 web grün
  (online137: 1379 Checks, Mindmap-Test 2589).
