# online-146 — Sprites überall aktuell, Lasso in Hand, Hitbox-Treffer

- Alle Anzeigeorte nur aktuelle Atlas-Sprites: Titel-Helden, Menü-Backdrop (alle 19), Auswahl, Player Card, Lobby, Foto, Winner, HUD/Gameplay, Mini-Gegner. Kein altes Rig-/Standbild-Fallback mehr; Atlas wird für alle 19 vorgeladen, Portraits/Titel zeichnen bei Atlas-Load automatisch neu (vorher konnte Titel/Backdrop das alte Rig einfrieren).
- Mini-Gegner nutzen jetzt Atlas-Sprite (skaliert) statt Vektor-Rig; Foto/Winner nutzen echte Atlas-Posen (Victory/Quick/Run/Jump).
- Lasso in der Hand, nicht über der Hand: Atlas-Hand wird über Griff/Seilanfang gelegt, Finger umschließen den Griff.
- Hitbox kennzeichnet den Treffer: Kontaktpunkt auf sichtbare Modell-Hitbox geklemmt, Hitbox blitzt kurz am Treffer, Hit-Mark exakt am Kontakt.
- Animationen führt der Körper aus, kein Effekt-Overlay (fxForState bleibt aus).
- Neue Posen Astronaut/Mori/Can/Marek je 24: Kick/Grab/Charge/Drink bzw. Sprint/ftilt.
