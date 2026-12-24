// V20.1: "Meine Einstellungen als Standard" – Snapshot aller Settings.
// Bewusst NICHT enthalten: Spieler-ID/Freunde (privat) und Profil-
// Fortschritt (Stats/Achievements). Von der Player Card werden nur
// Name/Design gespeichert, damit ein Standard nie Fortschritt loescht.
export const DEFAULT_PROFILE_KEY = 'sprite-n-run-my-default-settings-v1';
export const SETTINGS_SNAPSHOT_KEYS = [
  ['sprite-n-run-v8-menu', 'Gameplay, Charakter/Map, Items, Audio, Kamera, Grafik'],
  ['sprite-n-run-v8-settings', 'Steuerung, Mapping, Touch-Layout'],
  ['sprite-n-run-v10-profile', 'Player Card Spieler 1 (Name & Design)'],
  ['sprite-n-run-profiles-v2', 'Player Cards Spieler 1–4 (Name & Design)'],
  ['sprite-n-run-voice', 'Voice/Mikrofon'],
  ['snr-force-relay', 'Online: Relay erzwingen'],
  ['sprite-n-run-online-options', 'Online: Lobby-Sichtbarkeit']
];
const KNOWN = new Map(SETTINGS_SNAPSHOT_KEYS);
const PROFILE_KEY = 'sprite-n-run-v10-profile';
const PROFILES_KEY = 'sprite-n-run-profiles-v2';
const CARD_FIELDS = ['name', 'favoriteChar', 'background', 'banner', 'emblems'];

const parse = raw => { try { return JSON.parse(raw); } catch { return null; } };
function cardOnly(raw) {
  const p = parse(raw);
  if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
  const out = {};
  for (const k of CARD_FIELDS) if (k in p) out[k] = p[k];
  return JSON.stringify(out);
}
// V70: Card-Felder aller 4 eigenen Profile (nie Stats/Achievements).
function cardOnlyProfiles(raw) {
  const p = parse(raw);
  if (!p || typeof p !== 'object' || !Array.isArray(p.profiles)) return null;
  const profiles = [0, 1, 2, 3].map(i => {
    const src = p.profiles[i] || {};
    const out = {};
    for (const k of CARD_FIELDS) if (k in src) out[k] = src[k];
    return out;
  });
  const active = Number.isFinite(p.active)
    ? Math.max(0, Math.min(3, Math.floor(p.active))) : 0;
  return JSON.stringify({ version: 2, active, profiles });
}
export function snapshotSettings(storage, overrides = {}) {
  const values = {};
  for (const [key] of SETTINGS_SNAPSHOT_KEYS) {
    let raw = overrides[key];
    if (raw === undefined) { try { raw = storage?.getItem?.(key); } catch { raw = null; } }
    if (typeof raw !== 'string' || !raw) continue;
    if (key === PROFILE_KEY) { raw = cardOnly(raw); if (!raw) continue; }
    if (key === PROFILES_KEY) { raw = cardOnlyProfiles(raw); if (!raw) continue; }
    values[key] = raw;
  }
  return { app: 'sprite-n-run', kind: 'settings-default', version: 1,
    savedAt: new Date().toISOString(), values };
}
export function sanitizeSnapshot(raw) {
  const s = typeof raw === 'string' ? parse(raw) : raw;
  if (!s || s.app !== 'sprite-n-run' || s.kind !== 'settings-default' ||
      !s.values || typeof s.values !== 'object' || Array.isArray(s.values)) return null;
  const values = {};
  for (const [key, value] of Object.entries(s.values)) {
    if (!KNOWN.has(key) || typeof value !== 'string' || value.length > 500000) continue;
    if (key === PROFILE_KEY) { const c = cardOnly(value); if (c) values[key] = c; }
    else if (key === PROFILES_KEY) { const c = cardOnlyProfiles(value); if (c) values[key] = c; }
    else values[key] = value;
  }
  return { app: 'sprite-n-run', kind: 'settings-default', version: 1,
    savedAt: typeof s.savedAt === 'string' ? s.savedAt : null, values };
}
export function applySnapshot(storage, snapshot) {
  const s = sanitizeSnapshot(snapshot);
  if (!s || !storage?.setItem) return false;
  for (const [key] of SETTINGS_SNAPSHOT_KEYS) {
    try {
      if (!(key in s.values)) continue;
      if (key === PROFILE_KEY) {
        const current = parse(storage.getItem?.(key)) || {};
        const card = parse(s.values[key]) || {};
        storage.setItem(key, JSON.stringify({ ...current, ...card }));
      } else if (key === PROFILES_KEY) {
        // Design je Spieler uebernehmen, Fortschritt jedes Profils bleibt.
        const current = parse(storage.getItem?.(key)) || {};
        const card = parse(s.values[key]) || {};
        const profiles = [0, 1, 2, 3].map(i => ({
          ...(current.profiles?.[i] || {}), ...(card.profiles?.[i] || {})
        }));
        storage.setItem(key, JSON.stringify({
          version: 2,
          active: Number.isFinite(card.active) ? card.active : (current.active || 0),
          profiles
        }));
      } else storage.setItem(key, s.values[key]);
    } catch { return false; }
  }
  return true;
}
export function saveMyDefault(storage, overrides) {
  const s = snapshotSettings(storage, overrides);
  try { storage.setItem(DEFAULT_PROFILE_KEY, JSON.stringify(s)); return s; }
  catch { return null; }
}
export function loadMyDefault(storage) {
  try { return sanitizeSnapshot(storage?.getItem?.(DEFAULT_PROFILE_KEY)); }
  catch { return null; }
}

