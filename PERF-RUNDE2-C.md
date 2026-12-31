# Runde 2 C — Debug/Performance (gemessen online-121, integriert online-122)

Arbeiter C, nur `online.js` + Tests + dieser Report. `basic.js`/`art.js`
(Arbeiter B) nicht angefasst; alles dazu unten ist Messung + Vorschlag.
Messung headless (Node, Stub-Canvas ohne Raster):
echte GPU-/Rasterkosten sind so nicht messbar, Canvas-Op-Zahlen sind
der vergleichbare Proxy. VM lief parallel mit anderen Arbeitern —
Zeitwerte schwanken, Op-Zahlen sind deterministisch. Wiederholbar:
`node web/tests/perf-frame-budget.mjs` (57 Checks, druckt die Zahlen).

## 1. Frame-Budget 4P (Messung)

Simulation ist nicht das Problem, der Backdrop ist es.

| Teil | Wert |
|---|---|
| Sim-Step 4P @120 Hz (3 Bots + Skript) | avg 0,11–0,13 ms, p50 0,063, p95 0,24–0,30, p99 ~0,5 |
| Sim je 60-fps-Frame (2 Steps) | ~0,25 ms von 16,7 ms |
| Checksum 4P (neu, mit Anim-Feldern) | 0,07–0,08 ms, alle 60 Frames = vernachlässigbar |
| Backdrop Grasland je 4P-Viertel (640×360) | 4.337 Canvas-Ops, JS ~0,21 ms (ruhig) |
| Backdrop Cybercity je 4P-Viertel | 11.344 Ops, JS ~0,42 ms |
| Backdrop Underground je 4P-Viertel | 1.119 Ops, JS ~0,07 ms |
| **4P-Frame nur Backdrop ×4** | **Grasland ~17.300 Ops, Cybercity ~45.400 Ops** (ohne Terrain/Charaktere/HUD) |

Details je Viewport (Grasland 4P-Viertel): drawImage nur 22, aber
fill+stroke 1.025, arc+ellipse 711, Gradienten-Erzeugung 157/Frame.
Cybercity: fill+stroke 2.357, arc+ellipse 1.157. Es sind also nicht
die drawImages, sondern tausende Pfad-Ops (BgLife-Crowd/Tiere,
GroundPlane-Sprenkel, Wetter, Himmel), und sie fallen in jedem der
4 Split-Viewports erneut an. Auf dem iPhone kostet jede Op zusätzlich
Rasterzeit; 45k Ops/Frame allein für den Hintergrund ist der
wahrscheinlichste Grund für 4P-Ruckler.

Sim-Spikes 20–58 ms in der Rohmessung sind Host-Contention, nicht
das Spiel: eine reine Busy-Loop-Kontrolle auf derselben VM zeigt
dieselben Spikes, GC-Pausen sind <0,3 ms (Scavenge).

Nicht gemessen (headless nicht erreichbar): Terrain/Charaktere/HUD —
`drawWorld` in basic.js ist nicht exportiert. Vorschlag an B: kleinen
Test-Hook exportieren (z. B. `drawWorldForTest(ctx, state, view)`)
oder Op-Zähler hinter `?perf=1`, damit der ganze Frame zählbar wird.

## 2. Draw-Calls reduzieren (Vorschläge an B, art.js)

Ziel: Backdrop je 4P-Viertel < 1.500 Ops (Cybercity < 2.500).

1. **BgLife in Perioden-Sprites backen** (`drawBgLife`, `drawCrowd`,
   `drawCow/Chicken/Sheep/tinyPerson`): Crowd (bis 84 Personen) und
   Tiere werden je Viewport komplett als Pfade neu gezeichnet.
   Wie `layerCanvas`: je Kind 2–4 Animations-Frames als Perioden-
   Canvas (BG_PERIOD breit) vorrendern, im Frame nur 1–3 drawImage
   mit Parallax-Offset. Animation bleibt (Frame-Wechsel + leichtes
   Bob per Offset), Ops fallen um geschätzt 60–80 %.
