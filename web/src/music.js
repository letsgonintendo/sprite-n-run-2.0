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
    waves, // Instrumenten-Namen (Arrangement steuert musArrangements)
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
    { lead: 'strings', bass: 'cello', arp: 'harp' },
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
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . . | . . 10 . | 9 . 7 . | . . . . | 7 . . . | . . 12 . | 10 9 7 . | 4 . . .',
    '0 . . . | . . 0 . | 5 . . . | . . 5 . | 3 . . . | . . 3 . | 4 . . . | 0 . . .',
    '. . 7 . | . . 10 . | . . 9 . | . . 7 . | . . 7 . | . . 12 . | . . 10 . | . . 9 .',
    musDrumsLounge, 0.08, { soft: true }),

  grassland: musTheme('grassland', 'Grasland', 132, 43, 'major',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . 5 4 | 2 . 4 . | 5 . 4 2 | 0 . . . | 7 . 5 4 | 2 . 4 5 | 7 5 4 2 | 4 . . .',
    '0 . 7 . | 0 . 7 . | 3 . 7 . | 4 . 7 . | 0 . 7 . | 0 . 7 . | 3 . 4 . | 0 . . .',
    '. 2 . 4 | . 7 . 4 | . 2 . 4 | . 5 . 4 | . 2 . 4 | . 7 . 4 | . 3 . 5 | . 4 . 2',
    musDrumsPop),

  underground: musTheme('underground', 'Untergrund', 100, 45, 'minor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '0 . . 3 | . . 2 . | . . . . | 5 . . 3 | 2 . . . | . . 0 . | . . . . | . . . .',
    '0 . . . | . . 0 . | . . . . | 3 . . . | 2 . . . | . . 0 . | . . . . | 4 . . .',
    '. . 7 . | . . . . | . . 5 . | . . . . | . . 7 . | . . . . | . . 10 . | . . . .',
    musDrumsSparse),

  ice: musTheme('ice', 'Eiswelt', 96, 41, 'lydian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . 6 | . 4 . . | 5 . . 4 | . 2 . . | 7 . . 9 | . 6 . . | 4 . 2 . | 0 . . .',
    '0 . . . | . . 4 . | 2 . . . | . . 4 . | 0 . . . | . . 4 . | 3 . . . | 0 . . .',
    '7 9 11 9 | 7 6 4 6 | 5 7 9 7 | 5 4 2 4 | 7 9 11 12 | 11 9 7 6 | 4 6 7 6 | 4 2 0 .',
    musDrumsSparse),

  portal: musTheme('portal', 'Portalland', 124, 50, 'mixolydian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '0 7 . 7 | 0 . 5 . | 4 . 7 . | 9 . 7 5 | 0 7 . 7 | 0 . 5 . | 4 5 7 9 | 7 . . .',
    '0 . 0 . | 5 . 5 . | 3 . 3 . | 4 . 4 . | 0 . 0 . | 5 . 5 . | 3 . 4 . | 0 . . .',
    '. . 4 . | . . 7 . | . . 4 . | . . 9 . | . . 4 . | . . 7 . | . . 5 . | . . 7 .',
    musDrumsFunky),

  castle: musTheme('castle', 'Burg', 116, 50, 'harmonicMinor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . 6 | 7 . 9 . | 10 . 9 7 | 6 . . . | 7 . . 6 | 7 . 9 . | 11 . 10 9 | 7 . . .',
    '0 . 0 . | 0 . 0 . | 5 . 5 . | 4 . 4 . | 0 . 0 . | 0 . 0 . | 4 . 5 . | 0 . . .',
    '. . 7 . | . . 6 . | . . 10 . | . . 9 . | . . 7 . | . . 6 . | . . 11 . | . . 7 .',
    musDrumsMarch),

  ghost: musTheme('ghost', 'Geisterhaus', 84, 40, 'phrygian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . . | . . 6 . | . . . . | 5 . . . | 3 . . . | . . 2 . | 1 . . . | 0 . . .',
    '0 . . . | . . . . | 3 . . . | . . . . | 2 . . . | . . . . | 1 . . . | 0 . . .',
    '. . . 14 | . . . . | . . . 12 | . . . . | . . . 10 | . . . . | . . . 8 | . . . .',
    musDrumsSparse),

  fortress: musTheme('fortress', 'Festung', 128, 48, 'minor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 7 . 7 | 10 . 7 . | 5 5 . 5 | 7 . . . | 7 7 . 7 | 10 . 12 . | 11 10 9 7 | 7 . . .',
    '0 . 0 0 | . 0 . 0 | 3 . 3 3 | . 3 . 4 | 0 . 0 0 | . 0 . 0 | 4 . 4 . | 0 . . .',
    '. 7 . 7 | . 10 . 7 | . 5 . 5 | . 7 . . | . 7 . 7 | . 10 . 12 | . 11 . 10 | . 7 . .',
    musDrumsDriving),

  sky: musTheme('sky', 'Wolkenhimmel', 118, 48, 'lydian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '4 . 6 . | 7 . . 6 | 4 . 2 . | 0 . . . | 4 . 6 . | 7 . 9 . | 11 9 7 6 | 7 . . .',
    '0 . . . | 4 . . . | 3 . . . | 2 . . . | 0 . . . | 4 . . . | 5 . . . | 0 . . .',
    '0 2 4 6 | 7 6 4 2 | 0 2 4 6 | 7 6 4 . | 0 2 4 6 | 7 9 11 9 | 7 6 4 6 | 7 . . .',
    musDrumsPop),

  desert: musTheme('desert', 'Wüste', 104, 50, 'phrygianDominant',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . 6 . | 7 . 9 . | 10 . 9 7 | 6 . . . | 7 . 6 . | 7 . 9 . | 11 . 10 9 | 7 . . .',
    '0 . . 0 | . . 0 . | 3 . . 3 | . . 4 . | 0 . . 0 | . . 0 . | 4 . . . | 0 . . .',
    '. . 7 . | . . 9 . | . . 10 . | . . 9 . | . . 7 . | . . 9 . | . . 11 . | . . 7 .',
    musDrumsFunky, 0.12),

  jungle: musTheme('jungle', 'Dschungel', 126, 45, 'dorian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '0 . 3 . | 5 . 3 . | 7 . 5 3 | 2 . . . | 0 . 3 . | 5 . 7 . | 9 . 7 5 | 3 . . .',
    '0 . 0 . | . 0 . . | 3 . 3 . | . 4 . . | 0 . 0 . | . 0 . . | 5 . 4 . | 0 . . .',
    '. 7 . 10 | . 7 . 5 | . 7 . 10 | . 9 . 7 | . 7 . 10 | . 12 . 10 | . 9 . 7 | . 5 . 3',
    musDrumsFunky),

  beach: musTheme('beach', 'Strand', 120, 41, 'pentaMajor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '2 . 4 . | 3 . 2 . | 1 . 2 . | 0 . . . | 2 . 4 . | 3 . 4 5 | 4 3 2 1 | 2 . . .',
    '0 . 4 . | 3 . 4 . | 2 . 4 . | 0 . . . | 0 . 4 . | 3 . 4 . | 4 . 3 . | 0 . . .',
    '. . 2 . | . . 3 . | . . 2 . | . . 1 . | . . 2 . | . . 4 . | . . 3 . | . . 2 .',
    musDrumsPop, 0.08),

  volcano: musTheme('volcano', 'Vulkan', 140, 40, 'phrygian',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . 7 8 | 7 . 5 . | 3 . 5 . | 7 . . . | 7 . 7 8 | 10 . 8 7 | 5 3 2 1 | 0 . . .',
    '0 0 . 0 | 0 . 0 . | 3 3 . 3 | 4 . 4 . | 0 0 . 0 | 0 . 5 . | 4 . 3 . | 0 . . .',
    '. 7 . 8 | . 7 . 5 | . 3 . 5 | . 7 . . | . 7 . 8 | . 10 . 8 | . 5 . 3 | . 0 . .',
    musDrumsDriving),

  mushroom: musTheme('mushroom', 'Pilzwald', 108, 46, 'major',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '4 . 2 . | 4 . 5 . | 7 . 5 4 | 2 . . . | 4 . 2 . | 4 . 5 . | 9 7 5 4 | 4 . . .',
    '0 . 7 . | 0 . 7 . | 3 . 7 . | 4 . 7 . | 0 . 7 . | 0 . 7 . | 3 . 4 . | 0 . . .',
    '. 4 . 7 | . 4 . 7 | . 5 . 9 | . 7 . 5 | . 4 . 7 | . 4 . 7 | . 9 . 7 | . 5 . 4',
    musDrumsPop, 0.1),

  night: musTheme('night', 'Nacht', 88, 45, 'pentaMinor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '5 . . 3 | . . 2 . | 3 . . . | . . . . | 5 . . 6 | . . 5 3 | 2 . . . | 0 . . .',
    '0 . . . | . . 3 . | 2 . . . | . . . . | 0 . . . | . . 3 . | 4 . . . | 0 . . .',
    '. . 10 . | . . . . | . . 8 . | . . . . | . . 10 . | . . 12 . | . . 10 . | . . . .',
    musDrumsSparse),

  cave: musTheme('cave', 'Höhle', 92, 43, 'minor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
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
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . 10 | 9 . 7 . | 5 . . 7 | 4 . . . | 7 . . 10 | 12 . 10 9 | 7 . 5 4 | 2 . 0 .',
    '0 0 7 0 | 0 0 7 0 | 5 5 12 5 | 5 5 12 5 | 3 3 10 3 | 3 3 10 3 | 4 4 11 4 | 4 4 11 4',
    '7 9 11 9 7 9 11 9 | 7 9 11 9 7 9 11 14 | 5 7 9 7 5 7 9 12 | 5 7 9 7 5 7 9 7 | ' +
    '3 5 7 5 3 5 7 10 | 3 5 7 5 3 5 7 3 | 4 6 8 6 4 6 8 11 | 4 6 8 6 4 6 8 4',
    musDrumsSynthwave),

  // Weihnachtsmarkt: Glocken-Arp (Sine hoch), warme Streicher-Pads,
  // Walzer-naher Schwung, eigene Melodie (kein Weihnachtslied-Copy).
  christmas: musTheme('christmas', 'Weihnachtsmarkt', 112, 43, 'major',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . 5 4 | 5 . 4 2 | 4 . 5 7 | 9 . 7 . | 7 . 5 4 | 5 . 4 2 | 2 3 4 5 | 4 . . .',
    '0 . 4 . | 3 . 4 . | 2 . 4 . | 4 . 7 . | 0 . 4 . | 3 . 4 . | 4 . 3 . | 0 . . .',
    '12 11 9 11 | 12 9 7 9 | 11 9 7 9 | 12 14 12 11 | 12 11 9 11 | 12 9 7 9 | 9 11 12 11 | 9 7 4 .',
    musDrumsPop, 0.1),

  // Match-Ende Victory (Sound/Map-Runde): eigene Sieges-Fanfare
  // als Winner-Screen-Thema in C-Dur (gleiches Tonzentrum wie
  // das win-Jingle), Blech/Chor/Pauken, danach Loop wie ein
  // Ergebnis-Thema statt sofort Main Theme.
  victory: musTheme('victory', 'Victory (Match-Sieg)', 132, 48, 'major',
    { lead: 'brass', bass: 'cello', arp: 'harp' },
    '7 . 9 11 | 14 . 11 . | 12 . 11 9 | 7 . . . | 7 . 9 11 | 14 16 14 12 | 11 9 7 4 | 7 . . .',
    '0 . 0 . | 4 . 4 . | 3 . 3 . | 4 . 4 . | 0 . 0 . | 5 . 5 . | 4 . 3 . | 0 . . .',
    '. 11 . 14 | . 11 . 14 | . 12 . 14 | . 11 . 9 | . 11 . 14 | . 16 . 14 | . 12 . 11 | . 7 . .',
    musDrumsMarch),

  // Match-Ende Defeat: langsames Moll-Thema (A-Moll wie das
  // defeat-Jingle), tiefe Streicher/Chor, fast keine Percussion.
  // Nur wenn kein lokaler Spieler gewonnen hat (CPU/Online-
  // Gegner), siehe matchEndKindFor + menus showResult.
  defeat: musTheme('defeat', 'Defeat (Match-Niederlage)', 72, 45, 'minor',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
    '7 . . . | . . 5 . | 4 . . . | . . 2 . | 3 . . . | . . 2 . | 0 . . . | . . . .',
    '0 . . . | . . 5 . | 3 . . . | . . 4 . | 0 . . . | . . 3 . | 4 . . . | 0 . . .',
    '. . 7 . | . . . . | . . 5 . | . . . . | . . 7 . | . . 5 . | . . 4 . | . . . .',
    musDrumsSparse),

  generic: musTheme('generic', 'Standard', 120, 48, 'major',
    { lead: 'strings', bass: 'cello', arp: 'harp' },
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
  victory:    { genre: 'Sieges-Fanfare (Blech/Chor/Pauken)', family:'epic', drive: 0.95, pad: 0.95, verb: 0.75, delay: 0.2,  sub: 0.7,  hats: 0.3 },
  defeat:     { genre: 'Niederlagen-Thema (tiefe Streicher/Chor)', family:'darkOrchestra', drive: 0.25, pad: 0.9, verb: 0.9, delay: 0.4, sub: 0.7, hats: 0.08 },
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
  if (Object.hasOwn(MUSIC_THEMES,courseId)) return courseId;
  return Object.hasOwn(musCourseThemeAliases,courseId)
    ? musCourseThemeAliases[courseId] : 'generic';
}

