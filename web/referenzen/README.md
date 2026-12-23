# Sprite n Run V15 – Referenz-Datenbank

## Zweck
Diese Datenbank sammelt **Referenzen zum Analysieren**, damit jede Umgebung und jedes Porträt in Sprite n Run eine eigene, nicht wiederholte Interpretation bekommt – bei gleicher Pixel-Art-Grammatik. Sie enthält **keine Bilddateien**: nur URLs (`media_url` = Bild, `page_url` = Quellseite/Provenienz, sofern die Bildsuche sie lieferte), eigene Stil-Analysen und Varianten-Ideen. Nichts davon wird ins Spiel eingebettet oder veröffentlicht.

- **204 Umgebungs-Referenzen** (17 Umgebungen × 12) + **24 Charakter-Porträts** (12 Archetypen × 2) = **228 Referenzen** in `index.json`.
- Auswahl: Bildsuche (`/opt/hatch/bin/image-search`), realistische/detailreiche Pixel-Art-Landschaften; Charakter-Sprites, Fotos, Top-Down, Voxel/Minecraft und Wasserzeichen-Treffer wurden herausgefiltert, URLs global dedupliziert.
- Ehrliche Grenze: Die Auswahl stützt sich auf die Beschreibungen der Bildsuche, nicht auf ein Herunterladen/Ansehen jedes Bildes. Vor konkreter Verwendung die verlinkte Referenz kurz visuell prüfen; fehlt `page_url`, ist die Provenienz unvollständig (im Index markiert).

| Umgebung | Referenzen |
|---|---:|
| Natur / See / Wald | 12 |
| Weihnachtsmarkt | 12 |
| Cyberpunk | 12 |
| Hafen | 12 |
| Wüste | 12 |
| Dschungel | 12 |
| Eis / Schnee | 12 |
| Vulkan | 12 |
| Schloss | 12 |
| Geisterhaus | 12 |
| Höhle / Untergrund | 12 |
| Wolken / Himmel | 12 |
| Nacht | 12 |
| Pilzwald | 12 |
| Strand | 12 |
| Festung | 12 |
| Portal | 12 |
| Charakter-Porträts | 24 |

## Leons drei Stil-Anker (beschrieben, nicht kopiert/eingebettet)
1. **Natur:** üppige Natur, Baumhäuser, See/Steg, ferne Berge, warmes Licht. Lehre: Grün in mehreren Stufen, Wasser als ruhige Spiegelfläche, Holz-Architektur als warmer Gegenpol, helle Ferne schafft Tiefe.
2. **Cyberpunk:** düstere Stadt, pink-oranger Himmel, dunkle Wolken, Neon-Skyline, leuchtende Fenster/Schilder. Lehre: Himmel als größte Farbfläche, Stadt fast Silhouette, Neon nur als Kanten-/Punktlicht, eigene Glyphen statt Marken-Schrift.
3. **Porträt:** detailreiches Pixel-Porträt (Haare/Bart/Brille/Haut/Rüstung/Kette). Lehre: große Haar-/Bart-Cluster mit Lichtkante, Haut warm beleuchtet / kühl verschattet, Rüstung über Kantenlicht + Fugen, Kette als einzelner Glanzpunkt.
   - Wasserzeichen in einer Referenz sind ein Ausschlusskriterium – nie entfernen oder übermalen, um ein Bild zu verwenden.

## Stil-Konsistenz-Regeln (gemeinsame Pixel-Art-Grammatik)
- **Cluster vor Detail:** Zuerst große Farbformen (Silhouette, Licht-/Schattenseite), dann mittlere Cluster, Einzelpixel zuletzt und nur als Highlight/Sparkle. Keine „Salz-und-Pfeffer“-Textur.
- **Dithering gezielt:** Nur für Verläufe (Himmel, Wasser, Nebel, Lichtabfall in Höhlen) und in festem Muster; nicht als Ersatz für fehlende Tonstufen auf Figuren/Plattformen.
- **Licht/Schatten:** Eine Hauptlichtrichtung pro Szene. Schatten farbig verschieben (kühler/dunkler, nie reines Schwarz), Lichtkante 1 px auf der Lichtseite, Glow als schmaler Halo + Dither, nicht als weicher Blur.
- **Tiefe:** Mindestens drei Ebenen – Vordergrund-Rahmen (dunkel, angeschnitten), bespielbare Mittelzone (klarste Kontraste), Ferne (heller/entsättigter oder als Silhouette). Horizont nie exakt auf halber Höhe, Landmarke nie exakt mittig.
- **Palette:** Pro Umgebung eine Basis-Palette (siehe `umgebungen.md`) + genau ein Akzent, der nur dort vorkommt. Sättigung gehört dem Spielgeschehen, nicht dem Hintergrund.
- **Lesbarkeit (Gameplay zuerst):** Plattformen und Figuren müssen sich vom Hintergrund abheben (Wertkontrast + ruhige Zone hinter der Spielfläche). Kein Detail, keine Lichterkette, kein Neon direkt hinter Sprungbögen/Kampfzone. Hintergrund-Details kleiner und kontrastärmer als alles Interaktive.
- **Materialien wiedererkennbar:** Holz = warme Braun-Cluster + Maserung nur angedeutet; Stein = kühle Graustufen + Risslinien; Metall = helle Kante + dunkle Fuge; Wasser = horizontale Glitzer-Cluster + Spiegelung dunkler als Original; Schnee = Weiß mit Blauschattens; Lava/Neon = einzige selbstleuchtende Flächen.
- **Eigene Zeichen:** Schilder, Wappen, Runen und Glyphen immer selbst erfinden – keine Marken, keine Schriftzüge aus Referenzen, keine bekannten Franchise-Motive.

