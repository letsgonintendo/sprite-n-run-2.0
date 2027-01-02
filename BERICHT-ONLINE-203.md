# online-203: Sprite-Takt – Moveset verbessert, Movement zuerst

Leon: „Ich möchte von dir das du unser derzeitiges move Set
mit dem neu gelernten verbesserst. Achte darauf das Smash
Bros Ultimate movement Priorität hat, alles was hinderlich
für super smash bros movement ist, soll nicht umgesetzt
werden. Ich möchte vorallem das du aus den gelernten Sachen
das herausziehst was ein fighting game aus macht und nicht
eins kopieren.“

## Was ein Fighting Game ausmacht (herausgezogen, nicht kopiert)

Nicht übernommen: fremde Moves, Meter, Motion-Inputs,
Blockstun-Ketten, Jumpsquat, Landing-Lag. Übernommen als
Prinzipien und in Sprite N Runs eigene Identität übersetzt
(„Sprite-Takt“, `SPRITE_TAKT_SPEC` in `basic.js`):

1. **Risiko ↔ Belohnung ↔ Spannung ↔ Lösung.** Prozent ist
   die Spannungsanzeige, der KO die Lösung. Jeder Move muss
   sagen, was er riskiert und was er dafür bekommt.
2. **Sicherheit ist relativ zur Antwort.** „Safe on shield“
   heißt: keine Out-of-Shield-Antwort passt ins Fenster –
   und Spacing entscheidet, ob sie überhaupt reicht.
3. **Attack / Shield / Grab bleibt das Dreieck**, Shield-
   Schrumpfen ist die sichtbare Druckuhr.
4. **Treffer, Block und Whiff sind drei verschiedene
   Ausgänge** und müssen sich verschieden anfühlen.
5. **Verteidigungs-Spam muss teurer werden, ohne Movement
   zu bremsen.**
6. **Feedback ist ein System:** Zustand muss am Character
   ablesbar sein (Weiss-Flickern = unverwundbar).

## Audit (online-202, gemessen)

- Shield-Stun war fast flach: ~9–12 Frames für 5 % wie für
  20 % Schaden. Schwere Moves waren auf Schild doppelt
  bestraft (lange Recovery + kaum mehr Stun), Schilddruck
  war schwach (Rakete nur 12 von 100 Schild-HP).
- Parry gab +3 Frames, aber Shield-Drop-Lag (7f) fraß den
  Vorteil: Neutral-Quick nach Parry war langsamer als die
  Erholung des Angreifers.
- Hit, Block und Whiff hatten exakt dieselbe Recovery –
  Treffen lohnte sich frame-technisch nicht.
- Dodge war die ganze Dauer (25–29f) unverwundbar, ohne
  Ermüdung, beliebig kettbar.
- Keine Out-of-Shield-Tabelle; Sicherheit wurde nur an
  Recovery gemessen.

## Änderungen (online-203)

### 1. Schilddruck skaliert mit Schlagstärke
- Shield-Stun: `6 + Schaden × 0,55` Frames, gedeckelt
  8–18f. Uppercut (11 %) 12f, Rakete (20 %) 17f, Slide
  (5 %) 9f.
- Schildschaden: `4 + Schaden × 0,55`. Rakete 15 statt 12,
  Ftilt 9,5 statt 8,5 – Druck auf die Blase zählt jetzt,
  Schildbruch ist eine echte Drohung statt Dekoration.
- Leichte Quicks sind auf Schild fast sicher, machen aber
  wenig Schildschaden; schwere drücken stark, bleiben offen.

### 2. Out-of-Shield-Tabelle + Sicherheits-Tabelle
`OUT_OF_SHIELD` und `moveSafetyTable()` in `basic.js` sind
jetzt die eine Wahrheit: Grab 5f, Upswing 10f, Uppercut
9f (Drop-Lag + Startup), Sprung/Rolle/Spot = Flucht.
Block-Advantage = Shield-Stun − Recovery.

