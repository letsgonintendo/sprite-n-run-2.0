# Sprite N Run Server auf Cloudflare (kostenlos)

Eigener Server über Port 443 (WebSocket): Räume, Lobby-/
Serverliste, Servername, Official-Präsenz. Kein Secret im
Spiel-Client. Ehrlich: Bewiesen ist er erst nach dem Deploy
mit Leons Account; lokal sind Logik-Tests grün
(`node test/worker.test.mjs`).

## Einrichten (Leon, einmalig, kostenlos, keine Kreditkarte)

1. Auf https://dash.cloudflare.com kostenlos registrieren
   (E-Mail + Passwort selbst wählen, Muse legt keinen Account
   an und kennt das Passwort nicht).
2. Auf dem PC Node.js installieren (falls nicht vorhanden),
   dann im Ordner `server/cloudflare`:
   `npx wrangler login` – Browser öffnet sich, bei Cloudflare
   einloggen und Zugriff erlauben.
3. Owner-Hash setzen (nur Hash, nie der Code im Repo). Code
   ist derselbe wie im Spiel unter Server hosten → Owner-Code.
   Hash erzeugen (PowerShell/Terminal, Code einsetzen):
   `node -e "crypto.subtle.digest('SHA-256',new TextEncoder().encode('DEIN-CODE')).then(b=>console.log([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')))"`
   Dann: `npx wrangler secret put OWNER_CODE_HASH`
   und den Hash einfügen.
4. Deployen: `npx wrangler deploy`
5. Wrangler zeigt eine URL wie
   `https://sprite-n-run-server.<dein-name>.workers.dev`.
   **Diese URL an Muse schicken.** Muse trägt sie als
   Standard ins Spiel ein; danach läuft Online primär über
   deinen Server, der öffentliche 443-Fallback bleibt.
   Alternativ selbst eintragen: Spiel → Einstellungen →
   Online Konfiguration → Server-URL speichern.

## Grenzen ehrlich

- Free Plan hat Tageslimits (Requests/Durable Objects). Für
  private Runden reicht das; bei vielen Spielern später
  prüfen, nie automatisch kostenpflichtig.
- Official-Toggle: Server prüft den Owner-Code gegen den
  Hash. Ohne gesetztes Secret wird Official abgelehnt.
- Voice-Chat läuft weiter best effort über PeerJS, Spiel-
  Nachrichten über diesen Server.
