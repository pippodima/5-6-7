/**
 * Clave direction, key selector, and the settings sheet (spec §5.3, §7).
 */

import { NOTE_NAMES } from '../music/pitch.js';

/** Wire a segmented button group to a settings key. */
function segmented(root, attribute, read, write) {
  const buttons = [...root.querySelectorAll('button')];

  function render(value) {
    for (const button of buttons) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset[attribute] === value),
      );
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => write(button.dataset[attribute]));
  }

  render(read());
  return render;
}

export function createDirectionControl({ state }) {
  const root = document.getElementById('direction');

  const render = segmented(
    root,
    'direction',
    () => state.get().direction,
    (direction) => state.update({ direction }),
  );

  state.subscribe((settings, changed) => {
    if (changed.includes('direction')) render(settings.direction);
  });
}

/** Root note for the bass. Only meaningful while a pitched layer is on. */
export function createKeyControl({ state }) {
  const select = document.getElementById('root-note');

  for (const note of NOTE_NAMES) {
    const option = document.createElement('option');
    option.value = note;
    option.textContent = note;
    select.appendChild(option);
  }

  select.addEventListener('change', () =>
    state.update({ rootNote: select.value }),
  );

  function render() {
    const { rootNote } = state.get();
    if (select.value !== rootNote) select.value = rootNote;
  }

  state.subscribe((_settings, changed) => {
    if (changed.includes('rootNote')) render();
  });

  render();
}

export function createSettingsSheet({ state }) {
  const dialog = document.getElementById('settings');
  const open = document.getElementById('settings-open');
  const close = document.getElementById('settings-close');
  const countIn = document.getElementById('count-in');
  const reset = document.getElementById('reset');

  const renderLabels = segmented(
    document.getElementById('count-labels'),
    'labels',
    () => state.get().countLabels,
    (countLabels) => state.update({ countLabels }),
  );

  function render() {
    const settings = state.get();
    renderLabels(settings.countLabels);
    countIn.checked = settings.countIn;
  }

  open.addEventListener('click', () => dialog.showModal());
  close.addEventListener('click', () => dialog.close());
  countIn.addEventListener('change', () =>
    state.update({ countIn: countIn.checked }),
  );
  reset.addEventListener('click', () => state.reset());

  state.subscribe(render);
  render();
}
