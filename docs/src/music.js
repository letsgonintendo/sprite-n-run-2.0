// Musik (online-41, Leon): richtige Soundtracks statt 8-Bit. Eigene
// Kompositionen, synthetisiertes Orchester (Streicher-Ensemble, Hoerner/
// Blechblaeser, Holzblaeser, Chor-Formanten, Harfe, Celesta/Glocken,
// Pauken, Pizzicato) je Map passend arrangiert; Weihnachtsmarkt mit
// Glocken/Streichern/Chor, Cyberpunk-Stadt als dunkler Industrial-Electro
// (verzerrter Puls-Bass, Supersaw-Arp, Metal-Percussion) und das Intro/
// Main Theme als eigener Elektro-Orchester-Titel. Nur von Leons
// Referenz-Stimmung inspiriert, keine Melodie uebernommen. Genre pro Map
// siehe MUSIC_GENRES. Ursprünglich V8/V8.1:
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
  // Main Theme / Intro (online-41): eigener dunkler Elektro-Orchester-
  // Titel — tiefer Puls-Bass, sparse Moll-Motiv in Hoernern/Streichern,
  // Chor-Flaechen. Nur Stimmungs-Inspiration, eigene Melodie.
  menu: musTheme('menu', 'Main Theme', 112, 45, 'minor',
    { lead: 'sawtooth', bass: 'sawtooth', arp: 'triangle' },
    '7 . . . | . . 10 . | 9 . 7 . | . . . . | 7 . . . | . . 12 . | 10 9 7 . | 4 . . . | ' +
    '7 . . . | . . 10 . | 9 . 12 . | 14 . 12 . | 10 . 9 . | 7 . 5 . | 4 . 2 . | 0 . . .',
    '0 0 . 0 | 0 . 0 . | 5 5 . 5 | 5 . 5 . | 3 3 . 3 | 3 . 3 . | 4 4 . 4 | 4 . 4 . | ' +
    '0 0 . 0 | 0 . 0 . | 5 5 . 5 | 5 . 5 . | 3 3 . 3 | 3 . 3 . | 4 . 4 . | 0 . . .',
    '. . 7 . | . . 10 . | . . 9 . | . . 7 . | . . 7 . | . . 12 . | . . 10 . | . . 9 . | ' +
    '. . 7 . | . . 10 . | . . 12 . | . . 14 . | . . 12 . | . . 10 . | . . 9 . | . . 7 .',
    musDrumsDriving),

  // Einstellungen: ruhige Orchester-Lounge-Version desselben Main-Themes
  // (Klavier/Harfe/Streicher, 84 BPM, fast keine Percussion).
  settings: musTheme('settings', 'Einstellungen (Lounge)', 84, 45, 'minor',
    { lead: 'triangle', bass: 'sine', arp: 'triangle' },
    '7 . . . | . . 10 . | 9 . 7 . | . . . . | 7 . . . | . . 12 . | 10 9 7 . | 4 . . .',
    '0 . . . | . . 0 . | 5 . . . | . . 5 . | 3 . . . | . . 3 . | 4 . . . | 0 . . .',
    '. . 7 . | . . 10 . | . . 9 . | . . 7 . | . . 7 . | . . 12 . | . . 10 . | . . 9 .',
    musDrumsLounge, 0.08, { soft: true }),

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
  cybercity: musTheme('cybercity', 'Cyberpunk-Stadt', 126, 45, 'minor',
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
  menu:       { genre: 'Elektro-Orchester Main Theme (Hörner/Chor/Puls-Bass)', family:'electroOrchestra', drive: 0.9,  pad: 0.85, verb: 0.6,  delay: 0.3,  sub: 0.9,  hats: 0.45 },
  settings:   { genre: 'Orchester-Lounge (Klavier/Harfe/Streicher)',    family:'loungeOrchestra', drive: 0.12, pad: 0.8,  verb: 0.65, delay: 0.25, sub: 0.35, hats: 0.12 },
  grassland:  { genre: 'Pastorales Orchester (Flöten/Streicher/Harfe)', family:'pastoral', drive: 0.55, pad: 0.8,  verb: 0.55, delay: 0.2,  sub: 0.45, hats: 0.35 },
  underground:{ genre: 'Dunkle Streicher & Chor',           family:'darkOrchestra', drive: 0.5,  pad: 0.85, verb: 0.85, delay: 0.4,  sub: 0.8,  hats: 0.15 },
  ice:        { genre: 'Winter-Orchester (Celesta/Streicher)',           family:'winter', drive: 0.3,  pad: 0.95, verb: 0.9,  delay: 0.4,  sub: 0.4,  hats: 0.2 },
  portal:     { genre: 'Verspieltes Orchester (Holzbläser/Pizzicato)',         family:'playful', drive: 0.6,  pad: 0.65, verb: 0.5,  delay: 0.25, sub: 0.5,  hats: 0.4 },
  castle:     { genre: 'Dunkles Blech & Chor',            family:'darkOrchestra', drive: 0.75, pad: 0.85, verb: 0.75, delay: 0.25, sub: 0.8,  hats: 0.25 },
  ghost:      { genre: 'Geisterchor & Spieluhr',   family:'ghostChoir', drive: 0.35, pad: 0.9,  verb: 0.95, delay: 0.45, sub: 0.7,  hats: 0.1 },
  fortress:   { genre: 'Episches Orchester (Blech/Pauken/Chor)',     family:'epic', drive: 0.95, pad: 0.95, verb: 0.75, delay: 0.2,  sub: 0.75, hats: 0.3 },
  sky:        { genre: 'Schwebende Streicher & Harfe',        family:'soaring', drive: 0.6,  pad: 0.95, verb: 0.8,  delay: 0.35, sub: 0.5,  hats: 0.3 },
  desert:     { genre: 'Wüsten-Orchester (Streicher/Rahmentrommel)',   family:'desertOrchestra', drive: 0.65, pad: 0.7,  verb: 0.65, delay: 0.35, sub: 0.7,  hats: 0.45 },
  jungle:     { genre: 'Marimba, Holzbläser & Percussion-Orchester', family:'jungleOrchestra', drive: 0.8,  pad: 0.55, verb: 0.5,  delay: 0.25, sub: 0.65, hats: 0.7 },
  beach:      { genre: 'Leichtes Sommer-Orchester',      family:'pastoral', drive: 0.55, pad: 0.75, verb: 0.55, delay: 0.3,  sub: 0.5,  hats: 0.4 },
  volcano:    { genre: 'Vulkan-Orchester (Blech/Pauken/Chor)',    family:'epic', drive: 1.0,  pad: 0.8,  verb: 0.65, delay: 0.2,  sub: 0.85, hats: 0.35 },
  mushroom:   { genre: 'Holzbläser & Pizzicato',           family:'playful', drive: 0.55, pad: 0.7,  verb: 0.55, delay: 0.25, sub: 0.5,  hats: 0.4 },
  night:      { genre: 'Nocturne (Klavier/Streicher)',         family:'nocturne', drive: 0.3,  pad: 0.9,  verb: 0.8,  delay: 0.35, sub: 0.45, hats: 0.15 },
  cave:       { genre: 'Tiefe Streicher & Höhlenchor',       family:'darkOrchestra', drive: 0.45, pad: 0.9,  verb: 0.95, delay: 0.5,  sub: 0.85, hats: 0.12 },
  cybercity:  { genre: 'Industrial Electro (Distortion-Bass/Supersaw/Metal)',    family:'cyber', drive: 1.0,  pad: 0.65, verb: 0.45, delay: 0.35, sub: 1.0,  hats: 0.9 },
  christmas:  { genre: 'Weihnachts-Orchester (Glocken/Streicher/Chor)', family:'christmas', drive: 0.5, pad: 0.95, verb: 0.7, delay: 0.3, sub: 0.45, hats: 0.55 },
  generic:    { genre: 'Orchester',                   family:'pastoral', drive: 0.6,  pad: 0.8,  verb: 0.55, delay: 0.25, sub: 0.5,  hats: 0.35 }
};
for (const [id, theme] of Object.entries(MUSIC_THEMES)) {
  theme.genre = MUSIC_GENRES[id]?.genre || 'Pop';
  theme.production = MUSIC_GENRES[id] || MUSIC_GENRES.generic;
  theme.family = theme.production.family || 'pastoral';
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
  let verbSend = null, delaySend = null, padBus = null;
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
    // (Convolver, generierter Impuls) und Feedback-Delay als Sends.
    // Kein Ducking (Leon online-41): Pad/Arp-Bus bleibt immer
    // exakt auf Gain 1, Master exakt auf eingestellter Lautstaerke.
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
    padBus = ctx.createGain();
    padBus.gain.value = 1;
    padBus.connect(master);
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
    const partials = [[1, 1, type], ...(opts.harmonics || [])];
    for (const det of voices) for (const [mult, pGain, pType] of partials) {
      const osc = ctx.createOscillator();
      osc.type = pType || type;
      osc.frequency.setValueAtTime(freq * mult, time);
      if (osc.detune) osc.detune.value = det;
      if (opts.vibrato && typeof ctx.createOscillator === 'function') {
        const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = freq * mult * 0.006;
        lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
        lfo.start(time + 0.08); lfo.stop(time + dur + 0.05);
      }
      let node = osc;
      if (pGain !== 1) {
        const pg = ctx.createGain(); pg.gain.value = pGain;
        osc.connect(pg); node = pg;
      }
      if (opts.drive && typeof ctx.createWaveShaper === 'function') {
        const shaper = ctx.createWaveShaper();
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * opts.drive); }
        shaper.curve = curve;
        node.connect(shaper); node = shaper;
      }
      if (filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = opts.filterType || 'lowpass';
        if (opts.filterQ && filter.Q) filter.Q.value = opts.filterQ;
        filter.frequency.setValueAtTime(filterFreq, time);
        if (opts.filterSweep) filter.frequency.exponentialRampToValueAtTime(
          Math.max(120, filterFreq * 0.35), time + dur);
        node.connect(filter);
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

  // --- Instrumente (online-41): synthetisiertes Orchester / Electro ---
  // Jede Stimme ist ein eigenes Klangrezept aus Oszillator-Ensemble,
  // Harmonischen, Formant-Filtern und Huellkurve — keine Samples,
  // keine 8-Bit-Square-Leads mehr.
  function playInstrument(kind, freq, time, dur, gainValue, opts = {}) {
    const verb = opts.verb ?? 0.5, delay = opts.delay ?? 0, pan = opts.pan ?? 0;
    switch (kind) {
      case 'strings': // Streicher-Ensemble: 3 verstimmte Saegen, langsamer Bogen
        playTone(freq, time, dur, 'sawtooth', gainValue, opts.filter ?? 2400,
          { detune: 9, attack: opts.attack ?? Math.min(0.28, dur * 0.35), vibrato: true,
            harmonics: [[2, 0.35], [3, 0.14]], pan, verb, delay, bus: opts.bus });
        playTone(freq, time, dur, 'sawtooth', gainValue * 0.55, 1500,
          { attack: opts.attack ?? Math.min(0.35, dur * 0.4), harmonics: [[2, 0.25]],
            pan: -pan * 0.7, verb, bus: opts.bus });
        break;
      case 'pizz': // Pizzicato: kurzer gezupfter Streicher
        playTone(freq, time, Math.min(dur, 0.32), 'triangle', gainValue, 3200,
          { attack: 0.004, harmonics: [[2, 0.5], [3, 0.22], [4, 0.08]], pan, verb: verb * 0.7, delay });
        break;
      case 'brass': // Hoerner/Blech: Schwellton mit Oberton-Glanz
        playTone(freq, time, dur, 'sawtooth', gainValue, opts.filter ?? 2100,
          { detune: 5, attack: opts.attack ?? Math.min(0.16, dur * 0.3), vibrato: true,
            harmonics: [[2, 0.55], [3, 0.3], [4, 0.16]], pan, verb, delay, bus: opts.bus });
        break;
      case 'woodwind': // Floete/Klarinette: Sinus + Atem, weiche Harmonische
        playTone(freq, time, dur, 'sine', gainValue, 3600,
          { attack: Math.min(0.09, dur * 0.25), vibrato: true,
            harmonics: [[2, 0.32, 'triangle'], [3, 0.08]], pan, verb, delay });
        break;
      case 'choir': // Chor: Formant-Bandpaesse (Vokal) ueber Saege/Sinus
        for (const [formant, fg] of [[730, 1], [1090, 0.55], [2440, 0.22]]) {
          playTone(freq, time, dur, 'sawtooth', gainValue * fg, formant,
            { filterType: 'bandpass', filterQ: 2.2, detune: 7,
              attack: Math.min(0.4, dur * 0.45), vibrato: true, pan, verb: verb * 1.2, bus: opts.bus });
        }
        playTone(freq, time, dur, 'sine', gainValue * 0.5, 900,
          { attack: Math.min(0.4, dur * 0.45), pan, verb, bus: opts.bus });
        break;
      case 'harp': // Harfe: gezupft, langer Nachklang
        playTone(freq, time, Math.max(dur, 0.7), 'triangle', gainValue, 5200,
          { attack: 0.003, harmonics: [[2, 0.45], [3, 0.18], [4, 0.07]], pan, verb, delay });
        break;
      case 'piano': // Klavier-artig: Anschlag + fallende Harmonische
        playTone(freq, time, Math.max(dur, 0.8), 'triangle', gainValue, 4200,
          { attack: 0.002, harmonics: [[2, 0.55], [3, 0.28], [4, 0.14], [5, 0.06]], pan, verb, delay });
        playNoise(time, 0.015, gainValue * 0.25, 'bandpass', 2800, pan);
        break;
      case 'bells': // Glocken/Celesta: inharmonische Teiltoene
        playTone(freq, time, Math.max(dur, 0.9), 'sine', gainValue, 9000,
          { attack: 0.002, harmonics: [[2.76, 0.42], [5.4, 0.16], [8.9, 0.05]], pan, verb: verb * 1.1, delay });
        break;
      case 'marimba':
        playTone(freq, time, Math.min(Math.max(dur, 0.3), 0.5), 'sine', gainValue, 3000,
          { attack: 0.003, harmonics: [[3.9, 0.3], [9.2, 0.06]], pan, verb: verb * 0.7, delay });
        break;
      case 'cello': // Cello/Kontrabass gestrichen
        playTone(freq, time, dur, 'sawtooth', gainValue, 950,
          { detune: 4, attack: Math.min(0.14, dur * 0.3), vibrato: true,
            harmonics: [[2, 0.4], [3, 0.16]], pan, verb: verb * 0.7 });
        playTone(freq / 2, time, dur, 'sine', gainValue * 0.7, 260, { attack: 0.03, pan });
        break;
      case 'synthLead': // Cyber-Lead: Supersaw mit Drive
        playTone(freq, time, dur, 'sawtooth', gainValue, opts.filter ?? 3800,
          { detune: 14, drive: 2.2, attack: 0.006, filterSweep: true,
            harmonics: [[2, 0.3]], pan, verb, delay });
        break;
      case 'synthBass': // Verzerrter Puls-Bass + Sub
        playTone(freq, time, dur, 'sawtooth', gainValue, 720,
          { drive: 3.4, attack: 0.004, filterSweep: true, harmonics: [[2, 0.35]], pan });
        playTone(freq / 2, time, dur, 'sine', gainValue * 0.95, 200, { attack: 0.003, pan });
        break;
      case 'synthArp':
        playTone(freq, time, Math.min(dur, 0.34), 'sawtooth', gainValue, 4600,
          { detune: 11, drive: 1.6, attack: 0.003, pan, verb, delay });
        break;
      default:
        playTone(freq, time, dur, 'triangle', gainValue, 4000, { pan, verb, delay });
    }
  }

  function playTimpani(time, gainValue, freq = 82) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.35, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);
    osc.connect(gain); gain.connect(master);
    if (verbSend) { const send = ctx.createGain(); send.gain.value = 0.7; gain.connect(send); send.connect(verbSend); }
    osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch { /* ignore */ } };
    osc.start(time); osc.stop(time + 0.65);
    playNoise(time, 0.05, gainValue * 0.35, 'bandpass', 520);
  }

  // Arrangement je Familie: welche Instrumente Lead/Harmonie/Bass/Arp/
  // Pad/Percussion spielen. So klingt jede Map wie ihr eigener Soundtrack.
  const musArrangements = {
    pastoral:       { lead:'woodwind', harmony:'strings',  bass:'cello',    arp:'harp',     pad:['strings','woodwind'], perc:'orchestra' },
    playful:        { lead:'woodwind', harmony:'pizz',     bass:'pizz',     arp:'marimba',  pad:['strings','pizz'],     perc:'orchestra' },
    soaring:        { lead:'strings',  harmony:'woodwind', bass:'cello',    arp:'harp',     pad:['strings','choir'],    perc:'orchestra' },
    winter:         { lead:'bells',    harmony:'strings',  bass:'cello',    arp:'bells',    pad:['strings','choir'],    perc:'soft' },
    christmas:      { lead:'strings',  harmony:'woodwind', bass:'cello',    arp:'bells',    pad:['strings','choir'],    perc:'sleigh' },
    darkOrchestra:  { lead:'brass',    harmony:'strings',  bass:'cello',    arp:'pizz',     pad:['strings','choir'],    perc:'timpani' },
    ghostChoir:     { lead:'bells',    harmony:'choir',    bass:'cello',    arp:'bells',    pad:['choir','strings'],    perc:'soft' },
    epic:           { lead:'brass',    harmony:'strings',  bass:'cello',    arp:'strings',  pad:['brass','choir'],      perc:'timpani' },
    desertOrchestra:{ lead:'woodwind', harmony:'strings',  bass:'pizz',     arp:'harp',     pad:['strings','choir'],    perc:'frame' },
    jungleOrchestra:{ lead:'marimba',  harmony:'woodwind', bass:'pizz',     arp:'marimba',  pad:['strings','woodwind'], perc:'frame' },
    nocturne:       { lead:'piano',    harmony:'strings',  bass:'cello',    arp:'harp',     pad:['strings','choir'],    perc:'soft' },
    loungeOrchestra:{ lead:'piano',    harmony:'strings',  bass:'cello',    arp:'harp',     pad:['strings','choir'],    perc:'soft' },
    electroOrchestra:{ lead:'brass',   harmony:'strings',  bass:'synthBass',arp:'synthArp', pad:['strings','choir'],    perc:'electro' },
    cyber:          { lead:'synthLead',harmony:'synthArp', bass:'synthBass',arp:'synthArp', pad:['synthArp','choir'],   perc:'industrial' }
  };

  function scheduleStep(stepIndex, time) {
    const stepDur = 60 / theme.bpm / 2; // Achtelnoten
    const t = theme.swing && stepIndex % 2 === 1 ? time + theme.swing * stepDur : time;
    const soft = theme.soft === true;
    const prod = theme.production || MUSIC_GENRES.generic;
    const arr = musArrangements[prod.family] || musArrangements.pastoral;
    const inIntro = stepIndex < theme.loopStartStep;
    const bar = Math.floor(stepIndex / 8);
    const barBass = theme.bass.slice(stepIndex - (stepIndex % 8), stepIndex - (stepIndex % 8) + 8)
      .find(n => n !== null && n !== undefined) ?? 0;
    // Pad am Taktanfang: Streicher/Chor/Blech-Akkord (Grundton/Terz/Quinte
    // ueber dem Bass-Grundton), breit im Stereo, ohne Ducking.
    if (stepIndex % 8 === 0 && prod.pad > 0) {
      const chord = [[0, -0.4], [2, 0], [4, 0.4], [7, 0.15]];
      chord.forEach(([deg, pan], i) => {
        const kind = arr.pad[i % arr.pad.length];
        playInstrument(kind, noteFreq(degreeToMidi(theme.root + 12, theme.scale, barBass + deg)),
          t, stepDur * 8.6, (soft ? 0.045 : 0.06) * prod.pad * (kind === 'choir' ? 0.8 : 1),
          { pan, verb: prod.verb, bus: padBus });
      });
      // Blech-Akzent alle 4 Takte (nicht im Intro, nicht Lounge).
      if (!soft && !inIntro && bar % 4 === 0 && arr.perc !== 'soft') {
        for (const deg of [0, 4]) {
          playInstrument(arr.family === 'cyber' ? 'synthLead' : 'brass',
            noteFreq(degreeToMidi(theme.root + 12, theme.scale, barBass + deg)),
            t, stepDur * 1.6, 0.055 * prod.drive, { pan: deg ? 0.3 : -0.3, verb: prod.verb });
        }
      }
    }
    const leadDeg = theme.lead[stepIndex % theme.lead.length];
    if (leadDeg !== null && leadDeg !== undefined) {
      playInstrument(arr.lead, noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg)),
        t, stepDur * (soft ? 3.2 : 2.4), soft ? 0.1 : 0.125,
        { verb: prod.verb, delay: prod.delay * 0.6 });
      // Harmonie-Stimme eine Terz darunter (Viola/Horn/Klavier links).
      playInstrument(arr.harmony, noteFreq(degreeToMidi(theme.root + 24, theme.scale, leadDeg - 2)),
        t, stepDur * (soft ? 3.2 : 2.4), soft ? 0.035 : 0.055,
        { pan: 0.28, verb: prod.verb * 0.9, bus: padBus });
    }
    const bassDeg = theme.bass[stepIndex % theme.bass.length];
    if (bassDeg !== null && bassDeg !== undefined) {
      const bassFreq = noteFreq(degreeToMidi(theme.root, theme.scale, bassDeg));
      playInstrument(arr.bass, bassFreq, t, stepDur * (soft ? 2.6 : 2.0),
        soft ? 0.14 : 0.17, { verb: prod.verb * 0.5 });
      // Cyber/Elektro: Puls auch auf der Sechzehntel dazwischen.
      if ((prod.family === 'cyber' || prod.family === 'electroOrchestra') && stepIndex % 2 === 0) {
        playInstrument('synthBass', bassFreq, t + stepDur / 2, stepDur * 0.9, 0.11, {});
      }
    }
    const arpDeg = theme.arp[stepIndex % theme.arp.length];
    if (arpDeg !== null && arpDeg !== undefined) {
      playInstrument(arr.arp, noteFreq(degreeToMidi(theme.root + 24, theme.scale, arpDeg)),
        t, stepDur * 1.4, soft ? 0.04 : 0.06,
        { pan: stepIndex % 2 ? 0.55 : -0.55, verb: prod.verb, delay: prod.delay, bus: padBus });
      // Gegenlinie: Pizzicato/Harfe eine Oktave tiefer auf geraden Steps.
      if (stepIndex % 2 === 0 && prod.family !== 'cyber') {
        playInstrument(prod.family === 'christmas' ? 'bells' : 'pizz',
          noteFreq(degreeToMidi(theme.root + 12, theme.scale, arpDeg)),
          t, stepDur * 1.2, soft ? 0.03 : 0.045, { pan: -0.25, verb: prod.verb });
      }
    }
    // --- Percussion je Familie ---
    const kickHit = theme.kick[stepIndex % theme.kick.length];
    const hatHit = theme.hat[stepIndex % theme.hat.length];
    const snareHit = theme.snare[stepIndex % theme.snare.length];
    if (arr.perc === 'industrial' || arr.perc === 'electro') {
      if (kickHit) playKick(t, prod.drive);
      if (hatHit) playNoise(t, stepIndex % 8 === 6 ? 0.16 : 0.04,
        (stepIndex % 4 === 2 ? 0.1 : 0.055) * prod.hats, 'highpass', 7600, stepIndex % 2 ? 0.3 : -0.3);
      if (snareHit) {
        playNoise(t, 0.14, 0.26 * prod.drive, 'bandpass', 1750);
        playNoise(t, 0.05, 0.12, 'highpass', 5200);
        playTone(185, t, 0.09, 'triangle', 0.12);
        if (arr.perc === 'industrial') { // Metall-Schlag
          playInstrument('bells', 1244, t, 0.3, 0.05, { pan: 0.35, verb: 0.4 });
          playNoise(t + 0.01, 0.08, 0.09, 'bandpass', 3400, -0.3);
        }
      }
    } else {
      // Orchester-Percussion: Pauken statt Kick, Trommel/Tamburin,
      // Shaker/Schellen/Triangel statt Hi-Hat.
      if (kickHit && !soft) {
        playTimpani(t, (arr.perc === 'timpani' ? 0.34 : 0.22) * prod.drive + 0.06,
          noteFreq(degreeToMidi(theme.root - 12, theme.scale, barBass)));
      }
      if (kickHit && soft) playTimpani(t, 0.1, 72);
      if (snareHit && !soft) {
        playNoise(t, 0.11, 0.13 * prod.drive + 0.03, 'bandpass', 2100); // Orchestertrommel
        playNoise(t, 0.05, 0.05, 'highpass', 6000, 0.25); // Tamburin
        playTone(220, t, 0.07, 'triangle', 0.05);
      }
      if (hatHit) {
        if (arr.perc === 'sleigh') { // Schellenbaum
          for (let i = 0; i < 3; i++) playNoise(t + i * 0.035, 0.05, 0.035, 'highpass', 9000, i % 2 ? 0.4 : -0.4);
          playInstrument('bells', noteFreq(degreeToMidi(theme.root + 36, theme.scale, barBass + 7)), t, 0.5, 0.025, { pan: 0.3, verb: prod.verb });
        } else if (arr.perc === 'frame') { // Rahmentrommel/Shaker
          playNoise(t, 0.07, 0.05 * prod.hats + 0.015, 'bandpass', 4200, stepIndex % 2 ? 0.3 : -0.3);
          if (stepIndex % 4 === 2) playNoise(t, 0.09, 0.07, 'bandpass', 380, -0.2);
        } else if (arr.perc !== 'soft' || stepIndex % 4 === 2) {
          playNoise(t, 0.05, (soft ? 0.014 : 0.032) * prod.hats + 0.008, 'highpass', 8200, stepIndex % 2 ? 0.3 : -0.3);
        }
      }
      // Pauken-Wirbel im letzten Takt vor dem Loop (Turnaround).
      if (!soft && stepIndex >= theme.totalSteps - 8 && stepIndex % 2 === 0) {
        playTimpani(t, 0.16 + (stepIndex % 8) * 0.025, 73);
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
        // Themenwechsel ohne Master-Dip/Ducking (Leon online-41):
        // Lautstaerke bleibt exakt die eingestellte.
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
        playInstrument('brass', noteFreq(midi), t, eighth * len * 1.9, 0.13, { verb: 0.6, delay: 0.2 });
        playInstrument('strings', noteFreq(midi - 12), t, eighth * len * 1.9, 0.09, { verb: 0.6 });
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
        playInstrument('brass', noteFreq(midi), t, eighth * len * 2.0, 0.14, { verb: 0.7, delay: 0.15 });
        playInstrument('harp', noteFreq(midi - 12), t, eighth * len * 2.0, 0.1, { verb: 0.7 });
        t += eighth * len;
      }
      // Shimmer-Arpeggio obendrauf, mehr bei selteneren Emblemen.
      for (let i = 0; i < def.shimmer; i++) {
        playTone(noteFreq(84 + [0, 4, 7, 12, 16, 19, 24, 28][i % 8]),
          t - eighth * 2 + i * eighth * 0.5, 0.5, 'sine', 0.05, 9000,
          { pan: i % 2 ? 0.6 : -0.6, verb: 0.9 });
      }
      if (def.shimmer >= 5) playTimpani(ctx.currentTime + 0.02, 0.3, 65); // Fanfaren-Pauke
      return true;
    },

    current: () => pendingTheme || (theme ? theme.id : null),
    volume: () => volume,
    isMuted: () => muted
  };
}
