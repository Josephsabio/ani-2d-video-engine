# Known issues / limitations (beta, honest list)
- 2D only: orbit/arc180 is simulated; no true 360° camera.
- Mouth is rhythm/viseme-style; no true syllable lip-sync.
- Templates are Tagalog agriculture/fishing first; generic topics need
  new scene templates.
- "Ani at Aral" branding/end card is hardcoded in engine.js.
- Requires ffmpeg with librsvg; some distro builds lack it.
- No GUI/editor yet — episode JSON by hand.
- Narration + word timings must be supplied (TTS not included).
- Render speed depends on CPU; 4 parallel chunks, `--fast` for preview.
- No hosted version, accounts, or checkout yet (planned only).
