'use strict';
/* Ani at Aral JS animation v4 — SFX / score premix.
   Pure Node.js, no npm packages.
   Writes a stereo 48 kHz 16-bit WAV containing:
     - a gentle, original, piano-ish chord score bed at low (duck-friendly) gain
     - shaped ambient birds / water noise
     - timed synthesized cues placed at exact seconds
   The premix is intended to sit under narration; final ducking / loudnorm
   mastering happens in the render pipeline, not here. */

const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 48000;
const CHANNELS = 2;
const PEAK_CEILING = 0.92;

const CUE_TYPES = Object.freeze([
  'chime',
  'pop',
  'snip',
  'splash',
  'whoosh',
  'boom',
  'pluck',
  'scratch',
]);

/* ---------------------------------------------------------------- helpers */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/* Deterministic PRNG (LCG) so renders are reproducible run to run. */
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* Equal-power stereo pan gains. pan: -1 (left) .. +1 (right). */
function panGains(pan) {
  const p = clamp(pan, -1, 1);
  const angle = ((p + 1) * Math.PI) / 4;
  return [Math.cos(angle), Math.sin(angle)];
}

/* Add one mono sample stream into the interleaved stereo mix at a frame. */
function addMono(mix, startFrame, samples, pan, gain) {
  const [gl, gr] = panGains(pan);
  const totalFrames = mix.length / CHANNELS;
  for (let i = 0; i < samples.length; i++) {
    const frame = startFrame + i;
    if (frame < 0) continue;
    if (frame >= totalFrames) break;
    const v = samples[i] * gain;
    mix[frame * 2] += v * gl;
    mix[frame * 2 + 1] += v * gr;
  }
}

/* Smooth attack/decay envelope value at time t within [0, dur]. */
function env(t, dur, attack, decayPow) {
  if (t < 0 || t > dur) return 0;
  const a = attack > 0 ? clamp(t / attack, 0, 1) : 1;
  const d = Math.pow(clamp(1 - t / dur, 0, 1), decayPow == null ? 1 : decayPow);
  return a * a * (3 - 2 * a) * d;
}

function makeBuffer(durSec) {
  return new Float32Array(Math.max(1, Math.round(durSec * SAMPLE_RATE)));
}

/* ------------------------------------------------------------- score bed */
/* Original gentle progression (Cmaj9 - Am7 - Fmaj9 - Gadd9), arpeggiated
   piano-ish notes: fundamental + decaying harmonics, soft attack, low gain
   so narration can duck over it without pumping. No drums, no melody line
   competing with voice frequencies at high level. */

const CHORDS = [
  [48, 55, 59, 62, 64], // C  G  B  D  E
  [45, 52, 55, 59, 60], // A  E  G  B  C
  [41, 48, 52, 55, 57], // F  C  E  G  A
  [43, 50, 54, 57, 59], // G  D  F# A  B
];
const CHORD_SEC = 4.0;

function pianoNote(mix, startSec, midi, durSec, gain, pan) {
  const freq = midiHz(midi);
  const samples = makeBuffer(durSec);
  const harmonics = [1, 0.45, 0.18, 0.07, 0.03];
  for (let i = 0; i < samples.length; i++) {
    const t = i / SAMPLE_RATE;
    // Piano-like: fast-ish attack, long exponential decay, brighter at onset.
    const decay = Math.exp(-t * 1.6);
    const attack = clamp(t / 0.008, 0, 1);
    let v = 0;
    for (let h = 0; h < harmonics.length; h++) {
      const bright = harmonics[h] * Math.exp(-t * h * 1.1);
      v += bright * Math.sin(2 * Math.PI * freq * (h + 1) * t);
    }
    samples[i] = v * attack * decay;
  }
  addMono(mix, Math.round(startSec * SAMPLE_RATE), samples, pan, gain);
}

