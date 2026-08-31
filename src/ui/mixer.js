/**
 * Mixer rows, generated from the instrument table (spec §5.2).
 *
 * Adding an instrument to src/music/patterns.js adds a row here — the UI never
 * learns an instrument's name.
 */

import { INSTRUMENTS } from '../music/patterns.js';

const PULSE_MS = 110;

export function createMixerUi({ root, masterSlider, state, engine }) {
  /** @type {Record<string, {row: HTMLElement, toggle: HTMLElement, slider: HTMLInputElement, until: number}>} */
  const rows = {};

  for (const instrument of INSTRUMENTS) {
    const li = document.createElement('li');
    li.className = 'row';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'row__toggle';
    toggle.innerHTML =
      '<span class="row__led" aria-hidden="true"></span>' +
      `<span class="row__name">${instrument.name}</span>`;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'slider row__volume';
    slider.min = '0';
    slider.max = '100';
    slider.step = '1';
    slider.setAttribute('aria-label', `${instrument.name} volume`);

    toggle.addEventListener('click', () => {
      const next = !state.get().instruments[instrument.id].enabled;
      state.updateInstrument(instrument.id, { enabled: next });
      // Audible confirmation when switching a layer on while stopped.
      if (next && !engine.playing) engine.audition(instrument.id);
    });

    slider.addEventListener('input', () => {
      state.updateInstrument(instrument.id, {
        volume: Number(slider.value) / 100,
      });
    });

    li.append(toggle, slider);
    root.appendChild(li);
    rows[instrument.id] = { row: li, toggle, slider, until: 0 };
  }

  masterSlider.addEventListener('input', () => {
    state.update({ masterVolume: Number(masterSlider.value) / 100 });
  });

  function render() {
    const settings = state.get();
    for (const instrument of INSTRUMENTS) {
      const saved = settings.instruments[instrument.id];
      const row = rows[instrument.id];
      row.toggle.setAttribute('aria-pressed', String(saved.enabled));
      const volume = String(Math.round(saved.volume * 100));
      if (row.slider.value !== volume) row.slider.value = volume;
    }
    const master = String(Math.round(settings.masterVolume * 100));
    if (masterSlider.value !== master) masterSlider.value = master;
  }

  state.subscribe((_settings, changed) => {
    if (changed.includes('instruments') || changed.includes('masterVolume')) {
      render();
    }
  });

  render();

  return {
    /** Called once per animation frame while playing — the row pulse. */
    update(now) {
      for (const hit of engine.dueHits()) {
        const row = rows[hit.instrumentId];
        if (!row) continue;
        row.row.classList.add('row--pulse');
        row.until = now + PULSE_MS;
      }

      for (const row of Object.values(rows)) {
        if (row.until > 0 && now > row.until) {
          row.row.classList.remove('row--pulse');
          row.until = 0;
        }
      }
    },

    reset() {
      for (const row of Object.values(rows)) {
        row.row.classList.remove('row--pulse');
        row.until = 0;
      }
    },
  };
}
