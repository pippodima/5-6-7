/**
 * Clave direction and grid expansion (spec §4.1, §4.3).
 *
 * 2-3 and 3-2 are the same material with the two bars exchanged, so the
 * direction toggle rotates EVERY two-bar instrument by 8 slots at once and the
 * whole band stays in clave. One-bar instruments are unaffected.
 */

export const SLOTS_PER_BAR = 8;
export const SLOTS_PER_CYCLE = 16;

export const DIRECTIONS = ['3-2', '2-3'];

/** Shift every step by `offset` slots, wrapping within the cycle. */
export function rotate(steps, offset) {
  const shift = ((offset % SLOTS_PER_CYCLE) + SLOTS_PER_CYCLE) % SLOTS_PER_CYCLE;
  return steps.map((step) => ({
    ...step,
    slot: (step.slot + shift) % SLOTS_PER_CYCLE,
  }));
}

/**
 * Expand one instrument to its 16-slot cycle for the given clave direction.
 * One-bar patterns are repeated in both bars; two-bar rotatable patterns are
 * rotated by 8 when the direction is 2-3.
 */
export function expand(instrument, direction) {
  let steps = instrument.steps;

  if (instrument.bars === 1) {
    steps = [
      ...steps,
      ...steps.map((step) => ({ ...step, slot: step.slot + SLOTS_PER_BAR })),
    ];
  }

  if (instrument.rotatable && direction === '2-3') {
    steps = rotate(steps, SLOTS_PER_BAR);
  }

  return steps.slice().sort((a, b) => a.slot - b.slot);
}

/**
 * Build a slot-indexed lookup for the whole band: `map[slot]` is the list of
 * `{ instrumentId, articulation, velocity }` firing on that slot. The scheduler
 * walks this instead of re-scanning patterns on every tick.
 */
export function buildSlotMap(instruments, direction) {
  const map = Array.from({ length: SLOTS_PER_CYCLE }, () => []);

  for (const instrument of instruments) {
    for (const step of expand(instrument, direction)) {
      map[step.slot].push({
        instrumentId: instrument.id,
        articulation: step.articulation,
        velocity: step.velocity,
        // Present only for pitched instruments; resolved to a frequency by
        // the engine against the currently selected root.
        degree: step.degree,
      });
    }
  }

  return map;
}
