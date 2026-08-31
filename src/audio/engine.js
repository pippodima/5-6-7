/**
 * The engine: wires state → scheduler → voices → mixer, and publishes beat
 * events for the visual counter.
 *
 * Audio nodes are built lazily on the first play so that everything happens
 * inside a user gesture (spec §7).
 */

import { INSTRUMENTS } from '../music/patterns.js';
import { buildSlotMap, SLOTS_PER_CYCLE } from '../music/clave.js';
import { degreeFrequency } from '../music/pitch.js';
import { unlock } from './context.js';
import { createMixer } from './mixer.js';
import { createScheduler } from './scheduler.js';
import { loadSamples, createVoice } from './voices/sampler.js';

/** The instrument that plays alone during a count-in (spec §5.1). */
const COUNT_IN_INSTRUMENT = 'clave';
const COUNT_IN_CYCLES = 1;

export function createEngine(state) {
  let context = null;
  let mixer = null;
  let scheduler = null;
  /** @type {Record<string, {trigger: Function}>} */
  let voices = {};
  let samples = {};

  let slotMap = buildSlotMap(INSTRUMENTS, state.get().direction);
  let countInCycles = 0;

  /** Visual events awaiting their moment on the audio clock (spec §5.3). */
  const beatQueue = [];
  const hitQueue = [];
  // rAF stops in a hidden tab while the scheduler keeps running; cap the
  // queues so a backgrounded app cannot grow them without bound.
  const QUEUE_LIMIT = 64;

  function enqueue(queue, event) {
    queue.push(event);
    if (queue.length > QUEUE_LIMIT) queue.shift();
  }

  function drain(queue) {
    if (!context) return [];
    const now = context.currentTime;
    const due = [];
    while (queue.length > 0 && queue[0].time <= now) due.push(queue.shift());
    return due;
  }

  function buildVoices() {
    voices = {};
    for (const instrument of INSTRUMENTS) {
      const channel = mixer.channel(instrument.id);
      if (channel) {
        voices[instrument.id] = createVoice(
          context,
          instrument.id,
          channel,
          samples,
        );
      }
    }
  }

  function syncMixer() {
    const settings = state.get();
    mixer.setMasterVolume(settings.masterVolume);
    for (const instrument of INSTRUMENTS) {
      const saved = settings.instruments[instrument.id];
      mixer.setVolume(instrument.id, saved.volume);
      mixer.setEnabled(instrument.id, saved.enabled);
    }
  }

  /**
   * Resolve a pitched hit against the currently selected root, so changing key
   * takes effect on the next note without restarting.
   */
  function frequencyFor(hit) {
    if (hit.degree === undefined) return undefined;
    return degreeFrequency(state.get().rootNote, hit.degree) ?? undefined;
  }

  function onSlot({ slot, cycle, time }) {
    const countingIn = cycle < countInCycles;

    for (const hit of slotMap[slot]) {
      if (countingIn && hit.instrumentId !== COUNT_IN_INSTRUMENT) continue;
      // Muted layers are skipped entirely, so they cost nothing (spec §6.2).
      if (!mixer.isEnabled(hit.instrumentId)) continue;
      voices[hit.instrumentId]?.trigger(time, {
        velocity: hit.velocity,
        articulation: hit.articulation,
        frequency: frequencyFor(hit),
      });
      enqueue(hitQueue, { instrumentId: hit.instrumentId, time });
    }

    // Two slots per beat; only downbeats drive the eight dots.
    if (slot % 2 === 0) {
      enqueue(beatQueue, { beat: slot / 2, time, countingIn });
    }
  }

  async function ensureAudio() {
    if (context) {
      await unlock();
      return;
    }

    context = await unlock();
    mixer = createMixer(context, INSTRUMENTS);
    buildVoices();
    syncMixer();

    scheduler = createScheduler({
      context,
      getBpm: () => state.get().bpm,
      onSlot,
    });

    // Samples are optional; a missing manifest just means synthesis (§6.4).
    loadSamples(context)
      .then((loaded) => {
        if (Object.keys(loaded).length === 0) return;
        samples = loaded;
        buildVoices();
      })
      .catch(() => {});
  }

  // Keep the live graph and the slot map in step with the settings.
  state.subscribe((settings, changed) => {
    if (changed.includes('direction')) {
      slotMap = buildSlotMap(INSTRUMENTS, settings.direction);
    }
    if (mixer) syncMixer();
  });

  return {
    async start() {
      await ensureAudio();
      if (scheduler.playing) return;
      countInCycles = state.get().countIn ? COUNT_IN_CYCLES : 0;
      beatQueue.length = 0;
      hitQueue.length = 0;
      scheduler.start();
    },

    stop() {
      scheduler?.stop();
      beatQueue.length = 0;
      hitQueue.length = 0;
    },

    get playing() {
      return scheduler?.playing ?? false;
    },

    /**
     * Beat events that have become audible by now, in order. Called from
     * requestAnimationFrame and reconciled against the audio clock — never a
     * timer of its own, which would visibly drift (spec §5.3).
     */
    dueBeats() {
      return drain(beatQueue);
    },

    /** Instrument hits that have become audible by now — drives the row pulse. */
    dueHits() {
      return drain(hitQueue);
    },

    /** Preview a single hit, for feedback when toggling a layer on. */
    audition(instrumentId) {
      if (!context || !voices[instrumentId]) return;
      // The loudest articulation, so a conga preview isn't a ghost note.
      const step = slotMap
        .flat()
        .filter((h) => h.instrumentId === instrumentId)
        .sort((a, b) => b.velocity - a.velocity)[0];
      voices[instrumentId].trigger(context.currentTime + 0.02, {
        velocity: step?.velocity ?? 1,
        articulation: step?.articulation ?? 'hit',
        frequency: step ? frequencyFor(step) : undefined,
      });
    },

    SLOTS_PER_CYCLE,
  };
}
