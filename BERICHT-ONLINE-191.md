# online-191 Fastfall/Luft-Quick + Beinlagen/Umdrehen

## Fastfall + Luft-Quick (Leon)
- Normaler Fastfall frisch Runter erst ab Hoehepunkt (`vy >= 0`), im Fall immer; Staerke bleibt 3,5x, gehaltenes Runter zaehlt nicht.
- Luft-Quick verlangsamt Vertikalbewegung nur minimal (`vy x0,92`, kein Stopp/Schweben; laufender Fastfall wird nicht gebremst, Down-Quick behaelt ihn).
- Nach Luft-Quick zaehlt der Charakter als im Fall: nach exakt 4 Frames (60 Hz) darf frisch Runter auch vor dem Hoehepunkt Fastfall starten, Angriff laeuft weiter. Nicht sofort Frame 0/1.
- Bodenkontakt cancelt jede Luft-Quick (neutral/seite/oben/unten/diagonal) mit Landeanimation (`landPulse`, State `land`): Angriff/Recovery/Cooldown weg, kein Stun, kein Landing-Lag, sofort wieder handeln/springen.
- Neutral Quick bleibt 2,5x schneller. Animation/Hitbox synchron, Hitbox folgt Frame/Modell.

## Beine + Umdrehen (Leon)
- Beide Beine dieselbe Gang-Animation, halber Zyklus versetzt (8 von 16 Schritten / PI).
- Vorderes/kameranahes Bein immer vorne und Aussenseite (hell), hinteres Bein dahinter und Innenseite (dunkler/rot, teilweise verdeckt). Tiefenordnung rearLegInside < cape < torso < frontLegOutside < frontArm.
- Leon Lauf/Sprint-Atlas: hintere Innenbein-Lage aus Gegenphase dunkler hinter Hauptpose kompositiert; Draw zeichnet zusaetzlich Gegenphasen-Beinzone dunkler hinter dem Koerper. Hitboxen alpha-neu gemessen.
- Eigene Umdreh-Animation: gemeinsame Y-Achse/Paper-Look, Kantenframe uebersprungen, andere Koerperhaelfte nach der Kante. Drehframes Leon 100 Idle rechts/Greifarm vorne, 101 Idle links/Kanonenarm vorne, 102 Lauf rechts/Greifarm vorne, 103 Lauf links/Kanonenarm vorne. Richtiger kameranaher Arm vorne, diagonal zu Beinen.
- Ehrlich: keine neuen Posen generiert (Bildgenerierung war ueberlastet), vorhandene Posen logisch versetzt/gespiegelt und Kanonenarm als Vorderarm kompositiert. Kein Rig/Mesh, nicht frame-exakt. Andere Charaktere bekommen Tiefen-/Drehlogik, ihre Atlas-Posen wurden nicht neu kompositiert.
- Kein Geraete-Playtest.
