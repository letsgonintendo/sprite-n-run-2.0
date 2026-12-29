// Live-Text-to-Speech fuer Muse (online-22, Leon 2026-12-29):
// eigene kleine deutsche Formant-Synthese, keine Kosten, kein
// Konto, keine Samples, keine externe Engine. Muse tippt
// beliebigen deutschen Text, die Software erzeugt sofort echte
// Audio-Samples (16 kHz), die als mu-Law-Chunks ueber den
// bestehenden 443-Voice-Kanal in Lobby/Match gehen und beim
// Empfaenger per WebAudio laufen (iOS speechSynthesis wird
// fuer freie Texte nicht mehr gebraucht). Reine Logik, testbar.
export const TTS_SAMPLE_RATE = 16000;
export const TTS_CHUNK_SAMPLES = 1600; // 100 ms pro Chunk
export const TTS_MAX_CHUNKS = 700; // 70 s Obergrenze (lange Saetze)

const ONES = ['null','eins','zwei','drei','vier','fünf','sechs',
  'sieben','acht','neun','zehn','elf','zwölf','dreizehn',
  'vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn',
  'neunzehn'];
const TENS = ['','','zwanzig','dreißig','vierzig','fünfzig',
  'sechzig','siebzig','achtzig','neunzig'];
function spellNumber(n) {
  if (n < 20) return ONES[n];
  if (n < 100) {
    const o = n % 10, t = Math.floor(n / 10);
    return (o ? (o === 1 ? 'ein' : ONES[o]) + 'und' : '') + TENS[t];
  }
  if (n < 1000) {
    const h = Math.floor(n / 100), rest = n % 100;
    return (h === 1 ? 'ein' : ONES[h]) + 'hundert' +
      (rest ? spellNumber(rest) : '');
  }
  return String(n).split('').map(d => ONES[+d]).join(' ');
}
const EXCEPTIONS = {
  live: 'laif', leon: 'leon', wir: 'wier', dir: 'dier', mir: 'mier', muse: 'mjus', sprite: 'sprait',
  run: 'ran', online: 'onlain', lobby: 'lobbi', chat: 'tschät',
  game: 'geim', team: 'tiem', cool: 'kuhl', ok: 'oke',
  handy: 'händi', computer: 'kompjuter', server: 'sörwer',
  ich: 'ich', dich: 'dich', mich: 'mich', nicht: 'nicht',
  jetzt: 'jetzt', und: 'unt', ist: 'ist', zusammen: 'tsussammen',
  geesus: 'dschiesus', minecraft: 'mainkraft',
};
// Graphem -> Phonem (deutsch, bewusst kompakt aber regelbasiert).
// Phoneme: a a: ɐ e: ɛ i: ɪ o: ɔ u: ʊ y: ʏ ø: œ ə aɪ aʊ ɔʏ
// p b t d k g f v s z ʃ ʒ ç x h m n ŋ l r j ts tʃ pf
export function germanPhonemes(rawText) {
  let text = String(rawText || '').toLowerCase()
    .replace(/(\d+)/g, m => ' ' + spellNumber(
      Math.min(999, parseInt(m, 10))) + ' ')
    .replace(/[^a-zäöüß0-9 .,!?;:'-]/g, ' ');
  const out = []; // {p, dur(ms), stress}
  const push = (p, dur, stress = 0) => out.push({ p, dur, stress });
  const words = text.split(/(\s+|[.,!?;:])/).filter(Boolean);
  let sentenceStart = true;
  for (const token of words) {
    if (/^\s+$/.test(token)) continue;
    if (/^[.,!?;:]$/.test(token)) {
      push(token === ',' || token === ';' || token === ':'
        ? 'pause-short' : 'pause-long',
        token === ',' || token === ';' || token === ':' ? 190 : 330);
      if ('.!?'.includes(token)) sentenceStart = true;
      continue;
    }
    let w = EXCEPTIONS[token] || token.replace(/['-]/g, '');
    const fnWord = /^(der|die|das|den|dem|des|ein|eine|einen|einem|und|oder|aber|ist|sind|war|ich|du|er|sie|es|wir|ihr|mit|von|zu|in|im|am|an|auf|für|nicht|auch|noch|so|da|ja|nein|mal|doch|als|wie|bei|nach|vor|über|unter|mein|dein|sein|kein|keine|mich|dich|sich|uns|euch|mir|dir|ihm|ihr|ihnen|man|da|so)$/.test(token);
    let stressed = false;
    const unstressedPrefix = /^(be|ge|ver|zer|ent|emp|er|zu(?=sammen))(?=[a-zäöü]{3,})/.test(token) && !/^(gehen|geben|gegen|gerne|genau|bereit)$/.test(token);
    let vowelCount = 0;
    const vowelAt = i => /[aeiouäöü]/.test(w[i] || '');
    for (let i = 0; i < w.length;) {
      const rest = w.slice(i), c = w[i], prev = w[i - 1] || '';
      const next = w[i + 1] || '', next2 = w[i + 2] || '';
      const stress = (!fnWord && !stressed && !(unstressedPrefix && vowelCount === 0)) ? 1 : 0;
      const markStress = () => { vowelCount++; if (stress) stressed = true; };
      // Mehrbuchstaben zuerst
      if (rest.startsWith('sch')) { push('ʃ', 112); i += 3; continue; }
      if (rest.startsWith('chs') && i > 0) {
        push('k', 70); push('s', 120); i += 3; continue; }
      if (rest.startsWith('ch')) {
        const back = /[aou]/.test(prev) ||
          (prev === 'u' && w[i - 2] === 'a');
        push(back ? 'x' : 'ç', 102); i += 2; continue; }
      if (rest.startsWith('ng')) {
        push('ŋ', 68);
        if (next2 && /[aeiouäöü]/.test(next2) &&
            !/^(er|en|el|em)$/.test(w.slice(i + 2)))
          push('g', 55);
        i += 2; continue; }
      if (rest.startsWith('nk')) {
        push('ŋ', 75); push('k', 80); i += 2; continue; }
      if (rest.startsWith('qu')) {
        push('k', 70); push('v', 70); i += 2; continue; }
      if (rest.startsWith('ph')) { push('f', 115); i += 2; continue; }
      if (rest.startsWith('th')) { push('t', 85); i += 2; continue; }
      if (rest.startsWith('ck')) { push('k', 90); i += 2; continue; }
      if (rest.startsWith('tz')) { push('ts', 112); i += 2; continue; }
      if (rest.startsWith('pf')) { push('pf', 130); i += 2; continue; }
      if ((rest.startsWith('sp') || rest.startsWith('st')) && i === 0) {
        push('ʃ', 120); push(rest[1], 80); i += 2; continue; }
      if (/^(ei|ai|ey|ay)/.test(rest)) {
        push('aɪ', fnWord ? 128 : 168, stress); markStress();
        i += 2; continue; }
      if (rest.startsWith('au')) {
        push('aʊ', fnWord ? 128 : 168, stress); markStress();
        i += 2; continue; }
      if (/^(eu|äu)/.test(rest)) {
        push('ɔʏ', fnWord ? 128 : 168, stress); markStress();
        i += 2; continue; }
      if (rest.startsWith('ie')) {
        push('i:', fnWord ? 105 : 148, stress); markStress();
        i += 2; continue; }
      if (rest.startsWith('aa') || rest.startsWith('ee') ||
          rest.startsWith('oo')) {
        push(c + ':', 155, stress); markStress(); i += 2; continue; }
      if (rest.startsWith('ß') || rest.startsWith('ss')) {
        push('s', 112); i += rest.startsWith('ss') ? 2 : 1; continue; }
      // -er / -en / -el / -em am Wortende (Schwa)
      if (i > 0 && /^(er|en|el|em)$/.test(rest) &&
          /[^aeiouäöü]/.test(prev)) {
        if (rest === 'er') push('ɐ', 78);
        else { push('ə', 42);
          push(rest[1] === 'n' ? 'n' : rest[1], 56); }
        i += 2; continue; }
      if (rest === 'ig' && i > 0) {
        push('ɪ', 68, stress); markStress(); push('ç', 92);
        i += 2; continue; }
      if ('aeiouäöü'.includes(c)) {
        // Laenge: Dehnungs-h, offene Silbe, Wortende = lang;
        // Doppelkonsonant / Konsonantengruppe = kurz.
        const after = w.slice(i + 1);
        const longByH = next === 'h' && !vowelAt(i + 2);
        const openSyllable = next && !/[aeiouäöü]/.test(next) &&
          vowelAt(i + 2) && next !== next2 &&
          !/^(ch|sch|ng|ck|tz|pf)/.test(w.slice(i + 1));
        const beforeCodaR = false; // wir/dir via Ausnahme; Morgen/startet kurz
        const finalVowel = i === w.length - 1;
        const long = longByH || openSyllable || beforeCodaR || vowelAt(i + 1) || next === 'ß' || (finalVowel && c !== 'e');
        const schwaE = c === 'e' && (finalVowel ||
          (i <= 2 && /^(be|ge|ver|zer|ent|emp|er)/.test(w) &&
           /[aeiouäöü]/.test(w.slice(i + 1)) &&
           !stressed && i < 3 && prev !== '') ||
          (fnWord && i > 0));
        let p;
        if (schwaE) p = 'ə';
        else if (c === 'a') p = long ? 'a:' : 'a';
        else if (c === 'e') p = long ? 'e:' : 'ɛ';
        else if (c === 'i') p = long ? 'i:' : 'ɪ';
        else if (c === 'o') p = long ? 'o:' : 'ɔ';
        else if (c === 'u') p = long ? 'u:' : 'ʊ';
        else if (c === 'ä') p = long ? 'e:' : 'ɛ';
        else if (c === 'ö') p = long ? 'ø:' : 'œ';
        else p = long ? 'y:' : 'ʏ'; // ü
        const dur = p === 'ə' ? 46
          : (long ? (fnWord ? 112 : 150) : (fnWord ? 72 : 88));
        push(p, (!stress && vowelCount > 0 && p !== 'ə') ? Math.round(dur * 0.82) : dur, p === 'ə' ? 0 : stress);
        if (p !== 'ə') markStress();
        i += longByH ? 2 : 1;
        continue;
      }
      // Konsonanten
      const wordFinal = i === w.length - 1;
      const devoiced = { b: 'p', d: 't', g: 'k' };
      if ('ptkbdg'.includes(c)) {
        let p = c;
        if (wordFinal && devoiced[c]) p = devoiced[c];
        if (next === c) i++; // Doppelkonsonant einmal
        push(p, 'ptk'.includes(p) ? 82 : 68);
        i++; continue;
      }
      if (c === 'f') { if (next === 'f') i++; push('f', 104); i++; continue; }
      if (c === 'v') { push('f', 92); i++; continue; }
      if (c === 'w') { push('v', 72); i++; continue; }
      if (c === 's') {
        const voiced = (i === 0 && vowelAt(i + 1)) ||
          (/[aeiouäöü]/.test(prev) && vowelAt(i + 1));
        push(voiced ? 'z' : 's', voiced ? 82 : 112);
        i += next === c ? 2 : 1; continue;
      }
      if (c === 'z') { push('ts', 112); i++; continue; }
      if (c === 'x') { push('k', 65); push('s', 115); i++; continue; }
      if (c === 'c') {
        if (/[eiäy]/.test(next)) push('ts', 120);
        else push('k', 85);
        i++; continue;
      }
      if (c === 'j') { push('j', 62); i++; continue; }
      if (c === 'y') {
        if (vowelAt(i + 1)) push('j', 70);
        else { push('ʏ', 95, stress); markStress(); }
        i++; continue;
      }
      if (c === 'm' || c === 'n') {
        if (next === c) i++;
        push(c, 64); i++; continue;
      }
      if (c === 'l') { if (next === 'l') i++; push('l', 66); i++; continue; }
      if (c === 'r') {
        if (/[aeiouäöü]/.test(prev) &&
            (!next || !/[aeiouäöü]/.test(next))) {
          push('ɐ', 72); // vokalisiertes r
        } else push('ʁ', 68);
        i++; continue;
      }
      if (c === 'h') {
        if (i === 0 || /[^aeiouäöü]/.test(prev)) push('h', 66);
        i++; continue;
      }
      i++;
    }
    push('pause-word', sentenceStart ? 12 : 22);
    sentenceStart = false;
  }
  for (const ph of out)
    if (!ph.stress && /^(aɪ|aʊ|ɔʏ)$/.test(ph.p) && ph.dur > 130)
      ph.dur = 128;
  while (out.length && out[out.length - 1].p.startsWith('pause'))
    out.pop();
  return out;
}

// Formanten (F1,F2,F3 Hz) + Typ je Phonem, maennliche Stimme.
const PH = {
  'a': [730, 1090, 2440, 'v'], 'a:': [730, 1090, 2440, 'v'],
  'ɐ': [640, 1190, 2390, 'v'], 'e:': [530, 1840, 2480, 'v'],
  'ɛ': [610, 1720, 2410, 'v'], 'i:': [270, 2290, 3010, 'v'],
  'ɪ': [390, 1990, 2550, 'v'], 'o:': [570, 840, 2410, 'v'],
  'ɔ': [590, 880, 2380, 'v'], 'u:': [300, 870, 2240, 'v'],
  'ʊ': [440, 1020, 2240, 'v'], 'y:': [235, 2100, 2600, 'v'],
  'ʏ': [370, 1900, 2400, 'v'], 'ø:': [430, 1750, 2400, 'v'],
  'œ': [585, 1710, 2380, 'v'], 'ə': [500, 1500, 2400, 'v'],
  'aɪ': [730, 1090, 2440, 'd', 390, 1990, 2550],
  'aʊ': [730, 1090, 2440, 'd', 440, 1020, 2240],
  'ɔʏ': [590, 880, 2380, 'd', 370, 1900, 2400],
  'm': [270, 1050, 2250, 'n'], 'n': [270, 1650, 2550, 'n'],
  'ŋ': [270, 2200, 2700, 'n'], 'l': [380, 1350, 2600, 'l'],
  'ʁ': [430, 1150, 2350, 'vf', 2100], 'j': [250, 2300, 3000, 'l'],
  'v': [350, 1100, 2400, 'vf', 4500], 'z': [350, 1600, 2600, 'vf', 6500],
  'ʒ': [350, 1800, 2600, 'vf', 3200],
  'f': [400, 1200, 2400, 'f', 6500], 's': [400, 1600, 2600, 'f', 7200],
  'ʃ': [400, 1800, 2600, 'f', 3400], 'ç': [300, 2100, 2900, 'f', 4600],
  'x': [500, 1100, 2400, 'f', 2400], 'h': [500, 1500, 2400, 'f', 1600],
  'p': [400, 1100, 2400, 'p', 1800], 'b': [400, 1100, 2400, 'b', 1400],
  't': [400, 1700, 2600, 'p', 4200], 'd': [400, 1700, 2600, 'b', 3200],
  'k': [400, 2300, 2900, 'p', 2600], 'g': [400, 2300, 2900, 'b', 2100],
  'ts': [400, 1700, 2600, 'a', 7000],
  'tʃ': [400, 1800, 2600, 'a', 3400],
  'pf': [400, 1100, 2400, 'a', 6000],
};
const isVowel = p => PH[p] && (PH[p][3] === 'v' || PH[p][3] === 'd');

function biquadBandpass(freq, bw, sr) {
  const w = 2 * Math.PI * Math.min(freq, sr * 0.48) / sr;
  const alpha = Math.sin(w) * Math.sinh(
    Math.log(2) / 2 * (bw / Math.max(60, freq)) * w / Math.sin(w));
  const a0 = 1 + alpha;
  return { b0: alpha / a0, b1: 0, b2: -alpha / a0,
    a1: -2 * Math.cos(w) / a0, a2: (1 - alpha) / a0,
    x1: 0, x2: 0, y1: 0, y2: 0 };
}
function runBiquad(f, x) {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 -
    f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y;
  return y;
}
function retune(f, freq, bw, sr) {
  const n = biquadBandpass(freq, bw, sr);
  f.b0 = n.b0; f.b1 = n.b1; f.b2 = n.b2; f.a1 = n.a1; f.a2 = n.a2;
}

// Text -> Float32Array Samples. Deterministisch (fester
// Noise-Seed), damit Tests stabil sind.
export const TTS_VOICE = Object.freeze({
  pitch: 138, rate: 1.04, formantScale: 0.98,
  breath: 0.003, fricative: 0.58, warmth: 0.72, nasal: 0.34,
});
export function synthesizeGerman(text, opts = {}) {
  const sr = opts.sampleRate || TTS_SAMPLE_RATE;
  const basePitch = opts.pitch || TTS_VOICE.pitch;
  const phonemes = germanPhonemes(text);
  if (!phonemes.length) return new Float32Array(0);
  const question = /\?\s*$/.test(String(text || ''));
  const exclaim = /!\s*$/.test(String(text || ''));
  const totalMs = phonemes.reduce((s, p) => s + p.dur, 0) / TTS_VOICE.rate + 160;
  const total = Math.floor(totalMs / 1000 * sr);
  const out = new Float32Array(total);
  // Formant-Zielkurve je Sample ueber Phonem-Mitten
  // interpolieren (Koartikulation statt harter Schnitte).
  const spans = [];
  let cursor = Math.floor(0.04 * sr);
  for (const ph of phonemes) {
    const len = Math.max(1, Math.floor(ph.dur / TTS_VOICE.rate / 1000 * sr));
    spans.push({ ...ph, start: cursor, len,
      mid: cursor + len / 2 });
    cursor += len;
  }
  const formantAt = (sample) => {
    const spec = (s) => {
      const d = PH[s.p];
      if (!d) return null;
      if (d[3] === 'd') {
        const t = Math.max(0, Math.min(1,
          (sample - s.start) / Math.max(1, s.len)));
        // Diphthong: Ziel erst im letzten Drittel erreichen.
        const e0 = Math.max(0, Math.min(1, (t - 0.38) / 0.52));
        const e = e0 * e0 * (3 - 2 * e0);
        return [d[0] + (d[4] - d[0]) * e,
          d[1] + (d[5] - d[1]) * e, d[2] + (d[6] - d[2]) * e];
      }
      return [d[0], d[1], d[2]];
    };
    let idx = spans.findIndex(s => sample < s.start + s.len);
    if (idx < 0) idx = spans.length - 1;
    const cur = spans[idx];
    const curSpec = spec(cur);
    if (!curSpec) {
      // Pause: letzten Vokal nicht in Schwa/Nasal ziehen.
      for (let i = idx - 1; i >= 0; i--) {
        const f = spec(spans[i]); if (f) return f;
      }
      return [500, 1500, 2400];
    }
    // Nur 28 ms Koartikulation an Grenzen; Vokalmitte bleibt
    // stabil/oral statt franzoesisch zu verschmieren/nasalieren.
    const trans = Math.floor(sr * 0.028);
    const fromStart = sample - cur.start;
    const toEnd = cur.start + cur.len - sample;
    let other = null, t = 0;
    if (fromStart < trans && idx > 0) {
      other = spec(spans[idx - 1]);
      t = 0.5 + 0.5 * (fromStart / trans);
    } else if (toEnd < trans && idx + 1 < spans.length) {
      other = spec(spans[idx + 1]);
      t = 0.5 * (1 - toEnd / trans);
      const a = curSpec, b = other;
      if (!b) return a;
      const e = t * t * (3 - 2 * t);
      return a.map((v, i) => (v + (b[i] - v) * e) *
        TTS_VOICE.formantScale);
    }
    if (!other) return curSpec.map(v => v * TTS_VOICE.formantScale);
    const e = t * t * (3 - 2 * t);
    return other.map((v, i) => (v + (curSpec[i] - v) * e) *
      TTS_VOICE.formantScale);
  };
  const resonators = [0, 1, 2].map(() =>
    biquadBandpass(500, 100, sr));
  const noiseFilter = biquadBandpass(4000, 2400, sr);
  let seed = 22222;
  const noise = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x3fffffff - 1;
  };
  let phase = 0, spanIdx = 0;
  const gains = [1, 0.55, 0.28];
  const bandwidths = [85, 115, 170];
  for (let n = 0; n < total; n++) {
    while (spanIdx < spans.length - 1 &&
           n >= spans[spanIdx].start + spans[spanIdx].len)
      spanIdx++;
    const span = spans[spanIdx];
    const inSpan = n >= span.start &&
      n < span.start + span.len;
    const local = inSpan ? (n - span.start) / span.len : 0;
    const progress = n / total;
    // Pitch: Deklination, Betonung, Frage-Anstieg am Ende.
    let pitch = basePitch * (1.06 - 0.13 * progress);
    if (span.stress) pitch *= 1 + 0.075 *
      Math.sin(Math.PI * Math.min(1, Math.max(0, local)));
    if (progress > 0.9 && !question) pitch *= 0.96;
    if (exclaim) pitch *= 1.1;
    if (question && progress > 0.78)
      pitch *= 1 + (progress - 0.78) * 1.5;
    pitch *= 1 + 0.006 * Math.sin(n / sr * 2 * Math.PI * 5.1);
    phase += pitch / sr;
    if (phase >= 1) phase -= 1;
    // Glottal-Quelle: abklingender Puls je Periode.
    const glottal = Math.exp(-phase * 4.2) -
      0.18 * Math.exp(-phase * 14);
    if (n % 32 === 0) {
      const f = formantAt(n);
      for (let i = 0; i < 3; i++)
        retune(resonators[i], f[i], bandwidths[i], sr);
    }
    let voiced = 0;
    for (let i = 0; i < 3; i++)
      voiced += gains[i] * runBiquad(resonators[i], glottal);
    const d = PH[span.p];
    const type = inSpan && d ? d[3] : 'pause';
    // Huellkurve je Phonem (weiche Raender)
    const edge = Math.min(1, Math.min(local, 1 - local) /
      Math.max(0.02, 16 / span.dur));
    // Legato: stimmhafte Laute fallen nie ganz auf 0 ab,
    // sonst klingt es abgehackt (Leon-Test online-15).
    const legato = (type === 'v' || type === 'd' ||
      type === 'n' || type === 'l' || type === 'vf') ? 0.22 : 0;
    const env = inSpan
      ? legato + (1 - legato) * Math.sqrt(Math.max(0, edge)) : 0;
    let sample = 0;
    if (type === 'v' || type === 'd') {
      sample = voiced * (span.stress ? 1.15 : 1) * env +
        noise() * TTS_VOICE.breath * env;
    } else if (type === 'n' || type === 'l') {
      sample = voiced * (type === 'n' ? TTS_VOICE.nasal : 0.58) * env;
    } else if (type === 'vf') {
      if (n % 32 === 0) retune(noiseFilter, d[4], 2600, sr);
      sample = (voiced * (span.p === 'ʁ' ? 0.52 : 0.42) +
        runBiquad(noiseFilter, noise()) *
        (span.p === 'ʁ' ? 0.13 : 0.3)) * env;
    } else if (type === 'f') {
      if (n % 32 === 0) retune(noiseFilter, d[4],
        span.p === 'h' ? 1800 : 2800, sr);
      const amp = (span.p === 'h' ? 0.22 : 0.8) * TTS_VOICE.fricative;
      sample = runBiquad(noiseFilter, noise()) * amp * env +
        (span.p === 'h' ? voiced * 0.25 * env : 0);
    } else if (type === 'p' || type === 'b') {
      // Verschluss, Burst, Aspiration (stimmlos laenger)
      const burstAt = type === 'p' ? 0.42 : 0.5;
      if (local < burstAt) {
        sample = type === 'b' ? voiced * 0.18 : 0;
      } else {
        if (n % 32 === 0) retune(noiseFilter, d[4], 3000, sr);
        const t = (local - burstAt) / (1 - burstAt);
        sample = runBiquad(noiseFilter, noise()) *
          (type === 'p' ? 0.95 : 0.6) * Math.exp(-t * 3.2) +
          voiced * t * 0.5;
      }
    } else if (type === 'a') { // Affrikate ts/tʃ/pf
      if (local < 0.32) sample = 0;
      else {
        if (n % 32 === 0) retune(noiseFilter, d[4], 3000, sr);
        sample = runBiquad(noiseFilter, noise()) * 0.85 * env;
      }
    }
    out[n] = sample;
  }
  // Leichter Raum + Tiefpass gegen trockenen/abgehackten Klang.
  const delay = Math.floor(sr * 0.09);
  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    const wet = i >= delay ? out[i - delay] * 0.08 : 0;
    lp += TTS_VOICE.warmth * (out[i] + wet - lp);
    out[i] = lp;
  }
  // Normalisieren + weicher Limiter, kein Clipping.
  let peak = 0, sum = 0;
  for (const v of out) { peak = Math.max(peak, Math.abs(v));
    sum += v * v; }
  const rms = Math.sqrt(sum / Math.max(1, out.length));
  const scale = peak > 0
    ? Math.min(0.92 / peak, 0.17 / Math.max(0.001, rms)) : 1;
  for (let i = 0; i < out.length; i++)
    out[i] = Math.tanh(out[i] * scale * 1.15) * 0.9;
  return out;
}

// Samples -> Chunk-Nachrichten (Encode-Funktion wird aus
// online.js injiziert, kein Zirkel-Import).
export function chunkTtsAudio(samples, encodeChunk,
    chunkSamples = TTS_CHUNK_SAMPLES) {
  const chunks = [];
  for (let i = 0; i < samples.length; i += chunkSamples) {
    const slice = samples.subarray(i,
      Math.min(samples.length, i + chunkSamples));
    const { d, lvl } = encodeChunk(slice);
    chunks.push({ seq: chunks.length, d, lvl });
  }
  return chunks;
}

// Empfaenger: Chunks einer Phrase sammeln (Reihenfolge egal,
// Duplikate egal), erst komplett = abspielbar.
export function createTtsAssembler(decodeChunk) {
  const pending = new Map();
  return {
    push(msg) {
      const id = String(msg?.id || '');
      const total = msg?.total | 0, seq = msg?.seq | 0;
      if (!id || total < 1 || total > TTS_MAX_CHUNKS ||
          seq < 0 || seq >= total) return null;
      let entry = pending.get(id);
      if (!entry) {
        entry = { total, text: String(msg.text || ''),
          parts: new Array(total).fill(null), got: 0,
          at: Date.now() };
        pending.set(id, entry);
      }
      if (entry.total !== total || entry.parts[seq]) return null;
      const samples = decodeChunk(msg.d);
      if (!samples || !samples.length) return null;
      entry.parts[seq] = samples; entry.got++;
      if (entry.got < total) return null;
      pending.delete(id);
      const len = entry.parts.reduce((s, p) => s + p.length, 0);
      const all = new Float32Array(len);
      let off = 0;
      for (const p of entry.parts) { all.set(p, off); off += p.length; }
      return { id, text: entry.text, samples: all };
    },
    drop(id) { pending.delete(String(id || '')); },
    clear() { pending.clear(); },
    size() { return pending.size; },
    prune(maxAgeMs = 30000) {
      const now = Date.now();
      for (const [id, e] of pending)
        if (now - e.at > maxAgeMs) pending.delete(id);
    },
  };
}
