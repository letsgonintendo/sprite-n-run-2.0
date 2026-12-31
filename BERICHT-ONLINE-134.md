# Bericht — online-134 (nachgetragen in online-135)
- Animation: Ducken/Schild eine stabile Halte-Pose je Charakter
  (kein 14-fps-Rotieren durch Liege-/Ballposen), Fehlframes
  ersetzt (Victory-Liegen Wikingerin/Cyberpunk/Rennfahrerin,
  Neutralkick-Rücken/Gefallen Cowboy/Piratin/Magierin/Bollec,
  Pound-Liegeframe, Cyberpunk-Slide-Laufposen, Leon
  Nachbar-Cape-Fragmente), Lauf-Frame aus Strecke (runPhase)
  statt Weltzeit, Idle je Spieler versetzt, Zustands-Progress
  Sprung/Fall (vy), Hurt/Pound (Timer), Paper-Turn-Hurtbox
  schrumpft mit Bild, kein Squash/Energie-Ring/Lunge-Versatz,
  Sprite-Mitte = Hurtbox-Mitte, Smear am Schlagarm.
- Maps: Hintergrund 4 Tiefen-Ebenen mit eigenem Horizont und
  vertikaler Parallax (nahe Ebene unverändert), Untergrund
  Kristallhöhle statt Nacht-Fallback (Deco/Fragile/Splitter/
  Glas-Sound), alle 17 Map-Kinds mit Material-Sound.
- Sound: Hierarchie eine Quelle (music.js sfxPriorityFor,
  basic.js importiert statt Regex-Kopie, 21 Arten liefen
  auseinander), Pixel-Sounds (Square-Arpeggien) für
  Belohnungs-Arten, tote Sound-Specs entfernt.
- Bot: Stufe-10-Detour 0,95 s statt 1,25 s (Messung im
  Mindmap-Knoten bot10-detour), ehrlich nicht unbesiegbar.
- Mindmap: Load mergt neue Seed-Knoten in gespeicherten Stand.
- Tests 117/117 docs+web. Knoten/Bericht fehlten und wurden
  in online-135 nachgetragen.
