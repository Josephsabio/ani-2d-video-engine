'use strict';
/* Ani at Aral JS animation v4 — video QA.
   Pure Node.js, no npm packages; uses ffprobe/ffmpeg via child_process.
   Checks existence, duration, resolution, fps, audio stream, loudness
   (volumedetect), motion (raw gray frame pairs 0.5 s apart, mean abs diff
   computed in JS), sampled black/freeze summary, and subtitle safe-zone
   constants. Writes qa-report.json + contact.jpg (tile sheet) to outDir. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

/* Subtitle safe zone for 720x1280 Ani at Aral renders: subtitle block must
   sit inside y0..y1 (px from top of the caption band origin used by the
   renderer) with font no larger than maxFont, clear of platform buttons. */
const SUBTITLE_ZONE = Object.freeze({ y0: 184, y1: 258, maxFont: 24 });

const GRAY_W = 72;
const GRAY_H = 128;
const MOTION_SAMPLES = 8;
const PAIR_GAP_SEC = 0.5;

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    maxBuffer: opts.maxBuffer || 64 * 1024 * 1024,
    timeout: opts.timeout || 120000,
    encoding: opts.encoding || null, // null => Buffer stdout
  });
  return res;
}

function runText(cmd, args) {
  const res = run(cmd, args, { encoding: 'utf8' });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    error: res.error ? String(res.error.message || res.error) : null,
  };
}

function parseRate(rate) {
  if (!rate) return NaN;
  const [num, den] = String(rate).split('/').map(Number);
  if (!Number.isFinite(num)) return NaN;
  if (!den) return num;
  return num / den;
}

function probe(video) {
  const res = runText('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size,bit_rate',
    '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate,sample_rate,channels,duration',
    '-of', 'json',
    video,
  ]);
  if (!res.ok) return { error: (res.stderr || res.error || 'ffprobe failed').trim().slice(0, 300) };
  try {
    return { data: JSON.parse(res.stdout) };
  } catch (e) {
    return { error: `ffprobe JSON parse failed: ${e.message}` };
  }
}

/* Loudness via ffmpeg volumedetect (mean / max volume in dBFS). */
function loudness(video) {
  const res = runText('ffmpeg', [
    '-hide_banner', '-nostats', '-i', video,
    '-map', '0:a:0', '-af', 'volumedetect', '-f', 'null', '-',
  ]);
  const text = `${res.stdout}\n${res.stderr}`;
  const mean = /mean_volume:\s*(-?[\d.]+|-inf)\s*dB/.exec(text);
  const max = /max_volume:\s*(-?[\d.]+|-inf)\s*dB/.exec(text);
  if (!mean || !max) return null;
  const num = (m) => (m[1] === '-inf' ? -Infinity : parseFloat(m[1]));
  return { meanDb: num(mean), maxDb: num(max) };
}

/* One small gray frame at time t as a Buffer of GRAY_W*GRAY_H bytes. */
function grayFrame(video, t) {
  const res = run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error',
    '-ss', String(Math.max(0, t)),
    '-i', video,
    '-frames:v', '1',
    '-vf', `scale=${GRAY_W}:${GRAY_H},format=gray`,
    '-f', 'rawvideo', 'pipe:1',
  ], { maxBuffer: 4 * 1024 * 1024, timeout: 60000 });
  if (res.status !== 0 || !res.stdout || res.stdout.length < GRAY_W * GRAY_H) return null;
  return res.stdout.subarray(0, GRAY_W * GRAY_H);
}

function meanAbsDiff(a, b) {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(a[i] - b[i]);
  return sum / n;
}

function frameMean(a) {
  if (!a || !a.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i];
  return sum / a.length;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const round2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : v);

/**
 * QA one rendered video.
 * @param {object} opts
 * @param {string} opts.video   Path to the mp4.
 * @param {string} opts.outDir  Directory for qa-report.json + contact.jpg.
 * @param {object} [opts.expect] { width=720, height=1280, fps=24,
 *                                 duration?, durationTolerance=0.75 }
 * @returns {object} report { video, outDir, checks:[{name,pass,detail}],
 *                            score, verdict, ...measurements }
 */
