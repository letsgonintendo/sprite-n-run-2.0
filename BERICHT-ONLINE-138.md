# Bericht — online-138 (committet e7a4f85, Basis online-137)
- Animation: Kanten-Vorwärtsrolle wird als Ball gezeichnet
  (r=20), animStateFor sagte aber 'run' — Online-Peer sah
  Lauf-Sprite, Hurtbox war 59x107-Modellbox statt Ball
  40x40. Jetzt State 'ball' + Ball-Hurtbox wie Draw.
- Maps: 3 Leiter-Top-Exits landeten eingebettet in der
  Plattform (Exit-Zelle war ?-Box unter der Plattform:
  Ghosthouse x66/x68, Fortress x71; Körper 96 px überlappt
  Plattform-Reihe, Spieler blieb darin stehen), 8
  Fuss-Exits in Pipe-Seiten, 1 weiterer erst nach der
  Block-Reparatur (Beach x25). Generator verlangt jetzt
  Exit-Kopffreiheit (top-1/bottom-1 in Exit-Richtung nicht
  solid), Recheck nach Reparatur dreht die Exit-Seite oder
  entfernt die Leiter (Beach 13->12, Rest unverändert
  >=11). Alle 17 Maps: Exit-Fläche + Kopffreiheit frei.
- Sound: throwdown (Bodenschlag wie airthrowdownslam) und
  shieldblock (Treffer aufs Schild wie parry) waren
  Stufe 3, jetzt Hit-Stufe 6. Dynamische SFX-Arten
  (Ternär-Emissionen enemyghost/enemyflap/ladderslide/
  hurt*/step/sprintstep/triple, 'throw'+Richtung) hatte
  das Regex-Audit aus online-137 übersehen; jetzt im Test
  erfasst; dabei gefunden: B-Reverse-'charge' hatte gar
  keine Spec und lief auf den generischen Fallback-Beep
  (online-137-Test hatte dafuer eine Ausnahme) — Spec
  [500,1100,.18] ergaenzt, jetzt jede Art mit Spec.
- Bot: Ziel auf/über der Leiter-Exit-Plattform -> bis zum
  Exit klettern statt kurz vor dem Top seitlich
  abzuspringen (Ice Seed 512 Sprite 70,1: Ziel im
  ±-Fenster, Bot sprang ab, fiel zurück, loopte ~7 s;
  symmetrisch unten). Hang-Scan alle 17 Maps x Seeds
  2026/555, 30 s, Bot10 vs9: max. Stillstand 2,95 s
  (Beach 555). A/B Seeds 501-516, 45 s, Map-Rotation:
  Basis vs5 8-2-6 Sprites 23:11, vs9 4-5-7 Sprites
  20:23; danach vs5 9-1-6 Sprites 27:8, vs9 3-7-6
  Sprites 17:22 — kleine Stichprobe, Map-Änderungen
  konfundieren, ehrlich weiter nicht unbesiegbar.
- Debug/Mindmap: Knoten online138 neu (1560,660),
  online137-Knoten auf committet/Tests 119/119
  korrigiert; Cache-Version online-138, docs=web.
- Tests: neuer Test online138 (Animation/Sound/Maps/Bot/
  Debug), Mindmap-Test um online138 erweitert.
  Tests 120/120 docs und 120/120 web grün
  (online138: 699 Checks, Mindmap-Test 2663).
