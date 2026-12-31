// Cook mode: keeps the screen awake while a recipe is visible.
// Browsers drop the lock when the tab is hidden or minimized, so it is taken again on return.
export function initCookMode() {
  if (!('wakeLock' in navigator)) return;

  let lock: WakeLockSentinel | null = null;
  let requesting = false;

  async function acquire() {
    if (lock || requesting || document.visibilityState !== 'visible') return;
    requesting = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        if (lock === sentinel) lock = null;
      });
      lock = sentinel;
    } catch {
      // Denied (e.g. battery saver) or needs a tap first; retried on the next tap or tab switch.
    } finally {
      requesting = false;
    }
  }

  document.addEventListener('visibilitychange', acquire);
  document.addEventListener('pointerdown', acquire);
  window.addEventListener('pageshow', acquire);
  acquire();
}
