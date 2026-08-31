/**
 * Synthesized voices (spec §6.3). Every voice implements the same interface:
 *
 *   trigger(when, { velocity, articulation }) -> void
 *
 * so a synth voice and a sample voice are interchangeable. Nodes are created
 * per trigger and garbage-collected on `ended` — no pooling needed at these
 * rates.
 */

const MIN_GAIN = 0.0001; // exponentialRampToValueAtTime cannot reach 0

let noiseBuffer = null;

/** One second of white noise, shared by every noise-based voice. */
function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

/** A gain node with a percussive attack and exponential decay. */
function decayEnv(ctx, when, peak, decay, attack = 0.001) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(MIN_GAIN, when);
  env.gain.linearRampToValueAtTime(Math.max(peak, MIN_GAIN), when + attack);
  env.gain.exponentialRampToValueAtTime(MIN_GAIN, when + attack + decay);
  return env;
}

function osc(ctx, type, frequency, when, stop) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(frequency, when);
  o.start(when);
  o.stop(stop);
  return o;
}

function noise(ctx, when, stop) {
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);
  // Random offset so consecutive hits are not bit-identical.
  const offset = Math.random() * 0.9;
  source.start(when, offset);
  source.stop(stop);
  return source;
}

function bandpass(ctx, frequency, q) {
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  return filter;
}

/* ------------------------------------------------------------------ voices */

/** Clave: two sines ~2500 Hz and ~1250 Hz, ~40 ms decay, tiny noise click. */
function clave(ctx, out, when, velocity) {
  const decay = 0.045;
  const stop = when + decay + 0.02;

  for (const [freq, level] of [[2500, 1.0], [1250, 0.5]]) {
    const env = decayEnv(ctx, when, 0.5 * level * velocity, decay);
    osc(ctx, 'sine', freq, when, stop).connect(env);
    env.connect(out);
  }

  const clickEnv = decayEnv(ctx, when, 0.12 * velocity, 0.006);
  const filter = bandpass(ctx, 3200, 1.2);
  noise(ctx, when, when + 0.02).connect(filter);
  filter.connect(clickEnv);
  clickEnv.connect(out);
}

/**
 * Bell (campana and timbal bell): two detuned squares through a bandpass.
 * The accent is a velocity difference plus a slightly longer decay — never a
 * different sample (spec §4.2).
 */
function bell(ctx, out, when, velocity, articulation, { low, high }) {
  const accent = articulation === 'accent';
  const decay = accent ? 0.3 : 0.17;
  const stop = when + decay + 0.03;

  const filter = bandpass(ctx, high * 1.1, 1.6);
  const env = decayEnv(ctx, when, 0.32 * velocity, decay);

  for (const freq of [low, low * 1.011, high, high * 0.993]) {
    const o = osc(ctx, 'square', freq, when, stop);
    const trim = ctx.createGain();
    trim.gain.value = 0.25;
    o.connect(trim);
    trim.connect(filter);
  }

  const clickEnv = decayEnv(ctx, when, 0.1 * velocity, 0.008);
  const clickFilter = bandpass(ctx, 4000, 0.8);
  noise(ctx, when, when + 0.02).connect(clickFilter);
  clickFilter.connect(clickEnv);
  clickEnv.connect(out);

  filter.connect(env);
  env.connect(out);
}

/** Conga open tone: sine body with a downward pitch envelope + noise attack. */
function congaOpen(ctx, out, when, velocity, baseFreq) {
  const decay = 0.26;
  const stop = when + decay + 0.05;

  const body = ctx.createOscillator();
  body.type = 'sine';
  body.frequency.setValueAtTime(baseFreq, when);
  body.frequency.exponentialRampToValueAtTime(baseFreq * 0.85, when + decay);
  body.start(when);
  body.stop(stop);

  const env = decayEnv(ctx, when, 0.75 * velocity, decay, 0.002);
  body.connect(env);
  env.connect(out);

  const attackEnv = decayEnv(ctx, when, 0.18 * velocity, 0.02);
  const filter = bandpass(ctx, 900, 0.7);
  noise(ctx, when, when + 0.04).connect(filter);
  filter.connect(attackEnv);
  attackEnv.connect(out);
}

/** Conga slap: bandpassed noise ~1.5 kHz with a small pitched component. */
function congaSlap(ctx, out, when, velocity) {
  const decay = 0.065;
  const stop = when + decay + 0.02;

  const filter = bandpass(ctx, 1500, 1.4);
  const env = decayEnv(ctx, when, 0.9 * velocity, decay);
  noise(ctx, when, stop).connect(filter);
  filter.connect(env);
  env.connect(out);

  const toneEnv = decayEnv(ctx, when, 0.25 * velocity, 0.05);
  osc(ctx, 'sine', 380, when, stop).connect(toneEnv);
  toneEnv.connect(out);
}

