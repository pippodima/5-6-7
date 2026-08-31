# Adding your own samples

The app ships with **no samples** and makes sound by synthesis. Dropping real
one-shots in here upgrades the sound with no code change.

## How it works

1. Put your audio files in this folder.
2. Create `manifest.json` next to them declaring what exists.
3. Rebuild (`npm run build`). The service worker precaches them, so they work
   offline like everything else.

On boot the app fetches `manifest.json`. **If it is absent, nothing is wrong** —
every instrument uses synthesis. For each file that is declared, the sampled
voice replaces the synthesized one **for that articulation only**, so a partial
set is perfectly valid: real conga open tones alongside synthesized heel and tip
is a supported state.

## `manifest.json`

Every key is optional. Declare only what you have.

```json
{
  "clave":      { "hit": "clave.wav" },
  "campana":    { "normal": "campana.wav", "accent": "campana-accent.wav" },
  "conga":      { "open": "conga-open.wav", "slap": "conga-slap.wav",
                  "heel": "conga-heel.wav", "tip": "conga-tip.wav" },
  "cascara":    { "stick": "cascara.wav" },
  "timbalBell": { "normal": "timbal-bell.wav", "accent": "timbal-bell-accent.wav" }
}
```

The articulation names must match the ones in `src/music/patterns.js`.

**The bass is synth-only.** It is pitched, and a one-shot carries the pitch it
was recorded at — playing one untransposed would simply be the wrong note. Any
bass entry in the manifest is ignored, and the synth voice is used instead.
Per-note sample support is a separate piece of work.

## Sample requirements

- **One-shots only — never loops.** A one-shot is a single hit (0.05–1.0 s) with
  no tempo baked in, so the scheduler owns the tempo and samples from different
  packs mix freely. A loop bakes in a tempo and would need time-stretching;
  loops are excluded by design, not merely deprioritized.
- **Mono or stereo WAV or MP3, 44.1 kHz.**
- **Trimmed so the transient starts at sample 0.** Leading silence becomes
  audible latency — this is the most common thing to get wrong.
- **Normalized.** Per-instrument balance is handled by the mixer sliders.
- **No reverb tail longer than the shortest note at 250 BPM** (≈120 ms), or fast
  tempos turn to mud.

## Where to find them

- [Freesound](https://freesound.org) — set the license filter to **CC0**
- [Versilian VCSL](https://vis.versilstudios.com/vcsl.html) — CC0
- [Philharmonia sample library](https://philharmonia.co.uk/resources/sound-samples/)

Check the licence of anything you ship.