function addScore(mix, total) {
  const pans = [-0.25, 0.15, -0.1, 0.25, 0];
  for (let chordStart = 0, ci = 0; chordStart < total; chordStart += CHORD_SEC, ci++) {
    const chord = CHORDS[ci % CHORDS.length];
    // Low root pad note, very soft.
    pianoNote(mix, chordStart, chord[0] - 12, CHORD_SEC, 0.045, 0);
    // Gentle arpeggio: one note every 0.8 s, overlapping decays.
    chord.forEach((midi, ni) => {
      const at = chordStart + ni * 0.8;
      if (at >= total) return;
      pianoNote(mix, at, midi + 12, 2.4, 0.05, pans[ni % pans.length]);
    });
    // A soft answering note late in the bar.
    const answerAt = chordStart + 3.2;
    if (answerAt < total) {
      pianoNote(mix, answerAt, chord[3] + 12, 1.6, 0.032, ci % 2 ? -0.3 : 0.3);
    }
  }
}

/* ---------------------------------------------------------------- ambient */
/* Water: one-pole low-passed noise with slow swell. Birds: sparse,
   deterministic soft chirps (sine sweeps), alternating pan, low gain. */

function addAmbient(mix, total) {
  const frames = Math.round(total * SAMPLE_RATE);
  const rand = rng(20261218);
  const water = new Float32Array(frames);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < frames; i++) {
    const t = i / SAMPLE_RATE;
    const white = rand() * 2 - 1;
    lp += 0.045 * (white - lp);
    lp2 += 0.012 * (lp - lp2);
    const swell = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.07 * t + 1.3)
      * Math.sin(2 * Math.PI * 0.023 * t);
    water[i] = lp2 * 2.6 * swell;
  }
  addMono(mix, 0, water, -0.12, 0.055);

  // Birds: a chirp roughly every 3.7 s, jittered deterministically.
  const birdRand = rng(77123);
  let at = 0.9 + birdRand() * 1.2;
  let side = 1;
  while (at < total - 0.4) {
    const chirps = 2 + Math.floor(birdRand() * 2); // 2-3 notes
    const base = 2300 + birdRand() * 900;
    for (let c = 0; c < chirps; c++) {
      const start = at + c * 0.19;
      if (start >= total) break;
      const dur = 0.13;
      const samples = makeBuffer(dur);
      let phase = 0;
      for (let i = 0; i < samples.length; i++) {
        const t = i / SAMPLE_RATE;
        const k = t / dur;
        const freq = base * (1 + 0.35 * Math.sin(Math.PI * k)) * (1 - 0.12 * k);
        phase += (2 * Math.PI * freq) / SAMPLE_RATE;
        samples[i] = Math.sin(phase) * env(t, dur, 0.02, 0.7);
      }
      addMono(mix, Math.round(start * SAMPLE_RATE), samples, side * 0.45, 0.035);
    }
    side = -side;
    at += 3.1 + birdRand() * 2.4;
  }
}

/* ------------------------------------------------------------------- cues */
/* Each synth returns { samples, gain } — a mono PCM burst with envelope.
   Gains are chosen so cues read clearly over the bed without clipping;
   the final peak normalize (<= 0.92) is the safety net. */

function synthChime(rand) {
  const dur = 1.0;
  const s = makeBuffer(dur);
  const partials = [[1567.98, 0.55], [2093.0, 0.32], [2637.02, 0.18], [3135.96, 0.08]];
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const [f, g] of partials) v += g * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 4.2);
    s[i] = v * env(t, dur, 0.004, 0.5);
  }
  return { samples: s, gain: 0.42 };
}

function synthPop(rand) {
  const dur = 0.16;
  const s = makeBuffer(dur);
  let phase = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    const k = t / dur;
    const freq = 540 * Math.pow(170 / 540, k); // pitch drop
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const click = t < 0.004 ? (rand() * 2 - 1) * (1 - t / 0.004) * 0.5 : 0;
    s[i] = (Math.sin(phase) * 0.9 + click) * env(t, dur, 0.003, 1.4);
  }
  return { samples: s, gain: 0.5 };
}

