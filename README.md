# Ani 2D Video Engine

> **Status: v0.1.0-beta.1 — published 2026-12-19 (Vibecode Maxxing
> Episode 2).** Beta software; expect bugs and breaking changes.

A pure-JavaScript (Node.js, **zero npm dependencies**) engine that renders
moving 2D cartoon explainer videos, 720×1280 / 24 fps, from a small episode
JSON + narration audio + word timings. SVG frames are drawn in code and
encoded with ffmpeg.

Demo episode data: `examples/demo/episode.json` +
`examples/demo/word-timings.json`. Add your own `narration.mp3` next to
them (binary demo media is not stored in this repository), then render
with the quick start below. Reference render: 11.4 s, QA PASS 100/100,
motion 8/8 frame pairs moving.

## What it does
- Original 2D characters with expressions and rhythm-synced mouth movement
  (viseme-style; **not** true syllable lip-sync)
- Camera moves: pushIn/pullOut (zoom), pan, tilt, orbit / arc180
  (simulated orbit — 2D cannot do true 360°), snapZoom, dollyZoom,
  whipPan, craneUp/Down, tracking, dutchRoll, impactShake, breathing,
  handheld
- Parallax foreground, speed lines, impact bursts, emotion icons,
  thought bubbles, transitions (leafWipe, slide, iris, fadeDip, speedWipe)
- Scene templates: grafting, farming (mulch/record), fishing
  (acclimatize/hapa), vote OO/HINDI card, payoff, end card
- Small subtitles in a safe zone (sky pill y184–258, font ≤24, ≤4 words)
  that never cover the action
- Timed SFX cues + original score bed, narration ducking,
  loudnorm −14.5 LUFS
- Built-in QA: resolution/fps/audio/loudness, motion proof,
  black/freeze detection, contact sheet, `qa-report.json`

## Requirements
- Node.js (developed on v24; no npm install needed)
- ffmpeg + ffprobe **with librsvg** SVG decoder
  (check: `ffmpeg -decoders | grep svg`)

## Quick start
```bash
node src/render.js examples/demo/episode.json --fast   # preview render
node src/render.js examples/demo/episode.json          # final quality
```
Output MP4 + `qa-v4/qa-report.json` are written next to the episode JSON.

Episode JSON format: see `docs/episode-json.md`.

## Free vs paid
- **Free / open source:** this engine core, demo data, docs (MIT).
- **Paid (planned, not yet sold):** ready-made episode template packs,
  done-for-you setup, custom scene templates, priority support,
  hosted rendering. Prices and checkout are **not live**.

## Known limitations
See `docs/known-issues.md`. Highlights: 2D only (no true 360° orbit,
no true lip-sync), Tagalog farming/fishing templates first, branding
("Ani at Aral" end card) is in the code — see license note.

## License
**MIT** — see `LICENSE`. Copyright (c) 2026 Joseph Sabio. The
"Ani at Aral" name/brand is not granted by the code license.

## Support
Beta: GitHub Issues welcome. No support promise is made yet.
