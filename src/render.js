#!/usr/bin/env node
/* Ani at Aral JS animation v4 — modular pipeline (2026-12-18 upgrade).
   Pure Node (no npm): lib/engine.js draws SVG frames, lib/sfx.js builds
   timed SFX/score premix, ffmpeg rasterizes in 4 parallel chunks,
   lib/qa.js verifies motion/resolution/loudness/contact sheet.
   Usage: node render-v4.js <episode.json> [--frames-only] [--fast]
   Episode JSON: { slug, out, narration, wordTimings, scenes:[
     {kind, start, end, title?, sign?, question?, phase?} ], cues? }
   Scenes use engine.sceneTemplate kinds. Narration word timings WT
   [{w,a,b}] drive karaoke subtitles + mouth talkAmp. NOT posted. */
'use strict';
const fs = require('fs'), path = require('path');
const { execFileSync, spawn, spawnSync } = require('child_process');
const E = require('./lib/engine');
const { makePremix, cueSheetForScenes } = require('./lib/sfx');
const { qaVideo } = require('./lib/qa');

const epPath = process.argv[2];
if (!epPath) { console.error('usage: node render-v4.js <episode.json> [--fast]'); process.exit(2); }
const FAST = process.argv.includes('--fast');
const EP = JSON.parse(fs.readFileSync(epPath, 'utf8'));
const ROOT = path.dirname(path.resolve(epPath));
const OUT = path.resolve(ROOT, EP.out || 'ani-at-aral-v4.mp4');
const FRAMES = path.join(ROOT, '.frames-v4');
const { W, H, FPS } = E;
const probe = p => parseFloat(execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',p]).toString().trim());
const NARR_PATH = path.resolve(ROOT, EP.narration);
const NARR = probe(NARR_PATH), TAIL = EP.tail ?? 1.0, TOTAL = NARR + TAIL;
const WT = JSON.parse(fs.readFileSync(path.resolve(ROOT, EP.wordTimings), 'utf8'));
if (!WT.length || WT.some(w => !(w.b > w.a))) throw new Error('word timings invalid');
const scenes = EP.scenes.slice().sort((a,b)=>a.start-b.start);
if (!scenes.length) throw new Error('no scenes');
console.log(`v4 ${EP.slug||''} narration ${NARR.toFixed(2)} total ${TOTAL.toFixed(2)} words ${WT.length} scenes ${scenes.length} fast=${FAST}`);

/* talkAmp from word timing: 1 inside a word (rhythm by syllable), 0 in gaps */
function talkAmp(t) {
  const w = WT.find(w => t >= w.a && t < w.b);
  if (!w) return 0;
  const k = (t - w.a) / Math.max(0.05, w.b - w.a);
  return 0.35 + 0.65 * Math.abs(Math.sin(k * Math.PI * 2));
}
function sceneAt(t) {
  return scenes.find(s => t >= s.start && t < s.end) || scenes[scenes.length-1];
}
function frameSVG(t) {
  const sc = sceneAt(t);
  const phase = sc.phase ?? E.clamp((t - sc.start) / Math.max(0.1, sc.end - sc.start), 0, 1);
  const inner = E.sceneTemplate(sc.kind, t, { ...sc, phase, talkAmp: talkAmp(t) });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="#fff8e1"/>${inner}${E.subtitles(t, WT)}</svg>`;
}

(async () => {
  const t0 = Date.now();
  fs.rmSync(FRAMES, { recursive:true, force:true }); fs.mkdirSync(FRAMES, { recursive:true });
  const nframes = Math.round(TOTAL * FPS);
  for (let i=0;i<nframes;i++)
    fs.writeFileSync(path.join(FRAMES, String(i).padStart(5,'0')+'.svg'), frameSVG(i/FPS));
  console.log('frames', nframes, 'svgMs', Date.now()-t0);
  if (process.argv.includes('--frames-only')) return;

  /* SFX premix with exact cue timing */
  const cues = EP.cues || cueSheetForScenes(scenes);
  const premixPath = path.join(ROOT, 'sfx-premix-v4.wav');
  const pm = makePremix({ out: premixPath, total: TOTAL, cues });
  console.log('premix', pm);

  /* parallel chunk encode — librsvg decode is the bottleneck */
  const NCH = Math.min(4, require('os').cpus().length), per = Math.ceil(nframes/NCH), chunkFiles = [];
  await Promise.all(Array.from({length:NCH}, (_,ci)=>new Promise((resolve,reject)=>{
    const start = ci*per, count = Math.min(per, nframes-start);
    if (count<=0) return resolve();
    const cf = path.join(ROOT, `.chunk-v4-${ci}.mp4`); chunkFiles[ci]=cf;
    const p = spawn('ffmpeg',['-y','-loglevel','error','-framerate',String(FPS),
      '-start_number',String(start),'-i',path.join(FRAMES,'%05d.svg'),
      '-frames:v',String(count),'-an','-c:v','libx264','-preset',FAST?'ultrafast':'veryfast',
      '-threads','2','-crf',FAST?'22':'19','-pix_fmt','yuv420p','-r',String(FPS),cf],{stdio:'inherit'});
    p.on('close',c=>c===0?resolve():reject(new Error('chunk '+ci+' failed')));
  })));
  const listFile = path.join(ROOT,'.chunks-v4.txt'), joined = path.join(ROOT,'.joined-v4.mp4');
  fs.writeFileSync(listFile, chunkFiles.filter(Boolean).map(f=>`file '${f}'`).join('\n')+'\n');
  let r = spawnSync('ffmpeg',['-y','-loglevel','error','-f','concat','-safe','0','-i',listFile,'-c','copy',joined],{stdio:'inherit'});
  if (r.status!==0) throw new Error('concat failed');

  /* audio: narration + ducked premix, loudnorm -14.5 LUFS two-pass */
  const SR=48000;
  const mix=(ln,ni,pi)=>`[${ni}:a]aresample=${SR},apad=whole_dur=${TOTAL.toFixed(3)},atrim=0:${TOTAL.toFixed(3)},asplit=2[narr][key];`+
    `[${pi}:a]aresample=${SR},atrim=0:${TOTAL.toFixed(3)}[pre];[pre][key]sidechaincompress=threshold=0.02:ratio=3:attack=15:release=280:makeup=1[ducked];`+
    `[narr][ducked]amix=inputs=2:weights=1 0.9:duration=first:normalize=0[mix];`+
    `[mix]acompressor=threshold=0.09:ratio=4:attack=3:release=120:makeup=2[bus];[bus]${ln},aresample=${SR}[a]`;
  r = spawnSync('ffmpeg',['-hide_banner','-i',NARR_PATH,'-i',premixPath,'-filter_complex',
    mix('loudnorm=I=-14.5:TP=-1.0:LRA=11:print_format=json',0,1),'-map','[a]','-f','null','-'],{encoding:'utf8'});
  let ln='loudnorm=I=-14.5:TP=-1.0:LRA=11';
  try { const m=JSON.parse(r.stderr.slice(r.stderr.lastIndexOf('{'),r.stderr.lastIndexOf('}')+1));
    ln=`loudnorm=I=-14.5:TP=-1.0:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=false`;
  } catch(e){ console.log('loudnorm measure parse fail, single pass'); }
  r = spawnSync('ffmpeg',['-y','-loglevel','error','-i',joined,'-i',NARR_PATH,'-i',premixPath,
    '-filter_complex',mix(ln,1,2),'-map','0:v','-map','[a]','-c:v','copy','-r',String(FPS),
    '-c:a','aac','-b:a','160k','-ar',String(SR),'-ac','2','-movflags','+faststart',OUT],{stdio:'inherit'});
  if (r.status!==0) throw new Error('final mux failed');
  console.log('FINAL', OUT, probe(OUT).toFixed(2),'s renderMs', Date.now()-t0);

  const qa = await qaVideo({ video: OUT, outDir: path.join(ROOT,'qa-v4') });
  console.log('QA', qa.verdict, qa.score, JSON.stringify(qa.checks));
  if (qa.verdict !== 'PASS') process.exitCode = 3;
})().catch(e=>{ console.error(e); process.exit(1); });