function synthSnip(rand) {
  const dur = 0.24;
  const s = makeBuffer(dur);
  let hpPrevIn = 0;
  let hpPrevOut = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    // Two blade closures: at 0 s and 0.09 s.
    const burst = (bt) => (bt >= 0 && bt < 0.045 ? Math.exp(-bt * 90) : 0);
    const amp = burst(t) + 0.85 * burst(t - 0.09);
    const white = rand() * 2 - 1;
    // One-pole high-pass so it reads as a bright metallic snip.
    const hp = 0.92 * (hpPrevOut + white - hpPrevIn);
    hpPrevIn = white;
    hpPrevOut = hp;
    const ring = 0.25 * Math.sin(2 * Math.PI * 3400 * t) * Math.exp(-t * 45)
      + 0.18 * Math.sin(2 * Math.PI * 3400 * (t - 0.09)) * (t > 0.09 ? Math.exp(-(t - 0.09) * 45) : 0);
    s[i] = amp > 0 ? (hp * 0.9 + ring) * Math.min(1, amp + 0.15) : ring * 0.4;
    if (amp === 0 && t > 0.16) s[i] *= Math.exp(-(t - 0.16) * 60);
  }
  return { samples: s, gain: 0.46 };
}

function synthSplash(rand) {
  const dur = 0.8;
  const s = makeBuffer(dur);
  let lp = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    const white = rand() * 2 - 1;
    // Filter opens at impact, then closes as the splash settles.
    const coeff = 0.55 * Math.exp(-t * 3.2) + 0.05;
    lp += coeff * (white - lp);
    const swell = Math.pow(Math.sin(Math.PI * clamp(t / dur, 0, 1)), 1.3);
    let v = lp * 1.9 * swell;
    // A few droplet blips in the tail.
    for (const [dt, f] of [[0.28, 1150], [0.42, 900], [0.57, 1300]]) {
      if (t > dt) v += 0.12 * Math.sin(2 * Math.PI * f * (t - dt)) * Math.exp(-(t - dt) * 28);
    }
    s[i] = v * env(t, dur, 0.015, 0.6);
  }
  return { samples: s, gain: 0.5 };
}

function synthWhoosh(rand) {
  const dur = 0.55;
  const s = makeBuffer(dur);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    const k = t / dur;
    const white = rand() * 2 - 1;
    // Band-pass approximation: low-passed noise minus slower low-pass.
    const coeff = 0.06 + 0.5 * Math.sin(Math.PI * k);
    lp += coeff * (white - lp);
    lp2 += 0.02 * (lp - lp2);
    const amp = Math.pow(Math.sin(Math.PI * k), 2);
    s[i] = (lp - lp2) * 2.4 * amp;
  }
  // Pan sweep is applied by the caller via two halves; here mono only.
  return { samples: s, gain: 0.44, panSweep: true };
}

function synthBoom(rand) {
  const dur = 1.0;
  const s = makeBuffer(dur);
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 92 * Math.pow(36 / 92, clamp(t / 0.7, 0, 1));
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const white = rand() * 2 - 1;
    lp += 0.08 * (white - lp);
    const body = Math.sin(phase) * Math.exp(-t * 3.4);
    const thump = lp * 1.4 * Math.exp(-t * 14);
    s[i] = (body + thump) * env(t, dur, 0.006, 0.8);
  }
  return { samples: s, gain: 0.62 };
}

function synthPluck(rand) {
  const dur = 0.9;
  const s = makeBuffer(dur);
  // Two-note plucked figure (E5 -> A5), harmonic string decay.
  const notes = [[0, 659.25], [0.14, 880.0]];
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const [start, f] of notes) {
      const lt = t - start;
      if (lt < 0) continue;
      for (let h = 1; h <= 5; h++) {
        v += (0.55 / h) * Math.sin(2 * Math.PI * f * h * lt) * Math.exp(-lt * (3.2 + h * 1.7));
      }
    }
    s[i] = v * env(t, dur, 0.003, 0.6);
  }
  return { samples: s, gain: 0.44 };
}

