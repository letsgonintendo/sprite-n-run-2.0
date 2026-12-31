# Bericht — online-124

Integrator-Lauf: Bot-Fixes (Training 2026-12-31) aus dem Working
Tree zusammengeführt, Sound/Map (Victory/Defeat, Menü orchestral,
MapSignatures) verifiziert, dokumentiert und mit eigenem Test
abgesichert, Version `online-123` → `online-124` (Cache-Bust in
index/sw/Imports/Tests, docs+web), Mindmap aktualisiert, Tests
docs+web, Screenshot, Commit. Push versucht der Parent (hier nur
lokal committet, nicht gepusht).

Ehrlich vorweg: Der Sound/Map-Code lag bereits im
online-123-Commit (parallele Runde, dort in Bericht/Mindmap nicht
dokumentiert). Neu in online-124 sind die Bot-Fixes plus der
Sound/Map-Test `tests/sound-map.mjs` (164 Checks) und diese
Dokumentation — kein Sound/Map-Code wurde in dieser Runde
nochmal geändert.

## Bot-Fixes (Stufe 9/10, gemessen im Training 2026-12-31)

Alle Änderungen nur in `botInputInner` (`src/basic.js`, docs=web),
legitime Inputs, keine Cheats, Press-Abstand Stufe 10 ≥ 0,10 s
(Test misst min. Abstand im Match):

- Ducken halten: Die Projektil-Erkennung endete an der
  Körpermitte, der Bot stand in der noch überlappenden Rakete
  auf (540–686 Schaden/16 Matches). Jetzt hält Stufe 8+ das
  Ducken (`_botDuckT`), bis das kleine Projektil ganz an der
  Modellbox vorbei ist.
- Schild-Flucht: Stufe 9/10 lässt früher los (Reichweiten
  165 → 210/235) und rollt mit gehaltenem Schild weg — ohne
  gehaltenes Schild kam keine Rolle, der Bot lief nur los und
  wurde gegrabbt. Stufe 10 rollt statt Schild, wenn der
  Bodengegner in Grab-Reichweite steht (Schild wurde ständig
  gegrabbt, 1400+ Schaden/16 Matches).
- Grab-Mixup Stufe 9/10: Stufe 10 grabbte nur 12–14×/16 Matches
  (Stufe 5: 51×), weil Sprite-Ziel/Disziplin jeden neutralen
  Grab verboten. Jetzt Grab in echter Reichweite
  (`opponentInGrabReach` stand/dash), Gegner am Boden und offen
  (Schild/kein Angriff/Recovery/Landing-Lag), Press nicht vom
  Input-Gate schlucken lassen.
- Raketen-Punish Stufe 9/10: reaktiv gegen ladenden/in Recovery/
  landenden Gegner auf Distanz 260–680 statt nur Decision-Zufall
  (Stufe 10 feuerte seltener als Stufe 7/9), Flugzeit
  eingerechnet, Gegner kann nach Reaktionszeit ausweichen.
- Lade-Disziplin: Stufe 10 lud 126 s/16 Matches gegen Stufe 5
  und verlor das Sprite-Rennen stehend. Nie laden, wenn das
  Rennen zu gewinnen ist (nur wenn eigenes Sprite-Ziel klar
  weiter ist), Mindestdistanz 355 → 430, Teil-Ladung
  (1,35 s Stufe 10 / 1,6 s Stufe 9) statt immer voll, voll nur
  als Finisher gegen schwachen Gegner (≤ 70 %).
- Kein Press-Wiederholen in der Rolle (wiederholte
  Schild-Presses blockierten per Input-Gate den nächsten
  echten Angriffs-Press), Kanten-Lasso Stufe 8+ bleibt echte
  Sprite-Route (Einschränkung auf reine Recovery kostete Siege
  gegen Stufe 7).
- Tests: `tests/bot-training.mjs` erweitert (Ducken halten bis
  Rakete vorbei + Aufstehen danach, Grab-Mixup in Reichweite,
  Raketen-Punish gegen Laden, Press-Abstand ≥ 0,10 s, neue
  Moves Grab/Uppercut im Match).

