// Musik (V8/V8.1): eigene, synthetisierte Tracks per WebAudio — keine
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
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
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
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    // Einmaliges Rausch-Buffer für Hat/Snare.
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function playTone(freq, time, dur, type, gainValue, filterFreq) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainValue, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    let node = osc;
    if (filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      osc.connect(filter);
      node = filter;
    }
    node.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  function playKick(time) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  function playNoise(time, dur, gainValue, filterType, filterFreq) {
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
    gain.connect(master);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  function scheduleStep(stepIndex, time) {
    const stepDur = 60 / theme.bpm / 2; // Achtelnoten
    const t = theme.swing && stepIndex % 2 === 1 ? time + theme.swing * stepDur : time;
    const soft = theme.soft === true;
    const leadDeg = theme.lead[stepIndex % theme.lead.length];
    if (leadDeg !== null && leadDeg !== undefined) {
      // Soft: Vibraphon/E-Piano – Sinus, Tiefpass, lange Hüllkurve, leise.
      playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg)),
        t, stepDur * (soft ? 2.6 : 1.8), theme.waves.lead,
        soft ? 0.11 : 0.16, soft ? 2400 : undefined);
      if (theme.id === 'menu' || theme.id === 'settings') {
        // Harmonie-Terz unter dem Hook (Main-Theme-Chor-Gefühl,
        // in den Einstellungen nur ein Hauch davon).
        playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg - 2)),
          t, stepDur * (soft ? 2.6 : 1.8), 'triangle', soft ? 0.035 : 0.07,
          soft ? 1800 : undefined);
      }
    }
    const bassDeg = theme.bass[stepIndex % theme.bass.length];
    if (bassDeg !== null && bassDeg !== undefined) {
      playTone(noteFreq(degreeToMidi(theme.root, theme.scale, bassDeg)),
        t, stepDur * (soft ? 2.4 : 1.9), theme.waves.bass,
        soft ? 0.17 : 0.3, soft ? 520 : 900);
    }
    const arpDeg = theme.arp[stepIndex % theme.arp.length];
    if (arpDeg !== null && arpDeg !== undefined) {
      playTone(noteFreq(degreeToMidi(theme.root + 24, theme.scale, arpDeg)),
        t, stepDur * (soft ? 1.6 : 0.95), theme.waves.arp,
        soft ? 0.04 : 0.07, soft ? 2000 : undefined);
    }
    if (theme.kick[stepIndex % theme.kick.length] && !soft) playKick(t);
    if (theme.kick[stepIndex % theme.kick.length] && soft) {
      // Lounge-Kick: nur ein weicher Sinus-Puls statt Punch.
      playTone(72, t, 0.16, 'sine', 0.12, 300);
    }
    if (theme.hat[stepIndex % theme.hat.length]) {
      playNoise(t, soft ? 0.06 : 0.035,
        soft ? 0.018 : (stepIndex % 4 === 2 ? 0.1 : 0.055),
        'highpass', soft ? 5200 : 6500);
    }
    if (theme.snare[stepIndex % theme.snare.length] && !soft) {
      playNoise(t, 0.1, 0.2, 'bandpass', 1900);
      playTone(196, t, 0.07, 'triangle', 0.1);
    }
  }

  function schedulerTick() {
    if (!ctx || !theme || paused) return;
    const stepDur = 60 / theme.bpm / 2;
    // Hintergrund-Tab: setInterval wird gedrosselt, ctx.currentTime läuft
    // weiter. Verpasste Steps überspringen statt hunderte Noten in der
    // Vergangenheit zu planen (Burst/Hänger beim Zurückkommen, V8.2).
    if (nextNoteTime < ctx.currentTime - 0.25) {
      nextNoteTime = ctx.currentTime + 0.06;
    }
    while (nextNoteTime < ctx.currentTime + 0.12) {
      if (pendingTheme && step % 8 === 0) {
        // Am Taktanfang ins neue Thema, an entsprechender Loop-Position;
        // nextNoteTime läuft unverändert weiter -> keine Lücke, kein
        // Neustart-Intro, Hook bleibt im Takt (Menü <-> Einstellungen).
        const oldBar = step >= theme.loopStartStep
          ? Math.floor((step - theme.loopStartStep) / 8) : 0;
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
        playTone(noteFreq(midi), t, eighth * len * 1.6, 'square', 0.14);
        playTone(noteFreq(midi - 12), t, eighth * len * 1.6, 'triangle', 0.1);
        t += eighth * len;
      }
      return true;
    },

    current: () => pendingTheme || (theme ? theme.id : null),
    volume: () => volume,
    isMuted: () => muted
  };
}
