# online-190 Lauf/Sprint diagonal + Neutral Quick 2,5x

## Lauf (Leon)
- Leon Lauf 8 Posen neu generiert: Arme angewinkelt (~90 Grad) schwingen, kein Zuschlagen; Schlaege nur bei Angriff. Kanonenarm nie gestreckt nach vorne.
- Arme immer diagonal zu Beinen: linker Arm hinten = linkes Bein vorne, linker Arm vorne = linkes Bein hinten.
- Gewichtsverlagerung: vorderer Fuss flach auf Boden ganz vorne, Bein rechtwinklig Kraft in Schritt; Oberkoerper ueberholt stehenden Fuss; hinteres Bein beinahe ausgestreckt, minimal gekruemmt, Ferse hoch bis nur Zehenspitzen Boden beruehren; dann anderer Fuss flach vor Charakter.
- Lauf OHNE Flugphase: immer ein Fuss am Boden (gaitBob dy nie < 0, Test).

## Sprint (Leon)
- Leon Sprint 8 Posen neu: Arme angewinkelt diagonal Wange-zu-Huefte pumpen, schneller/groesser als Lauf, kein Zuschlagen, genau eine Kanone.
- Abdruck mit vorne aufsetzendem Fuss, danach nur kurze natuerliche Phase ohne Bodenkontakt zwischen den Schritten (schmaler dy-Peak max 2,2 px). Kein wirklicher Sprung, kein Schweben.
- Hitboxen (CHAR_FRAME_BOX/STATE_BOX Leon Lauf+Sprint) alpha-neu gemessen, Fussanker fest, keine abgeschnittenen Bilder/Fragmente.

## Neutral Quick 2,5x schneller (Leon)
- Neutral Luft (Spin-Kick): Dauer 0,78 -> 0,312 s, Active 0,72 -> 0,288 s, Cooldown/Recovery 0,95 -> 0,38 s; alle Kick-Phasen 1/2,5.
- Neutral Boden (Uppercut): Dauer 0,42 -> 0,168 s, Startup 0,10 -> 0,04 s, Active 0,16 -> 0,064 s, Cooldown/Recovery 0,62 -> 0,248 s.
- Animation synchron (FPS neutralkick/uppercut 32 -> 80, jab 24 -> 60), Hitbox-Timing synchron (Phasen), Schaden/Knockback unveraendert. Test online190 weist 2,5x ausdruecklich aus.

## Ehrlich
- Generierte Posen, kein Rig/Mesh, nicht frame-exakt; nur Leon Lauf/Sprint neu, andere Charaktere bekommen Timing/Bob/Lean-Logik (Lauf kein Flug, Sprint kurze Kontaktpause).
- Kein Geraete-Playtest.
