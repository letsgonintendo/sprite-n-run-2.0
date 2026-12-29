// Ehrlicher Direktversuch fuer den Switch-2-GameCube-Controller
// (Leon, 2026-12-29): Chrome/Edge am PC koennen per WebHID die
// HID-Schnittstelle 057e:2073 oeffnen, Web Bluetooth kann ein
// BLE-Geraet auswaehlen. iOS Safari bietet beides nicht an.
// Es werden KEINE proprietaeren Nintendo-Initialisierungsbytes
// gesendet und kein Pairing versprochen: Switch-2-Controller
// bleiben ohne ihre Initialisierung ueber die separate
// Vendor-Schnittstelle erfahrungsgemaess stumm, und genau das
// zeigt die Diagnose dann an. Kommen Input Reports an, werden
// sie generisch ueber den HID-Report-Deskriptor geparst
// (Button-Usages, Achsen, Hat) und als virtuelles Gamepad
// ins Spiel gegeben. Rohstatus bleibt lokal, ohne Geraete-IDs.
export const GAMECUBE_USB = Object.freeze({
  vendorId: 0x057e, productId: 0x2073 });
const hex = (v, n = 4) => Number(v || 0).toString(16)
  .padStart(n, '0');
export function directControllerSupport(nav =
    (typeof navigator !== 'undefined' ? navigator : {})) {
  return {
    webHid: !!nav?.hid?.requestDevice,
    webBluetooth: !!nav?.bluetooth?.requestDevice,
    secureContext: typeof window === 'undefined' ||
      !!window.isSecureContext,
  };
}
// --- Generisches HID-Parsing ueber den Deskriptor ---
function bytesOf(data) {
  if (!data) return new Uint8Array();
  if (data instanceof Uint8Array) return data;
  if (ArrayBuffer.isView(data))
    return new Uint8Array(data.buffer, data.byteOffset,
      data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return Uint8Array.from(data);
}
function readBits(bytes, offset, size) {
  let value = 0;
  for (let i = 0; i < size; i++) {
    const bit = offset + i;
    if (bytes[bit >> 3] & (1 << (bit & 7)))
      value += 2 ** i;
  }
  return value;
}
function signed(value, size) {
  return size > 0 && value >= 2 ** (size - 1)
    ? value - 2 ** size : value;
}
function collectReports(collections, out = []) {
  for (const c of collections || []) {
    for (const r of c.inputReports || []) out.push(r);
    collectReports(c.children, out);
  }
  return out;
}
export function summarizeHidCollections(collections) {
  const parts = [];
  const walk = list => {
    for (const c of list || []) {
      const reports = (c.inputReports || [])
        .map(r => `#${r.reportId}:${(r.items || [])
          .reduce((sum, i) => sum +
            (i.reportSize || 0) * (i.reportCount || 0), 0)}bit`)
        .join(',');
      parts.push(`Usage ${hex(c.usagePage)}/${hex(c.usage)}` +
        (reports ? ` In[${reports}]` : ''));
      walk(c.children);
    }
  };
  walk(collections);
  return parts.join(' · ') || 'keine Collections gemeldet';
}
// Parst einen Input Report allein aus Deskriptor-Angaben:
// Button-Usage-Page 0x09, Generic-Desktop-Achsen 0x30..0x39,
// Hat 0x39 -> Steuerkreuz. Vendor-definierte Felder ohne
// Standard-Usage werden nicht geraten (usable=false), die
// Rohbytes zeigt die Diagnose trotzdem.
export function parseGenericHidReport(collections, reportId, data) {
  const bytes = bytesOf(data);
  const reports = collectReports(collections)
    .filter(r => (r.reportId || 0) === (reportId || 0));
  const buttons = Array.from({ length: 18 },
    () => ({ pressed: false, value: 0 }));
  const axes = [0, 0, 0, 0];
  let usable = false, fields = 0;
  const setButton = (index, value) => {
    if (index < 0 || index >= buttons.length) return;
    buttons[index] = { pressed: value > 0.35, value };
    usable = true;
  };
  const axisIndex = { 0x30: 0, 0x31: 1, 0x33: 2, 0x34: 3 };
  for (const report of reports) {
    let offset = 0;
    for (const item of report.items || []) {
      const size = item.reportSize || 0;
      const count = item.reportCount || 0;
      const usages = item.usages || [];
      for (let i = 0; i < count; i++, offset += size) {
        if (!size || offset + size > bytes.length * 8) continue;
        const raw = readBits(bytes, offset, size);
        fields++;
        if (item.isArray) {
          // Array-Feld: Wert = Usage-ID des gedrueckten Buttons.
          if (raw > 0) setButton(raw - 1, 1);
          continue;
        }
        const usage = usages[i] ??
          (item.usageMinimum != null
            ? item.usageMinimum + i : null);
        if (usage == null) continue;
        const page = Math.floor(usage / 65536);
        const id = usage % 65536;
        const lo = item.logicalMinimum ?? 0;
        const hi = item.logicalMaximum ?? (2 ** size - 1);
        const value = lo < 0 ? signed(raw, size) : raw;
        const norm = hi > lo
          ? Math.max(0, Math.min(1, (value - lo) / (hi - lo)))
          : (value ? 1 : 0);
        if (page === 0x09) setButton(id - 1, norm);
        else if (page === 0x01 && id in axisIndex) {
          axes[axisIndex[id]] = norm * 2 - 1;
          usable = true;
        } else if (page === 0x01 && id === 0x39) {
          // Hat: 0=oben, im Uhrzeigersinn, ausserhalb = neutral.
          const dirs = [[12], [12, 15], [15], [15, 13],
            [13], [13, 14], [14], [14, 12]];
          for (const b of dirs[value] || []) setButton(b, 1);
          usable = true;
        } else if (page === 0x01 && (id === 0x32 || id === 0x35)) {
          // Z/Rz als analoge Trigger L/R.
          setButton(id === 0x32 ? 6 : 7, norm);
        }
      }
    }
  }
  return { buttons, axes, usable, fields,
    reportId: reportId || 0, byteLength: bytes.length };
}
// --- Zustand + virtuelles Gamepad ---
const state = {
  status: 'idle', method: null, opened: false, reports: 0,
  lastReportId: null, lastBytes: [], changedBytes: [],
  collections: '', error: '', usable: false,
  pressed: [], axes: [0, 0, 0, 0], note: '',
};
const virtualPad = {
  id: 'Nintendo Switch 2 GameCube Controller ' +
    '(Direkt 057e:2073)',
  index: 90, connected: false, mapping: 'standard',
  timestamp: 0,
  buttons: Array.from({ length: 18 },
    () => ({ pressed: false, touched: false, value: 0 })),
  axes: [0, 0, 0, 0],
};
let hidDevices = [], bluetoothDevice = null;
function emit() {
  if (typeof dispatchEvent === 'function' &&
      typeof CustomEvent === 'function')
    dispatchEvent(new CustomEvent('snr-direct-controller',
      { detail: directControllerState() }));
}
export function directControllerState() {
  return { ...state, lastBytes: [...state.lastBytes],
    changedBytes: [...state.changedBytes],
    pressed: [...state.pressed], axes: [...state.axes],
    support: directControllerSupport() };
}
export function directPad() {
  return state.opened && state.usable && virtualPad.connected
    ? virtualPad : null;
}
function noteReport(reportId, data, parsed) {
  const bytes = bytesOf(data);
  const prev = state.lastBytes;
  state.changedBytes = [...bytes]
    .map((b, i) => b !== prev[i] ? i : -1)
    .filter(i => i >= 0);
  state.lastBytes = [...bytes].slice(0, 64);
  state.lastReportId = reportId;
  state.reports++;
  if (parsed?.usable) {
    state.usable = true;
    virtualPad.connected = true;
    virtualPad.timestamp =
      typeof performance !== 'undefined' ? performance.now() : 0;
    virtualPad.buttons = parsed.buttons.map(b => ({
      pressed: b.pressed, touched: b.pressed, value: b.value }));
    virtualPad.axes = [...parsed.axes];
    state.pressed = parsed.buttons
      .map((b, i) => b.pressed ? i : -1).filter(i => i >= 0);
    state.axes = [...parsed.axes];
  }
  emit();
}
export function directControllerStatusText() {
  const s = directControllerState();
  const support = s.support;
  if (!support.webHid && !support.webBluetooth)
    return 'Direktversuch hier nicht möglich: Dieser Browser ' +
      'bietet kein WebHID und kein Web Bluetooth an (iOS ' +
      'Safari kann beides nicht). Am PC mit Chrome/Edge ' +
      'öffnen und den Controller per USB-C anschließen.';
  const lines = [];
  lines.push(`WebHID: ${support.webHid ? 'verfügbar' : 'fehlt'} · ` +
    `Web Bluetooth: ${support.webBluetooth ? 'verfügbar' : 'fehlt'}`);
  if (s.status === 'idle')
    lines.push('Noch kein Direktversuch. Knopf drücken, dann ' +
      'im Browser-Fenster den Controller auswählen.');
  if (s.method)
    lines.push(`${s.method}: ${s.opened ? 'geöffnet' : 'nicht offen'}` +
      ` · Reports: ${s.reports}` +
      (s.lastReportId != null
        ? ` · letzter Report #${s.lastReportId}` : ''));
  if (s.collections) lines.push('HID: ' + s.collections);
  if (s.reports > 0) {
    lines.push('Rohbytes (lokal, erste 24): ' +
      s.lastBytes.slice(0, 24)
        .map(b => hex(b, 2)).join(' '));
    if (s.changedBytes.length)
      lines.push('Geänderte Bytes: ' +
        s.changedBytes.join(', '));
    lines.push(s.usable
      ? `Geparst: Buttons [${s.pressed.join(', ')}] · ` +
        `Achsen ${s.axes.map(v => v.toFixed(2)).join(' / ')} ` +
        '– als Gamepad im Spiel aktiv.'
      : 'Reports kommen an, aber ohne Standard-HID-Usages ' +
        'im Deskriptor – daraus wird nichts geraten.');
  } else if (s.opened) {
    lines.push('Geöffnet, aber noch kein einziger Report: ' +
      'genau das erwartete Stumm-Verhalten ohne Nintendos ' +
      'Initialisierung über die separate Vendor-' +
      'Schnittstelle, die WebHID nicht erreicht. Knöpfe ' +
      'drücken/Sticks bewegen und hier beobachten.');
  }
  if (s.note) lines.push(s.note);
  if (s.error) lines.push('Fehler: ' + s.error);
  return lines.join('\n');
}
function fail(method, err) {
  state.status = 'error'; state.method = method;
  state.opened = false; virtualPad.connected = false;
  state.error = String(err?.message || err || 'unbekannt')
    .slice(0, 220);
  emit();
  return directControllerState();
}
export async function connectDirectWebHid(nav =
    (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav?.hid?.requestDevice)
    return fail('WebHID', new Error(
      'WebHID fehlt in diesem Browser (iOS Safari kann es ' +
      'nicht). Chrome/Edge am PC verwenden.'));
  try {
    state.status = 'requesting'; state.method = 'WebHID';
    state.error = ''; state.note = ''; emit();
    let devices = [];
    try {
      devices = (await nav.hid.getDevices?.() || [])
        .filter(d => d.vendorId === GAMECUBE_USB.vendorId &&
          d.productId === GAMECUBE_USB.productId);
    } catch { devices = []; }
    if (!devices.length)
      devices = await nav.hid.requestDevice({
        filters: [{ vendorId: GAMECUBE_USB.vendorId,
          productId: GAMECUBE_USB.productId }] });
    if (!devices.length) {
      state.status = 'idle'; state.opened = false;
      state.note = 'Kein Gerät ausgewählt oder 057e:2073 ' +
        'wird vom System gar nicht als HID gezeigt. Dann ' +
        'kann auch das Spiel ihn nicht ansteuern.';
      emit();
      return directControllerState();
    }
    hidDevices = devices;
    state.collections = devices
      .map(d => summarizeHidCollections(d.collections))
      .join(' | ');
    let opened = 0;
    for (const device of devices) {
      device.addEventListener?.('inputreport', e =>
        noteReport(e.reportId, e.data,
          parseGenericHidReport(device.collections,
            e.reportId, e.data)));
      try {
        if (!device.opened) await device.open();
        opened++;
      } catch (err) {
        state.note = 'Eine HID-Schnittstelle ließ sich ' +
          'nicht öffnen: ' +
          String(err?.message || err).slice(0, 140);
      }
    }
    state.opened = opened > 0;
    state.status = state.opened ? 'open' : 'error';
    if (!state.opened && !state.error)
      state.error = 'Keine HID-Schnittstelle konnte ' +
        'geöffnet werden.';
    emit();
    return directControllerState();
  } catch (err) {
    return fail('WebHID', err);
  }
}
export async function connectDirectWebBluetooth(nav =
    (typeof navigator !== 'undefined' ? navigator : null)) {
  if (!nav?.bluetooth?.requestDevice)
    return fail('Web Bluetooth', new Error(
      'Web Bluetooth fehlt in diesem Browser (iOS Safari ' +
      'kann es nicht). Chrome/Edge am PC verwenden.'));
  try {
    state.status = 'requesting';
    state.method = 'Web Bluetooth';
    state.error = ''; state.note = ''; emit();
    // Nur Standard-Services deklarieren. Nintendos
    // proprietaerer BLE-Service wird nicht versprochen und
    // ohne deklarierte UUID ist er fuer die Seite gesperrt.
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['human_interface_device',
        'battery_service', 'device_information'],
    });
    bluetoothDevice = device;
    device.addEventListener?.('gattserverdisconnected', () => {
      state.opened = false; virtualPad.connected = false;
      state.status = 'idle';
      state.note = 'BLE-Gerät getrennt.';
      emit();
    });
    const server = await device.gatt.connect();
    state.opened = !!server?.connected;
    state.status = state.opened ? 'open' : 'error';
    let subscribed = 0;
    for (const serviceName of ['human_interface_device',
        'battery_service']) {
      try {
        const service = await server.getPrimaryService(serviceName);
        const chars = await service.getCharacteristics();
        for (const ch of chars) {
          if (!ch.properties?.notify && !ch.properties?.indicate)
            continue;
          ch.addEventListener('characteristicvaluechanged',
            e => noteReport(0, e.target.value, null));
          await ch.startNotifications();
          subscribed++;
        }
      } catch { /* Service nicht vorhanden/erlaubt */ }
    }
    state.note = subscribed
      ? `${subscribed} Standard-BLE-Notification(s) ` +
        'abonniert; Rohbytes erscheinen hier, wenn welche ' +
        'kommen. Proprietäres Nintendo-BLE bleibt außen vor.'
      : 'Verbunden, aber kein Standard-HID/Battery-Service ' +
        'zugänglich – Nintendos proprietäres BLE-Protokoll ' +
        'kann die Seite so nicht ansteuern.';
    emit();
    return directControllerState();
  } catch (err) {
    return fail('Web Bluetooth', err);
  }
}
export async function disconnectDirectController() {
  for (const d of hidDevices) {
    try { if (d.opened) await d.close(); } catch {}
  }
  hidDevices = [];
  try { bluetoothDevice?.gatt?.disconnect(); } catch {}
  bluetoothDevice = null;
  state.status = 'idle'; state.opened = false;
  state.usable = false; virtualPad.connected = false;
  emit();
  return directControllerState();
}
if (typeof navigator !== 'undefined' && navigator.hid
    ?.addEventListener) {
  navigator.hid.addEventListener('disconnect', e => {
    if (hidDevices.includes(e.device)) {
      state.opened = hidDevices.some(d => d.opened);
      if (!state.opened) {
        virtualPad.connected = false;
        state.status = 'idle';
        state.note = 'USB-HID-Gerät getrennt.';
      }
      emit();
    }
  });
}
