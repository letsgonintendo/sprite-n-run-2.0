# Bericht — online-136 (committet 8eb51f8, Basis online-135)
- Bot: Castle Seed 11 — beide Bots schlugen 3,3 s durch eine
  Pipe aufeinander ein (x 2138/2220, Prozent unverändert),
  Anti-Stuck zählte nie, weil Sampling attackT>0 ausnahm und
  das Ziel der Gegner (81 px) statt Sprite war. Fix: solider
  Block zwischen mir und Gegner (wallBetween) lässt den
  Stillstand auch im Angriff zählen; Block-Brechen bleibt
  über bbActive geschützt, Nahkampf ohne Block unverändert.
  Loop bei 10,5 s statt 13,8 s gebrochen. Hang-Scan alle 17
  Maps x Seeds 11/42, 30 s, Bot10 vs9: Castle 11 Sprites
  0:2 -> 1:0, Pipes 42 0:2 -> 2:2, Christmas 42 1:1 -> 1:0,
  Rest unverändert; einziger Stillstand >4 s ist Volcano 11
  Respawn-Wartezeit (legitim). Ehrlich nicht unbesiegbar.
- Sound: upswingslam/upwhirlfinisher/headbonk/wallbump/
  blockbump/cankick waren Whiff-Stufe 2 (Default), jetzt
  Hit-Stufe 6; ballcancel/ballinert/flameflight Special 5;
  duck/wallslide/sprint/fastfall/dropthrough/ledge/paperturn/
  ballroll Bewegung 1 statt 2 (ballroll war über roll-Regex
  Dodge 3); pocket/item/dose/drink/respawn/portal/Gegner-
  besiegt Signal 3 über Whiff.
- Animation: playerBodyBox/Hit-Efficiency nutzen jetzt
  denselben State wie Draw — Victory-Intermission zeigte
  Endpose, Hurtbox rechnete Idle (Sprite != Hurtbox).
- Maps: BFS-Erreichbarkeit aller Coins/Sprites, Spawn-
  Kopffreiheit (2 Tiles), keine Coin-/Sprite-Duplikate,
  Ladder-Enden, ?-Blöcke nicht versiegelt — alle 17 ohne
  Defekt, Invarianten im Test online135 festgehalten.
- Debug/Mindmap: Knoten entzerrt (kampf-grab/audit-p1 lagen
  40 px auseinander bei 188 px Breite, Versions-Spalte
  online125-131 Zeilenabstand 80 -> 180 px, sound-musik/
  runde34, yt-newframeplus/doku-lokal, maps-portale/runde2);
  Mindestabstand 70 px jetzt im Mindmap-Test.
- Tests: online135 1811 -> 2911 Checks, Mindmap-Test 2444,
  Abstands-Checks; Tests 118/118 docs und 118/118 web grün.
- Nachtrag online-137: eigener Mindmap-Knoten online136 +
  dieser Bericht fehlten, nachgetragen.
