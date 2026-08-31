/**
 * Tap tempo (spec §5.1): tap 4+ times, average the intervals, discard outliers,
 * ignore gaps > 2 s.
 *
 * Pure and time-injectable so it can be tested without a clock.
 */

const MAX_GAP_MS = 2000;
const MIN_TAPS = 4;
const OUTLIER_TOLERANCE = 0.35; // reject intervals >35% off the median

export const MIN_BPM = 60;
export const MAX_BPM = 250;

export function createTapTempo({ minBpm = MIN_BPM, maxBpm = MAX_BPM } = {}) {
  /** @type {number[]} */
  let taps = [];

  /**
   * Register a tap. Returns the detected BPM, or null if there is not yet
   * enough evidence.
   * @param {number} now - timestamp in ms
   */
  function tap(now) {
    const last = taps[taps.length - 1];
    // A long gap means this is the start of a new attempt, not a slow tempo.
    if (last !== undefined && now - last > MAX_GAP_MS) taps = [];

    taps.push(now);
    // Keep a rolling window so a drifting tapper converges on recent taps.
    if (taps.length > 8) taps.shift();

    if (taps.length < MIN_TAPS) return null;

    const intervals = [];
    for (let i = 1; i < taps.length; i++) intervals.push(taps[i] - taps[i - 1]);

    const kept = rejectOutliers(intervals);
    if (kept.length === 0) return null;

    const mean = kept.reduce((a, b) => a + b, 0) / kept.length;
    if (mean <= 0) return null;

    const bpm = Math.round(60000 / mean);
    return Math.min(maxBpm, Math.max(minBpm, bpm));
  }

  function reset() {
    taps = [];
  }

  return { tap, reset, get count() { return taps.length; } };
}

/** Drop intervals that sit far from the median — mistaps and hesitations. */
export function rejectOutliers(intervals) {
  if (intervals.length < 3) return intervals;

  const sorted = intervals.slice().sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  if (median <= 0) return intervals;

  const kept = intervals.filter(
    (v) => Math.abs(v - median) / median <= OUTLIER_TOLERANCE,
  );
  return kept.length > 0 ? kept : intervals;
}
