# online-165 — Animationen flüssig, schwache Posen, Portraits animiert
Idle/Ladder Ping-Pong (10 Schritte statt Loop-Sprung 5->0), Portraits
animiert (Idle-Sequenz + gemeinsamer Ticker in menus.js) statt Standbild.
Schwache Posen neu: Detektiv Drink93 generiert (Dose in Hand, Maske),
Rennfahrerin/Cyberpunk Dodge80/81 Rollphasen aus eigener Hockpose
rotiert (generierte Varianten verworfen: Helm abgesetzt/Haut sichtbar),
Cyberpunk Idle1 aufrechte Pose statt geduckt.
Atlas Zellkanten: 111 Frames (Uppercut/Upswing/Roboter-Idle/Ninja-/
Waldläuferin-Neutralkick u.a.) mit 6px Rand, 0 Kanten-Frames danach,
117 Frame-Boxen neu gemessen (Hitbox=Frame), Idle-Strip regeneriert.
Lasso-Coil hinter Körper. FX tot entfernt (fxForState war null,
fx.webp gelöscht). BG/Sky/Fragile versioniert (?v=online-165),
SW Cache-Prune (stale Versionen + unversionierte BG/Sky/Chars + FX).
Totes Rig (art.js 7882->6100 Zeilen) + Live-TTS entfernt, keine
Mechanikänderung (Atlas-only, Bohrer gerade Pose unverändert).
Screenshot: screenshots/online-165-sprites.jpg
