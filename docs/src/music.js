// Musik (V10.1 Banger-Produktion): eigene Songs per WebAudio — keine
// 8-Bit-Chiptunes mehr, sondern satte Drums (Kick/Snare/Hats mit Noise
// und Filtern), Sub-Bass, Akkord-Pads, Lead mit Vibrato/Detune,
// Arpeggios, Sidechain-Pumpen, Reverb/Delay, Master-Kompressor und
// Stereo-Breite. Genre pro Map siehe MUSIC_GENRES. Ursprünglich V8/V8.1:
// Samples, keine fremden Melodien. Jedes Thema wird aus seinem 4- bzw.
// 8-taktigen Kern zu einem langen Track ausgebaut: 2 Takte Intro, dann
// A / B / A' / B' mit je 8 Takten (Transposition in der Skala, Oktav- und
// Drum-Variationen, Turnaround im letzten Takt). Der Loop springt nahtlos
// vom Track-Ende zurück zum Loop-Punkt nach dem Intro (Scheduler-Zeit
// läuft ohne Lücke weiter), also 32 Takte Loop ohne hörbaren Bruch.
//
// Noten in den Patterns sind Skalenstufen (0 = Grundton, 7 = Oktave bei
// 7-Ton-Skalen, negative Werte = darunter), '.' = Pause. Dadurch bleibt
// jede Melodie automatisch in der Tonart des Themas.
//
// Single-File-Build: keine Importe, nur export-Statements, Browser-APIs nur
// in Funktionen -> Node-Import crasht nicht. Interne Namen mit mus-Präfix
// gegen Kollisionen im gebündelten Single-File.

// ---------------------------------------------------------------------------
// Reine Daten/Logik (in Node testbar)
// ---------------------------------------------------------------------------

export function noteFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Skalenstufe -> MIDI-Note (Stufe darf über die Skala hinausgehen).
export function degreeToMidi(root, scale, degree) {
  const len = scale.length;
  const octave = Math.floor(degree / len);
  const idx = degree - octave * len;
  return root + scale[idx] + 12 * octave;
}

const musScales = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  pentaMajor: [0, 2, 4, 7, 9],
  pentaMinor: [0, 3, 5, 7, 10]
};

// "4 . 3 2 | 1 . 2 ." -> [4, null, 3, 2, 1, null, 2, null]
function musPat(str) {
  return str.split(/\s+/).filter(t => t !== '' && t !== '|')
    .map(t => (t === '.' ? null : parseInt(t, 10)));
}

// "x...x..." -> [1,0,0,0,1,0,0,0]
function musDrum(str) {
  return str.replace(/[\s|]/g, '').split('').map(c => (c === 'x' ? 1 : 0));
}

function musTheme(id, name, bpm, root, scaleName, waves, lead, bass, arp, drums, swing = 0, opts = {}) {
  const base = {
    lead: musPat(lead), bass: musPat(bass), arp: musPat(arp),
    kick: musDrum(drums[0]), hat: musDrum(drums[1]), snare: musDrum(drums[2])
  };
  const scale = musScales[scaleName];
  const expanded = musExpand(base, scale.length);
  return {
    id, name, bpm, root,
    scale, scaleName,
    waves, // {lead, bass, arp} WebAudio-Oszillator-Typen
    ...expanded,
    swing,
    soft: opts.soft === true // Lounge-Synthese: leiser, gefiltert, lang
  };
}

// Baut aus dem Kern-Pattern (4 oder 8 Takte) den langen Track:
// Intro (2 Takte, reduziert) + A/B/A'/B' (je 8 Takte). B-Teile sind um
// Skalenstufen versetzt (Akkorwechsel-Gefühl, bleibt in der Tonart),
// A' variiert mit Oktav-Sparkles und Fill, B' endet mit Turnaround, der
// harmonisch/rhythmisch in den A-Anfang (Loop-Punkt) führt.
function musExpand(base, scaleLen) {
  const STEPS = 8; // Achtel pro Takt
  const baseBars = Math.max(1, Math.round(base.lead.length / STEPS));
  const reps = baseBars >= 8 ? 1 : 2; // jede Sektion = 8 Takte
  const shift = (deg, by) => {
    if (deg === null || deg === undefined) return null;
    const v = deg + by;
    return v > 24 ? deg : v; // Tonumfang deckeln
  };
  const barOf = (pattern, bar) => {
    const bars = Math.max(1, Math.round(pattern.length / STEPS));
    const start = (bar % bars) * STEPS;
    return pattern.slice(start, start + STEPS);
  };
  const out = { lead: [], bass: [], arp: [], kick: [], hat: [], snare: [] };
  const pushBar = (bar, opts = {}) => {
    const leadBar = barOf(base.lead, bar);
    const bassBar = barOf(base.bass, bar);
    const arpBar = barOf(base.arp, bar);
    for (let i = 0; i < STEPS; i++) {
      out.lead.push(opts.noLead ? null : shift(leadBar[i], (opts.shift || 0) +
        (opts.octaveLead && i % 4 === 0 ? scaleLen : 0)));
      out.bass.push(opts.sparseBass && i % 4 !== 0 ? null : shift(bassBar[i], opts.shift || 0));
      out.arp.push(shift(arpBar[i], (opts.shift || 0) +
        (opts.sparkle && i % 2 === 0 ? scaleLen : 0)));
      out.kick.push(opts.introDrums ? (i === 0 ? 1 : 0) : barOf(base.kick, bar)[i]);
      out.hat.push(opts.introDrums ? (i === 4 ? 1 : 0)
        : opts.denseHat ? 1 : barOf(base.hat, bar)[i]);
      out.snare.push(opts.introDrums ? 0 : barOf(base.snare, bar)[i]);
    }
  };
  // Intro: 2 Takte, kein Lead, ruhiger Bass/Drums -> Loop-Punkt danach.
  for (let bar = 0; bar < 2; bar++) {
    pushBar(bar, { noLead: true, sparseBass: true, introDrums: true });
  }
  const loopStartStep = out.lead.length;
  const section = (opts, vary) => {
    for (let repI = 0; repI < reps; repI++) {
      for (let bar = 0; bar < baseBars; bar++) {
        const globalBar = repI * baseBars + bar;
        pushBar(bar, { ...opts, ...(vary ? vary(globalBar) : {}) });
      }
    }
  };
  section({}, bar => ({ sparkle: bar >= 4 }));                    // A
  section({ shift: 3, denseHat: true });                          // B
  section({}, bar => ({ octaveLead: bar % 2 === 1, sparkle: bar >= 2 })); // A'
  section({ shift: 4, denseHat: true });                          // B'
  // Turnaround im letzten Takt: Bass läuft hoch, Snare-Fill, Lead löst
  // auf die erste A-Note auf -> nahtloser Übergang in den Loop.
  const total = out.lead.length;
  const firstLead = out.lead.slice(loopStartStep).find(n => n !== null) ?? 0;
  for (let i = 0; i < STEPS; i++) {
    out.bass[total - STEPS + i] = i; // Skalenstufen 0..7 aufwärts
    if (i >= 4) out.snare[total - STEPS + i] = 1;
  }
  out.lead[total - 1] = firstLead;
  return {
    ...out,
    bars: total / STEPS,
    loopBars: (total - loopStartStep) / STEPS,
    loopStartStep,
    totalSteps: total
  };
}

