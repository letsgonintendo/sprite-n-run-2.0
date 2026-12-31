# online-189 Arme mehr schwingen, Sprint-Beine kein Schweben
- Leon Lauf+Sprint neu generiert (8+8 Posen Kontakt/Down/Passing/Abstoss/Flug je Bein): Arme Ellenbogen ~90 Grad, gross vor/zurueck gegenlaeufig zu den Beinen, Kanonenarm schwingt mit (halb hinten hinter Huefte, halb vorn an Wange), Sprint Wange-zu-Huefte schneller/groesser.
- Ursache Schweben: Sprint nur 4 Posen x 4 Schritte, alle unten buendig verankert. Jetzt 8 Sprint-Posen x 2 Schritte.
- Gang-Bob: Kontakt Fuss gepflanzt, Down Koerper sinkt in Knie (scaleY um Fussanker), nur kurzer Flug hebt ab. Hurtbox folgt Bob.
- Gangzyklus schneller: runPhase /30 Lauf, /25 Sprint (vorher /36) = schnellere, groessere Beinbewegung.
- Bein-Zwischenbild-Blend schwaecher (Alpha max 0.5, nur untere 45%) gegen Doppel-Beine/Schweben.
- Ehrlich: generierte Posen, kein Rig/Mesh; andere Charaktere bekommen Bob+schnelleren Zyklus, ihre Posen nicht neu. Geraete-Playtest offen.