// Jingles: [MIDI-Note, Länge in Achteln bei 140 BPM]. Eigene kurze Motive.
export const MUSIC_JINGLES = {
  start: [[60, 1], [64, 1], [67, 1], [72, 3]],
  round: [[67, 1], [64, 1], [67, 2]],
  // Match-Ende (Sound/Map-Runde): Victory = lange Fanfare
  // (win/victory gleich), Defeat = langsamer Moll-Abstieg
  // (lose/defeat gleich). Orchestrierung in jingle(): Victory
  // mit Pauken/Glocken/Chor-Schlussakkord, Defeat mit Cello/
  // Chor und dumpfer Glocke statt Blech.
  win: [[60, 1], [64, 1], [67, 1], [72, 2], [76, 1], [79, 2], [84, 6]],
  victory: [[60, 1], [64, 1], [67, 1], [72, 2], [76, 1], [79, 2], [84, 6]],
  lose: [[64, 2], [62, 2], [60, 2], [57, 3], [53, 2], [57, 6]],
  defeat: [[64, 2], [62, 2], [60, 2], [57, 3], [53, 2], [57, 6]]
};

// Welche Match-Ende-Musik aus Sicht dieses Geraets? Victory,
// wenn ein lokaler Spieler gewonnen hat (lokal Versus: immer
// der Gewinner am Geraet; CPU-Modus: nur P1-Sieg; Online: nur
// eigener Slot). Keine lokalen Slots (Zuschauer) = Victory-
// Fanfare fuer den Gewinner. Rein/testbar, menus liefert die
// Slots (slotModel().humans bzw. online Host=0/Gast=1).
export function matchEndKindFor(winnerId, localSlots) {
  if (!Array.isArray(localSlots) || !localSlots.length)
    return 'victory';
  return localSlots.includes(winnerId) ? 'victory' : 'defeat';
}

