# Bericht — online-127
- Gesichter/Masken: Piratin, Waldlaeuferin, Magierin, Cyberpunk neu
  generiert (Maske/Tuch, max. Augen/Haare, kein Gesicht), Grid 8x12
  Zelle 192 Alpha erhalten, Komponenten auf Original-BBox/Fussanker
  renormiert, Waffen in Hand (Saebel/Bogen). Cowboy/Wikingerin nur
  teilweise Hautpartie ohne Zuege, nicht gepatcht (Segmentierung
  wuerde Ruestung umfaerben) — offen.
- Leon Skalen: winzige Slots (charge/ftilt/uppercut/upswing/whirl/
  slide/pound/grab) mit grossen Posen derselben Familie ersetzt,
  Nachbar-Fragmente entfernt, Sprint-Zellen eingepasst. Kein
  Skalensturz mehr in ftilt/grab/whirl.
- Wirbel: upwhirl/sidewhirl nutzen Rotations-Frames 78-83 statt
  Stand-Punch 48-53 (alle 19); neutralkick behaelt Kick-Frames.
  Wirbel-Bounds aus Idle-Koerpermasse vor Z-Rotation (Hitbox folgt
  Modell, horizontal breiter als hoch).
- CHAR_STATE_BOX aller 19x39 neu Alpha-gemessen.
Tests: siehe Commit. Ehrlich: Masken-Stil regeneriert nicht
pixelidentisch (Magierin Schleier bis Brust, Cyberpunk schlanker),
Grab-Posen vieler Charaktere weiter Waffenstoss statt Greifen,
kein iPhone/Zwei-Geraete-Test.
