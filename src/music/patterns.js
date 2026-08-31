/**
 * The instrument table — pure data (spec §4.2, §5.2).
 *
 * Grid: a clave cycle is two bars of 4/4 = 16 eighth-note slots.
 * Slot 0 is beat 1 of bar 1. One-bar instruments declare 8 slots and are
 * repeated twice per cycle by `expand()` in ./clave.js.
 *
 * Two-bar patterns are ALWAYS stored in 3-2 form; the 2-3 direction is a
 * rotation by 8 slots applied at expansion time.
 *
 * Adding an instrument is a table entry plus a voice in audio/voices/synth.js.
 */

/**
 * @typedef {{ slot: number, articulation: string, velocity: number,
 *             degree?: number }} Step
 * `degree` is semitones relative to the selected root, and only pitched
 * instruments carry it. Unpitched percussion ignores pitch entirely.
 */

const hits = (slots, articulation, velocity) =>
  slots.map((slot) => ({ slot, articulation, velocity }));

export const INSTRUMENTS = [
  {
    id: 'clave',
    name: 'Clave',
    bars: 2,
    rotatable: true,
    defaultOn: true,
    defaultVolume: 0.85,
    // Son clave 3-2 (spec §4.2). 2-3 is this rotated by 8 → {2,4,8,11,14}.
    steps: hits([0, 3, 6, 10, 12], 'hit', 1.0),
  },
  {
    id: 'campana',
    name: 'Campana',
    bars: 1,
    rotatable: false,
    defaultOn: true,
    defaultVolume: 0.6,
    // Quarter notes, accented on the downbeat. The accent is a velocity
    // difference, not a different sample (spec §4.2).
    steps: [
      { slot: 0, articulation: 'accent', velocity: 1.0 },
      ...hits([2, 4, 6], 'normal', 0.7),
    ],
  },
  {
    id: 'conga',
    name: 'Congas',
    bars: 1,
    rotatable: false,
    defaultOn: true,
    defaultVolume: 0.75,
    // Tumbao / marcha. The signature is the two open tones on 4 and the "and"
    // of 4. Heel and tip are ghost notes and sit well below slap and open.
    steps: [
      { slot: 0, articulation: 'heel', velocity: 0.3 },
      { slot: 1, articulation: 'tip', velocity: 0.25 },
      { slot: 2, articulation: 'slap', velocity: 0.9 },
      { slot: 3, articulation: 'tip', velocity: 0.25 },
      { slot: 4, articulation: 'heel', velocity: 0.3 },
      { slot: 5, articulation: 'tip', velocity: 0.25 },
      { slot: 6, articulation: 'open', velocity: 1.0 },
      { slot: 7, articulation: 'open', velocity: 0.95 },
    ],
  },
  {
    id: 'bass',
    name: 'Bass',
    bars: 1,
    rotatable: false,
    pitched: true,
    defaultOn: true,
    defaultVolume: 0.7,
    // Tumbao. The defining feature is what is NOT played: beat 1 is silent.
    // The fifth falls on the "and" of 2 and the root is anticipated on beat 4,
    // arriving ahead of the downbeat — that push is what makes the bass pull
    // the groove forward and reinforce the 4 pause for dancers.
    //
    // UNVERIFIED, like cáscara: this is the standard one-bar tumbao, but
    // variants abound. Revise these two lines after checking by ear.
    steps: [
      { slot: 3, articulation: 'note', velocity: 0.8, degree: -5 },
      { slot: 6, articulation: 'note', velocity: 1.0, degree: 0 },
    ],
  },
  {
    id: 'cascara',
    name: 'Cáscara',
    bars: 2,
    rotatable: true,
    defaultOn: false,
    defaultVolume: 0.55,
    // UNVERIFIED (spec OQ-3): several variants circulate. Starting point is
    // §4.2's `X . X . X X . X   . X X . X . X X`. Revise this line after
    // checking by ear against a reference recording.
    steps: hits([0, 2, 4, 5, 7, 9, 10, 12, 14, 15], 'stick', 0.9),
  },
  {
    id: 'timbalBell',
    name: 'Timbal bell',
    bars: 1,
    rotatable: false,
    defaultOn: false,
    defaultVolume: 0.5,
    // UNVERIFIED: spec §5.2 lists this instrument but §4.2 defines no pattern
    // for it. Starting point is the campana figure plus the "and of 4" pickup,
    // voiced higher than the campana. Same status as cáscara — revise by ear.
    steps: [
      { slot: 0, articulation: 'accent', velocity: 1.0 },
      ...hits([2, 4, 6], 'normal', 0.7),
      { slot: 7, articulation: 'normal', velocity: 0.6 },
    ],
  },
];

export const INSTRUMENTS_BY_ID = Object.fromEntries(
  INSTRUMENTS.map((inst) => [inst.id, inst]),
);
