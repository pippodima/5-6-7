/**
 * The gain graph (spec §6.2):
 *
 *   voice ──► voiceGain (per-hit velocity)
 *         ──► instrumentGain (mixer slider) ──► masterGain ──► destination
 *
 * Muting ramps the instrument gain to 0 AND flips a flag the scheduler reads,
 * so a muted layer schedules nothing and costs nothing.
 */

const RAMP_SECONDS = 0.02;

// Sliders are linear 0–1 but loudness is not; squaring gives a usable taper.
const toGain = (volume) => Math.max(0, Math.min(1, volume)) ** 2;

export function createMixer(context, instruments) {
  const master = context.createGain();
  master.gain.value = 1;
  master.connect(context.destination);

  /** @type {Record<string, {gain: GainNode, volume: number, enabled: boolean}>} */
  const channels = {};

  for (const instrument of instruments) {
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(master);
    channels[instrument.id] = { gain, volume: 0, enabled: false };
  }

  function ramp(param, value) {
    const now = context.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + RAMP_SECONDS);
  }

  function apply(id) {
    const channel = channels[id];
    if (!channel) return;
    ramp(channel.gain.gain, channel.enabled ? toGain(channel.volume) : 0);
  }

  return {
    /** The node an instrument's voices should connect to. */
    channel(id) {
      return channels[id]?.gain ?? null;
    },

    /** Whether the scheduler should bother triggering this instrument. */
    isEnabled(id) {
      return channels[id]?.enabled ?? false;
    },

    setVolume(id, volume) {
      const channel = channels[id];
      if (!channel) return;
      channel.volume = volume;
      apply(id);
    },

    setEnabled(id, enabled) {
      const channel = channels[id];
      if (!channel) return;
      channel.enabled = enabled;
      apply(id);
    },

    setMasterVolume(volume) {
      ramp(master.gain, toGain(volume));
    },

    /** Ids of every instrument currently audible. */
    enabledIds() {
      return Object.keys(channels).filter((id) => channels[id].enabled);
    },

    master,
  };
}
