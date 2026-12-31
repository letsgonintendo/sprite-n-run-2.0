# Bericht — online-131
- Bot10-Messung (64 Matches, deterministisch): vs5 10-4-2, vs7 10-4-2, vs8 12-3-1, vs9 7-9-0. Nicht unbesiegbar, Sprite-Rennen entscheidet. Press-Abstand exakt 0,100s.
- Charge-Deadlock fix: wrongWay Stufe>=8 speichert statt 228s Stillstand; Gate loescht Held-Gegenstuecke (kein Charge-Hang).
- Bot Ziel-Scoring: Sprite-Fuehrung/Prozent statt nur naechster Gegner (3P/4P).
- Atlas: Waffen-Spitze auf Sprite-Envelope gedeckelt, Hand-Anker nicht mehr geclampt, FULLPOWER-Claims ehrlich false, SW Asset-Cache v3 + leon.webp Precache.
- Online Split-Brain: Worker ersetzt stale Same-Role statt 409, Rate 120/s Burst, MQTT/CF Queue behaelt Batches bis Broker/WS bereit, Dedupe gleitend statt clear, Checksum reconnectT/hitstopT, friendCode sanitisiert.
- Voice: Noise-Floor nur bei Nicht-Sprache (Dauersprechen schliesst Gate nicht), Seq-Neustart akzeptiert.
- Split-HUD: Badges/Boxen in Viewport geklemmt (320x568 4P).
Ehrlich offen: Hurtbox Sequenz-Envelope statt Frame-Box, Grab-Posen Waffen in Greifhand bei 6, Frame-Phasen Recovery, Portraet-Skalen 5 Charaktere, Sprite-Routing Wegkosten, Zwei-Geraete Voice, Worker-Deploy noetig fuer Worker-Fixes.