| Move | Schaden | Startup/Active/Recovery (f) | Shield-Stun (f) | Schildschaden | Block-Adv. | Punish (wenn Reichweite reicht) |
|---|---|---|---|---|---|---|
| jab (Luft) | 6 | 0/17/6 | 9 | 7,3 | +3 | — |
| uppercut | 11 | 2/4/9 | 12 | 10,1 | +3 | — |
| jab2 | 7 | 4/7/17 | 10 | 7,9 | −7 | grab |
| jab3 | 12 | 7/10/26 | 13 | 10,6 | −13 | grab, upswing, uppercut |
| ftilt | 10 | 3/7/19 | 12 | 9,5 | −7 | grab |
| dash | 13 | 3/10/23 | 13 | 11,2 | −10 | grab, upswing, uppercut |
| upswing | 12 | 10/14/26 | 13 | 10,6 | −13 | grab, upswing, uppercut |
| upwhirl/sidewhirl | 3,5/Hit | 0/29/16 | 8 | 5,9 | −8 | grab |
| slide | 5 | 2/28/23 | 9 | 6,8 | −14 | grab, upswing, uppercut |
| dair | 14 | 8/10/27 | 14 | 11,7 | −13 | grab, upswing, uppercut |
| charge | 10 | 3/7/19 | 12 | 9,5 | −7 | grab |
| missile | 20 | 8/8/25 | 17 | 15 | −8 | grab |
| screw (Fußball) | 10 | 5/50/5 | 12 | 9,5 | +7 | — (Landung bleibt Commitment) |
| bomb | 20 | 5/7/0 | 17 | 15 | +17 | — (Bombe wirkt später, kein Nahkampf-Block) |
| grab (Whiff) | 10 | 5/8/33 | — | — | −21 | grab, upswing, uppercut |

Recovery-Ausnahmen ehrlich eingerechnet: Bombe sofort
lenkbar (0f), Fußball-Sperre 5f nach Landung, Raketen-
Freeze mit 25f Sperre am Ende. Grab-Zeile ist Whiff-Punish,
Grab wird nicht geblockt. Pushback + Spacing können einen
rechnerischen Punish in echt verhindern – das ist Skill,
kein Fehler.

### 3. Treffer-Bestätigung (Hit-Confirm)
Leichter/mittlerer Quick bekommt bei echtem Treffer
Recovery-Frames zurück: Uppercut/Ftilt/Jab/Jab2 −4f,
Dash/Upswing/Dair −2f, einmal pro Angriffs-Instanz.
Block und Whiff trimmen nie. Wer trifft, darf früher
weiter bewegen; wer daneben schlägt, bleibt offen.
Movement wird an keiner Stelle langsamer.

### 4. Dodge-Ermüdung nur gegen Spam
Erster Dodge exakt wie bisher: volle Unverwundbarkeit,
gleiches Tempo, gleiche Distanz, gleiche Dauer. Erst
Ketten-Dodges (nächster Dodge innerhalb 1,2 s) verlieren
Unverwundbarkeits-Anteil: 100 % → 75 % → 55 % → 40 %.
Bewegung bleibt gleich schnell, nur der Schwanz wird
treffbar/greifbar. Weiss-Flickern endet exakt mit der
Unverwundbarkeit, damit man es sieht. Nach 1,5 s Ruhe ist
die Ermüdung weg.

### 5. Parry gibt echte Antwort
Im Parry-Fenster (0,35 s) entfällt Shield-Drop-Lag:
Quick/Grab sofort nach Parry, der +3-Vorteil ist nutzbar
statt von Drop-Lag gefressen.

### Online
Neue Zustände (`dodgeInvulnT`, `dodgeChain`,
`dodgeChainT`, `parryAnswerT`, `hitConfirmSeq`) stehen in
der Checksum (`online.js`) und im Snapshot (ganzer State),
sonst Desync.

## Bewusst NICHT umgesetzt (hinderlich für Smash-Movement)

- Kein Jumpsquat, kein Landing-Lag für Luft-Quick
  (Leon-Regel bleibt), keine Blockstun-Ketten, kein Meter,
  keine Motion-Inputs, kein Stale-Damage (würde Treffer
  heimlich schwächen statt Entscheidungen zu schaffen).
- Keine Recovery-Verlängerung irgendwo: alle Änderungen
  machen Angreifen entweder sicherer bei Treffer oder
  Verteidigung ehrlicher bei Spam.

## Tests

Neuer Test `online203.mjs` (31 Checks): Skalierung,
OoS-Tabelle, Block im Spiel, Parry ohne Drop-Lag,
Hit-Confirm nur bei Hit/einmal, Dodge-Kette gleiche Dauer
mit 75 % Unverwundbarkeit, Schwanz treffbar/greifbar,
Flickern-Ende, Ruhe-Reset, Movement-Priorität.
Volle Suite: **184/184 docs + 184/184 web** bestanden
(3 Alt-Erwartungen an neue Skalierung angepasst:
Mini-Schildschaden; gestagte Dodge-Objekte ohne neue
Felder sind als erster Dodge voll unverwundbar).

## Ehrlich offen

- Zahlen sind Startwerte aus dem Audit, kein Playtest auf
  Leons Gerät: Fühlt sich Schilddruck jetzt richtig an?
  Ist Dodge-Ermüdung spürbar, ohne zu nerven?
- Bot-Matrix wurde nicht neu vermessen; Bots nutzen
  Grab-Punish und Counter-Pläne wie bisher.
- Kein Zwei-Geräte-Online-Test dieser Version.