// Nächster Step im Scheduler: am Track-Ende zurück zum Loop-Punkt
// (Intro wird nicht wiederholt), Zeitachse läuft lückenlos weiter.
export function nextMusicStep(theme, step) {
  const next = step + 1;
  return next >= theme.totalSteps ? theme.loopStartStep : next;
}

const musDrumsPop = ['x...x...x...x...', '..x...x...x...x.', '....x.......x...'];
const musDrumsDriving = ['x..x..x.x..x..x.', 'x.x.x.x.x.x.x.x.', '....x.......x...'];
const musDrumsSparse = ['x.......x.......', '....x.......x...', '................'];
const musDrumsFunky = ['x..x..x...x.x...', '..x...x...x...x.', '....x.......x..x'];
const musDrumsMarch = ['x...x...x...x...', 'x.x.x.x.x.x.x.x.', '....x...x...x...'];
const musDrumsLounge = ['x.......x.......', '..x...x...x...x.', '................'];
// Synthwave: Four-on-the-Floor-Kick, Offbeat-Hats, Snare auf 2 und 4.
const musDrumsSynthwave = ['x...x...x...x...', '..x...x...x...x.', '....x.......x...'];

export const MUSIC_THEMES = {
  // Main Theme: peppiger Ohrwurm-Hook (8 Takte, Motiv-Wiederholung mit
  // Variation, treibender Bass, dichte Drums, Harmonie-Stimme im Engine).
  menu: musTheme('menu', 'Main Theme', 134, 48, 'pentaMajor',
    { lead: 'square', bass: 'triangle', arp: 'square' },
    '4 . 4 3 | 2 . 3 . | 4 . 4 5 | 4 3 2 . | 4 . 4 3 | 2 . 3 4 | 5 . 4 3 | 2 3 4 . | ' +
    '4 . 4 3 | 2 . 3 . | 4 . 4 5 | 6 5 4 . | 5 . 4 3 | 2 . 3 4 | 3 2 1 2 | 0 . . .',
    '0 . 0 3 | 0 . 0 3 | 4 . 4 3 | 2 . 2 . | 0 . 0 3 | 0 . 0 3 | 4 . 3 . | 2 . 3 . | ' +
    '0 . 0 3 | 0 . 0 3 | 4 . 4 3 | 3 . 3 . | 2 . 2 3 | 4 . 4 . | 3 . 2 . | 0 . . .',
    '. 2 . 3 | . 2 . 3 | . 3 . 4 | . 2 . 1 | . 2 . 3 | . 2 . 3 | . 4 . 3 | . 2 . 3 | ' +
    '. 2 . 3 | . 2 . 3 | . 3 . 4 | . 5 . 4 | . 4 . 3 | . 3 . 4 | . 2 . 1 | . 0 . .',
    musDrumsDriving),

  // Einstellungen: Lounge-/Bossa-Version des Main Themes – exakt der
  // erkennbare Hook (erste 8 Takte), aber 92 statt 134 BPM, leichter
  // Swing, Sinus/Triangle statt Square (E-Piano/Vibraphon-artig),
  // weicher Bass, fast keine Drums. Loop wie alle Tracks (34 Takte,
  // 32 Takte Loop nach dem Intro).
  settings: musTheme('settings', 'Einstellungen (Lounge)', 92, 48, 'pentaMajor',
    { lead: 'sine', bass: 'sine', arp: 'triangle' },
    '4 . 4 3 | 2 . 3 . | 4 . 4 5 | 4 3 2 . | 4 . 4 3 | 2 . 3 4 | 5 . 4 3 | 2 3 4 .',
    '0 . . 3 | 0 . . 3 | 4 . . 3 | 2 . . . | 0 . . 3 | 0 . . 3 | 4 . 3 . | 2 . 3 .',
    '. 2 . 3 | . 2 . 3 | . 3 . 4 | . 2 . 1 | . 2 . 3 | . 2 . 3 | . 3 . 4 | . 2 . 3',
    musDrumsLounge, 0.16, { soft: true }),

  grassland: musTheme('grassland', 'Grasland', 132, 43, 'major',
    { lead: 'square', bass: 'triangle', arp: 'square' },
    '7 . 5 4 | 2 . 4 . | 5 . 4 2 | 0 . . . | 7 . 5 4 | 2 . 4 5 | 7 5 4 2 | 4 . . .',
    '0 . 7 . | 0 . 7 . | 3 . 7 . | 4 . 7 . | 0 . 7 . | 0 . 7 . | 3 . 4 . | 0 . . .',
    '. 2 . 4 | . 7 . 4 | . 2 . 4 | . 5 . 4 | . 2 . 4 | . 7 . 4 | . 3 . 5 | . 4 . 2',
    musDrumsPop),

  underground: musTheme('underground', 'Untergrund', 100, 45, 'minor',
    { lead: 'triangle', bass: 'sine', arp: 'triangle' },
    '0 . . 3 | . . 2 . | . . . . | 5 . . 3 | 2 . . . | . . 0 . | . . . . | . . . .',
    '0 . . . | . . 0 . | . . . . | 3 . . . | 2 . . . | . . 0 . | . . . . | 4 . . .',
    '. . 7 . | . . . . | . . 5 . | . . . . | . . 7 . | . . . . | . . 10 . | . . . .',
    musDrumsSparse),

  ice: musTheme('ice', 'Eiswelt', 96, 41, 'lydian',
    { lead: 'sine', bass: 'triangle', arp: 'sine' },
    '7 . . 6 | . 4 . . | 5 . . 4 | . 2 . . | 7 . . 9 | . 6 . . | 4 . 2 . | 0 . . .',
    '0 . . . | . . 4 . | 2 . . . | . . 4 . | 0 . . . | . . 4 . | 3 . . . | 0 . . .',
    '7 9 11 9 | 7 6 4 6 | 5 7 9 7 | 5 4 2 4 | 7 9 11 12 | 11 9 7 6 | 4 6 7 6 | 4 2 0 .',
    musDrumsSparse),

  portal: musTheme('portal', 'Portalland', 124, 50, 'mixolydian',
    { lead: 'square', bass: 'square', arp: 'triangle' },
    '0 7 . 7 | 0 . 5 . | 4 . 7 . | 9 . 7 5 | 0 7 . 7 | 0 . 5 . | 4 5 7 9 | 7 . . .',
    '0 . 0 . | 5 . 5 . | 3 . 3 . | 4 . 4 . | 0 . 0 . | 5 . 5 . | 3 . 4 . | 0 . . .',
    '. . 4 . | . . 7 . | . . 4 . | . . 9 . | . . 4 . | . . 7 . | . . 5 . | . . 7 .',
    musDrumsFunky),

  castle: musTheme('castle', 'Burg', 116, 50, 'harmonicMinor',
    { lead: 'sawtooth', bass: 'sawtooth', arp: 'square' },
    '7 . . 6 | 7 . 9 . | 10 . 9 7 | 6 . . . | 7 . . 6 | 7 . 9 . | 11 . 10 9 | 7 . . .',
    '0 . 0 . | 0 . 0 . | 5 . 5 . | 4 . 4 . | 0 . 0 . | 0 . 0 . | 4 . 5 . | 0 . . .',
    '. . 7 . | . . 6 . | . . 10 . | . . 9 . | . . 7 . | . . 6 . | . . 11 . | . . 7 .',
    musDrumsMarch),

  ghost: musTheme('ghost', 'Geisterhaus', 84, 40, 'phrygian',
    { lead: 'sine', bass: 'sine', arp: 'sine' },
    '7 . . . | . . 6 . | . . . . | 5 . . . | 3 . . . | . . 2 . | 1 . . . | 0 . . .',
    '0 . . . | . . . . | 3 . . . | . . . . | 2 . . . | . . . . | 1 . . . | 0 . . .',
    '. . . 14 | . . . . | . . . 12 | . . . . | . . . 10 | . . . . | . . . 8 | . . . .',
    musDrumsSparse),

  fortress: musTheme('fortress', 'Festung', 128, 48, 'minor',
    { lead: 'sawtooth', bass: 'sawtooth', arp: 'square' },
    '7 7 . 7 | 10 . 7 . | 5 5 . 5 | 7 . . . | 7 7 . 7 | 10 . 12 . | 11 10 9 7 | 7 . . .',
    '0 . 0 0 | . 0 . 0 | 3 . 3 3 | . 3 . 4 | 0 . 0 0 | . 0 . 0 | 4 . 4 . | 0 . . .',
    '. 7 . 7 | . 10 . 7 | . 5 . 5 | . 7 . . | . 7 . 7 | . 10 . 12 | . 11 . 10 | . 7 . .',
    musDrumsDriving),

  sky: musTheme('sky', 'Wolkenhimmel', 118, 48, 'lydian',
    { lead: 'triangle', bass: 'triangle', arp: 'sine' },
    '4 . 6 . | 7 . . 6 | 4 . 2 . | 0 . . . | 4 . 6 . | 7 . 9 . | 11 9 7 6 | 7 . . .',
    '0 . . . | 4 . . . | 3 . . . | 2 . . . | 0 . . . | 4 . . . | 5 . . . | 0 . . .',
    '0 2 4 6 | 7 6 4 2 | 0 2 4 6 | 7 6 4 . | 0 2 4 6 | 7 9 11 9 | 7 6 4 6 | 7 . . .',
    musDrumsPop),

  desert: musTheme('desert', 'Wüste', 104, 50, 'phrygianDominant',
    { lead: 'triangle', bass: 'triangle', arp: 'square' },
    '7 . 6 . | 7 . 9 . | 10 . 9 7 | 6 . . . | 7 . 6 . | 7 . 9 . | 11 . 10 9 | 7 . . .',
    '0 . . 0 | . . 0 . | 3 . . 3 | . . 4 . | 0 . . 0 | . . 0 . | 4 . . . | 0 . . .',
    '. . 7 . | . . 9 . | . . 10 . | . . 9 . | . . 7 . | . . 9 . | . . 11 . | . . 7 .',
    musDrumsFunky, 0.12),

  jungle: musTheme('jungle', 'Dschungel', 126, 45, 'dorian',
    { lead: 'square', bass: 'triangle', arp: 'square' },
    '0 . 3 . | 5 . 3 . | 7 . 5 3 | 2 . . . | 0 . 3 . | 5 . 7 . | 9 . 7 5 | 3 . . .',
    '0 . 0 . | . 0 . . | 3 . 3 . | . 4 . . | 0 . 0 . | . 0 . . | 5 . 4 . | 0 . . .',
    '. 7 . 10 | . 7 . 5 | . 7 . 10 | . 9 . 7 | . 7 . 10 | . 12 . 10 | . 9 . 7 | . 5 . 3',
    musDrumsFunky),

  beach: musTheme('beach', 'Strand', 120, 41, 'pentaMajor',
    { lead: 'triangle', bass: 'triangle', arp: 'triangle' },
    '2 . 4 . | 3 . 2 . | 1 . 2 . | 0 . . . | 2 . 4 . | 3 . 4 5 | 4 3 2 1 | 2 . . .',
    '0 . 4 . | 3 . 4 . | 2 . 4 . | 0 . . . | 0 . 4 . | 3 . 4 . | 4 . 3 . | 0 . . .',
    '. . 2 . | . . 3 . | . . 2 . | . . 1 . | . . 2 . | . . 4 . | . . 3 . | . . 2 .',
    musDrumsPop, 0.08),

  volcano: musTheme('volcano', 'Vulkan', 140, 40, 'phrygian',
    { lead: 'sawtooth', bass: 'sawtooth', arp: 'square' },
    '7 . 7 8 | 7 . 5 . | 3 . 5 . | 7 . . . | 7 . 7 8 | 10 . 8 7 | 5 3 2 1 | 0 . . .',
    '0 0 . 0 | 0 . 0 . | 3 3 . 3 | 4 . 4 . | 0 0 . 0 | 0 . 5 . | 4 . 3 . | 0 . . .',
    '. 7 . 8 | . 7 . 5 | . 3 . 5 | . 7 . . | . 7 . 8 | . 10 . 8 | . 5 . 3 | . 0 . .',
    musDrumsDriving),

  mushroom: musTheme('mushroom', 'Pilzwald', 108, 46, 'major',
    { lead: 'square', bass: 'triangle', arp: 'triangle' },
    '4 . 2 . | 4 . 5 . | 7 . 5 4 | 2 . . . | 4 . 2 . | 4 . 5 . | 9 7 5 4 | 4 . . .',
    '0 . 7 . | 0 . 7 . | 3 . 7 . | 4 . 7 . | 0 . 7 . | 0 . 7 . | 3 . 4 . | 0 . . .',
    '. 4 . 7 | . 4 . 7 | . 5 . 9 | . 7 . 5 | . 4 . 7 | . 4 . 7 | . 9 . 7 | . 5 . 4',
    musDrumsPop, 0.1),

  night: musTheme('night', 'Nacht', 88, 45, 'pentaMinor',
    { lead: 'sine', bass: 'sine', arp: 'sine' },
    '5 . . 3 | . . 2 . | 3 . . . | . . . . | 5 . . 6 | . . 5 3 | 2 . . . | 0 . . .',
    '0 . . . | . . 3 . | 2 . . . | . . . . | 0 . . . | . . 3 . | 4 . . . | 0 . . .',
    '. . 10 . | . . . . | . . 8 . | . . . . | . . 10 . | . . 12 . | . . 10 . | . . . .',
    musDrumsSparse),

  cave: musTheme('cave', 'Höhle', 92, 43, 'minor',
    { lead: 'triangle', bass: 'sine', arp: 'sine' },
    '0 . . . | . . 3 . | . . . . | 2 . . . | 0 . . . | . . 5 . | 3 . 2 . | 0 . . .',
    '0 . . . | . . . . | 3 . . . | . . . . | 0 . . . | . . . . | 4 . . . | 0 . . .',
    '. . . 14 | . . . . | . . . 12 | . . . . | . . . 14 | . . . 17 | . . . 15 | . . . .',
    musDrumsSparse),

  // Cyberpunk-Stadt (V9): eigener Synthwave-Track in A-Moll (i-VI-iv-v).
  // Treibender Achtel-Bass (Grundton/Oktave, Saw), dichte Akkord-Arpeggien
  // als Pad-Ersatz (Square, jeder Takt ein Akkord), sparsame Saw-Leadlinie
  // darüber, Four-on-the-Floor-Drums. Wie alle Tracks 34 Takte mit
  // 2 Takten Intro (Pad/Bass, kein Lead) + 32 Takten nahtlosem Loop.
  // Themen-Id = Course-Id, themeForCourse('cybercity') trifft direkt.
  cybercity: musTheme('cybercity', 'Cyberpunk-Stadt', 112, 45, 'minor',
    { lead: 'sawtooth', bass: 'sawtooth', arp: 'square' },
    '7 . . 10 | 9 . 7 . | 5 . . 7 | 4 . . . | 7 . . 10 | 12 . 10 9 | 7 . 5 4 | 2 . 0 .',
    '0 0 7 0 | 0 0 7 0 | 5 5 12 5 | 5 5 12 5 | 3 3 10 3 | 3 3 10 3 | 4 4 11 4 | 4 4 11 4',
    '7 9 11 9 7 9 11 9 | 7 9 11 9 7 9 11 14 | 5 7 9 7 5 7 9 12 | 5 7 9 7 5 7 9 7 | ' +
    '3 5 7 5 3 5 7 10 | 3 5 7 5 3 5 7 3 | 4 6 8 6 4 6 8 11 | 4 6 8 6 4 6 8 4',
    musDrumsSynthwave),

  // Weihnachtsmarkt: Glocken-Arp (Sine hoch), warme Streicher-Pads,
  // Walzer-naher Schwung, eigene Melodie (kein Weihnachtslied-Copy).
  christmas: musTheme('christmas', 'Weihnachtsmarkt', 112, 43, 'major',
    { lead: 'triangle', bass: 'triangle', arp: 'sine' },
    '7 . 5 4 | 5 . 4 2 | 4 . 5 7 | 9 . 7 . | 7 . 5 4 | 5 . 4 2 | 2 3 4 5 | 4 . . .',
    '0 . 4 . | 3 . 4 . | 2 . 4 . | 4 . 7 . | 0 . 4 . | 3 . 4 . | 4 . 3 . | 0 . . .',
    '12 11 9 11 | 12 9 7 9 | 11 9 7 9 | 12 14 12 11 | 12 11 9 11 | 12 9 7 9 | 9 11 12 11 | 9 7 4 .',
    musDrumsPop, 0.1),

  generic: musTheme('generic', 'Standard', 120, 48, 'major',
    { lead: 'square', bass: 'triangle', arp: 'triangle' },
    '4 . 5 . | 7 . 5 . | 4 . 2 . | 0 . . . | 4 . 5 . | 7 . 9 . | 7 5 4 2 | 4 . . .',
    '0 . 7 . | 0 . 7 . | 3 . 7 . | 4 . 7 . | 0 . 7 . | 0 . 7 . | 3 . 4 . | 0 . . .',
    '. 2 . 4 | . 5 . 4 | . 2 . 4 | . 0 . 2 | . 2 . 4 | . 5 . 7 | . 5 . 4 | . 2 . .',
    musDrumsPop)
};