// Menue-Sounds orchestral statt Sinus (Sound/Map-Runde): jede
// Art ist ein kurzes Instrumenten-Motiv aus denselben
// gerenderten Samples wie die Musik (Pizzicato/Harfe/Holz-
// blaeser/Blech/Streicher/Cello/Marimba/Glocken), kein roher
// Oszillator mehr. Format je Note:
// [MIDI, Delay s, Dauer s, Instrument, Gain-Faktor].
// playOrchestralMenuSound steht nach renderInstrumentSample.
export const MENU_SOUND_SPEC = Object.freeze({
  nav:      [[76, 0, 0.16, 'pizz', 0.9], [88, 0.01, 0.14, 'harp', 0.35]],
  confirm:  [[72, 0, 0.30, 'harp', 0.8], [76, 0.06, 0.30, 'harp', 0.8],
             [79, 0.12, 0.34, 'harp', 0.8], [84, 0.18, 0.42, 'woodwind', 0.7]],
  back:     [[69, 0, 0.28, 'woodwind', 0.75], [64, 0.09, 0.36, 'woodwind', 0.7],
             [57, 0.09, 0.40, 'cello', 0.55]],
  pause:    [[69, 0, 0.42, 'strings', 0.65], [64, 0.10, 0.48, 'strings', 0.6]],
  resume:   [[76, 0, 0.30, 'harp', 0.8], [84, 0.09, 0.44, 'woodwind', 0.75],
             [72, 0.09, 0.36, 'pizz', 0.6]],
  slider:   [[84, 0, 0.14, 'marimba', 0.85]],
  toggle:   [[72, 0, 0.18, 'pizz', 0.85], [79, 0.07, 0.24, 'pizz', 0.85]],
  error:    [[57, 0, 0.34, 'brass', 0.7], [53, 0.13, 0.44, 'brass', 0.7],
             [45, 0.13, 0.44, 'cello', 0.6]],
  ready:    [[81, 0, 0.30, 'harp', 0.8], [88, 0.09, 0.42, 'bells', 0.55]],
  connect:  [[76, 0, 0.30, 'harp', 0.8], [81, 0.08, 0.30, 'harp', 0.8],
             [88, 0.16, 0.46, 'woodwind', 0.7]],
  start:    [[72, 0, 0.32, 'brass', 0.65], [79, 0.10, 0.32, 'brass', 0.65],
             [84, 0.20, 0.52, 'brass', 0.75], [72, 0.20, 0.52, 'strings', 0.5]],
  join:     [[45, 0, 0.30, 'cello', 0.9], [57, 0.02, 0.26, 'pizz', 0.6]],
  leave:    [[41, 0, 0.42, 'cello', 0.85], [53, 0.04, 0.34, 'pizz', 0.45]],
  'friend-add':    [[79, 0, 0.30, 'harp', 0.8], [84, 0.08, 0.30, 'harp', 0.8],
                    [88, 0.16, 0.44, 'bells', 0.5]],
  'friend-remove': [[76, 0, 0.30, 'woodwind', 0.7], [71, 0.10, 0.40, 'woodwind', 0.65]],
  'friend-block':  [[57, 0, 0.36, 'brass', 0.65], [53, 0.12, 0.46, 'cello', 0.65]],
  'friend-unblock':[[72, 0, 0.30, 'harp', 0.8], [79, 0.09, 0.42, 'woodwind', 0.7]],
  'chat-open':     [[74, 0, 0.24, 'marimba', 0.8], [81, 0.07, 0.32, 'marimba', 0.8]],
  'chat-close':    [[81, 0, 0.24, 'marimba', 0.75], [74, 0.07, 0.32, 'marimba', 0.75]],
  'chat-send':     [[79, 0, 0.24, 'pizz', 0.85], [84, 0.07, 0.32, 'harp', 0.7]],
  'chat-receive':  [[88, 0, 0.26, 'bells', 0.5], [81, 0.08, 0.34, 'harp', 0.65]],
  'chat-tts':      [[76, 0, 0.28, 'woodwind', 0.7], [83, 0.08, 0.28, 'woodwind', 0.7],
                    [88, 0.16, 0.42, 'bells', 0.5]],
  // Tastenbelegung (Leon online-196): froehlicher Dreiton
  // aufsteigend, kurz versetzt, harmonisch ueberlappend
  // wie ein Ton (C-E-G, je 55 ms versetzt).
  'bind-triad':    [[72, 0, 0.24, 'harp', 0.75],
                    [76, 0.055, 0.24, 'harp', 0.75],
                    [79, 0.11, 0.30, 'marimba', 0.7]],
});

// online-196 Sound-Policy (Leon): Button-Press im Spiel
// macht keinen Sound. Nur Auswaehlen im Hauptmenue hat
// einen Bestaetigungston. Alle anderen Menues nur ein
// dumpfes Falten zwischen Seiten.
export const MENU_SOUND_POLICY=Object.freeze({
 inGameButtonPress:null,
 mainMenuSelect:'confirm',
 otherMenus:'page-fold',
 keyBinding:'bind-triad',
 pageFold:Object.freeze({kind:'dull-page-fold',
  duration:0.18,lowpassFrom:520,lowpassTo:170})});
export function menuSoundForScreen(screenName){
 if(!screenName)return MENU_SOUND_POLICY.inGameButtonPress;
 return screenName==='main'
  ?MENU_SOUND_POLICY.mainMenuSelect
  :MENU_SOUND_POLICY.otherMenus;}


// ---------------------------------------------------------------------------
// Instrumenten-Samples (Leon 2026-12-29: Bit-Musik komplett raus).
// Jede Note wird als physikalisch reichhaltiges Sample gerendert und
// gecacht: Teiltoene mit eigenen Abklingkurven, Korpus-/Vokal-Formanten,
// Bogen-/Atem-/Anschlaggeraeusch, Vibrato mit Einsatzverzoegerung und
// leicht verstimmte Ensemble-Stimmen. Kein roher Rechteck-/Saegezahn-
// Oszillator als Hauptinstrument. Dieselbe Funktion rendert in Node die
// Hoerproben, die spektral geprueft werden.
// ---------------------------------------------------------------------------
export const MUSIC_INSTRUMENTS = {
  // Leon 2026-12-29: keine schrillen Orgel-Toene. Warme, runde
  // Instrumente: weniger hohe Formanten, weichere Einsaetze,
  // weniger Vibrato/Ensemble-Schwebung, angenehm fuers Ohr.
  strings:  { gain:0.78, label:'Streicher-Ensemble', attack:0.22, release:0.30, noise:0.014, vibrato:0.0022, voices:3, formants:[340,820,1650] },
  cello:    { gain:0.78, label:'Cello/Kontrabass',   attack:0.13, release:0.26, noise:0.010, vibrato:0.0018, voices:2, formants:[220,560,1150] },
  brass:    { gain:0.68, label:'Hoerner/Blech',      attack:0.13, release:0.22, noise:0.004, vibrato:0.0012, voices:2, formants:[420,920,1650] },
  woodwind: { gain:0.68, label:'Holzblaeser',        attack:0.09, release:0.18, noise:0.018, vibrato:0.0018, voices:1, formants:[480,980,1750] },
  choir:    { gain:0.72, label:'Chor',               attack:0.42, release:0.42, noise:0.005, vibrato:0.0018, voices:4, formants:[560,820,1450] },
  piano:    { gain:0.82, label:'Klavier',            attack:0.004,release:0.12, noise:0.035, vibrato:0,      voices:1, formants:[320,760,1500] },
  harp:     { gain:0.72, label:'Harfe',              attack:0.006,release:0.12, noise:0.018, vibrato:0,      voices:1, formants:[420,920,1750] },
  pizz:     { gain:0.78, label:'Pizzicato',          attack:0.005,release:0.06, noise:0.022, vibrato:0,      voices:1, formants:[380,860,1550] },
  marimba:  { gain:0.78, label:'Marimba',            attack:0.004,release:0.06, noise:0.028, vibrato:0,      voices:1, formants:[520,1250,2200] },
  bells:    { gain:0.52, label:'Glocken/Celesta',    attack:0.004,release:0.12, noise:0.010, vibrato:0,      voices:1, formants:[650,1450,2400] },
  synthLead:{ gain:0.62, label:'Cyber-Synth-Lead',   attack:0.025,release:0.16, noise:0.002, vibrato:0.001,  voices:2, formants:[620,1250,2200] },
  synthBass:{ gain:0.80, label:'Cyber-Synth-Bass',   attack:0.008,release:0.09, noise:0.003, vibrato:0,      voices:2, formants:[210,560,1100] },
  synthArp: { gain:0.58, label:'Cyber-Synth-Arp',    attack:0.008,release:0.09, noise:0.002, vibrato:0,      voices:2, formants:[680,1350,2300] }
};

function musSeededNoise(seed) {
  let x = (seed >>> 0) || 1;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) / 4294967296) * 2 - 1; };
}
function musFormantGain(freq, formants) {
  let g = 0.30;
  for (const f of formants) {
    const d = Math.log2(Math.max(20, freq) / f);
    g += Math.exp(-d * d * 2.6) * 0.42;
  }
  return g;
}

