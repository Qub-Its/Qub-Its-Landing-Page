// Full screen, landscape lock and screen wake lock. All three are optional: any of them may be missing or refused.
let wake = /** @type {WakeLockSentinel|null} */ (null), wanted = false;

async function keepAwake() {
  if (!wanted || wake || document.hidden) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!wanted || wake) { lock.release().catch(() => {}); return; }
    wake = lock; lock.addEventListener('release', () => { if (wake === lock) wake = null; });
  } catch { /* not supported or low battery */ }
}
/** Keeps the screen on while flying. @param {boolean} on */
export function setAwake(on) {
  wanted = on;
  if (on) keepAwake(); else { wake?.release().catch(() => {}); wake = null; }
}
/** The browser drops the lock when the page is hidden: ask again when it comes back. */
export const onVisible = () => { if (!document.hidden) keepAwake(); };

export const isFullscreen = () => !!document.fullscreenElement;
/** Only works from a click, a tap or a key. */
export async function enterFullscreen() {
  if (isFullscreen()) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await /** @type {any} */ (screen.orientation).lock('landscape');
  } catch { /* iPhone, or a desktop without orientation lock */ }
}
export function leaveFullscreen() { if (isFullscreen()) document.exitFullscreen().catch(() => {}); }