function qaVideo({ video, outDir, expect = {} } = {}) {
  if (!video || typeof video !== 'string') throw new TypeError('qaVideo: `video` path is required');
  const exp = { width: 720, height: 1280, fps: 24, durationTolerance: 0.75, ...expect };
  const dir = outDir || path.join(path.dirname(path.resolve(video)), 'qa');
  fs.mkdirSync(dir, { recursive: true });

  const checks = [];
  const add = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail });
  const report = {
    video,
    outDir: dir,
    expect: exp,
    subtitleZone: { ...SUBTITLE_ZONE },
    checkedAt: new Date().toISOString(),
    checks,
  };

  /* ---- exists ---- */
  const exists = fs.existsSync(video) && fs.statSync(video).isFile()
    && fs.statSync(video).size > 0;
  add('exists', exists, exists
    ? `${video} (${fs.statSync(video).size} bytes)`
    : `${video} missing or empty`);

  let duration = NaN;
  let videoStream = null;
  let audioStream = null;

  if (exists) {
    const { data, error } = probe(video);
    if (error || !data) {
      add('probe', false, error || 'ffprobe returned no data');
    } else {
      const streams = data.streams || [];
      videoStream = streams.find((s) => s.codec_type === 'video') || null;
      audioStream = streams.find((s) => s.codec_type === 'audio') || null;
      duration = parseFloat(data.format && data.format.duration);
      if (!Number.isFinite(duration) && videoStream) duration = parseFloat(videoStream.duration);
      report.duration = Number.isFinite(duration) ? round2(duration) : null;
      report.sizeBytes = data.format && data.format.size ? Number(data.format.size) : null;
      if (videoStream) {
        report.width = videoStream.width || null;
        report.height = videoStream.height || null;
        report.videoCodec = videoStream.codec_name || null;
        const fps = parseRate(videoStream.avg_frame_rate) || parseRate(videoStream.r_frame_rate);
        report.fps = Number.isFinite(fps) ? round2(fps) : null;
      }
      if (audioStream) {
        report.audioCodec = audioStream.codec_name || null;
        report.sampleRate = audioStream.sample_rate ? Number(audioStream.sample_rate) : null;
        report.channels = audioStream.channels || null;
      }
    }
  }

  /* ---- duration ---- */
  if (Number.isFinite(exp.duration)) {
    const ok = Number.isFinite(duration)
      && Math.abs(duration - exp.duration) <= exp.durationTolerance;
    add('duration', ok, Number.isFinite(duration)
      ? `${round2(duration)}s (expected ${exp.duration}s ±${exp.durationTolerance}s)`
      : 'duration unknown');
  } else {
    add('duration', Number.isFinite(duration) && duration > 0,
      Number.isFinite(duration) ? `${round2(duration)}s` : 'duration unknown');
  }

  /* ---- resolution ---- */
  add('resolution',
    Boolean(videoStream) && videoStream.width === exp.width && videoStream.height === exp.height,
    videoStream
      ? `${videoStream.width}x${videoStream.height} (expected ${exp.width}x${exp.height})`
      : 'no video stream');

  /* ---- fps ---- */
  const fps = videoStream
    ? (parseRate(videoStream.avg_frame_rate) || parseRate(videoStream.r_frame_rate))
    : NaN;
  add('fps',
    Number.isFinite(fps) && Math.abs(fps - exp.fps) <= 0.5,
    Number.isFinite(fps) ? `${round2(fps)} fps (expected ${exp.fps})` : 'fps unknown');

  /* ---- audio stream ---- */
  add('audioStream', Boolean(audioStream), audioStream
    ? `${audioStream.codec_name} ${audioStream.sample_rate || '?'}Hz ${audioStream.channels || '?'}ch`
    : 'no audio stream');

  /* ---- loudness ---- */
  let loud = null;
  if (exists && audioStream) {
    loud = loudness(video);
    if (loud) {
      report.loudness = { meanDb: round2(loud.meanDb), maxDb: round2(loud.maxDb) };
    }
  }
  add('loudness',
    Boolean(loud) && loud.meanDb >= -40 && loud.meanDb <= -8 && loud.maxDb <= 0.0,
    loud
      ? `mean ${round2(loud.meanDb)} dB, max ${round2(loud.maxDb)} dB (want mean -40..-8, max <= 0)`
      : 'loudness not measurable (no audio?)');

  /* ---- motion + sampled black/freeze ---- */
  let motion = null;
  if (exists && videoStream && Number.isFinite(duration) && duration > 0) {
    const stamps = [];
    for (let i = 0; i < MOTION_SAMPLES; i++) {
      // Spread 5%..90% so intro/outro cards do not dominate.
      stamps.push(duration * (0.05 + (0.85 * i) / (MOTION_SAMPLES - 1)));
    }
    const pairDiffs = [];
    const means = [];
    let framesRead = 0;
    for (const t of stamps) {
      const a = grayFrame(video, t);
      const b = grayFrame(video, Math.min(t + PAIR_GAP_SEC, Math.max(0, duration - 0.05)));
      if (a) { framesRead++; means.push(frameMean(a)); }
      if (a && b) pairDiffs.push(round2(meanAbsDiff(a, b)));
    }
    const med = median(pairDiffs);
    const movingPairs = pairDiffs.filter((d) => d > 0.5).length;
    const blackFrames = means.filter((m) => m < 8).length;
    const frozenPairs = pairDiffs.filter((d) => d < 0.2).length;
    motion = {
      samples: MOTION_SAMPLES,
      framesRead,
      pairGapSec: PAIR_GAP_SEC,
      pairDiffs,
      medianDiff: round2(med),
      movingPairs,
      blackFrames,
      frozenPairs,
      frameMeans: means.map(round2),
    };
    report.motion = motion;
  }
  add('motion',
    Boolean(motion) && motion.medianDiff > 1.0 && motion.movingPairs >= Math.ceil(MOTION_SAMPLES / 2),
    motion
      ? `median pair diff ${motion.medianDiff}/255 over ${PAIR_GAP_SEC}s, ${motion.movingPairs}/${motion.pairDiffs.length} pairs moving (diffs ${motion.pairDiffs.join(', ')})`
      : 'motion not measurable');
  add('blackFreeze',
    Boolean(motion) && motion.blackFrames <= 2 && motion.frozenPairs <= MOTION_SAMPLES / 2,
    motion
      ? `sampled: ${motion.blackFrames}/${motion.framesRead} black frames, ${motion.frozenPairs}/${motion.pairDiffs.length} frozen pairs`
      : 'black/freeze not measurable');

  /* ---- subtitle safe zone constants ---- */
  const zoneOk = SUBTITLE_ZONE.y0 >= 0
    && SUBTITLE_ZONE.y1 > SUBTITLE_ZONE.y0
    && SUBTITLE_ZONE.y1 <= exp.height
    && SUBTITLE_ZONE.maxFont > 0
    && SUBTITLE_ZONE.maxFont <= 24
    && (SUBTITLE_ZONE.y1 - SUBTITLE_ZONE.y0) >= SUBTITLE_ZONE.maxFont * 2;
  add('subtitleSafeZone', zoneOk,
    `y0=${SUBTITLE_ZONE.y0} y1=${SUBTITLE_ZONE.y1} maxFont=${SUBTITLE_ZONE.maxFont} within ${exp.width}x${exp.height}`);

  /* ---- contact sheet ---- */
  const contactPath = path.join(dir, 'contact.jpg');
  let contactOk = false;
  let contactDetail = 'not generated';
  if (exists && videoStream && Number.isFinite(duration) && duration > 0) {
    // 8 frames spread over the video, tiled 4x2.
    const fpsFilter = (MOTION_SAMPLES / duration).toFixed(6);
    const res = runText('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', video,
      '-vf', `fps=${fpsFilter},scale=180:320,tile=4x2`,
      '-frames:v', '1', '-q:v', '3',
      contactPath,
    ]);
    contactOk = res.ok && fs.existsSync(contactPath) && fs.statSync(contactPath).size > 0;
    contactDetail = contactOk
      ? contactPath
      : `ffmpeg tile failed: ${(res.stderr || res.error || 'unknown').trim().slice(0, 200)}`;
  }
  report.contactSheet = contactOk ? contactPath : null;
  add('contactSheet', contactOk, contactDetail);

  /* ---- score / verdict ---- */
  const passed = checks.filter((c) => c.pass).length;
  report.score = checks.length ? Math.round((passed / checks.length) * 100) : 0;
  report.verdict = passed === checks.length ? 'PASS' : 'FAIL';

  const reportPath = path.join(dir, 'qa-report.json');
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  report.reportPath = reportPath;
  return report;
}

module.exports = { qaVideo, SUBTITLE_ZONE };
