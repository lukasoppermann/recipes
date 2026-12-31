// Cook mode keeps the screen awake while a recipe is open. On by default; the choice is kept in this browser.
const KEY = 'recipes:cook-mode:v1';

function readEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEY, enabled ? 'on' : 'off');
  } catch {
    // Storage can be blocked (private mode); the toggle still works for this page.
  }
}

export function initCookMode() {
  const button = document.getElementById('cook-mode') as HTMLButtonElement | null;
  if (!button || !('wakeLock' in navigator)) return;

  let enabled = readEnabled();
  let lock: WakeLockSentinel | null = null;
  let requesting = false;

  async function acquire() {
    if (!enabled || lock || requesting || document.visibilityState !== 'visible') return;
    requesting = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        if (lock === sentinel) lock = null;
      });
      lock = sentinel;
      // Turned off while the request was pending.
      if (!enabled) release();
    } catch {
      // Denied (e.g. battery saver) or needs a tap first; retried on the next tap or tab switch.
    } finally {
      requesting = false;
    }
  }

  function release() {
    lock?.release();
    lock = null;
  }

  const sync = () => button.setAttribute('aria-pressed', String(enabled));

  button.addEventListener('click', () => {
    enabled = !enabled;
    writeEnabled(enabled);
    sync();
    if (enabled) acquire();
    else release();
  });

  // The browser drops the lock when the tab is hidden; take it again on return.
  document.addEventListener('visibilitychange', acquire);
  document.addEventListener('pointerdown', acquire);
  window.addEventListener('pageshow', acquire);

  button.hidden = false;
  sync();
  acquire();
}