## Anti-Wiederholungs-Regeln
- Jede der 17 Maps hat **eine fest zugewiesene Einmal-Variante** (Tageszeit + Wetter + Leitmotiv + Palette), siehe Tabelle in `umgebungen.md`. Keine zwei Maps teilen dieselbe Kombination.
- Pro Umgebung mindestens vier Varianten-Ideen im Index; die gewählte Map-Variante verbraucht eine davon – die übrigen bleiben Reserve für spätere Maps/Events.
- Verwandte Maps müssen sich **sichtbar** unterscheiden: Untergrund = Bergwerk (Stützen/Schienen, kein Kristall), Höhle = Kristallgrotte (keine Schienen). Schloss = hell/freundlich, Festung = dunkel/bedrohlich. Strand/Hafen = Fischerbucht ohne Container, Cyberpunk = Dächer/Skyline statt Gasse.
- Keine Komposition zweimal: Landmarke wechselt Seite/Höhe, Horizont wechselt, Vordergrund-Rahmen wechselt Material (Äste, Mauer, Blätter, Fels, Kabel).
- Tageszeit rotieren: Nicht jede Map ist Sonnenuntergang. Morgen, Mittag, Dämmerung, Nacht, Sturm und Aurora sind eigene Farbregien.
- Wenn eine neue Idee einer bestehenden Map ähnelt, mindestens zwei Achsen ändern: Licht + Leitmotiv oder Palette + Komposition.

## Porträts vs. In-Game-Sprites
- **Porträt (groß, z. B. Player Card / Auswahl):** Hier darf Detail leben – Haarsträhnen als Cluster, Bart-Tonstufen, Haut mit warmer Licht-/kühler Schattenseite, Brille mit Glas-Reflexpunkt, Rüstung mit Kantenlicht/Fugen/Gravur-Andeutung, Kette als einzelner Glanzpunkt. Blick und Lichtrichtung konsistent, Hintergrund ruhig und dunkler als das Gesicht.
- **In-Game-Sprite (klein, in Bewegung):** Nur **drei Erkennungsmerkmale** übernehmen – Silhouette (Haar-/Bartform, Hut/Kapuze), ein Farbblock (Rüstung/Mantel), ein Akzent (Brille, Kette, Schal). Hautporen, Ketten-Glieder, Gravuren und Strähnen entfallen; sie würden zu Rauschen.
- **Wiedererkennungstest:** Porträt und Sprite müssen nebeneinander als dieselbe Figur lesbar sein – über Silhouette + Farbblock, nicht über Details. In Sprite-Größe (tatsächliche Spielgröße) prüfen, nicht vergrößert.
- **Archetypen, keine Personen:** Die Porträt-Referenzen (Ritter mit Bart/Brille, Kriegerin, Magier, Pirat, Cyberpunk-Hacker, Elf, Zwerg, Königin, Vampir, Android, Weiser, junger Held) sind Technik-Vorbilder. Gesichter, Frisuren und Rüstungsdesigns werden nicht kopiert; Leons Figuren bekommen eigene Gesichter und Designs.
- **Konsistenz:** Alle Porträts teilen Lichtrichtung, Cluster-Größe und Tonstufen-Logik der Landschaften – so wirken Karte, Auswahl und Spiel wie aus einem Guss.

## Copyright-Hinweis
Alle verlinkten Bilder gehören ihren jeweiligen Urhebern. Diese Datenbank speichert **keine fremden Bilddateien**, bettet nichts ein und veröffentlicht nichts. Sie dient ausschließlich der Stil- und Kompositions-Analyse für **eigene** Art. Vor jeder Veröffentlichung (Web/Steam) nur selbst gezeichnete Assets verwenden; Referenzen sind Vorbild für Technik, Palette und Stimmung – nicht Vorlage zum Abzeichnen.

## So wird die Datenbank benutzt
1. Map in `umgebungen.md` nachschlagen → Einmal-Variante + Palette/Komposition/Licht.
2. In `index.json` unter der Umgebung 2–3 Referenzen öffnen (verschiedene `motiv_tags`/Lichtstimmungen), Technik notieren, dann **ohne Vorlage** eigene Komposition zeichnen.
3. Gegen Anti-Wiederholungs-Regeln und Lesbarkeit prüfen (Spielfläche frei?).
4. Für Figuren: Porträt-Referenz für Detail-Technik, Sprite-Ableitung auf drei Merkmale reduzieren.

## 3D realistic Pixel Art (23.12.2026)
- Low-Poly-Mesh + Pixel-Textur, Nearest-Neighbor, keine Mipmaps, Texel-Dichte einheitlich.
- Workflow: Blockout realistische Proportionen, Sculpting, Retopo/Low-Poly-Cleaning, UV, Baking (AO/Licht in Textur), Shading flach, Rig/Skinning weiche Gewichte, Mesh-Deforming an Gelenken.
- Referenzen: PixelCharStudio3D, PixelKiln 3D characters, Blockbench, Crocotile/picoCAD/Dust3D, Blender Pixel-Texture-Painting.
- Leon Ziel: lockig blond, Cyberpunk-Jesus, Halo, weisses Gewand lila Schaerpe, Cyan-Circuit, kein Schatten/Background. Eduard spaeter rote Haare.