2. **GroundPlane-Sprenkel backen** (`drawBackgroundGroundPlane`):
   90 Ellipsen + 7 Flecken je Periode × ~3 Perioden je Viewport.
   Als Perioden-Canvas mit Alpha backen, Horizont-Sinus bleibt als
   Pfad (billig), Sprenkel = 1 drawImage je Periode.
3. **Gradienten cachen**: 155–168 `createLinear/RadialGradient` je
   Frame/Viewport (Tiere, Himmel, Boden). Entweder mit in die
   gebackenen Sprites (Punkt 1/2 erledigt das) oder Cache-Key
   (Kind + gerundete y-Position). Gradienten-Erzeugung ist auf
   iOS Safari relativ teuer.
4. **Wetter batchen** (`drawPhotoWeather`, Schnee/Glut in
   `drawBgLife`): Regen ist schon ein Pfad (gut), Schnee/Funken
   setzen je Partikel `globalAlpha` + fill. Nach Alpha-Bucket
   gruppieren: 4 Pfade statt 110 fills.
5. **Split-LOD**: In 3P/4P Crowd-/Partikel-/Sprenkel-Zahl mit
   `view.h/393` skalieren (Viertel-Viewport braucht keine volle
   Dichte; die Figuren sind dort halb so groß). Allein das halbiert
   die 4P-Ops, ohne 1P zu ändern.
6. **Tint-Offscreen poolen** (`drawRenderCharacter`, Tint-Zweig):
   `document.createElement('canvas')` bei jedem Treffer-Frame je
   Charakter. Ein wiederverwendetes Canvas je Größe reicht.
7. `charSpriteCache`: 1280×720-Canvas je Key, Key enthält `t*12` →
   ständiges Neu-Erzeugen, bei >64 wird alles verworfen. Für
   Mini-Gegner ok, aber Cache-Größe/Quantisierung prüfen, falls
   B dort weiterbaut.

## 3. Atlas-Downscale-Cache (Vorschlag an B, art.js `atlasImg`)

- Leon-Atlas: Zelle 640, Bild 5120×7680, **dekodiert ~150 MB**,
  gezeichnet wird 116 px hoch = 5,5× Downscale bei jedem drawImage
  (plus Crossfade-Zweitbild). Die anderen 18: Zelle 192,
  1536×2304, ~13,5 MB je Atlas. Alle 19 geladen = **~393 MB**
  dekodiert — auf iOS ein Speicher-/Tab-Kill-Risiko, wenn die
  Auswahl alle Atlanten lädt.
- Fix: in `atlasImg` nach `onload`, wenn Zelle > 256, einmalig in
  Offscreen-Canvas mit Zelle 256 herunterrechnen (Leon:
  2048×3072 = 25 MB, 6× weniger; stufenweise 640→320→256 gegen
  Aliasing, `imageSmoothingQuality='high'`), danach Original-
  Referenz loslassen (`e.img = downscaled`), damit die 150 MB
  frei werden. Zeichen-Code muss die effektive Zellgröße aus dem
  Cache nehmen statt `atlasFor(id).cell` (z. B. `e.cell`).
  256er-Zelle deckt 116 CSS-px bis DPR ~2,2 scharf ab; wer DPR 3
  voll will, nimmt 320 (39 MB, immer noch ~4× weniger).
- Zusätzlich: Atlanten nur für Charaktere im Match laden, nicht
  für die ganze Auswahl (Portrait nutzt Renderbild, nicht Atlas —
  bitte gegenprüfen, dass kein Menü-Pfad `atlasImg` für alle 19
  auslöst).

## 4. BG-Foto Y / camY-Kopplung (Befund + Vorschlag, art.js)

- Szene: `bgComposition` groundY sättigt ab camY ≥ 900
  (lift-Formel), Horizont wandert 216,0 → 203,4 (640×360).
- Foto: `drawBackdrop` y-Offset `min(20, camY*0,016)` sättigt erst
  ab camY 1250. Zwischen camY 900 und 1250 driftet das Foto
  **5,6 px gegen die Szene** (Foto bewegt sich, Markt/Boden steht).
  Richtung stimmt, Sättigung nicht gekoppelt.
