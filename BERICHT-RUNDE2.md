# Bericht Runde 2 — online-122

Integrator-Lauf: drei Arbeiter-Ergebnisse (A/B/C) zusammengeführt,
Version `online-121` → `online-122` (Cache-Bust in index/sw/Imports/Tests),
Spec und Mindmap aktualisiert, Tests docs+web, Commit/Push, Live-Check.

## A — 4 generierte Posen-Atlanten

- Mori, Eduard, Ninja, Ritter: echt per Bildgenerierung/-editierung aus
  dem Einzelbild erzeugt (je 1 Sheet, Leon-Atlas nur Posen-/Rastervorlage,
  Magenta-Key), 96 Frames, 8×12, Zelle 192 (1536×2304), gleiche
  Anim-Indizes wie LEON_ATLAS, keine Effekte in den Frames, Alpha.
- Nachbearbeitung nur Montage: Chroma-Key, Figuren-Komponenten extrahiert
  (Rasterdrift korrigiert), Wirbel-/Schatten-Artefakte entfernt,
  einheitliche Skalierung (Idle-Höhe 177/192), Fussanker y=188,
  Zellmitte x=96. Keine Transform-Posen.
- Ninja-Sheet hatte 13 Reihen (104 Posen); Frames per Pose auf die
  96 Indizes gemappt, Upwhirl 50–53 = Ball-Spin-Frames wiederverwendet.
- Spec ehrlich: `generatedPoseAtlases: 5` (Leon/Mori/Eduard/Ninja/Ritter),
  `transformAtlases: 14`. Die übrigen 14 Charaktere bleiben
  Transform-Atlanten aus dem Einzelbild (nur Neigung/Stauchung/Rotation
  des ganzen Körpers, keine neu gezeichneten Gliedmassen-Posen) —
  generierte Posen für sie sind weiter offen.
- `CHAR_ATLAS.generatedPoses` + `kind` je Charakter; Test in
  `tests/fullpower.mjs` prüft 5/14 und die Art je Charakter.
  Atlanten web/docs byte-identisch (md5 geprüft), 1536×2304 RGBA.

## B — Sound / Portrait / Preload / Hold-Steal

- Sound: alle restlichen `play*`-Sounds in basic.js (Eat/Vomit/Whoosh/
  Thud/Block/Limb/Charge/Plane/Kiss/Clash/Bing/Countdown/Jingle/Kill)
  laufen über `sfxOut()` in den Mixer/Limiter statt direkt auf
  `destination`; Menü-SFX (playMenuSound/playDifficultySound/onlineSound)
  über eigenen Menü-Mixer. Eat/Vomit an `soundVolume` statt
  `voiceVolume`. Stimmen/TTS bleiben auf `voiceGain`.
- Portrait: Render-Portrait mit Trim-Silhouette in Spielerfarbe
  (Rim-Light, gecacht), Idle-Bob aus CHAR_ANIM mit Zeit `t` statt
  fester Phase; Katalog/Title ohne Spieler = kein Trim.
- Preload: `preloadMatchAssets`/`matchAssetSrcs` laden Atlas,
  Renderbild und BG-Foto der gewählten Map/Charaktere schon bei der
  Auswahl (saveSelection, Online-Start, nächste Random-Map in der
  Pause) statt erst beim ersten Zeichnen im Match.
- Hold/Steal statt Crossfade: früher wurde ab frac 0.55 das nächste
  Frame mit Alpha über das aktuelle gelegt (Ghosting/Doppelbild).
  Jetzt wird das aktuelle Frame opak gehalten, ab 0.55 steht das
  nächste sofort voll opak da — immer genau ein Frame sichtbar.
- Neuer Test `tests/runde2b-mixer-portrait-preload.mjs`.

## C — Online-Checksum / Perf-Test

- `stateChecksum` (online.js) sieht jetzt alle simulationsseitigen
  Anim-Timer/-Zustände je Spieler (grounded/sprinting/ducking/
  wallSliding, jumpStage/chain, ballSpin/runPhase modulo, slide/
  pound/dodge, attackSeq/combo, charging, shielding/shieldBreak,
  hitPose, grab/pummel, airThrow, screw, coffin, victory, drink/
  eat/vomit, portal, ledge/edge, knockCap, rollCancel u. a.).
  Bewusst draussen: `_vis*`/`_snd*`, away/reconnect, Kamera/Effekte
  (lokal, dürfen keinen Desync auslösen). Projektile/Bomben/leere
  Dosen einzeln statt nur Anzahl; Gegner mit vx/vy/charId/phase.
  Kosten ~0,07 ms je Aufruf (4P, alle 60 Frames).
- Neuer Test `tests/perf-frame-budget.mjs` (57 Checks): Frame-Budget
  4P headless. Sim-Step ~0,25 ms/60-fps-Frame — nicht das Problem.
  Backdrop je 4P-Viertel: Grasland 4.337 Canvas-Ops, Cybercity
  11.344, Underground 1.119 → 4P-Frame nur Backdrop Cybercity
  ~45.400 Ops. Details + Vorschläge (BgLife/GroundPlane in
  Perioden-Sprites backen, Gradienten cachen, Wetter batchen,
  Split-LOD, Tint-Pool, Atlas-Downscale-Cache, BG-Foto-Y an lift
  koppeln, Mirror-Tiling mildern) in `PERF-RUNDE2-C.md`.
  Diese Optimierungen sind NICHT umgesetzt — nur gemessen/vorgeschlagen.
  Budgets im Test sind Regressions-Wächter knapp über Ist-Wert.

## Verifikation

- Tests: web 101/101, docs 101/101 (vorher 99 + 2 neue Testdateien).
- Screenshot: `screenshots/online-122-start.png` (lokal headless).
- Live: nach Push gegen https://letsgonintendo.github.io/sprite-n-run-2.0/
  geprüft (Version online-122 im ausgelieferten HTML/JS).

## Ehrliche Grenzen

- Nur 5 von 19 Charakteren haben generierte Posen; 14 bleiben
  Transform-Atlanten. Ninja-Upwhirl nutzt wiederverwendete
  Ball-Spin-Frames statt eigener Posen.
- Perf-Messung ist headless (Node, Stub-Canvas ohne Raster):
  echte GPU-/Rasterkosten und iPhone-Verhalten sind so nicht
  messbar, Canvas-Op-Zahlen sind der Proxy. Terrain/Charaktere/HUD
  sind nicht mitgezählt (`drawWorld` nicht exportiert).
- Atlas-Speicher: alle 19 geladen ~393 MB dekodiert (Leon allein
  ~150 MB) — Downscale-Cache ist Vorschlag, nicht umgesetzt.
  Preload lädt gezielt Auswahl/Match, Menü-Pfade können weiter
  Atlanten auslösen.
- Kein Test auf Leons Geräten, kein Zwei-Geräte-Online-Test in
  dieser Runde; Checksum-Erweiterung ist per Test geprüft, nicht
  im echten Online-Match. Leons Urteil zu Atlanten/Hold-Steal/
  Portrait steht aus.
