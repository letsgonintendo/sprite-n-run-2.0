# online-202: Online-Lag, Dead Code, Debug

Leon: „Der online Modus laggt so sehr, man kann kaum spielen,
kümmere dich darum und suche auch gleichzeitig nach unnötigen
Code lösche ihn und debugge das Spiel"

## Ursache gefunden (gemessen, nicht geraten)

**Nach jedem Stall blieb die Eingabe-Latenz für immer erhöht.**
Die Lockstep-Schleife plante lokale Inputs weiter in die
Zukunft ein, während sie auf den Gegner-Input wartete, holte
die Simulation danach aber nie auf (Pace = Echtzeit). Jeder
Netz-Aussetzer addierte permanente Latenz. Zwei-Peer-
Lockstep-Simulation (40 ms One-Way, ±15 ms Jitter, ein
600-ms-Stall bei 5 s):

| | Eingabe-Latenz @4 s | @8 s | @19 s | Sim-Frames/2400 |
|---|---|---|---|---|
| online-201 | 108 ms | 450 ms | 450 ms | 2336 |
| online-202 | 117 ms | 133 ms | 133 ms | 2398 |

Weitere Szenarien: 25 ms/±30 ms/300-ms-Stall 242→133 ms;
60 ms/±40 ms/1000-ms-Stall 858→175 ms; ohne Stall unverändert
2400/2400 Frames. Genau das fühlt sich an wie „laggt so sehr,
kaum spielbar": Nach dem ersten Wackler steuert sich alles
wie durch Honig, bis zum Matchende.

## Fix (keine Mechanikänderung)

- **Catch-up:** Lokale Inputs werden nur in Echtzeit
  eingeplant; die Sim darf danach bis zu 6 Extra-Steps pro
  rAF aufholen (kurzer Fast-Forward nach Freeze statt
  Dauer-Latenz). Backlog-Cap 72 Frames (600 ms) statt 240.
- **Delay-Erhöhung bei wackeliger Verbindung:** ≥3 lange
  Warte-Episoden (≥100 ms) in 15 s → eigener Input-Puffer
  +3 Frames (max 30), Lücke neutral gefüllt (deterministisch,
  Gegner muss nichts wissen). Toast informiert.
- **Mehr Jitter-Puffer:** adaptives Delay Puffer-Boden
  35→50 ms, Faktor 2,5→3 (35 ms Margin riss bei jedem
  WLAN-Spike). RTT 80 ms: 12→14 Frames; RTT 160: 17→19.
- **Paket bei Maskenwechsel:** Tastendruck wartet nicht mehr
  bis zu 25 ms auf die 3-Frame-Kadenz (frühestens alle
  2 Frames, Rate bleibt ~40/s/Peer).
- **MQTT-Fallback:** Daten nur noch an den Broker, über den
  der Peer zuletzt kam (statt 4× parallel = 4× Uplink);
  Presence weiter an alle, >4 s Stille → wieder alle.
- **Cloudflare-Flush:** Envelope-Länge exakt inkrementell
  statt O(n²)-Stringify bei Snapshot-Chunks (GC-Spikes).
- **Directory:** Lobby-Bus (4 MQTT-WebSockets + Timer) wird
  beim Unregister geschlossen statt im Match offen zu bleiben.

## Messungen

- Worker live: `/health` 200; zwei Clients, 40 Input-Pakete/s
  + Ping 1/s über 10 s: 407/407 zugestellt, Relay-RTT von
  dieser VM 176–186 ms (Proxy-Pfad, nicht Leons Netz).
  Server ist nicht der Engpass; Rate-Limit 120/s/Peer wird
  mit ~53/s (Input+Ping+Hash+Voice) nicht erreicht.
- Sim-Step 0,05 ms, Snapshot 11 KB/2 Chunks, Checksum
  0,01 ms — CPU/Snapshot sind nicht die Ursache.
- Input-Paket 35 Byte (gehaltene Richtung) bis ~176 Byte.

## Dead Code entfernt (beweisbar ohne Referenz)

Statische Analyse über src + index.html + alle Tests:
`fingerSegment`, `LEON_GAIT` (art.js), `portalListForMap`,
`drawAnimeBolt`, `fovForOrientation`, `INPUT_MODES`
(basic.js) — nirgends referenziert, gelöscht. Alles andere
mit wenigen Referenzen ist intern oder per Test benutzt und
blieb (kein Löschen auf Verdacht).

## Debug-Funde

- Worker-Test war seit online-131 rot (erwartete 409,
  Verhalten ist bewusst „stale Rolle ersetzen"); Test auf
  das gewollte Verhalten korrigiert, 21/21 grün.
- Voice läuft über ScriptProcessor (Main-Thread) — bei
  Sprache 10 Pakete/s à ~1,1 KB im selben Kanal wie Inputs.
  Nicht geändert (Verhalten/Risiko), als Restrisiko notiert.
- PeerJS-Voice-Pfad ist nur im MQTT-Fallback erreichbar
  (Cloudflare-Transport hat kein Peer-Objekt); bleibt als
  Fallback bestehen.

## Tests

Neuer Test `online202.mjs` (28 Checks, inkl. Zwei-Peer-
Stall-Simulation). Volle Suite: **183/183 docs, 183/183 web**,
Worker-Test 21/21.

## Ehrlich offen

- Kein Zwei-Geräte-Test auf Leons Netz/Geräten: Ob es sich
  jetzt gut anfühlt, muss sein Playtest zeigen (am besten
  dieselbe Verbindung wie beim Lag-Bericht).
- Fast-Forward nach Stall ist sichtbar (kurz schneller);
  Alternative wäre Dauer-Latenz — bewusst so gewählt.
- Echte RTT/Jitter auf Leons Strecke unbekannt; Delay-
  Erhöhung greift erst nach 3 langen Episoden.
