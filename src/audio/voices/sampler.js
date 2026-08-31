/**
 * Drop-in sample voices (spec §6.4).
 *
 * `public/samples/manifest.json` declares which files exist. It is absent by
 * default — that is not an error, it means everything uses synthesis. Fallback
 * is per-articulation, so real conga open tones alongside synthesized heel/tip
 * is a valid state.
 */

import { createSynthVoice } from './synth.js';

const MANIFEST_URL = `${import.meta.env.BASE_URL}samples/manifest.json`;
const SAMPLES_BASE = `${import.meta.env.BASE_URL}samples/`;

/**
 * Fetch and decode every sample the manifest declares.
 * @returns {Promise<Record<string, Record<string, AudioBuffer>>>}
 *          instrumentId -> articulation -> buffer. Empty when there are none.
 */
export async function loadSamples(context) {
  let manifest;
  try {
    const response = await fetch(MANIFEST_URL);
    if (!response.ok) return {};
    manifest = await response.json();
  } catch {
    return {}; // No manifest, or unparseable — synthesis it is.
  }

  const loaded = {};

  await Promise.all(
    Object.entries(manifest ?? {}).flatMap(([instrumentId, files]) =>
      Object.entries(files ?? {}).map(async ([articulation, filename]) => {
        try {
          const response = await fetch(SAMPLES_BASE + filename);
          if (!response.ok) return;
          const buffer = await context.decodeAudioData(
            await response.arrayBuffer(),
          );
          (loaded[instrumentId] ??= {})[articulation] = buffer;
        } catch (error) {
          // One bad file must not take down the rest of the kit.
          console.warn(`Sample failed: ${instrumentId}/${articulation}`, error);
        }
      }),
    ),
  );

  return loaded;
}

/**
 * A voice that plays a decoded buffer when one exists for the requested
 * articulation and falls back to the synth voice otherwise. Same
 * `trigger(when, { velocity, articulation })` signature as the synth.
 */
export function createVoice(context, instrumentId, destination, samples = {}) {
  const synth = createSynthVoice(context, instrumentId, destination);
  const buffers = samples[instrumentId] ?? {};

  return {
    trigger(when, options = {}) {
      const { velocity = 1, articulation = 'hit', frequency } = options;
      const buffer = buffers[articulation];

      // Pitched instruments stay on the synth: a one-shot carries the pitch it
      // was recorded at, and playing it back untransposed would simply be the
      // wrong note. Per-note sample support is a separate piece of work.
      if (frequency !== undefined || !buffer) {
        synth?.trigger(when, options);
        return;
      }

      const source = context.createBufferSource();
      source.buffer = buffer;

      const gain = context.createGain();
      gain.gain.value = velocity;

      source.connect(gain);
      gain.connect(destination);
      source.start(when);
    },

    get sampled() {
      return Object.keys(buffers).length > 0;
    },
  };
}
