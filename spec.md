# Salsa Rhythm — Specification

**Status:** draft v1, pre-implementation
**Last updated:** 2026-08-31

An offline-capable web app that plays a salsa groove built from independently
toggleable instrument layers, with one global tempo control and a visual
8-count indicator. Deployed to GitHub Pages, installable to a phone home
screen, fully functional with no network.

---

## 1. Goals

- **Practice tool, not a DAW.** Open it, hit play, mute what you don't want to
  hear, adjust tempo. Zero configuration required to make sound.
- **One tempo knob controls everything.** All layers stay locked together at any
  BPM — no per-layer tempo, no drift.
- **Works with no signal.** After the first load it runs entirely offline from
  cache. This is a hard requirement: it will be used in dance studios and
  basements with no reception.
- **No sound files required to ship.** The app makes sound out of the box via
  synthesis; real recorded samples are an optional upgrade dropped in later.
- **Phone-first.** Portrait, large touch targets, usable while standing up and
  dancing.

## 2. Non-goals (v1)

- Recording, exporting, or sharing audio.
- User-authored patterns / step-sequencer editing.
- Accounts, sync, cloud storage, analytics.
- Song structure (intro / montuno / mambo / coda sections).
- Other genres (bachata, cha-cha, merengue, timba).

---

## 3. Design decisions already settled

| Decision | Choice | Reason |
|---|---|---|
| Stack | Vanilla JS + Vite, PWA | Smallest bundle, no framework overhead, trivial to deploy to Pages |
| Sound source | Synthesized now, sample slots for later | Works today with zero downloads; upgrade path preserved |
| Sample type | **One-shots only, never loops** | One-shots carry no tempo, so a single global BPM can drive them all. Loops bake in a tempo and would need time-stretching. |
| Engine | Step grid + Web Audio look-ahead scheduler | Sample-accurate timing; instruments are data, so adding one is a table entry |
| Instruments v1 | Core percussion only (unpitched) | Avoids the pitched-instrument problem entirely for v1 |
| Mixer | Per-instrument toggle **and** volume slider | Lets you push clave forward and keep congas back |
| Clave | Switchable 2-3 / 3-2 | Cheap: it's the same pattern with halves swapped |
| Count display | 8 dots, labeling switchable | Dancer view vs musician view |
| Device | Phone, portrait | Primary and only optimized target for v1 |
| Deployment | GitHub Pages via GitHub Actions, installable PWA | Push to main → live; add to home screen → offline app |

### Why one-shots and not loops (recorded for future reference)

A **one-shot** is a single hit — one clave click, one conga slap — typically
0.05–1.0 s long. It has no tempo baked into it. The scheduler decides when it
fires, so tempo is entirely under our control and samples sourced from a dozen
different packs mix together without conflict.

A **loop** is a recorded 1–2 bar phrase at a fixed tempo. Playing a 180 BPM loop
at 160 BPM requires time-stretching, which degrades audio quality, and layering
loops recorded at different tempos is unworkable. Loops are therefore excluded
from the design, not merely deprioritized.

---

## 4. Musical model

### 4.1 The grid

A salsa clave cycle spans **two bars of 4/4 = 8 beats = 16 eighth notes**.
The canonical internal unit is a **16-slot cycle**, slot 0 = beat 1 of bar 1.

```
slot:  0  1  2  3  4  5  6  7   8  9 10 11 12 13 14 15
beat:  1  &  2  &  3  &  4  &   5  &  6  &  7  &  8  &
       |------- bar 1 -------|  |------- bar 2 -------|
```

Instruments whose pattern is one bar long (congas, campana) simply repeat their
8-slot pattern twice per cycle. Sixteenth-note ornamentation is out of scope for
v1; the grid resolution can be doubled to 32 later without changing the engine.

### 4.2 Patterns

Notation: `X` = hit, `.` = rest. Where an instrument has multiple articulations,
the letter names the sound.

**Son clave, 3-2** — slots `{0, 3, 6, 10, 12}`
```
X . . X . . X .   . . X . X . . .
1 & 2 & 3 & 4 &   5 & 6 & 7 & 8 &
```

**Son clave, 2-3** — the same pattern with the two bars swapped — slots `{2, 4, 8, 11, 14}`
```
. . X . X . . .   X . . X . . X .
```