- Fix (eine Quelle): Foto-Y aus demselben `lift` ableiten, z. B.
  in `bgComposition` `photoY = view.h - h - (1-lift) * 14` mit
  ausgeben und in `drawBackdrop` verwenden. Dann sättigen Foto
  und Szene gemeinsam, Drift = 0. Test in
  `perf-frame-budget.mjs` (d) dokumentiert den Ist-Zustand.

## 5. Mirror-Tiling-Wiederholung mildern (Vorschläge, art.js)

Ist: Foto 1600×900, `h = view.h*1,14`, tileW im 4P-Viertel 730 px
bei 640 px Breite (1P 852×393: tileW ~796 px). Spiegelachse alle
730 px, auffällige Motive (Turm, Baum, Schild) wiederholen sich
gespiegelt im selben Bild — die Symmetrie ist der verräterische
Teil, nicht die Naht (die ist sauber).

Milderung ohne neue Assets, in Reihenfolge Aufwand/Nutzen:

1. **Zweite, langsamere Foto-Ebene versetzt**: dasselbe Foto mit
   anderem Parallax (z. B. 0,02 statt 0,035), 1,3× Höhe und
   Haze dazwischen — bricht die erkennbare Symmetrie der vorderen
   Ebene (klassischer Trick, kostet 2–3 drawImage mehr).
2. **Kachel-Phase je Map/Runde versetzen** und tileW leicht
   strecken (h × 1,25 statt 1,14): Spiegelachse wandert aus der
   Bildmitte, Wiederholung seltener im Blickfeld. Achtung:
   Foto-Horizont muss zur groundY passen (Punkt 4 koppeln).
3. **Vignette/Haze-Gradient stärker an den Rändern**: lenkt vom
   Achsenbereich ab, praktisch gratis (1 fillRect, existiert
   schon als Haze — nur Form anpassen).
4. Langfristig: Foto als echtes 2:1-Panorama (3200×900) generieren
   lassen, dann ist tileW > 2× Viewport und die Spiegelung im
   Normalfall unsichtbar. Kostet Asset-Arbeit, kein Code.

## 6. Online-Checksum Anim-Felder (umgesetzt, online.js + docs)

`stateChecksum` sah bisher nur einen Teil der Anim-Zustände.
Jetzt zusätzlich je Spieler alle simulationsseitigen Anim-Timer/
Zustände aus basic.js: grounded/sprinting/ducking/wallSliding,
jumpStage/chain, ballSpin/runPhase (modulo, gegen Float-Drift),
slide/pound/dodge (T, Kind, Richtung, Form), attackSeq/combo,
charging/chargeT, shielding/shieldBreak, hitPose/hitAnimT,
grabKind/pummel, airThrow-Anim, screw, coffin, victory, drink/
eat/vomit, portal, ledge/edge, knockCap, rollCancel u. a.
Bewusst draußen: `_vis*`/`_snd*` (lokal), `away`/reconnect
(lokal), Kamera/Effekte — die dürfen keinen Desync auslösen
(Test prüft das). Projektile/Bomben/leere Dosen jetzt einzeln
(Art, Besitzer, x/y/vx/vy, Leben) statt nur Anzahl; Gegner mit
vx/vy/charId/phase. Kosten 0,07 ms je Aufruf (4P), Aufruf alle
60 Frames — kein Frame-Budget-Thema.

## Dateien

- `web/src/online.js` + `docs/src/online.js` (identisch): Checksum.
- `web/tests/perf-frame-budget.mjs` + `docs/tests/…` (neu, 57
  Checks): Messung + Regressions-Budgets (Ops knapp über Ist,
  damit B's Reduktionen sichtbar werden und Rückschritte auffallen).
- Dieser Report. Kein Commit.

Verifiziert: `perf-frame-budget` grün (web+docs), `online.mjs`
203 Checks grün, alle 11 Tests, die `stateChecksum` nutzen, grün.
