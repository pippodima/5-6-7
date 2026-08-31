/**
 * Bootstrap and wiring.
 */

import './styles.css';
import { createState } from './state.js';
import { createEngine } from './audio/engine.js';
import { createCounter } from './ui/counter.js';
import { createMixerUi } from './ui/mixer.js';
import { createTransport } from './ui/transport.js';
import {
  createDirectionControl,
  createKeyControl,
  createSettingsSheet,
} from './ui/settings.js';
import { createWakeLock } from './ui/wakeLock.js';

const state = createState();
const engine = createEngine(state);

const counter = createCounter({
  root: document.getElementById('counter-dots'),
  state,
  engine,
});

const mixerUi = createMixerUi({
  root: document.getElementById('mixer-rows'),
  masterSlider: document.getElementById('master-slider'),
  state,
  engine,
});

/**
 * One animation frame loop drives every audio-clock-synced visual: the count
 * dots and the mixer row pulses. Both reconcile against
 * `AudioContext.currentTime` rather than a timer of their own (spec §5.3).
 */
const visuals = (() => {
  let frame = null;

  function tick() {
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    counter.update(now);
    mixerUi.update(now);
  }

  return {
    start() {
      if (frame === null) frame = requestAnimationFrame(tick);
    },
    stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      counter.reset();
      mixerUi.reset();
    },
  };
})();

const wakeLock = createWakeLock();

const transport = createTransport({
  state,
  engine,
  visuals,
  onPlayingChange(playing) {
    if (playing) wakeLock.enable();
    else wakeLock.disable();
  },
});

createDirectionControl({ state });
createKeyControl({ state });
createSettingsSheet({ state });

// Space toggles playback where there is a keyboard; harmless on a phone.
document.addEventListener('keydown', (event) => {
  if (event.code !== 'Space' || event.repeat) return;
  const tag = event.target?.tagName;
  if (tag === 'INPUT' || tag === 'BUTTON') return;
  event.preventDefault();
  transport.toggle();
});
