/**
 * Play/stop, tempo, tap tempo (spec §5.1).
 *
 * Tempo changes are applied to state immediately and picked up by the
 * scheduler on the next slot, so playback never stops and phase is preserved.
 */

import { createTapTempo } from '../music/tapTempo.js';
import { clampBpm, MIN_BPM, MAX_BPM } from '../state.js';

export function createTransport({ state, engine, visuals, onPlayingChange }) {
  const playButton = document.getElementById('play');
  const playLabel = document.getElementById('play-label');
  const playGlyph = playButton.querySelector('.play__glyph');
  const bpmValue = document.getElementById('bpm-value');
  const slider = document.getElementById('tempo-slider');
  const tapButton = document.getElementById('tap');
  const down = document.getElementById('bpm-down');
  const up = document.getElementById('bpm-up');

  const tapTempo = createTapTempo({ minBpm: MIN_BPM, maxBpm: MAX_BPM });
  let tapFlash = null;

  function renderTempo() {
    const { bpm } = state.get();
    bpmValue.textContent = String(bpm);
    if (slider.value !== String(bpm)) slider.value = String(bpm);
  }

  function renderPlaying(playing) {
    playButton.setAttribute('aria-pressed', String(playing));
    playLabel.textContent = playing ? 'Stop' : 'Play';
    playGlyph.textContent = playing ? '■' : '▶';
  }

  const setBpm = (bpm) => state.update({ bpm: clampBpm(bpm) });

  async function toggle() {
    if (engine.playing) {
      engine.stop();
      visuals.stop();
    } else {
      await engine.start();
      visuals.start();
    }
    renderPlaying(engine.playing);
    onPlayingChange?.(engine.playing);
  }

  playButton.addEventListener('click', toggle);

  slider.addEventListener('input', () => setBpm(Number(slider.value)));
  down.addEventListener('click', () => setBpm(state.get().bpm - 1));
  up.addEventListener('click', () => setBpm(state.get().bpm + 1));

  tapButton.addEventListener('click', () => {
    const bpm = tapTempo.tap(performance.now());
    if (bpm !== null) setBpm(bpm);

    tapButton.classList.add('tap--hit');
    clearTimeout(tapFlash);
    tapFlash = setTimeout(() => tapButton.classList.remove('tap--hit'), 110);
  });

  slider.min = String(MIN_BPM);
  slider.max = String(MAX_BPM);

  state.subscribe((_settings, changed) => {
    if (changed.includes('bpm')) renderTempo();
  });

  renderTempo();
  renderPlaying(false);

  return { toggle, renderPlaying };
}