**Rumba clave, 3-2** (backlog, not v1) — slots `{0, 3, 7, 10, 12}`. Differs from
son only in that the third hit falls on the "a" of 4 rather than on 4.

**Campana (mambo bell)** — one bar, repeated. Hits on all four quarter notes,
accented on the downbeat. Slots (per bar) `{0, 2, 4, 6}`, accent on `0`.
The accent should be a velocity difference, not a different sample.

**Congas — tumbao / marcha** — one bar, repeated. The signature of the pattern
is the two open tones on beat 4 and the "and" of 4.
```
slot:  0     1    2     3    4     5    6     7
beat:  1     &    2     &    3     &    4     &
hit:   heel  tip  slap  tip  heel  tip  open  open
```
Heel and tip are quiet "ghost" articulations and should sit well below the
slap and open tones in the mix.

**Cáscara** — two bars, direction-dependent, played with sticks on the shell of
the timbales. The exact variant will be confirmed by ear during implementation
against a reference recording; the pattern table is data, so revising it is a
one-line change. Starting point (3-2):
```
X . X . X X . X   . X X . X . X X
```

### 4.3 Clave direction

`2-3` and `3-2` are the same material with the two bars exchanged. The direction
toggle must rotate **every** two-bar instrument by 8 slots simultaneously
(clave and cáscara), so the whole band stays in clave. One-bar instruments
(congas, campana) are unaffected. Implementation: store all two-bar patterns in
3-2 form and rotate by 8 when 2-3 is selected.

---

## 5. Features — v1

### 5.1 Transport
- **Play / Stop** — one large primary button, always thumb-reachable.
- **Tempo** — 60–250 BPM. Slider for coarse, `−`/`+` steppers for ±1 BPM.
  Current BPM shown as a large number. Tempo changes apply on the next
  scheduled slot, without stopping playback and without losing phase.
- **Tap tempo** — tap 4+ times, average the intervals, discard outliers, ignore
  gaps > 2 s.
- **Count-in** — optional one clave cycle of clave-only before the full mix
  enters. Off by default.

### 5.2 Mixer
Each instrument row shows:
- Name + a small icon
- On/off toggle (large tap target — this is the most-used control)
- Volume slider, 0–100 %, default per-instrument values balanced by ear
- Optional: a subtle pulse animation on the row when that instrument hits

Instruments in v1:
| Instrument | Articulations | Pattern length | Default state |
|---|---|---|---|
| Clave | single | 2 bars | on |
| Campana (cowbell) | accent, normal | 1 bar | on |
| Congas (tumbao) | open, slap, heel, tip | 1 bar | on |
| Timbales — cáscara | stick | 2 bars | off |
| Timbales — bell | accent, normal | 1 bar | off |

A **master volume** control sits above the mixer.

### 5.3 Count indicator
Eight dots in a row, one per beat, lighting on the beat. Beats 4 and 8 are
rendered as a pause/dash rather than a number — these are the "no step" beats
in salsa.

Two labeling modes, switchable in settings:
- **Dancer** — `1 2 3 · 5 6 7 ·`
- **Musician** — `1 2 3 4 5 6 7 8`, with 4 and 8 dimmed

The indicator is driven by the audio clock (scheduled visual events reconciled
against `AudioContext.currentTime` in `requestAnimationFrame`), never by
`setInterval` — otherwise it visibly drifts against the sound.

### 5.4 Voice count — OPEN QUESTION (see §11, OQ-1)
A spoken count ("one, two, three… five, six, seven") layered over the groove,
with an on/off switch. Recorded one-shot voice samples are preferred over the
Web Speech API: `speechSynthesis` has unreliable per-utterance timing and its
voices are not guaranteed to be available offline. Treated as a layer in the
mixer like any other instrument.

### 5.5 Persistence
All settings persist to `localStorage` and restore on launch: BPM, per-instrument
on/off and volume, master volume, clave direction, count labeling mode, voice
count on/off, count-in on/off. Nothing else is stored; no data leaves the device.

---

## 6. Audio architecture

### 6.1 Scheduler
Standard Web Audio look-ahead pattern:
- A `setInterval` tick every **25 ms** wakes the scheduler.
- The scheduler schedules every slot falling within the next **100 ms** window,
  calling `start(when)` with an absolute `AudioContext.currentTime`-based time.
