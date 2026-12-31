# online-144 — Atlas Texturen Animation Standbild

- Alle 19 Atlanten einheitlich 2048×3072, Zelle 256 (vorher 18× Zelle 192), Lanczos-Upscale je Zelle + leichtes Unsharp, Alpha premultiplied (kein Farbsaum). Ehrlich: schärfer auf Retina, keine neue Modell-Detailtiefe erfunden.
- Standbild endgültig raus: 19 Einzel-Renderbilder gelöscht (docs+web), Portrait/Preload/Service-Worker nutzen nur noch Atlas; Fallback ist animiertes Rig, nie ein Standbild über der Figur.
- Leon-Fragmente bereinigt: Nachbar-Cape-Reste in Frames 8/9/10/21/31/32/41/42/46/66/67/69/71/88 entfernt, Grab-Frames zentriert, Hitbox-Boxen neu gemessen.
- Sequenz-Remaps aus visuellem Audit (10 Charaktere × 96 Frames): Waldläuferin Dodge rollt 78–83 statt 83×6, Piratin Sprint 12–17, Roboter/Wikingerin Charge 24–29, Cyberpunk Shield 75, Can ftilt ohne Victory, Mori Kick ohne Rauch-Frame 48, Bollec Upwhirl ohne Spiral-Effekt 78/79, Astronaut Pound ohne Sternsprung 62, Cowboy Hurt/Dodge ohne Salut/Victory, Marek Neutralkick aus echten Kick-Frames.
- Tests 125/125 docs + 125/125 web, docs/web synchron.
- Offen/ehrlich: generierte Posen, kein Rig/Mesh, nicht frame-exakt. Neutralkick/Grab/Charge/Drink brauchen bei mehreren Charakteren noch echte Neugenerierung (Audit P0/P2), Waldläuferin Haut/Frame 11 Designbruch, Leon Idle schmales Seitenprofil. Kein iPhone-/Zwei-Geräte-Beweis in dieser Runde.
