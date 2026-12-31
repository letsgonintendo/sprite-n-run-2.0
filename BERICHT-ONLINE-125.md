# Bericht — online-125
Audits Atlas/Lasso, Bot/Sprite, Perf/Online-Voice umgesetzt (sichere P0/P1):
- Sprite-Spawn-Rotation +3 statt +5: alle 10 Spots (vorher nur 2), Arena 7.
- Lasso-Stehlen/Ablauf gibt Vorbesitzer frei (lassoPulling hing sonst für immer).
- Bot-Input-Gate: geschluckter Press verbraucht keine Cooldowns mehr.
- Lasso-Griff nur einmal (basic.js am Seilstart in der Hand), Doppelgriff in art.js entfernt.
- Drehung/Wirbel ohne Scherung/Höhen-Skalierung, Achse Körpermitte (Paper-Look).
- Leon-Atlas 5120x7680/5,0MB -> 2048x3072/1,05MB (Zelle 256 = bisheriges Runtime-Ergebnis), kein 150MB-Decode-Peak.
- SW: Precache nur Kern (~3MB statt 26MB), Atlanten/BG Runtime-Cache+Preload, Asset-Cache v2, ?v=online- Code cache-first.
- Online: supportsCompactInput (Version>=41 statt Regex), Hello online-125, Checksum sieht itemFlights/blockBumps/countdown/seed.
- Voice /t: onerror nach Start zählt wie onend (Queue hängt nicht), Queue-Cap 5, Dedupe per msg.id.
Tests 103/103 docs+web inkl. neu online125 (14 Checks).
Ehrlich offen: Atlas-Gesichter/Waffen/Posen-Semantik, gemessene CHAR_STATE_BOX aller 19, Hand-Anker-Tabelle, Snapshot-Chunking >16KB, Bot-Navigation vertikal/Waypoints, Reaktion-Stimulus >=0,10s Klärung. Kein iPhone-/Zwei-Geräte-Test hier.
