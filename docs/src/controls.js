// Input shell: floating touch pad, Nintendo-layout touch buttons with real
// multi-touch, gamepad support, and user-editable layout + mapping
// (persisted in localStorage). Gameplay actions: jump, run, action, item,
// push (Schubsen/Schild), pound (Stampfattacke, own mappable action),
// sneak (via pad down), left/right/up/down (pad/d-pad/stick).
// V7: PUSH touch button + gamepad ZL/ZR, controller auto-hide for touch.
// V8.2: seamless touch <-> gamepad hot-swap (connect/disconnect/activity,
// polling fallback, stable P1/P2 slots, no stuck/double inputs) and a
// mapping-capture API for controller-driven editor navigation. The rules
// are documented at the input device manager inside createControls.
// V9: mapping editor is a clear table (Aktion | Touch | Controller |
// Tastatur, each cell Belegung + Mehrfach-Kästchen + rotes ✕). The
// touch mapping can only be changed by touch/pointer: gamepad and
// keyboard navigation are locked out of the touch column (marked
// .mapping-locked / data-locked-for), while pad + key mapping stay
// fully operable via controller. See mappingEditableVia().
// V8.2 multibind: with an action's "Mehrfach" checkbox on, that action may
// be stacked onto an input that already carries other actions, one action
// at a time, up to every action on a single input; runtime then fires all
// of them together (one edge per action, pause once per press).
// V11: lookLeft/lookRight ("Nach links/rechts schauen") are regular
// mappable actions, and the mapping + device assignment are PER PLAYER
// (P1-P4, settings.players[0..3]). A device ('touch', 'keyboard-left',
// 'keyboard-right', 'gamepad-0'..'gamepad-3') drives exactly one player;
// assigning it elsewhere steals it from the previous owner. Defaults keep
// the old seamless behaviour: P1 = touch + keyboard-left + gamepad-0,
// P2 = keyboard-right + gamepad-1, P3 = gamepad-2, P4 = gamepad-3.
// Legacy settings.touchMap/padMap/keyMap/allowMulti stay as live aliases
// of players[0] (main.js + old tests), and a pre-V11 single mapping
// migrates to P1.
// V11 Teil E (Switch standard): fresh installs / new players / editor
// reset get Leon's Nintendo-Switch mapping (see DEFAULT_PAD_MAP below):
// B jump (unten, Index 0 — Leon correction in Teil G), Y run+item
// stacked, X action, ZL pound, ZR push, Plus pause, combo Y+B+R =
// longJump, right stick = look in 4 directions (dominant
// axis only, no diagonal mixing). Per-player stick deadzones (0-0.4,
// default 0.15, left/right separate) + centre calibration offsets live
// in players[i].sticks and are applied to movement, look, activity
// detection and the input visualisation (getInputVizState).
// MIGRATION (settings version 4): a saved pre-Teil-E mapping (version
// <= 3) is preserved exactly as saved — missing keys are filled from
// the OLD (V11 Teil B) defaults, never from the Switch defaults, so
// longJump/lookUp/lookDown/right-stick-look stay unbound for existing
// saves until the player binds them or uses "Belegung zurücksetzen".
// Only fresh installs, newly added players and the editor reset get
// the Switch standard. Deadzone/calibration are new settings and start
// at 0.15 / zero offset for everyone.
// V11 Teil G (controller types): Switch / Xbox / PlayStation / generic
// share Leon's movement mapping at the corresponding physical buttons
// (see CONTROLLER_TYPES + defaultPadMapFor). Per player the type is
// 'auto' (detected from the gamepad id) or a manual type, persisted in
// players[i].controllerType (+ detectedControllerType = last recognised
// pad). Switching the type remaps the pad ONLY while the player's padMap
// is still an untouched default preset; a customised map is never
// overwritten (applyControllerPreset forces a preset explicitly).
// Auto with no/unknown pad falls back to the Switch standard, so legacy
// behaviour and labels stay unchanged for unrecognised pads; the manual
// 'generic' type shows positional button names instead. Jump is the
// bottom face button (Index 0) on every type: Switch B / Xbox A /
// PS Kreuz, combo sprint+jump+bumper = 2+0+5. Menu confirm/back:
// Switch A (1) / B (0), Xbox A (0) / B (1), PS Kreuz (0) / Kreis (1).
// A saved untouched Teil-E default (jump on A/1, combo 2+1+5) migrates
// to the corrected B-jump preset on load; customised maps stay exact.
// V15 Touch-Pad (Leon, Orientierung CoD Mobile – nur Prinzipien, keine
// Assets): links schwebender Joystick (Deadzone, voller Ausschlag =
// Sprint), rechts wenige grosse Buttons (Angriff gross, Sprung, Spezial,
// Weitsprung; Item/Map/Pause/Blick/Sprint klein am Rand). Gesten sind
// echte, pro Spieler belegbare Pseudo-Inputs im touchMap (SWIPE_UP /
// SWIPE_DOWN / SWIPE_SIDE / DOUBLE_TAP, im Editor per Touch-Chip
// zuweisbar und per ✕ loeschbar): Wisch hoch = Sprung (aus Ducken =
// Backflip-/Long-Jump-Kontext des Spiels), Wisch runter = Ducken am
// Boden / Ground Pound in der Luft (Kontext via getTouchContext aus
// main.js, ohne Kontext entscheidet das Spiel), Wisch seitlich =
// Weitsprung in Wischrichtung, Doppeltipp = Spezial (kein Delay fuer
// den Einzeltipp: die Geste feuert zusaetzlich beim zweiten Tippen),
// Halten = Charge/Schild (Angriff), Gleiten/Schwimmen (Sprung),
// Charge (Spezial). Wisch auf dem Angriff-Button zielt den
// Richtungsangriff (Blick hoch/runter/links/rechts, Loslassen schlaegt).
// Langsam Pad hoch/runter halten bleibt Klettern/Ducken – nur der
// schnelle Wisch (Flick) loest die Geste aus. Controller-Regeln
// unveraendert: Switch Jump = B, linker Stick runter duckt/poundet
// NICHT am Controller (nur Touch-Pad/Geste ducken).
import { currentPlatform } from './platform.js';
import { blankInput } from './game.js';

// V13.2 Kern-Buttons (menschliche Haende): Sprung, Sprint/Item,
// Spezial, Angriff/Schild, Stampf, Weitsprung - Richtungen ueber
// Stick/Pad, Halten/Loslassen/Charge statt Zusatz-Knopf-Kombos.
// V69 (Leon): nur 5 Sekunden Zeit, eine Taste zu druecken,
// sonst bricht die Belegung automatisch ab.
export const MAPPING_CAPTURE_TIMEOUT_MS = 5000;
export const CORE_BUTTONS = ['jump', 'run', 'action', 'push', 'shield', 'pound', 'longJump']; // V17 Schild getrennt von Sprung/Angriff
export const ACTIONS = [
  { id: 'jump', name: 'Springen' },
  { id: 'run', name: 'Rennen' },
  { id: 'action', name: 'Heavy Attack' },
  { id: 'item', name: 'Item benutzen' },
  { id: 'push', name: 'Schnellangriff (Quick)' },
  { id: 'shield', name: 'Schild/Ausweichen' },
  { id: 'pound', name: 'Stampfattacke' },
  { id: 'longJump', name: 'Weitsprung' },
  { id: 'lookLeft', name: 'Nach links schauen' },
  { id: 'lookRight', name: 'Nach rechts schauen' },
  { id: 'lookUp', name: 'Nach oben schauen' },
  { id: 'lookDown', name: 'Nach unten schauen' },
  { id: 'pushToTalk', name: 'Push-to-Talk (Voice)' },
  { id: 'mapPreview', name: 'Map Preview' },
  { id: 'pause', name: 'Pause' }
];
// Physical touch buttons. The ids are the stable mapping/layout keys
// (old saves + editor keep working); V15 only re-skins/re-positions
// them CoD-style: PUSH = Angriff (gross, unten rechts), A = Sprung,
// Y = Spezial, X = Weitsprung, B = Sprint (klein, Sprint geht auch
// ueber vollen Pad-Ausschlag), ITEM/MAP/PAUSE/LOOK_L/LOOK_R klein am
// Rand. Alle bleiben im Layout-Editor verschiebbar/skalierbar und im
// Mapping-Editor frei belegbar/loeschbar.
export const TOUCH_BUTTONS = ['A', 'B', 'X', 'Y', 'PUSH', 'SHIELD', 'ITEM', 'PAUSE', 'LOOK_L', 'LOOK_R', 'MAP'];
// V15 Gesten-Pseudo-Inputs (touchMap-Schluessel wie PAD_DOWN). Default:
// Wisch hoch = Sprung, Wisch runter = Ducken/Ground Pound (Kontext),
// Wisch seitlich = Weitsprung, Doppeltipp = Spezial (Aktion). Die
// Doppelbelegung zu den Buttons ist per Mehrfach-Haekchen erlaubt
// (DEFAULT_ALLOW_MULTI.touch), loeschen/umbelegen geht wie sonst auch.
export const TOUCH_GESTURES = ['SWIPE_UP', 'SWIPE_DOWN', 'SWIPE_SIDE', 'DOUBLE_TAP'];
export const TOUCH_GESTURE_LABELS = {
  SWIPE_UP: 'Wisch ↑', SWIPE_DOWN: 'Wisch ↓',
  SWIPE_SIDE: 'Wisch ↔', DOUBLE_TAP: 'Doppeltipp'
};
// Anzeige-Rollen der Buttons (Icon + Klartext statt nur Buchstaben).
// Das Label folgt der tatsaechlich gebundenen Aktion (applyLayout);
// diese Tabelle ist die Standard-Rolle je Button-id.
export const TOUCH_BUTTON_ROLES = {
  PUSH: { icon: '⚔', label: 'Quick', hint: 'Richtung: vorne/hinten/oben/unten' },
  SHIELD: { icon: '🛡', label: 'Schild', hint: 'Luft: Ausweichen' },
  A: { icon: '⤴', label: 'Sprung', hint: 'Halten: Gleiten' },
  Y: { icon: '✦', label: 'Heavy', hint: 'Richtung: oben/unten/Seite' },
  X: { icon: '➶', label: 'Weitsprung', hint: '' },
  B: { icon: '»', label: 'Sprint', hint: '' },
  ITEM: { icon: '🎒', label: 'Item', hint: '' },
  MAP: { icon: '🗺', label: 'Map', hint: '' },
  PAUSE: { icon: '❚❚', label: 'Pause', hint: '' },
  LOOK_L: { icon: '◀◀', label: 'Blick', hint: '' },
  LOOK_R: { icon: '▶▶', label: 'Blick', hint: '' }
};
// Klartext + Icon je Aktion (Button-Beschriftung folgt der Belegung).
export const TOUCH_ACTION_LABELS = {
  jump: { icon: '⤴', label: 'Sprung' }, run: { icon: '»', label: 'Sprint' },
  action: { icon: '✦', label: 'Heavy' }, item: { icon: '🎒', label: 'Item' },
  push: { icon: '⚔', label: 'Quick' }, shield: { icon: '🛡', label: 'Schild' }, pound: { icon: '⬇', label: 'Stampf' },
  longJump: { icon: '➶', label: 'Weitsprung' }, sneak: { icon: '▼', label: 'Ducken' },
  left: { icon: '◀', label: 'Links' }, right: { icon: '▶', label: 'Rechts' },
  lookLeft: { icon: '◀◀', label: 'Blick' }, lookRight: { icon: '▶▶', label: 'Blick' },
  lookUp: { icon: '▲', label: 'Blick ↑' }, lookDown: { icon: '▼', label: 'Blick ↓' },
  mapPreview: { icon: '🗺', label: 'Map' }, pause: { icon: '❚❚', label: 'Pause' },
  pushToTalk: { icon: '🎙', label: 'Voice' }
};
// Gesten-Schwellen (Test-Hooks unten): ein Wisch ist ein schneller
// Flick – Strecke + Dominanz + Tempo. Langsames Schieben (Klettern,
// Ducken halten, Laufen) loest bewusst KEINE Geste aus.
export const TOUCH_GESTURE_TUNING = {
  swipeMinPx: 40,        // Mindeststrecke eines Wischs
  swipeFlickPx: 26,      // kuerzere Strecke reicht bei hohem Tempo
  swipeFlickVelocity: 0.55, // px/ms fuer den kurzen Flick
  swipeMaxMs: 420,       // laenger = Schieben, kein Wisch
  swipeMinVelocity: 0.3, // px/ms: langsames Schieben ist kein Flick
  dominance: 1.3,        // Hauptachse muss so viel staerker sein
  doubleTapMs: 340,      // Abstand zweier Tipps
  doubleTapMaxPx: 76,    // max. Abstand der Tipp-Positionen
  tapMaxMs: 260,         // laenger gehalten = kein Tipp
  tapMaxPx: 18           // weiter bewegt = kein Tipp
};
// Reine Gesten-Erkennung (headless testbar): dx/dy = Strecke seit
// Touch-Start (bzw. seit Rearm), dtMs = Dauer, velocity = px/ms des
// letzten Bewegungsfensters. Rueckgabe 'SWIPE_UP'|'SWIPE_DOWN'|
// 'SWIPE_SIDE'|null plus Richtung bei seitlich.
export function classifyTouchGesture({ dx = 0, dy = 0, dtMs = 0, velocity = 0 } = {},
  tuning = TOUCH_GESTURE_TUNING) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const dist = Math.max(ax, ay);
  if (dtMs > tuning.swipeMaxMs) return null;
  const fastEnough = velocity >= tuning.swipeMinVelocity &&
    (dist >= tuning.swipeMinPx ||
     (dist >= tuning.swipeFlickPx && velocity >= tuning.swipeFlickVelocity));
  if (!fastEnough) return null;
  if (ay >= ax * tuning.dominance) {
    return { gesture: dy < 0 ? 'SWIPE_UP' : 'SWIPE_DOWN', dir: 0 };
  }
  if (ax >= ay * tuning.dominance) {
    return { gesture: 'SWIPE_SIDE', dir: dx < 0 ? -1 : 1 };
  }
  return null; // diagonal ohne klare Hauptachse: kein Wisch
}
// Doppeltipp? prev = letzter abgeschlossener Tipp {x,y,t}, now = neuer
// Touch-Start {x,y,t}. Gefeuert wird beim zweiten Aufsetzen (kein
// Warten, Einzeltipp/Button bleibt ohne Delay).
export function isDoubleTap(prev, now, tuning = TOUCH_GESTURE_TUNING) {
  if (!prev || !now) return false;
  const dt = now.t - prev.t;
  return dt >= 0 && dt <= tuning.doubleTapMs &&
    Math.hypot(now.x - prev.x, now.y - prev.y) <= tuning.doubleTapMaxPx;
}
// Kontext-Aufloesung der gebundenen Gesten-Aktionen: SWIPE_DOWN traegt
// standardmaessig Ducken + Stampf; am Boden/an Ranke/im Wasser zaehlt
// nur Ducken, in der Luft nur Stampf (Eduard wuerde sonst am Boden
// per Duck-Wisch pumpen). Ohne Kontext (null) bleiben beide – das
// Spiel entscheidet dann selbst (Stampf nur in der Luft). Andere
// Belegungen (eigene Aktionen auf der Geste) feuern unveraendert.
export function resolveGestureActions(boundActions, gesture, context) {
  const bound = [...new Set(boundActions || [])];
  if (gesture !== 'SWIPE_DOWN' || !context) return bound;
  const groundedLike = !!(context.grounded || context.climbing || context.inWater);
  if (groundedLike && bound.includes('sneak') && bound.includes('pound')) {
    return bound.filter(a => a !== 'pound');
  }
  if (!groundedLike && bound.includes('sneak') && bound.includes('pound')) {
    return bound.filter(a => a !== 'sneak');
  }
  return bound;
}
// V12.1 "2P Touch gegenüber": screen split horizontally, top half
// rotated 180° for the player sitting opposite. Pure helpers (tests):
// which half a client Y belongs to, delta in the rotated player's
// own orientation, and client point -> local % inside the top half.
export function faceToFaceZone(clientY, rect) {
  return clientY < rect.top + rect.height / 2 ? 'p2' : 'p1';
}
export function rotatedDelta(dx, dy) { return { x: -dx, y: -dy }; }
export function faceLocalPercent(clientX, clientY, rect) {
  return {
    x: ((rect.right - clientX) / rect.width) * 100,
    y: (((rect.top + rect.height / 2) - clientY) / (rect.height / 2)) * 100
  };
}
// PAD_DOWN/PAD_UP are pseudo-inputs: pushing the floating pad down/up.
// Pound ships bound to pad-down (the old hidden trigger, now explicit and
// deletable in the mapping editor).
export const DEFAULT_TOUCH_MAP = { A: 'jump', B: 'run', X: 'longJump', Y: 'action', PUSH: 'push', SHIELD: 'shield', ITEM: 'item', PAUSE: 'pause', LOOK_L: 'lookLeft', LOOK_R: 'lookRight', MAP: 'mapPreview', SWIPE_UP: 'jump', SWIPE_DOWN: ['sneak', 'pound'], SWIPE_SIDE: 'longJump', DOUBLE_TAP: 'action' }; // V13.2: X=Weitsprung (1 Knopf), ITEM bleibt Item; V15: Gesten (Wisch/Doppeltipp)
// Gamepad standard-mapping indices (Nintendo Switch layout):
// 0=B (unten), 1=A (rechts), 2=Y (links), 3=X (oben), 4=L, 5=R, 6=ZL,
// 7=ZR, 8=Minus, 9=Plus, 10=Stick L, 11=Stick R, 12-15=Kreuz.
// Axes 0/1 = left stick, 2/3 = right stick.
// Switch standard (fresh/reset; Teil G correction: jump = B unten):
// B jump (0), Y run+item stacked (Mehrfach pre-ticked for both),
// X action, ZL pound, ZR push, Plus pause, combo Y+B+R (2+0+5)
// longJump, right stick look in 4 directions. A/L/R/Minus/stick-clicks
// stay unbound in game (A = menu confirm, B/Minus = menu back, L/R =
// editor focus jump, R is the combo's third button); the d-pad still
// moves (hard-wired). Xbox/PS presets use the same indices.
// Pseudo-inputs: stickDown/stickUp (left stick, custom binds only now),
// rstickLeft/rstickRight/rstickUp/rstickDown (right stick; only the
// dominant direction is ever active, see dominantLookDirection).
export const DEFAULT_PAD_MAP = {
  0: 'jump', 1: 'shield', 2: ['run', 'item'], 3: 'action', 4: 'pushToTalk',
  5: 'longJump', // V13.2: Weitsprung ein Knopf (R/RB/R1), Kombo bleibt
  6: 'pound', 7: 'push', 8: 'mapPreview', 9: 'pause',
  'combo:2+0+5': 'longJump',
  rstickLeft: 'lookLeft', rstickRight: 'lookRight',
  rstickUp: 'lookUp', rstickDown: 'lookDown'
};
export const SWITCH_PAD_MAP = DEFAULT_PAD_MAP;
export const PAD_BUTTON_NAMES = {
  0: 'B (unten)', 1: 'A (rechts)', 2: 'Y (links)', 3: 'X (oben)',
  4: 'L (LB)', 5: 'R (RB)', 6: 'ZL', 7: 'ZR', 8: 'Minus', 9: 'Plus',
  10: 'Stick L', 11: 'Stick R', 12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →'
};
export const PAD_BUTTON_SHORT = {
  0: 'B', 1: 'A', 2: 'Y', 3: 'X', 4: 'L', 5: 'R', 6: 'ZL', 7: 'ZR',
  8: '−', 9: '+', 10: 'Stick L', 11: 'Stick R',
  12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →'
};
// Combo binds: a map key 'combo:<part>+<part>+…' (pad button indices or
// keyboard codes) carries action(s) that fire only while ALL parts are
// held at once; the parts' own single binds keep firing as usual
// (Y+B+R also runs and jumps). Combos are ordinary map entries, so
// assignBind/deleteBind/duplicateActions, the editor table (display +
// Mehrfach + ✕) and persistence work unchanged. In the editor, the
// longJump capture collects a combo (hold the buttons overlapping,
// then release all); other actions capture a single input as before.
export const comboInput = parts =>
  'combo:' + [...new Set(parts.map(String))].join('+');
export const isComboInput = input =>
  typeof input === 'string' && input.startsWith('combo:') &&
  input.length > 'combo:'.length;
export const comboParts = input =>
  isComboInput(input) ? input.slice('combo:'.length).split('+').filter(Boolean) : null;
