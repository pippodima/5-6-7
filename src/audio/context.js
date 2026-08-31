/**
 * AudioContext lifecycle (spec §7): iOS will not produce sound from a context
 * that was never resumed inside a user gesture, so creation and unlocking are
 * both deferred to the first tap.
 */

let ctx = null;
let unlocked = false;

export function getContext() {
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctor({ latencyHint: 'interactive' });
  }
  return ctx;
}

export function hasContext() {
  return ctx !== null;
}

/**
 * Resume the context and, on first call, play a silent buffer. Safari needs the
 * buffer as well as the resume before it will let anything through.
 * Must be called synchronously from within a user gesture handler.
 */
export async function unlock() {
  const context = getContext();

  if (!unlocked) {
    const source = context.createBufferSource();
    source.buffer = context.createBuffer(1, 1, context.sampleRate);
    source.connect(context.destination);
    source.start(0);
    unlocked = true;
  }

  if (context.state !== 'running') {
    try {
      await context.resume();
    } catch {
      // Nothing useful to do — the next gesture will try again.
    }
  }

  return context;
}
