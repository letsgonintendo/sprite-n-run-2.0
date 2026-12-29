// Lobby-/Spiel-Chat mit /t-KI-Stimme (online-34, Leon):
// T oeffnet den Chat, sobald man in einer Lobby connected
// ist oder im Online-Spiel. Normaler Text ist Chat, /t
// <Text> sendet nur Text, jedes Geraet spricht ihn lokal
// mit seiner Geraete-KI-Stimme (online-34, kein Audio-Kanal).
export const CHAT_MAX_CHARS = 240;
export const CHAT_MAX_MESSAGES = 50;

export function sanitizeChatText(raw) {
  return String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT_MAX_CHARS);
}

// Eingabe deuten: leer / normaler Chat / /t-KI-Stimme /
// Fehler (nur /t ohne Text). /t ist case-insensitiv und
// braucht ein Leerzeichen, damit "/test" Chat bleibt.
export function parseChatInput(raw) {
  const text = sanitizeChatText(raw);
  if (!text) return { kind: 'empty', text: '' };
  const m = text.match(/^\/t(?:\s+(.*))?$/i);
  if (m) {
    const spoken = sanitizeChatText(m[1] || '');
    if (!spoken) return { kind: 'error', text: '',
      message: 'Nach /t fehlt der Text für die KI-Stimme.' };
    return { kind: 'tts', text: spoken };
  }
  return { kind: 'chat', text };
}

// Chat gibt es nur connected: Lobby (wartend/verbunden/
// verbindend, auch Hintergrund-Lobby) oder Online-Match
// (inkl. Pause/Nur-Lobby, solange Session lebt).
export function chatAvailable({ hasSession = false,
  state = null, inMatch = false } = {}) {
  if (!hasSession) return false;
  if (inMatch) return true;
  return ['waiting', 'connecting', 'connected'].includes(state);
}

// Chat-Knopf-Position (Leon online-34): Im Lobby-Menue und
// ueberall ausserhalb des Games oben rechts in der Ecke, im
// Game wie bisher rechts neben dem Pause-Symbol. Gedrueckt
// (Chat offen) bzw. waehrend das Chat-Fenster ausfadet ist
// der Knopf ausgeblendet und kommt erst wieder, wenn das
// Fenster weg ist.
export function chatButtonPlacement({ available = false,
  open = false, fading = false, inGame = false } = {}) {
  if (!available || open || fading) return 'hidden';
  return inGame ? 'pause' : 'corner';
}

// Audio-Sichtbarkeit (Leon online-34): Speech-to-Text-
// Nachrichten einzeln ausblendbar, oder alle Chat-
// Nachrichten. Nur Anzeige: Mikrofon/Voice/STT-Relay
// laufen unveraendert weiter.
export function chatMessageVisible(message, settings = {}) {
  if (settings.showChatMessages === false) return false;
  if (message?.transcript &&
      settings.showTranscriptMessages === false) return false;
  return true;
}
export function visibleChatMessages(messages, settings = {}) {
  return (Array.isArray(messages) ? messages : [])
    .filter(m => chatMessageVisible(m, settings));
}

export function appendChatMessage(messages, message) {
  const next = [...(Array.isArray(messages) ? messages : []),
    message];
  return next.slice(-CHAT_MAX_MESSAGES);
}

// Chat-Feed (Leon online-34): unten links spawnen die
// neuesten Nachrichten und ruecken nach oben, wenn eine
// neue kommt. Maximal 6 Zeilen sichtbar, wenn der Chat
// nicht geoeffnet ist; eine Zeile fadet weg, sobald sie
// die 7. waere oder 5 Sekunden alt ist.
export const CHAT_FEED_MAX_LINES = 6;
export const CHAT_FEED_TTL_MS = 5000;
export function visibleChatFeed(messages, now = Date.now(),
  open = false, settings = {}) {
  if (open) return [];
  const fresh = visibleChatMessages(messages, settings)
    .filter(m => m && Number.isFinite(m.at) &&
      now - m.at < CHAT_FEED_TTL_MS);
  return fresh.slice(-CHAT_FEED_MAX_LINES);
}
// Fade-Faktor einer Feed-Zeile: letzte halbe Sekunde
// sanft ausblenden statt hart verschwinden.
export function chatFeedOpacity(message, now = Date.now()) {
  const age = now - (message?.at ?? now);
  if (age >= CHAT_FEED_TTL_MS) return 0;
  if (age <= CHAT_FEED_TTL_MS - 500) return 1;
  return Math.max(0, (CHAT_FEED_TTL_MS - age) / 500);
}