// --- V11 Teil G: controller types (Switch / Xbox / PlayStation) ----------
// Browser standard-mapping indices are positional: 0=unten, 1=rechts,
// 2=links, 3=oben, 4/5=Bumper, 6/7=Trigger, 8/9=Menü links/rechts,
// 10/11=Stick-Klicks, 12-15=Steuerkreuz. The printed labels differ per
// type, but Leon's movement indices are identical on every type: jump
// is the bottom face button (Switch B / Xbox A / PS Kreuz, Index 0),
// sprint+item links (2), action oben (3), pound (6), push (7), pause
// (9), long-jump combo 2+0+5. Menu confirm/back differ: Switch A
// rechts (1) confirms and B unten (0) goes back; Xbox A unten (0) /
// B rechts (1); PS Kreuz (0) / Kreis (1); generic confirm 0 / back 1.
// Menu navigation itself lives in main.js — it should read backButton /
// confirmButton (or getInputVizState().backButton) per player type
// instead of hard-coding an index.
// labels = long name for the mapping table ("Kreuz ✕ (unten)"),
// names = plain button name for combos ("Quadrat + Kreuz + R1"),
// shortLabels = glyph/letter drawn on the schematic controller.
// layout = schematic positions in % of the viz drawing (face/dpad/stick
// centres); Switch/Xbox/generic sticks are offset ("versetzt": left
// stick top, right stick bottom), PlayStation sticks sit symmetrically
// at the bottom with the touchpad in the middle.
export const CONTROLLER_TYPE_IDS = ['switch', 'xbox', 'playstation', 'generic'];
export const CONTROLLER_TYPE_OPTIONS = ['auto', ...CONTROLLER_TYPE_IDS];
const dpadLabels = {
  12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →'
};
const dpadNames = {
  12: 'Steuerkreuz ↑', 13: 'Steuerkreuz ↓',
  14: 'Steuerkreuz ←', 15: 'Steuerkreuz →'
};
export const CONTROLLER_TYPES = {
  switch: {
    id: 'switch', name: 'Nintendo Switch', shortName: 'Switch',
    stickLayout: 'asymmetric', stickLayoutName: 'versetzt',
    faceButtons: { bottom: 0, right: 1, left: 2, top: 3 },
    bumpers: { left: 4, right: 5 }, triggers: { left: 6, right: 7 },
    menuButtons: { left: 8, right: 9 },
    jumpButton: 0, confirmButton: 1, backButton: 0, touchpad: false,
    labels: { ...PAD_BUTTON_NAMES },
    names: {
      0: 'B', 1: 'A', 2: 'Y', 3: 'X', 4: 'L', 5: 'R', 6: 'ZL', 7: 'ZR',
      8: 'Minus', 9: 'Plus', 10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    shortLabels: { ...PAD_BUTTON_SHORT },
    layout: {
      face: { x: 79, y: 42 }, dpad: { x: 43, y: 70 },
      sticks: { left: { x: 24, y: 42 }, right: { x: 60, y: 70 } },
      menuLeft: { x: 44, y: 20 }, menuRight: { x: 56, y: 20 },
      touchpad: null
    }
  },
  xbox: {
    id: 'xbox', name: 'Xbox', shortName: 'Xbox',
    stickLayout: 'asymmetric', stickLayoutName: 'versetzt',
    faceButtons: { bottom: 0, right: 1, left: 2, top: 3 },
    bumpers: { left: 4, right: 5 }, triggers: { left: 6, right: 7 },
    menuButtons: { left: 8, right: 9 },
    jumpButton: 0, confirmButton: 0, backButton: 1, touchpad: false,
    labels: {
      0: 'A (unten)', 1: 'B (rechts)', 2: 'X (links)', 3: 'Y (oben)',
      4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'View', 9: 'Menu',
      10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    names: {
      0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
      8: 'View', 9: 'Menu', 10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    shortLabels: {
      0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT',
      8: 'View', 9: 'Menu', 10: 'Stick L', 11: 'Stick R', ...dpadLabels
    },
    layout: {
      face: { x: 79, y: 42 }, dpad: { x: 43, y: 70 },
      sticks: { left: { x: 24, y: 42 }, right: { x: 60, y: 70 } },
      menuLeft: { x: 44, y: 20 }, menuRight: { x: 56, y: 20 },
      touchpad: null
    }
  },
  playstation: {
    id: 'playstation', name: 'PlayStation (DualSense)',
    shortName: 'PlayStation',
    stickLayout: 'symmetric', stickLayoutName: 'symmetrisch unten',
    faceButtons: { bottom: 0, right: 1, left: 2, top: 3 },
    bumpers: { left: 4, right: 5 }, triggers: { left: 6, right: 7 },
    menuButtons: { left: 8, right: 9 },
    jumpButton: 0, confirmButton: 0, backButton: 1, touchpad: true,
    labels: {
      0: 'Kreuz ✕ (unten)', 1: 'Kreis ○ (rechts)',
      2: 'Quadrat □ (links)', 3: 'Dreieck △ (oben)',
      4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Create', 9: 'Options',
      10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    names: {
      0: 'Kreuz', 1: 'Kreis', 2: 'Quadrat', 3: 'Dreieck',
      4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Create', 9: 'Options',
      10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    shortLabels: {
      0: '✕', 1: '○', 2: '□', 3: '△',
      4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Create', 9: 'Options',
      10: 'Stick L', 11: 'Stick R', ...dpadLabels
    },
    layout: {
      face: { x: 79, y: 42 }, dpad: { x: 21, y: 42 },
      sticks: { left: { x: 38, y: 72 }, right: { x: 62, y: 72 } },
      menuLeft: { x: 33, y: 22 }, menuRight: { x: 67, y: 22 },
      touchpad: { x: 50, y: 40 }
    }
  },
  generic: {
    id: 'generic', name: 'Generischer Controller', shortName: 'Generisch',
    stickLayout: 'asymmetric', stickLayoutName: 'versetzt',
    faceButtons: { bottom: 0, right: 1, left: 2, top: 3 },
    bumpers: { left: 4, right: 5 }, triggers: { left: 6, right: 7 },
    menuButtons: { left: 8, right: 9 },
    jumpButton: 0, confirmButton: 0, backButton: 1, touchpad: false,
    labels: {
      0: 'Button 0 (unten)', 1: 'Button 1 (rechts)',
      2: 'Button 2 (links)', 3: 'Button 3 (oben)',
      4: 'Bumper links', 5: 'Bumper rechts',
      6: 'Trigger links', 7: 'Trigger rechts',
      8: 'Menü links', 9: 'Menü rechts',
      10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    names: {
      0: 'Button 0', 1: 'Button 1', 2: 'Button 2', 3: 'Button 3',
      4: 'Bumper links', 5: 'Bumper rechts',
      6: 'Trigger links', 7: 'Trigger rechts',
      8: 'Menü links', 9: 'Menü rechts',
      10: 'Stick L', 11: 'Stick R', ...dpadNames
    },
    shortLabels: {
      0: '0', 1: '1', 2: '2', 3: '3', 4: 'L', 5: 'R', 6: 'LT', 7: 'RT',
      8: '−', 9: '+', 10: 'Stick L', 11: 'Stick R', ...dpadLabels
    },
    layout: {
      face: { x: 79, y: 42 }, dpad: { x: 43, y: 70 },
      sticks: { left: { x: 24, y: 42 }, right: { x: 60, y: 70 } },
      menuLeft: { x: 44, y: 20 }, menuRight: { x: 56, y: 20 },
      touchpad: null
    }
  }
};
// Recognise the controller family from a Gamepad.id string. Robust
// against empty/non-string ids (-> 'generic'). Order matters: an
// "Xbox Wireless Controller" must not fall into the PlayStation
// "Wireless Controller" (DualShock 4) bucket, so explicit brand names
// win and the bare "wireless controller" is checked last. Vendor ids
// (Chrome/Firefox id formats) are recognised too: 057e Nintendo,
// 045e Microsoft, 054c Sony.
export function detectControllerType(gamepadId) {
  if (typeof gamepadId !== 'string' || !gamepadId.trim()) return 'generic';
  const id = gamepadId.toLowerCase();
  if (/dualsense|dualshock|playstation|sony|054c/.test(id)) {
    return 'playstation';
  }
  if (/xbox|microsoft|045e|xinput/.test(id)) return 'xbox';
  if (/nintendo|joy-?con|switch|pro controller|057e/.test(id)) {
    return 'switch';
  }
  if (/wireless controller/.test(id)) return 'playstation';
  return 'generic';
}
// Leon's standard mapping per type (fresh deep copy, safe to mutate).
// Identical indices on every type (movement is physically the same):
// jump = bottom face button (Switch B / Xbox A / PS Kreuz, 0),
// sprint+item stacked on the left face button (Switch Y / Xbox X /
// PS Quadrat, 2), action = top (3), pound/push on the triggers (6/7),
// pause on Plus/Menu/Options (9), long-jump combo sprint+jump+right
// bumper (2+0+5), right stick = look. The type only changes labels,
// menu confirm/back indices and the schematic drawing; 'auto'/unknown
// input returns the same preset.
export function defaultPadMapFor(type) {
  void type; // indices are type-independent; labels live in CONTROLLER_TYPES
  return {
    0: 'jump', 1: 'shield', 2: ['run', 'item'], 3: 'action', 4: 'pushToTalk',
    5: 'longJump',
    6: 'pound', 7: 'push', 8: 'mapPreview', 9: 'pause',
    [comboInput([2, 0, 5])]: 'longJump',
    rstickLeft: 'lookLeft', rstickRight: 'lookRight',
    rstickUp: 'lookUp', rstickDown: 'lookDown'
  };
}
// Button label of one index for a type: style 'long' (mapping table),
// 'name' (combo text) or 'short' (schematic glyph). Unknown type falls
// back to Switch labels; unknown index -> "Button <index>".
export function padButtonLabel(type, index, style = 'long') {
  const def = CONTROLLER_TYPES[type] || CONTROLLER_TYPES.switch;
  const table = style === 'short' ? def.shortLabels
    : style === 'name' ? def.names : def.labels;
  return table[index] || 'Button ' + index;
}
// Canonical comparison of two pad maps: same keys, same action sets
// (stack order ignored). A deleted bind (null) or an extra key makes
// maps differ — that is exactly the "customised" signal.
function padMapsEqual(a, b) {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keysA = Object.keys(a), keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(key => {
    if (!(key in b)) return false;
    const actionsA = [...actionsOf(a[key])].sort();
    const actionsB = [...actionsOf(b[key])].sort();
    // null/empty on either side only matches null/empty on the other.
    return actionsA.length === actionsB.length &&
      actionsA.every((action, i) => action === actionsB[i]) &&
      (actionsA.length > 0 || (a[key] == null) === (b[key] == null));
  });
}
// Which type's untouched default preset is this padMap? Returns the
// type id, or null for a customised map. Switch and generic share
// indices, so their shared preset reports 'switch'.
export function defaultPadMapType(map) {
  for (const type of ['switch', 'xbox', 'playstation']) {
    if (padMapsEqual(map, defaultPadMapFor(type))) return type;
  }
  // The untouched pre-correction Teil-E preset (jump on A/1) still
  // counts as a default, so type switches/load migration can move it
  // to the corrected B-jump preset; anything else is customised.
  const stripped={...map}; delete stripped[8]; if (padMapsEqual(stripped, OLD_TEIL_E_PAD_MAP)) return 'switch';
  return null;
}
// Teil-E default before Leon's Teil-G correction (jump = A rechts).
const OLD_TEIL_E_PAD_MAP = {
  1: 'jump', 2: ['run', 'item'], 3: 'action',
  6: 'pound', 7: 'push', 9: 'pause',
  'combo:2+1+5': 'longJump',
  rstickLeft: 'lookLeft', rstickRight: 'lookRight',
  rstickUp: 'lookUp', rstickDown: 'lookDown'
};
// Stick deadzone (per player, per stick) + centre calibration.
// Deadzone is an axial gate on the calibrated value (no rescaling, so
// the established movement thresholds keep their feel): |v| <= dz -> 0.
export const DEFAULT_DEADZONE = 0.15;
export const MAX_DEADZONE = 0.4;
export const clampDeadzone = v =>
  Number.isFinite(Number(v)) ? Math.min(MAX_DEADZONE, Math.max(0, Number(v))) : DEFAULT_DEADZONE;
export const applyDeadzone = (value, deadzone = DEFAULT_DEADZONE) => {
  const v = Math.max(-1, Math.min(1, Number(value) || 0));
  return Math.abs(v) <= clampDeadzone(deadzone) ? 0 : v;
};
// One stick axis: raw - calibration offset, clamped, deadzone-gated.
export const processStickAxis = (raw, offset = 0, deadzone = DEFAULT_DEADZONE) =>
  applyDeadzone((Number(raw) || 0) - (Number(offset) || 0), deadzone);
// Right-stick look: only the most-deflected direction is active (no
// diagonal mixing). Deterministic tie-break: horizontal wins over
// vertical. Returns 'lookLeft'|'lookRight'|'lookUp'|'lookDown'|null.
export const LOOK_THRESHOLD = 0.35;
export function dominantLookDirection(x, y, threshold = LOOK_THRESHOLD) {
  const ax = Math.abs(x || 0), ay = Math.abs(y || 0);
  if (Math.max(ax, ay) <= threshold) return null;
  if (ax >= ay) return x < 0 ? 'lookLeft' : 'lookRight';
  return y < 0 ? 'lookUp' : 'lookDown';
}
export const RSTICK_INPUTS = {
  lookLeft: 'rstickLeft', lookRight: 'rstickRight',
  lookUp: 'rstickUp', lookDown: 'rstickDown'
};
export const defaultStickSettings = () => ({
  deadzone: { left: DEFAULT_DEADZONE, right: DEFAULT_DEADZONE },
  calibration: { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } }
});

export const KEY_ACTIONS = [
  { id: 'left', name: 'Links' }, { id: 'right', name: 'Rechts' },
  { id: 'sneak', name: 'Ducken' }, ...ACTIONS
];
// Keyboard halves (V11). Left half (P1 default): A/D move, W + Space jump
// (Mehrfach pre-ticked), S sneak+pound, Q/E look left/right, T/B look
// up/down (T/G and R/F were taken: G=item, F=action, R is the combo's
// third key), Shift-left run, F action, G item, V push, P pause, and
// the long-jump combo Shift+Space+R (run+jump+R, like Y+B+R on Switch;
// R alone stays unbound).
export const DEFAULT_KEY_MAP_LEFT = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', Space: 'jump',
  KeyS: ['sneak', 'pound'], KeyQ: 'lookLeft', KeyE: 'lookRight',
  KeyT: 'lookUp', KeyB: 'lookDown',
  ShiftLeft: 'run', KeyF: 'action', KeyG: 'item', KeyV: 'push', KeyC: 'shield', KeyP: 'pause', Tab: 'mapPreview', KeyR: 'longJump',
  'combo:ShiftLeft+Space+KeyR': 'longJump'
};
// Right half (P2 default, laptop-friendly, no numpad needed): arrows move /
// jump / sneak+pound, ,/. look left/right, ;// look up/down (Semicolon
// above Slash), Shift-right run, L action, K item, M push, Numpad-Enter
// pause, long-jump combo Shift+ArrowUp+O (O alone stays unbound).
export const DEFAULT_KEY_MAP_RIGHT = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump',
  ArrowDown: ['sneak', 'pound'], Comma: 'lookLeft', Period: 'lookRight',
  Semicolon: 'lookUp', Slash: 'lookDown',
  ShiftRight: 'run', KeyL: 'action', KeyK: 'item', KeyM: 'push', KeyN: 'shield', Backslash: 'mapPreview', KeyO: 'longJump',
  NumpadEnter: 'pause',
  'combo:ShiftRight+ArrowUp+KeyO': 'longJump'
};
// Legacy export = P1 / left-half defaults.
export const DEFAULT_KEY_MAP = DEFAULT_KEY_MAP_LEFT;
// Which physical codes belong to each half by default (documentation +
// editor hints; runtime exclusivity is by code ownership, see readInputs,
// so a custom cross-half bind still works but never drives two players).
export const KEYBOARD_HALVES = {
  // Physical codes only (combo keys expand to their parts, e.g. KeyR).
  'keyboard-left': [...new Set(Object.keys(DEFAULT_KEY_MAP_LEFT)
    .flatMap(k => comboParts(k) || [k]))],
  'keyboard-right': [...new Set(Object.keys(DEFAULT_KEY_MAP_RIGHT)
    .flatMap(k => comboParts(k) || [k]))]
};
export const PLAYER_COUNT = 4;
export const DEVICE_IDS = [
  'touch', 'keyboard-left', 'keyboard-right',
  'gamepad-0', 'gamepad-1', 'gamepad-2', 'gamepad-3'
];
export const DEFAULT_PLAYER_DEVICES = [
  ['touch', 'keyboard-left', 'gamepad-0'],
  ['keyboard-right', 'gamepad-1'],
  ['gamepad-2'],
  ['gamepad-3']
];
// Input object for one player incl. the V11 look booleans and the
// Teil-E longJump/longJumpPressed. (game.js blankInput() does not
// carry them yet; readInputs also backfills them as booleans on any
// input object it is handed.)
export const blankPlayerInput = () => ({
  ...blankInput(),
  lookLeft: false, lookRight: false, lookUp: false, lookDown: false,
  longJump: false, longJumpPressed: false
});
export const KEY_NAMES = {
  KeyA: 'A', KeyB: 'B', KeyC: 'C', KeyD: 'D', KeyE: 'E', KeyF: 'F', KeyG: 'G',
  KeyH: 'H', KeyI: 'I', KeyJ: 'J', KeyK: 'K', KeyL: 'L', KeyM: 'M', KeyN: 'N',
  KeyO: 'O', KeyP: 'P', KeyQ: 'Q', KeyR: 'R', KeyS: 'S', KeyT: 'T', KeyU: 'U',
  KeyV: 'V', KeyW: 'W', KeyX: 'X', KeyY: 'Y', KeyZ: 'Z',
  ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', Space: 'Leertaste',
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  Comma: 'Komma', Period: 'Punkt', Enter: 'Enter', NumpadEnter: 'NumPad Enter',
  Slash: 'Schrägstrich', Semicolon: 'Semikolon', Quote: 'Anführungszeichen',
  Numpad0: 'NumPad 0', Numpad1: 'NumPad 1', Numpad2: 'NumPad 2',
  Numpad3: 'NumPad 3', Numpad4: 'NumPad 4', Numpad5: 'NumPad 5',
  Numpad6: 'NumPad 6', Numpad7: 'NumPad 7', Numpad8: 'NumPad 8',
  Numpad9: 'NumPad 9'
};
// V8 mapping rules: an action may sit on several inputs of one device
// only if its "Mehrfachbelegung" checkbox is on. Defaults that ship with
// duplicates (ITEM+X touch, W+Leertaste) start with the box ticked.
// V11 Teil E: Y carries run+item stacked, so both boxes start ticked
// on the pad (the player may stack/move them freely); push (ZR only)
// and pound (ZL only) are single binds now, boxes off.
// V8.2: the same checkbox also lets the action be stacked onto an input
// that already carries other actions (assignBind appends instead of
// overwriting), so every action can be put on one and the same input,
// one by one.
export const DEFAULT_ALLOW_MULTI = {
  // V15: Sprung/Spezial/Weitsprung liegen auf Button + Geste zugleich.
  touch: { item: true, jump: true, action: true, longJump: true },
  pad: { run: true, item: true, longJump: true },
  key: { jump: true, longJump: true }
};
// Pre-Teil-E defaults, used ONLY to fill missing keys of a saved
// version<=3 mapping during migration (existing saves keep their old
// mapping; see the migration note at the top of this file).
const LEGACY_PAD_MAP = {
  1: 'jump', 0: 'run', 3: 'item', 2: 'action',
  4: 'lookLeft', 5: 'lookRight', 6: 'push', 7: 'push', 9: 'pause',
  stickDown: 'pound', 13: 'pound'
};
const LEGACY_KEY_MAP_LEFT = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', Space: 'jump',
  KeyS: ['sneak', 'pound'], KeyQ: 'lookLeft', KeyE: 'lookRight',
  ShiftLeft: 'run', KeyF: 'action', KeyG: 'item', KeyV: 'push', KeyP: 'pause'
};
const LEGACY_KEY_MAP_RIGHT = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump',
  ArrowDown: ['sneak', 'pound'], Comma: 'lookLeft', Period: 'lookRight',
  ShiftRight: 'run', KeyL: 'action', KeyK: 'item', KeyM: 'push',
  NumpadEnter: 'pause'
};
const LEGACY_ALLOW_MULTI = {
  touch: { item: true },
  pad: { push: true, pound: true },
  key: { jump: true }
};
// Fresh default mapping for one player (deep copies, safe to mutate).
// Touch/pad defaults are identical for everyone; the keyboard map
// alternates left/right half (P1/P3 left, P2/P4 right) so assigning a
// keyboard half to any player starts from that half's binds.
export function defaultPlayerMapping(playerIndex = 0) {
  const i = Math.min(PLAYER_COUNT - 1, Math.max(0, playerIndex | 0));
  const deep = o => JSON.parse(JSON.stringify(o));
  return {
    devices: [...DEFAULT_PLAYER_DEVICES[i]],
    touchMap: deep(DEFAULT_TOUCH_MAP),
    padMap: deep(DEFAULT_PAD_MAP),
    keyMap: deep(i % 2 === 0 ? DEFAULT_KEY_MAP_LEFT : DEFAULT_KEY_MAP_RIGHT),
    allowMulti: deep(DEFAULT_ALLOW_MULTI),
    sticks: defaultStickSettings(),
    // V11 Teil G: 'auto' = detect from the pad id (Switch fallback),
    // or a manual CONTROLLER_TYPE_IDS entry. detectedControllerType is
    // the last recognised concrete type (null = none yet).
    controllerType: 'auto',
    detectedControllerType: null
  };
}
// A map value is an action id, an array of ids (one input, several
// actions — e.g. KeyS = sneak + pound), or null (deleted). Duplicate ids
// inside one value are collapsed: an action fires once per input.
export const actionsOf = value =>
  [...new Set(Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [])];
export const ESSENTIAL_ACTIONS = ['jump', 'left', 'right'];
// V9 device lock for the mapping table. `kind` is the mapping column
// ('touch' | 'pad' | 'key'), `via` is how the user is operating the
// editor ('touch'/'pointer' | 'pad'/'gamepad'/'controller' |
// 'keyboard'/'key'). Touch mapping is touch-only: a controller (or
// keyboard) must not arm a touch capture it cannot finish. Pad and
// key mapping stay operable via controller and keyboard; touch /
// pointer may operate every column (phone users pre-configure pad
// and keyboard binds by tapping, then press the real input).
export function mappingEditableVia(kind, via) {
  if (!['touch', 'pad', 'key'].includes(kind)) return false;
  const v = String(via || 'touch').toLowerCase();
  if (v === 'touch' || v === 'pointer' || v === 'mouse') return true;
  if (v === 'pad' || v === 'gamepad' || v === 'controller' ||
      v === 'keyboard' || v === 'key') return kind !== 'touch';
  return false;
}
// Pure bind logic (tested headlessly). map: input -> action|action[]|null.
// Returns {ok, map, conflictInput?, inputActions}; never mutates the map.
// With the action's Mehrfach checkbox on (allowMulti), the action is
// APPENDED to whatever the input already carries (and stays on its other
// inputs): assigning jump, then run, then item … to the same input stacks
// them all — up to every action on one input, no cap and no warning
// blockade. Re-assigning an action the input already has is a no-op.
// V54 (Leon): with the checkbox off, clicking a bind and pressing a new
// input replaces the old bind immediately (no delete-first dance): the
// action is removed from every other input and the target input's
// previous actions are replaced by this one. With the checkbox on, the
// new input is simply added and all existing binds stay.
export function assignBind(map, input, action, allowMulti) {
  const next = { ...map };
  const existing = Object.keys(next).filter(k =>
    k !== String(input) && actionsOf(next[k]).includes(action));
  if (!allowMulti) {
    for (const k of existing) {
      const rest = actionsOf(next[k]).filter(a => a !== action);
      next[k] = rest.length === 0 ? null : rest.length === 1 ? rest[0] : rest;
    }
  }
  if (allowMulti) {
    const stacked = actionsOf(next[input]);
    if (!stacked.includes(action)) stacked.push(action);
    // Canonical action order (KEY_ACTIONS) so a stack reads the same no
    // matter in which order its actions were assigned.
    const order = KEY_ACTIONS.map(x => x.id);
    stacked.sort((x, y) => order.indexOf(x) - order.indexOf(y));
    next[input] = stacked.length === 1 ? stacked[0] : stacked;
  } else {
    next[input] = action;
  }
  return { ok: true, map: next, inputActions: actionsOf(next[input]), replacedInputs: allowMulti ? [] : existing };
}
export function deleteBind(map, action) {
  const next = { ...map };
  for (const k of Object.keys(next)) {
    const rest = actionsOf(next[k]).filter(a => a !== action);
    if (rest.length !== actionsOf(next[k]).length) {
      next[k] = rest.length === 0 ? null : rest.length === 1 ? rest[0] : rest;
    }
  }
  return next;
}
export function duplicateActions(map, allowMulti = {}) {
  const counts = {};
  for (const value of Object.values(map)) {
    for (const action of actionsOf(value)) counts[action] = (counts[action] || 0) + 1;
  }
  return new Set(Object.keys(counts).filter(a => counts[a] > 1 && !allowMulti[a]));
}
export function unboundEssentials(maps) {
  return ESSENTIAL_ACTIONS.filter(action =>
    !maps.some(map => Object.values(map).some(v => actionsOf(v).includes(action))));
}

const SETTINGS_KEY = 'sprite-n-run-v8-settings';
const SETTINGS_KEY_OLD = 'star-battle-v4-settings';
// Layout positions are % of the stage; size is a multiplier.
// V15 CoD-artiges Cluster: Pad links, rechts Daumen-Bogen mit Angriff
// (PUSH) gross unten rechts, Sprung (A) links darunter, Spezial (Y)
// darueber, Weitsprung (X) oben rechts; Sprint/Item/Blick/Map/Pause
// klein am Rand. Positionen sind % der Safe-Area (styles.css), Groessen
// Multiplikatoren; applyLayout erzwingt Mindest-Tap-Flaechen.
export const LAYOUT_PRESETS = {
  standard: {
    name: 'Standard',
    pad: { x: 14, y: 72, size: 1 },
    buttons: {
      PUSH: { x: 90, y: 72, size: 1.5 }, SHIELD: { x: 90, y: 56, size: 1.05 }, A: { x: 77, y: 85, size: 1.3 },
      Y: { x: 78.5, y: 60, size: 1.15 }, X: { x: 91, y: 47, size: 1 },
      B: { x: 66, y: 85, size: 0.8 }, ITEM: { x: 67.5, y: 60, size: 0.75 },
      MAP: { x: 50, y: 10, size: 0.7 }, PAUSE: { x: 93, y: 12, size: 0.7 },
      LOOK_L: { x: 63, y: 12, size: 0.65 }, LOOK_R: { x: 71, y: 12, size: 0.65 }
    },
    opacity: 0.92, scale: 1
  },
  gross: {
    name: 'Groß',
    pad: { x: 15, y: 70, size: 1.25 },
    buttons: {
      PUSH: { x: 88, y: 70, size: 1.55 }, SHIELD: { x: 88, y: 52, size: 1.1 }, A: { x: 74, y: 86, size: 1.35 },
      Y: { x: 75, y: 57, size: 1.2 }, X: { x: 89, y: 41, size: 1.05 },
      B: { x: 62, y: 86, size: 0.85 }, ITEM: { x: 63, y: 57, size: 0.8 },
      MAP: { x: 50, y: 10, size: 0.75 }, PAUSE: { x: 92, y: 12, size: 0.75 },
      LOOK_L: { x: 60, y: 12, size: 0.7 }, LOOK_R: { x: 68, y: 12, size: 0.7 }
    },
    opacity: 0.95, scale: 1.15
  },
  gespiegelt: {
    name: 'Gespiegelt (Pad rechts)',
    pad: { x: 86, y: 72, size: 1 },
    buttons: {
      PUSH: { x: 10, y: 72, size: 1.5 }, SHIELD: { x: 10, y: 56, size: 1.05 }, A: { x: 23, y: 85, size: 1.3 },
      Y: { x: 21.5, y: 60, size: 1.15 }, X: { x: 9, y: 47, size: 1 },
      B: { x: 34, y: 85, size: 0.8 }, ITEM: { x: 32.5, y: 60, size: 0.75 },
      MAP: { x: 50, y: 10, size: 0.7 }, PAUSE: { x: 7, y: 12, size: 0.7 },
      LOOK_L: { x: 29, y: 12, size: 0.65 }, LOOK_R: { x: 37, y: 12, size: 0.65 }
    },
    opacity: 0.92, scale: 1
  },
  minimal: {
    name: 'Minimal',
    pad: { x: 12, y: 76, size: 0.85 },
    buttons: {
      PUSH: { x: 91, y: 74, size: 1.3 }, SHIELD: { x: 91, y: 58, size: 0.95 }, A: { x: 79, y: 86, size: 1.15 },
      Y: { x: 80, y: 62, size: 1 }, X: { x: 92, y: 50, size: 0.9 },
      B: { x: 68, y: 86, size: 0.7 }, ITEM: { x: 69, y: 62, size: 0.65 },
      MAP: { x: 50, y: 10, size: 0.6 }, PAUSE: { x: 93, y: 12, size: 0.6 },
      LOOK_L: { x: 64, y: 12, size: 0.6 }, LOOK_R: { x: 71.5, y: 12, size: 0.6 }
    },
    opacity: 0.55, scale: 0.9
  }
};

// V15: ein unberuehrtes altes Standard-Layout (Nintendo-Diamant) wird
// aufs neue Touch-Cluster migriert; jedes angepasste Layout bleibt.
const OLD_STANDARD_LAYOUT = {
  pad: { x: 14, y: 74, size: 1 },
  buttons: {
    A: { x: 92, y: 68, size: 1.15 }, B: { x: 84.5, y: 82, size: 1.05 },
    X: { x: 84.5, y: 54, size: 1 }, Y: { x: 77, y: 68, size: 1 },
    PUSH: { x: 68.5, y: 68, size: 0.95 },
    ITEM: { x: 92, y: 40, size: 0.8 }, PAUSE: { x: 92, y: 14, size: 0.7 },
    LOOK_L: { x: 68.5, y: 40, size: 0.8 }, LOOK_R: { x: 77, y: 40, size: 0.8 },
    MAP: { x: 50, y: 12, size: 0.75 }
  },
  opacity: 0.92, scale: 1
};
const clone = o => JSON.parse(JSON.stringify(o));

// V13.1: Touch-Layout aus localStorage ist Fremdinput. Korrupte Werte
// (buttons.A=null, scale:1000, opacity:-5, NaN, Strings) crashen sonst
// applyLayout() beim Boot oder machen die Buttons unsichtbar/riesig.
// Alles wird auf die Editor-Sliderbereiche geklemmt, Fehlendes/Kaputtes
// fällt auf das Standard-Preset zurück. Reine Funktion (testbar).
export function sanitizeLayout(raw) {
  const base = LAYOUT_PRESETS.standard;
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const clamp = (v, min, max, fallback) =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.min(max, Math.max(min, v)) : fallback;
  const pos = (saved, fallback) => {
    const s = saved && typeof saved === 'object' && !Array.isArray(saved)
      ? saved : {};
    return {
      x: clamp(s.x, 3, 97, fallback.x),
      y: clamp(s.y, 5, 95, fallback.y),
      size: clamp(s.size, 0.55, 1.8, fallback.size)
    };
  };
  const buttons = {};
  const savedButtons = src.buttons && typeof src.buttons === 'object' &&
    !Array.isArray(src.buttons) ? src.buttons : {};
  for (const id of TOUCH_BUTTONS) {
    buttons[id] = pos(savedButtons[id], base.buttons[id]);
  }
  const layout = {
    pad: pos(src.pad, base.pad),
    buttons,
    opacity: clamp(src.opacity, 0.25, 1, base.opacity),
    scale: clamp(src.scale, 0.7, 1.4, base.scale)
  };
  if (typeof src.name === 'string' && src.name) layout.name = src.name.slice(0, 40);
  return layout;
}

// settings.touchMap/padMap/keyMap/allowMulti are live aliases of
// players[0] (legacy API for main.js and older tests); the persisted
// source of truth is settings.players. Enumerable so JSON.stringify
// keeps writing the legacy fields next to players.
function aliasPlayerOne(settings) {
  for (const field of ['touchMap', 'padMap', 'keyMap', 'allowMulti']) {
    Object.defineProperty(settings, field, {
      enumerable: true, configurable: true,
      get: () => settings.players[0][field],
      set: value => { settings.players[0][field] = value; }
    });
  }
  return settings;
}
// One device, one player: first claim wins, later duplicates are dropped.
function enforceExclusiveDevices(players) {
  const claimed = new Set();
  for (const player of players) {
    player.devices = (player.devices || []).filter(device => {
      if (!DEVICE_IDS.includes(device) || claimed.has(device)) return false;
      claimed.add(device);
      return true;
    });
  }
  return players;
}


// V53 Sprint-Toggle (rein/testbar): einmal druecken an, nochmal aus;
// nach 900ms ohne Richtung faellt der Latch zurueck.
export function sprintToggleStep(state, pressed, moving, now=0){
  let {latch=false,idleSince=0}=state||{};
  if(pressed){latch=!latch;idleSince=0;}
  if(latch&&!moving){
    if(!idleSince)idleSince=now;
    else if(now-idleSince>900){latch=false;idleSince=0;}
  }else idleSince=0;
  return {latch,idleSince,run:latch};
}

export function loadSettings() {
  const fallback = aliasPlayerOne({
    version: 4,
    layout: clone(LAYOUT_PRESETS.standard),
    players: [0, 1, 2, 3].map(i => defaultPlayerMapping(i)),
    mapPreviewMigrated: true, // frische Installation: Defaults haben Map-Preview schon
    touchVisibility: 'auto', // 'auto' | 'on' | 'off' (controller auto-hide)
    sprintToggle: true // V53: Sprint einmal druecken statt halten
  });
  try {
    const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(SETTINGS_KEY_OLD);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    // Migration: settings saved before V7 lack PUSH layout/mapping, the
    // ZL/ZR push mapping and touchVisibility — the spreads below fill any
    // missing key from the defaults while keeping the user's own values.
    // Unknown/removed action ids from older versions are dropped.
    const known = new Set(KEY_ACTIONS.map(a => a.id));
    // Teil E migration: a version<=3 save keeps its old mapping — its
    // missing keys fill from the LEGACY defaults below, so the Switch
    // standard (Y=run+item, ZL=pound, combo, right-stick look, …) is
    // NOT injected into existing saves. Version 4 saves fill from the
    // current defaults. Either way saved values (incl. deletions and
    // combo keys) always win over the fill base.
    const legacy = !(parsed.version >= 4);
    const cleanMap = (saved, defaults) => {
      const out = clone(defaults);
      for (const [btn, action] of Object.entries(saved || {})) {
        if (action === null) out[btn] = null; // deleted bind stays deleted
        else if (Array.isArray(action)) {
          // Stacked binds (several actions on one input) survive reload,
          // deduplicated and stripped of unknown ids.
          const valid = actionsOf(action).filter(a => known.has(a));
          out[btn] = valid.length === 0 ? null : valid.length === 1 ? valid[0] : valid;
        }
        else if (known.has(action)) out[btn] = action;
      }
      return out;
    };
    const cleanAllow = saved => {
      const out = clone(legacy ? LEGACY_ALLOW_MULTI : DEFAULT_ALLOW_MULTI);
      // V15 Gesten-Doppelbelegung (Button + Wisch) startet erlaubt,
      // auch fuer Legacy-Saves; ein gespeichertes Haekchen (an/aus)
      // gewinnt unten wie bisher.
      Object.assign(out.touch, { jump: true, action: true, longJump: true });
      for (const kind of ['touch', 'pad', 'key']) {
        for (const [action, v] of Object.entries(saved?.[kind] || {})) {
          if (known.has(action)) out[kind][action] = !!v;
        }
      }
      return out;
    };
    // Stick deadzone/calibration: new in Teil E, defaults for old saves,
    // clamped on load (deadzone 0-0.4, offset -0.5..0.5 per axis).
    const cleanSticks = saved => {
      const out = defaultStickSettings();
      for (const stick of ['left', 'right']) {
        if (saved?.deadzone?.[stick] !== undefined) {
          out.deadzone[stick] = clampDeadzone(saved.deadzone[stick]);
        }
        for (const axis of ['x', 'y']) {
          const v = Number(saved?.calibration?.[stick]?.[axis]);
          if (Number.isFinite(v)) {
            out.calibration[stick][axis] = Math.max(-0.5, Math.min(0.5, v));
          }
        }
      }
      return out;
    };
    const cleanPlayer = (saved, index) => {
      const defaults = defaultPlayerMapping(index);
      if (!saved || typeof saved !== 'object') return defaults;
      // V11 Teil G: type selection + last detected type. The padMap
      // fill base follows the player's type (manual, else last
      // detected, else Switch) so a saved Xbox/PS preset is not
      // "completed" with Switch jump/combo binds on reload. Legacy
      // (version <= 3) saves keep the legacy fill base as before.
      const controllerType = CONTROLLER_TYPE_OPTIONS.includes(saved.controllerType)
        ? saved.controllerType : 'auto';
      const detectedControllerType =
        CONTROLLER_TYPE_IDS.includes(saved.detectedControllerType)
          ? saved.detectedControllerType : null;
      const padBaseType = controllerType !== 'auto' ? controllerType
        : detectedControllerType || 'switch';
      // Teil-G correction: an untouched Teil-E default (jump on A)
      // becomes the corrected preset (jump on B/Kreuz/A unten, 0).
      // Checked on the RAW saved map, before cleanMap would merge it
      // with the new defaults. A customised map — including a
      // deliberate A-jump rebind with any other change — is preserved.
      // A customised map still based on the old preset (old combo key
      // present, or jump on A/1 with no Index-0 entry) fills missing
      // keys from the OLD preset, so loading never injects a second
      // jump (0) or resurrects a deleted long-jump combo.
      const oldBased = !legacy && saved.padMap &&
        typeof saved.padMap === 'object' &&
        ('combo:2+1+5' in saved.padMap ||
          (actionsOf(saved.padMap[1]).includes('jump') &&
            !(0 in saved.padMap) && !('combo:2+0+5' in saved.padMap)));
      const padMap = !legacy && padMapsEqual(saved.padMap, OLD_TEIL_E_PAD_MAP)
        ? defaultPadMapFor(padBaseType)
        : cleanMap(saved.padMap, legacy ? LEGACY_PAD_MAP
            : oldBased ? OLD_TEIL_E_PAD_MAP
              : defaultPadMapFor(padBaseType));
      return {
        devices: Array.isArray(saved.devices)
          ? [...new Set(saved.devices.filter(d => DEVICE_IDS.includes(d)))]
          : defaults.devices,
        touchMap: cleanMap(saved.touchMap, defaults.touchMap),
        padMap,
        controllerType,
        detectedControllerType,
        keyMap: cleanMap(saved.keyMap, legacy
          ? (index % 2 === 0 ? LEGACY_KEY_MAP_LEFT : LEGACY_KEY_MAP_RIGHT)
          : defaults.keyMap),
        allowMulti: cleanAllow(saved.allowMulti),
        sticks: cleanSticks(saved.sticks)
      };
    };
    // V11: players[] is the source of truth. A pre-V11 save only has the
    // single top-level mapping -> it becomes P1, P2-P4 get defaults
    // (incl. their device assignment).
    const players = Array.isArray(parsed.players)
      ? [0, 1, 2, 3].map(i => cleanPlayer(parsed.players[i], i))
      : [cleanPlayer({
          devices: DEFAULT_PLAYER_DEVICES[0],
          touchMap: parsed.touchMap, padMap: parsed.padMap,
          keyMap: parsed.keyMap, allowMulti: parsed.allowMulti
        }, 0),
        defaultPlayerMapping(1), defaultPlayerMapping(2), defaultPlayerMapping(3)];
    enforceExclusiveDevices(players);
    const loaded = aliasPlayerOne({
      version: 4,
      // V13.1: korruptes Layout darf den Boot nicht crashen.
      // V15: unberuehrtes Alt-Standard -> neues Touch-Cluster.
      layout: (() => {
        const clean = sanitizeLayout(parsed.layout);
        const samePos = (a, b) => a && b &&
          Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01 &&
          Math.abs(a.size - b.size) < 0.01;
        const untouched = samePos(clean.pad, OLD_STANDARD_LAYOUT.pad) &&
          TOUCH_BUTTONS.every(id =>
            samePos(clean.buttons[id], OLD_STANDARD_LAYOUT.buttons[id]));
        return untouched ? clone(LAYOUT_PRESETS.standard) : clean;
      })(),
      players,
      touchVisibility: ['auto', 'on', 'off'].includes(parsed.touchVisibility)
        ? parsed.touchVisibility : 'auto',
      sprintToggle: parsed.sprintToggle !== false
    });
    // V8.1 migration: pre-pound settings get the old trigger as explicit,
    // deletable default binds (pad/stick/d-pad down via defaults above,
    // KeyS keeps sneak and gains pound). Version 2 saves never re-add it.
    if (!(parsed.version >= 2) && loaded.keyMap.KeyS === 'sneak') {
      loaded.keyMap.KeyS = ['sneak', 'pound'];
    }
    // V11 migration: L/R used to duplicate run/item by default. A pre-V11
    // save still carrying exactly those defaults gets lookLeft/lookRight
    // on LB/RB; a custom L/R bind (or a deliberate deletion) is kept.
    // Q/E + LOOK_L/LOOK_R need no migration: cleanMap fills missing keys
    // from the legacy defaults. Teil E adds NO further rewrite: version
    // <=3 mappings stay as saved (Switch standard is fresh/reset only).
    if (!(parsed.version >= 3)) {
      for (const player of loaded.players) {
        if (player.padMap[4] === 'run') player.padMap[4] = 'lookLeft';
        if (player.padMap[5] === 'item') player.padMap[5] = 'lookRight';
      }
    }
    // V12 migration: left-stick/pad down no longer ducks or pounds.
    // V13.1 Gate: Die Map-Preview-Belegung (Pad-Minus/Touch-MAP) wird
    // nur EINMAL migriert (Marker mapPreviewMigrated wird mitgespeichert)
    // und nie gegen eine explizite Löschung (null im Save): Wer die
    // Belegung gelöscht hat, bekam sie vorher bei jedem Laden zurück.
    const rawPlayers = Array.isArray(parsed.players) ? parsed.players
      : [{ padMap: parsed.padMap, touchMap: parsed.touchMap }];
    loaded.players.forEach((player, i) => {
      for (const [map,key] of [[player.padMap,'stickDown'],[player.touchMap,'PAD_DOWN']]) {
        const orig=actionsOf(map[key]); const acts=(orig.length===1&&['pound','sneak'].includes(orig[0]))?[]:orig;
        if(key in map) map[key]=acts.length===0?null:acts.length===1?acts[0]:acts;
      }
      const raw = rawPlayers[i] || {};
      // V13.2 minimales Mapping auch fuer alte Saves: Weitsprung auf
      // EINEN Knopf (Pad R/RB/R1, Touch X, Tastatur R/O), sofern der
      // Knopf frei bzw. noch Standard ist und nie geloescht wurde.
      if (!actionsOf(player.padMap[5]).length && raw.padMap?.[5] !== null)
        player.padMap[5] = 'longJump';
      if (player.touchMap.X === 'item' && player.touchMap.ITEM === 'item')
        player.touchMap.X = 'longJump';
      for (const k of ['KeyR', 'KeyO'])
        if (!actionsOf(player.keyMap?.[k]).length && raw.keyMap?.[k] !== null &&
            (k === 'KeyR') === (i % 2 === 0)) player.keyMap[k] = 'longJump';
      // V15 Gesten-Defaults (cleanMap fuellt sie in alte Saves) duerfen
      // eine bewusst geloeschte Aktion nicht wiederbeleben: war der
      // Button mit derselben Aktion geloescht (null) und die Geste
      // noch nie gespeichert, bleibt die Geste unbelegt.
      for (const [button, gesture] of [['A', 'SWIPE_UP'],
          ['Y', 'DOUBLE_TAP'], ['X', 'SWIPE_SIDE']]) {
        if (raw.touchMap?.[button] === null &&
            !(gesture in (raw.touchMap || {}))) {
          player.touchMap[gesture] = null;
        }
      }
      if (parsed.mapPreviewMigrated === true) return;
      if (!actionsOf(player.padMap[8]).length && raw.padMap?.[8] !== null) {
        player.padMap[8] = 'mapPreview';
      }
      if (!actionsOf(player.touchMap.MAP).length && raw.touchMap?.MAP !== null) {
        player.touchMap.MAP = 'mapPreview';
      }
    });
    loaded.mapPreviewMigrated = true;
    return loaded;
  } catch { return fallback; }
}

// Most recent createControls() instance, for the module-level
// convenience exports at the bottom of this section (getInputVizState
// & co. without holding the instance). Prefer the instance methods.
let lastControls = null;

export function createControls({
  stage, layer, onPause, onInputDeviceChange, onCaptureChange, pollMs,
  // V15: optionaler Spiel-Kontext je Spieler ({grounded, climbing,
  // inWater}) fuer die Wisch-runter-Aufloesung Ducken vs. Ground Pound.
  getTouchContext
} = {}) {
  const settings = loadSettings();
  const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* private mode */ } };
  // V11 per-player model: settings.players[0..3], each with its own
  // devices + touch/pad/key mapping + Mehrfach checkboxes. A device
  // drives exactly one player (see setPlayerDevice/setPlayerDevices).
  const validPlayer = i => Number.isInteger(i) && i >= 0 && i < PLAYER_COUNT;
  const playerAt = i => settings.players[Math.min(PLAYER_COUNT - 1, Math.max(0, i | 0))];
  const deviceOwner = device => {
    const i = settings.players.findIndex(pl => pl.devices.includes(device));
    return i >= 0 ? i : null;
  };
  const touchOwner = () => deviceOwner('touch');
  const gamepadOwner = slot => deviceOwner('gamepad-' + slot);
  let editorPlayer = 0; // mapping-editor tab (P1-P4), survives reopen
  const sprintLatch=[false,false,false,false]; const sprintIdleSince=[0,0,0,0]; // V53

  // --- DOM: Joystick links + Button-Cluster rechts + Wisch-Zone -------
  // V15: Pad-Zone nur auf der Pad-Haelfte (ein verfehlter Button rechts
  // startet keinen Joystick), Wisch-Zone auf der Button-Haelfte fuer
  // Gesten/Doppeltipp neben den Buttons. Buttons tragen Icon + Klartext
  // + Halten-Hinweis (applyLayout pflegt sie nach der Belegung).
  layer.innerHTML = '';
  const padZone = document.createElement('div');
  padZone.className = 'pad-zone';
  padZone.setAttribute('aria-label',
    'Bewegungs-Pad: schieben laufen, weit Sprint, runter ducken, ' +
    'Wisch hoch Sprung, Wisch runter Stampf, Doppeltipp Spezial');
  const padBase = document.createElement('div');
  padBase.className = 'pad-base';
  const padBaseHTML =
    '<span class="pad-arrow pad-arrow-up">▲</span>' +
    '<span class="pad-arrow pad-arrow-down">▼</span>' +
    '<span class="pad-arrow pad-arrow-left">◀</span>' +
    '<span class="pad-arrow pad-arrow-right">▶</span>' +
    '<span class="pad-sprint-label">SPRINT</span>';
  padBase.innerHTML = padBaseHTML;
  const padKnob = document.createElement('div');
  padKnob.className = 'pad-knob';
  padBase.appendChild(padKnob);
  padZone.appendChild(padBase);
  layer.appendChild(padZone);

  const touchButtonHTML = id => {
    const role = TOUCH_BUTTON_ROLES[id] || { icon: id, label: id, hint: '' };
    return `<span class="btn-letter">${role.icon}</span>` +
      `<span class="btn-action">${role.label}</span>` +
      `<span class="btn-hint">${role.hint || ''}</span>`;
  };
  const buttonEls = {};
  for (const id of TOUCH_BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn btn-' + id.toLowerCase();
    b.dataset.button = id;
    b.innerHTML = touchButtonHTML(id);
    layer.appendChild(b);
    buttonEls[id] = b;
  }
  // Wisch-Zone auf der Button-Haelfte (unter den Buttons): Wisch hoch/
  // runter/seitlich + Doppeltipp gehen auch neben den Buttons.
  const gestureZone = document.createElement('div');
  gestureZone.className = 'gesture-zone';
  gestureZone.setAttribute('aria-label',
    'Wisch-Zone: Wisch hoch Sprung, Wisch runter Ducken/Stampf, ' +
    'Wisch seitlich Weitsprung, Doppeltipp Spezial');
  layer.appendChild(gestureZone);
  // Player 2 mini cluster for local mode (fixed, multi-touch capable).
  // V15: Spezial + Weitsprung ergaenzt (Ducken traegt Stampf mit).
  const p2Cluster = document.createElement('div');
  p2Cluster.className = 'p2-cluster hidden';
  p2Cluster.innerHTML = `
    <button type="button" data-p2="left" aria-label="Spieler 2 links">◀</button>
    <button type="button" data-p2="right" aria-label="Spieler 2 rechts">▶</button>
    <button type="button" data-p2="sneak" aria-label="Spieler 2 ducken / Stampf">▼</button>
    <button type="button" data-p2="jump" aria-label="Spieler 2 Sprung">⤴</button>
    <button type="button" data-p2="push" aria-label="Spieler 2 Angriff / Schild">⚔</button>
    <button type="button" data-p2="action" aria-label="Spieler 2 Spezial">✦</button>
    <button type="button" data-p2="longJump" aria-label="Spieler 2 Weitsprung">➶</button>
    <button type="button" data-p2="run" aria-label="Spieler 2 Sprint">»</button>
    <button type="button" data-p2="item" aria-label="Spieler 2 Item">🎒</button>`;
  layer.appendChild(p2Cluster);

  // V12.1 face-to-face: full second touch set for P2 in the top half.
  // The container is rotated 180° via CSS, so P2 (sitting opposite)
  // sees pad/buttons in their own orientation; pointer deltas are
  // inverted in the handlers below. Hidden unless setFaceToFace(true).
  const faceLayer = document.createElement('div');
  faceLayer.className = 'face-p2';
  faceLayer.setAttribute('aria-label', 'Touch-Steuerung Spieler 2 (gegenüber)');
  const facePadZone = document.createElement('div');
  facePadZone.className = 'pad-zone face-pad-zone';
  const facePadBase = document.createElement('div');
  facePadBase.className = 'pad-base';
  facePadBase.innerHTML = padBaseHTML;
  const facePadKnob = document.createElement('div');
  facePadKnob.className = 'pad-knob';
  facePadBase.appendChild(facePadKnob);
  facePadZone.appendChild(facePadBase);
  faceLayer.appendChild(facePadZone);
  const faceButtonEls = {};
  for (const id of TOUCH_BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'touch-btn btn-' + id.toLowerCase();
    b.dataset.button = id;
    b.innerHTML = touchButtonHTML(id);
    faceLayer.appendChild(b);
    faceButtonEls[id] = b;
  }
  const faceGestureZone = document.createElement('div');
  faceGestureZone.className = 'gesture-zone face-gesture-zone';
  faceGestureZone.setAttribute('aria-label', 'Wisch-Zone Spieler 2');
  faceLayer.appendChild(faceGestureZone);
  layer.appendChild(faceLayer);
  let faceMode = false;
  const faceState = { padX: 0, padY: 0, padActive: false, held: new Set() };

  const touchState = { padX: 0, padY: 0, padActive: false, held: new Set(), p2Held: new Set() };
  const pointers = new Map(); // pointerId -> {kind:'pad'|'button'|'p2', id, originX, originY}

  // --- V15 Gesten-Laufzeit ------------------------------------------------
  // Gefeuerte Gesten-Aktionen werden kurz "gelatcht" (mind. ~170ms bzw.
  // solange der Finger unten bleibt), damit readInputs sie als Level +
  // genau eine Pressed-Edge sieht – parallel zu anderen Fingern
  // (laufen + springen + angreifen gleichzeitig, echtes Multi-Touch).
  const nowMs = () => (typeof performance !== 'undefined' &&
    typeof performance.now === 'function' ? performance.now() : Date.now());
  const eventMs = e => (Number.isFinite(e?.timeStamp) && e.timeStamp > 0
    ? e.timeStamp : nowMs());
  // player -> Map(action -> {until, pointerId})
  const gestureLatch = [new Map(), new Map(), new Map(), new Map()];
  const lookLatch = [null, null, null, null]; // {action, until, pointerId}
  const dirLatch = [null, null, null, null]; // {dir, until} Wisch-Seite
  const lastTap = [null, null, null, null]; // {x, y, t} Doppeltipp
  function gestureContext(player) {
    try { return getTouchContext?.(player) || null; } catch { return null; }
  }
  function latchGestureAction(player, action, pointerId, holdMs = 170) {
    const map = gestureLatch[player];
    const prev = map.get(action);
    map.set(action, {
      until: Math.max(prev?.until || 0, nowMs() + holdMs),
      pointerId: pointerId ?? prev?.pointerId ?? null
    });
  }
  function fireGesture(player, gesture, { dir = 0, pointerId = null,
      wasSneaking = false } = {}) {
    if (!validPlayer(player) || !TOUCH_GESTURES.includes(gesture)) return [];
    const bound = actionsOf(playerAt(player).touchMap[gesture]);
    const actions = resolveGestureActions(bound, gesture,
      gestureContext(player));
    for (const action of actions) {
      if (action === 'pause') {
        if (!stillHeldActions(player).has('pause')) {
          prevHeldActions[player].add('pause');
          onPause?.();
        }
        continue;
      }
      latchGestureAction(player, action,
        gesture === 'DOUBLE_TAP' ? null : pointerId,
        gesture === 'DOUBLE_TAP' ? 150 : 180);
    }
    // Wisch seitlich: Richtung + Sprint kurz halten, damit der
    // Weitsprung in Wischrichtung geht (auch ohne Pad-Finger).
    if (gesture === 'SWIPE_SIDE' && dir !== 0) {
      dirLatch[player] = { dir, until: nowMs() + 260 };
    }
    // Wisch hoch aus dem Ducken: Sneak kurz mit-latchen, damit das
    // Spiel Backflip (Stand) bzw. Long Jump (Lauf) erkennen kann.
    if (gesture === 'SWIPE_UP' && wasSneaking && actions.includes('jump')) {
      latchGestureAction(player, 'sneak', pointerId, 200);
    }
    return actions;
  }
  function activeGestureActions(player) {
    const out = new Set();
    const now = nowMs();
    for (const [action, latch] of gestureLatch[player]) {
      if (latch.until > now ||
          (latch.pointerId !== null && pointers.has(latch.pointerId))) {
        out.add(action);
      } else gestureLatch[player].delete(action);
    }
    const look = lookLatch[player];
    if (look && (look.until > now ||
        (look.pointerId !== null && pointers.has(look.pointerId)))) {
      out.add(look.action);
    } else if (look) lookLatch[player] = null;
    return out;
  }
  // Finger losgelassen: Latches dieses Fingers laufen noch kurz nach
  // (Pressed-Edge + Richtungsangriff beim Loslassen sicher treffen).
  function releaseGesturePointer(pointerId) {
    // Wurde die Geste schon von readInputs gelesen, endet sie mit dem
    // Finger (wie ein Button). Nur ein Flick, der vor dem naechsten
    // Frame schon losgelassen wurde, laeuft kurz nach, damit seine
    // Pressed-Edge nicht verloren geht. Blick-Ziel laeuft immer kurz
    // nach: der Richtungsangriff liest es im Loslass-Frame.
    for (const map of gestureLatch) {
      for (const latch of map.values()) {
        if (latch.pointerId === pointerId) {
          latch.until = latch.consumed
            ? Math.min(latch.until, nowMs())
            : Math.max(latch.until, nowMs() + 110);
          latch.pointerId = null;
        }
      }
    }
    for (let i = 0; i < lookLatch.length; i++) {
      if (lookLatch[i]?.pointerId === pointerId) {
        lookLatch[i].until = Math.max(lookLatch[i].until, nowMs() + 170);
        lookLatch[i].pointerId = null;
      }
    }
  }
  const padSneaking = state => state.padActive && state.padY > 0.5 &&
    state.padY > Math.abs(state.padX) * 1.15;
  // Bewegungs-Tracking je Finger: Samples der letzten 260ms, Flick =
  // classifyTouchGesture ueber das Fenster. Nach einem Wisch wird neu
  // "scharf" gestellt (Samples leeren), langsames Schieben segmentiert
  // sich selbst weg. Rueckgabe: gefeuerte Geste oder null.
  function trackGestureMove(p, clientX, clientY, ts, { invert = false,
      player, surface, buttonId = null } = {}) {
    if (!p.gSamples) p.gSamples = [{ x: clientX, y: clientY, t: ts }];
    p.gSamples.push({ x: clientX, y: clientY, t: ts });
    while (p.gSamples.length > 2 &&
        ts - p.gSamples[0].t > 260) {
      p.gSamples.shift();
    }
    const first = p.gSamples[0];
    let dx = clientX - first.x, dy = clientY - first.y;
    if (invert) { dx = -dx; dy = -dy; }
    const dtMs = Math.max(1, ts - first.t);
    const velocity = Math.hypot(dx, dy) / dtMs;
    const hit = classifyTouchGesture({ dx, dy, dtMs, velocity });
    if (!hit) return null;
    // Pad-Wisch seitlich nur aus dem Lauf heraus (Pad schon seitlich
    // ausgelenkt): das erste schnelle Rausschieben ist Sprint, kein
    // Weitsprung. Auf Buttons/Wisch-Zone geht seitlich immer.
    if (surface === 'pad' && hit.gesture === 'SWIPE_SIDE') {
      const state = player === 1 && p.kind === 'facePad' ? faceState : touchState;
      const running = ts - (p.downT || ts) > 200 &&
        Math.sign(state.padX) === hit.dir && Math.abs(state.padX) > 0.5;
      if (!running) { p.gSamples = [{ x: clientX, y: clientY, t: ts }]; return null; }
    }
    p.gSamples = [{ x: clientX, y: clientY, t: ts }];
    p.gestureFired = hit.gesture;
    // Wisch auf dem Angriff-Button zielt den Richtungsangriff statt
    // eine Gesten-Aktion zu feuern (Loslassen = Schlag in die Richtung).
    const bound = buttonId
      ? actionsOf(playerAt(player).touchMap[buttonId]) : [];
    if (buttonId && bound.includes('push')) {
      const look = hit.gesture === 'SWIPE_UP' ? 'lookUp'
        : hit.gesture === 'SWIPE_DOWN' ? 'lookDown'
        : hit.dir < 0 ? 'lookLeft' : 'lookRight';
      lookLatch[player] = { action: look, until: nowMs() + 150,
        pointerId: p.pointerId ?? null };
      return hit.gesture;
    }
    fireGesture(player, hit.gesture, {
      dir: hit.dir, pointerId: p.pointerId ?? null,
      wasSneaking: !!p.wasSneaking
    });
    return hit.gesture;
  }
  // Doppeltipp-Pruefung beim Aufsetzen (Pad/Wisch-Zone/Angriff-Button).
  function noteTapDown(p, player, clientX, clientY, ts) {
    p.downT = ts; p.downX = clientX; p.downY = clientY;
    p.gSamples = [{ x: clientX, y: clientY, t: ts }];
    p.gestureFired = null; p.doubleFired = false;
    if (isDoubleTap(lastTap[player], { x: clientX, y: clientY, t: ts })) {
      lastTap[player] = null;
      p.doubleFired = true;
      fireGesture(player, 'DOUBLE_TAP', {});
      return true;
    }
    return false;
  }
  function noteTapUp(p, player, clientX, clientY, ts) {
    if (p.doubleFired || p.gestureFired) return;
    if (ts - (p.downT || ts) <= TOUCH_GESTURE_TUNING.tapMaxMs &&
        Math.hypot(clientX - (p.downX ?? clientX),
          clientY - (p.downY ?? clientY)) <= TOUCH_GESTURE_TUNING.tapMaxPx) {
      lastTap[player] = { x: p.downX ?? clientX, y: p.downY ?? clientY, t: ts };
    }
  }

  function actionName(id) {
    return (KEY_ACTIONS.find(a => a.id === id) || {}).name || (id ? id : '—');
  }
  // V15 Mindest-Tap-Flaechen (px, vor Face-Skalierung): Haupt-Buttons
  // gross, Rand-Buttons nie unter 44px Hoehe (Apple-HIG-Minimum), auch
  // wenn Layout-Slider klein eingestellt sind.
  const TOUCH_MIN_PX = { PUSH: 76, A: 64, Y: 64, X: 56 };
  const TOUCH_PILLS = ['B', 'ITEM', 'MAP', 'PAUSE', 'LOOK_L', 'LOOK_R'];
  function paintTouchButton(el, id, bound, prefix = '') {
    const first = bound[0];
    const role = TOUCH_ACTION_LABELS[first] || TOUCH_BUTTON_ROLES[id] || {};
    const letter = el.querySelector('.btn-letter');
    if (letter) letter.textContent = first ? (role.icon || first) : '—';
    const label = el.querySelector('.btn-action');
    if (label) {
      label.textContent = first
        ? (role.label || actionName(first)) +
          (bound.length > 1 ? ` +${bound.length - 1}` : '')
        : 'frei';
    }
    const hint = el.querySelector('.btn-hint');
    if (hint) {
      hint.textContent =
        first === 'push' ? 'Halten: Schild'
        : first === 'jump' ? 'Halten: Gleiten'
        : first === 'action' ? 'Halten: Charge' : '';
    }
    el.setAttribute('aria-label',
      `${prefix}${TOUCH_BUTTON_ROLES[id]?.label || id}: ` +
      `${bound.map(actionName).join(', ') || 'nicht belegt'}`);
    el.classList.toggle('btn-unbound', !bound.length);
  }
  // Pad-Position (% der Buehne) -> % innerhalb der 46%-Pad-Zone.
  function zoneLocalX(stagePercentX, layout = settings.layout) {
    const zoneLeft = layout.pad.x <= 50 ? 0 : 54;
    return ((stagePercentX - zoneLeft) / 46) * 100;
  }
  function applyLayout() {
    // V13.1: auch zur Laufzeit nie auf korruptem Layout crashen
    // (loadSettings sanitisiert schon; das hier ist das Netz darunter).
    const layout = settings.layout = sanitizeLayout(settings.layout);
    const rect = stage.getBoundingClientRect();
    const base = Math.min(rect.width, rect.height * 1.6) * 0.115 * layout.scale;
    const padPx = Math.max(96, base * 1.9 * layout.pad.size);
    padBase.style.width = padBase.style.height = `${padPx}px`;
    padBase.style.left = `${zoneLocalX(layout.pad.x, layout)}%`;
    padBase.style.top = `${layout.pad.y}%`;
    padBase.style.opacity = layout.opacity;
    // V15 Zonen: Joystick-Haelfte = Seite der Pad-Position, Wisch-Zone
    // auf der anderen Haelfte (gespiegeltes Layout dreht beides mit).
    const padLeft = layout.pad.x <= 50;
    for (const [zone, isPad] of [[padZone, true], [gestureZone, false],
                                 [facePadZone, true], [faceGestureZone, false]]) {
      const onLeft = isPad ? padLeft : !padLeft;
      zone.style.left = onLeft ? '0%' : '54%';
      zone.style.width = '46%';
    }
    // V12.1: P2 face set mirrors the same layout inside the rotated
    // top half; P1 buttons remap into the bottom half (y 50..100%).
    facePadBase.style.width = facePadBase.style.height =
      `${Math.max(84, base * 1.9 * layout.pad.size * 0.85)}px`;
    facePadBase.style.left = `${zoneLocalX(layout.pad.x, layout)}%`;
    facePadBase.style.top = `${layout.pad.y}%`;
    facePadBase.style.opacity = layout.opacity;
    for (const id of TOUCH_BUTTONS) {
      const pos = layout.buttons[id];
      const el = buttonEls[id];
      const pill = TOUCH_PILLS.includes(id);
      const faceScale = faceMode ? 0.85 : 1;
      let size = base * pos.size * (pill ? 1.25 : 1) * faceScale;
      size = Math.max(size, (TOUCH_MIN_PX[id] || 56) * faceScale);
      const height = pill ? Math.max(44 * faceScale, size * 0.72) : size;
      el.style.width = `${size}px`;
      el.style.height = `${height}px`;
      el.style.left = `${pos.x}%`;
      el.style.top = `${faceMode ? 50 + pos.y / 2 : pos.y}%`;
      el.style.opacity = layout.opacity;
      paintTouchButton(el, id,
        actionsOf(playerAt(touchOwner() ?? 0).touchMap[id]));
      const fel = faceButtonEls[id];
      fel.style.width = `${size}px`;
      fel.style.height = `${height}px`;
      fel.style.left = `${pos.x}%`;
      fel.style.top = `${pos.y}%`;
      fel.style.opacity = layout.opacity;
      paintTouchButton(fel, id, actionsOf(playerAt(1).touchMap[id]),
        'Spieler 2 ');
    }
  }

  // Joystick-Wert mit radialer Deadzone (18%): darunter exakt 0,
  // darueber neu skaliert, voller Ausschlag = 1 (Sprint ab 0.88).
  function knobValue(dx, dy, baseEl) {
    const max = (baseEl.offsetWidth / 2) * 0.62;
    const len = Math.hypot(dx, dy);
    const cl = len > max ? max / len : 1;
    let nx = max > 0 ? (dx * cl) / max : 0;
    let ny = max > 0 ? (dy * cl) / max : 0;
    const mag = Math.hypot(nx, ny);
    if (mag < 0.18) { nx = 0; ny = 0; }
    else {
      const scaled = Math.min(1, (mag - 0.18) / 0.82) / mag;
      nx *= scaled; ny *= scaled;
    }
    return { x: nx, y: ny, knobX: dx * cl, knobY: dy * cl };
  }
  function setKnob(dx, dy) {
    const v = knobValue(dx, dy, padBase);
    padKnob.style.transform =
      `translate(calc(-50% + ${v.knobX}px), calc(-50% + ${v.knobY}px))`;
    touchState.padX = v.x;
    touchState.padY = v.y;
    padBase.classList.toggle('sprint', Math.abs(v.x) > 0.88);
    padBase.classList.toggle('sneaking', padSneaking(touchState));
  }
  function resetPad() {
    touchState.padActive = false;
    touchState.padX = 0; touchState.padY = 0;
    padBase.classList.remove('active');
    padBase.classList.remove('sprint');
    padBase.classList.remove('sneaking');
    padBase.style.left = `${zoneLocalX(settings.layout.pad.x)}%`;
    padBase.style.top = `${settings.layout.pad.y}%`;
    padKnob.style.transform = 'translate(-50%, -50%)';
  }

  // Floating pad: appears where the thumb lands in the pad half and
  // follows the thumb once it pushes past the rim. Flicks on the pad
  // fire gestures (up/down/double-tap; side only out of a run).
  padZone.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { padZone.setPointerCapture(e.pointerId); } catch { /* stub */ }
    const rect = padZone.getBoundingClientRect();
    const p = { kind: 'pad', el: padZone, pointerId: e.pointerId,
      originX: e.clientX, originY: e.clientY, wasSneaking: false };
    pointers.set(e.pointerId, p);
    touchState.padActive = true;
    padBase.classList.add('active');
    padBase.style.left = `${((e.clientX - rect.left) / rect.width) * 100}%`;
    padBase.style.top = `${((e.clientY - rect.top) / rect.height) * 100}%`;
    setKnob(0, 0);
    const owner = touchOwner();
    if (owner !== null) noteTapDown(p, owner, e.clientX, e.clientY, eventMs(e));
    else { p.downT = eventMs(e); p.gSamples = [{ x: e.clientX, y: e.clientY, t: p.downT }]; }
  });
  padZone.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p || p.kind !== 'pad') return;
    e.preventDefault();
    p.wasSneaking = padSneaking(touchState);
    let dx = e.clientX - p.originX;
    let dy = e.clientY - p.originY;
    const radius = padBase.offsetWidth / 2;
    const len = Math.hypot(dx, dy);
    if (len > radius) {
      // Base follows the thumb so the pad never "runs away" from it.
      const shift = len - radius;
      p.originX += (dx / len) * shift;
      p.originY += (dy / len) * shift;
      const rect = padZone.getBoundingClientRect();
      padBase.style.left = `${((p.originX - rect.left) / rect.width) * 100}%`;
      padBase.style.top = `${((p.originY - rect.top) / rect.height) * 100}%`;
      dx = e.clientX - p.originX;
      dy = e.clientY - p.originY;
    }
    setKnob(dx, dy);
    const owner = touchOwner();
    if (owner !== null) {
      trackGestureMove(p, e.clientX, e.clientY, eventMs(e),
        { player: owner, surface: 'pad' });
    }
  });
  const endPad = (e, isUp = false) => {
    const p = pointers.get(e.pointerId);
    if (p?.kind === 'pad') {
      pointers.delete(e.pointerId);
      releaseGesturePointer(e.pointerId);
      const owner = touchOwner();
      if (owner !== null && isUp) {
        noteTapUp(p, owner, e.clientX, e.clientY, eventMs(e));
      }
      resetPad();
    }
  };
  padZone.addEventListener('pointerup', e => endPad(e, true));
  padZone.addEventListener('pointercancel', endPad);
  padZone.addEventListener('lostpointercapture', endPad);

  // Wisch-Zone (Button-Haelfte, unter den Buttons): Gesten + Doppeltipp
  // neben den Buttons, eigener Finger parallel zu Pad/Buttons.
  function wireGestureZone(zone, kind, playerOf, invert) {
    zone.addEventListener('pointerdown', e => {
      if (kind === 'faceGesture' && !faceMode) return;
      e.preventDefault();
      try { zone.setPointerCapture(e.pointerId); } catch { /* stub */ }
      const p = { kind, el: zone, pointerId: e.pointerId,
        originX: e.clientX, originY: e.clientY,
        wasSneaking: kind === 'faceGesture'
          ? padSneaking(faceState) : padSneaking(touchState) };
      pointers.set(e.pointerId, p);
      const player = playerOf();
      if (player !== null) noteTapDown(p, player, e.clientX, e.clientY, eventMs(e));
    });
    zone.addEventListener('pointermove', e => {
      const p = pointers.get(e.pointerId);
      if (!p || p.kind !== kind) return;
      e.preventDefault();
      const player = playerOf();
      if (player !== null) {
        trackGestureMove(p, e.clientX, e.clientY, eventMs(e),
          { player, surface: 'zone', invert });
      }
    });
    const end = (e, isUp = false) => {
      const p = pointers.get(e.pointerId);
      if (!p || p.kind !== kind) return;
      pointers.delete(e.pointerId);
      releaseGesturePointer(e.pointerId);
      const player = playerOf();
      if (player !== null && isUp) {
        noteTapUp(p, player, e.clientX, e.clientY, eventMs(e));
      }
    };
    zone.addEventListener('pointerup', e => end(e, true));
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
    zone.addEventListener('contextmenu', e => e.preventDefault());
  }
  wireGestureZone(gestureZone, 'gesture', () => touchOwner(), false);
  wireGestureZone(faceGestureZone, 'faceGesture', () => 1, true);
  // iOS Safari/Android Chrome: kein Scroll/Zoom/Pinch in der Touch-
  // Ebene (touch-action:none in CSS + diese Sperren als Netz darunter).
  if (typeof layer.addEventListener === 'function') {
    layer.addEventListener('touchmove', e => e.preventDefault(),
      { passive: false });
    layer.addEventListener('gesturestart', e => e.preventDefault());
    layer.addEventListener('dblclick', e => e.preventDefault());
    layer.addEventListener('contextmenu', e => e.preventDefault());
  }

  // Buttons: each pointer tracked separately -> true multi-touch
  // (Pad-Finger + Sprung + Angriff gleichzeitig). Wisch auf den
  // Haupt-Buttons feuert Gesten; Wisch auf Angriff zielt den
  // Richtungsangriff; Doppeltipp auf Angriff = Spezial zusaetzlich
  // (nicht auf Sprung – Dreifachsprung-Tippen bleibt sauber).
  const GESTURE_BUTTONS = ['PUSH', 'A', 'Y', 'X', 'B'];
  function wireTouchButtons(els, kind, heldSet, playerOf, invert) {
    for (const id of TOUCH_BUTTONS) {
      const el = els[id];
      el.addEventListener('pointerdown', e => {
        if (kind === 'faceButton' && !faceMode) return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch { /* stub */ }
        const player = playerOf() ?? 0;
        const p = { kind, id, el, pointerId: e.pointerId,
          originX: e.clientX, originY: e.clientY,
          wasSneaking: kind === 'faceButton'
            ? padSneaking(faceState) : padSneaking(touchState) };
        pointers.set(e.pointerId, p);
        // Pause stacked on several buttons/inputs fires once per press:
        // if pause is already held via any input, this tap adds no edge.
        // Seeding prevHeldActions keeps readInputs from firing it again.
        const pauseAlreadyHeld = stillHeldActions(player).has('pause');
        heldSet.add(id);
        el.classList.add('pressed');
        if (typeof setTimeout === 'function') {
          p.holdTimer = setTimeout(() => el.classList.add('holding'), 220);
          p.holdTimer?.unref?.();
        }
        if (playerOf() !== null && !pauseAlreadyHeld &&
            actionsOf(playerAt(player).touchMap[id]).includes('pause')) {
          prevHeldActions[player].add('pause');
          onPause?.();
        }
        if (id === 'PUSH' && playerOf() !== null) {
          noteTapDown(p, player, e.clientX, e.clientY, eventMs(e));
        } else {
          p.downT = eventMs(e);
          p.gSamples = [{ x: e.clientX, y: e.clientY, t: p.downT }];
        }
      });
      el.addEventListener('pointermove', e => {
        const p = pointers.get(e.pointerId);
        if (!p || p.kind !== kind || p.id !== id) return;
        e.preventDefault();
        if (!GESTURE_BUTTONS.includes(id)) return;
        const player = playerOf();
        if (player === null) return;
        p.wasSneaking = kind === 'faceButton'
          ? padSneaking(faceState) : padSneaking(touchState);
        trackGestureMove(p, e.clientX, e.clientY, eventMs(e),
          { player, surface: 'button', buttonId: id, invert });
      });
      const release = (e, isUp = false) => {
        const p = pointers.get(e.pointerId);
        if (p?.kind === kind && p.id === id) {
          pointers.delete(e.pointerId);
          releaseGesturePointer(e.pointerId);
          if (p.holdTimer) clearTimeout(p.holdTimer);
          const player = playerOf();
          if (id === 'PUSH' && player !== null && isUp) {
            noteTapUp(p, player, e.clientX, e.clientY, eventMs(e));
          }
        }
        if (![...pointers.values()].some(q => q.kind === kind && q.id === id)) {
          heldSet.delete(id);
          el.classList.remove('pressed');
          el.classList.remove('holding');
        }
      };
      el.addEventListener('pointerup', e => release(e, true));
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
      el.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  wireTouchButtons(buttonEls, 'button', touchState.held,
    () => touchOwner(), false);
  wireTouchButtons(faceButtonEls, 'faceButton', faceState.held,
    () => 1, true);
  p2Cluster.querySelectorAll('button').forEach(el => {
    const action = el.dataset.p2;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch { /* stub */ }
      pointers.set(e.pointerId, { kind: 'p2', id: action, el });
      touchState.p2Held.add(action);
      el.classList.add('pressed');
      noteP2TouchActivity(); // P2 touch wins over a held P2 pad
    });
    const release = e => {
      if (pointers.get(e.pointerId)?.id === action) pointers.delete(e.pointerId);
      // Only drop the action when no other finger still holds it.
      if (![...pointers.values()].some(p => p.kind === 'p2' && p.id === action)) {
        touchState.p2Held.delete(action);
        el.classList.remove('pressed');
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', e => e.preventDefault());
  });

  // V12.1 face-to-face P2 handlers: own pointers (kind facePad/
  // faceButton), never mixed with P1 fingers. Deltas are inverted
  // because P2 sits opposite; base position uses rotated local %.
  // V15: gleiche Gesten wie P1, in P2-Blickrichtung (invertiert).
  function setFaceKnob(dx, dy) {
    const v = knobValue(dx, dy, facePadBase);
    facePadKnob.style.transform =
      `translate(calc(-50% + ${v.knobX}px), calc(-50% + ${v.knobY}px))`;
    faceState.padX = v.x;
    faceState.padY = v.y;
    facePadBase.classList.toggle('sprint', Math.abs(v.x) > 0.88);
    facePadBase.classList.toggle('sneaking', padSneaking(faceState));
  }
  function resetFacePad() {
    faceState.padActive = false;
    faceState.padX = 0; faceState.padY = 0;
    facePadBase.classList.remove('active');
    facePadBase.classList.remove('sprint');
    facePadBase.classList.remove('sneaking');
    facePadBase.style.left = `${zoneLocalX(settings.layout.pad.x)}%`;
    facePadBase.style.top = `${settings.layout.pad.y}%`;
    facePadKnob.style.transform = 'translate(-50%, -50%)';
  }
  facePadZone.addEventListener('pointerdown', e => {
    if (!faceMode) return;
    e.preventDefault();
    try { facePadZone.setPointerCapture(e.pointerId); } catch { /* stub */ }
    const p = { kind: 'facePad', el: facePadZone, pointerId: e.pointerId,
      originX: e.clientX, originY: e.clientY, wasSneaking: false };
    pointers.set(e.pointerId, p);
    faceState.padActive = true;
    facePadBase.classList.add('active');
    const pct = faceLocalPercent(e.clientX, e.clientY, stage.getBoundingClientRect());
    facePadBase.style.left = `${zoneLocalX(pct.x)}%`;
    facePadBase.style.top = `${pct.y}%`;
    setFaceKnob(0, 0);
    noteTapDown(p, 1, e.clientX, e.clientY, eventMs(e));
  });
  facePadZone.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p || p.kind !== 'facePad') return;
    e.preventDefault();
    p.wasSneaking = padSneaking(faceState);
    let d = rotatedDelta(e.clientX - p.originX, e.clientY - p.originY);
    const radius = facePadBase.offsetWidth / 2;
    const len = Math.hypot(d.x, d.y);
    if (len > radius) {
      const shift = len - radius;
      p.originX -= (d.x / len) * shift;
      p.originY -= (d.y / len) * shift;
      const pct = faceLocalPercent(p.originX, p.originY, stage.getBoundingClientRect());
      facePadBase.style.left = `${zoneLocalX(pct.x)}%`;
      facePadBase.style.top = `${pct.y}%`;
      d = rotatedDelta(e.clientX - p.originX, e.clientY - p.originY);
    }
    setFaceKnob(d.x, d.y);
    trackGestureMove(p, e.clientX, e.clientY, eventMs(e),
      { player: 1, surface: 'pad', invert: true });
  });
  const endFacePad = (e, isUp = false) => {
    const p = pointers.get(e.pointerId);
    if (p?.kind === 'facePad') {
      pointers.delete(e.pointerId);
      releaseGesturePointer(e.pointerId);
      if (isUp) {
        noteTapUp(p, 1, e.clientX, e.clientY, eventMs(e));
      }
      resetFacePad();
    }
  };
  facePadZone.addEventListener('pointerup', e => endFacePad(e, true));
  facePadZone.addEventListener('pointercancel', endFacePad);
  facePadZone.addEventListener('lostpointercapture', endFacePad);

  // --- Input device manager (V8.2): seamless touch <-> gamepad swap ------
  // Rules (also the contract for main.js):
  // * Touch visibility 'auto' follows P1's device: connecting the P1 pad
  //   or its first real activity hides the touch layer, a touch/pen tap
  //   or losing the P1 pad shows it again immediately (the layer fades
  //   via its CSS opacity transition). 'on' never hides, 'off' never
  //   shows; the editor always shows its own elements. This works the
  //   same in game, menu, pause, select and online, because detection
  //   runs on events + a polling interval, not only in readInputs.
  // * Keyboard is neutral: a keypress becomes the reported active device
  //   but never shows/hides touch and never mutes the pad. Hiding touch
  //   on a keypress would strand keyboard+touchscreen users, and showing
  //   it would fight a gamepad user who taps a key. Only touch vs.
  //   gamepad drives visibility. (Keyboard held-state lives in main.js;
  //   onInputDeviceChange lets main clear its keys on a switch/blur.)
  // * No stuck/double inputs on a switch: the old device's held inputs
  //   are released. Touch pointers are dropped (the finger must tap
  //   again; a still-down finger cannot re-trigger). Pad buttons and
  //   stick directions held at the switch are suppressed until they
  //   return to neutral; a fresh button works at once and switches back.
  //   Edge state is reconciled, so a held button neither re-fires its
  //   *Pressed flag nor eats the next fresh press after a reconnect.
  // * The press that wakes/connects a pad is seeded: it counts as held
  //   but fires no jump/pause edge.
  // * Slots are stable: pads take device slots 0-3 in connect order and
  //   keep them (no promotion mid-match). Which PLAYER a slot drives is
  //   the device assignment (default gamepad-0 -> P1, -1 -> P2, -2 -> P3,
  //   -3 -> P4); an unassigned slot drives nobody and never hides touch.
  //   Only a pad assigned to P1 hides P1's touch controls; the P2 pad
  //   only releases the P2 touch cluster.
  // * V11 keyboard: readInputs now also merges the keyboard halves
  //   (keyboard-left / keyboard-right, per-player keyMap). A physical
  //   code is claimed by the first player (P1..P4) whose map contains it,
  //   so one key never drives two players even with cross-half binds.
  //   Pause from the keyboard still does NOT fire onPause here (main.js
  //   toggles KeyP itself; firing here too would double-toggle).
  // * Detection: gamepadconnected/gamepaddisconnected events plus a
  //   polling fallback (interval, every readInputs, focus/visibility),
  //   because iOS Safari fires the events unreliably. pollGamepads() is
  //   public so main.js can force a check from its own loop.
  let activeDevice = null; // 'touch' | 'gamepad' | 'keyboard' | null
  let gamepadDrivesP1 = false; // visibility driver in 'auto' mode
  let editorIsOpen = false;
  const slotDevice = [null, null, null, null]; // per player: 'touch' | 'gamepad' | null
  const deviceListeners = new Set();
  if (typeof onInputDeviceChange === 'function') deviceListeners.add(onInputDeviceChange);
  const captureListeners = new Set();
  if (typeof onCaptureChange === 'function') captureListeners.add(onCaptureChange);
  let editorBridge = null; // set while the editor is open (capture API)
  const knownPads = new Map(); // gamepad.index -> {slot, id, fromEvent, missing, lastPad}
  let padSnapshot = new Map(); // gamepad.index -> pad (last poll)
  const padPrev = [new Set(), new Set(), new Set(), new Set()]; // edge state per device slot
  const padSuppressed = [new Set(), new Set(), new Set(), new Set()]; // held-at-switch inputs per slot
  const prevHeldActions = [new Set(), new Set(), new Set(), new Set()]; // per player
  const keysDown = new Set(); // held keyboard codes (both halves)
  const suppressedKeys = new Set(); // held at a switch/capture: ignored until keyup

  // --- V11 Teil E: stick deadzone/calibration + viz state -----------------
  // players[i].sticks = {deadzone:{left,right} (0..0.4, default 0.15),
  // calibration:{left:{x,y},right:{x,y}} centre offsets}. Applied to
  // movement, right-stick look, activity detection and visualisation.
  const normalizeStick = stick =>
    stick === 'left' || stick === 'l' || stick === 0 ? 'left'
      : stick === 'right' || stick === 'r' || stick === 1 ? 'right' : null;
  function stickSettings(playerIndex) {
    const pl = playerAt(playerIndex);
    if (!pl.sticks || typeof pl.sticks !== 'object') pl.sticks = defaultStickSettings();
    const s = pl.sticks;
    s.deadzone = s.deadzone || {};
    s.calibration = s.calibration || {};
    for (const stick of ['left', 'right']) {
      s.deadzone[stick] = clampDeadzone(
        s.deadzone[stick] === undefined ? DEFAULT_DEADZONE : s.deadzone[stick]);
      s.calibration[stick] = s.calibration[stick] || { x: 0, y: 0 };
      for (const axis of ['x', 'y']) {
        const v = Number(s.calibration[stick][axis]);
        s.calibration[stick][axis] = Number.isFinite(v)
          ? Math.max(-0.5, Math.min(0.5, v)) : 0;
      }
    }
    return s;
  }
  // First gamepad slot assigned to the player that actually has a pad;
  // falls back to the first assigned slot (or null).
  function padSlotForPlayer(playerIndex) {
    const assigned = playerAt(playerIndex).devices
      .filter(d => d.startsWith('gamepad-'))
      .map(d => Number(d.slice('gamepad-'.length)));
    return assigned.find(slot => padForSlot(slot)) ?? assigned[0] ?? null;
  }
  function processedStick(playerIndex, pad, stick) {
    if (!pad) return { x: 0, y: 0, rawX: 0, rawY: 0 };
    const base = stick === 'left' ? 0 : 2;
    const rawX = pad.axes[base] || 0, rawY = pad.axes[base + 1] || 0;
    const s = stickSettings(playerIndex);
    return {
      x: processStickAxis(rawX, s.calibration[stick].x, s.deadzone[stick]),
      y: processStickAxis(rawY, s.calibration[stick].y, s.deadzone[stick]),
      rawX, rawY
    };
  }
  // Stick state for a slot's owner (default settings when unassigned).
  function slotSticks(slot, pad) {
    const owner = gamepadOwner(slot);
    const player = owner === null ? 0 : owner;
    if (owner === null) {
      const raw = base => ({
        x: applyDeadzone(pad?.axes[base] || 0),
        y: applyDeadzone(pad?.axes[base + 1] || 0),
        rawX: pad?.axes[base] || 0, rawY: pad?.axes[base + 1] || 0
      });
      return { left: raw(0), right: raw(2) };
    }
    return {
      left: processedStick(player, pad, 'left'),
      right: processedStick(player, pad, 'right')
    };
  }
  // getStickState(player) -> {left:{x,y,rawX,rawY}, right:{…}} with
  // calibration + deadzone applied to x/y; zeros without a pad.
  function getStickState(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    pollGamepads();
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    return {
      left: processedStick(playerIndex, pad, 'left'),
      right: processedStick(playerIndex, pad, 'right')
    };
  }
  function getDeadzone(playerIndex, stick) {
    const s = normalizeStick(stick);
    return validPlayer(playerIndex) && s
      ? stickSettings(playerIndex).deadzone[s] : null;
  }
  // setDeadzone(player, stick, value 0..0.4) -> clamped value or null.
  function setDeadzone(playerIndex, stick, value) {
    const s = normalizeStick(stick);
    if (!validPlayer(playerIndex) || !s || !Number.isFinite(Number(value))) return null;
    stickSettings(playerIndex).deadzone[s] = clampDeadzone(value);
    save();
    return stickSettings(playerIndex).deadzone[s];
  }
  // calibrateStick(player, stick): the stick's current raw position
  // becomes the centre (offset clamped to ±0.5). Returns the offset
  // {x,y}, or null when invalid / no pad connected for that player.
  function calibrateStick(playerIndex, stick) {
    const s = normalizeStick(stick);
    if (!validPlayer(playerIndex) || !s) return null;
    pollGamepads();
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    if (!pad) return null;
    const base = s === 'left' ? 0 : 2;
    const clampOffset = v => Math.max(-0.5, Math.min(0.5, Number(v) || 0));
    const offset = {
      x: clampOffset(pad.axes[base] || 0),
      y: clampOffset(pad.axes[base + 1] || 0)
    };
    stickSettings(playerIndex).calibration[s] = { ...offset };
    save();
    return offset;
  }
  // resetCalibration(player): both centre offsets back to zero
  // (deadzone values are kept; the editor sliders own those).
  function resetCalibration(playerIndex) {
    if (!validPlayer(playerIndex)) return false;
    stickSettings(playerIndex).calibration =
      { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };
    save();
    return true;
  }
  // Active pseudo/combo inputs on a pad right now (before suppression):
  // stickDown/stickUp (left stick), the ONE dominant rstick direction,
  // and every combo in the owner's padMap whose buttons are all held.
  function activePadPseudo(slot, pad) {
    const out = new Set();
    if (!pad) return out;
    const sticks = slotSticks(slot, pad);
    if (sticks.left.y > 0.55) out.add('stickDown');
    if (sticks.left.y < -0.55) out.add('stickUp');
    const look = dominantLookDirection(sticks.right.x, sticks.right.y);
    if (look) out.add(RSTICK_INPUTS[look]);
    const owner = gamepadOwner(slot);
    if (owner !== null) {
      for (const key of Object.keys(playerAt(owner).padMap)) {
        const parts = comboParts(key);
        if (parts && parts.every(p => pad.buttons[Number(p)]?.pressed)) {
          out.add(key);
        }
      }
    }
    return out;
  }
  const padComboSuppressed = (slot, key) =>
    (comboParts(key) || []).some(p => padSuppressed[slot].has(Number(p)));

  // --- V11 Teil G: controller type per player ------------------------------
  // players[i].controllerType = selection ('auto' | concrete type, saved),
  // players[i].detectedControllerType = last recognised concrete type
  // (saved, null until a known pad was seen). Effective type: manual
  // selection wins; in 'auto' the connected pad's detected type wins,
  // then the last detected type, then 'switch' (legacy fallback for
  // no/unknown pads — an unrecognised pad never flips labels/mapping).
  // Applying an effective type remaps the padMap ONLY while it is still
  // an untouched default preset (defaultPadMapType); a customised map
  // keeps every bind (only missing preset keys are pinned to null so a
  // reload cannot inject the new type's defaults into it).
  // applyControllerPreset() is the explicit force-overwrite.
  const controllerSelection = playerIndex => {
    const selection = playerAt(playerIndex).controllerType;
    return CONTROLLER_TYPE_OPTIONS.includes(selection) ? selection : 'auto';
  };
  const detectedTypeOf = playerIndex => {
    const detected = playerAt(playerIndex).detectedControllerType;
    return CONTROLLER_TYPE_IDS.includes(detected) ? detected : null;
  };
  function effectiveControllerType(playerIndex) {
    const selection = controllerSelection(playerIndex);
    if (selection !== 'auto') return selection;
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    const live = pad ? detectControllerType(pad.id) : 'generic';
    if (live !== 'generic') return live;
    return detectedTypeOf(playerIndex) || 'switch';
  }
  // Last effective type applied per player (editor refresh / change flag).
  const appliedControllerType = [0, 1, 2, 3].map(i =>
    controllerSelection(i) !== 'auto' ? controllerSelection(i)
      : detectedTypeOf(i) || 'switch');
  function applyEffectiveControllerType(playerIndex, effective) {
    const pl = playerAt(playerIndex);
    const previousEffective = appliedControllerType[playerIndex];
    let remapped = false, preservedCustom = false, changed = false;
    if (defaultPadMapType(pl.padMap) !== null) {
      if (!padMapsEqual(pl.padMap, defaultPadMapFor(effective))) {
        pl.padMap = defaultPadMapFor(effective);
        remapped = true; changed = true;
      }
    } else {
      preservedCustom = true;
      for (const key of Object.keys(defaultPadMapFor(effective))) {
        if (!(key in pl.padMap)) { pl.padMap[key] = null; changed = true; }
      }
    }
    appliedControllerType[playerIndex] = effective;
    if (changed) save();
    return {
      effective, previousEffective, remapped, preservedCustom,
      changed: changed || previousEffective !== effective
    };
  }
  // Sync the detected type from the player's connected pad. A generic/
  // unknown id changes nothing (last known type / Switch fallback
  // stays). In 'auto' a recognised pad also applies its preset to an
  // untouched default map. Returns an info object or null (no pad).
  function syncDetectedControllerType(playerIndex) {
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    if (!pad) return null;
    const detected = detectControllerType(pad.id);
    if (detected === 'generic') {
      return {
        detected, effective: effectiveControllerType(playerIndex),
        remapped: false, preservedCustom: false, changed: false
      };
    }
    const pl = playerAt(playerIndex);
    const detectedChanged = pl.detectedControllerType !== detected;
    if (detectedChanged) pl.detectedControllerType = detected;
    const info = controllerSelection(playerIndex) === 'auto'
      ? applyEffectiveControllerType(playerIndex, detected)
      : {
          effective: controllerSelection(playerIndex),
          previousEffective: appliedControllerType[playerIndex],
          remapped: false, preservedCustom: false, changed: false
        };
    if (detectedChanged) save();
    return { detected, ...info };
  }
  function refreshEditorControllerType(playerIndex) {
    if (editorBridge && playerIndex === editorPlayer) {
      editorBridge.refreshControllerType?.();
    }
  }
  // Internal setter returning full info for the editor status line.
  function setControllerTypeInternal(playerIndex, selection,
    { refreshEditor = true } = {}) {
    if (!validPlayer(playerIndex) ||
        !CONTROLLER_TYPE_OPTIONS.includes(selection)) return null;
    playerAt(playerIndex).controllerType = selection;
    let info = null;
    if (selection === 'auto') info = syncDetectedControllerType(playerIndex);
    const effective = effectiveControllerType(playerIndex);
    const applied = applyEffectiveControllerType(playerIndex, effective);
    save();
    if (refreshEditor) refreshEditorControllerType(playerIndex);
    return {
      selection, effective,
      remapped: !!(info?.remapped || applied.remapped),
      preservedCustom: !!(info?.preservedCustom || applied.preservedCustom),
      changed: !!(info?.changed || applied.changed)
    };
  }
  // getControllerType(player) -> the saved selection ('auto'|'switch'|
  // 'xbox'|'playstation'|'generic'), null for an invalid player.
  // setControllerType(player, selection) -> the resulting EFFECTIVE
  // concrete type (never 'auto'), null on invalid input. A default
  // padMap follows the new type; a customised map is preserved.
  function getControllerType(playerIndex) {
    return validPlayer(playerIndex) ? controllerSelection(playerIndex) : null;
  }
  function setControllerType(playerIndex, selection) {
    if (!validPlayer(playerIndex) ||
        !CONTROLLER_TYPE_OPTIONS.includes(selection)) return null;
    pollGamepads(); // 'auto' should see a just-connected pad
    return setControllerTypeInternal(playerIndex, selection).effective;
  }
  // getEffectiveControllerType(player) -> concrete type currently in
  // effect for labels/mapping/viz (manual, else detected, else switch).
  function getEffectiveControllerType(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    pollGamepads();
    syncDetectedControllerType(playerIndex);
    return effectiveControllerType(playerIndex);
  }
  // getDetectedControllerType(player) -> live detection of the connected
  // pad ('generic' for unknown ids), else the last recognised type/null.
  function getDetectedControllerType(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    pollGamepads();
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    if (pad) {
      syncDetectedControllerType(playerIndex);
      return detectControllerType(pad.id);
    }
    return detectedTypeOf(playerIndex);
  }
  function getControllerTypeInfo(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    pollGamepads();
    syncDetectedControllerType(playerIndex);
    const effective = effectiveControllerType(playerIndex);
    const def = CONTROLLER_TYPES[effective];
    return {
      playerIndex,
      selection: controllerSelection(playerIndex),
      effective,
      detected: getDetectedControllerType(playerIndex),
      name: def.name, shortName: def.shortName,
      stickLayout: def.stickLayout,
      backButton: def.backButton, confirmButton: def.confirmButton,
      customized: defaultPadMapType(playerAt(playerIndex).padMap) === null
    };
  }
  // applyControllerPreset(player, type): EXPLICIT force — sets the
  // manual type and replaces the padMap with that type's standard
  // (custom binds are lost, pad Mehrfach boxes reset to run+item).
  // Returns true, or false for an invalid player/type ('auto' included).
  function applyControllerPreset(playerIndex, type) {
    if (!validPlayer(playerIndex) ||
        !CONTROLLER_TYPE_IDS.includes(type)) return false;
    const pl = playerAt(playerIndex);
    pl.controllerType = type;
    pl.padMap = defaultPadMapFor(type);
    pl.allowMulti.pad = clone(DEFAULT_ALLOW_MULTI.pad);
    appliedControllerType[playerIndex] = type;
    save(); applyLayout();
    refreshEditorControllerType(playerIndex);
    return true;
  }
  const hasCustomPadMap = playerIndex => validPlayer(playerIndex)
    ? defaultPadMapType(playerAt(playerIndex).padMap) === null : null;
  // getInputVizState(playerIndex): live snapshot for the editor's
  // controller visualisation (another step may build its own UI on it).
  // buttons: {index: pressed} for 0..16, axes: processed (calibration +
  // deadzone) [lx,ly,rx,ry], rawAxes: untouched, sticks:{left:{x,y},
  // right:{x,y}} processed, actions: {actionId: bool} for every
  // KEY_ACTIONS id currently held via any of the player's devices,
  // device: the player's live device id ('gamepad-0'…/'touch'/
  // 'keyboard-left'…/null), connected: a pad is present for the player.
  // V11 Teil G additions: controllerType (effective concrete type),
  // controllerTypeSelection ('auto'|manual), detectedControllerType
  // (live detection, 'generic' for unknown ids, else last recognised),
  // controllerTypeName, buttonLabels/buttonNames/buttonShortLabels
  // (per index, copies), stickLayout + stickPositions/layout (schematic
  // % positions), backButton/confirmButton (menu indices), gamepadId.
  function getInputVizState(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    pollGamepads();
    syncDetectedControllerType(playerIndex);
    const slot = padSlotForPlayer(playerIndex);
    const pad = slot === null ? null : padForSlot(slot);
    const buttons = {};
    for (let i = 0; i < 17; i++) buttons[i] = !!pad?.buttons[i]?.pressed;
    const left = processedStick(playerIndex, pad, 'left');
    const right = processedStick(playerIndex, pad, 'right');
    const held = stillHeldActions(playerIndex);
    // Movement the padMap does not carry (stick/d-pad/touch pad).
    if (pad) {
      if (left.x < -0.35 || pad.buttons[14]?.pressed) held.add('left');
      if (left.x > 0.35 || pad.buttons[15]?.pressed) held.add('right');
      if (pad.buttons[13]?.pressed) held.add('sneak'); // V12: left-stick-down no duck/pound
    }
    if (touchOwner() === playerIndex && touchState.padActive) {
      if (touchState.padX < -0.22) held.add('left');
      if (touchState.padX > 0.22) held.add('right');
      if (padSneaking(touchState)) held.add('sneak');
      
    }
    const actions = {};
    for (const a of KEY_ACTIONS) actions[a.id] = held.has(a.id);
    const devices = playerAt(playerIndex).devices;
    const device = pad ? 'gamepad-' + slot
      : slotDevice[playerIndex] === 'touch' && devices.includes('touch') ? 'touch'
        : devices.find(d => d.startsWith('keyboard-')) || devices[0] || null;
    const controllerType = effectiveControllerType(playerIndex);
    const typeDef = CONTROLLER_TYPES[controllerType];
    return {
      playerIndex, buttons,
      axes: [left.x, left.y, right.x, right.y],
      rawAxes: [left.rawX, left.rawY, right.rawX, right.rawY],
      sticks: {
        left: { x: left.x, y: left.y },
        right: { x: right.x, y: right.y }
      },
      actions, device, connected: !!pad,
      controllerType,
      controllerTypeSelection: controllerSelection(playerIndex),
      detectedControllerType: pad
        ? detectControllerType(pad.id) : detectedTypeOf(playerIndex),
      controllerTypeName: typeDef.name,
      buttonLabels: { ...typeDef.labels },
      buttonNames: { ...typeDef.names },
      buttonShortLabels: { ...typeDef.shortLabels },
      stickLayout: typeDef.stickLayout,
      stickPositions: clone(typeDef.layout.sticks),
      layout: clone(typeDef.layout),
      backButton: typeDef.backButton,
      confirmButton: typeDef.confirmButton,
      gamepadId: pad?.id || null
    };
  }

  const rawPads = () => {
    try {
      return navigator.getGamepads
        ? [...navigator.getGamepads()].filter(p => p && p.connected !== false)
        : [];
    } catch { return []; }
  };
  function padForSlot(slot) {
    for (const [index, info] of knownPads) {
      if (info.slot === slot) return padSnapshot.get(index) || info.lastPad || null;
    }
    return null;
  }
  function connectedGamepads() {
    return [...knownPads.entries()]
      .filter(([, info]) => info.slot >= 0)
      .map(([index, info]) => ({
        index, slot: info.slot, id: info.id,
        type: detectControllerType(info.id),
        controllerType: detectControllerType(info.id)
      }))
      .sort((a, b) => a.slot - b.slot);
  }
  // Activity tokens: button indices plus stick direction pseudo-inputs.
  // Stick values are calibration+deadzone processed (owner's settings),
  // so drift inside the deadzone never counts as activity; the right
  // stick contributes its one dominant rstick direction.
  function padActivityTokens(pad, slot = null) {
    const tokens = new Set();
    pad.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.3) tokens.add(i); });
    const sticks = slot === null
      ? { left: { x: applyDeadzone(pad.axes[0] || 0), y: applyDeadzone(pad.axes[1] || 0) },
          right: { x: applyDeadzone(pad.axes[2] || 0), y: applyDeadzone(pad.axes[3] || 0) } }
      : slotSticks(slot, pad);
    if (sticks.left.x < -0.35) tokens.add('axisLeft');
    if (sticks.left.x > 0.35) tokens.add('axisRight');
    if (sticks.left.y < -0.35) tokens.add('axisUp');
    if (sticks.left.y > 0.35) tokens.add('axisDown');
    const look = dominantLookDirection(sticks.right.x, sticks.right.y);
    if (look) tokens.add(RSTICK_INPUTS[look]);
    return tokens;
  }
  function pruneSuppressed(slot, pad) {
    const active = padActivityTokens(pad, slot);
    for (const token of [...padSuppressed[slot]]) {
      if (token === 'stickDown' || token === 'stickUp') continue; // via axis below
      if (!active.has(token)) padSuppressed[slot].delete(token);
    }
    if (!active.has('axisDown')) padSuppressed[slot].delete('stickDown');
    if (!active.has('axisUp')) padSuppressed[slot].delete('stickUp');
  }
  // Suppress everything currently held on a pad until it returns to
  // neutral, and seed its edge state so nothing fires on release either.
  // Combo parts are buttons, so a held combo is suppressed with them.
  function suppressHeldPad(slot, pad) {
    if (!pad) return;
    for (const token of padActivityTokens(pad, slot)) padSuppressed[slot].add(token);
    for (const token of activePadPseudo(slot, pad)) {
      padSuppressed[slot].add(token);
      padPrev[slot].add(token);
    }
    pad.buttons.forEach((b, i) => { if (b.pressed) padPrev[slot].add(i); });
  }
  // Which actions each source currently holds (for edge reconciliation).
  // Touch buttons/pad belong to the touch owner; the P2 mini cluster is
  // legacy local-mode and only feeds player 2 while touch belongs to P1.
  function touchActions() {
    const out = new Set();
    const owner = touchOwner();
    if (owner === null) return out;
    const map = playerAt(owner).touchMap;
    for (const id of touchState.held) {
      for (const a of actionsOf(map[id])) out.add(a);
    }
    if (touchState.padActive && touchState.padY > 0.55) {
      for (const a of actionsOf(map.PAD_DOWN)) out.add(a);
    }
    if (touchState.padActive && touchState.padY < -0.55) {
      for (const a of actionsOf(map.PAD_UP)) out.add(a);
    }
    for (const key of Object.keys(map)) {
      const parts = comboParts(key);
      if (parts && parts.every(id => touchState.held.has(id))) {
        for (const a of actionsOf(map[key])) out.add(a);
      }
    }
    // V15: Pad runter halten = Ducken (Touch darf das, Controller
    // nicht), aktive Gesten-/Blick-Latches zaehlen als gehalten.
    if (padSneaking(touchState)) out.add('sneak');
    activeGestureActions(owner).forEach(a => out.add(a));
    return out;
  }
  const touchActionsP1 = touchActions; // legacy name
  // V12.1: P2 face-to-face touch actions (player 2's own touchMap).
  function faceActions() {
    const out = new Set();
    if (!faceMode) return out;
    const map = playerAt(1).touchMap;
    for (const id of faceState.held) {
      for (const a of actionsOf(map[id])) out.add(a);
    }
    if (faceState.padActive && faceState.padY > 0.55) {
      for (const a of actionsOf(map.PAD_DOWN)) out.add(a);
    }
    if (faceState.padActive && faceState.padY < -0.55) {
      for (const a of actionsOf(map.PAD_UP)) out.add(a);
    }
    for (const key of Object.keys(map)) {
      const parts = comboParts(key);
      if (parts && parts.every(id => faceState.held.has(id))) {
        for (const a of actionsOf(map[key])) out.add(a);
      }
    }
    if (padSneaking(faceState)) out.add('sneak');
    activeGestureActions(1).forEach(a => out.add(a));
    return out;
  }
  function padActions(slot) {
    const out = new Set();
    const pad = padForSlot(slot);
    const owner = gamepadOwner(slot);
    if (!pad || owner === null) return out;
    const map = playerAt(owner).padMap;
    pad.buttons.forEach((b, i) => {
      if (b.pressed && !padSuppressed[slot].has(i)) {
        for (const a of actionsOf(map[i])) out.add(a);
      }
    });
    // Pseudo-inputs (stickDown/Up, dominant rstick) + combos: a combo
    // counts only while every part is held and none is suppressed.
    for (const token of activePadPseudo(slot, pad)) {
      if (padSuppressed[slot].has(token)) continue;
      if (isComboInput(token) && padComboSuppressed(slot, token)) continue;
      for (const a of actionsOf(map[token])) out.add(a);
    }
    return out;
  }
  function keyboardActions(player) {
    const out = new Set();
    const pl = playerAt(player);
    if (!pl.devices.some(d => d.startsWith('keyboard-'))) return out;
    for (const code of keysDown) {
      if (suppressedKeys.has(code)) continue;
      for (const a of actionsOf(pl.keyMap[code])) out.add(a);
    }
    for (const key of Object.keys(pl.keyMap)) {
      const parts = comboParts(key);
      if (parts && parts.every(c => keysDown.has(c) && !suppressedKeys.has(c))) {
        for (const a of actionsOf(pl.keyMap[key])) out.add(a);
      }
    }
    return out;
  }
  function stillHeldActions(player) {
    const out = new Set();
    if (touchOwner() === player) touchActions().forEach(a => out.add(a));
    if (player === 1 && touchOwner() === 0) {
      touchState.p2Held.forEach(a => out.add(a));
    }
    if (player === 1) faceActions().forEach(a => out.add(a));
    keyboardActions(player).forEach(a => out.add(a));
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      if (gamepadOwner(slot) === player) padActions(slot).forEach(a => out.add(a));
    }
    return out;
  }
  // Touch + gamepad only (no keyboard): pause held on a device must be
  // tracked for edge dedup even though it never lands in input.pause,
  // while a held pause KEY is main.js territory (KeyP toggles there and
  // must not fire a second time through readInputs).
  function deviceHeldActions(player) {
    const out = new Set();
    if (touchOwner() === player) touchActions().forEach(a => out.add(a));
    if (player === 1 && touchOwner() === 0) {
      touchState.p2Held.forEach(a => out.add(a));
    }
    if (player === 1) faceActions().forEach(a => out.add(a));
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      if (gamepadOwner(slot) === player) padActions(slot).forEach(a => out.add(a));
    }
    return out;
  }
  // After releasing a source, forget its actions in the edge state unless
  // another source still holds them: the next fresh press must edge, a
  // still-held button must not.
  function reconcilePrev(player, released) {
    const still = stillHeldActions(player);
    for (const action of released) {
      if (!still.has(action)) prevHeldActions[player].delete(action);
    }
  }
  function allPadMapActions(player = 0) {
    const out = new Set();
    for (const value of Object.values(playerAt(player).padMap)) {
      for (const a of actionsOf(value)) out.add(a);
    }
    return out;
  }
  // Suppress every pad assigned to a player (touch switch / reassign):
  // held buttons stay dead until neutral, nothing sticks or re-fires.
  function suppressPlayerPads(player) {
    const released = new Set();
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      if (gamepadOwner(slot) !== player) continue;
      padActions(slot).forEach(a => released.add(a));
      suppressHeldPad(slot, padForSlot(slot));
    }
    reconcilePrev(player, released);
  }

  function isTouchVisible() {
    const mode = settings.touchVisibility || 'auto';
    return editorIsOpen || mode === 'on' || (mode === 'auto' && !gamepadDrivesP1);
  }
  function applyTouchVisibility() {
    layer.classList.toggle('touch-hidden', !isTouchVisible());
  }
  function emitDevice(type, reason, slot, previousDevice) {
    const payload = {
      type, reason, device: activeDevice, previousDevice: previousDevice ?? activeDevice,
      slot: slot ?? null, touchVisible: isTouchVisible(),
      touchVisibility: settings.touchVisibility, gamepads: connectedGamepads(),
      playerDevices: settings.players.map(pl => [...pl.devices])
    };
    for (const cb of [...deviceListeners]) { try { cb(payload); } catch { /* listener */ } }
  }
  function setActiveDevice(device, reason, slot) {
    if (activeDevice === device) return;
    const previousDevice = activeDevice;
    activeDevice = device;
    emitDevice('device', reason, slot, previousDevice);
  }
  function emitCapture(payload) {
    for (const cb of [...captureListeners]) { try { cb(payload); } catch { /* listener */ } }
  }

  // Drop tracked touch pointers cleanly (capture released, visuals reset).
  function releaseTouchInputs({ p1 = true, p2 = true } = {}) {
    if(p1){sprintLatch[0]=false;sprintIdleSince[0]=0;} if(p2){sprintLatch[1]=false;sprintIdleSince[1]=0;}
    const owner = touchOwner() ?? 0;
    const released = [new Set(), new Set()];
    if (p1) touchActions().forEach(a => released[0].add(a));
    if (p2) {
      touchState.p2Held.forEach(a => released[1].add(a));
      faceActions().forEach(a => released[1].add(a));
    }
    for (const [pointerId, p] of [...pointers]) {
      const isP2 = p.kind === 'p2' || p.kind === 'facePad' ||
        p.kind === 'faceButton' || p.kind === 'faceGesture';
      if (isP2 ? !p2 : !p1) continue;
      pointers.delete(pointerId);
      try { p.el?.releasePointerCapture?.(pointerId); } catch { /* already gone */ }
    }
    if (p1) {
      touchState.held.clear();
      for (const id of TOUCH_BUTTONS) {
        buttonEls[id].classList.remove('pressed');
        buttonEls[id].classList.remove('holding');
      }
      // V15: Gesten-Latches des Touch-Besitzers mit loeschen.
      gestureLatch[owner]?.clear();
      lookLatch[owner] = null; dirLatch[owner] = null; lastTap[owner] = null;
      resetPad();
    }
    if (p2) {
      touchState.p2Held.clear();
      p2Cluster.querySelectorAll('button').forEach(el => el.classList.remove('pressed'));
      faceState.held.clear();
      for (const id of TOUCH_BUTTONS) {
        faceButtonEls[id].classList.remove('pressed');
        faceButtonEls[id].classList.remove('holding');
      }
      gestureLatch[1].clear();
      lookLatch[1] = null; dirLatch[1] = null; lastTap[1] = null;
      resetFacePad();
    }
    reconcilePrev(owner, released[0]);
    reconcilePrev(1, released[1]);
  }

  function switchToGamepad(slot, reason) {
    const owner = gamepadOwner(slot);
    if (owner === null) return; // unassigned pad drives nobody
    const transition = slotDevice[owner] !== 'gamepad';
    slotDevice[owner] = 'gamepad';
    if (owner === 0) {
      gamepadDrivesP1 = true;
      applyTouchVisibility();
      if (transition) releaseTouchInputs({ p1: true, p2: false });
      setActiveDevice('gamepad', reason, slot);
    } else {
      if (owner === 1 && transition) releaseTouchInputs({ p1: false, p2: true });
      if (activeDevice === null) setActiveDevice('gamepad', reason, slot);
    }
  }
  function switchToTouch(reason = 'touch') {
    const owner = touchOwner();
    if (owner !== null) {
      suppressPlayerPads(owner);
      slotDevice[owner] = 'touch';
    }
    gamepadDrivesP1 = false;
    applyTouchVisibility();
    setActiveDevice('touch', reason, owner ?? 0);
  }
  function noteP2TouchActivity() {
    suppressPlayerPads(1);
    slotDevice[1] = 'touch';
  }
  function noteTouchActivity() { switchToTouch('touch'); }
  function noteKeyboardActivity() { setActiveDevice('keyboard', 'keyboard', 0); }
  // Called by main.js menu polling (level-based, every frame) and usable
  // anywhere: only non-suppressed activity counts, so a button held since
  // before a touch switch cannot yank the touch UI away again.
  function noteGamepadActivity(slot = 0) {
    pollGamepads();
    // main.js calls this without a slot for any pad; if that slot has no
    // pad (e.g. only the P2 pad is left), attribute the activity to the
    // pad that actually shows it instead of hiding P1's touch controls.
    const candidates = padForSlot(slot) ? [slot]
      : [0, 1, 2, 3].filter(s2 => padForSlot(s2));
    for (const candidate of candidates) {
      const pad = padForSlot(candidate);
      pruneSuppressed(candidate, pad);
      const active = [...padActivityTokens(pad, candidate)]
        .filter(token => !padSuppressed[candidate].has(token));
      if (active.length) switchToGamepad(candidate, 'activity');
    }
  }
  function setTouchVisibility(mode) {
    settings.touchVisibility = ['auto', 'on', 'off'].includes(mode) ? mode : 'auto';
    save();
    applyTouchVisibility();
    emitDevice('visibility', 'setting', null);
    return settings.touchVisibility;
  }

  // --- Gamepad connect/disconnect (events + polling fallback) -------------
  function handlePadConnect(pad, fromEvent) {
    const used = new Set([...knownPads.values()].map(info => info.slot));
    const slot = [0, 1, 2, 3].find(s => !used.has(s));
    if (slot === undefined) {
      // Fifth pad: remembered, takes a slot when one frees up.
      knownPads.set(pad.index, { slot: -1, id: pad.id || '', fromEvent, missing: 0, lastPad: pad });
      return;
    }
    knownPads.set(pad.index, { slot, id: pad.id || '', fromEvent, missing: 0, lastPad: pad });
    // Teil G: recognise the pad family for its owner before seeding
    // held actions, so an untouched default map already uses the new
    // type's preset/labels for this very press.
    const connectOwner = gamepadOwner(slot);
    const typeInfo = connectOwner !== null
      ? syncDetectedControllerType(connectOwner) : null;
    padPrev[slot].clear();
    padSuppressed[slot].clear();
    // Seed the wake-up press: held level counts, no *Pressed edge.
    pad.buttons.forEach((b, i) => { if (b.pressed) padPrev[slot].add(i); });
    for (const token of activePadPseudo(slot, pad)) padPrev[slot].add(token);
    const owner = gamepadOwner(slot);
    if (owner !== null) padActions(slot).forEach(a => prevHeldActions[owner].add(a));
    switchToGamepad(slot, 'connect');
    emitDevice('connect', 'connect', slot);
    editorBridge?.onPadConnect?.(slot, pad);
    if (typeInfo?.changed) refreshEditorControllerType(connectOwner);
  }
  function handlePadDisconnect(index, reason = 'disconnect') {
    const info = knownPads.get(index);
    if (!info) return;
    knownPads.delete(index);
    const slot = info.slot;
    if (slot >= 0) {
      padPrev[slot].clear();
      padSuppressed[slot].clear();
      const owner = gamepadOwner(slot);
      if (owner !== null) {
        sprintLatch[owner]=false; sprintIdleSince[owner]=0;
        slotDevice[owner] = touchOwner() === owner ? 'touch' : null;
        reconcilePrev(owner, allPadMapActions(owner));
      }
      if (owner === 0) {
        gamepadDrivesP1 = false;
        applyTouchVisibility(); // touch returns immediately
        if (activeDevice === 'gamepad' || activeDevice === null) {
          setActiveDevice('touch', reason, slot);
        }
      }
    }
    emitDevice('disconnect', reason, slot >= 0 ? slot : null);
    editorBridge?.onPadDisconnect?.(slot);
  }
  // Reconcile known pads with navigator.getGamepads(). Safe to call every
  // frame; returns the connected pads as [{index, slot, id}].
  function pollGamepads() {
    const seen = new Map(rawPads().map(p => [p.index, p]));
    padSnapshot = seen;
    for (const [index, info] of [...knownPads]) {
      const pad = seen.get(index);
      if (pad && info.id && pad.id && pad.id !== info.id) {
        handlePadDisconnect(index, 'swap'); // different pad, same index
        continue;
      }
      if (!pad) {
        info.missing = (info.missing || 0) + 1;
        // Event-registered pads get one poll of grace (getGamepads can
        // lag the event); poll-registered pads drop out immediately.
        if (!info.fromEvent || info.missing >= 2) handlePadDisconnect(index);
      } else {
        info.missing = 0;
        info.lastPad = pad;
        if (pad.id) info.id = pad.id;
      }
    }
    for (const pad of seen.values()) {
      const info = knownPads.get(pad.index);
      if (!info) { handlePadConnect(pad, false); continue; }
      if (info.slot < 0 &&
          [0, 1, 2, 3].some(s => ![...knownPads.values()].some(i => i.slot === s))) {
        knownPads.delete(pad.index);
        handlePadConnect(pad, false);
      }
    }
    return connectedGamepads();
  }
  function onGamepadConnected(e) {
    const pad = e?.gamepad;
    if (pad && !knownPads.has(pad.index) &&
        !rawPads().some(p => p.index === pad.index)) {
      padSnapshot.set(pad.index, pad); // event is ahead of getGamepads()
      handlePadConnect(pad, true);
    } else {
      pollGamepads();
    }
  }
  function onGamepadDisconnected(e) {
    const pad = e?.gamepad;
    if (pad && knownPads.has(pad.index)) handlePadDisconnect(pad.index);
    pollGamepads();
  }

  // Neutralise every held input (device switch, blur, tab hidden, main.js
  // transitions): touch pointers dropped, held pad inputs suppressed
  // until neutral, edge state reconciled. Does not change visibility or
  // the active device, and does not cancel an editor capture (a pad
  // disconnect does that). Held keys are suppressed until keyup (the
  // emitted 'release' event is also main.js' cue to clear its own keys).
  function releaseAllInputs(reason = 'release') {
    pollGamepads();
    releaseTouchInputs({ p1: true, p2: true });
    for (const code of keysDown) suppressedKeys.add(code);
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      suppressHeldPad(slot, padForSlot(slot));
      const owner = gamepadOwner(slot);
      if (owner !== null) reconcilePrev(owner, allPadMapActions(owner));
    }
    emitDevice('release', reason, null);
  }

  // --- V11 per-player device assignment + mapping API ----------------------
  // getPlayerMapping(i) -> deep copy {playerIndex, devices, touchMap,
  // padMap, keyMap, allowMulti} (null for an invalid index).
  // setPlayerDevice(i, device) makes `device` the player's ONLY device
  // ('none' clears); setPlayerDevices(i, devices[]) sets the full set
  // (seamless combos like P1's default). Both steal each device from its
  // previous owner, release/suppress everything currently held so no
  // input sticks or double-fires across the switch, persist, and return
  // the player's new device list (null on invalid input).
  function getPlayerMapping(playerIndex) {
    if (!validPlayer(playerIndex)) return null;
    return { playerIndex, ...clone(playerAt(playerIndex)) };
  }
  function getPlayerDevices(playerIndex) {
    return validPlayer(playerIndex) ? [...playerAt(playerIndex).devices] : null;
  }
  function setPlayerDevices(playerIndex, devices) {
    if (!validPlayer(playerIndex) || !Array.isArray(devices)) return null;
    const next = [...new Set(devices.filter(d => DEVICE_IDS.includes(d)))];
    if (next.length !== devices.length) return null; // unknown device id
    // Neutralise held inputs BEFORE ownership changes.
    releaseTouchInputs({ p1: true, p2: true });
    for (const code of keysDown) suppressedKeys.add(code);
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      suppressHeldPad(slot, padForSlot(slot));
    }
    for (const pl of settings.players) {
      pl.devices = pl.devices.filter(d => !next.includes(d));
    }
    playerAt(playerIndex).devices = next;
    // A pad that just changed owner may bring its detected type (and,
    // for an untouched default map in 'auto', its preset) along.
    for (let i = 0; i < PLAYER_COUNT; i++) syncDetectedControllerType(i);
    for (let i = 0; i < PLAYER_COUNT; i++) {
      prevHeldActions[i] = stillHeldActions(i);
      if (!playerAt(i).devices.length) slotDevice[i] = null;
    }
    if (!next.some(d => d.startsWith('gamepad-')) && playerIndex === 0) {
      gamepadDrivesP1 = false;
    }
    save(); applyLayout(); applyTouchVisibility();
    emitDevice('assign', 'setPlayerDevices', null);
    return [...next];
  }
  function setPlayerDevice(playerIndex, device) {
    if (device === 'none' || device === null) {
      return validPlayer(playerIndex) ? setPlayerDevices(playerIndex, []) : null;
    }
    return setPlayerDevices(playerIndex, [device]);
  }
  // Replace (parts of) a player's mapping; unknown actions are dropped,
  // devices in the object are honoured via setPlayerDevices semantics.
  function setPlayerMapping(playerIndex, mapping) {
    if (!validPlayer(playerIndex) || !mapping || typeof mapping !== 'object') return null;
    const known = new Set(KEY_ACTIONS.map(a => a.id));
    const clean = map => {
      const out = {};
      for (const [input, value] of Object.entries(map || {})) {
        if (value === null) out[input] = null;
        else {
          const valid = actionsOf(value).filter(a => known.has(a));
          out[input] = valid.length === 0 ? null
            : valid.length === 1 ? valid[0] : valid;
        }
      }
      return out;
    };
    const pl = playerAt(playerIndex);
    if (mapping.touchMap) pl.touchMap = { ...pl.touchMap, ...clean(mapping.touchMap) };
    if (mapping.padMap) pl.padMap = { ...pl.padMap, ...clean(mapping.padMap) };
    if (mapping.keyMap) pl.keyMap = { ...pl.keyMap, ...clean(mapping.keyMap) };
    if (mapping.allowMulti) {
      for (const kind of ['touch', 'pad', 'key']) {
        for (const [action, v] of Object.entries(mapping.allowMulti[kind] || {})) {
          if (known.has(action)) pl.allowMulti[kind][action] = !!v;
        }
      }
    }
    if (mapping.sticks) {
      const s = stickSettings(playerIndex);
      for (const stick of ['left', 'right']) {
        if (mapping.sticks.deadzone?.[stick] !== undefined) {
          s.deadzone[stick] = clampDeadzone(mapping.sticks.deadzone[stick]);
        }
        for (const axis of ['x', 'y']) {
          const v = Number(mapping.sticks.calibration?.[stick]?.[axis]);
          if (Number.isFinite(v)) {
            s.calibration[stick][axis] = Math.max(-0.5, Math.min(0.5, v));
          }
        }
      }
    }
    if (Array.isArray(mapping.devices)) setPlayerDevices(playerIndex, mapping.devices);
    if (mapping.controllerType !== undefined &&
        CONTROLLER_TYPE_OPTIONS.includes(mapping.controllerType)) {
      // With an explicit padMap in the same call the map wins as-is;
      // without one, the usual type-switch rules apply.
      if (mapping.padMap) {
        playerAt(playerIndex).controllerType = mapping.controllerType;
        appliedControllerType[playerIndex] =
          effectiveControllerType(playerIndex);
      } else {
        setControllerTypeInternal(playerIndex, mapping.controllerType);
      }
    }
    save(); applyLayout();
    return getPlayerMapping(playerIndex);
  }
  // Programmatic editor operations for one player (same rules as the
  // table: Mehrfach checkbox gates duplicates/stacking, ✕ = delete).
  const MAP_FIELD = { touch: 'touchMap', pad: 'padMap', key: 'keyMap' };
  function setPlayerBind(playerIndex, kind, action, input) {
    if (!validPlayer(playerIndex) || !MAP_FIELD[kind] ||
        !KEY_ACTIONS.some(a => a.id === action)) return { ok: false };
    const pl = playerAt(playerIndex);
    const result = assignBind(pl[MAP_FIELD[kind]], input, action,
      !!pl.allowMulti[kind][action]);
    if (result.ok) {
      pl[MAP_FIELD[kind]] = result.map;
      save(); applyLayout();
    }
    return result;
  }
  function deletePlayerBind(playerIndex, kind, action) {
    if (!validPlayer(playerIndex) || !MAP_FIELD[kind]) return false;
    const pl = playerAt(playerIndex);
    pl[MAP_FIELD[kind]] = deleteBind(pl[MAP_FIELD[kind]], action);
    save(); applyLayout();
    return true;
  }
  function setPlayerAllowMulti(playerIndex, kind, action, allowed) {
    if (!validPlayer(playerIndex) || !MAP_FIELD[kind] ||
        !KEY_ACTIONS.some(a => a.id === action)) return false;
    playerAt(playerIndex).allowMulti[kind][action] = !!allowed;
    save();
    return true;
  }

  // Fresh (non-suppressed) pad activity switches that player to gamepad
  // before inputs are merged, so a held touch button and the pad press
  // never land in the same frame.
  function scanPadActivity() {
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      const owner = gamepadOwner(slot);
      if (owner === null || slotDevice[owner] === 'gamepad') continue;
      const pad = padForSlot(slot);
      if (!pad) continue;
      pruneSuppressed(slot, pad);
      const active = [...padActivityTokens(pad, slot)]
        .filter(token => !padSuppressed[slot].has(token));
      if (active.length) switchToGamepad(slot, 'activity');
    }
  }

  function readGamepad(slot, input, pressed) {
    const pad = padForSlot(slot);
    const owner = gamepadOwner(slot);
    if (!pad || owner === null || !input) return;
    const padMap = playerAt(owner).padMap;
    pruneSuppressed(slot, pad);
    const sup = token => padSuppressed[slot].has(token);
    // Left stick = movement (calibration + deadzone applied); the right
    // stick only feeds its one dominant look direction via the pseudo
    // inputs below — left/right sticks never mix diagonally.
    const sticks = slotSticks(slot, pad);
    const ax = sticks.left.x, ay = sticks.left.y;
    if ((ax < -0.35 && !sup('axisLeft')) || (pad.buttons[14]?.pressed && !sup(14))) input.left = true;
    if ((ax > 0.35 && !sup('axisRight')) || (pad.buttons[15]?.pressed && !sup(15))) input.right = true;
    if ((ay < -0.55 && !sup('axisUp')) || (pad.buttons[12]?.pressed && !sup(12))) input.up = true;
    if (pad.buttons[13]?.pressed && !sup(13)) { input.down = true; input.sneak = true; }
    if (ay > 0.55 && !sup('axisDown')) input.down = true; // climb down only, no duck/pound
    if (Math.abs(ax) > 0.88 && !sup(ax < 0 ? 'axisLeft' : 'axisRight')) input.run = true;
    // Pseudo-inputs + combos: stick directions (stickDown/Up, dominant
    // rstick*) and combo keys can carry any action. A combo fires only
    // while ALL its buttons are held (releasing one ends it at once);
    // the parts' own single binds below keep firing as usual.
    const activePseudo = activePadPseudo(slot, pad);
    const pseudoKeys = new Set([
      'stickDown', 'stickUp',
      'rstickLeft', 'rstickRight', 'rstickUp', 'rstickDown',
      ...Object.keys(padMap).filter(isComboInput)
    ]);
    for (const pseudo of pseudoKeys) {
      if (!activePseudo.has(pseudo)) { padPrev[slot].delete(pseudo); continue; }
      if (sup(pseudo) || (isComboInput(pseudo) && padComboSuppressed(slot, pseudo))) {
        padPrev[slot].add(pseudo); continue;
      }
      for (const action of actionsOf(padMap[pseudo])) {
        if (action !== 'pause') input[action] = true;
        if (!padPrev[slot].has(pseudo)) pressed.add(action);
      }
      padPrev[slot].add(pseudo);
    }
    pad.buttons.forEach((btn, i) => {
      if (!btn.pressed) { padPrev[slot].delete(i); return; }
      if (sup(i)) { padPrev[slot].add(i); return; }
      const actions = actionsOf(padMap[i]);
      for (const action of actions) if (action !== 'pause') input[action] = true;
      if (!padPrev[slot].has(i)) {
        padPrev[slot].add(i);
        for (const action of actions) pressed.add(action);
      }
    });
  }

  // Ein Touch-Set (Pad + Buttons + Gesten) in ein Input-Objekt mergen.
  // Pad: links/rechts ab 0.22 (nach Deadzone-Skalierung), Sprint >0.88,
  // hoch = up (Klettern/Richtungsangriff), runter dominant = down +
  // sneak (Ducken; diagonal runter im Lauf duckt nicht versehentlich).
  function applyTouchState(input, state, map, player) {
    if (state.padActive) {
      if (state.padX < -0.22) input.left = true;
      if (state.padX > 0.22) input.right = true;
      if (state.padY < -0.45) {
        input.up = true;
        for (const action of actionsOf(map.PAD_UP)) {
          if (action !== 'pause') input[action] = true;
        }
      }
      if (state.padY > 0.45) {
        input.down = true;
        for (const action of actionsOf(map.PAD_DOWN)) {
          if (action !== 'pause') input[action] = true;
        }
      }
      if (padSneaking(state)) { input.sneak = true; input.down = true; }
      if (Math.abs(state.padX) > 0.88) input.run = true;
    }
    for (const id of state.held) {
      for (const action of actionsOf(map[id])) {
        if (action !== 'pause') input[action] = true;
      }
    }
    for (const key of Object.keys(map)) {
      const parts = comboParts(key);
      if (parts && parts.every(id => state.held.has(id))) {
        for (const action of actionsOf(map[key])) {
          if (action !== 'pause') input[action] = true;
        }
      }
    }
    // V15 Gesten-/Blick-Latches + Wisch-Seite-Richtung.
    for (const action of activeGestureActions(player)) {
      if (action !== 'pause') input[action] = true;
      if (action === 'sneak') input.down = true;
      const latch = gestureLatch[player].get(action);
      if (latch) latch.consumed = true;
    }
    const dir = dirLatch[player];
    if (dir && dir.until > nowMs()) {
      if (dir.dir < 0) input.left = true; else input.right = true;
      input.run = true;
    } else if (dir) dirLatch[player] = null;
  }

  // Merge every assigned device into up to 4 input objects
  // (inputs[0..3] = P1..P4; pass blankPlayerInput() or blankInput() —
  // lookLeft/lookRight/lookUp/lookDown/longJump/longJumpPressed are
  // backfilled as booleans either way). Only the slots actually passed
  // are filled, so legacy 2-player callers keep working unchanged.
  // Touch feeds its owner, each gamepad slot its owner, each keyboard
  // half its owner; a physical key code is claimed by the first player
  // whose keyMap contains it (no double inputs; an active combo claims
  // its parts for that player, its parts' single binds still fire).
  // Edge-triggered *Pressed flags are set here; the look booleans and
  // longJump are level booleans. Keyboard pause never fires onPause.
  function readInputs(inputs) {
    pollGamepads(); // disconnect/connect even if the event was missed
    scanPadActivity();
    const count = Math.min(PLAYER_COUNT, inputs.length);
    const pressed = [new Set(), new Set(), new Set(), new Set()];
    for (let i = 0; i < count; i++) {
      for (const field of ['lookLeft', 'lookRight', 'lookUp', 'lookDown',
        'longJump', 'longJumpPressed']) {
        if (typeof inputs[i][field] !== 'boolean') inputs[i][field] = !!inputs[i][field];
      }
    }
    // Touch (Joystick + Buttons + Gesten) -> touch owner.
    const tOwner = touchOwner();
    if (tOwner !== null && tOwner < count) {
      applyTouchState(inputs[tOwner], touchState,
        playerAt(tOwner).touchMap, tOwner);
    }
    // Legacy P2 mini cluster (only while touch belongs to P1).
    if (tOwner === 0 && count > 1) {
      for (const action of touchState.p2Held) {
        inputs[1][action] = true;
        if (action === 'sneak') { inputs[1].down = true; inputs[1].pound = true; }
      }
    }
    // V12.1 face-to-face: P2 top-half touch -> inputs[1], own mapping
    // (inkl. eigener Gesten in P2-Blickrichtung).
    if (faceMode && count > 1) {
      applyTouchState(inputs[1], faceState, playerAt(1).touchMap, 1);
    }
    // Keyboard halves, exclusive per physical code (P1 claims first).
    // An active combo (all parts held, none suppressed/claimed) fires
    // its actions and claims its parts against later players, while
    // this player's own single binds on those parts still fire.
    const claimedCodes = new Set();
    for (let i = 0; i < count; i++) {
      const pl = playerAt(i);
      if (!pl.devices.some(d => d.startsWith('keyboard-'))) continue;
      const ownCodes = new Set();
      for (const code of keysDown) {
        if (suppressedKeys.has(code) || claimedCodes.has(code)) continue;
        const actions = actionsOf(pl.keyMap[code]);
        if (!actions.length) continue;
        ownCodes.add(code);
        for (const action of actions) {
          if (action !== 'pause') inputs[i][action] = true;
        }
      }
      for (const key of Object.keys(pl.keyMap)) {
        const parts = comboParts(key);
        if (!parts) continue;
        if (!parts.every(c => keysDown.has(c) && !suppressedKeys.has(c) &&
            !claimedCodes.has(c))) continue;
        parts.forEach(c => ownCodes.add(c));
        for (const action of actionsOf(pl.keyMap[key])) {
          if (action !== 'pause') inputs[i][action] = true;
        }
      }
      ownCodes.forEach(c => claimedCodes.add(c));
    }
    // Gamepad slots -> their owners.
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      const owner = gamepadOwner(slot);
      if (owner !== null && owner < count) {
        readGamepad(slot, inputs[owner], pressed[owner]);
      }
    }
    // Sneak stacked on a button/key means down too (keyboard parity).
    for (let i = 0; i < count; i++) if (inputs[i].sneak) inputs[i].down = true;
    // Multibind edge rules: one input may fire every action at once, but
    // each action edges at most once per press — a second input bound to
    // an already-held action (or pause stacked on several inputs) adds
    // no duplicate edge. `now` therefore includes device-held pause,
    // which never appears as input.pause, and pressed flags collected
    // per pad button are filtered against the previously held set.
    let pausePressed = false;
    for (let i = 0; i < count; i++) {
      const input = inputs[i];
      const now = new Set(ACTIONS.map(a => a.id).filter(id => input[id]));
      for (const a of deviceHeldActions(i)) {
        if (ACTIONS.some(action => action.id === a)) now.add(a);
      }
      for (const id of [...pressed[i]]) {
        if (prevHeldActions[i].has(id)) pressed[i].delete(id);
      }
      for (const id of now) if (!prevHeldActions[i].has(id)) pressed[i].add(id);
      prevHeldActions[i] = now;
      if (pressed[i].has('jump')) input.jumpPressed = true;
      if (pressed[i].has('action')) input.actionPressed = true;
      if (pressed[i].has('item')) input.itemPressed = true;
      if (pressed[i].has('push')) input.pushPressed = true;
      if (pressed[i].has('pound')) input.poundPressed = true;
      if (pressed[i].has('longJump')) input.longJumpPressed = true;
      if (pressed[i].has('mapPreview')) input.mapPreviewPressed = true;
      if (pressed[i].has('pause')) pausePressed = true;
      if (pressed[i].has('run')) input.runPressed = true;
      // V53 Sprint: einmal druecken = an, nochmal druecken = aus
      // (Touch/Controller/Tastatur gleich). Im Steuerungsmenue auf
      // Halten umstellbar (settings.sprintToggle=false).
      if (settings.sprintToggle !== false) {
        const st=sprintToggleStep({latch:sprintLatch[i],idleSince:sprintIdleSince[i]},
          pressed[i].has('run'),!!(input.left||input.right),nowMs());
        sprintLatch[i]=st.latch; sprintIdleSince[i]=st.idleSince;
        input.run = st.run; input.sprintToggled = st.latch;
      } else { sprintLatch[i]=false; input.sprintToggled=false; }
    }
    if (pausePressed) onPause?.(); // once, even if several players pressed it
  }

  function setLocalMode(local) {
    p2Cluster.classList.toggle('hidden', !local || faceMode);
  }
  // V12.1: toggle face-to-face touch. Switching releases every touch
  // pointer first, so no input can stick across the mode change.
  function setFaceToFace(on) {
    const next = !!on;
    if (next === faceMode) { applyLayout(); return faceMode; }
    releaseTouchInputs({ p1: true, p2: true });
    faceMode = next;
    layer.classList.toggle('face-to-face', faceMode);
    p2Cluster.classList.add('hidden');
    applyLayout();
    resetEdges();
    return faceMode;
  }

  // Forget edge-trigger state (menu -> game transitions): a button still
  // held from confirming a menu item must not fire jump/item/pause in the
  // first gameplay frame, and a still-held touch/keyboard action neither.
  function resetEdges() {
    pollGamepads();
    for (let slot = 0; slot < PLAYER_COUNT; slot++) {
      padPrev[slot].clear();
      const pad = padForSlot(slot);
      if (pad) {
        pad.buttons.forEach((btn, i) => { if (btn.pressed) padPrev[slot].add(i); });
        for (const token of activePadPseudo(slot, pad)) padPrev[slot].add(token);
      }
    }
    for (let i = 0; i < PLAYER_COUNT; i++) {
      prevHeldActions[i] = stillHeldActions(i); sprintLatch[i]=false; sprintIdleSince[i]=0;
    }
  }

  // --- Device listeners -----------------------------------------------------
  // A real touch anywhere re-shows the controls (the hidden layer itself
  // has pointer-events: none, so listen on the window, capture phase;
  // this runs before the tapped element's own handler and never
  // preventDefaults, so menu focus/taps are untouched). Mouse does not
  // switch: desktop mouse + gamepad must not fight over the touch UI.
  function onWindowPointerDown(e) {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') noteTouchActivity();
  }
  function onKeyDown(e) {
    if (e?.code) keysDown.add(e.code);
    if (!e?.repeat) noteKeyboardActivity();
  }
  function onKeyUp(e) { if (e?.code) { keysDown.delete(e.code); suppressedKeys.delete(e.code); } }
  function onBlur() { keysDown.clear(); suppressedKeys.clear(); releaseAllInputs('blur'); }
  function onFocus() { pollGamepads(); }
  function onVisibilityChange() {
    if (document.hidden) { keysDown.clear(); suppressedKeys.clear(); releaseAllInputs('hidden'); }
    else pollGamepads();
  }
  function onResize() { applyLayout(); }
  window.addEventListener('pointerdown', onWindowPointerDown, true);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('gamepadconnected', onGamepadConnected);
  window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
  window.addEventListener('resize', onResize);
  if (typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  // Polling fallback for menu/pause/select (readInputs only runs in game).
  const pollIntervalMs = Number.isFinite(pollMs) ? pollMs : 250;
  let pollTimer = null;
  if (pollIntervalMs > 0 && typeof setInterval === 'function') {
    pollTimer = setInterval(() => pollGamepads(), pollIntervalMs);
    pollTimer?.unref?.(); // never keep a headless test process alive
  }
  function destroy() {
    if (pollTimer !== null && typeof clearInterval === 'function') clearInterval(pollTimer);
    pollTimer = null;
    if (typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', onWindowPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      window.removeEventListener('resize', onResize);
    }
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    deviceListeners.clear();
    captureListeners.clear();
    if (lastControls === api) lastControls = null;
  }

  // --- Editor ---------------------------------------------------------------
  function openEditor(panel, onClose, options = {}) {
    const forcedKind=['touch','pad','key'].includes(options.kind)?options.kind:null;
    editorIsOpen = true;
    applyTouchVisibility(); // editor elements stay visible even in 'off'/auto-hide
    panel.classList.remove('hidden');
    // V54 (Leon): ganz oben Spieler 1-4, darunter direkt die
    // Tastenbelegung. Keine Beschreibungen ueber der Belegung.
    panel.innerHTML = `
      <div class="editor-card menu-card screen screen--editor editor-fade-window" data-screen="editor" data-device-kind="${forcedKind||'all'}">
        <div class="editor-topbar">
          <div class="mapping-player-tabs" id="edPlayerTabs" role="tablist"
               aria-label="Spieler für die Belegung wählen"></div>
          <button type="button" class="editor-close menu-bar">✕ Fertig</button>
        </div>
        <div class="mapping-scroll">
        <div class="mapping-head mapping-header-row" role="row" aria-hidden="true">
          <span class="mapping-col mapping-col-action" role="columnheader">Aktion</span>
          <span class="mapping-col mapping-col-touch mapping-locked" role="columnheader"
                data-kind="touch" data-locked-for="pad keyboard">📱 Touch 🔒<small>nur per Touch änderbar</small></span>
          <span class="mapping-col mapping-col-pad" role="columnheader" data-kind="pad">🎮 Controller</span>
          <span class="mapping-col mapping-col-key" role="columnheader" data-kind="key">⌨ Tastatur</span>
        </div>
        <div id="edMapping" class="mapping-table" role="table"
             aria-label="Belegungstabelle: Aktion, Touch, Controller, Tastatur"></div>
        </div>
        <p class="editor-status" id="edStatus"></p>
        <div class="editor-head">
          <h2 id="edTitle">Touch Steuerung anpassen</h2>
        </div>
        <div class="editor-row" id="edInputKind" role="group" aria-label="Input für diesen Spieler wählen"></div>
        <div class="editor-row sprint-setting-row">
          <button type="button" class="menu-bar" id="edSprintToggle" aria-pressed="true">🏃 Sprint: Einmal drücken (Toggle)</button>
        </div>
        <div class="editor-canvas" id="editorCanvas"></div>
        <div class="editor-row ed-touch-only">
          <label>Größe <input type="range" id="edSize" min="0.55" max="1.8" step="0.05"></label>
          <label>Deckkraft <input type="range" id="edOpacity" min="0.25" max="1" step="0.05"></label>
          <label>Alle Buttons <input type="range" id="edScale" min="0.7" max="1.4" step="0.05"></label>
        </div>
        <div class="editor-row ed-touch-only" id="edPresets"></div>
        <div class="editor-row ed-touch-only gesture-chips" id="edGestures"
             role="group" aria-label="Touch-Gesten belegen (nur per Touch)"></div>
        <h3>Sticks: Deadzone, Kalibrierung &amp; Live-Test</h3>
        <div class="editor-row stick-row ed-stick-controls">
          <label>Deadzone linker Stick
            <input type="range" id="edDeadzoneLeft" min="0" max="0.4" step="0.01">
            <span id="edDeadzoneLeftVal"></span></label>
          <label>Deadzone rechter Stick
            <input type="range" id="edDeadzoneRight" min="0" max="0.4" step="0.01">
            <span id="edDeadzoneRightVal"></span></label>
        </div>
        <div class="editor-row stick-row ed-stick-controls">
          <button type="button" class="menu-bar" id="edCalibrateLeft">Mitte links kalibrieren</button>
          <button type="button" class="menu-bar" id="edCalibrateRight">Mitte rechts kalibrieren</button>
          <button type="button" class="menu-bar" id="edResetCalibration">Kalibrierung zurücksetzen</button>
        </div>
        <div class="editor-row" id="edControllerType" role="group"
             aria-label="Controller-Typ für diesen Spieler wählen"></div>
        <div id="edInputViz" class="input-viz"
             aria-label="Live-Anzeige: Controller-Buttons und Sticks"></div>
        <div class="editor-row">
          <span id="edStickValues" class="stick-values"></span>
        </div>
        <div class="editor-row" id="edResetRow">
          <button type="button" class="menu-bar" id="edResetLayout">Layout zurücksetzen</button>
          <button type="button" class="menu-bar" id="edResetMapping">Belegung zurücksetzen</button>
        </div>
      </div>`;
    const canvasEl = panel.querySelector('#editorCanvas');
    const status = panel.querySelector('#edStatus');
    let selected = 'A';
    // Capture state for the mapping editor. While a capture runs, main.js
    // controller navigation must pause: it can poll isCapturing() /
    // getCaptureState() or subscribe via onCaptureChange. A/B are normal
    // capturable buttons (fresh press), not confirm/back.
    let capture = null; // {action, kind:'touch'|'pad'|'key', seed:Map}
    let captureRaf = 0;
    // V69: 5-Sekunden-Abbruch + virtuelles Layout als Overlay oben.
    let captureTimer = 0, captureCountdownTimer = 0, captureDeadline = 0;
    let layoutTopEl = null, captureBarEl = null;
    function updateCaptureOverlay() {
      const viz = panel.querySelector('#edInputViz');
      const kb = panel.querySelector('#edKeyboardLayout');
      const showPad = capture?.kind === 'pad';
      const showKey = capture?.kind === 'key';
      // Genau EIN virtuelles Geraet sichtbar: Controller und
      // Tastatur/Maus koennen nie ueberlappen. Ohne laufende
      // Belegung ist keins eingeblendet (verschwindet nach Belegen).
      if (viz) viz.style.display = showPad ? 'block' : 'none';
      if (kb) kb.style.display = showKey ? 'block' : 'none';
      if (layoutTopEl) {
        layoutTopEl.classList.toggle('capture-overlay', showPad || showKey);
        layoutTopEl.classList.toggle('is-capturing', showPad || showKey);
        layoutTopEl.dataset.captureKind = showPad ? 'pad' : showKey ? 'key' : '';
        layoutTopEl.setAttribute?.('aria-hidden', showPad || showKey ? 'false' : 'true');
      }
      if (captureBarEl) {
        const left = capture ? Math.max(0, Math.ceil((captureDeadline - Date.now()) / 1000)) : 0;
        captureBarEl.textContent = capture
          ? `${showPad ? '🎮' : '⌨'} „${actionName(capture.action)}“ belegen – ` +
            `Eingabe druecken/tippen · noch ${left} s`
          : '';
        captureBarEl.style.display = (showPad || showKey) ? '' : 'none';
      }
    }

    const items = {};
    const makeItem = (id, label, cls) => {
      const el = document.createElement('div');
      el.className = 'editor-item ' + cls;
      el.textContent = label;
      el.dataset.id = id;
      canvasEl.appendChild(el);
      items[id] = el;
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (capture?.kind === 'touch') {
          finishCapture({ input: id === 'pad' ? 'PAD_DOWN' : id });
          return;
        }
        selected = id;
        el.setPointerCapture(e.pointerId);
        const rect = canvasEl.getBoundingClientRect();
        const move = ev => {
          const pos = id === 'pad' ? settings.layout.pad : settings.layout.buttons[id];
          pos.x = Math.min(97, Math.max(3, ((ev.clientX - rect.left) / rect.width) * 100));
          pos.y = Math.min(95, Math.max(5, ((ev.clientY - rect.top) / rect.height) * 100));
          placeItems();
        };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          el.removeEventListener('lostpointercapture', up);
          save(); applyLayout();
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('lostpointercapture', up);
        syncSliders();
        placeItems();
      });
    };
    makeItem('pad', 'PAD', 'editor-pad');
    for (const id of TOUCH_BUTTONS) {
      const role = TOUCH_BUTTON_ROLES[id];
      makeItem(id, role ? `${role.icon} ${role.label}` : id, 'editor-btn');
    }

    function placeItems() {
      const rect = canvasEl.getBoundingClientRect();
      const base = Math.min(rect.width, rect.height * 1.6) * 0.115 * settings.layout.scale;
      const place = (id, pos, sizePx) => {
        const el = items[id];
        el.style.left = pos.x + '%';
        el.style.top = pos.y + '%';
        el.style.width = sizePx + 'px';
        el.style.height = (TOUCH_PILLS.includes(id) ? sizePx * 0.72 : sizePx) + 'px';
        el.style.opacity = settings.layout.opacity;
        el.classList.toggle('selected', selected === id);
      };
      place('pad', settings.layout.pad, base * 1.9 * settings.layout.pad.size);
      for (const id of TOUCH_BUTTONS) {
        place(id, settings.layout.buttons[id], base * settings.layout.buttons[id].size * (TOUCH_PILLS.includes(id) ? 1.25 : 1));
      }
    }
    const sizeSlider = panel.querySelector('#edSize');
    const opacitySlider = panel.querySelector('#edOpacity');
    const scaleSlider = panel.querySelector('#edScale');
    function syncSliders() {
      const pos = selected === 'pad' ? settings.layout.pad : settings.layout.buttons[selected];
      sizeSlider.value = pos.size;
      opacitySlider.value = settings.layout.opacity;
      scaleSlider.value = settings.layout.scale;
    }
    sizeSlider.addEventListener('input', () => {
      const pos = selected === 'pad' ? settings.layout.pad : settings.layout.buttons[selected];
      pos.size = Number(sizeSlider.value);
      placeItems(); save(); applyLayout();
    });
    opacitySlider.addEventListener('input', () => {
      settings.layout.opacity = Number(opacitySlider.value);
      placeItems(); save(); applyLayout();
    });
    scaleSlider.addEventListener('input', () => {
      settings.layout.scale = Number(scaleSlider.value);
      placeItems(); save(); applyLayout();
    });

    const presetsEl = panel.querySelector('#edPresets');
    for (const [key, preset] of Object.entries(LAYOUT_PRESETS)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset-btn menu-bar';
      b.textContent = preset.name;
      b.addEventListener('click', () => {
        settings.layout = clone(preset);
        save(); applyLayout(); placeItems(); syncSliders();
        status.textContent = `Preset „${preset.name}“ übernommen und gespeichert.`;
      });
      presetsEl.appendChild(b);
    }

    // V15 Gesten-Chips: Touch-Mapping per Chip zuweisen (nur per
    // Touch – dataset.mappingKind='touch' sperrt Controller/Tastatur
    // in der Editor-Navigation von main.js, wie die Touch-Spalte).
    const gesturesEl = panel.querySelector('#edGestures');
    if (gesturesEl) {
      const caption = document.createElement('span');
      caption.textContent = 'Gesten belegen:';
      gesturesEl.appendChild(caption);
      for (const gesture of TOUCH_GESTURES) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'gesture-chip menu-bar mapping-locked touch-only';
        chip.dataset.gesture = gesture;
        chip.dataset.mappingKind = 'touch';
        chip.dataset.mappingControl = 'gesture';
        chip.dataset.lockedFor = 'pad keyboard';
        chip.textContent = TOUCH_GESTURE_LABELS[gesture];
        chip.setAttribute('aria-label',
          `Geste ${TOUCH_GESTURE_LABELS[gesture]} belegen (nur per Touch)`);
        chip.addEventListener('click', () => {
          if (capture?.kind === 'touch') {
            finishCapture({ input: gesture });
          } else {
            status.textContent =
              'Erst unten eine Aktion in der Touch-Spalte antippen, ' +
              `dann den Chip „${TOUCH_GESTURE_LABELS[gesture]}“ – ` +
              'so liegt die Aktion auf dieser Geste (Mehrfach-Häkchen ' +
              'erlaubt Button + Geste zugleich).';
          }
        });
        gesturesEl.appendChild(chip);
      }
    }

    // V11 player tabs P1-P4: the table below always edits editorPlayer's
    // own mapping (Mehrfach/X per player). Selected tab = neon-orange
    // (--indicator), no outline. Built via createElement so main.js can
    // focus them like other .menu-bar controls (data-player).
    const tabsEl = panel.querySelector('#edPlayerTabs');
    const playerTabs = [];
    for (let i = 0; i < PLAYER_COUNT; i++) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'mapping-player-tab menu-bar';
      tab.dataset.player = String(i);
      tab.dataset.mappingControl = 'player-tab';
      tab.setAttribute?.('role', 'tab');
      tab.textContent = `Spieler ${i + 1}`;
      tab.addEventListener('click', () => setEditorPlayer(i));
      tabsEl.appendChild(tab);
      playerTabs.push(tab);
    }
    function renderPlayerTabs() {
      playerTabs.forEach((tab, i) => {
        const active = i === editorPlayer;
        tab.classList.toggle('selected', active);
        tab.classList.toggle('is-active', active);
        tab.setAttribute?.('aria-selected', active ? 'true' : 'false');
        tab.style.outline = 'none';
        tab.style.background = active ? 'var(--indicator, #ff7a00)' : '';
        tab.style.color = active ? '#1a0d00' : '';
        const devices = playerAt(i).devices.join(', ') || 'kein Gerät';
        tab.title = `Spieler ${i + 1}: ${devices}`;
      });
    }
    const inputKindEl = panel.querySelector('#edInputKind');
    const inputKindButtons = {};
    for (const [kind,label] of [['touch','📱 Touch'],['pad','🎮 Controller'],['key','⌨ Tastatur']]) {
      const b=document.createElement('button');b.type='button';b.className='menu-bar mapping-input-kind';
      b.dataset.inputKind=kind;b.textContent=label;
      b.addEventListener('click',()=>{playerAt(editorPlayer).editorInputKind=kind;save();syncInputKind();renderMapping();syncStickPanel();});
      inputKindEl.appendChild(b);inputKindButtons[kind]=b;
    }
    if(forcedKind){inputKindEl.style.display='none';playerAt(editorPlayer).editorInputKind=forcedKind;}
    const sprintBtn=panel.querySelector('#edSprintToggle');
    const syncSprintBtn=()=>{if(!sprintBtn)return;const on=settings.sprintToggle!==false;sprintBtn.textContent=on?'🏃 Sprint: Einmal drücken (Toggle)':'🏃 Sprint: Gedrückt halten';sprintBtn.setAttribute('aria-pressed',String(on));};
    sprintBtn?.addEventListener('click',()=>{settings.sprintToggle=settings.sprintToggle===false;if(!settings.sprintToggle)sprintLatch.fill(false);save();syncSprintBtn();status.textContent=settings.sprintToggle?'Sprint: einmal drücken genügt.':'Sprint: gedrückt halten.';});
    syncSprintBtn();
    function editorInputKind(){
      if(forcedKind)return forcedKind;
      const pl=playerAt(editorPlayer);
      if(['touch','pad','key'].includes(pl.editorInputKind))return pl.editorInputKind;
      const dev=pl.devices||[];
      return dev.some(d=>d.startsWith('gamepad'))?'pad':dev.some(d=>d.startsWith('keyboard'))?'key':'touch';
    }
    function syncInputKind(){
      const kind=editorInputKind();
      panel.dataset.inputKind=kind;
      const title=panel.querySelector('#edTitle');
      if(title)title.textContent=kind==='touch'?'📱 Mobile Settings · Touch Steuerung':kind==='pad'?'🎮 Controller Setting':'⌨ Tastatur Setting';
      for(const [k,b] of Object.entries(inputKindButtons)){
        b.classList.toggle('selected',k===kind);
        b.style.background=k===kind?'var(--indicator, #ff7a00)':'';
        b.style.color=k===kind?'#1a0d00':'';
      }
      // Only show what this player's chosen input uses.
      // V13.1: Deadzone/Kalibrierung + Reset-Zeile bleiben in JEDEM
      // Modus sichtbar (vorher versteckte die pauschale .editor-row-
      // Regel sie in Pad/Key-Modus, wo man sie gerade braucht).
      const show=(sel,on)=>panel.querySelectorAll(sel).forEach(el=>{el.style.display=on?'':'none';});
      show('#editorCanvas,.ed-touch-only',kind==='touch');
      // V58: fremde Belegungs-Spalten komplett entfernen
      panel.querySelectorAll('.mapping-head .mapping-col[data-kind]').forEach(el=>{
        el.style.display=el.dataset.kind===kind?'':'none';
        if(el.dataset.kind!==kind)el.remove();
      });
      show('#edControllerType,#edStickValues',kind==='pad');
      // V69: virtueller Controller / Tastatur+Maus nur waehrend der
      // Belegung als Overlay in der oberen Screen-Haelfte.
      updateCaptureOverlay();
      show('.ed-stick-controls',kind==='pad'); show('#edResetRow',true); // V58 Sticks nur Controller
      panel.querySelectorAll('.mapping-cell').forEach(el=>{
        el.style.display=el.dataset.kind===kind?'':'none';
      });
    }
    function setEditorPlayer(i) {
      if (!validPlayer(i)) return false;
      if (capture && capture.playerIndex !== i) finishCapture({ reason: 'replaced' });
      editorPlayer = i;
      renderPlayerTabs(); syncInputKind();
      renderMapping(); syncInputKind();
      syncStickPanel(); // deadzone sliders + viz follow the player tab
      status.textContent =
        `Belegung für Spieler ${i + 1} (Geräte: ` +
        `${playerAt(i).devices.join(', ') || 'keine'}). ` +
        'Änderungen gelten nur für diesen Spieler.';
      return true;
    }

    // --- Stick panel: deadzone, calibration, type switcher, live viz ---
    // Schematic own drawing per controller type (no photos), built on
    // getInputVizState(editorPlayer): face buttons at their real
    // positions with the type's labels/symbols (PS ✕○□△), bumper/
    // trigger + menu labels, stick positions offset (Switch/Xbox) or
    // symmetric at the bottom with touchpad (PlayStation). Pressed
    // buttons light up neon-orange (no outlining), stick dots move
    // live, axis values as text. Inline styles only (styles.css is
    // another step's file). Buttons/sticks stay direct children of
    // #edInputViz with data-viz-button / data-viz-stick hooks.
    const deadzoneSliders = {
      left: panel.querySelector('#edDeadzoneLeft'),
      right: panel.querySelector('#edDeadzoneRight')
    };
    const deadzoneVals = {
      left: panel.querySelector('#edDeadzoneLeftVal'),
      right: panel.querySelector('#edDeadzoneRightVal')
    };
    const stickValuesEl = panel.querySelector('#edStickValues');
    const vizEl = panel.querySelector('#edInputViz');
    vizEl.style.position = 'relative';
    vizEl.style.display = 'block';
    vizEl.style.width = '100%';
    vizEl.style.maxWidth = '620px';
    vizEl.style.height = '248px';
    vizEl.style.margin = '8px auto';
    vizEl.style.border = '1px solid var(--indicator, #ff7a00)';
    vizEl.style.borderRadius = '64px';
    vizEl.style.background = 'rgba(127, 127, 127, 0.08)';
    vizEl.style.outline = 'none';
    let vizButtons = {};
    let vizStickDots = {};
    let vizBuiltType = null;
    function buildInputViz(type) {
      const def = CONTROLLER_TYPES[type] || CONTROLLER_TYPES.switch;
      vizBuiltType = def.id;
      vizEl.innerHTML = '';
      vizEl.dataset.controllerType = def.id;
      vizButtons = {};
      vizStickDots = {};
      const place = (el, x, y) => {
        el.style.position = 'absolute';
        el.style.left = x + '%';
        el.style.top = y + '%';
        el.style.transform = 'translate(-50%, -50%)';
        el.style.outline = 'none';
        vizEl.appendChild(el);
        return el;
      };
      const makeButton = (index, x, y, { round = false, text = null } = {}) => {
        const el = document.createElement('button'); el.type='button'; // V60 tippbar
        el.className = 'viz-btn viz-btn--' + def.id;
        el.dataset.vizButton = String(index);
        el.dataset.controllerType = def.id;
        el.textContent = text ?? def.shortLabels[index];
        el.title = def.labels[index];
        el.setAttribute?.('aria-label', def.labels[index]);
        el.style.padding = round ? '0' : '5px 10px';
        if (round) {
          el.style.width = '40px';
          el.style.height = '40px';
          el.style.lineHeight = '40px';
        }
        el.style.textAlign = 'center';
        el.style.border = '1px solid var(--indicator, #ff7a00)';
        el.style.borderRadius = '999px';
        el.style.zIndex = '2';
        place(el, x, y);
        vizButtons[index] = el;
        return el;
      };
      // Triggers above bumpers, left/right.
      makeButton(def.triggers.left, 17, 6);
      makeButton(def.bumpers.left, 17, 17);
      makeButton(def.triggers.right, 83, 6);
      makeButton(def.bumpers.right, 83, 17);
      // Menu buttons (Minus/Plus, View/Menu, Create/Options).
      makeButton(def.menuButtons.left, def.layout.menuLeft.x, def.layout.menuLeft.y);
      makeButton(def.menuButtons.right, def.layout.menuRight.x, def.layout.menuRight.y);
      // Face diamond: bottom/right/left/top at the type's positions.
      const face = def.layout.face;
      makeButton(def.faceButtons.bottom, face.x, face.y + 16, { round: true });
      makeButton(def.faceButtons.right, face.x + 8, face.y, { round: true });
      makeButton(def.faceButtons.left, face.x - 8, face.y, { round: true });
      makeButton(def.faceButtons.top, face.x, face.y - 16, { round: true });
      // D-pad cross.
      const dpad = def.layout.dpad;
      makeButton(12, dpad.x, dpad.y - 13, { round: true, text: '↑' });
      makeButton(13, dpad.x, dpad.y + 13, { round: true, text: '↓' });
      makeButton(14, dpad.x - 6.5, dpad.y, { round: true, text: '←' });
      makeButton(15, dpad.x + 6.5, dpad.y, { round: true, text: '→' });
      // PlayStation touchpad in the middle (schematic, not a button).
      if (def.touchpad && def.layout.touchpad) {
        const pad = document.createElement('span');
        pad.className = 'viz-touchpad';
        pad.dataset.vizTouchpad = 'true';
        pad.dataset.controllerType = def.id;
        pad.textContent = 'Touchpad';
        pad.style.width = '24%';
        pad.style.height = '19%';
        pad.style.display = 'flex';
        pad.style.alignItems = 'center';
        pad.style.justifyContent = 'center';
        pad.style.border = '1px solid var(--indicator, #ff7a00)';
        pad.style.borderRadius = '14px';
        place(pad, def.layout.touchpad.x, def.layout.touchpad.y);
      }
      // Sticks at the type's positions; the box is also the stick-click
      // button (10/11) and lights up when clicked, dot moves live.
      for (const stick of ['left', 'right']) {
        const index = stick === 'left' ? 10 : 11;
        const box = document.createElement('button'); box.type='button'; // V60 tippbar
        box.className = 'viz-stick viz-stick--' + stick;
        box.dataset.vizStick = stick;
        box.dataset.vizButton = String(index);
        box.dataset.controllerType = def.id;
        box.title = def.labels[index];
        box.setAttribute?.('aria-label', def.labels[index]);
        box.style.display = 'block';
        box.style.width = '64px';
        box.style.height = '64px';
        box.style.border = '1px solid var(--indicator, #ff7a00)';
        box.style.borderRadius = '50%';
        box.style.zIndex = '2';
        const dot = document.createElement('span');
        dot.className = 'viz-stick-dot';
        dot.textContent = stick === 'left' ? 'L' : 'R';
        dot.style.position = 'absolute';
        dot.style.left = '50%';
        dot.style.top = '50%';
        dot.style.transform = 'translate(-50%, -50%)';
        dot.style.outline = 'none';
        box.appendChild(dot);
        place(box, def.layout.sticks[stick].x, def.layout.sticks[stick].y);
        vizButtons[index] = box;
        vizStickDots[stick] = dot;
      }
      const typeLabel = document.createElement('span');
      typeLabel.className = 'viz-controller-type';
      typeLabel.dataset.vizControllerType = def.id;
      typeLabel.textContent =
        `${def.name} · Sticks ${def.stickLayoutName}`;
      typeLabel.style.fontSize = '0.85em';
      typeLabel.style.opacity = '0.85';
      typeLabel.style.whiteSpace = 'nowrap';
      place(typeLabel, 50, 95);
    }
    // Controller-type switcher for the editor player (Auto/Switch/Xbox/
    // PlayStation/Generisch). Selected = neon-orange, no outline.
    const controllerTypeEl = panel.querySelector('#edControllerType');
    const controllerTypeLabel = document.createElement('span');
    controllerTypeLabel.className = 'controller-type-label';
    controllerTypeEl.appendChild(controllerTypeLabel);
    const controllerTypeButtons = {};
    for (const [option, label] of [
      ['auto', 'Auto'], ['switch', 'Switch'], ['xbox', 'Xbox'],
      ['playstation', 'PlayStation'], ['generic', 'Generisch']
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'controller-type-btn menu-bar';
      b.dataset.controllerTypeOption = option;
      b.dataset.mappingControl = 'controller-type';
      b.textContent = label;
      b.addEventListener('click', () => {
        const info = setControllerTypeInternal(editorPlayer, option,
          { refreshEditor: false });
        if (!info) return;
        const def = CONTROLLER_TYPES[info.effective];
        status.textContent =
          `Spieler ${editorPlayer + 1}: Controller-Typ ` +
          `${option === 'auto' ? 'Auto' : def.shortName} – aktiv: ` +
          `${def.name} (gespeichert). ` +
          (info.remapped
            ? `Standard-Belegung übernommen: Springen = ` +
              `${def.names[def.jumpButton]}, Rennen + Item = ` +
              `${def.names[2]}, Weitsprung = ${def.names[2]} + ` +
              `${def.names[def.jumpButton]} + ${def.names[5]}.`
            : info.preservedCustom
              ? 'Deine eigene Belegung bleibt unverändert – nur ' +
                'Button-Namen und Zeichnung wechseln.'
              : 'Die Belegung passt bereits zu diesem Typ.');
        renderMapping();
        syncStickPanel();
      });
      controllerTypeEl.appendChild(b);
      controllerTypeButtons[option] = b;
    }
    function syncControllerTypeSwitcher() {
      syncDetectedControllerType(editorPlayer);
      const selection = controllerSelection(editorPlayer);
      const effective = effectiveControllerType(editorPlayer);
      const def = CONTROLLER_TYPES[effective];
      controllerTypeEl.dataset.controllerType = effective;
      controllerTypeEl.dataset.controllerTypeSelection = selection;
      controllerTypeLabel.textContent =
        `Controller-Typ Spieler ${editorPlayer + 1}: ${def.name} ` +
        `(${selection === 'auto' ? 'automatisch erkannt' : 'manuell'}): `;
      for (const [option, b] of Object.entries(controllerTypeButtons)) {
        const active = option === selection;
        b.dataset.player = String(editorPlayer);
        b.classList.toggle('selected', active);
        b.classList.toggle('is-active', active);
        b.setAttribute?.('aria-pressed', active ? 'true' : 'false');
        b.style.outline = 'none';
        b.style.background = active ? 'var(--indicator, #ff7a00)' : '';
        b.style.color = active ? '#1a0d00' : '';
      }
      if (vizBuiltType !== effective) buildInputViz(effective);
    }
    buildInputViz(effectiveControllerType(editorPlayer));
    // V60 (Leon): Controller-Button-Layout in der oberen Haelfte,
    // per Touchscreen tippbar zum Einstellen. Selbiges Tastatur/Maus.
    const layoutTop = document.createElement('div');
    layoutTop.className = 'editor-layout-top';
    layoutTopEl = layoutTop;
    // V69: kein Platz im Fluss mehr – fixed Overlay oben (CSS
    // .capture-overlay), snapt von oben in die sichtbare Haelfte,
    // egal wo in der Liste man gerade ist. Darunter ist nichts
    // bedienbar (Overlay faengt alle Taps), nach dem Belegen weg.
    const captureBar = document.createElement('div');
    captureBar.className = 'capture-countdown';
    captureBar.setAttribute?.('role', 'status');
    captureBarEl = captureBar;
    layoutTop.appendChild(captureBar);
    const mappingScroll = panel.querySelector('.mapping-scroll');
    if (mappingScroll?.parentNode) mappingScroll.parentNode.insertBefore(layoutTop, mappingScroll);
    layoutTop.appendChild(vizEl);
    const kbLayout = document.createElement('div');
    kbLayout.className = 'kb-layout'; kbLayout.id = 'edKeyboardLayout';
    kbLayout.style.cssText = 'display:none;width:100%;max-width:680px;margin:8px auto;padding:10px;border:1px solid var(--indicator,#ff7a00);border-radius:18px;background:rgba(127,127,127,.08)';
    layoutTop.appendChild(kbLayout);
    {
      const rows = [
        [['Escape','Esc'],['Digit1','1'],['Digit2','2'],['Digit3','3'],['Digit4','4'],['KeyQ','Q'],['KeyW','W'],['KeyE','E'],['KeyR','R'],['KeyT','T']],
        [['Tab','Tab'],['KeyA','A'],['KeyS','S'],['KeyD','D'],['KeyF','F'],['KeyG','G'],['KeyH','H'],['KeyJ','J'],['KeyK','K'],['Enter','⏎']],
        [['ShiftLeft','Shift'],['KeyZ','Z'],['KeyX','X'],['KeyC','C'],['KeyV','V'],['KeyB','B'],['KeyN','N'],['KeyM','M'],['ShiftRight','Shift']],
        [['ControlLeft','Strg'],['AltLeft','Alt'],['Space','Leertaste'],['ArrowLeft','←'],['ArrowUp','↑'],['ArrowDown','↓'],['ArrowRight','→']]
      ];
      for (const row of rows) {
        const r = document.createElement('div');
        r.style.cssText = 'display:flex;gap:5px;justify-content:center;margin:4px 0';
        for (const [code,label] of row) {
          const b = document.createElement('button'); b.type='button';
          b.className='kb-key'; b.dataset.keyCode=code; b.textContent=label;
          b.style.cssText='flex:1;min-height:44px;border-radius:9px;border:1px solid var(--indicator,#ff7a00);background:rgba(255,255,255,.08);color:inherit;font-weight:800;cursor:pointer;touch-action:manipulation';
          if (code==='Space') b.style.flex='3';
          r.appendChild(b);
        }
        kbLayout.appendChild(r);
      }
      const mouse = document.createElement('div');
      mouse.style.cssText='display:flex;gap:5px;justify-content:center;margin-top:8px';
      for (const [code,label] of [['MouseLeft','🖱 Links'],['MouseMiddle','🖱 Mitte'],['MouseRight','🖱 Rechts']]) {
        const b=document.createElement('button'); b.type='button';
        b.className='kb-key mouse-btn'; b.dataset.keyCode=code; b.textContent=label;
        b.style.cssText='flex:1;min-height:44px;border-radius:12px;border:1px solid var(--indicator,#ff7a00);background:rgba(255,255,255,.08);color:inherit;font-weight:800;cursor:pointer;touch-action:manipulation';
        mouse.appendChild(b);
      }
      kbLayout.appendChild(mouse);
    }
    // Tippen aufs Layout: laeuft eine Belegung, wird der getippte
    // Button/die Taste uebernommen (ohne Geraet anschliessen).
    // Sonst zeigt der Status, welche Aktion darauf liegt.
    vizEl.addEventListener('click', e => {
      const btn = e.target.closest?.('[data-viz-button]');
      if (!btn) return;
      const input = String(btn.dataset.vizButton);
      if (capture?.kind === 'pad') { finishCapture({ input }); return; }
      const acts = actionsOf(playerAt(editorPlayer).padMap[input]);
      status.textContent = `Controller ${inputLabel('pad', input)}: ` +
        (acts.length ? acts.map(actionName).join(' + ') :
          'nicht belegt – tippe unten eine Aktion an und dann hier den Button.');
    });
    updateCaptureOverlay();
    kbLayout.addEventListener('click', e => {
      const btn = e.target.closest?.('[data-key-code]');
      if (!btn) return;
      const input = btn.dataset.keyCode;
      if (capture?.kind === 'key') { finishCapture({ input }); return; }
      const acts = actionsOf(playerAt(editorPlayer).keyMap[input]);
      status.textContent = `Tastatur/Maus ${inputLabel('key', input)}: ` +
        (acts.length ? acts.map(actionName).join(' + ') :
          'nicht belegt – tippe unten eine Aktion an und dann hier die Taste.');
    });
    let vizRaf = 0;
    function updateInputViz() {
      const viz = getInputVizState(editorPlayer);
      if (viz) {
        if (viz.controllerType !== vizBuiltType) {
          buildInputViz(viz.controllerType);
          syncControllerTypeSwitcher();
        }
        for (const [index, el] of Object.entries(vizButtons)) {
          const pressed = !!viz.buttons[index];
          el.classList.toggle('pressed', pressed);
          el.classList.toggle('is-active', pressed);
          el.style.background = pressed ? 'var(--indicator, #ff7a00)' : '';
          el.style.color = pressed ? '#1a0d00' : '';
          el.style.outline = 'none';
        }
        for (const stick of ['left', 'right']) {
          const dot = vizStickDots[stick];
          dot.style.left = `${50 + viz.sticks[stick].x * 40}%`;
          dot.style.top = `${50 + viz.sticks[stick].y * 40}%`;
        }
        const fmt = v => (v >= 0 ? '+' : '') + v.toFixed(2);
        stickValuesEl.textContent =
          `Spieler ${editorPlayer + 1} · Gerät: ${viz.device || 'keins'}` +
          `${viz.connected ? '' : ' (kein Controller verbunden)'} · ` +
          `Controller: ${viz.controllerTypeName} · ` +
          `Links x=${fmt(viz.axes[0])} y=${fmt(viz.axes[1])} ` +
          `(roh ${fmt(viz.rawAxes[0])}/${fmt(viz.rawAxes[1])}) · ` +
          `Rechts x=${fmt(viz.axes[2])} y=${fmt(viz.axes[3])} ` +
          `(roh ${fmt(viz.rawAxes[2])}/${fmt(viz.rawAxes[3])})`;
      }
      if (editorIsOpen && typeof requestAnimationFrame === 'function') {
        vizRaf = requestAnimationFrame(updateInputViz);
      }
    }
    function syncStickPanel() { syncInputKind();
      for (const stick of ['left', 'right']) {
        const dz = getDeadzone(editorPlayer, stick);
        deadzoneSliders[stick].value = dz;
        deadzoneVals[stick].textContent = `${Math.round(dz * 100)} %`;
      }
      syncControllerTypeSwitcher();
      // One immediate paint; the rAF loop keeps it live while open.
      const wasOpen = editorIsOpen;
      editorIsOpen = false; // do not spawn a second loop from here
      updateInputViz();
      editorIsOpen = wasOpen;
    }
    for (const stick of ['left', 'right']) {
      deadzoneSliders[stick].addEventListener('input', () => {
        const value = setDeadzone(editorPlayer, stick,
          Number(deadzoneSliders[stick].value));
        deadzoneVals[stick].textContent = `${Math.round(value * 100)} %`;
        status.textContent =
          `Spieler ${editorPlayer + 1}: Deadzone ${stick === 'left' ? 'linker' : 'rechter'} ` +
          `Stick = ${Math.round(value * 100)} % (gespeichert).`;
      });
    }
    const calibrateFromEditor = stick => {
      const offset = calibrateStick(editorPlayer, stick);
      status.textContent = offset
        ? `Spieler ${editorPlayer + 1}: Mitte ${stick === 'left' ? 'links' : 'rechts'} ` +
          `kalibriert (Offset x=${offset.x.toFixed(2)}, y=${offset.y.toFixed(2)}, gespeichert).`
        : 'Kein Controller für diesen Spieler verbunden – erst verbinden, dann kalibrieren.';
      syncStickPanel();
    };
    panel.querySelector('#edCalibrateLeft')
      .addEventListener('click', () => calibrateFromEditor('left'));
    panel.querySelector('#edCalibrateRight')
      .addEventListener('click', () => calibrateFromEditor('right'));
    panel.querySelector('#edResetCalibration').addEventListener('click', () => {
      resetCalibration(editorPlayer);
      status.textContent =
        `Spieler ${editorPlayer + 1}: Kalibrierung zurückgesetzt (Mitte = 0/0).`;
      syncStickPanel();
    });

    const MAPS = {
      touch: () => playerAt(editorPlayer).touchMap,
      pad: () => playerAt(editorPlayer).padMap,
      key: () => playerAt(editorPlayer).keyMap
    };
    const KIND_LABEL = { touch: 'Touch', pad: 'Controller', key: 'Tastatur' };
    function inputLabel(kind, input) {
      if (TOUCH_GESTURE_LABELS[input]) return TOUCH_GESTURE_LABELS[input];
      if (input === 'PAD_DOWN') return 'Pad ↓';
      if (input === 'PAD_UP') return 'Pad ↑';
      if (input === 'stickDown') return 'Stick ↓';
      if (input === 'stickUp') return 'Stick ↑';
      if (input === 'rstickLeft') return 'Rechter Stick ←';
      if (input === 'rstickRight') return 'Rechter Stick →';
      if (input === 'rstickUp') return 'Rechter Stick ↑';
      if (input === 'rstickDown') return 'Rechter Stick ↓';
      const parts = comboParts(input);
      if (parts) {
        // Button names of the editor player's controller type, e.g.
        // Switch "Y + B + R", Xbox "X + A + RB", PlayStation
        // "Quadrat + Kreuz + R1 (Kombination)"; Tastatur
        // "Shift links + Leertaste + R (Kombination)".
        const type = effectiveControllerType(editorPlayer);
        const label = part => kind === 'pad'
          ? padButtonLabel(type, part, 'name')
          : kind === 'key' ? (KEY_NAMES[part] || part) : part;
        return parts.map(label).join(' + ') + ' (Kombination)';
      }
      if (kind === 'touch') return input;
      if (kind === 'pad') {
        // e.g. "Kreuz ✕ (unten)" on PlayStation instead of Switch "B".
        return padButtonLabel(effectiveControllerType(editorPlayer), input);
      }
      return KEY_NAMES[input] || input;
    }
    function bindsFor(kind, action) {
      return Object.entries(MAPS[kind]())
        .filter(([, a]) => actionsOf(a).includes(action)).map(([i]) => i);
    }
    function essentialWarning() {
      const pl = playerAt(editorPlayer);
      const missing = unboundEssentials([pl.touchMap, pl.padMap, pl.keyMap]);
      return missing.length
        ? ` ⚠ Achtung: ${missing.map(a => actionName(a)).join(', ')} ist nirgends belegt!`
        : '';
    }
    function assign(kind, action, input) {
      const allow = !!playerAt(editorPlayer).allowMulti[kind][action];
      const result = assignBind(MAPS[kind](), input, action, allow);
      if (!result.ok) return false; // V54: direkt ersetzen bzw. bei Mehrfach dazu
      playerAt(editorPlayer)[MAP_FIELD[kind]] = result.map;
      save(); applyLayout();
      const stacked = result.inputActions || [action];
      status.textContent =
        `Spieler ${editorPlayer + 1}: ${KIND_LABEL[kind]} ${inputLabel(kind, input)} = ` +
        `${stacked.map(actionName).join(' + ')} (gespeichert).` +
        (stacked.length > 1 ? ' Alle diese Aktionen lösen gleichzeitig aus.' : '') +
        essentialWarning();
      return true;
    }
    // --- Mapping capture (V8.2 API for controller-driven navigation) -----
    // startCapture(action, kind) arms a capture; only a FRESH press counts
    // (buttons/stick held at arm time are seeded, incl. the wake-up press
    // of a pad that connects mid-capture). Result/abort are reported via
    // onCaptureChange({phase:'start'|'done'|'cancel', action, kind,
    // input?, ok?, reason?, slot?}) and the status line. A pad disconnect
    // during a pad capture cancels cleanly instead of hanging. After a
    // pad capture the used button/stick stays suppressed until released,
    // so it cannot immediately trigger a menu action or gameplay edge;
    // main.js can also check getSuppressedPadButtons(slot).
    function seedCapturePad(pad) {
      if (!capture || capture.kind !== 'pad') return;
      capture.seed.set(pad.index, {
        buttons: new Set(pad.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0)),
        stick: Math.abs(pad.axes[1] || 0) > 0.7 ? Math.sign(pad.axes[1]) : 0,
        rstick: dominantLookDirection(pad.axes[2] || 0, pad.axes[3] || 0, 0.7)
      });
    }
    function stopCaptureListeners() {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(captureRaf);
      captureRaf = 0;
      if (captureTimer) clearTimeout(captureTimer);
      if (captureCountdownTimer) clearInterval(captureCountdownTimer);
      captureTimer = 0; captureCountdownTimer = 0; captureDeadline = 0;
      if (typeof window.removeEventListener === 'function') {
        window.removeEventListener('keydown', onCaptureKey, true);
        window.removeEventListener('keyup', onCaptureKeyUp, true);
        window.removeEventListener('mousedown', onCaptureMouse, true);
      }
    }
    function finishCapture({ input = null, reason = null, slot = null, pad = null } = {}) {
      if (!capture) return false;
      const done = capture;
      capture = null;
      stopCaptureListeners();
      let ok = false;
      if (input !== null && input !== undefined) {
        editorPlayer = done.playerIndex;
        ok = assign(done.kind, done.action, input);
      } else if (reason === 'disconnect') {
        status.textContent =
          'Controller getrennt – Belegung abgebrochen. Tippe die Aktion erneut an, sobald er wieder verbunden ist.';
      } else if (reason === 'timeout') {
        status.textContent =
          '⏱ Zeit um (5 Sekunden) – Belegung automatisch abgebrochen. ' +
          'Tippe die Aktion erneut an, wenn du bereit bist.';
      } else if (reason === 'escape') {
        status.textContent = 'Tasten-Belegung abgebrochen.';
      } else if (reason && reason !== 'replaced' && reason !== 'close') {
        status.textContent = 'Belegung abgebrochen.';
      }
      if (done.kind === 'pad' && pad && slot !== null && slot >= 0) {
        // The capturing press must not leak into menu/game input.
        const owner = gamepadOwner(slot);
        const released = padActions(slot);
        suppressHeldPad(slot, pad);
        if (owner !== null) reconcilePrev(owner, released);
      }
      if (done.kind === 'key' && input) {
        // Suppress the captured key (or every combo part) until keyup.
        for (const code of comboParts(input) || [input]) suppressedKeys.add(code);
      }
      emitCapture({
        phase: input !== null && input !== undefined ? 'done' : 'cancel',
        action: done.action, kind: done.kind, input, ok, reason, slot,
        playerIndex: done.playerIndex
      });
      updateCaptureOverlay(); // belegt/abgebrochen: Layout verschwindet
      renderMapping();
      return true;
    }
    function cancelCapture(reason = 'cancel') {
      return finishCapture({ reason });
    }
    function startCapture(action, kind, via = 'touch', playerIndex = editorPlayer) {
      if (!KEY_ACTIONS.some(a => a.id === action) ||
          !['touch', 'pad', 'key'].includes(kind) ||
          !validPlayer(playerIndex)) return false;
      // V9: controller/keyboard must not arm a touch capture.
      if (!mappingEditableVia(kind, via)) {
        status.textContent =
          '🔒 Touch-Mapping ist für Controller und Tastatur gesperrt – ' +
          'bitte per Touch ändern. Controller- und Tastatur-Mapping gehen ' +
          'weiterhin mit dem Controller.';
        return false;
      }
      if (capture) finishCapture({ reason: 'replaced' });
      editorPlayer = playerIndex;
      renderPlayerTabs();
      // longJump captures a COMBO: hold the buttons/keys overlapping,
      // then release all — the collected set becomes the combo bind
      // (a single button/key stays a single bind). All other actions
      // capture one fresh input exactly as before.
      capture = {
        action, kind, playerIndex, seed: new Map(),
        comboCollected: new Set(), comboHeld: new Set(), comboPadIndex: null
      };
      const name = actionName(action);
      const comboExample = kind === 'pad'
        ? (() => {
            const def = CONTROLLER_TYPES[effectiveControllerType(playerIndex)];
            return `${def.names[2]}+${def.names[def.jumpButton]}+${def.names[5]}`;
          })()
        : 'Shift+Leertaste+R';
      const comboHint = action === 'longJump' && kind !== 'touch'
        ? `Halte jetzt alle ${kind === 'pad' ? 'Buttons' : 'Tasten'} für „${name}“ ` +
          `gleichzeitig gedrückt (z. B. ${comboExample}) und lasse dann alle los …`
        : null;
      status.textContent = `Spieler ${playerIndex + 1}: ` + (comboHint || (kind === 'touch'
        ? `Tippe jetzt oben den Touch-Button oder einen Gesten-Chip (Wisch/Doppeltipp) für „${name}“ an (PAD = Pad nach unten) …`
        : kind === 'pad'
          ? (connectedGamepads().length
            ? `Drücke jetzt den Controller-Button für „${name}“, drücke den linken Stick hoch/runter oder den rechten Stick in eine Richtung …`
            : `Tippe oben im Controller-Layout den Button für „${name}“ an (oder drücke ihn am Controller) …`)
          : `Tippe oben im Tastatur-Layout die Taste für „${name}“ an oder drücke sie … (Esc bricht ab)`));
      // V69: 5 Sekunden ab jetzt, dann automatisch abbrechen.
      captureDeadline = Date.now() + MAPPING_CAPTURE_TIMEOUT_MS;
      captureTimer = setTimeout(() => {
        if (capture) finishCapture({ reason: 'timeout' });
      }, MAPPING_CAPTURE_TIMEOUT_MS);
      captureTimer?.unref?.();
      captureCountdownTimer = setInterval(updateCaptureOverlay, 200);
      captureCountdownTimer?.unref?.();
      updateCaptureOverlay(); // Controller/Tastatur blendet oben ein
      emitCapture({ phase: 'start', action, kind, input: null, ok: false, reason: null, slot: null, playerIndex,
        timeoutMs: MAPPING_CAPTURE_TIMEOUT_MS });
      if (kind === 'pad') {
        pollGamepads();
        for (const pad of rawPads()) seedCapturePad(pad);
        pollCapture();
      }
      if (kind === 'key') {
        window.addEventListener('keydown', onCaptureKey, true);
        window.addEventListener('keyup', onCaptureKeyUp, true);
        window.addEventListener('mousedown', onCaptureMouse, true);
      }
      return true;
    }
    function pollCapture() {
      if (!capture || capture.kind !== 'pad') return;
      pollGamepads(); // disconnect here cancels via the editor bridge
      if (!capture || capture.kind !== 'pad') return;
      for (const pad of rawPads()) {
        if (!capture.seed.has(pad.index)) seedCapturePad(pad);
        const seed = capture.seed.get(pad.index);
        // Seeded inputs that returned to neutral may capture on re-press.
        for (const i of [...seed.buttons]) {
          if (!pad.buttons[i]?.pressed) seed.buttons.delete(i);
        }
        const ay = pad.axes[1] || 0;
        if (Math.abs(ay) <= 0.7) seed.stick = 0;
        const rLook = dominantLookDirection(pad.axes[2] || 0, pad.axes[3] || 0, 0.7);
        if (!rLook) seed.rstick = null;
        const slotInfo = knownPads.get(pad.index);
        const slot = slotInfo ? slotInfo.slot : null;
        const fresh = pad.buttons
          .map((b, i) => b.pressed && !seed.buttons.has(i) ? i : -1)
          .filter(i => i >= 0);
        if (capture.action === 'longJump') {
          // Combo capture: collect overlapping fresh buttons; finish
          // when all of them are released again.
          if (fresh.length) {
            capture.comboPadIndex = pad.index;
            fresh.forEach(i => capture.comboCollected.add(i));
          } else if (capture.comboCollected.size &&
              capture.comboPadIndex === pad.index) {
            const parts = [...capture.comboCollected];
            finishCapture({
              input: parts.length === 1 ? parts[0] : comboInput(parts),
              slot, pad
            });
            return;
          }
          if (capture.comboCollected.size) continue; // wait for release
        }
        // Stick capture: left stick up/down vs. right stick dominant
        // direction — the stronger deflection wins.
        const leftMag = Math.abs(ay) > 0.7 && Math.sign(ay) !== seed.stick
          ? Math.abs(ay) : 0;
        const rightMag = rLook && rLook !== seed.rstick
          ? Math.max(Math.abs(pad.axes[2] || 0), Math.abs(pad.axes[3] || 0)) : 0;
        if (leftMag || rightMag) {
          finishCapture({
            input: rightMag > leftMag
              ? RSTICK_INPUTS[rLook]
              : ay > 0 ? 'stickDown' : 'stickUp',
            slot, pad
          });
          return;
        }
        if (capture.action !== 'longJump' && fresh.length) {
          finishCapture({ input: fresh[0], slot, pad });
          return;
        }
      }
      if (typeof requestAnimationFrame === 'function') {
        captureRaf = requestAnimationFrame(pollCapture);
      }
    }
    function onCaptureKey(e) {
      if (!capture || capture.kind !== 'key') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { finishCapture({ reason: 'escape' }); return; }
      if (capture.action === 'longJump') {
        if (!e.repeat && e.code) {
          capture.comboCollected.add(e.code);
          capture.comboHeld.add(e.code);
          status.textContent =
            `Kombination: ${[...capture.comboCollected]
              .map(c => KEY_NAMES[c] || c).join(' + ')} – ` +
            'weitere Tasten dazu halten oder alle loslassen …';
        }
        return;
      }
      finishCapture({ input: e.code });
    }
    // V69: echte Maus-Taste sofort uebernehmen (analog Controller).
    // Klicks auf die virtuellen Tasten selbst laesst der Layout-
    // Click-Handler uebernehmen, sonst wuerde MouseLeft gewinnen.
    function onCaptureMouse(e) {
      if (!capture || capture.kind !== 'key') return;
      if (e.target?.closest?.('[data-key-code]')) return;
      const input = ['MouseLeft', 'MouseMiddle', 'MouseRight'][e.button];
      if (!input) return;
      e.preventDefault?.(); e.stopPropagation?.();
      finishCapture({ input });
    }
    function onCaptureKeyUp(e) {
      if (!capture || capture.kind !== 'key' ||
          capture.action !== 'longJump') return;
      capture.comboHeld.delete(e.code);
      if (capture.comboCollected.size && capture.comboHeld.size === 0) {
        const parts = [...capture.comboCollected];
        finishCapture({
          input: parts.length === 1 ? parts[0] : comboInput(parts)
        });
      }
    }
    // Live device changes while the editor is open.
    editorBridge = {
      onPadConnect(slot, pad) {
        if (capture?.kind !== 'pad') return;
        seedCapturePad(pad); // wake-up press does not capture instantly
        status.textContent =
          `Controller verbunden – drücke jetzt den Button für „${actionName(capture.action)}“ …`;
        if (!captureRaf) pollCapture();
      },
      onPadDisconnect() {
        if (capture?.kind === 'pad') finishCapture({ reason: 'disconnect' });
      },
      cancelCapture,
      startCapture,
      setEditorPlayer,
      getEditorPlayer: () => editorPlayer,
    getSprintToggle: () => settings.sprintToggle !== false,
    setSprintToggle: on => { settings.sprintToggle=!!on; if(!on)sprintLatch.fill(false); save(); return settings.sprintToggle; },
    getSprintState: i => validPlayer(i) ? !!sprintLatch[i] : null,
      refreshMapping: () => {
        renderPlayerTabs(); renderMapping(); syncStickPanel(); return true;
      },
      refreshControllerType: () => {
        renderMapping(); syncStickPanel(); return true;
      },
      isCapturing: () => !!capture,
      getCaptureState: () => capture
        ? { capturing: true, action: capture.action, kind: capture.kind, playerIndex: capture.playerIndex,
            timeoutMs: MAPPING_CAPTURE_TIMEOUT_MS,
            remainingMs: Math.max(0, captureDeadline - Date.now()) }
        : { capturing: false, action: null, kind: null, playerIndex: editorPlayer }
    };
    function renderMapping() {
      syncDetectedControllerType(editorPlayer);
      const wrap = panel.querySelector('#edMapping');
      wrap.innerHTML = '';
      // Table semantics/classes for Paket B (styles.css): .mapping-table
      // rows .mapping-row[data-action], cells .mapping-cell--<kind>
      // [data-kind][data-action]; touch cells .mapping-locked
      // [data-locked-for="pad keyboard"] with .mapping-lock-hint.
      // Focus (main.js): .pad-focused/.editor-focus/.is-focused on the
      // control, .focus-cell on its cell, .focus-row on its row.
      if (!wrap.classList.contains('mapping-table')) wrap.classList.add('mapping-table');
      wrap.setAttribute?.('role', 'table');
      for (const action of KEY_ACTIONS) {
        const movement = ['left', 'right', 'sneak'].includes(action.id);
        const row = document.createElement('div');
        row.className = 'mapping-row';
        row.dataset.action = action.id;
        row.dataset.player = String(editorPlayer);
        row.setAttribute?.('role', 'row');
        row.style.gridTemplateColumns='minmax(90px,1fr) 2fr'; // V58 nur eigene Spalte
        const name = document.createElement('span');
        name.className = 'mapping-action mapping-col-action';
        name.textContent = action.name;
        name.setAttribute?.('role', 'rowheader');
        row.appendChild(name);
        // V58 (Leon): Touch-Steuerung ohne Tastatur/Controller,
        // Controller ohne Touch/Tastatur, Tastatur ohne Touch/Controller.
        for (const kind of [editorInputKind()]) {
          const cell = document.createElement('span');
          cell.className = `mapping-cell mapping-cell--${kind} mapping-col-${kind}` +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          cell.dataset.kind = kind;
          cell.dataset.action = action.id;
          cell.dataset.player = String(editorPlayer);
          if (kind === 'touch') cell.dataset.lockedFor = 'pad keyboard';
          cell.setAttribute?.('role', 'cell');
          const lockHint = () => {
            if (kind !== 'touch') return;
            const hint = document.createElement('span');
            hint.className = 'mapping-lock-hint';
            hint.textContent = '🔒 Nur per Touch änderbar';
            cell.appendChild(hint);
          };
          if (movement && kind !== 'key') {
            const fixed = document.createElement('span');
            fixed.className = 'mapping-fixed';
            fixed.textContent = kind === 'touch' ? 'Touch: Pad' : 'Controller: Kreuz/Stick';
            cell.appendChild(fixed);
            lockHint();
            row.appendChild(cell);
            continue;
          }
          const binds = bindsFor(kind, action.id);
          const dup = binds.length > 1;
          const allowed = !!playerAt(editorPlayer).allowMulti[kind][action.id];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `mapping-bind mapping-bind--${kind}` +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          btn.dataset.mappingKind = kind;
          btn.dataset.mappingAction = action.id;
          btn.dataset.mappingControl = 'bind';
          btn.dataset.player = String(editorPlayer);
          if (kind === 'touch') btn.dataset.lockedFor = 'pad keyboard';
          // "(+n)" marks an input that carries n further stacked actions.
          const bindLabel = i => {
            const count = actionsOf(MAPS[kind]()[i]).length;
            return inputLabel(kind, i) + (count > 1 ? ` (+${count - 1})` : '');
          };
          btn.textContent = `${KIND_LABEL[kind]}: ${binds.map(bindLabel).join(', ') || '—'}` +
            (dup ? (allowed ? ' ⧉ mehrfach' : ' ⚠ doppelt') : '');
          if (dup && !allowed) row.classList.add('conflict');
          btn.addEventListener('click', () => startCapture(action.id, kind, 'touch'));
          const label = document.createElement('label');
          label.className = 'multi-check mapping-multi' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          label.title = 'Mehrfachbelegung erlauben';
          const check = document.createElement('input');
          check.type = 'checkbox';
          check.className = 'mapping-multi-check' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          check.dataset.mappingKind = kind;
          check.dataset.mappingAction = action.id;
          check.dataset.mappingControl = 'multi';
          check.dataset.player = String(editorPlayer);
          if (kind === 'touch') check.dataset.lockedFor = 'pad keyboard';
          check.checked = allowed;
          check.setAttribute('aria-label', `Mehrfachbelegung für ${action.name} (${KIND_LABEL[kind]}) erlauben`);
          check.addEventListener('change', () => {
            playerAt(editorPlayer).allowMulti[kind][action.id] = check.checked;
            save();
            status.textContent = check.checked
              ? `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) erlaubt – ` +
                'die Aktion darf jetzt auch auf einen Input gestapelt werden, der schon andere Aktionen trägt.'
              : `Mehrfachbelegung für „${action.name}“ (${KIND_LABEL[kind]}) gesperrt.` +
                (binds.length > 1 ? ' Bestehende Doppelbelegung ist markiert – lösche sie mit ✕ oder aktiviere das Kästchen.' : '');
            renderMapping();
          });
          label.appendChild(check);
          label.appendChild(document.createTextNode('Mehrfach'));
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'bind-delete mapping-delete' +
            (kind === 'touch' ? ' mapping-locked touch-only' : '');
          del.dataset.mappingKind = kind;
          del.dataset.mappingAction = action.id;
          del.dataset.mappingControl = 'delete';
          del.dataset.player = String(editorPlayer);
          if (kind === 'touch') del.dataset.lockedFor = 'pad keyboard';
          del.textContent = '✕';
          del.title = `Belegung löschen (${KIND_LABEL[kind]})`;
          del.setAttribute('aria-label', `Belegung für ${action.name} (${KIND_LABEL[kind]}) löschen`);
          del.disabled = !binds.length;
          del.dataset.deleteImmediate = 'true';
          // V69 (Leon): ✕ druecken loescht SOFORT – kein Doppel-Tap,
          // kein zweites Loeschen, keine Bestaetigung.
          del.addEventListener('click', () => {
            if (capture) finishCapture({ reason: 'replaced' });
            const next = deleteBind(MAPS[kind](), action.id);
            playerAt(editorPlayer)[MAP_FIELD[kind]] = next;
            save(); applyLayout(); renderMapping();
            status.textContent =
              `Spieler ${editorPlayer + 1}: Belegung gelöscht: „${action.name}“ (${KIND_LABEL[kind]}) ist jetzt unbelegt (—).` +
              essentialWarning();
          });
          cell.appendChild(btn);
          cell.appendChild(label);
          cell.appendChild(del);
          lockHint();
          row.appendChild(cell);
        }
        wrap.appendChild(row);
      }
    }
    renderPlayerTabs();
    renderMapping();
    syncStickPanel();
    if (typeof requestAnimationFrame === 'function') {
      vizRaf = requestAnimationFrame(updateInputViz); // live viz loop
    }
    panel.querySelector('#edResetLayout').addEventListener('click', () => {
      settings.layout = clone(LAYOUT_PRESETS.standard);
      save(); applyLayout(); placeItems(); syncSliders();
      status.textContent = 'Layout auf Standard zurückgesetzt.';
    });
    panel.querySelector('#edResetMapping').addEventListener('click', () => {
      const defaults = defaultPlayerMapping(editorPlayer);
      const pl = playerAt(editorPlayer);
      const type = effectiveControllerType(editorPlayer);
      pl.touchMap = defaults.touchMap;
      pl.padMap = defaultPadMapFor(type);
      pl.keyMap = defaults.keyMap;
      pl.allowMulti = defaults.allowMulti;
      pl.sticks = defaults.sticks; // deadzone 15 %, calibration zeroed
      appliedControllerType[editorPlayer] = type;
      save(); applyLayout(); renderMapping(); syncStickPanel();
      status.textContent =
        `Belegung, Mehrfach-Kästchen, Deadzone und Kalibrierung für ` +
        `Spieler ${editorPlayer + 1} auf den Standard ` +
        `(${CONTROLLER_TYPES[type].name}) zurückgesetzt ` +
        '(Geräte und Controller-Typ bleiben).';
    });
    panel.querySelector('.editor-close').addEventListener('click', () => {
      if (capture) finishCapture({ reason: 'close' });
      editorBridge = null;
      editorIsOpen = false;
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(vizRaf);
      vizRaf = 0;
      applyTouchVisibility();
      panel.classList.add('hidden');
      panel.innerHTML = '';
      onClose?.();
    });
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => { placeItems(); syncSliders(); });
    } else { placeItems(); syncSliders(); }
  }

  applyLayout();
  pollGamepads(); // a pad connected before load counts from the start
  applyTouchVisibility();
  const api = {
    // Existing API (unchanged signatures).
    settings, readInputs, applyLayout, setLocalMode, setFaceToFace,
    isFaceToFace: () => faceMode, openEditor, resetEdges,
    setTouchVisibility, noteGamepadActivity, noteTouchActivity,
    // Persist settings after main.js changed them directly (layout,
    // mapping, checkboxes, …) — no slider-event workaround needed.
    save,
    // Re-render the mapping rows after external settings changes;
    // returns false when the editor is closed (nothing to render).
    renderMapping: () => editorBridge ? editorBridge.refreshMapping() : false,
    // V8.2 device API for main.js.
    noteKeyboardActivity, pollGamepads, releaseAllInputs, destroy,
    getActiveDevice: () => activeDevice,
    isTouchVisible,
    getConnectedGamepads: connectedGamepads,
    getInputState: () => ({
      activeDevice, touchVisible: isTouchVisible(),
      touchVisibility: settings.touchVisibility, editorOpen: editorIsOpen,
      gamepads: connectedGamepads(),
      playerDevices: settings.players.map(pl => [...pl.devices]),
      controllerTypes: settings.players.map((pl, i) => ({
        selection: controllerSelection(i),
        effective: effectiveControllerType(i),
        detected: detectedTypeOf(i)
      })),
      editorPlayer,
      capturing: editorBridge ? editorBridge.isCapturing() : false
    }),
    // V11 per-player API (see setPlayerDevices for the exact contract).
    getPlayerMapping, setPlayerMapping, getPlayerDevices,
    setPlayerDevice, setPlayerDevices,
    setPlayerBind, deletePlayerBind, setPlayerAllowMulti,
    // V11 Teil E stick API (per player; stick = 'left'|'right'):
    // getDeadzone(player, stick) -> 0..0.4|null
    // setDeadzone(player, stick, value) -> clamped value|null (saved)
    // calibrateStick(player, stick) -> offset {x,y}|null (saved)
    // resetCalibration(player) -> bool (saved, deadzone kept)
    // getStickState(player) -> {left:{x,y,rawX,rawY}, right:{…}}|null
    // getInputVizState(player) -> {playerIndex, buttons, axes, rawAxes,
    //   sticks, actions, device, connected}|null (live, last poll)
    getDeadzone, setDeadzone, calibrateStick, resetCalibration,
    getStickState, getInputVizState,
    // V11 Teil G controller-type API (per player):
    // getControllerType(player) -> saved selection 'auto'|type|null
    // setControllerType(player, 'auto'|type) -> effective type|null
    //   (default padMap follows, customised padMap is preserved)
    // getEffectiveControllerType(player) -> concrete type|null
    // getDetectedControllerType(player) -> detected type|null
    // getControllerTypeInfo(player) -> {selection, effective, detected,
    //   name, stickLayout, backButton, confirmButton, customized}|null
    // applyControllerPreset(player, type) -> bool (force preset, sets
    //   the manual type, custom binds are replaced)
    // hasCustomPadMap(player) -> bool|null
    getControllerType, setControllerType, getEffectiveControllerType,
    getDetectedControllerType, getControllerTypeInfo,
    applyControllerPreset, hasCustomPadMap,
    getDeviceOwner: device => deviceOwner(device),
    getEditorPlayer: () => editorPlayer,
    getSprintToggle: () => settings.sprintToggle !== false,
    setSprintToggle: on => { settings.sprintToggle=!!on; if(!on)sprintLatch.fill(false); save(); return settings.sprintToggle; },
    getSprintState: i => validPlayer(i) ? !!sprintLatch[i] : null,
    setEditorPlayer: i => editorBridge
      ? editorBridge.setEditorPlayer(i)
      : (validPlayer(i) ? (editorPlayer = i, true) : false),
    // Subscribe to device/connect/disconnect/release/visibility events;
    // returns an unsubscribe function.
    onInputDeviceChange: cb => {
      if (typeof cb === 'function') deviceListeners.add(cb);
      return () => deviceListeners.delete(cb);
    },
    // Buttons/stick tokens held since before a switch or capture; menu
    // navigation in main.js should ignore these until they are released.
    getSuppressedPadButtons: slot => {
      const pad = padForSlot(slot);
      if (pad) pruneSuppressed(slot, pad);
      return [...(padSuppressed[slot] || [])];
    },
    // V8.2 mapping-capture API (editor must be open to start a capture).
    onCaptureChange: cb => {
      if (typeof cb === 'function') captureListeners.add(cb);
      return () => captureListeners.delete(cb);
    },
    isCapturing: () => editorBridge ? editorBridge.isCapturing() : false,
    getCaptureState: () => editorBridge
      ? editorBridge.getCaptureState()
      : { capturing: false, action: null, kind: null, playerIndex: editorPlayer },
    startMappingCapture: (action, kind, via = 'touch', playerIndex = editorPlayer) =>
      editorBridge ? editorBridge.startCapture(action, kind, via, playerIndex) : false,
    cancelCapture: reason =>
      editorBridge ? editorBridge.cancelCapture(reason) : false,
    // V15 Touch-Gesten (Test-Hooks + main.js): aktive Latch-Aktionen
    // je Spieler lesen bzw. eine Geste programmatisch feuern.
    getTouchGestureState: playerIndex => validPlayer(playerIndex)
      ? { actions: [...activeGestureActions(playerIndex)],
          look: lookLatch[playerIndex]?.action || null,
          dir: dirLatch[playerIndex]?.dir || 0 }
      : null,
    fireTouchGesture: (playerIndex, gesture, dir = 0) =>
      fireGesture(playerIndex, gesture, { dir })
  };
  lastControls = api;
  return api;
}