function synthScratch(rand) {
  const dur = 0.5;
  const s = makeBuffer(dur);
  let hpPrevIn = 0;
  let hpPrevOut = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SAMPLE_RATE;
    const white = rand() * 2 - 1;
    const hp = 0.85 * (hpPrevOut + white - hpPrevIn);
    hpPrevIn = white;
    hpPrevOut = hp;
    // Rapid back-and-forth strokes, ~11 Hz amplitude chopping.
    const chop = Math.pow(Math.abs(Math.sin(Math.PI * 11 * t)), 1.5);
    const amp = chop * env(t, dur, 0.03, 0.7);
    s[i] = hp * 1.1 * amp;
  }
  return { samples: s, gain: 0.4 };
}

const SYNTHS = {
  chime: synthChime,
  pop: synthPop,
  snip: synthSnip,
  splash: synthSplash,
  whoosh: synthWhoosh,
  boom: synthBoom,
  pluck: synthPluck,
  scratch: synthScratch,
};

/* ------------------------------------------------------------------- WAV */

function writeWav16(outPath, mix) {
  const frames = mix.length / CHANNELS;
  const dataBytes = frames * CHANNELS * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(CHANNELS, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28); // byte rate
  buf.writeUInt16LE(CHANNELS * 2, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < mix.length; i++) {
    const v = clamp(mix[i], -1, 1);
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, buf);
}

/* -------------------------------------------------------------- public API */

/**
 * Build the SFX/score premix WAV.
 * @param {object} opts
 * @param {string} opts.out        Output WAV path.
 * @param {number} opts.total      Total duration in seconds.
 * @param {Array}  [opts.cues]     [{ t|at|start|time, type, pan?, gain? }]
 * @param {boolean}[opts.score]    Include the piano chord bed (default true).
 * @param {boolean}[opts.ambient]  Include birds/water ambience (default true).
 * @returns {{out:string,total:number,peakDb:number,cuesPlaced:number}}
 */
