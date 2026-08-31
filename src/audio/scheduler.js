/**
 * Look-ahead scheduler (spec §6.1).
 *
 * A 25 ms `setInterval` tick wakes the scheduler; it schedules every slot
 * falling inside the next 100 ms with an absolute AudioContext time. Timing is
 * therefore owned by the audio hardware clock and is immune to main-thread
 * jank — the JS timer only has to be roughly on time.
 *
 * A tempo change recomputes future slots only; already-scheduled events are
 * left alone (at most 100 ms of the old tempo, inaudible).
 */

import { SLOTS_PER_CYCLE } from '../music/clave.js';

export const LOOKAHEAD_MS = 25;
export const SCHEDULE_AHEAD_S = 0.1;

/** Eighth notes: two slots per beat. */
export const slotDuration = (bpm) => 60 / bpm / 2;

export function createScheduler({
  context,
  getBpm,
  onSlot,
  lookaheadMs = LOOKAHEAD_MS,
  scheduleAhead = SCHEDULE_AHEAD_S,
}) {
  let timer = null;
  let absoluteSlot = 0;
  let nextSlotTime = 0;

  function tick() {
    const horizon = context.currentTime + scheduleAhead;

    while (nextSlotTime < horizon) {
      onSlot({
        slot: absoluteSlot % SLOTS_PER_CYCLE,
        absoluteSlot,
        cycle: Math.floor(absoluteSlot / SLOTS_PER_CYCLE),
        time: nextSlotTime,
      });

      // Read the tempo fresh each slot, so a change applies from here on
      // without stopping playback or losing phase.
      nextSlotTime += slotDuration(getBpm());
      absoluteSlot += 1;
    }
  }

  return {
    start() {
      if (timer !== null) return;
      absoluteSlot = 0;
      // A short lead-in so the very first hit is scheduled in the future.
      nextSlotTime = context.currentTime + 0.08;
      tick();
      timer = setInterval(tick, lookaheadMs);
    },

    stop() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
    },

    get playing() {
      return timer !== null;
    },
  };
}
