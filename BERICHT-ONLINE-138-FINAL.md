# Bericht — online-138 letzte Runde (uncommitted, Basis e7a4f85)
- Animation: Eingewickelt/Gestunnt hatte keinen Anim-State —
  Grab-Opfer (vx=vy=0) stand in Idle-Pose, Clash-/Can-/
  Throw-/Screw-Stun lief in Run/Fall weiter, obwohl keine
  Aktion möglich ist. Jetzt State 'dizzy' + Struggle-Pose
  (Progress 0,5); Schildbruch behält seinen Timer-Progress
  (vorher wäre Stun mit shieldBreakT=0 auf Progress 1
  gesprungen). Hurtbox folgt dem Dizzy-Frame wie Draw.
- Maps: Portal-Pick maß Abstände ohne Map-Loop (Math.abs) —
  Ice/Night/Cybercity/Christmas hatten bei 5 Portal-Paaren
  zwei Portale als Wrap-Nachbarn (tx 0 und tx W-1, Loop-
  Abstand 1 statt >=2). Jetzt Loop-Abstand für Spawn-Schutz
  und Portal-Nähe, plus Spawn-Schutz-Fallback-Stufe, damit
  Cyber/Christmas trotz strengerem Maß 5 Paare behalten.
  Alle 17 Maps: 5 Paare, keine Wrap-Nähe. Geprüft ohne
  Defekt: Coins/Sprites nicht in Solid/Ladder, keine
  Überlappung, keine eingeschlossenen Taschen (Flood-Fill),
  ?-Boxen alle erreichbar, Sprite-Spots nicht über H.
- Sound: canland fiel über die land-Regex auf Bewegungs-
  Stufe 1 (Dosen-Signal wie canexpire), enemyattack/
  enemyghost/enemyflap sind Angriffs-Telegraphen und lagen
  auf Whiff-Stufe 2 — jetzt Signal/Telegraph-Stufe 3.
  land/enemyjump bleiben 1, enemyhit bleibt 6.
- Bot: Clash-Gedächtnis Stufe >=8 wie das Schild-Gedächtnis
  aus online-137. Night Seed 777: Bot10/9 standen neben-
  einander und clashten denselben Uppercut alle ~0,65 s
  (4,55 s Stillstand, 6 Clashes, Sprites 0:3), weil beide
  nach dem Clash exakt dieselbe Entscheidung wiederholten;
  der Wiederholungs-Zweig war die Combo-Kette (erster Fix
  nur im Nahkampf-Zweig griff nicht). Jetzt Grab statt
  demselben Quick: Stillstand 2,98 s, Clashes 2, Sprites
  3:0. Hang-Scan alle 17 Maps x Seeds 777/31337, 30 s,
  Bot10 vs9: max. 2,98 s (Night 777) bzw. 2,97 s (Beach
  31337), alle anderen Maps unverändert. A/B Seeds
  601-616, 45 s, Map-Rotation (nur Nachher-Messung, keine
  Basis mit denselben Seeds): vs5 7-6-3 Sprites 18:17,
  vs9 4-8-4 Sprites 20:28 — ehrlich weiter nicht
  unbesiegbar.
- Debug/Mindmap: Knoten online138final neu (1560,480),
  online138-Knoten und BERICHT-ONLINE-138.md von
  "uncommitted" auf committet e7a4f85 korrigiert.
  Cache-Version bleibt online-138 — beim Commit bumpen,
  sonst sehen Clients die geänderten basic.js/music.js
  nicht. docs=web.
- Tests: neuer Test online138final (Animation/Sound/Maps/
  Bot/Debug), Mindmap-Test um online138final erweitert.
  Tests 121/121 docs und 121/121 web grün.
