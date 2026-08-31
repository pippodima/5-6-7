/**
 * Eight dots, one per beat (spec §5.3).
 *
 * Driven by the audio clock: the engine queues each beat with its absolute
 * AudioContext time, and the shared rAF loop in main.js calls `update()` to
 * light the dot once that time has arrived. Never `setInterval` — that visibly
 * drifts against the sound.
 *
 * Beats 4 and 8 are the "no step" beats in salsa: a dash in dancer mode, a
 * dimmed number in musician mode.
 */

const BEATS = 8;
const REST_BEATS = new Set([3, 7]); // zero-indexed beats 4 and 8
const HOLD_MS = 90;

export function createCounter({ root, state, engine }) {
  const dots = [];

  for (let beat = 0; beat < BEATS; beat++) {
    const li = document.createElement('li');
    li.className = REST_BEATS.has(beat) ? 'dot dot--rest' : 'dot';
    root.appendChild(li);
    dots.push(li);
  }

  const container = root.closest('.counter') ?? root;
  let activeBeat = -1;
  let clearAt = 0;

  function renderLabels() {
    const dancer = state.get().countLabels === 'dancer';
    dots.forEach((dot, beat) => {
      const isRest = REST_BEATS.has(beat);
      dot.textContent = isRest && dancer ? '·' : String(beat + 1);
      dot.setAttribute('aria-label', `Beat ${beat + 1}`);
    });
  }

  function light(beat) {
    if (activeBeat >= 0) dots[activeBeat].classList.remove('dot--active');
    activeBeat = beat;
    if (beat >= 0) dots[beat].classList.add('dot--active');
  }

  renderLabels();
  state.subscribe((_settings, changed) => {
    if (changed.includes('countLabels')) renderLabels();
  });

  return {
    /** Called once per animation frame while playing. */
    update(now) {
      for (const event of engine.dueBeats()) {
        light(event.beat);
        clearAt = now + HOLD_MS;
        container.dataset.countingin = String(Boolean(event.countingIn));
      }

      if (activeBeat >= 0 && now > clearAt) light(-1);
    },

    reset() {
      light(-1);
      delete container.dataset.countingin;
    },
  };
}
