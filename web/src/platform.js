// V14 platform detection + render sizing (Desktop / Android / iOS).
// Pure logic, unit-tested in tests/v14.mjs. The game was tuned on an
// iPhone first; Leon asked for proper Desktop + Android optimisation,
// so defaults (input hint, render scale, quality, fullscreen/install
// behaviour) now follow the actual device instead of assuming iOS.

export function detectPlatform(env = {}) {
  const ua = String(env.userAgent || '');
  const maxTouch = env.maxTouchPoints || 0;
  const coarse = !!env.pointerCoarse;
  const isIPadDesktopUA = /Macintosh/.test(ua) && maxTouch > 1;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || isIPadDesktopUA;
  const isAndroid = /Android/.test(ua);
  const kind = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
  const isTouch = maxTouch > 0 || coarse;
  const cores = env.hardwareConcurrency || 0;
  const mem = env.deviceMemory || 0; // GB, Chrome/Android only
  // Weak Android phones get the lite budget from the start; the
  // adaptive scaler in main.js can still step up/down at runtime.
  let quality = 'balanced';
  if (kind === 'desktop') quality = 'high';
  else if (kind === 'android' && ((cores && cores <= 4) || (mem && mem <= 2))) quality = 'lite';
  else if (kind === 'android' && cores >= 8) quality = 'high';
  const dprCap = quality === 'high' ? 2 : quality === 'balanced' ? 1.75 : 1.25;
  const pixelCap = kind === 'desktop' ? 2600000
    : quality === 'lite' ? 1050000
    : quality === 'high' ? 2100000 : 1650000;
  return {
    kind, isIOS, isAndroid, isDesktop: kind === 'desktop',
    isTouch, pointerCoarse: coarse,
    standalone: !!env.standalone,
    // Fullscreen + orientation lock work on Desktop/Android Chrome;
    // iOS Safari is the honest exception (Add to Home Screen instead).
    canFullscreen: kind !== 'ios',
    canOrientationLock: kind === 'android',
    canInstallPrompt: kind !== 'ios', // beforeinstallprompt: Chrome/Edge/Android
    defaultInput: kind === 'desktop' && !coarse ? 'keyboard' : 'touch',
    quality, dprCap, pixelCap,
    hint: kind === 'ios'
      ? '📲 iPhone-Tipp: Echtes Vollbild und Drehen per Knopf kann Safari nicht. Über Teilen → „Zum Home-Bildschirm“ startet Sprite n Run wie eine App ohne Browserleisten, direkt im Querformat.'
      : kind === 'android'
        ? '📱 Android-Tipp: Vollbild- und Drehen-Knopf funktionieren hier direkt. Über „App installieren“ (oder Browser-Menü → App installieren) landet Sprite n Run auf dem Startbildschirm. Gamepad per Bluetooth geht auch.'
        : '🖥️ Desktop-Tipp: Tastatur + Maus für Menüs, Gamepad wird automatisch erkannt. F11 oder der Vollbild-Knopf für echtes Vollbild, Fenstergröße frei wählbar – das Spiel skaliert scharf mit. App-Installation geht über das Browser-Symbol in der Adressleiste.',
    fullscreenFailHint: kind === 'ios'
      ? 'Echtes Vollbild geht in Safari auf dem iPhone leider nicht. Tipp: Teilen → „Zum Home-Bildschirm“ – dann startet Sprite n Run wie eine App ohne Browserleisten.'
      : 'Vollbild wurde vom Browser blockiert. Einfach nochmal klicken/tippen oder F11 (Desktop) drücken.',
    rotateFailHint: kind === 'ios'
      ? 'Bildschirm drehen kann Safari auf dem iPhone nicht per Knopfdruck – drehe das Handy einfach quer, das Spiel passt sich sofort an. Im Home-Bildschirm-Modus startet es direkt im Querformat.'
      : 'Drehen geht nur im Vollbild. Erst Vollbild einschalten, dann drehen – oder Gerät einfach quer halten.'
  };
}

export function currentPlatform(win = (typeof window !== 'undefined' ? window : {})) {
  const nav = win.navigator || {};
  let coarse = false;
  try { coarse = !!win.matchMedia?.('(pointer: coarse)').matches; } catch { /* stub */ }
  let standalone = false;
  try {
    standalone = !!win.matchMedia?.('(display-mode: fullscreen)').matches
      || !!win.matchMedia?.('(display-mode: standalone)').matches
      || nav.standalone === true;
  } catch { /* stub */ }
  return detectPlatform({
    userAgent: nav.userAgent || '',
    maxTouchPoints: nav.maxTouchPoints || 0,
    pointerCoarse: coarse,
    standalone,
    hardwareConcurrency: nav.hardwareConcurrency || 0,
    deviceMemory: nav.deviceMemory || 0
  });
}

// Internal canvas size for a CSS box: world height stays 720 units in
// landscape (720 wide in portrait), multiplied by a render scale from
// devicePixelRatio (capped per platform/quality) so Desktop/Android
// render sharp instead of upscaling a 720p canvas. scaleStep lets the
// adaptive scaler drop resolution under frame pressure (1 = full).
export function renderSize(cssW, cssH, platform, dpr = 1, scaleStep = 1) {
  const w = Math.max(320, cssW || 1280);
  const h = Math.max(320, cssH || 720);
  const aspect = w / h;
  let baseW, baseH;
  if (aspect >= 1) { baseH = 720; baseW = Math.round(720 * aspect); }
  else { baseW = 720; baseH = Math.round(720 / aspect); }
  let scale = Math.min(Math.max(dpr || 1, 1), platform?.dprCap || 1.75) * scaleStep;
  scale = Math.max(0.6, scale);
  let vw = Math.round(baseW * scale);
  let vh = Math.round(baseH * scale);
  const cap = platform?.pixelCap || 1650000;
  if (vw * vh > cap) {
    const f = Math.sqrt(cap / (vw * vh));
    vw = Math.round(vw * f); vh = Math.round(vh * f);
  }
  vw = Math.min(vw, 2560); vh = Math.min(vh, 1700);
  return { vw: Math.max(320, vw), vh: Math.max(320, vh), scale, aspect };
}

// Adaptive quality: feed frame durations, get a scale step + quality
// tier. Steps down fast under pressure, up slowly when headroom is
// real, with hysteresis so it never oscillates (no resize thrash).
export function createAdaptiveScaler() {
  const steps = [1, 0.85, 0.7, 0.55];
  let idx = 0, ema = 16.7, slowFrames = 0, fastFrames = 0, cooldown = 0;
  return {
    get step() { return steps[idx]; },
    get quality() { return idx === 0 ? 'high' : idx === 1 ? 'balanced' : 'lite'; },
    get emaMs() { return ema; },
    // Returns true when the step changed (caller refits the canvas).
    sample(frameMs) {
      if (!(frameMs > 0) || frameMs > 250) return false; // tab switch etc.
      ema = ema * 0.92 + frameMs * 0.08;
      if (cooldown > 0) { cooldown--; return false; }
      if (ema > 23 && idx < steps.length - 1) {
        if (++slowFrames >= 45) { idx++; slowFrames = 0; fastFrames = 0; cooldown = 240; return true; }
      } else slowFrames = 0;
      if (ema < 11.5 && idx > 0) {
        if (++fastFrames >= 600) { idx--; fastFrames = 0; slowFrames = 0; cooldown = 600; return true; }
      } else fastFrames = 0;
      return false;
    }
  };
}