- Slot duration = `60 / bpm / 2` seconds (eighth notes).
- Audio timing is therefore owned by the audio hardware clock and is immune to
  main-thread jank. The JS timer only needs to be roughly on time.
- A tempo change recomputes the time of *future* slots only; already-scheduled
  events are left alone (at most 100 ms of old tempo, inaudible).

### 6.2 Signal path
```
voice ──► voiceGain (per-hit velocity)
      ──► instrumentGain (mixer slider)   ──► masterGain ──► destination
```
Muting an instrument sets its gain to 0 with a short ramp **and** skips
scheduling its voices, so a muted layer costs nothing.

### 6.3 Voice layer — synthesis
Every instrument implements the same interface:

```js
trigger(when, { velocity, articulation }) -> void
```

so a synth voice and a sample voice are interchangeable.

| Instrument | Synthesis sketch |
|---|---|
| Clave | Two sine oscillators ≈ 2500 Hz and ≈ 1250 Hz, exponential decay ~40 ms, tiny noise transient for the "click" |
| Campana / bell | Two detuned square waves ≈ 540 Hz and ≈ 800 Hz through a bandpass, decay 150–300 ms; accent = higher velocity + slightly longer decay |
| Conga — open | Sine "body" (tumba ≈ 160 Hz, conga ≈ 220 Hz), pitch envelope down ~15 %, decay ~250 ms, plus a short noise attack |
| Conga — slap | Bandpassed noise ≈ 1.5 kHz, decay ~60 ms, small pitched component |
| Conga — heel / tip | Very short, very quiet low thump / high tick — ghost notes |
| Cáscara stick | Bandpassed noise ≈ 3 kHz, decay ~25 ms |

Each synth voice creates its nodes on trigger and lets them be garbage-collected
on `ended` — no node pooling needed at these rates.

### 6.4 Voice layer — drop-in samples
`public/samples/manifest.json` declares which files exist:

```json
{
  "clave":   { "hit": "clave.wav" },
  "campana": { "normal": "campana.wav", "accent": "campana-accent.wav" },
  "conga":   { "open": "conga-open.wav", "slap": "conga-slap.wav",
               "heel": "conga-heel.wav", "tip": "conga-tip.wav" },
  "cascara": { "stick": "cascara.wav" }
}
```

Loading rules:
- On boot, fetch the manifest. If absent, everything uses synthesis. Not an error.
- For each declared file, fetch and `decodeAudioData`. On success the sampled
  voice replaces the synth voice **for that articulation only**.
- Fallback is per-articulation, so a partial sample set works: real conga open
  tones with synthesized heel/tip is a valid state.
- Adding samples requires no code change — drop files in, list them in the
  manifest, rebuild.

Sample requirements to document in `samples/README.md`: mono or stereo WAV/MP3,
44.1 kHz, one-shot only, trimmed so the transient starts at sample 0 (leading
silence becomes audible latency), normalized, no reverb tail longer than the
shortest note at 250 BPM. Suggested CC0 / permissive sources: Freesound
(license filter = CC0), Versilian VCSL, Philharmonia sample library.

---

## 7. UI

Phone portrait, single screen, no navigation. Top to bottom:

```
┌─────────────────────────┐
│  1  2  3  ·  5  6  7  · │  count indicator
├─────────────────────────┤
│        ▶  PLAY          │  transport
│   −     168 BPM     +   │
│   [────────●──────────] │  tempo slider
│         [ TAP ]         │
├─────────────────────────┤
│  clave 2-3 │ 3-2        │  clave direction
├─────────────────────────┤
│ ● Clave      [──────●─] │
│ ● Campana    [────●───] │  mixer
│ ● Congas     [─────●──] │
│ ○ Cáscara    [────●───] │
│ ○ Timbal bell[────●───] │
├─────────────────────────┤
│  master      [───────●] │
│  ⚙ settings             │
└─────────────────────────┘
```

- Dark theme by default — it will be used in dim rooms; respects
  `prefers-color-scheme`.
- Tap targets ≥ 44 px. No hover-only affordances.
- `touch-action: manipulation` and disabled double-tap zoom, so rapid taps on
  the transport don't zoom the page.
- Audio context is created/resumed on the first user gesture (iOS requirement).
- A wake-lock request while playing, so the screen doesn't sleep mid-practice
  (progressive enhancement — ignore failure).
