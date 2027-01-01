# Sprite N Run online-200

## Alle Charaktere auf Leon-Stand
- Alle 18 anderen Charaktere (Mori, Can, Marek, Bollec, Eduard, Astronaut, Ninja, Cowboy, Waldläuferin, Piratin, Ritter, Roboter, Magierin, Samurai, Wikingerin, Detektiv, Rennfahrerin, Cyberpunk) haben je 16 eigene neue Posen im Atlas: Lauf-Gegenphase x2, Sprint-Gegenphase x2, Uppercut Lead/Active, Side Lead/Active, Upswing, Neutralkick, Down-Air, Grab, Peace/Turn x4.
- Lauf/Sprint jetzt für alle 32-Schritt-Loop wie Leon, ein Körper (2 Beine, 2 Arme, 1 Kopf), keine Overlay-Limbs.
- Angriffs-Keyposen, Grab-Key, Turn-Frames und Peace-Bestätigung (bleibt stehen) für alle verdrahtet.
- Frame-Hurtboxen neu gemessen, State-Envelope angepasst, Fußanker fest.
- Ehrlich: generierte Posen, kein Rig/Mesh. Einige Down-Air-/Turn-Posen sind schwächer (gebogen statt klarer Spike, Turn-Hälften ähnlich), Sprint-Armschwung bei einigen kleiner als Leon. Gerätetest durch Leon steht aus.

## Objekt-Physics Editor = echte Spielphysik
- Aliase one-way→platform, death-hole→death, portal-base→portal.
- gravity/friction/damage als echte Physiktypen, Parameter normalisiert/geclampt.
- Element-uid, physicsStack, Shape-Punkte {x,y} bleiben erhalten.
- editorPhysicsZones löst Element/Stack/Zeichnung/Hitbox/Tile/Map auf.
- Im Spiel: Gravity-Zone verändert Fallbeschleunigung, Friction-Zone Bodenreibung, Bounce-Zone Abprall beim Landen, Damage-Zone Prozentverlust mit Cooldown. Stacking wirkt.
- Ehrlich: Zonen wirken auf Spieler; Gegner/Projektile/Items nutzen sie noch nicht. Zwei-Geräte-Custom-Map-Test steht aus.

## Checks selbst geprüft
- Sprint-Arme: Sakurai-großer Schwung, ein Körper (Test online199/200).
- Map Editor: Hauptmenü-Zugang, Preview 16:9/16:10/4:3/9:16/10:16/3:4, Rundung .5 hoch, Loupe Slider/Platzieren/Pinch, Icons grau/farbig, Objektliste mit Vorschau (Tests online196-200).
- Sounds: kein Button-Sound im Spiel, Bestätigung nur Hauptmenü, andere Menüs dumpfes Falten, Keybinding aufsteigender Dreiton (Test online200).
- Tests: docs+web Suite, online200 267 Checks.
