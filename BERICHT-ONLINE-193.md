# online-193 Bein/Arm-Positionswechsel + spannende Schlaganimationen

## Leons Korrekturen
- „Die beine wechseln nie die Position, es ist immernoch nur das eine bei. Vorne und das andere hinten. Die Arme wechseln sich auch nicht flüssig nach vorne und hinten“
- „die Hits fühlen sich gut an nur leider sind die Schlag Animationen vom Charakter so langweilig“

## Ehrliche Prüfung vorher
Leon hatte recht: Alle bisherigen Laufposen (6-11, 96-97) und Sprintposen
(12-17, 98-99) zeigten dieselbe Phase — Nahbein hell vorne, Fernbein hinten,
Kanonenarm hinten. Die Logik beschrieb Gegenphase, die Bilder zeigten sie
nicht. Schlagposen waren oft aufrecht/stehend, Sequenzen hielten Standposen,
kein Twist/Overshoot im Körper.

## Umsetzung
- Neue Leon-Frames 104-107 (generiert, Fernbein vorne dunkel/Innenseite,
  Nahbein hinten hell/Aussenseite, Kanonenarm vorne, Greifarm hinten).
  Lauf/Sprint wechseln jetzt A (Nahbein vorne/Kanonenarm hinten) und
  B (Fernbein vorne/Kanonenarm vorne) mit Passing-Posen dazwischen.
  Feste Tiefenidentität bleibt: Nahbein/Aussenseite hell, Fernbein/
  Innenseite dunkel; Schrittposition vorne/hinten wechselt wirklich.
  Leon-Gang zeichnet nur das Hauptframe (kein Beinband, das den Wechsel
  verwässert).
- Neue Leon-Angriffs-Keyposen 108-115 (generiert): Uppercut Lead/Active,
  Side-Chop Lead/Follow, Up-Swing Active, Neutral-Kick Active,
  Down-Air Active, Grab Active. Eingebaut in Uppercut, Ftilt/Dash,
  Upswing, Neutralkick/Jab, Dair, Grab.
- Alle Charaktere/alle Angriffsarten: `attackPoseFor` mit Frame-1-Lead-in
  78% extrem, Twist/Gewichtsverlagerung, Active-Overshoot über die
  Körpermitte, lange Follow-through, Squash/Stretch volumenerhaltend,
  Persönlichkeits-Exaggeration. Gilt auch für Slide, Pound, Charge,
  Fire/Rocket, Bomb, Screw, Up-/Sidewhirl.
- Keine Balanceänderung: Schaden, Knockback, Hitstop, Startup/Active/
  Recovery unverändert. Neutral Quick bleibt 2,5x schneller,
  Fastfall/Landung und Bein-Tiefenlogik unverändert.
- Hurtbox folgt Angriffspose exakt wie Draw (Rotation/Translation/
  Skalierung um Fußanker, AABB in `playerBodyBox`).
- Atlas Leon 116 Frames / 15 Zeilen, Frame-Boxen 104-115 alpha-gemessen.

## Ehrliche Grenzen
- Generierte Posen, kein Rig/Mesh, nicht frame-exakt.
- Nur Leon bekam neue Gegenphasen- und Angriffs-Keyposen; andere
  Charaktere bekommen Twist/Overshoot-Logik, ihre Atlas-Posen wurden
  nicht neu generiert — ihr Beinwechsel ist damit nicht neu bewiesen.
- Erste 16er-Generierung wiederholte dieselbe Phase und wurde verworfen;
  B-Posen sind generiert + Beinidentität per Abdunkeln/Aufhellen
  kompositiert.
- Kein Geräte-Playtest. Smash-Pro-Short wurde separat analysiert und
  hier nicht als gesehen behauptet.