// Rendert eine einzelne Instrumenten-Note als Mono-Float32Array.
// duration = gehaltene Notenlaenge; Release klingt danach aus.
export function renderInstrumentSample(kind, freq, duration = 1, sampleRate = 32000) {
  const prof = MUSIC_INSTRUMENTS[kind] || MUSIC_INSTRUMENTS.strings;
  const held = Math.max(0.06, Math.min(2.2, duration));
  const total = held + prof.release;
  const n = Math.max(1, Math.floor(total * sampleRate));
  const out = new Float32Array(n);
  const plucked = ['piano','harp','pizz','marimba','bells'].includes(kind);
  const synth = kind.startsWith('synth');
  // Teilton-Tabelle: [Frequenzfaktor, Amplitude, Abklingzeit s]
  const partials = [];
  if (kind === 'bells') {
    for (const [m,a,tau] of [[1,1,1.5],[2.02,0.34,1.1],[2.74,0.20,0.75],[3.76,0.09,0.5],[5.43,0.035,0.32],[8.21,0.008,0.18]])
      partials.push([m,a,tau]);
  } else if (kind === 'marimba') {
    for (const [m,a,tau] of [[1,1,0.42],[3.92,0.26,0.16],[9.24,0.025,0.06],[13.3,0.006,0.03]])
      partials.push([m,a,tau]);
  } else {
    const maxHarm = Math.max(3, Math.min(12, Math.floor(5200 / Math.max(40, freq))));
    const inharmonic = kind === 'piano' ? 0.00028 * Math.pow(440 / Math.max(40, freq), 0.7) : 0;
    for (let h = 1; h <= maxHarm; h++) {
      let amp;
      if (kind === 'woodwind') amp = h === 1 ? 1 : (h % 2 ? 0.34 / h : 0.14 / h);
      else if (kind === 'choir') amp = 1 / Math.pow(h, 1.75);
      else if (kind === 'brass') amp = 1 / Math.pow(h, 1.30);
      else if (synth) amp = 1 / Math.pow(h, kind === 'synthBass' ? 1.35 : 1.45);
      else if (kind === 'piano') amp = 1 / Math.pow(h, 1.70);
      else if (kind === 'harp' || kind === 'pizz') amp = 1 / Math.pow(h, 1.90);
      else amp = 1 / Math.pow(h, 1.50); // Streicher/Cello, warm statt Orgel
      amp *= musFormantGain(freq * h, prof.formants);
      // Sanfter Hoehenabfall: hohe Teiltoene nie schrill.
      amp /= 1 + Math.pow(freq * h / 2600, 2);
      const tau = plucked
        ? (kind === 'piano' ? 1.7 : kind === 'harp' ? 1.25 : 0.38) / (1 + (h - 1) * 0.55)
        : 99;
      partials.push([h * Math.sqrt(1 + inharmonic * h * h), amp, tau]);
    }
    if (kind === 'cello' || kind === 'synthBass') partials.push([0.5, 0.72, plucked ? 0.8 : 99]);
  }
  const ampSum = partials.reduce((a,p) => a + p[1], 0) || 1;
  const noise = musSeededNoise(Math.round(freq * 10) * 2654435761 ^ (kind.length * 977));
  let lp1 = 0, lp2 = 0;
  // Oszillatorbank mit Rotations-Rekurrenz statt Math.sin pro Sample:
  // gleiche Teiltoene/Formanten, aber schnell genug fuer Echtzeit-Cache.
  const oscBank = [];
  for (let v = 0; v < prof.voices; v++) {
    const detuneCents = prof.voices === 1 ? 0 : (v - (prof.voices - 1) / 2) * (kind === 'choir' ? 1.2 : 1);
    for (let pi = 0; pi < partials.length; pi++) {
      const [mult, amp, tau] = partials[pi];
      const pf = freq * mult * Math.pow(2, detuneCents / 1200);
      if (pf > sampleRate * 0.46) continue;
      oscBank.push({ pf, amp: amp * (v === 0 ? 1 : 0.62), tau, pi, v,
        sin: Math.sin(v * 0.18 + pi * 0.08), cos: Math.cos(v * 0.18 + pi * 0.08), ca: 1, sa: 0, gain: 0 });
    }
  }
  const BLOCK = 256;
  for (let base = 0; base < n; base += BLOCK) {
    const t0 = base / sampleRate;
    const vibDepth = prof.vibrato * Math.max(0, Math.min(1, (t0 - 0.22) / 0.35));
    for (const o of oscBank) {
      const vib = 1 + vibDepth * Math.sin(2 * Math.PI * (5.1 + o.v * 0.23) * t0 + o.v * 1.7);
      const angle = 2 * Math.PI * o.pf * vib / sampleRate;
      o.ca = Math.cos(angle); o.sa = Math.sin(angle);
      let a = o.amp;
      if (plucked) a *= Math.exp(-t0 / Math.max(0.02, o.tau));
      else if (kind === 'brass' && o.pi > 1) a *= 0.28 + 0.42 * Math.min(1, t0 / 0.30);
      else if (synth && o.pi > 2) a *= Math.exp(-t0 * 2.4) * 0.55 + 0.12;
      o.gain = a;
      const norm = Math.hypot(o.sin, o.cos) || 1; o.sin /= norm; o.cos /= norm;
    }
    const end = Math.min(n, base + BLOCK);
    for (let i = base; i < end; i++) {
      const t = i / sampleRate;
      let env;
      if (plucked) env = Math.min(1, t / prof.attack) * (0.25 + 0.75 * Math.exp(-t * (kind === 'pizz' ? 5.5 : 1.15)));
      else {
        const atk = Math.min(1, t / prof.attack);
        env = atk * atk * (3 - 2 * atk);
        if (t > held) env *= Math.exp(-(t - held) / (prof.release * 0.42));
        else env *= 0.92 + 0.08 * Math.sin(t * 2.1);
      }
      if (t > held && plucked) env *= Math.exp(-(t - held) / 0.08);
      let sample = 0;
      for (const o of oscBank) {
        sample += o.gain * o.sin;
        const ns = o.sin * o.ca + o.cos * o.sa;
        o.cos = o.cos * o.ca - o.sin * o.sa;
        o.sin = ns;
      }
      sample /= ampSum * (prof.voices === 1 ? 1 : 1.55);
      const raw = noise();
      lp1 += 0.18 * (raw - lp1); lp2 += 0.035 * (raw - lp2);
      const breath = (lp1 - lp2) * 1.25;
      const noiseEnv = plucked ? Math.exp(-t * 55) : Math.min(1, t / prof.attack) * (t > held ? Math.exp(-(t-held)/0.1) : 1);
      sample += breath * prof.noise * noiseEnv;
      let y = sample * env;
      if (synth) y = Math.tanh(y * (kind === 'synthBass' ? 1.45 : 1.05)) * 0.72;
      out[i] = y;
    }
  }
  // Auf festen Spitzenpegel normalisieren (kein Clipping, klare Toene).
  let peak = 0, rms = 0; for (const v of out) { peak = Math.max(peak, Math.abs(v)); rms += v * v; }
  rms = Math.sqrt(rms / n);
  // Hohe Noten leiser statt schriller (gleiche empfundene Lautstaerke).
  const brightComp = freq <= 660 ? 1 : Math.max(0.52, Math.pow(660 / freq, 0.42));
  if (peak > 0 && rms > 0) { const g = Math.min(0.82 / peak, 0.20 / rms) * brightComp; for (let i = 0; i < n; i++) out[i] *= g; }
  return out;
}

