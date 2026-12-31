# online-188 Körper-Lehnen + Bein-Zwischenframes
- Arme gebeugt vor/zurück (Jogger 90° Lauf, Sprinter Sprint, online-187 Posen).
- updateBodyLean: Richtung halten = Lean baut sich über Zwischenframes auf (Run 0,07 rad, Sprint 0,12 rad), loslassen = langsam zurück (Rate 3/s), schnelles Links/Rechts wandert nach und nach durch die Mitte, nie instant volle Animation.
- Lean-Rotation um Fußanker im Draw, Hurtbox = rotiertes Sprite (AABB folgt).
- Mehr Frames zwischen Beinen: Beinzone blendet nächstes logisches Gangbild ein (GAIT_INBETWEEN), Oberkörper opak.
- Tests 169/169 docs+web.
