# online-186: Idle ruhig, Auswahl-Peace, Rüstungs-Metallkugel

- **Idle (Leon):** Ursache Zuckungen: Idle sprang bei 12,44 fps durch 16 fremde Posen (Victory/Drink/Shield/Grab/Charge). Jetzt nur Idle-Frame 0 überall (Spiel, Auswahl, Titel, Backdrop, Player Card, Sammlung, Lobby, HUD-Portrait) + prozedural minimal: Arme baumeln langsam (Schwingen um Fußanker, max. 0,45°), Knie minimal hoch/runter (scaleY min. 0,986 ≈ 1,5 px, Füße fest), Periode 2,8 s. Keine Frame-Wechsel.
- **Auswahl-Bestätigung:** Peace-Zeichen (gezeichnete Hand) + Paper-360-Drehung um Mittelachse (andere Körperhälfte nach Kante, nie ganz Kante), Kamera/Position/Mitte/Boden/Skalierung fest, kein Scroll/Zoom, 0,9 s, danach Idle. Charakterwahl (Mensch+CPU) und Profil-Favorit.
- **Fußball:** Metallkugel in jeweiliger Rüstung (Armor/Armor2/Under/Visier-Farben je Charakter, Panel-Fugen, Nieten, Leuchtpunkte, festes Kamera-Licht). Drehung nur über ballSpin aus der Bewegung (Verhalten gleich: vx/Radius, vertikal gedämpft), keine dedizierte Dreh-Animation/Frame-Folge (Ball-Frame fest 78). Fallend inert = graues Metall.
- Tests: 167/167 docs + 167/167 web. GIFs: online-186-leon-idle.gif, online-186-auswahl-peace.gif, online-186-ruestung-ball.gif.
- Ehrlich: kein Geräte-Playtest; Arm-Baumeln ist Ganzkörper-Schwingen (Atlas hat keine separaten Arme), Peace-Hand gezeichnet neben Figur.
