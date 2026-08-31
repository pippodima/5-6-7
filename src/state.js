/**
 * Settings + localStorage persistence (spec §5.5).
 *
 * Everything the user can change is restored on launch. Nothing else is
 * stored and no data leaves the device.
 *
 * `SCHEMA_VERSION` exists so adding a field later merges into saved settings
 * instead of wiping them — unknown keys are dropped, missing keys take their
 * default.
 */

import { INSTRUMENTS } from './music/patterns.js';
import { DEFAULT_ROOT, isNoteName } from './music/pitch.js';

const STORAGE_KEY = 'salsa-rhythm:settings';
const SCHEMA_VERSION = 1;

export const MIN_BPM = 60;
export const MAX_BPM = 250;
export const DEFAULT_BPM = 180;

export function defaultSettings() {
  return {
    version: SCHEMA_VERSION,
    bpm: DEFAULT_BPM,
    masterVolume: 0.8,
    direction: '2-3',
    rootNote: DEFAULT_ROOT, // root for pitched instruments (bass)
    countLabels: 'dancer', // 'dancer' | 'musician'
    countIn: false,
    instruments: Object.fromEntries(
      INSTRUMENTS.map((instrument) => [
        instrument.id,
        { enabled: instrument.defaultOn, volume: instrument.defaultVolume },
      ]),
    ),
  };
}

export const clampBpm = (bpm) =>
  Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

const clamp01 = (value) => Math.min(1, Math.max(0, value));

/** Coerce anything read from storage into a valid settings object. */
export function normalize(raw) {
  const defaults = defaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const settings = { ...defaults };

  if (Number.isFinite(raw.bpm)) settings.bpm = clampBpm(raw.bpm);
  if (Number.isFinite(raw.masterVolume)) {
    settings.masterVolume = clamp01(raw.masterVolume);
  }
  if (raw.direction === '2-3' || raw.direction === '3-2') {
    settings.direction = raw.direction;
  }
  if (isNoteName(raw.rootNote)) settings.rootNote = raw.rootNote;
  if (raw.countLabels === 'dancer' || raw.countLabels === 'musician') {
    settings.countLabels = raw.countLabels;
  }
  if (typeof raw.countIn === 'boolean') settings.countIn = raw.countIn;

  for (const instrument of INSTRUMENTS) {
    const saved = raw.instruments?.[instrument.id];
    if (!saved || typeof saved !== 'object') continue;
    const target = settings.instruments[instrument.id];
    if (typeof saved.enabled === 'boolean') target.enabled = saved.enabled;
    if (Number.isFinite(saved.volume)) target.volume = clamp01(saved.volume);
  }

  return settings;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalize(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSettings(); // Private mode, quota, corrupt JSON — all fine.
  }
}

export function createState() {
  let settings = load();
  const listeners = new Set();

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage unavailable: the app still works, it just won't remember.
    }
  }

  function emit(changed) {
    for (const listener of listeners) listener(settings, changed);
  }

  return {
    get() {
      return settings;
    },

    /** Shallow-merge a patch, then persist and notify. */
    update(patch) {
      settings = { ...settings, ...patch };
      persist();
      emit(Object.keys(patch));
    },

    updateInstrument(id, patch) {
      if (!settings.instruments[id]) return;
      settings = {
        ...settings,
        instruments: {
          ...settings.instruments,
          [id]: { ...settings.instruments[id], ...patch },
        },
      };
      persist();
      emit(['instruments']);
    },

    reset() {
      settings = defaultSettings();
      persist();
      emit(Object.keys(settings));
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
