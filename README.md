<h1 align="center">5-6-7</h1>

<p align="center">
  <strong>Practice salsa rhythm with a band you can mute.</strong><br>
  Layered percussion and bass tumbao locked to one tempo — in your pocket, with no signal.
</p>

<p align="center">
  <a href="https://pippodima.github.io/5-6-7/"><strong>Open the app →</strong></a>
</p>

<p align="center">
  <img src="docs/dark.png" width="30%" alt="Playing, dark theme: the count indicator lit on 6, transport, clave direction and key, and the mixer">
  <img src="docs/light.png" width="30%" alt="Stopped, light theme: the same screen, showing master volume and the settings button">
  <img src="docs/settings.png" width="30%" alt="Settings sheet: count label mode, count-in toggle, and reset to defaults">
</p>

---

## Why

A metronome gives you a click. A song gives you a groove you can't strip apart.
This sits in between: a real salsa groove where every layer has its own switch,
so you can drop everything but the clave, add the congas back, push the bass up,
and hear exactly what each instrument is doing to the time.

It was built to be used standing up in a dance studio with no reception — so it
installs to your home screen and runs entirely offline.

## What it does

- **Six layers**, each with its own on/off switch and volume: clave, campana,
  congas, bass, cáscara and timbal bell
- **One tempo for everything**, 60–250 BPM — slider, ±1 steppers, and tap tempo.
  Change it mid-groove and nothing drifts or restarts
- **Clave direction** switches between 2-3 and 3-2, rotating *every* two-bar
  instrument at once so the whole band stays in clave
- **Bass tumbao** with a key selector — silent on beat 1, fifth on the "and" of
  2, root anticipated on beat 4
- **Eight-count indicator** driven by the audio clock, labelled for dancers
  (`1 2 3 · 5 6 7 ·`) or musicians (`1 2 3 4 5 6 7 8`)
- **Optional count-in** — one cycle of clave alone before the band enters
- Everything you change is remembered. No accounts, no network, no telemetry;
  nothing leaves the device

## Install it on your phone

Open **[the app](https://pippodima.github.io/5-6-7/)** → Share → **Add to Home
Screen**. It then launches without browser chrome and works in airplane mode.

## How it works

### The grid

A clave cycle is two bars of 4/4 — eight beats, sixteen eighth-note slots:

```
slot:  0  1  2  3  4  5  6  7   8  9 10 11 12 13 14 15
beat:  1  &  2  &  3  &  4  &   5  &  6  &  7  &  8  &
       |------- bar 1 -------|  |------- bar 2 -------|
```

Son clave in 3-2 is slots `{0, 3, 6, 10, 12}`:

```
X . . X . . X .   . . X . X . . .
1 & 2 & 3 & 4 &   5 & 6 & 7 & 8 &
```

Two-bar patterns are stored in 3-2 and **rotated by 8 slots** for 2-3 — which is
exactly what "the same material with the bars swapped" means. One-bar patterns
(congas, campana, bass) just repeat and are unaffected by direction.

### Timing

Audio is scheduled with the standard Web Audio look-ahead pattern: a 25 ms timer
wakes a scheduler that queues every slot falling in the next 100 ms, at absolute
`AudioContext` times. Timing is owned by the audio hardware clock, so it survives
main-thread jank — the JS timer only has to be roughly on time.

The count indicator is reconciled against that same clock inside
`requestAnimationFrame`, never its own interval, or it would visibly drift
against the sound.

### Sound

Every instrument is **synthesized**, so the app makes sound with zero downloads.
Voices share one interface:

```js
trigger(when, { velocity, articulation, frequency }) -> void
```

which means a sampled voice and a synth voice are interchangeable. Drop one-shot
WAVs into `public/samples/`, list them in a manifest, and they replace the synth
**per articulation** — real conga open tones alongside synthesized ghost notes is
a valid state. See [public/samples/README.md](public/samples/README.md).

One-shots only, never loops: a one-shot carries no tempo, so a single global BPM
can drive them all.

## Development

```sh
npm install
npm run dev      # dev server
npm test         # 49 tests: patterns, clave rotation, pitch, tap tempo, settings
npm run build    # production build
```

```
src/
├── music/       patterns.js · clave.js · pitch.js · tapTempo.js   ← pure, tested
├── audio/       scheduler.js · engine.js · mixer.js · context.js
│   └── voices/  synth.js · sampler.js
├── ui/          transport.js · mixer.js · counter.js · settings.js
└── state.js     settings + localStorage
```

**[src/music/patterns.js](src/music/patterns.js) is the file that matters.** The
instrument table is pure data — changing the groove or adding an instrument is a
table entry, not a code change. The engine never learns an instrument's name.

Pushing to `main` builds and deploys to GitHub Pages automatically.

The full design document, including the reasoning behind each decision, is in
[spec.md](spec.md).

## Known rough edges

Two patterns ship as **starting points that have not been verified by ear**, both
flagged in the source:

- **Cáscara** — several variants circulate; this is one of them
- **Timbal bell** — the spec calls for the instrument but never defines its
  pattern, so this one is invented

The bass tumbao is the standard one-bar figure, but variants abound there too.
Each is a one-line fix in the pattern table.

## Roadmap

Roughly by value-to-effort — see [spec.md §10](spec.md) for the full list.

- Shaker / güiro — the continuous 8th-note texture that makes it feel like a band
- On1 / On2 count reference
- Piano montuno
- Practice timer and speed trainer
- Presets for mixer + tempo combinations

## License

[MIT](LICENSE).