// Lounge hat auch im Turnaround keine Snare (musExpand setzt dort einen
// Fill für alle Themen; in den Einstellungen bleibt es besenweich).
MUSIC_THEMES.settings.snare.fill(0);


// ---------------------------------------------------------------------------
// Genres + Produktions-Profile (V10.1): jeder Track als richtiger Song,
// perfekt zur Map passend. Parameter steuern die Synthese unten.
// ---------------------------------------------------------------------------
export const MUSIC_GENRES = {
  menu:       { genre: 'Dojo-Banger (Taiko/Shamisen)',            drive: 0.9,  pad: 0.5,  verb: 0.35, delay: 0.25, sub: 0.8,  hats: 0.8 },
  settings:   { genre: 'Dojo-Lounge (Shamisen)',    drive: 0.15, pad: 0.7,  verb: 0.5,  delay: 0.2,  sub: 0.4,  hats: 0.25 },
  grassland:  { genre: 'Funky Pop',             drive: 0.85, pad: 0.45, verb: 0.3,  delay: 0.2,  sub: 0.75, hats: 0.9 },
  underground:{ genre: 'Dub / Grime',           drive: 0.7,  pad: 0.35, verb: 0.65, delay: 0.55, sub: 1.0,  hats: 0.5 },
  ice:        { genre: 'Ambient-Pop',           drive: 0.35, pad: 0.9,  verb: 0.8,  delay: 0.45, sub: 0.5,  hats: 0.35 },
  portal:     { genre: 'Electro-Swing',         drive: 0.85, pad: 0.4,  verb: 0.3,  delay: 0.2,  sub: 0.7,  hats: 0.9 },
  castle:     { genre: 'Dark Synth',            drive: 0.8,  pad: 0.6,  verb: 0.55, delay: 0.3,  sub: 0.9,  hats: 0.6 },
  ghost:      { genre: 'Dark Ambient / Trap',   drive: 0.55, pad: 0.8,  verb: 0.9,  delay: 0.5,  sub: 1.0,  hats: 0.65 },
  fortress:   { genre: 'Orchestral-Episch',     drive: 0.9,  pad: 0.85, verb: 0.7,  delay: 0.25, sub: 0.85, hats: 0.55 },
  sky:        { genre: 'Uplifting Trance-Pop',  drive: 0.9,  pad: 0.8,  verb: 0.6,  delay: 0.4,  sub: 0.8,  hats: 0.95 },
  desert:     { genre: 'Oriental-Electronic',   drive: 0.75, pad: 0.55, verb: 0.5,  delay: 0.4,  sub: 0.85, hats: 0.7 },
  jungle:     { genre: 'Afrobeat / Percussion', drive: 0.9,  pad: 0.4,  verb: 0.35, delay: 0.25, sub: 0.85, hats: 1.0 },
  beach:      { genre: 'Tropical House',        drive: 0.8,  pad: 0.6,  verb: 0.45, delay: 0.35, sub: 0.8,  hats: 0.85 },
  volcano:    { genre: 'Metal / Industrial',    drive: 1.0,  pad: 0.45, verb: 0.4,  delay: 0.2,  sub: 1.0,  hats: 0.75 },
  mushroom:   { genre: 'Jazz-Funk',             drive: 0.75, pad: 0.6,  verb: 0.4,  delay: 0.3,  sub: 0.75, hats: 0.9 },
  night:      { genre: 'Lo-Fi / Chill',         drive: 0.4,  pad: 0.85, verb: 0.7,  delay: 0.45, sub: 0.65, hats: 0.45 },
  cave:       { genre: 'Deep Electronic',       drive: 0.65, pad: 0.7,  verb: 0.85, delay: 0.6,  sub: 1.0,  hats: 0.5 },
  cybercity:  { genre: 'Synthwave / Techno',    drive: 1.0,  pad: 0.75, verb: 0.5,  delay: 0.4,  sub: 1.0,  hats: 0.95 },
  christmas:  { genre: 'Winter-Wunderland (Glocken/Walzer-Pop)', drive: 0.6, pad: 0.9, verb: 0.6, delay: 0.35, sub: 0.6, hats: 0.7 },
  generic:    { genre: 'Pop',                   drive: 0.8,  pad: 0.5,  verb: 0.35, delay: 0.25, sub: 0.75, hats: 0.8 }
};
for (const [id, theme] of Object.entries(MUSIC_THEMES)) {
  theme.genre = MUSIC_GENRES[id]?.genre || 'Pop';
  theme.production = MUSIC_GENRES[id] || MUSIC_GENRES.generic;
}

