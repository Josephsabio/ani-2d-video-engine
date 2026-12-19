# Install
1. Install Node.js 18+ and ffmpeg/ffprobe with librsvg
   (`ffmpeg -decoders | grep svg` must show `librsvg`).
2. Clone/unzip this repo. No `npm install` needed (zero dependencies).
3. Run: `node src/render.js examples/demo/episode.json --fast`
4. Check output MP4 and `examples/demo/qa-v4/qa-report.json` (PASS).
Troubleshooting: missing librsvg = SVG frames fail to decode; install an
ffmpeg build with librsvg. Slow render = use `--fast` for previews.
