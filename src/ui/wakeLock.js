/**
 * Keep the screen awake while playing (spec §7).
 *
 * Progressive enhancement — every failure is ignored. Safari drops the lock
 * when the page is hidden, so it is re-acquired on visibilitychange.
 */

export function createWakeLock() {
  let sentinel = null;
  let wanted = false;

  const supported = 'wakeLock' in navigator;

  async function acquire() {
    if (!supported || !wanted || sentinel) return;
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        sentinel = null;
      });
    } catch {
      sentinel = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') acquire();
  });

  return {
    enable() {
      wanted = true;
      acquire();
    },

    disable() {
      wanted = false;
      sentinel?.release().catch(() => {});
      sentinel = null;
    },
  };
}