// Achievement-Sounds je Seltenheit (V10.1): Bronze kurz und freundlich,
// Legendär epische Fanfare mit Shimmer. [MIDI, Länge in Achteln @150 BPM]
export const ACHIEVEMENT_SOUNDS = {
  bronze:    { notes: [[76, 1], [81, 2]], shimmer: 0 },
  silber:    { notes: [[76, 1], [81, 1], [88, 2]], shimmer: 1 },
  gold:      { notes: [[72, 1], [76, 1], [79, 1], [84, 3]], shimmer: 2 },
  platin:    { notes: [[72, 1], [79, 1], [84, 1], [88, 1], [91, 3]], shimmer: 3 },
  diamant:   { notes: [[72, 1], [76, 1], [79, 1], [84, 1], [88, 1], [96, 4]], shimmer: 5 },
  legendaer: { notes: [[60, 1], [67, 1], [72, 1], [76, 1], [79, 1], [84, 2], [88, 1], [96, 6]], shimmer: 8 }
};

// Course-Ids aus courses.js -> Themen-Ids (drei heißen dort anders).
const musCourseThemeAliases = {
  pipes: 'portal',
  ghosthouse: 'ghost',
  mushrooms: 'mushroom'
};

// courseId (oder direkt eine Themen-Id / 'menu') -> Themen-Id.
// Unbekannt -> 'generic'. Rückgabe ist die Id für engine.start(id).
export function themeForCourse(courseId) {
  if (typeof courseId !== 'string') return 'generic';
  if (MUSIC_THEMES[courseId]) return courseId;
  return musCourseThemeAliases[courseId] || 'generic';
}

