import { describe, it, expect } from 'vitest';
import { INSTRUMENTS, INSTRUMENTS_BY_ID } from './patterns.js';
import {
  rotate,
  expand,
  buildSlotMap,
  SLOTS_PER_BAR,
  SLOTS_PER_CYCLE,
} from './clave.js';
import { createTapTempo, rejectOutliers } from './tapTempo.js';
import {
  NOTE_NAMES,
  degreeFrequency,
  noteToMidi,
  midiToFrequency,
  isNoteName,
} from './pitch.js';

const slotsOf = (steps) => steps.map((s) => s.slot).sort((a, b) => a - b);

describe('patterns table', () => {
  it('keeps every declared slot inside its pattern length', () => {
    for (const inst of INSTRUMENTS) {
      const limit = inst.bars * SLOTS_PER_BAR;
      for (const step of inst.steps) {
        expect(step.slot, `${inst.id} slot`).toBeGreaterThanOrEqual(0);
        expect(step.slot, `${inst.id} slot`).toBeLessThan(limit);
      }
    }
  });

  it('gives every step a velocity in (0, 1]', () => {
    for (const inst of INSTRUMENTS) {
      for (const step of inst.steps) {
        expect(step.velocity, `${inst.id}`).toBeGreaterThan(0);
        expect(step.velocity, `${inst.id}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('has unique instrument ids', () => {
    const ids = INSTRUMENTS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('stores son clave in 3-2 form (spec §4.2)', () => {
    expect(slotsOf(INSTRUMENTS_BY_ID.clave.steps)).toEqual([0, 3, 6, 10, 12]);
  });

  it('puts the conga open tones on beat 4 and the "and" of 4', () => {
    const open = INSTRUMENTS_BY_ID.conga.steps.filter(
      (s) => s.articulation === 'open',
    );
    expect(slotsOf(open)).toEqual([6, 7]);
  });

  it('keeps conga ghost notes well below the slap and open tones', () => {
    const byArt = Object.fromEntries(
      INSTRUMENTS_BY_ID.conga.steps.map((s) => [s.articulation, s.velocity]),
    );
    expect(byArt.heel).toBeLessThan(byArt.slap / 2);
    expect(byArt.tip).toBeLessThan(byArt.open / 2);
  });
});

describe('bass tumbao', () => {
  const bass = INSTRUMENTS_BY_ID.bass;

  it('is a pitched one-bar pattern', () => {
    expect(bass.pitched).toBe(true);
    expect(bass.bars).toBe(1);
    expect(bass.rotatable).toBe(false);
  });

  it('stays silent on beat 1 — the signature of the tumbao', () => {
    expect(bass.steps.some((s) => s.slot === 0)).toBe(false);
  });

  it('plays the fifth on the "and" of 2 and anticipates the root on beat 4', () => {
    const bySlot = Object.fromEntries(bass.steps.map((s) => [s.slot, s]));
    expect(slotsOf(bass.steps)).toEqual([3, 6]);
    expect(bySlot[3].degree).toBe(-5); // fifth below the root
    expect(bySlot[6].degree).toBe(0); // root, arriving before the downbeat
  });

  it('gives every pitched step a degree, and no percussion step one', () => {
    for (const inst of INSTRUMENTS) {
      for (const step of inst.steps) {
        if (inst.pitched) expect(Number.isFinite(step.degree)).toBe(true);
        else expect(step.degree).toBeUndefined();
      }
    }
  });

  it('carries the degree through expansion and the slot map', () => {
    const expanded = expand(bass, '3-2');
    expect(expanded.map((s) => s.slot)).toEqual([3, 6, 11, 14]);
    expect(expanded.every((s) => Number.isFinite(s.degree))).toBe(true);

    const map = buildSlotMap([bass], '3-2');
    expect(map[6][0]).toMatchObject({ instrumentId: 'bass', degree: 0 });
  });
});

describe('pitch', () => {
  it('has the twelve chromatic notes', () => {
    expect(NOTE_NAMES).toHaveLength(12);
    expect(new Set(NOTE_NAMES).size).toBe(12);
  });

  it('puts A at 110 Hz — the bass register, not concert A', () => {
    expect(degreeFrequency('A', 0)).toBeCloseTo(110, 4);
  });

  it('resolves the tumbao’s fifth below to E under an A root', () => {
    expect(degreeFrequency('A', -5)).toBeCloseTo(82.407, 2);
    expect(noteToMidi('A') - 5).toBe(noteToMidi('E'));
  });

  it('keeps every root inside the bass register', () => {
    for (const note of NOTE_NAMES) {
      const f = degreeFrequency(note, 0);
      expect(f).toBeGreaterThan(60);
      expect(f).toBeLessThan(130);
    }
  });

  it('doubles frequency every twelve semitones', () => {
    expect(degreeFrequency('C', 12)).toBeCloseTo(degreeFrequency('C', 0) * 2, 6);
  });

  it('agrees with the MIDI reference pitch', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440, 6);
  });

  it('rejects junk note names', () => {
    expect(isNoteName('H')).toBe(false);
    expect(isNoteName('Db')).toBe(false); // sharps only
    expect(degreeFrequency('H', 0)).toBeNull();
    expect(noteToMidi('nope')).toBeNull();
  });
});

describe('rotate', () => {
  it('turns son clave 3-2 into the spec’s 2-3 slots', () => {
    const rotated = rotate(INSTRUMENTS_BY_ID.clave.steps, SLOTS_PER_BAR);
    expect(slotsOf(rotated)).toEqual([2, 4, 8, 11, 14]);
  });

  it('is its own inverse at 8 slots', () => {
    const steps = INSTRUMENTS_BY_ID.cascara.steps;
    const there = rotate(steps, SLOTS_PER_BAR);
    const back = rotate(there, SLOTS_PER_BAR);
    expect(slotsOf(back)).toEqual(slotsOf(steps));
  });

  it('normalises negative and oversized offsets', () => {
    const steps = [{ slot: 0, articulation: 'hit', velocity: 1 }];
    expect(rotate(steps, -8)[0].slot).toBe(8);
    expect(rotate(steps, 24)[0].slot).toBe(8);
  });

  it('preserves articulation and velocity', () => {
    const rotated = rotate(INSTRUMENTS_BY_ID.campana.steps, SLOTS_PER_BAR);
    const accent = rotated.find((s) => s.articulation === 'accent');
    expect(accent.velocity).toBe(1.0);
  });
});

describe('expand', () => {
  it('repeats a one-bar pattern identically in both bars', () => {
    const steps = expand(INSTRUMENTS_BY_ID.conga, '3-2');
    expect(steps).toHaveLength(INSTRUMENTS_BY_ID.conga.steps.length * 2);

    for (const step of steps.filter((s) => s.slot < SLOTS_PER_BAR)) {
      const twin = steps.find((s) => s.slot === step.slot + SLOTS_PER_BAR);
      expect(twin.articulation).toBe(step.articulation);
      expect(twin.velocity).toBe(step.velocity);
    }
  });

  it('leaves one-bar patterns untouched by clave direction', () => {
    for (const id of ['conga', 'campana', 'timbalBell']) {
      expect(expand(INSTRUMENTS_BY_ID[id], '2-3')).toEqual(
        expand(INSTRUMENTS_BY_ID[id], '3-2'),
      );
    }
  });

  it('rotates every two-bar instrument together, so the band stays in clave', () => {
    for (const id of ['clave', 'cascara']) {
      const three2 = slotsOf(expand(INSTRUMENTS_BY_ID[id], '3-2'));
      const two3 = slotsOf(expand(INSTRUMENTS_BY_ID[id], '2-3'));
      const expected = three2
        .map((s) => (s + SLOTS_PER_BAR) % SLOTS_PER_CYCLE)
        .sort((a, b) => a - b);
      expect(two3).toEqual(expected);
    }
  });

  it('returns steps sorted by slot, all within the cycle', () => {
    for (const inst of INSTRUMENTS) {
      for (const direction of ['3-2', '2-3']) {
        const steps = expand(inst, direction);
        const slots = steps.map((s) => s.slot);
        expect(slots).toEqual(slots.slice().sort((a, b) => a - b));
        expect(Math.max(...slots)).toBeLessThan(SLOTS_PER_CYCLE);
      }
    }
  });

  it('does not mutate the source table', () => {
    const before = JSON.stringify(INSTRUMENTS_BY_ID.clave.steps);
    expand(INSTRUMENTS_BY_ID.clave, '2-3');
    expect(JSON.stringify(INSTRUMENTS_BY_ID.clave.steps)).toBe(before);
  });
});

describe('buildSlotMap', () => {
  it('indexes 16 slots and tags each hit with its instrument', () => {
    const map = buildSlotMap(INSTRUMENTS, '3-2');
    expect(map).toHaveLength(SLOTS_PER_CYCLE);

    const total = map.reduce((n, slot) => n + slot.length, 0);
    const expected = INSTRUMENTS.reduce(
      (n, i) => n + i.steps.length * (i.bars === 1 ? 2 : 1),
      0,
    );
    expect(total).toBe(expected);
    expect(map[0].some((h) => h.instrumentId === 'clave')).toBe(true);
  });

  it('omits instruments not passed in, so muted layers cost nothing', () => {
    const map = buildSlotMap([INSTRUMENTS_BY_ID.clave], '3-2');
    const ids = new Set(map.flat().map((h) => h.instrumentId));
    expect([...ids]).toEqual(['clave']);
  });
});

describe('tap tempo', () => {
  const tapAt = (tt, times) => times.map((t) => tt.tap(t)).pop();

  it('stays silent until the fourth tap', () => {
    const tt = createTapTempo();
    expect(tt.tap(0)).toBeNull();
    expect(tt.tap(500)).toBeNull();
    expect(tt.tap(1000)).toBeNull();
    expect(tt.tap(1500)).toBe(120);
  });

  it('detects 180 BPM from even taps', () => {
    const tt = createTapTempo();
    const step = 60000 / 180;
    expect(tapAt(tt, [0, step, step * 2, step * 3])).toBe(180);
  });

  it('discards a hesitation without skewing the result', () => {
    const tt = createTapTempo();
    // 500 ms taps (120 BPM) with one doubled gap in the middle.
    expect(tapAt(tt, [0, 500, 1000, 2000, 2500, 3000, 3500])).toBe(120);
  });

  it('starts over after a gap longer than 2 s', () => {
    const tt = createTapTempo();
    tapAt(tt, [0, 500, 1000, 1500]);
    expect(tt.tap(10000)).toBeNull();
    expect(tt.count).toBe(1);
  });

  it('clamps to the 60–250 BPM range', () => {
    const fast = createTapTempo();
    expect(tapAt(fast, [0, 50, 100, 150])).toBe(250);

    const slow = createTapTempo();
    expect(tapAt(slow, [0, 1900, 3800, 5700])).toBe(60);
  });

  it('rejectOutliers keeps everything when nothing is an outlier', () => {
    expect(rejectOutliers([500, 505, 495, 500])).toHaveLength(4);
  });

  it('rejectOutliers never returns empty', () => {
    expect(rejectOutliers([100, 900, 1700]).length).toBeGreaterThan(0);
  });
});
