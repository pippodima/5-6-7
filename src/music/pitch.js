/**
 * Pitch for the bass — the first pitched instrument (spec §10 backlog 4).
 *
 * Unpitched percussion needs none of this; pitched instruments declare a
 * `degree` in semitones relative to the selected root and the engine resolves
 * it to a frequency at trigger time, so changing key mid-playback takes effect
 * on the next note.
 */

export const NOTE_NAMES = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

/**
 * Roots are anchored to the C2–B2 octave (MIDI 36–47), the register a salsa
 * bass actually occupies. The synth adds upper partials so a phone speaker,
 * which cannot reproduce 65–125 Hz, still conveys the pitch.
 */
export const ROOT_OCTAVE_MIDI = 36;

export const DEFAULT_ROOT = 'A';

export const isNoteName = (name) => NOTE_NAMES.includes(name);

export function noteToMidi(name) {
  const index = NOTE_NAMES.indexOf(name);
  return index < 0 ? null : ROOT_OCTAVE_MIDI + index;
}

export const midiToFrequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Frequency of `degree` semitones above (or below) the given root note. */
export function degreeFrequency(rootName, degree) {
  const midi = noteToMidi(rootName);
  if (midi === null) return null;
  return midiToFrequency(midi + degree);
}