// V20.2: Leons SNRSET1-Standard (2026-12-23) als eingebautes Default-Profil.
// Wird nur gesetzt, wenn noch kein eigener Standard gespeichert ist.
export const BUILTIN_DEFAULT_SNAPSHOT = {
  app: 'sprite-n-run', kind: 'settings-default', version: 1,
  savedAt: '2026-12-23T17:35:41.499Z',
  values: {
    'sprite-n-run-v8-menu': JSON.stringify({mode:'local',characters:['eduard','waldlaeuferin','eduard','astronaut'],course:'random',starsToWin:5,roundsToWin:2,lives:5,rouletteRate:7,customMoves:true,sound:true,musicVolume:70,botLevel:7,playerCount:4,slotBots:[null,null,7,7],zoom:1.25,itemRules:{},touchVisibility:'auto',coinCount:12,enemyCount:6,mapPreviewMode:'hold',faceToFace:false,graphicsQuality:'auto'}),
    'sprite-n-run-v10-profile': JSON.stringify({name:'Spieler 1',favoriteChar:'astronaut',background:'bg-grassland',banner:'banner-sprite',emblems:[null,null,null]}),
    'snr-force-relay': '0',
    'sprite-n-run-online-options': JSON.stringify({visibility:'public'})
  }
};
// V70 (Leon): Profil/Spielername + zuletzt Ausgewaehltes bleiben
// ueber Updates gespeichert. Der Standard darf vorhandene Auswahl
// beim Start NICHT mehr ueberschreiben – er greift nur bei ganz
// frischer Installation (noch keine eigenen Daten) oder wenn Leon
// ausdruecklich „Auf meinen Standard zuruecksetzen“ tippt.
export function hasExistingUserData(storage) {
  try {
    return SETTINGS_SNAPSHOT_KEYS.some(([key]) => {
      const raw = storage?.getItem?.(key);
      return typeof raw === 'string' && raw.length > 2;
    });
  } catch { return true; }
}
export function seedBuiltinDefault(storage) {
  try {
    if (loadMyDefault(storage)) return false;
    const s = sanitizeSnapshot(BUILTIN_DEFAULT_SNAPSHOT);
    storage.setItem(DEFAULT_PROFILE_KEY, JSON.stringify(s));
    return hasExistingUserData(storage) ? false : applySnapshot(storage, s);
  } catch { return false; }
}

export function applyMyDefaultAtBoot(storage) {
  if (hasExistingUserData(storage)) return false; // zuletzt gewaehlt bleibt
  const s = loadMyDefault(storage);
  return s ? applySnapshot(storage, s) : false;
}
export function resetToFactory(storage) {
  // Werkseinstellungen: Settings + mein Standard weg, Fortschritt/Freunde bleiben.
  try {
    for (const [key] of SETTINGS_SNAPSHOT_KEYS) {
      if (key === PROFILE_KEY) {
        const current = parse(storage.getItem?.(key));
        if (current) {
          for (const f of CARD_FIELDS) delete current[f];
          storage.setItem(key, JSON.stringify(current));
        }
      } else if (key === PROFILES_KEY) {
        const current = parse(storage.getItem?.(key));
        if (current?.profiles) {
          for (const prof of current.profiles) {
            for (const f of CARD_FIELDS) if (prof) delete prof[f];
          }
          storage.setItem(key, JSON.stringify(current));
        }
      } else storage.removeItem?.(key);
    }
    storage.removeItem?.(DEFAULT_PROFILE_KEY);
    return true;
  } catch { return false; }
}
export function snapshotSummary(snapshot) {
  const s = sanitizeSnapshot(snapshot);
  if (!s) return 'Kein Standard gespeichert.';
  const lines = SETTINGS_SNAPSHOT_KEYS
    .filter(([k]) => k in s.values).map(([, label]) => `• ${label}`);
  let menu = parse(s.values['sprite-n-run-v8-menu'] || '');
  if (menu) lines.push(`• Map: ${menu.course || '-'} · Sprites ${menu.starsToWin ?? '-'} · Leben ${menu.lives ?? '-'} · CPU ${menu.botLevel ?? '-'} · Zoom ${Math.round((menu.zoom || 1.25) * 100)}% · Musik ${menu.musicVolume ?? '-'}%`);
  return lines.join('\n') || 'Leer.';
}
export function encodeSettingsCode(snapshot) {
  const s = sanitizeSnapshot(snapshot);
  if (!s) return '';
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = ''; for (const b of bytes) bin += String.fromCharCode(b);
  return 'SNRSET1.' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeSettingsCode(code) {
  try {
    const text = String(code || '').trim();
    if (!text.startsWith('SNRSET1.')) return null;
    const b64 = text.slice(8).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - b64.length % 4) % 4));
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return sanitizeSnapshot(new TextDecoder().decode(bytes));
  } catch { return null; }
}
