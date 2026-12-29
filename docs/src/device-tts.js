// Geraete-Sprachsynthese (online-26, Leon: "Nimm doch
// einfach irgendwas kostenloses"): Die echte deutsche
// Stimme des Geraets (iPhone/iPad: Anna/Yannick, Windows:
// Katja/Hedda/Stefan, Android/Chrome: Google Deutsch)
// spricht Muse generierte Antworten live im Spiel.
// Kostenlos, kein Account, kein API-Key, kein Download,
// kein Upload: Nur der Text laeuft ueber den Voice-Kanal,
// gesprochen wird lokal auf dem Empfaenger-Geraet.
// Gepruefte Alternativen: Piper-WASM deutsche Stimme
// ~63 MB Modell + ~29 MB Runtime/Phonemizer (~92 MB
// Erstdownload, GPL-Phonemizer), Kokoro-82M offiziell
// ohne Deutsch (nur Community-Finetunes, ~90-326 MB).
// Darum Geraete-Stimme als Hauptweg, eigene Formant-
// Synthese (live-tts.js) nur noch Notfall-Fallback,
// wenn ein Geraet keine deutsche Stimme hat/blockiert.

// Bekannte gute deutsche Stimmen zuerst (freundlich,
// menschlich), dann jede andere de-Stimme.
const PREFERRED = [
  'anna', 'yannick', 'katja', 'hedda', 'stefan',
  'google deutsch', 'microsoft katja', 'microsoft hedda',
  'microsoft stefan', 'petra', 'markus', 'viktor',
  'helena', 'conrad', 'amala', 'bernd', 'christoph',
  'gisela', 'klaus', 'tanja', 'vicki'
];

export function germanVoiceScore(voice) {
  const lang = String(voice?.lang || '').toLowerCase()
    .replace('_', '-');
  if (!lang.startsWith('de')) return -1;
  let score = 100;
  if (lang === 'de-de') score += 40;
  else if (lang.startsWith('de-')) score += 10;
  // Lokale Stimme: kein Netz, keine Verzoegerung,
  // funktioniert auch offline.
  if (voice.localService) score += 25;
  if (voice.default) score += 5;
  const name = String(voice?.name || '').toLowerCase();
  const idx = PREFERRED.findIndex(p => name.includes(p));
  if (idx >= 0) score += (PREFERRED.length - idx) * 2;
  // Kompakt-/Roboter-Varianten auf iOS meiden.
  if (/compact|eloquence|novelty|whisper|zarvox|trinoids|bad news|good news|bells|bubbles|cellos|organ|superstar|wobble|jester|junior|ralph|fred|albert|bahh|boing|deranged|hysterical|princess|bruce|agnes|kathy/.test(name))
    score -= 60;
  return score;
}

export function pickGermanVoice(voices) {
  let best = null, bestScore = -1;
  for (const v of voices || []) {
    const s = germanVoiceScore(v);
    if (s > bestScore) { bestScore = s; best = v; }
  }
  return bestScore >= 0 ? best : null;
}

// Lange Utterances haengen auf iOS/Chrome gern; in
// Satzstuecke <= 140 Zeichen teilen, Reihenfolge bleibt.
export function splitTtsSentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) || [clean];
  const out = [];
  for (let part of parts) {
    part = part.trim();
    while (part.length > 140) {
      let cut = part.lastIndexOf(', ', 140);
      if (cut < 60) cut = part.lastIndexOf(' ', 140);
      if (cut < 60) cut = 140;
      out.push(part.slice(0, cut + 1).trim());
      part = part.slice(cut + 1).trim();
    }
    if (part) out.push(part);
  }
  return out;
}

// Freundlich/menschlich statt Roboter: leicht waermere
// Tonhoehe, natuerliches Tempo.
export const DEVICE_TTS_RATE = 0.98;
export const DEVICE_TTS_PITCH = 1.05;