- Settings is a small sheet: count labeling mode, voice count, count-in,
  reset to defaults.

---

## 8. Project structure

```
salsa-rhythm/
├── index.html
├── vite.config.js
├── package.json
├── spec.md
├── public/
│   ├── icons/                 # PWA icons 192/512, maskable
│   └── samples/
│       ├── manifest.json      # absent by default
│       └── README.md          # how to add your own one-shots
├── src/
│   ├── main.js                # bootstrap, wiring
│   ├── audio/
│   │   ├── context.js         # AudioContext lifecycle, unlock-on-gesture
│   │   ├── scheduler.js       # look-ahead clock
│   │   ├── voices/synth.js    # synthesized voices
│   │   ├── voices/sampler.js  # buffer voices + manifest loader
│   │   └── mixer.js           # gain graph
│   ├── music/
│   │   ├── patterns.js        # the grids from §4.2 — pure data
│   │   └── clave.js           # 2-3 / 3-2 rotation
│   ├── ui/
│   │   ├── transport.js
│   │   ├── mixer.js
│   │   ├── counter.js
│   │   └── settings.js
│   ├── state.js               # settings object + localStorage
│   └── styles.css
└── .github/workflows/deploy.yml
```

## 9. Offline & deployment

- **PWA** via `vite-plugin-pwa`: web app manifest (name, standalone display,
  portrait orientation, theme color, 192/512 + maskable icons) and a service
  worker that precaches the entire build, including any sample files. The app
  is fully functional on first launch after install, with no network.
- **Base path**: GitHub Pages serves project sites from a subpath, so Vite's
  `base` must be `'/<repo-name>/'`. Assumed `'/salsa-rhythm/'` pending
  confirmation (OQ-2).
- **CI**: `.github/workflows/deploy.yml` runs on push to `main` —
  checkout → setup-node → `npm ci` → `npm run build` → `upload-pages-artifact`
  → `deploy-pages`. Pages source must be set to "GitHub Actions" in repo
  settings.
- **Install**: open the Pages URL on the phone → Share → Add to Home Screen.
  It then launches standalone, with no browser chrome, offline.

## 10. Backlog — post-v1

Ordered roughly by value-to-effort.

1. **On1 / On2 reference** — shift the count indicator (and optionally the
   count-in) so beat 1 of the display aligns with New York On2 phrasing. Purely
   a display/reference offset; the music does not change.
2. **Rumba clave** as a third clave option.
3. **Shaker / güiro / maracas** — the continuous 8th-note texture that makes the
   groove feel like a band rather than a metronome.
4. **Bass tumbao** — pitched. Requires either a synth bass or per-note samples,
   plus a key/root selector. Strongly reinforces the "4" pause for dancers.
5. **Piano montuno** — pitched and chordal. Needs a chord progression
   (e.g. II-V-I or the I-IV-V vamp) and per-note piano samples. The largest
   single piece of remaining work.
6. **Practice timer** — run for N minutes, or auto-increment BPM every N bars
   (speed trainer).
7. **Presets** — save/recall named mixer + tempo combinations.
8. **Song sections** — chorus/montuno/mambo arrangement with per-section layer
   sets.
9. **Grid resolution 32** — sixteenth-note ornamentation for more authentic
   cáscara and conga variations.
10. **Pattern variations per instrument** — e.g. two or three conga marcha
    variants selectable per instrument.
11. **Landscape / desktop layout** with keyboard shortcuts (space = play,
    arrows = tempo).
12. **Visual step grid** showing where each active instrument hits — a learning
    aid, and useful for verifying patterns by eye.

## 11. Open questions

- **OQ-1 — Voice count.** "Switchable and also no voice mode" was read as:
  the count labeling is switchable between dancer and musician, *and* there
  should be a spoken voice count that can be turned off. Confirm whether a voice
  count is wanted at all, and if so whether it should say `1 2 3 5 6 7` (dancer)
  or `1 2 3 4 5 6 7 8`, and in which language.
- **OQ-2 — Repo name.** Needed for Vite's `base` and the PWA `start_url`.
  Assumed `salsa-rhythm`.
- **OQ-3 — Cáscara variant.** The pattern in §4.2 is a starting point to be
  verified by ear; several variants circulate.
- **OQ-4 — Default tempo.** Assumed 180 BPM (typical salsa dura). Adjust to
  taste.
