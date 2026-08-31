/**
 * Clave direction control and the settings sheet (spec §5.3, §7).
 */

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
