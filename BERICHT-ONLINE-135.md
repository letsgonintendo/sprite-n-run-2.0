# Bericht — online-135 (uncommitted, Basis online-134)
- Animation: Wall-Progress an Rutsch-Skala (vy-Deckel 175,
  vorher vy/900 max. 0,19 → 2. Wall-Frame nie sichtbar);
  KO (Sarg-Timer), Launch (Flugdauer), Respawn (Countdown),
  Edge (Hang hält, Pull-Timer), Victory-Intermission (Endpose
  halten) jetzt Timer-Progress statt Weltzeit-Loop 14 fps.
- Sound: shieldbreak + canstun auf Hit-Stufe 6 (vorher
  Dodge-/Whiff-Stufe über Regex, in voller Queue verdrängt),
  Coin/Sprite/Truhe/Lasso auf Stufe 3 über Whiff.
- Maps: Audit alle 17 — 0 Block-Regel-Verletzungen, alle
  Sprite-Spots/Coins frei und erreichbar (BFS), Leitern ohne
  Waisen, H nur Bodenreihe (pipes bewusst ohne), BG-Dateien/
  Musik-Themes/Deco/Fragile/Signaturen vollständig,
  Spawn-Höhen-Spreizung max. 3 Reihen (desert/jungle/cave).
  Kein Map-Defekt gefunden; Invarianten jetzt im Test
  online135 festgehalten statt Map-Design ohne Anlass zu ändern.
- Bot ehrlich gemessen (45 s, Map-Rotation, legitime Inputs,
  Press-Gap min. 0,10 s): Basis Seeds 101-116 vs5 9-6-1
  Sprites 25:13, vs9 8-6-2 Sprites 26:20; Seeds 201-232
  vs5 16-9-7 Sprites 39:26, vs9 15-11-6 Sprites 50:43.
  Gefunden: Mushrooms Seed 319 Bot10 hing 26-45 s an
  Tile 55,26, Detour retriggerte alle 2 s in dieselbe
  Richtung. Fix: Detour-Eskalation ab 4. Trigger binnen 7 s
  am selben Ort (<160 px), Stufe ≥8 andere Richtung um die
  Loop-Map, 1,4 s — Hang geheilt (Escape bei 34 s).
  A/B aggregiert nicht besser: Seeds 201-232 vs5 17-10-5
  Sprites 40:27, vs9 14-13-5 Sprites 47:44; Seeds 101-116
  praktisch Basis. Eskalation ab 2./3. Trigger und
  Detour-Abbruch bei Fortschritt/Sprite-Nähe gemessen und
  verworfen (schlechter bzw. Rauschen). Bot10 ist weiter
  nicht unbesiegbar; die Eskalation ist Hang-Versicherung,
  kein Stärke-Beweis.
- Debug/Mindmap: Knoten + Bericht online-134 fehlten,
  nachgetragen; Knoten online-135 neu; docs=web-Hash,
  SW-/Index-Referenzen und Import-Versionen geprüft (sauber),
  live-tts.js bewusst nicht in Menüs verdrahtet (Test).
- Tests: neuer Test online135 (Animation/Sound/Maps/Bot/
  Debug), Mindmap-Test um online134/135 erweitert.
  Tests 118/118 docs und 118/118 web gruen (online135: 1811 Checks).
