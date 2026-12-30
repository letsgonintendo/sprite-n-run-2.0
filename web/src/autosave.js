// Auto-Save (Leon, 2026-12-29): Jede Konfiguration, die im Spiel
// vorgenommen/gespeichert wird (Einstellungen, Spieleinstellungen,
// Items, Audio, Online Konfiguration, HUD, FOV, Tasten/Touch/
// Controller-Zuordnung, Profil/Player Card, letzte Auswahl,
// Freunde/Blockiert), bleibt automatisch wie ein Auto-Save in
// jeder folgenden Version erhalten. Alle snr2-*-Schluessel im
// localStorage werden als ein versionsfester Snapshot gesichert;
// fehlt ein Schluessel (Cache-Bump, Teil-Loeschung), wird er aus
// dem Snapshot exakt wiederhergestellt. Manuelles Speichern als
// Standard bleibt zusaetzlich moeglich. Export als Code, damit
// Leon seine Konfiguration schicken kann und sie als Spiel-
// Standard in die naechste Version eingebaut werden kann (ohne
// Server kann ein Handy nichts an andere Spieler verteilen).
export const AUTOSAVE_KEY = 'snr2-autoSave';
export const CONFIG_PREFIX = 'snr2-';
// Schluessel, die nicht in den Snapshot gehoeren (selbst Snapshot).
// Owner-/Freundescode gehoeren nie in Snapshot/Export
// (Export-Code wird weitergegeben, online-103).
const EXCLUDE = new Set([AUTOSAVE_KEY,
  'snr2-ownerCode', 'snr2-friendCode']);

export function collectConfig(storage) {
  const data = {};
  if (!storage) return data;
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k || !k.startsWith(CONFIG_PREFIX) || EXCLUDE.has(k)) continue;
    const v = storage.getItem(k);
    if (v !== null) data[k] = v;
  }
  return data;
}
export function makeAutoSave(storage, now = Date.now()) {
  return { version: 1, savedAt: now, data: collectConfig(storage) };
}
export function writeAutoSave(storage, now = Date.now()) {
  if (!storage) return null;
  const snap = makeAutoSave(storage, now);
  try { storage.setItem(AUTOSAVE_KEY, JSON.stringify(snap)); }
  catch { return null; }
  return snap;
}
export function readAutoSave(storage) {
  try {
    const raw = storage?.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap.data !== 'object' || !snap.data)
      return null;
    return snap;
  } catch { return null; }
}
// Fehlende Schluessel aus Snapshot wiederherstellen; vorhandene
// (neuere) Werte werden nie ueberschrieben. Rueckgabe: Anzahl.
export function restoreMissingConfig(storage) {
  const snap = readAutoSave(storage);
  if (!snap) return 0;
  let restored = 0;
  for (const [k, v] of Object.entries(snap.data)) {
    if (!k.startsWith(CONFIG_PREFIX) || EXCLUDE.has(k)) continue;
    if (storage.getItem(k) === null) {
      try { storage.setItem(k, v); restored++; } catch {}
    }
  }
  return restored;
}
// Export-Code mit ALLEN Konfigurationen (SNRSET2). Import stellt
// exakt wieder her. SNRSET1 (alt: selection/profiles) bleibt
// lesbar.
export function exportConfigCode(storage) {
  const payload = { version: 2, savedAt: Date.now(),
    data: collectConfig(storage) };
  const json = JSON.stringify(payload);
  const b64 = typeof btoa === 'function'
    ? btoa(unescape(encodeURIComponent(json)))
    : Buffer.from(json, 'utf8').toString('base64');
  return 'SNRSET2.' + b64;
}
export function parseConfigCode(code) {
  const raw = String(code || '').trim();
  const m = raw.match(/^SNRSET([12])\.(.+)$/s);
  if (!m) return null;
  try {
    const json = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(m[2])))
      : Buffer.from(m[2], 'base64').toString('utf8');
    const d = JSON.parse(json);
    if (m[1] === '2') {
      if (!d || typeof d.data !== 'object' || !d.data) return null;
      return { version: 2, data: d.data };
    }
    // Alt-Format: selection/profiles/activeProfile
    const data = {};
    if (d.selection) data['snr2-selection'] =
      JSON.stringify(d.selection);
    if (d.profiles) data['snr2-profiles'] =
      JSON.stringify(d.profiles);
    if (d.activeProfile !== undefined)
      data['snr2-activeProfile'] = JSON.stringify(d.activeProfile);
    return { version: 1, data };
  } catch { return null; }
}
export function applyConfigCode(storage, code) {
  const parsed = parseConfigCode(code);
  if (!parsed || !storage) return 0;
  let applied = 0;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (!k.startsWith(CONFIG_PREFIX) || EXCLUDE.has(k)) continue;
    try { storage.setItem(k, String(v)); applied++; } catch {}
  }
  if (applied) writeAutoSave(storage);
  return applied;
}