/** Conga heel: a very short, very quiet low thump — a ghost note. */
function congaHeel(ctx, out, when, velocity) {
  const decay = 0.055;
  const env = decayEnv(ctx, when, 0.5 * velocity, decay, 0.003);
  osc(ctx, 'sine', 130, when, when + decay + 0.02).connect(env);
  env.connect(out);
}

/** Conga tip: a very short, very quiet high tick — a ghost note. */
function congaTip(ctx, out, when, velocity) {
  const decay = 0.018;
  const filter = bandpass(ctx, 4200, 1.0);
  const env = decayEnv(ctx, when, 0.4 * velocity, decay);
  noise(ctx, when, when + decay + 0.01).connect(filter);
  filter.connect(env);
  env.connect(out);
}

/**
 * Bass: sub + body through a lowpass with a plucked cutoff envelope.
 *
 * The upper partials are deliberate. A salsa bass lives at 65–125 Hz, which a
 * phone speaker cannot reproduce at all; the 2nd and 3rd harmonics let the ear
 * infer the missing fundamental, so the line still reads as pitched on the
 * device this app is built for.
 */
function bass(ctx, out, when, velocity, frequency) {
  const decay = 0.38;
  const stop = when + decay + 0.08;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1;
  filter.frequency.setValueAtTime(Math.min(2600, frequency * 20), when);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(240, frequency * 3),
    when + 0.18,
  );

  for (const [type, ratio, level] of [
    ['sine', 1, 0.6], // sub
    ['triangle', 1, 0.45], // body
    ['triangle', 2, 0.16], // phone-speaker help
    ['square', 3, 0.05],
  ]) {
    const o = osc(ctx, type, frequency * ratio, when, stop);
    const trim = ctx.createGain();
    trim.gain.value = level;
    o.connect(trim);
    trim.connect(filter);
  }

  const env = decayEnv(ctx, when, 0.85 * velocity, decay, 0.006);
  filter.connect(env);
  env.connect(out);
}

/** Cáscara: stick on the timbale shell — bandpassed noise ~3 kHz, ~25 ms. */
function cascaraStick(ctx, out, when, velocity) {
  const decay = 0.028;
  const filter = bandpass(ctx, 3000, 1.1);
  const env = decayEnv(ctx, when, 0.55 * velocity, decay);
  noise(ctx, when, when + decay + 0.01).connect(filter);
  filter.connect(env);
  env.connect(out);

  const bodyEnv = decayEnv(ctx, when, 0.12 * velocity, 0.02);
  osc(ctx, 'triangle', 700, when, when + 0.04).connect(bodyEnv);
  bodyEnv.connect(out);
}

/* ----------------------------------------------------------------- factory */

const BUILDERS = {
  clave: (ctx, out, when, velocity) => clave(ctx, out, when, velocity),

  campana: (ctx, out, when, velocity, articulation) =>
    bell(ctx, out, when, velocity, articulation, { low: 540, high: 800 }),

  // Voiced above the campana so the two bells stay distinguishable when both
  // layers are on.
  timbalBell: (ctx, out, when, velocity, articulation) =>
    bell(ctx, out, when, velocity, articulation, { low: 760, high: 1140 }),

  conga: (ctx, out, when, velocity, articulation) => {
    switch (articulation) {
      case 'open':
        return congaOpen(ctx, out, when, velocity, 220);
      case 'slap':
        return congaSlap(ctx, out, when, velocity);
      case 'heel':
        return congaHeel(ctx, out, when, velocity);
      case 'tip':
        return congaTip(ctx, out, when, velocity);
      default:
        return congaOpen(ctx, out, when, velocity, 220);
    }
  },

  cascara: (ctx, out, when, velocity) => cascaraStick(ctx, out, when, velocity),

  bass: (ctx, out, when, velocity, _articulation, frequency) =>
    bass(ctx, out, when, velocity, frequency ?? 110),
};

/**
 * Build the synth voice for an instrument id, rendering into `destination`.
 * Returns null for an unknown id so the caller can fail quietly.
 */
export function createSynthVoice(context, instrumentId, destination) {
  const build = BUILDERS[instrumentId];
  if (!build) return null;

  return {
    trigger(when, { velocity = 1, articulation = 'hit', frequency } = {}) {
      build(context, destination, when, velocity, articulation, frequency);
    },
  };
}

export const SYNTH_INSTRUMENT_IDS = Object.keys(BUILDERS);
