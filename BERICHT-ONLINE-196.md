# online-196 Maps ohne Boden + Map Editor

Spiel: https://letsgonintendo.github.io/sprite-n-run-2.0/

## Fertig
- Toggle „Boden für alle Maps entfernen“ in Spieleinstellungen, gespeichert, Host-Config/Online-Start übergibt `floorOff` und Custom-Map.
- Alle 17 Maps ohne Boden spielbar, Plattformsegmente auf ca. 55 % reduziert, logische Spieler-/Sprite-Spawns auf Flächen.
- Map Editor im Hauptmenü, Map-Wahl und Einstellungen.
- Blender-Layout: Topbar, Outliner links, Viewport Mitte, Properties rechts, Timeline unten.
- Map-Größe frei 8–320 × 8–120, eigene Map erstellen/Vorlage/speichern/laden/löschen/testen, Autosave.
- Beliebig viele Hintergrund-Layer: Reihenfolge, Parallax, Opacity, Position, Skalierung, Farbe, Bild-Upload.
- Registry-Palette: alle Standard-Elemente/Assets, neue Elemente/Assets per Registry automatisch in Palette.
- Elemente frei verteilen/verschieben/löschen/duplizieren, Eigenschaften.
- Frei zeichnen: Frei/Linie/Viereck/Kreis/Pixel, Farbe/Füllen/Strich/Pixelgröße.
- Physics-Liste gedrückt halten und Block mit Name auf Objekt/Zeichnung/Hitbox/Tile/Outliner ziehen, Touch + Maus, stacken/entfernen/Parameter. Tile-Physics wirkt über Grid, gezeichnete Physics wird rasterisiert.
- Effekte stacken/entfernen/umsortieren/duplizieren, Stärke/Start/Dauer/Anzahl/Farbe, Timeline-Clips.
- Hitboxen Kreis/Viereck/Polygon eigene Formen, Punkte/Ecken/Radius ziehen und numerisch bearbeiten.
- Lupe Kreis/Viereck, Pixel vergrößert, Zoom 2–14× und Größe einstellbar, Viewport-Zoom.
- Charakter/Modell/Animationen hochladen und zuordnen, Hitbox verändern, Vorschau; eigener Charakter wird für P1 im Spiel gezeichnet.
- Mods Import/Export als Datenpaket, Validierung, kein Code/Script aus Mods.
- Touch/Maus, fokussierbare Buttons, Tastatur-Cursor im Editor.

## Ehrlich offen/teilweise
- Objekt-Physics/Effekte werden vollständig gespeichert/übergeben; im Spiel wirken Tile-/rasterisierte Physics und gezeichnete Formen/Effekt-Glow/Transparenz. Nicht jede Editor-Physics (z. B. Gravity/Reibung/Bounce/Schaden als Objekt-Parameter) ist schon als eigene Spielphysik ausgewertet.
- Eigener Charakter ersetzt P1-Darstellung mit hochgeladener Animation/Modell; keine neue Rig-/Mesh-Animation.
- Kein Geräte-Playtest, kein Zwei-Geräte-Online-Test mit Custom-Map.
- Editor-Screenshot ist Vorschau aus Grid/Palette/Layern; Headless-Test des Editors lief laut Editor-Modul ALL_OK.

Tests: docs 177/177, web 177/177, online196 86 Checks.
