// Native shell bridge (Capacitor). Everything here is a no-op in a plain
// browser, so the same build runs on web, PWA, iOS and Android.
const cap = () => (typeof window !== 'undefined' ? window.Capacitor : undefined);
export const isNative = () => !!(cap() && cap().isNativePlatform && cap().isNativePlatform());

export async function initNative() {
  if (!isNative()) return;
  document.body.classList.add('native');
  const plugins = cap().Plugins || {};
  try { await plugins.ScreenOrientation?.lock({ orientation: 'landscape' }); } catch (_) {}
  try { await plugins.StatusBar?.hide(); } catch (_) {}
  try {
    // Keep the game running when the app returns from background.
    plugins.App?.addListener('appStateChange', () => {});
  } catch (_) {}
}

const HAPTIC_STYLES = {
  stomp: 'medium', groundPound: 'heavy', hurt: 'medium',
  starCollect: 'light', roundWin: 'heavy', matchWin: 'heavy', kick: 'light'
};

export function hapticFor(eventType) {
  const style = HAPTIC_STYLES[eventType];
  if (!style) return;
  if (isNative()) {
    const haptics = cap().Plugins?.Haptics;
    if (haptics) {
      haptics.impact({ style: style.toUpperCase() }).catch(() => {});
      return;
    }
  }
  if (navigator.vibrate) {
    navigator.vibrate(style === 'heavy' ? 45 : style === 'medium' ? 28 : 14);
  }
}
