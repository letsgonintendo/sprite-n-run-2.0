# Bericht — online-130
- Snapshot-Envelope: Chunk-Schwelle 8000/7000, CF-Flush teilt Batches auf Envelope <=15000 (Worker-Limit 16384, vorher stiller Drop ab ~13,9KB), Queue-Cap 200.
- Directory: CF-Ergebnis auch ohne MQTT, close() löscht CF-Lobby.
- Voice: Noise-Floor darf steigen (kein Dauer-Senden), Seq-Dedupe eingehend.
- Greifhand-Anker semantisch: Piratin/Samurai/Ritter/Waldläuferin/Leon Hand statt Waffenspitze/Fragment.
- Porträts Waldläuferin/Piratin/Magierin/Cyberpunk/Wikingerin maskiert aus Atlas-Idle (kein Gesicht in Auswahl/Lobby/Player-Card).
- Cowboy CHAR_MODEL_BOX korrigiert.
Ehrlich offen: Owner-Code hartkodiert, Lobby-Ownership, Fallback-Split-Brain, Waffen-Kontinuität/Grab-Skalen, Hurtbox Envelope, Stufe10-Messung, Zwei-Geräte Voice.