// Jingles: [MIDI-Note, Länge in Achteln bei 140 BPM]. Eigene kurze Motive.
export const MUSIC_JINGLES = {
  start: [[60, 1], [64, 1], [67, 1], [72, 3]],
  round: [[67, 1], [64, 1], [67, 2]],
  win: [[60, 1], [64, 1], [67, 1], [72, 2], [76, 1], [79, 4]],
  lose: [[64, 2], [62, 2], [60, 2], [57, 5]]
};

// ---------------------------------------------------------------------------
// Engine (WebAudio, lazy: AudioContext entsteht erst in start()/jingle(),
// also nach einer User-Interaktion, wie Browser es verlangen)
// ---------------------------------------------------------------------------

// createMusicEngine({volume?, muted?, audioContextFactory?})
//   -> {start(themeIdOrCourseId), stop(), setVolume(0..1), setMuted(bool),
//       jingle(name), current(), volume(), isMuted()}
// start/jingle geben false zurück, wenn WebAudio nicht verfügbar ist
// (z. B. in Node) — sie werfen nie.
export function createMusicEngine(options = {}) {
  let volume = musClampVolume(options.volume ?? 0.7);
  let muted = options.muted === true;
  let ctx = null;
  let master = null;
  let verbSend = null, delaySend = null, duckBus = null;
  let noiseBuffer = null;
  let timer = null;
  let theme = null;
  let step = 0;
  let nextNoteTime = 0;
  let paused = false; // pause(): Scheduler aus, Thema/Step bleiben (V8.2)
  let pendingTheme = null; // Wechsel am nächsten Taktanfang (V8.2)
  const lastJingleAt = {}; // name -> ctx-Zeit, gegen Doppel-Jingles

  function musClampVolume(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0.7;
    return Math.min(1, Math.max(0, n));
  }

  function applyGain() {
    if (master && ctx) {
      if (muted) {
        // Mute sofort (kein Ausklingen geplanter Noten), Unmute weich.
        master.gain.cancelScheduledValues?.(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime);
      } else {
        master.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
      }
    }
  }

  function ensureContext() {
    if (ctx) {
      if ((ctx.state === 'suspended' || ctx.state === 'interrupted') && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      return true;
    }
    let created = null;
    try {
      if (typeof options.audioContextFactory === 'function') {
        created = options.audioContextFactory();
      } else if (typeof window !== 'undefined') {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (Ctor) created = new Ctor();
      }
    } catch { created = null; }
    if (!created) return false;
    ctx = created;
    // Master-Kette: Gain -> Kompressor/Limiter -> Ausgang. Reverb
    // (Convolver, generierter Impuls) und Feedback-Delay als Sends,
    // duckBus für Sidechain-Pumpen von Pad/Arp bei jedem Kick.
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    let out = master;
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      if (comp.threshold) comp.threshold.value = -14;
      if (comp.ratio) comp.ratio.value = 8;
      if (comp.attack) comp.attack.value = 0.003;
      if (comp.release) comp.release.value = 0.18;
      master.connect(comp);
      out = comp;
    }
    out.connect(ctx.destination);
    duckBus = ctx.createGain();
    duckBus.connect(master);
    if (typeof ctx.createConvolver === 'function') {
      verbSend = ctx.createGain(); verbSend.gain.value = 0.5;
      const conv = ctx.createConvolver();
      const irLen = Math.floor(ctx.sampleRate * 1.8);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.4);
      }
      conv.buffer = ir;
      verbSend.connect(conv); conv.connect(master);
    }
    if (typeof ctx.createDelay === 'function') {
      delaySend = ctx.createGain(); delaySend.gain.value = 0.35;
      const delay = ctx.createDelay(1); delay.delayTime.value = 0.28;
      const fb = ctx.createGain(); fb.gain.value = 0.34;
      const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2600;
      delaySend.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay);
      delay.connect(master);
    }
    // Einmaliges Rausch-Buffer für Hat/Snare.
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    if ((ctx.state === 'suspended' || ctx.state === 'interrupted') && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    // V71 iOS-Unlock: stummer Buffer in der Geste entsperrt Safari,
    // statechange setzt den Scheduler auf die echte Zeit zurueck.
    try {
      const b = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource(); src.buffer = b;
      src.connect(ctx.destination); src.start(0);
    } catch { /* ignore */ }
    try { ctx.onstatechange = () => {
      if (ctx.state === 'running' && theme && timer !== null && !paused) {
        if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime + 0.06;
        schedulerTick();
      }
    }; } catch { /* ignore */ }
    return true;
  }

  // V71: in jeder User-Geste aufrufbar, bis der Context wirklich laeuft.
  function unlockContext() {
    if (!ensureContext()) return false;
    if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    try {
      const b = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource(); src.buffer = b;
      src.connect(ctx.destination); src.start(0);
    } catch { /* ignore */ }
    return ctx.state === 'running';
  }

  // Ton mit optionalem Pan, Detune-Doppel, Vibrato und Effekt-Sends.
  function playTone(freq, time, dur, type, gainValue, filterFreq, opts = {}) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainValue, time + (opts.attack ?? 0.008));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    let dest = opts.bus || master;
    if (opts.pan && typeof ctx.createStereoPanner === 'function') {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, opts.pan));
      gain.connect(pan); pan.connect(dest);
    } else gain.connect(dest);
    if (verbSend && opts.verb) {
      const send = ctx.createGain(); send.gain.value = opts.verb;
      gain.connect(send); send.connect(verbSend);
    }
    if (delaySend && opts.delay) {
      const send = ctx.createGain(); send.gain.value = opts.delay;
      gain.connect(send); send.connect(delaySend);
    }
    const voices = opts.detune ? [-opts.detune, opts.detune] : [0];
    for (const det of voices) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      if (osc.detune) osc.detune.value = det;
      if (opts.vibrato && typeof ctx.createOscillator === 'function') {
        const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = freq * 0.006;
        lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
        lfo.start(time + 0.08); lfo.stop(time + dur + 0.05);
      }
      let node = osc;
      if (filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, time);
        if (opts.filterSweep) filter.frequency.exponentialRampToValueAtTime(
          Math.max(120, filterFreq * 0.35), time + dur);
        osc.connect(filter);
        node = filter;
      }
      node.connect(gain);
      osc.onended = () => { try { osc.disconnect(); node.disconnect(); gain.disconnect(); } catch { /* ignore */ } };
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }

  function playKick(time, drive = 0.85) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.62 * drive + 0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(gain);
    gain.connect(master);
    osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch { /* ignore */ } };
    osc.start(time);
    osc.stop(time + 0.2);
    playNoise(time, 0.02, 0.12 * drive, 'highpass', 3200); // Kick-Click
    // Sidechain: Pad/Arp-Bus kurz absenken -> Pumpen wie im Club.
    if (duckBus) {
      const g = duckBus.gain;
      g.cancelScheduledValues?.(time);
      g.setValueAtTime(0.45, time);
      g.linearRampToValueAtTime(1, time + 0.22);
    }
  }

  function playNoise(time, dur, gainValue, filterType, filterFreq, pan = 0) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    if (pan && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      gain.connect(p); p.connect(master);
    } else gain.connect(master);
    src.onended = () => { try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch { /* ignore */ } };
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  function scheduleStep(stepIndex, time) {
    const stepDur = 60 / theme.bpm / 2; // Achtelnoten
    const t = theme.swing && stepIndex % 2 === 1 ? time + theme.swing * stepDur : time;
    const soft = theme.soft === true;
    const prod = theme.production || MUSIC_GENRES.generic;
    const inIntro = stepIndex < theme.loopStartStep;
    // Akkord-Pad am Taktanfang (Grundton/Terz/Quinte der Skala über dem
    // Bass-Grundton des Takts), breit und weich, duckt bei jedem Kick.
    if (stepIndex % 8 === 0 && prod.pad > 0) {
      const barBass = theme.bass.slice(stepIndex, stepIndex + 8).find(n => n !== null && n !== undefined) ?? 0;
      for (const [deg, pan] of [[0, -0.35], [2, 0], [4, 0.35]]) {
        playTone(noteFreq(degreeToMidi(theme.root + 12, theme.scale, barBass + deg)),
          t, stepDur * 8.4, 'triangle', (soft ? 0.05 : 0.075) * prod.pad,
          soft ? 1600 : 2800, { pan, detune: 7, attack: 0.25, bus: duckBus, verb: prod.verb * 0.7 });
      }
    }
    const leadDeg = theme.lead[stepIndex % theme.lead.length];
    if (leadDeg !== null && leadDeg !== undefined) {
      // Lead als Song-Stimme: Detune-Doppel + Vibrato + Delay/Reverb,
      // statt nacktem Square (kein 8-Bit mehr).
      playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg)),
        t, stepDur * (soft ? 2.6 : 1.9),
        soft ? theme.waves.lead : (theme.waves.lead === 'square' ? 'sawtooth' : theme.waves.lead),
        soft ? 0.11 : 0.13, soft ? 2400 : 5200,
        soft ? { verb: prod.verb } : { detune: 6, vibrato: true, filterSweep: true, verb: prod.verb * 0.8, delay: prod.delay * 0.7 });
      if (theme.id === 'menu' || theme.id === 'settings') {
        playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg - 2)),
          t, stepDur * (soft ? 2.6 : 1.9), 'triangle', soft ? 0.035 : 0.06,
          soft ? 1800 : 3800, { pan: 0.25, verb: prod.verb * 0.6 });
      }
    }
    const bassDeg = theme.bass[stepIndex % theme.bass.length];
    if (bassDeg !== null && bassDeg !== undefined) {
      const bassFreq = noteFreq(degreeToMidi(theme.root, theme.scale, bassDeg));
      playTone(bassFreq, t, stepDur * (soft ? 2.4 : 1.9),
        soft ? theme.waves.bass : 'sawtooth',
        soft ? 0.17 : 0.2, soft ? 520 : 1100, { filterSweep: !soft });
      // Sub-Bass eine Oktave tiefer für den Druck.
      playTone(bassFreq / 2, t, stepDur * 1.9, 'sine',
        (soft ? 0.1 : 0.26) * prod.sub, 220);
    }
    const arpDeg = theme.arp[stepIndex % theme.arp.length];
    if (arpDeg !== null && arpDeg !== undefined) {
      playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, arpDeg)),
        t, stepDur * (soft ? 1.6 : 0.95), 'triangle',
        soft ? 0.04 : 0.065, soft ? 2000 : 6000,
        { pan: stepIndex % 2 ? 0.55 : -0.55, bus: duckBus, delay: prod.delay, verb: prod.verb * 0.5 });
    }
    if (theme.kick[stepIndex % theme.kick.length] && !soft) playKick(t, prod.drive);
    // Dojo layer: taiko skin on bar starts, shamisen-like pluck harmony.
    if (stepIndex % 8 === 0) { playTone(58, t, 0.42, 'sine', soft?0.16:0.30, 240); playNoise(t,0.08,soft?0.03:0.07,'bandpass',420); }
    if (stepIndex % 8 === 4) playTone(73, t, 0.3, 'sine', soft?0.10:0.20, 260);
    if (arpDeg !== null && arpDeg !== undefined && stepIndex % 2 === 0) {
      playTone(noteFreq(degreeToMidi(theme.root + 12, theme.scale, arpDeg)), t, 0.18, 'triangle', soft?0.05:0.075, 3400, {pan:-0.2, verb:prod.verb*0.5});
    }
    if (theme.kick[stepIndex % theme.kick.length] && soft) {
      playTone(72, t, 0.16, 'sine', 0.12, 300);
    }
    if (theme.hat[stepIndex % theme.hat.length]) {
      const open = stepIndex % 8 === 6;
      playNoise(t, soft ? 0.06 : (open ? 0.16 : 0.04),
        soft ? 0.018 : (stepIndex % 4 === 2 ? 0.11 : 0.06) * prod.hats,
        'highpass', soft ? 5200 : 7200, stepIndex % 2 ? 0.3 : -0.3);
    }
    // Ghost-Hats auf den Sechzehnteln dazwischen (Groove), nicht im Intro.
    if (!soft && !inIntro && prod.hats > 0.55 && stepIndex % 2 === 1) {
      playNoise(t + stepDur / 2, 0.03, 0.028 * prod.hats, 'highpass', 8000,
        stepIndex % 4 === 1 ? -0.4 : 0.4);
    }
    if (theme.snare[stepIndex % theme.snare.length] && !soft) {
      playNoise(t, 0.13, 0.24 * prod.drive + 0.05, 'bandpass', 1900);
      playNoise(t, 0.06, 0.1, 'highpass', 5000);
      playTone(196, t, 0.08, 'triangle', 0.12);
      if (prod.drive > 0.8) { // Clap-Layer für Banger
        playNoise(t + 0.012, 0.09, 0.1, 'bandpass', 1200, -0.2);
        playNoise(t + 0.024, 0.11, 0.09, 'bandpass', 1200, 0.2);
      }
    }
  }

  function schedulerTick() {
    if (!ctx || !theme || paused) return;
    const stepDur = 60 / theme.bpm / 2;
    // Hintergrund-Tab: setInterval wird gedrosselt, ctx.currentTime läuft
    // weiter. Verpasste Steps überspringen statt hunderte Noten in der
    // Vergangenheit zu planen (Burst/Hänger beim Zurückkommen, V8.2).
    if (nextNoteTime < ctx.currentTime - 0.05) {
      // V13.3: verpasste Steps verwerfen statt Burst in der Vergangenheit;
      // Step-Zaehler um verstrichene Zeit vorziehen (Tempo bleibt).
      const missed = Math.floor((ctx.currentTime - nextNoteTime) / stepDur);
      for (let i = 0; i < missed; i++) step = nextMusicStep(theme, step);
      nextNoteTime += missed * stepDur;
      if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime + 0.03;
    }
    while (nextNoteTime < ctx.currentTime + 0.12) {
      if (pendingTheme && step % 8 === 0) {
        // Am Taktanfang ins neue Thema, an entsprechender Loop-Position;
        // nextNoteTime läuft unverändert weiter -> keine Lücke, kein
        // Neustart-Intro, Hook bleibt im Takt (Menü <-> Einstellungen).
        const oldBar = step >= theme.loopStartStep
          ? Math.floor((step - theme.loopStartStep) / 8) : 0;
        // Pleasant crossfade: brief master dip, no hard cut.
        if (master?.gain) { const g=master.gain; g.cancelScheduledValues?.(nextNoteTime); g.setValueAtTime(g.value, nextNoteTime); g.linearRampToValueAtTime(g.value*0.55, nextNoteTime+0.18); g.linearRampToValueAtTime(muted ? 0 : volume, nextNoteTime+0.85); }
        theme = MUSIC_THEMES[pendingTheme];
        pendingTheme = null;
        step = theme.loopStartStep + (oldBar % theme.loopBars) * 8;
      }
      const dur = 60 / theme.bpm / 2;
      scheduleStep(step, nextNoteTime);
      nextNoteTime += dur; // lückenlos -> nahtloser Loop
      step = nextMusicStep(theme, step);
    }
  }

  return {
    // themeId: Themen-Id ('grassland', 'menu', ...) oder Course-Id
    // ('pipes' -> portal usw.). Gleiches Thema erneut = kein Neustart.
    start(themeId) {
      const id = themeForCourse(themeId);
      if (pendingTheme === id) { ensureContext(); return true; }
      if (theme && theme.id === id && timer !== null) {
        pendingTheme = null; // Wechsel zurückgenommen
        ensureContext();
        return true; // gleiches Thema: kein Doppel-Start, kein Neustart
      }
      if (theme && theme.id === id && paused) {
        pendingTheme = null;
        return this.resume();
      }
      if (theme && timer !== null && !paused) {
        // Läuft schon Musik: am nächsten Taktanfang wechseln statt hart
        // zu schneiden (current() meldet schon das Zielthema).
        pendingTheme = id;
        ensureContext();
        return true;
      }
      if (!ensureContext()) return false;
      theme = MUSIC_THEMES[id];
      pendingTheme = null;
      step = 0;
      paused = false;
      nextNoteTime = ctx.currentTime + 0.06;
      if (timer !== null) clearInterval(timer);
      timer = setInterval(schedulerTick, 25);
      schedulerTick();
      return true;
    },

    // Pause ohne Positionsverlust (Pause-Menü / Hintergrund-Tab, V8.2):
    // Scheduler stoppt, Thema + Step bleiben; resume() spielt dort weiter.
    pause() {
      if (!theme || paused) return false;
      paused = true;
      if (timer !== null) { clearInterval(timer); timer = null; }
      return true;
    },

    resume() {
      if (!theme || !paused) return false;
      if (!ensureContext()) return false;
      paused = false;
      nextNoteTime = ctx.currentTime + 0.06;
      if (timer !== null) clearInterval(timer);
      timer = setInterval(schedulerTick, 25);
      schedulerTick();
      return true;
    },

    isPaused: () => paused,
    unlock: () => unlockContext(),
    state: () => (ctx ? ctx.state : 'none'),

    stop() {
      if (timer !== null) { clearInterval(timer); timer = null; }
      theme = null;
      pendingTheme = null;
      paused = false;
      // Bereits geplante Noten (max. 0,12 s Lookahead) klingen kurz aus.
    },

    setVolume(v) {
      volume = musClampVolume(v);
      applyGain();
      return volume;
    },

    setMuted(b) {
      muted = b === true;
      applyGain();
      return muted;
    },

    // 'start' | 'win' | 'lose' | 'round'. Läuft über denselben Master-Gain
    // (Lautstärke/Mute gelten also auch für Jingles).
    jingle(name) {
      const notes = MUSIC_JINGLES[name];
      if (!notes) return false;
      if (!ensureContext()) return false;
      // Doppel-Aufruf im selben Moment (z. B. roundWin + matchWin oder
      // Doppel-Tap auf Start) spielt das Jingle nur einmal.
      if (ctx.currentTime - (lastJingleAt[name] ?? -10) < 0.35) return true;
      lastJingleAt[name] = ctx.currentTime;
      const eighth = 60 / 140 / 2;
      let t = ctx.currentTime + 0.03;
      for (const [midi, len] of notes) {
        playTone(noteFreq(midi), t, eighth * len * 1.6, 'triangle', 0.16, 6000,
          { detune: 5, verb: 0.5, delay: 0.25 });
        playTone(noteFreq(midi - 12), t, eighth * len * 1.6, 'sine', 0.12, 900);
        t += eighth * len;
      }
      return true;
    },

    // Achievement-Sound je Seltenheit (V10.1), über Master-Gain.
    achievement(rarityId) {
      const def = ACHIEVEMENT_SOUNDS[rarityId] || ACHIEVEMENT_SOUNDS.bronze;
      if (!ensureContext()) return false;
      const eighth = 60 / 150 / 2;
      let t = ctx.currentTime + 0.02;
      for (const [midi, len] of def.notes) {
        playTone(noteFreq(midi), t, eighth * len * 1.8, 'triangle', 0.17, 7000,
          { detune: 4, verb: 0.65, delay: 0.2 });
        playTone(noteFreq(midi - 12), t, eighth * len * 1.8, 'sine', 0.1, 1000);
        t += eighth * len;
      }
      // Shimmer-Arpeggio obendrauf, mehr bei selteneren Emblemen.
      for (let i = 0; i < def.shimmer; i++) {
        playTone(noteFreq(84 + [0, 4, 7, 12, 16, 19, 24, 28][i % 8]),
          t - eighth * 2 + i * eighth * 0.5, 0.5, 'sine', 0.05, 9000,
          { pan: i % 2 ? 0.6 : -0.6, verb: 0.9 });
      }
      if (def.shimmer >= 5) playKick(ctx.currentTime + 0.02, 0.7); // Fanfaren-Druck
      return true;
    },

    current: () => pendingTheme || (theme ? theme.id : null),
    volume: () => volume,
    isMuted: () => muted
  };
}
