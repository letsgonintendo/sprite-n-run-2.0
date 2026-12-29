// Lobby-/Spiel-Chat mit /t-KI-Stimme (online-27, Leon):
// T oeffnet den Chat, sobald man in einer Lobby connected
// ist oder im Online-Spiel. Normaler Text ist Chat, /t
// <Text> spricht die KI-Stimme bei allen Verbundenen.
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

export function appendChatMessage(messages, message) {
  const next = [...(Array.isArray(messages) ? messages : []),
    message];
  return next.slice(-CHAT_MAX_MESSAGES);
}
