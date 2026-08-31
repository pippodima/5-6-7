# 5-6-7

A salsa groove built from independently toggleable instrument layers, with one
global tempo and a visual 8-count. Phone-first, works with no signal.

**[Open the app →](https://pippodima.github.io/5-6-7/)**

On a phone: open that link → Share → **Add to Home Screen**. It then launches
standalone and runs fully offline — no reception needed.

## What it does

- Clave (2-3 / 3-2), campana, congas, bass, cáscara and timbal bell, each with
  its own on/off toggle and volume
- Bass plays the tumbao — silent on 1, fifth on the "and" of 2, root anticipated
  on beat 4 — with a key selector for the root
- One tempo knob, 60–250 BPM, with steppers and tap tempo — all layers stay locked
- Eight-dot count indicator driven by the audio clock, labelled for dancers
  (`1 2 3 · 5 6 7 ·`) or musicians (`1 2 3 4 5 6 7 8`)
- Everything persists locally; no accounts, no network, no data leaves the device

Sound is synthesized, so it works with zero downloads. Real one-shot samples are
an optional drop-in upgrade — see [public/samples/README.md](public/samples/README.md).

## Development

```sh
npm install
npm run dev      # dev server
npm test         # pattern, clave-rotation and settings tests
npm run build    # production build
```

Patterns live in [src/music/patterns.js](src/music/patterns.js) as pure data —
that one file is where you change the groove or add an instrument.

The full design document is [spec.md](spec.md).

Pushing to `main` builds and deploys to GitHub Pages.
