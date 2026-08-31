import { describe, it, expect } from 'vitest';
import { defaultSettings, normalize, clampBpm, DEFAULT_BPM } from './state.js';
import { INSTRUMENTS } from './music/patterns.js';

describe('defaults', () => {
  it('starts at 180 BPM in 2-3 with dancer labels and no count-in', () => {
    const settings = defaultSettings();
    expect(settings.bpm).toBe(DEFAULT_BPM);
    expect(settings.bpm).toBe(180);
    expect(settings.direction).toBe('2-3');
    expect(settings.countLabels).toBe('dancer');
    expect(settings.countIn).toBe(false);
    expect(settings.rootNote).toBe('A');
  });

  it('takes each instrument’s on/off and volume from the table', () => {
    const settings = defaultSettings();
    for (const instrument of INSTRUMENTS) {
      expect(settings.instruments[instrument.id]).toEqual({
        enabled: instrument.defaultOn,
        volume: instrument.defaultVolume,
      });
    }
  });

  it('makes sound out of the box — something is on by default', () => {
    const on = Object.values(defaultSettings().instruments).filter(
      (i) => i.enabled,
    );
    expect(on.length).toBeGreaterThan(0);
  });
});

describe('normalize', () => {
  it('falls back to defaults for junk', () => {
    for (const junk of [null, undefined, 42, 'nope', []]) {
      expect(normalize(junk).bpm).toBe(DEFAULT_BPM);
    }
  });

  it('restores a full saved settings object unchanged', () => {
    const saved = defaultSettings();
    saved.bpm = 96;
    saved.direction = '3-2';
    saved.rootNote = 'F#';
    saved.countIn = true;
    expect(normalize(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it('keeps a saved clave direction rather than forcing the new default', () => {
    // Settings saved before 2-3 became the default must survive untouched.
    expect(normalize({ direction: '3-2' }).direction).toBe('3-2');
  });

  it('adds the bass to settings saved before it existed', () => {
    const old = { bpm: 180, instruments: { clave: { enabled: true, volume: 0.85 } } };
    const settings = normalize(old);
    expect(settings.instruments.bass).toEqual({
      enabled: true,
      volume: INSTRUMENTS.find((i) => i.id === 'bass').defaultVolume,
    });
    expect(settings.rootNote).toBe('A');
  });

  it('clamps an out-of-range BPM instead of rejecting it', () => {
    expect(normalize({ bpm: 5 }).bpm).toBe(60);
    expect(normalize({ bpm: 9999 }).bpm).toBe(250);
  });

  it('ignores invalid enum values', () => {
    expect(normalize({ direction: 'sideways' }).direction).toBe('2-3');
    expect(normalize({ countLabels: 'martian' }).countLabels).toBe('dancer');
    expect(normalize({ rootNote: 'H' }).rootNote).toBe('A');
  });

  it('fills in an instrument added since the settings were saved', () => {
    const partial = { bpm: 150, instruments: { clave: { enabled: false } } };
    const settings = normalize(partial);

    expect(settings.bpm).toBe(150);
    expect(settings.instruments.clave.enabled).toBe(false);
    // Volume was not saved, so it keeps the table default.
    expect(settings.instruments.clave.volume).toBe(
      INSTRUMENTS.find((i) => i.id === 'clave').defaultVolume,
    );
    // Every other instrument is present and untouched.
    for (const instrument of INSTRUMENTS) {
      expect(settings.instruments[instrument.id]).toBeDefined();
    }
  });

  it('drops unknown instruments and unknown keys', () => {
    const settings = normalize({
      instruments: { theremin: { enabled: true, volume: 1 } },
      somethingElse: 'ignored',
    });
    expect(settings.instruments.theremin).toBeUndefined();
    expect(settings.somethingElse).toBeUndefined();
  });

  it('clamps volumes into 0–1', () => {
    const settings = normalize({
      masterVolume: 7,
      instruments: { clave: { volume: -3 } },
    });
    expect(settings.masterVolume).toBe(1);
    expect(settings.instruments.clave.volume).toBe(0);
  });
});

describe('clampBpm', () => {
  it('rounds and clamps', () => {
    expect(clampBpm(180.4)).toBe(180);
    expect(clampBpm(180.6)).toBe(181);
    expect(clampBpm(1)).toBe(60);
    expect(clampBpm(400)).toBe(250);
  });
});