// Module-level convenience exports delegating to the most recent
// createControls() instance (null/false before the first one / after
// destroy). The instance methods above are the primary API.
export const getInputVizState = playerIndex =>
  lastControls ? lastControls.getInputVizState(playerIndex) : null;
export const getStickState = playerIndex =>
  lastControls ? lastControls.getStickState(playerIndex) : null;
export const getDeadzone = (playerIndex, stick) =>
  lastControls ? lastControls.getDeadzone(playerIndex, stick) : null;
export const setDeadzone = (playerIndex, stick, value) =>
  lastControls ? lastControls.setDeadzone(playerIndex, stick, value) : null;
export const calibrateStick = (playerIndex, stick) =>
  lastControls ? lastControls.calibrateStick(playerIndex, stick) : null;
export const resetCalibration = playerIndex =>
  lastControls ? lastControls.resetCalibration(playerIndex) : false;
export const getControllerType = playerIndex =>
  lastControls ? lastControls.getControllerType(playerIndex) : null;
export const setControllerType = (playerIndex, selection) =>
  lastControls ? lastControls.setControllerType(playerIndex, selection) : null;
export const getEffectiveControllerType = playerIndex =>
  lastControls ? lastControls.getEffectiveControllerType(playerIndex) : null;
export const applyControllerPreset = (playerIndex, type) =>
  lastControls ? lastControls.applyControllerPreset(playerIndex, type) : false;

// --- Fullscreen & orientation (honest about iOS limits) --------------------
export async function toggleFullscreen(el) {
  const doc = document;
  try {
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
      return { ok: true, message: 'Vollbild aus.' };
    }
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!request) {
      return {
        ok: false,
        message: currentPlatform().fullscreenFailHint
      };
    }
    await request.call(el);
    return { ok: true, message: 'Vollbild an.' };
  } catch {
    return {
      ok: false,
      message: currentPlatform().fullscreenFailHint
    };
  }
}

export async function lockLandscape() {
  const orientation = screen.orientation;
  if (!orientation || typeof orientation.lock !== 'function') {
    return {
      ok: false,
      message: currentPlatform().rotateFailHint
    };
  }
  try {
    const target = orientation.type.startsWith('landscape') ? 'portrait' : 'landscape';
    await orientation.lock(target);
    return { ok: true, message: target === 'landscape' ? 'Querformat gesperrt.' : 'Hochformat gesperrt.' };
  } catch {
    return {
      ok: false,
      message: currentPlatform().rotateFailHint
    };
  }
}