// Orchestraler Menue-Sound (Sound/Map-Runde): spielt das
// Motiv aus MENU_SOUND_SPEC mit gerenderten Instrumenten-
// Samples auf destination (Menue-Mixer/Limiter). volume ist
// der Spitzen-Gain der Sounds-Kategorie (menus: sfxVolume).
// Unbekannte Art -> confirm. Wirft nie, false ohne Context.
const musMenuBufferCache = new WeakMap();
export function playOrchestralMenuSound(ctx, destination, kind, volume = 0.16, opts = {}) {
  const notes = MENU_SOUND_SPEC[kind] || MENU_SOUND_SPEC.confirm;
  if (!ctx || !destination || !(volume > 0)) return false;
  try {
    let cache = musMenuBufferCache.get(ctx);
    if (!cache) { cache = new Map(); musMenuBufferCache.set(ctx, cache); }
    const t0 = ctx.currentTime;
    const shift = Math.round(opts.semitones || 0);
    for (const [baseMidi, delay, dur, instrument, gainFactor] of notes) {
      const midi = baseMidi + shift;
      const key = instrument + '|' + midi + '|' + dur;
      if (!cache.has(key)) {
        if (cache.size > 160) cache.clear();
        const rate = Math.min(24000, ctx.sampleRate || 24000);
        const data = renderInstrumentSample(instrument, noteFreq(midi), dur, rate);
        const buffer = ctx.createBuffer(1, data.length, rate);
        buffer.getChannelData(0).set(data);
        cache.set(key, buffer);
      }
      const src = ctx.createBufferSource();
      src.buffer = cache.get(key);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(
        volume * gainFactor * ((MUSIC_INSTRUMENTS[instrument] || {}).gain ?? 1),
        t0 + delay);
      src.connect(gain); gain.connect(destination);
      src.start(t0 + delay);
    }
    return true;
  } catch { return false; }
}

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
  let verbOut = null, delayOut = null;
  const activeSources = new Set();
  let noiseBuffer = null;
  let timer = null;
  let theme = null;
  let step = 0;
  let nextNoteTime = 0;
  let paused = false; // pause(): Scheduler aus, Thema/Step bleiben (V8.2)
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
        // Keine Transition (Leon): Lautstaerke sofort exakt.
        master.gain.cancelScheduledValues?.(ctx.currentTime);
        master.gain.setValueAtTime(volume, ctx.currentTime);
      }
    }
  }

  function buildEffects() {
    verbSend = null; delaySend = null; verbOut = null; delayOut = null;
    if (typeof ctx.createConvolver === 'function') {
      verbSend = ctx.createGain(); verbSend.gain.value = 0.38;
      const conv = ctx.createConvolver();
      const irLen = Math.floor(ctx.sampleRate * 1.8);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch); let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const raw = Math.random() * 2 - 1;
          lp += 0.20 * (raw - lp); // warmer Hall, keine schrillen Tails
          d[i] = lp * 2.4 * Math.pow(1 - i / irLen, 2.4);
        }
      }
      conv.buffer = ir;
      verbSend.connect(conv); conv.connect(master); verbOut = conv;
    }
    if (typeof ctx.createDelay === 'function') {
      delaySend = ctx.createGain(); delaySend.gain.value = 0.26;
      const delay = ctx.createDelay(1); delay.delayTime.value = 0.28;
      const fb = ctx.createGain(); fb.gain.value = 0.26;
      const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 1650;
      delaySend.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay);
      delay.connect(master); delayOut = delay;
    }
  }
  function registerSource(src, cleanup) {
    activeSources.add(src);
    src.onended = () => { activeSources.delete(src); try { cleanup?.(); } catch {} };
    return src;
  }
  // Harter Wechsel (Leon): keine Transition/Crossfade. Alle
  // geplanten Noten und Hall-/Delay-Tails enden sofort, die
  // neue Musik beginnt im selben Moment.
  function hardCut() {
    if (!ctx) return;
    for (const src of [...activeSources]) {
      try { src.stop(ctx.currentTime); } catch {}
      try { src.disconnect(); } catch {}
    }
    activeSources.clear();
    try { verbOut?.disconnect(); } catch {}
    try { delayOut?.disconnect(); } catch {}
    buildEffects();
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
    // Warmer Gesamtklang: sanfter Tiefpass gegen Schrillheit,
    // kein Ducking und keine Lautstaerke-Transition.
    if (typeof ctx.createBiquadFilter === 'function') {
      const tone = ctx.createBiquadFilter();
      tone.type = 'lowpass'; tone.frequency.value = 6200;
      if (tone.Q) tone.Q.value = 0.4;
      master.connect(tone); out = tone;
    }
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor();
      if (comp.threshold) comp.threshold.value = -14;
      if (comp.ratio) comp.ratio.value = 8;
      if (comp.attack) comp.attack.value = 0.003;
      if (comp.release) comp.release.value = 0.18;
      out.connect(comp);
      out = comp;
    }
    out.connect(ctx.destination);
    padBus = ctx.createGain();
    padBus.gain.value = 1;
    padBus.connect(master);
    buildEffects();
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
      if (!theme || timer === null || paused) return;
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        // Miniplayer/Interruption: Resume versuchen, ohne Thema,
        // Step, Lautstaerke oder Scheduler zu canceln. iOS kann
        // das bis zur naechsten Geste ablehnen; Menus resumen dann.
        try { ctx.resume()?.catch?.(() => {}); } catch {}
      } else if (ctx.state === 'running') {
        if (nextNoteTime < ctx.currentTime) nextNoteTime = ctx.currentTime;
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
      registerSource(osc, () => { osc.disconnect(); node.disconnect(); gain.disconnect(); });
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
    registerSource(osc, () => { osc.disconnect(); gain.disconnect(); });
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
    registerSource(src, () => { src.disconnect(); filter.disconnect(); gain.disconnect(); });
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  // --- Instrumente: gerenderte Samples statt roher Oszillatoren ---
  const sampleCache = new Map();
  function instrumentBuffer(kind, freq, dur) {
    const midi = Math.round(69 + 12 * Math.log2(freq / 440));
    const held = Math.round(Math.max(0.08, Math.min(1.4, dur)) * 10) / 10;
    const key = kind + '|' + midi + '|' + held;
    if (!sampleCache.has(key)) {
      if (sampleCache.size > 420) sampleCache.clear();
      const rate = Math.min(24000, ctx.sampleRate || 24000);
      const data = renderInstrumentSample(kind, noteFreq(midi), held, rate);
      const buffer = ctx.createBuffer(1, data.length, rate);
      buffer.getChannelData(0).set(data);
      sampleCache.set(key, buffer);
    }
    return sampleCache.get(key);
  }
  function playInstrument(kind, freq, time, dur, gainValue, opts = {}) {
    const verb = opts.verb ?? 0.5, delay = opts.delay ?? 0, pan = opts.pan ?? 0;
    const src = ctx.createBufferSource();
    src.buffer = instrumentBuffer(kind, freq, dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue * ((MUSIC_INSTRUMENTS[kind]||{}).gain ?? 1), time);
    let dest = opts.bus || master;
    if (pan && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(p); p.connect(dest);
    } else gain.connect(dest);
    if (verbSend && verb) { const send = ctx.createGain(); send.gain.value = verb; gain.connect(send); send.connect(verbSend); }
    if (delaySend && delay) { const send = ctx.createGain(); send.gain.value = delay; gain.connect(send); send.connect(delaySend); }
    src.connect(gain);
    registerSource(src, () => { src.disconnect(); gain.disconnect(); });
    src.start(time);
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
    registerSource(osc, () => { osc.disconnect(); gain.disconnect(); });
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

  let prewarmTimer = null;
  function prewarmTheme(th) {
    if (typeof setTimeout !== 'function' || !ctx) return;
    const arr = musArrangements[th.production?.family] || musArrangements.pastoral;
    const jobs = new Map();
    const add = (kind, midi, dur) => jobs.set(kind+'|'+midi+'|'+dur, [kind, noteFreq(midi), dur]);
    for (let i = 0; i < th.totalSteps; i++) {
      if (th.lead[i] != null) add(arr.lead, degreeToMidi(th.root+12, th.scale, th.lead[i]), 0.7);
      if (th.bass[i] != null) add(arr.bass, degreeToMidi(th.root, th.scale, th.bass[i]), 0.6);
      if (th.arp[i] != null) add(arr.arp, degreeToMidi(th.root+12, th.scale, th.arp[i]), 0.5);
    }
    const queue = [...jobs.values()];
    if (prewarmTimer !== null) clearTimeout(prewarmTimer);
    const next = () => {
      const job = queue.shift();
      if (!job) { prewarmTimer = null; return; }
      try { instrumentBuffer(job[0], job[1], job[2]); } catch { /* ignore */ }
      prewarmTimer = setTimeout(next, 40);
    };
    prewarmTimer = setTimeout(next, 120);
  }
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
          t, stepDur * 8.6, (soft ? 0.026 : 0.032) * prod.pad * (kind === 'choir' ? 0.8 : 1),
          { pan, verb: prod.verb, bus: padBus });
      });
      // Blech-Akzent alle 4 Takte (nicht im Intro, nicht Lounge).
      if (!soft && !inIntro && bar % 4 === 0 && arr.perc !== 'soft') {
        for (const deg of [0, 4]) {
          // Familie steht in prod (MUSIC_GENRES), Arrangements
          // haben kein family-Feld (Audit: Cyber bekam Brass).
          playInstrument(prod.family === 'cyber' ? 'synthLead' : 'brass',
            noteFreq(degreeToMidi(theme.root + 12, theme.scale, barBass + deg)),
            t, stepDur * 1.6, 0.040 * prod.drive, { pan: deg ? 0.3 : -0.3, verb: prod.verb });
        }
      }
    }
    const leadDeg = theme.lead[stepIndex % theme.lead.length];
    if (leadDeg !== null && leadDeg !== undefined) {
      playInstrument(arr.lead, noteFreq(degreeToMidi(theme.root + 12, theme.scale, leadDeg)),
        t, stepDur * (soft ? 3.2 : 2.6), soft ? 0.12 : 0.15,
        { verb: prod.verb, delay: prod.delay * 0.6 });
      // Harmonie-Stimme eine Terz darunter (Viola/Horn/Klavier links).
      playInstrument(arr.harmony, noteFreq(degreeToMidi(theme.root + 12, theme.scale, leadDeg - 2)),
        t, stepDur * (soft ? 3.2 : 2.6), soft ? 0.020 : 0.030,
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
    const arpAudible = prod.family === 'cyber' || prod.family === 'christmas' || stepIndex % 2 === 0;
    if (arpAudible && arpDeg !== null && arpDeg !== undefined) {
      playInstrument(arr.arp, noteFreq(degreeToMidi(theme.root + 12, theme.scale, arpDeg)),
        t, stepDur * 1.8, soft ? 0.036 : 0.050,
        { pan: stepIndex % 2 ? 0.55 : -0.55, verb: prod.verb, delay: prod.delay, bus: padBus });
      // Gegenlinie: Pizzicato/Harfe eine Oktave tiefer auf geraden Steps.
      if (stepIndex % 2 === 0 && prod.family !== 'cyber') {
        playInstrument(prod.family === 'christmas' ? 'bells' : 'pizz',
          noteFreq(degreeToMidi(theme.root, theme.scale, arpDeg)),
          t, stepDur * 1.2, soft ? 0.024 : 0.035, { pan: -0.25, verb: prod.verb });
      }
    }
    // --- Percussion je Familie ---
    const kickHit = theme.kick[stepIndex % theme.kick.length];
    const hatHit = theme.hat[stepIndex % theme.hat.length];
    const snareHit = theme.snare[stepIndex % theme.snare.length];
    if (arr.perc === 'industrial' || arr.perc === 'electro') {
      if (kickHit) playKick(t, prod.drive);
      if (hatHit) playNoise(t, stepIndex % 8 === 6 ? 0.16 : 0.04,
        (stepIndex % 4 === 2 ? 0.1 : 0.055) * prod.hats, 'highpass', 5200, stepIndex % 2 ? 0.3 : -0.3);
      if (snareHit) {
        playNoise(t, 0.14, 0.26 * prod.drive, 'bandpass', 1750);
        playNoise(t, 0.05, 0.12, 'highpass', 3600);
        playTone(185, t, 0.09, 'triangle', 0.12);
        if (arr.perc === 'industrial') { // Metall-Schlag
          playInstrument('bells', 1244, t, 0.3, 0.05, { pan: 0.35, verb: 0.4 });
          playNoise(t + 0.01, 0.08, 0.09, 'bandpass', 2400, -0.3);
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
        playNoise(t, 0.05, 0.05, 'highpass', 4200, 0.25); // Tamburin
        playTone(220, t, 0.07, 'triangle', 0.05);
      }
      if (hatHit) {
        if (arr.perc === 'sleigh') { // Schellenbaum
          for (let i = 0; i < 3; i++) playNoise(t + i * 0.035, 0.05, 0.035, 'highpass', 6200, i % 2 ? 0.4 : -0.4);
          playInstrument('bells', noteFreq(degreeToMidi(theme.root + 24, theme.scale, barBass + 7)), t, 0.5, 0.025, { pan: 0.3, verb: prod.verb });
        } else if (arr.perc === 'frame') { // Rahmentrommel/Shaker
          playNoise(t, 0.07, 0.05 * prod.hats + 0.015, 'bandpass', 3000, stepIndex % 2 ? 0.3 : -0.3);
          if (stepIndex % 4 === 2) playNoise(t, 0.09, 0.07, 'bandpass', 380, -0.2);
        } else if (arr.perc !== 'soft' || stepIndex % 4 === 2) {
          playNoise(t, 0.05, (soft ? 0.014 : 0.032) * prod.hats + 0.008, 'highpass', 5600, stepIndex % 2 ? 0.3 : -0.3);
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
      if (theme && theme.id === id && timer !== null && !paused) {
        ensureContext();
        return true; // gleiches Thema laeuft schon
      }
      if (theme && theme.id === id && paused) return this.resume();
      if (!ensureContext()) return false;
      // Abgehackt (Leon): alte Musik/Tails sofort aus, neue
      // Musik sofort an ihrem Hauptteil, keine Transition,
      // ohne Master-Dip/Ducking.
      hardCut();
      theme = MUSIC_THEMES[id];
      prewarmTheme(theme);
      step = theme.loopStartStep;
      paused = false;
      nextNoteTime = ctx.currentTime;
      if (timer !== null) clearInterval(timer);
      timer = setInterval(schedulerTick, 25);
      schedulerTick();
      return true;
    },

    // Samples waehrend Countdown vorwaermen, ohne einen Ton
    // zu spielen: Start! kann dann exakt mit Bing einsetzen.
    prepare(themeId) {
      if (!ensureContext()) return false;
      prewarmTheme(MUSIC_THEMES[themeForCourse(themeId)]);
      return true;
    },

    // Pause ohne Positionsverlust (Pause-Menü / Hintergrund-Tab, V8.2):
    // Scheduler stoppt, Thema + Step bleiben; resume() spielt dort weiter.
    pause() {
      if (!theme || paused) return false;
      paused = true;
      if (timer !== null) { clearInterval(timer); timer = null; }
      hardCut(); // Pause schneidet hart, kein Ausklingen
      return true;
    },

    resume() {
      if (!theme || !paused) return false;
      if (!ensureContext()) return false;
      paused = false;
      nextNoteTime = ctx.currentTime;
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
      paused = false;
      hardCut(); // sofort still, auch geplante Noten/Tails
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

    // 'start' | 'round' | 'win'/'victory' | 'lose'/'defeat'.
    // Läuft über denselben Master-Gain (Lautstärke/Mute gelten
    // also auch für Jingles). Match-Ende orchestriert:
    // Victory Blech/Streicher + Pauken + Glocken-Arpeggio +
    // Chor-Schlussakkord, Defeat Streicher/Cello/Chor +
    // dumpfe Glocke, kein Blech.
    jingle(name) {
      const notes = MUSIC_JINGLES[name];
      if (!notes) return false;
      if (!ensureContext()) return false;
      // Doppel-Aufruf im selben Moment (z. B. roundWin + matchWin oder
      // Doppel-Tap auf Start) spielt das Jingle nur einmal.
      // Aliase teilen sich die Sperre (win=victory,
      // lose=defeat): sonst spielte dasselbe Jingle doppelt,
      // wenn beide Namen kurz nacheinander gerufen werden.
      const jingleKey = name === 'win' || name === 'victory'
        ? 'victory' : name === 'lose' || name === 'defeat'
        ? 'defeat' : name;
      if (ctx.currentTime - (lastJingleAt[jingleKey] ?? -10) < 0.35) return true;
      lastJingleAt[jingleKey] = ctx.currentTime;
      const victory = name === 'win' || name === 'victory';
      const defeat = name === 'lose' || name === 'defeat';
      const eighth = 60 / (defeat ? 96 : 140) / 2;
      let t = ctx.currentTime + 0.03;
      const tStart = t;
      for (const [midi, len] of notes) {
        if (defeat) {
          playInstrument('strings', noteFreq(midi), t, eighth * len * 2.2, 0.11, { verb: 0.85 });
          playInstrument('cello', noteFreq(midi - 12), t, eighth * len * 2.2, 0.10, { verb: 0.7 });
        } else {
          playInstrument('brass', noteFreq(midi), t, eighth * len * 1.9, 0.10, { verb: 0.6, delay: 0.2 });
          playInstrument('strings', noteFreq(midi - 12), t, eighth * len * 1.9, 0.07, { verb: 0.6 });
        }
        t += eighth * len;
      }
      if (victory) {
        playTimpani(tStart, 0.34, 65);
        const lastNoteAt = t - eighth * notes[notes.length - 1][1];
        playTimpani(lastNoteAt, 0.4, 65);
        // Chor-Schlussakkord C-Dur + Glocken-Arpeggio darueber.
        for (const midi of [60, 64, 67, 72])
          playInstrument('choir', noteFreq(midi), lastNoteAt,
            eighth * 6, 0.055, { verb: 0.85 });
        [84, 88, 91, 96].forEach((midi, i) =>
          playInstrument('bells', noteFreq(midi),
            lastNoteAt + i * eighth * 0.5, 0.9, 0.06,
            { pan: i % 2 ? 0.5 : -0.5, verb: 0.8 }));
      } else if (defeat) {
        const lastNoteAt = t - eighth * notes[notes.length - 1][1];
        playTimpani(tStart, 0.16, 55);
        // Dumpfe Glocke + Chor-Mollakkord am Schluss.
        playInstrument('bells', noteFreq(45), lastNoteAt, 1.8, 0.10, { verb: 0.9 });
        for (const midi of [57, 60, 64])
          playInstrument('choir', noteFreq(midi), lastNoteAt,
            eighth * 6, 0.05, { verb: 0.9 });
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
        // Glocken-Sample statt Sinus-Shimmer (Sound/Map-Runde).
        playInstrument('bells',
          noteFreq(72 + [0, 4, 7, 12, 16, 19, 24, 28][i % 8]),
          t - eighth * 2 + i * eighth * 0.5, 0.7, 0.045,
          { pan: i % 2 ? 0.6 : -0.6, verb: 0.9 });
      }
      if (def.shimmer >= 5) playTimpani(ctx.currentTime + 0.02, 0.3, 65); // Fanfaren-Pauke
      return true;
    },

    current: () => (theme ? theme.id : null),
    volume: () => volume,
    isMuted: () => muted
  };
}

// ---------------------------------------------------------------------------
// SFX-Mischung (Audit P1, online-125): Limiter + Queue-Planung mit
// Dedup/Prioritaet als Lautstaerke + fehlende Sounds + Glocke an
// soundVolume. Reine Planung (planSfxQueue) ist in Node testbar,
// createSfxMixer baut die WebAudio-Kette Eingangs-Gain -> Limiter
// (DynamicsCompressor als Brickwall) -> Ausgang. Alle Spiel-Sounds
// sollen ueber mixer.input() laufen statt direkt auf destination,
// sonst clippt ein 4P-Burst aus bis zu 32 Queue-Sounds pro Frame.
// ---------------------------------------------------------------------------

export const SFX_LIMITER_SPEC = Object.freeze({
  threshold: -12, knee: 6, ratio: 20, attack: 0.002, release: 0.12,
  maxVoices: 8, baseGain: 0.235,
});

// Arten, die NIE als generischer Ton spielen duerfen: 'charge'
// hat seinen eigenen Charge-Fire-Sound; der Queue-Eintrag ergab
// frueher einen falschen 400->600-Hz-Beep obendrauf (Audit §3).
export const SFX_DROPPED_KINDS = Object.freeze(['charge']);

// Fehlende Sounds trotz Animation (Audit §3): Schild-Halten/
// Schrumpfen, Grab-Halten/Struggle, Richtungs-Wuerfe statt einem
// 'throw' fuer alle, Hurt je Trefferzone, Leiter-Rutschen,
// Ball-Rollen am Boden. Format wie MOVE_SOUND_SPEC in basic.js:
// [vonHz, bisHz, Sekunden, Wellenform?]. Integrator: in
// MOVE_SOUND_SPEC mergen ODER mixer.playExtra(kind, gain) rufen
// und die Ausloeser in basic.js verdrahten (siehe Bericht).
export const SFX_EXTRA_SPEC = Object.freeze({
  shieldhold:   [620, 540, 0.18, 'sine'],     // Schild gehalten, leises Summen
  shieldshrink: [900, 420, 0.22, 'triangle'], // Schild wird kleiner (Hit/Halten)
  grabhold:     [220, 180, 0.16, 'triangle'], // Gegner gehalten, Griff spannt
  grabstruggle: [340, 520, 0.14, 'triangle'], // Gehaltener strampelt sich frei
  throwforward: [420, 900, 0.16, 'sine'],
  throwback:    [520, 260, 0.16, 'sine'],
  throwup:      [380, 1180, 0.20, 'sine'],
  throwdown:    [760, 140, 0.20, 'triangle'],
  hurthead:     [980, 520, 0.12, 'triangle'], // heller Treffer oben
  hurtbody:     [420, 190, 0.14, 'triangle'], // dumpfer Koerpertreffer
  hurtlegs:     [300, 150, 0.12, 'sine'],     // tiefer Beintreffer
  ladderslide:  [1100, 500, 0.24, 'sine'],    // Leiter runterrutschen
  ballroll:     [240, 190, 0.18, 'sine'],     // Ball rollt am Boden
});

// Sound-Hierarchie (Sakurai): KO > Hit > Special > Explosion >
// Dodge/Grab > Whiff > Jump/Bewegung. EINE Quelle fuer beide
// Seiten (Maps/Sound-Runde): basic.js verdraengt damit in der
// vollen Queue, planSfxQueue plant damit Gain/Stimmen. Vorher
// hatten beide eigene Regex-Kopien, die bei 21 Arten
// auseinanderliefen (Grab/Wurf 2 vs 3, Hurt 2 vs 6, Leiter
// 2 vs 1) - ein Sound konnte verdraengt werden wie ein Whiff,
// aber geplant wie ein Dodge. basic.js importiert diese
// Funktion als soundPriorityFor, keine zweite Kopie mehr.
export function sfxPriorityFor(kind) {
  const k = String(kind || '');
  if (/ko|bell|coffin|death/.test(k)) return 7;
  // whipcrack = Grab-Treffer (Peitsche trifft), kein Whiff.
  // shieldbreak/canstun (online-136): Schildbruch ist das
  // Free-Hit-Fenster, Dosen-Stun ein Treffer - beide liefen
  // ueber die shield-/Default-Regex auf Dodge-/Whiff-Stufe
  // und wurden in voller Queue verdraengt.
  // Slam/Finisher/Headbonk/Bump/Cankick sind Treffer, keine
  // Whiffs (naechste Runde online-136: upswingslam/
  // upwhirlfinisher fielen auf Default 2 und wurden in
  // voller Queue von Dodge-Sounds verdraengt).
  // online-137: projectilewall (Projektil schlaegt an die
  // Wand, wie wallbump/blockbump) und spikebounce (Spike-
  // Aufprall mit Bounce) waren Whiff-Stufe 2.
  // online-164: throwdown (Bodenschlag, wie
  // airthrowdownslam) und shieldblock (Treffer aufs
  // Schild, wie parry) waren Grab-/Schild-Stufe 3 und
  // wurden in voller Queue von Dodge-Sounds verdraengt.
  // Dynamische Arten (throw+Dir, Ternar-Sounds) hatte das
  // Regex-Audit aus online-137 uebersehen.
  if (/hit|smash|drill|parry|pummel|thud|tank|hurt|whipcrack|shieldbreak|shieldblock|throwdown|stun|slam|finisher|headbonk|bump|cankick|projectilewall|spikebounce/.test(k)) return 6;
  if (/missile|charge|screw|football|special|rocket|ballcancel|ballinert|flameflight/.test(k)) return 5;
  if (/bomb|explos|blast/.test(k)) return 4;
  // Bewegung ist die leiseste Stufe, nicht Whiff: Ducken,
  // Wand-Rutschen, Sprint-Toggle, Fastfall, Kante, Paper-
  // Turn, Ball-Rollen (roll-Regex unten gab ballroll sonst
  // Dodge-Stufe 3, ledgeroll bleibt Dodge-Familie).
  if (/duck|wallslide|sprint|fastfall|dropthrough|ledge|paperturn|ballroll/.test(k) &&
      k !== 'ledgeroll') return 1;
  // Belohnung (online-136): Coin/Sprite/Truhe ueber Whiff,
  // sonst verdraengt ein Angriffs-Whoosh das Sprite-Signal.
  // lasso = Grab-Familie (edgelasso war Whiff-Stufe).
  // Belohnung/Signal ebenfalls ueber Whiff: Einstecken,
  // Item-Fangen/-Flug, Dose/Trinken, Respawn(-Tick), Portal,
  // Gegner besiegt - sonst schluckt ein Whoosh das Signal.
  // canexpire (online-137): Dosen-Verfall ist ein Signal
  // wie chestempty, kein Whiff (Default 2).
  // Letzte Runde online-164: canland fiel ueber die
  // land-Regex auf Bewegungs-Stufe 1 (Dosen-Signal wie
  // canexpire), enemyattack/enemyghost/enemyflap sind
  // Angriffs-Telegraphen und lagen auf Whiff-Stufe 2.
  if (/dodge|shield|roll|spot|grab|throw|lasso|coin|sprite|chest|pocket|item|dose|drink|respawn|portal|canexpire|canland|enemyattack|enemyghost|enemyflap|^enemy$/.test(k)) return 3;
  if (/whiff|swoosh|swing|spin/.test(k)) return 2;
  // triple = Triple-Jump, gehoert in die Jump-Stufe (war 2).
  if (/jump|triple|land|step|run|ladder/.test(k)) return 1;
  return 2;
}


function musClamp01(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0, n));
}

// Glocke (Sarg) an der Sounds-Lautstaerke: frueher fixer Gain
// 0.5, bei Slider 10 % trotzdem voll laut (Audit §3).
export function bellGainFor(soundVolume) {
  return musClamp01(soundVolume, 0.7) * 0.5;
}

// Queue eines Frames -> Spielplan [{kind, count, priority, gain}].
// - Dedup: gleiche Art im selben Frame spielt EINMAL, count
//   hebt den Gain nur leicht (max 1,3x, nie ueber eine
//   wichtigere Art) statt linear zu clippen (4x Schritt =
//   1 Schritt, kein Maschinengewehr).
// - Prioritaet wirkt als Lautstaerke UND Reihenfolge: wichtige
//   Sounds lauter und zuerst, ueber maxVoices fallen die
//   unwichtigsten weg (Schritte zuerst).
// - Normalisierung: ueberschreitet die Gain-Summe 0,85 *
//   soundVolume, werden alle Stimmen proportional gesenkt
//   (Prioritaets-Verhaeltnisse bleiben), der Limiter faengt
//   nur noch Spitzen statt Dauer-Clipping.
// - 'charge' wird verworfen (eigener Fire-Sound, kein Beep).
export function planSfxQueue(queue, options = {}) {
  const soundVolume = musClamp01(options.soundVolume, 0.7);
  const maxVoicesRaw = Math.floor(
    options.maxVoices ?? SFX_LIMITER_SPEC.maxVoices);
  const maxVoices = Number.isFinite(maxVoicesRaw)
    ? Math.max(1, maxVoicesRaw) : SFX_LIMITER_SPEC.maxVoices;
  if (!Array.isArray(queue) || soundVolume === 0) return [];
  const byKind = new Map();
  queue.forEach((kind, i) => {
    const k = String(kind || '');
    if (!k || SFX_DROPPED_KINDS.includes(k)) return;
    const entry = byKind.get(k);
    if (entry) entry.count++;
    else byKind.set(k, { kind: k, count: 1, first: i,
      priority: sfxPriorityFor(k) });
  });
  const voices = [...byKind.values()]
    .sort((a, b) => b.priority - a.priority || a.first - b.first)
    .slice(0, maxVoices);
  const planned = voices.map(v => ({
    kind: v.kind, count: v.count, priority: v.priority,
    // Prioritaet 2 (Whiff) trifft den bisherigen Pegel
    // soundVolume*0.20, KO/Hit darueber, Schritte darunter.
    gain: soundVolume * SFX_LIMITER_SPEC.baseGain *
      (0.7 + 0.075 * v.priority) *
      Math.min(1.3, 1 + 0.15 * (Math.sqrt(v.count) - 1)),
  }));
  const sum = planned.reduce((a, v) => a + v.gain, 0);
  const cap = soundVolume * 0.85;
  if (sum > cap) for (const v of planned) v.gain *= cap / sum;
  return planned;
}

// WebAudio-Mixer: ein Eingang fuer alle Spiel-Sounds, dahinter
// der Limiter. Kontext entsteht lazy (User-Geste) oder wird
// uebergeben (basic.js kann seinen bellCtx teilen, dann gibt es
// einen Master statt drei Kontexte nebeneinander).
// createSfxMixer({audioContext?, audioContextFactory?})
//   -> {ensure(), input(), context(), playBell(soundVolume),
//       playExtra(kind, gain), playPlan(plan, playFn)}
export function createSfxMixer(options = {}) {
  let ctx = options.audioContext || null;
  let input = null;
  let limiter = null;

  function ensure() {
    if (!ctx) {
      try {
        if (typeof options.audioContextFactory === 'function')
          ctx = options.audioContextFactory();
        else if (typeof window !== 'undefined') {
          const Ctor = window.AudioContext || window.webkitAudioContext;
          if (Ctor) ctx = new Ctor();
        }
      } catch { ctx = null; }
      if (!ctx) return false;
    }
    if ((ctx.state === 'suspended' || ctx.state === 'interrupted') &&
        typeof ctx.resume === 'function')
      ctx.resume()?.catch?.(() => {});
    if (!input) {
      input = ctx.createGain();
      input.gain.value = 1;
      if (typeof ctx.createDynamicsCompressor === 'function') {
        limiter = ctx.createDynamicsCompressor();
        for (const key of ['threshold', 'knee', 'ratio', 'attack', 'release'])
          if (limiter[key]) limiter[key].value = SFX_LIMITER_SPEC[key];
        input.connect(limiter);
        limiter.connect(ctx.destination);
      } else {
        input.connect(ctx.destination);
      }
    }
    return true;
  }

  const api = {
    ensure,
    context: () => ctx,
    // Zielknoten fuer alle SFX-Quellen (statt ctx.destination).
    input: () => (ensure() ? input : null),
    limiter: () => limiter,

    // Dumpfer Glockenturm beim Sarg, Pegel exakt soundVolume*0.5.
    playBell(soundVolume) {
      if (!ensure() || bellGainFor(soundVolume) === 0) return false;
      try {
        const t0 = ctx.currentTime;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(bellGainFor(soundVolume), t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.6);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 900;
        gain.connect(filter); filter.connect(input);
        for (const [freq, amp] of [[164.8, 1], [329.6, 0.45], [494, 0.18]]) {
          const osc = ctx.createOscillator();
          osc.type = 'sine'; osc.frequency.value = freq;
          const og = ctx.createGain(); og.gain.value = amp;
          osc.connect(og); og.connect(gain);
          osc.start(t0); osc.stop(t0 + 1.7);
        }
        return true;
      } catch { return false; }
    },

    // Eine Art aus SFX_EXTRA_SPEC mit Plan-Gain spielen.
    playExtra(kind, gainValue) {
      const spec = SFX_EXTRA_SPEC[kind];
      if (!spec || !ensure()) return false;
      try {
        const t0 = ctx.currentTime;
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = spec[3] || 'sine';
        osc.frequency.setValueAtTime(spec[0], t0);
        osc.frequency.exponentialRampToValueAtTime(spec[1], t0 + spec[2]);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(
          Math.max(0.0002, gainValue ?? 0.14), t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + spec[2]);
        osc.connect(g); g.connect(input);
        osc.start(t0); osc.stop(t0 + spec[2] + 0.02);
        return true;
      } catch { return false; }
    },

    // Geplante Queue abspielen: playFn(kind, gain, input) fuer
    // Arten, die der Aufrufer selbst synthetisiert (basic.js
    // playMoveSound); ohne playFn nur SFX_EXTRA_SPEC-Arten.
    playPlan(plan, playFn) {
      if (!Array.isArray(plan) || !plan.length || !ensure()) return 0;
      let played = 0;
      for (const voice of plan) {
        if (typeof playFn === 'function') {
          playFn(voice.kind, voice.gain, input);
          played++;
        } else if (api.playExtra(voice.kind, voice.gain)) played++;
      }
      return played;
    },
  };
  return api;
}