## Sound/Map (Code aus online-123, hier verifiziert/getestet)

- Victory/Defeat: eigene Winner-Screen-Themen in `music.js`
  (Victory 132 BPM C-Dur, Blech/Chor/Pauken; Defeat 72 BPM
  A-Moll, tiefe Streicher/Chor, fast keine Percussion) plus
  Jingles (win=victory steigende Fanfare, lose=defeat Moll-
  Abstieg, Orchestrierung in `jingle()` mit Pauken/Glocken/
  Chor-Schlussakkord bzw. Cello/Chor/dumpfer Glocke).
  `matchEndKindFor(winnerId, localSlots)`: Victory nur, wenn
  ein lokaler Spieler gewonnen hat (CPU-Sieg = Defeat, Online
  eigener Slot Host 0/Gast 1, Zuschauer ohne lokale Slots =
  Victory). `menus.js showResult` setzt Thema + Jingle,
  `showScreen('result')` überschreibt es nicht mit dem Main
  Theme, Rematch/Lobby/Hauptmenü wechseln wie bisher.
- Menü-Sounds orchestral statt Sinus: `MENU_SOUND_SPEC` mit
  22 Arten (nav, confirm, back, pause, resume, slider, toggle,
  error, ready, connect, start, join, leave, friend-add/
  remove/block/unblock, chat-open/close/send/receive/tts) als
  kurze Motive aus den gerenderten Instrumenten-Samples
  (Pizzicato/Harfe/Holzbläser/Blech/Streicher/Cello/Marimba/
  Glocken), abgespielt über `playOrchestralMenuSound` durch
  den Menü-Mixer, kein roher Oszillator mehr.
- MapSignatures: `MAP_SIGNATURES` in `maps.js` für alle
  17 Maps — Wetter/Mood (fehlte bei 15 von 17 Maps) plus drei
  Erkennungs-Elemente je Level (z. B. Cybercity: Neon-
  Turmviertel · Sky-Bridges · Nasse Avenue; Grasland:
  Windmühle & Bauernhof · Blumenwiesen · Hügel-Plattformen).
  `expandMap` schreibt weather/mood ins Theme und die Signatur
  an die Map, die Map-Wahl zeigt die Elemente auf der Karte.
  Keine neuen Tiles/Mechaniken.
- Neuer Test `tests/sound-map.mjs` (docs+web, 164 Checks):
  Victory/Defeat-Themen/Genres/Jingle-Richtung,
  `matchEndKindFor` für lokal/CPU/2P/Online/Zuschauer, alle
  22 Menü-Sound-Arten mit gültigen Instrumenten, alle
  17 Signaturen verschieden mit Wetter/Mood im Theme und
  Verdrahtung in `menus.js`.

## Verifikation

- Tests: docs 102/102, web 102/102 (alle `tests/*.mjs`
  einzeln per Node, inkl. neu sound-map 164 Checks und
  erweitertem bot-training).
- Screenshot: `screenshots/online-124-start.png` (lokal
  headless, docs/ per HTTP serviert).
- Live-Check nach Push durch den Parent gegen
  https://letsgonintendo.github.io/sprite-n-run-2.0/ (fester
  Link, Version online-124 im ausgelieferten HTML/JS) — hier
  nicht gepusht, also noch nicht live geprüft.

## Ehrliche Grenzen

- Sound/Map-Code stammt aus dem online-123-Commit, nicht aus
  dieser Runde; online-124 dokumentiert/testet ihn und bringt
  die Bot-Fixes. Ob Victory/Defeat/Menü-Sounds/MapSignatures
  Leon gefallen, steht aus (kein Hör-/Seh-Urteil von ihm).
- Bot-Zahlen sind Trainings-Messungen aus den Code-Kommentaren
  (headless), kein Beweis, dass Stufe 10 jetzt praktisch
  unschlagbar ist, und kein Test auf Leons Geräten.
- Kein Zwei-Geräte-Online-Test in dieser Runde.
