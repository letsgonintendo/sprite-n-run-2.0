# online-195 Lauf/Sprint langsamer, Arme offener

## Leons Anweisung
„Sehr gut, aber mache die Bewegungen langsamer und die Arme
nicht so stark angewinkelt. Sie Winkeln sich stärker an wenn
sie hinter dem Rücken sind und etwa wenn die Unterarme wieder
horizontal sind kaum weiter gekrümmt werden sondern durch die
Drehung des Unterarms sich nach vorne bewegen anstatt so
stark hoch zu gehen“

## Umsetzung
- Gangzyklus langsamer: Lauf 21,33 -> 16 Schritte/s,
  Sprint 26,67 -> 20 Schritte/s; Distanzphase Lauf
  Teiler 30 -> 40, Sprint 25 -> 33. Sprint bleibt schneller
  und größer als Lauf. Die Laufgeschwindigkeit des
  Charakters selbst ist unverändert, nur die Animation.
- Arme insgesamt weniger stark angewinkelt: Lauf vorne
  122 Grad, horizontal 108 Grad; Sprint vorne 112 Grad,
  horizontal 98 Grad.
- Hinter dem Rücken winkeln sie stärker an: Lauf 76 Grad,
  Sprint 68 Grad.
- Ab horizontalem Unterarm kaum weitere Krümmung: Der
  Unterarm bleibt fast horizontal (Lauf bis +6 Grad,
  Sprint bis +4 Grad) und dreht/transportiert die Hand
  nach vorne, statt stark Richtung Wange hochzugehen.
- Leon Lauf/Sprint-Atlasposen (Frames 6-17 und 104-107)
  neu generiert/kompositiert: nur Oberkörper/Arme ersetzt,
  Beine und Fußanker exakt aus online-194 erhalten.
  Hurtboxen alpha-neu gemessen.
- Bein-Loop online-194 erhalten: 32 Schritte, hinteres
  Innenbein vor vorderem Außenbein, X-Positionen tauschen,
  Arme diagonal zu den Beinen.
- YouTube Mode Standard Aus, Angriffe/Hits, Fastfall und
  Neutral Quick unverändert.

## Ehrliche Grenzen
- Generierte Posen, kein Rig/Mesh, nicht frame-exakt.
- Nur Leon bekam neue Armposen; andere Charaktere bekommen
  langsameren Zyklus und Armwinkel-Logik im Rig-Fallback,
  ihre Atlas-Posen wurden nicht neu generiert.
- Kein Geräte-Playtest.

## Sound-Zusatz
- Button-Press im Spiel entfernt: kein Sound.
- Nur Auswählen im Hauptmenü hat einen Bestätigungston.
- Alle anderen Menüs nur dumpfes Falten zwischen Seiten
  (gefiltertes Rauschen, kein Klick/Ton).
- Tastenbelegung erfolgreich: fröhlicher Dreiton
  aufsteigend (C-E-G), je 55 ms versetzt, kurz harmonisch
  überlappend wie ein Ton.