function makePremix({ out, total, cues = [], score = true, ambient = true } = {}) {
  if (!out || typeof out !== 'string') throw new TypeError('makePremix: `out` path is required');
  if (!Number.isFinite(total) || total <= 0) throw new TypeError('makePremix: `total` must be > 0 seconds');
  if (!Array.isArray(cues)) throw new TypeError('makePremix: `cues` must be an array');

  const frames = Math.round(total * SAMPLE_RATE);
  const mix = new Float32Array(frames * CHANNELS);

  if (score) addScore(mix, total);
  if (ambient) addAmbient(mix, total);

  let cuesPlaced = 0;
  cues.forEach((cue, idx) => {
    if (!cue || typeof cue !== 'object') throw new TypeError(`makePremix: cue ${idx} is not an object`);
    const type = cue.type;
    if (!CUE_TYPES.includes(type)) {
      throw new TypeError(`makePremix: unknown cue type "${type}" (expected one of ${CUE_TYPES.join(', ')})`);
    }
    const t = cue.t != null ? cue.t
      : cue.at != null ? cue.at
      : cue.start != null ? cue.start
      : cue.time;
    if (!Number.isFinite(t)) throw new TypeError(`makePremix: cue ${idx} (${type}) has no finite time`);
    if (t < 0 || t >= total) return; // outside the premix: not placed
    // Panning alternates left/right unless the cue pins its own pan.
    const pan = Number.isFinite(cue.pan) ? clamp(cue.pan, -1, 1) : (idx % 2 === 0 ? -0.35 : 0.35);
    const gainScale = Number.isFinite(cue.gain) ? cue.gain : 1;
    const rand = rng(1000 + idx * 7919 + type.length * 131);
    const { samples, gain, panSweep } = SYNTHS[type](rand);
    const startFrame = Math.round(t * SAMPLE_RATE);
    if (panSweep) {
      // Whoosh sweeps across the stereo field through its pan centre.
      const half = Math.floor(samples.length / 2);
      addMono(mix, startFrame, samples.subarray(0, half), pan - 0.45, gain * gainScale);
      addMono(mix, startFrame + half, samples.subarray(half), pan + 0.45, gain * gainScale);
    } else {
      addMono(mix, startFrame, samples, pan, gain * gainScale);
    }
    cuesPlaced++;
  });

  // Short overall fades to avoid clicks at the file edges.
  const fadeIn = Math.min(frames, Math.round(0.005 * SAMPLE_RATE));
  const fadeOut = Math.min(frames, Math.round(0.03 * SAMPLE_RATE));
  for (let i = 0; i < fadeIn; i++) {
    const g = i / fadeIn;
    mix[i * 2] *= g;
    mix[i * 2 + 1] *= g;
  }
  for (let i = 0; i < fadeOut; i++) {
    const frame = frames - 1 - i;
    const g = i / fadeOut;
    mix[frame * 2] *= g;
    mix[frame * 2 + 1] *= g;
  }

  // Peak normalize down only, to <= 0.92 (never boost a quiet premix).
  let peak = 0;
  for (let i = 0; i < mix.length; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  if (peak > PEAK_CEILING) {
    const scale = PEAK_CEILING / peak;
    for (let i = 0; i < mix.length; i++) mix[i] *= scale;
    peak = PEAK_CEILING;
  }

  writeWav16(out, mix);

  return {
    out,
    total,
    peakDb: peak > 0 ? Math.round(20 * Math.log10(peak) * 100) / 100 : -Infinity,
    cuesPlaced,
  };
}

/* ---------------------------------------------------------- cue sheet map */
/* Scene kind -> cues at scene start + offsets (seconds). Offsets are
   clamped inside the scene when a duration is known. */

const SCENE_CUES = {
  graftingsteps: [['snip', 0.35], ['snip', 0.95], ['pop', 1.7]], // snip, snip, wrap pop
  fishingacclimatize: [['splash', 0.4]],
  vote: [['chime', 0.2]],
  hook: [['boom', 0.05]],
  payoff: [['pluck', 0.2]],
  endcard: [['chime', 0.2]],
};

const SCENE_ALIASES = {
  grafting: 'graftingsteps',
  graftingstep: 'graftingsteps',
  fishing: 'fishingacclimatize',
  acclimatize: 'fishingacclimatize',
  acclimatise: 'fishingacclimatize',
  fishingacclimatise: 'fishingacclimatize',
  end: 'endcard',
  outro: 'endcard',
};

/**
 * Map scenes to a cue list usable directly by makePremix.
 * Scenes: [{ kind|type, start|at|t0|t, duration|dur }]
 * @returns {Array<{t:number,type:string,kind:string,scene:number}>} sorted by t
 */
function cueSheetForScenes(scenes) {
  if (!Array.isArray(scenes)) throw new TypeError('cueSheetForScenes: `scenes` must be an array');
  const cues = [];
  scenes.forEach((scene, idx) => {
    if (!scene || typeof scene !== 'object') return;
    const rawKind = String(scene.kind != null ? scene.kind : scene.type != null ? scene.type : '');
    const norm = rawKind.toLowerCase().replace(/[^a-z]/g, '');
    const kind = SCENE_ALIASES[norm] || norm;
    const spec = SCENE_CUES[kind];
    if (!spec) return;
    const start = scene.start != null ? scene.start
      : scene.at != null ? scene.at
      : scene.t0 != null ? scene.t0
      : scene.t;
    if (!Number.isFinite(start)) return;
    const dur = scene.duration != null ? scene.duration : scene.dur;
    for (const [type, offset] of spec) {
      let off = offset;
      if (Number.isFinite(dur) && dur > 0) off = Math.min(off, Math.max(0, dur - 0.3));
      cues.push({
        t: Math.round((start + off) * 1000) / 1000,
        type,
        kind: rawKind,
        scene: idx,
      });
    }
    // Long fishing scenes get a second splash as the fish settle.
    if (kind === 'fishingacclimatize' && Number.isFinite(dur) && dur > 3.5) {
      cues.push({
        t: Math.round((start + dur * 0.6) * 1000) / 1000,
        type: 'splash',
        kind: rawKind,
        scene: idx,
      });
    }
  });
  cues.sort((a, b) => a.t - b.t);
  return cues;
}

module.exports = { makePremix, cueSheetForScenes, CUE_TYPES };
