#!/usr/bin/env node
/* Ani at Aral JS animation v4 — ENGINE only (pure Node, no npm).
   720x1280 SVG string builders. Original Mang Lando (blue jersey 7,
   orange cap, towel) / Mang Pilo (green shirt, salakot, mustache).
   Subtitles V2: sky pill y184-258, font <=24 (highlight <=26),
   chunks <=4 words, opacity 0.22, text-width only, max width 480.
   Vote OO/HINDI is shown before payoff (scene order is the caller's).
   Ending text is exact: "Ani at Aral." / "Bawat butil, may aral."
   All builders return SVG fragments (strings), never a full document,
   except sceneTemplate which returns full scene inner markup. */
'use strict';

const W = 720, H = 1280, FPS = 24, INK = '#191919';

const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? +v : a));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => (b === a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a), 0, 1));
const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* round to 2dp so transforms never carry float noise / NaN */
const n = v => Math.round((Number.isFinite(+v) ? +v : 0) * 100) / 100;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const F = (x, y, size, txt, fill = '#fff', anchor = 'middle', weight = 'bold', stroke = INK, sw = 2) =>
  `<text x="${n(x)}" y="${n(y)}" font-family="DejaVu Sans" font-size="${n(size)}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}" stroke="${stroke}" stroke-width="${n(sw)}" paint-order="stroke" stroke-linejoin="round">${esc(txt)}</text>`;

/* ------------------------------------------------------------------ face
   face(cx,cy,r,expr,t,who,talkAmp=0)
   expr: shock grin laugh wink annoyed grimace worried sad talk proud
   Mouth visemes driven by talkAmp 0..1: closed / small / wide / round,
   with a rhythm fallback when expr==='talk' and no amp is supplied.   */
function mouthShape(cx, cy, r, expr, t, amp) {
  const my = cy + r * 0.40;
  const talking = amp > 0.02 || expr === 'talk';
  if (talking && expr !== 'laugh' && expr !== 'shock') {
    /* rhythm fallback: syllable-ish pulse when amp not supplied */
    const a = amp > 0.02 ? clamp(amp, 0, 1)
      : 0.25 + 0.75 * Math.abs(Math.sin(t * 9.5)) * (0.6 + 0.4 * Math.sin(t * 2.3));
    const cyc = Math.floor(t * 7) % 4;              /* viseme cycling */
    if (a < 0.14) /* closed */
      return `<path d="M${n(cx - r * 0.20)} ${n(my)} Q ${n(cx)} ${n(my + r * 0.06)} ${n(cx + r * 0.20)} ${n(my)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
    if (cyc === 3 && a > 0.45) /* round "o/u" */
      return `<ellipse cx="${n(cx)}" cy="${n(my)}" rx="${n(r * (0.11 + a * 0.05))}" ry="${n(r * (0.13 + a * 0.13))}" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/><ellipse cx="${n(cx)}" cy="${n(my + r * 0.07)}" rx="${n(r * 0.07)}" ry="${n(r * 0.05)}" fill="#e57373"/>`;
    if (a > 0.62) /* wide open */
      return `<path d="M${n(cx - r * 0.30)} ${n(my - r * 0.08)} Q ${n(cx)} ${n(my + r * (0.28 + a * 0.30))} ${n(cx + r * 0.30)} ${n(my - r * 0.08)} Q ${n(cx)} ${n(my + r * 0.10)} ${n(cx - r * 0.30)} ${n(my - r * 0.08)} Z" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/><path d="M${n(cx - r * 0.22)} ${n(my - r * 0.05)} Q ${n(cx)} ${n(my + r * 0.05)} ${n(cx + r * 0.22)} ${n(my - r * 0.05)} L${n(cx + r * 0.18)} ${n(my + r * 0.06)} Q ${n(cx)} ${n(my + r * 0.13)} ${n(cx - r * 0.18)} ${n(my + r * 0.06)} Z" fill="#fff"/>`;
    /* small */
    return `<ellipse cx="${n(cx)}" cy="${n(my)}" rx="${n(r * 0.20)}" ry="${n(r * (0.05 + a * 0.14))}" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/>`;
  }
  switch (expr) {
    case 'shock':
      return `<ellipse cx="${n(cx)}" cy="${n(cy + r * 0.42)}" rx="${n(r * 0.16)}" ry="${n(r * 0.23)}" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/>`;
    case 'laugh': {
      const open = r * (0.30 + Math.sin(t * 10) * 0.05);
      return `<path d="M${n(cx - r * 0.36)} ${n(cy + r * 0.28)} Q ${n(cx)} ${n(cy + r * 0.28 + open * 1.8)} ${n(cx + r * 0.36)} ${n(cy + r * 0.28)} Q ${n(cx)} ${n(cy + r * 0.46)} ${n(cx - r * 0.36)} ${n(cy + r * 0.28)} Z" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/><ellipse cx="${n(cx)}" cy="${n(cy + r * 0.55)}" rx="${n(r * 0.16)}" ry="${n(r * 0.08)}" fill="#e57373"/>`;
    }
    case 'grin': case 'proud': {
      const wdt = expr === 'proud' ? 0.30 : 0.34, lift = expr === 'proud' ? 0.10 : 0.16;
      return `<path d="M${n(cx - r * wdt)} ${n(cy + r * 0.34)} Q ${n(cx)} ${n(cy + r * (0.34 + lift * 2))} ${n(cx + r * wdt)} ${n(cy + r * 0.34)} Q ${n(cx)} ${n(cy + r * 0.48)} ${n(cx - r * wdt)} ${n(cy + r * 0.34)} Z" fill="#7a2e1d" stroke="${INK}" stroke-width="4"/><path d="M${n(cx - r * wdt * 0.82)} ${n(cy + r * 0.36)} Q ${n(cx)} ${n(cy + r * 0.50)} ${n(cx + r * wdt * 0.82)} ${n(cy + r * 0.36)} L${n(cx + r * wdt * 0.7)} ${n(cy + r * 0.46)} Q ${n(cx)} ${n(cy + r * 0.56)} ${n(cx - r * wdt * 0.7)} ${n(cy + r * 0.46)} Z" fill="#fff"/>`;
    }
    case 'wink':
      return `<path d="M${n(cx - r * 0.26)} ${n(my)} Q ${n(cx + r * 0.05)} ${n(my + r * 0.20)} ${n(cx + r * 0.32)} ${n(my - r * 0.10)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
    case 'annoyed':
      return `<path d="M${n(cx - r * 0.24)} ${n(my + r * 0.04)} Q ${n(cx)} ${n(my - r * 0.06)} ${n(cx + r * 0.24)} ${n(my + r * 0.04)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
    case 'grimace': { /* teeth clenched, wavy */
      let teeth = '';
      for (let i = -2; i <= 2; i++) teeth += `<line x1="${n(cx + i * r * 0.13)}" y1="${n(my - r * 0.09)}" x2="${n(cx + i * r * 0.13)}" y2="${n(my + r * 0.09)}" stroke="${INK}" stroke-width="3"/>`;
      return `<rect x="${n(cx - r * 0.32)}" y="${n(my - r * 0.10)}" width="${n(r * 0.64)}" height="${n(r * 0.20)}" rx="${n(r * 0.08)}" fill="#fff" stroke="${INK}" stroke-width="4"/>${teeth}<line x1="${n(cx - r * 0.32)}" y1="${n(my)}" x2="${n(cx + r * 0.32)}" y2="${n(my)}" stroke="${INK}" stroke-width="3"/>`;
    }
    case 'worried': {
      const wob = Math.sin(t * 14) * r * 0.02;
      return `<path d="M${n(cx - r * 0.26)} ${n(my + wob)} q ${n(r * 0.13)} ${n(-r * 0.12)} ${n(r * 0.26)} 0 q ${n(r * 0.13)} ${n(r * 0.12)} ${n(r * 0.26)} 0" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
    }
    case 'sad':
      return `<path d="M${n(cx - r * 0.26)} ${n(my + r * 0.14)} Q ${n(cx)} ${n(my - r * 0.12)} ${n(cx + r * 0.26)} ${n(my + r * 0.14)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
    default: /* gentle smile */
      return `<path d="M${n(cx - r * 0.28)} ${n(cy + r * 0.38)} Q ${n(cx)} ${n(cy + r * 0.60)} ${n(cx + r * 0.28)} ${n(cy + r * 0.38)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
  }
}

function face(cx, cy, r, expr, t, who, talkAmp = 0) {
  expr = expr || 'grin'; t = +t || 0;
  const amp = clamp(talkAmp || 0, 0, 1);
  const blinkPeriod = who === 'pilo' ? 3.4 : 2.7;
  const blink = ((t + (who === 'pilo' ? 1.3 : 0)) % blinkPeriod) < 0.12;
  const ex = r * 0.36, ey = cy - r * 0.08;
  const look = expr === 'annoyed' ? r * 0.05 : Math.sin(t * 0.9 + (who === 'pilo' ? 2 : 0)) * r * 0.035;
  let eyes = '', brows = '';
  const eyeDot = (dx, dy = 0, rr = 0.075) =>
    `<circle cx="${n(cx + dx + look)}" cy="${n(ey + dy)}" r="${n(r * rr)}" fill="${INK}"/><circle cx="${n(cx + dx + look + r * 0.025)}" cy="${n(ey + dy - r * 0.025)}" r="${n(r * 0.022)}" fill="#fff"/>`;
  const eyeArc = dx => `<path d="M${n(cx + dx - r * 0.15)} ${n(ey + r * 0.03)} q ${n(r * 0.15)} ${n(-r * 0.18)} ${n(r * 0.30)} 0" stroke="${INK}" stroke-width="${n(r * 0.075)}" fill="none" stroke-linecap="round"/>`;
  const eyeLine = dx => `<path d="M${n(cx + dx - r * 0.13)} ${n(ey)} h ${n(r * 0.26)}" stroke="${INK}" stroke-width="${n(r * 0.075)}" stroke-linecap="round"/>`;

  if (expr === 'shock') {
    eyes = [-ex, ex].map(dx =>
      `<circle cx="${n(cx + dx)}" cy="${n(ey)}" r="${n(r * 0.17)}" fill="#fff" stroke="${INK}" stroke-width="4"/>` +
      `<circle cx="${n(cx + dx)}" cy="${n(ey)}" r="${n(r * 0.06)}" fill="${INK}"/>`).join('');
    brows = `<path d="M${n(cx - ex - r * 0.16)} ${n(ey - r * 0.34)} q ${n(r * 0.16)} ${n(-r * 0.10)} ${n(r * 0.32)} 0 M${n(cx + ex - r * 0.16)} ${n(ey - r * 0.34)} q ${n(r * 0.16)} ${n(-r * 0.10)} ${n(r * 0.32)} 0" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
  } else if (expr === 'grin' || expr === 'laugh') {
    eyes = eyeArc(-ex) + eyeArc(ex);
  } else if (expr === 'wink') {
    eyes = eyeDot(-ex) + eyeLine(ex);
    brows = `<path d="M${n(cx - ex - r * 0.15)} ${n(ey - r * 0.30)} q ${n(r * 0.15)} ${n(-r * 0.08)} ${n(r * 0.30)} 0" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
  } else if (expr === 'annoyed') {
    eyes = blink ? eyeLine(-ex) + eyeLine(ex) : eyeDot(-ex, r * 0.03, 0.065) + eyeDot(ex, r * 0.03, 0.065);
    brows = `<path d="M${n(cx - ex - r * 0.17)} ${n(ey - r * 0.34)} l ${n(r * 0.32)} ${n(r * 0.14)} M${n(cx + ex + r * 0.17)} ${n(ey - r * 0.34)} l ${n(-r * 0.32)} ${n(r * 0.14)}" stroke="${INK}" stroke-width="${n(r * 0.08)}" stroke-linecap="round"/>`;
  } else if (expr === 'grimace') {
    eyes = `<path d="M${n(cx - ex - r * 0.14)} ${n(ey - r * 0.06)} l ${n(r * 0.28)} ${n(r * 0.12)} M${n(cx - ex - r * 0.14)} ${n(ey + r * 0.06)} l ${n(r * 0.28)} ${n(-r * 0.12)} M${n(cx + ex - r * 0.14)} ${n(ey - r * 0.06)} l ${n(r * 0.28)} ${n(r * 0.12)} M${n(cx + ex - r * 0.14)} ${n(ey + r * 0.06)} l ${n(r * 0.28)} ${n(-r * 0.12)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" stroke-linecap="round"/>`;
    brows = `<path d="M${n(cx - ex - r * 0.16)} ${n(ey - r * 0.30)} l ${n(r * 0.30)} ${n(r * 0.10)} M${n(cx + ex + r * 0.16)} ${n(ey - r * 0.30)} l ${n(-r * 0.30)} ${n(r * 0.10)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" stroke-linecap="round"/>`;
  } else if (expr === 'worried' || expr === 'sad') {
    eyes = blink ? eyeLine(-ex) + eyeLine(ex) : eyeDot(-ex, r * 0.02) + eyeDot(ex, r * 0.02);
    brows = `<path d="M${n(cx - ex - r * 0.16)} ${n(ey - r * 0.26)} l ${n(r * 0.30)} ${n(-r * 0.14)} M${n(cx + ex + r * 0.16)} ${n(ey - r * 0.26)} l ${n(-r * 0.30)} ${n(-r * 0.14)}" stroke="${INK}" stroke-width="${n(r * 0.07)}" stroke-linecap="round"/>`;
  } else if (expr === 'proud') {
    eyes = blink ? eyeLine(-ex) + eyeLine(ex) : eyeDot(-ex, -r * 0.02) + eyeDot(ex, -r * 0.02);
    brows = `<path d="M${n(cx - ex - r * 0.15)} ${n(ey - r * 0.32)} q ${n(r * 0.15)} ${n(-r * 0.09)} ${n(r * 0.30)} 0 M${n(cx + ex - r * 0.15)} ${n(ey - r * 0.32)} q ${n(r * 0.15)} ${n(-r * 0.09)} ${n(r * 0.30)} 0" stroke="${INK}" stroke-width="${n(r * 0.07)}" fill="none" stroke-linecap="round"/>`;
  } else { /* talk + default */
    eyes = blink ? eyeLine(-ex) + eyeLine(ex) : eyeDot(-ex) + eyeDot(ex);
  }
  const nose = `<path d="M${n(cx + r * 0.02)} ${n(cy + r * 0.10)} q ${n(r * 0.09)} ${n(r * 0.08)} ${n(-r * 0.02)} ${n(r * 0.14)}" stroke="#c98a4b" stroke-width="${n(r * 0.05)}" fill="none" stroke-linecap="round"/>`;
  const cheeks = (expr === 'grin' || expr === 'laugh' || expr === 'proud' || expr === 'wink')
    ? `<ellipse cx="${n(cx - r * 0.58)}" cy="${n(cy + r * 0.30)}" rx="${n(r * 0.16)}" ry="${n(r * 0.10)}" fill="#f4a261" opacity="0.55"/><ellipse cx="${n(cx + r * 0.58)}" cy="${n(cy + r * 0.30)}" rx="${n(r * 0.16)}" ry="${n(r * 0.10)}" fill="#f4a261" opacity="0.55"/>` : '';
  const tear = expr === 'sad'
    ? `<path d="M${n(cx - ex)} ${n(ey + r * 0.16 + ((t * 60) % (r * 0.5)))} q ${n(r * 0.07)} ${n(r * 0.12)} 0 ${n(r * 0.18)} q ${n(-r * 0.07)} ${n(-r * 0.06)} 0 ${n(-r * 0.18)}" fill="#4fc3f7"/>` : '';
  const stache = who === 'pilo'
    ? `<path d="M${n(cx - r * 0.36)} ${n(cy + r * 0.23)} Q ${n(cx)} ${n(cy + r * 0.38)} ${n(cx + r * 0.36)} ${n(cy + r * 0.23)} Q ${n(cx)} ${n(cy + r * 0.16)} ${n(cx - r * 0.36)} ${n(cy + r * 0.23)} Z" fill="#333"/>` : '';
  /* mustache sits above mouth; mouth drawn after so visemes stay visible */
  return cheeks + brows + eyes + nose + stache + mouthShape(cx, cy, r, expr, t, amp) + tear;
}

/* ------------------------------------------------------------- character
   character(who,x,y,s,expr,t,pose,talkAmp=0) — (x,y) = feet centre.
   poses: down raise point scoop shrug wave hold cut cast dig write
   Blink, head tilt, squash bob, arm secondary motion included.       */
function character(who, x, y, s, expr, t, pose = 'down', talkAmp = 0) {
  who = who === 'pilo' ? 'pilo' : 'lando';
  s = s || 1; t = +t || 0; expr = expr || 'grin'; pose = pose || 'down';
  const ph = who === 'lando' ? 0 : 1.7;
  const excited = (expr === 'laugh' || expr === 'shock' || pose === 'raise');
  const bobAmp = excited ? 9 : 5;
  const bob = Math.sin(t * 3.2 + ph) * bobAmp * s;
  const squash = 1 + Math.sin(t * 3.2 + ph + 0.6) * 0.022;      /* squash & stretch */
  const lean = Math.sin(t * 1.6 + ph) * 3 * s;
  const headTilt = (expr === 'proud' ? -4 : expr === 'sad' ? 5 : expr === 'wink' ? -6 : 0)
    + Math.sin(t * 2.1 + ph) * 3.2;
  const headR = 82 * s, headY = y - 330 * s + bob, headX = x + lean;
  const bodyTop = y - 255 * s + bob * 0.7;
  const skin = '#f2c184', shirt = who === 'lando' ? '#1565c0' : '#43a047';
  const shL = [x - 72 * s, bodyTop + 28 * s], shR = [x + 72 * s, bodyTop + 28 * s];
  const sway = Math.sin(t * 3.2 + ph + 1.1) * 7 * s;            /* arm secondary */
  const wave = Math.sin(t * 7 + ph) * 26 * s;
  const arm = (a, b, bend = 0) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + bend;
    return `<path d="M${n(a[0])} ${n(a[1])} Q ${n(mx)} ${n(my)} ${n(b[0])} ${n(b[1])}" stroke="${skin}" stroke-width="${n(26 * s)}" fill="none" stroke-linecap="round"/>` +
      `<circle cx="${n(b[0])}" cy="${n(b[1])}" r="${n(17 * s)}" fill="${skin}" stroke="${INK}" stroke-width="4"/>`;
  };
  let arms = '', handR = null, handL = null;
  const downL = [x - 105 * s + sway, bodyTop + 125 * s], downR = [x + 105 * s - sway, bodyTop + 125 * s];
  switch (pose) {
    case 'raise':
      handL = [x - 150 * s, bodyTop - 95 * s + wave * 0.5]; handR = [x + 150 * s, bodyTop - 95 * s - wave * 0.5];
      arms = arm(shL, handL, -14 * s) + arm(shR, handR, -14 * s); break;
    case 'point':
      handL = downL; handR = [x + 188 * s, bodyTop - 12 * s + Math.sin(t * 5 + ph) * 6 * s];
      arms = arm(shL, handL, 12 * s) + arm(shR, handR, -8 * s); break;
    case 'scoop': {
      const sc = Math.sin(t * 5 + ph);
      handL = [x - 118 * s, bodyTop + 100 * s + sc * 8 * s];
      handR = [x + 165 * s, bodyTop + 55 * s + sc * 16 * s];
      arms = arm(shL, handL, 18 * s) + arm(shR, handR, 22 * s); break;
    }
    case 'shrug': {
      const up = Math.sin(t * 4.4 + ph) * 8 * s;
      handL = [x - 152 * s, bodyTop + 22 * s + up]; handR = [x + 152 * s, bodyTop + 22 * s - up];
      arms = arm(shL, handL, 20 * s) + arm(shR, handR, 20 * s); break;
    }
    case 'wave':
      handL = downL; handR = [x + 148 * s + wave, bodyTop - 92 * s];
      arms = arm(shL, handL, 12 * s) + arm(shR, handR, -16 * s); break;
    case 'hold': { /* both hands forward, holding something at chest */
      const lift = Math.sin(t * 3.2 + ph) * 5 * s;
      handL = [x - 58 * s, bodyTop + 92 * s + lift]; handR = [x + 58 * s, bodyTop + 92 * s + lift];
      arms = arm(shL, handL, 26 * s) + arm(shR, handR, 26 * s); break;
    }
    case 'cut': { /* right hand saws back and forth, left steadies */
      const saw = Math.sin(t * 11 + ph) * 34 * s;
      handL = [x + 92 * s, bodyTop + 70 * s];
      handR = [x + 168 * s + saw, bodyTop + 38 * s + Math.abs(Math.sin(t * 11 + ph)) * 8 * s];
      arms = arm(shL, handL, 30 * s) + arm(shR, handR, 10 * s); break;
    }
    case 'cast': { /* fishing cast: arm swings up then forward */
      const cyc = (t * 0.55 + ph * 0.1) % 1, ang = lerp(-2.4, -0.5, ease(seg(cyc, 0.15, 0.45))) + (cyc > 0.45 ? Math.sin(t * 6) * 0.05 : 0);
      handR = [shR[0] + Math.cos(ang) * 150 * s, shR[1] + Math.sin(ang) * 150 * s];
      handL = [x - 60 * s, bodyTop + 95 * s];
      arms = arm(shL, handL, 24 * s) + arm(shR, handR, -10 * s); break;
    }
    case 'dig': { /* both hands drive down-up together */
      const d = Math.sin(t * 4.6 + ph);
      handL = [x - 70 * s + d * 18 * s, bodyTop + 105 * s + Math.max(0, d) * 42 * s];
      handR = [x + 105 * s + d * 18 * s, bodyTop + 70 * s + Math.max(0, d) * 42 * s];
      arms = arm(shL, handL, 20 * s) + arm(shR, handR, 16 * s); break;
    }
    case 'write': { /* left holds book, right scribbles */
      handL = [x - 52 * s, bodyTop + 98 * s];
      handR = [x + 66 * s + Math.sin(t * 13 + ph) * 16 * s, bodyTop + 88 * s + Math.cos(t * 17 + ph) * 7 * s];
      arms = arm(shL, handL, 26 * s) + arm(shR, handR, 22 * s); break;
    }
    default: /* down */
      handL = downL; handR = downR;
      arms = arm(shL, handL, 14 * s) + arm(shR, handR, 14 * s);
  }
  const step = Math.sin(t * 3.2 + ph) * 4 * s;
  const legs = `<path d="M${n(x - 34 * s)} ${n(y - 95 * s)} L${n(x - 54 * s + step)} ${n(y)} M${n(x + 34 * s)} ${n(y - 95 * s)} L${n(x + 54 * s - step)} ${n(y)}" stroke="${INK}" stroke-width="${n(17 * s)}" stroke-linecap="round"/>` +
    `<ellipse cx="${n(x - 58 * s + step)}" cy="${n(y + 2 * s)}" rx="${n(24 * s)}" ry="${n(9 * s)}" fill="#37474f"/><ellipse cx="${n(x + 58 * s - step)}" cy="${n(y + 2 * s)}" rx="${n(24 * s)}" ry="${n(9 * s)}" fill="#37474f"/>`;
  const body = `<g transform="translate(${n(x)} ${n(y - 88 * s)}) scale(1 ${n(squash)}) translate(${n(-x)} ${n(-(y - 88 * s))})">` +
    `<path d="M${n(x - 82 * s)} ${n(y - 88 * s)} Q ${n(x - 92 * s)} ${n(bodyTop)} ${n(x)} ${n(bodyTop - 8 * s)} Q ${n(x + 92 * s)} ${n(bodyTop)} ${n(x + 82 * s)} ${n(y - 88 * s)} Z" fill="${shirt}" stroke="${INK}" stroke-width="6"/></g>`;
  const jersey = who === 'lando' ? F(x, bodyTop + 112 * s, 86 * s, '7', '#ffffff') : '';
  const towelSway = Math.sin(t * 3.2 + ph + 0.8) * 5 * s;
  const towel = who === 'lando'
    ? `<path d="M${n(x - 84 * s)} ${n(bodyTop + 18 * s)} l ${n(34 * s)} ${n(-6 * s)} l ${n(8 * s + towelSway)} ${n(95 * s)} l ${n(-36 * s)} ${n(4 * s)} Z" fill="#fff8e1" stroke="${INK}" stroke-width="4"/>` : '';
  const ears = `<circle cx="${n(headX - headR)}" cy="${n(headY + 6 * s)}" r="${n(16 * s)}" fill="${skin}" stroke="${INK}" stroke-width="4"/><circle cx="${n(headX + headR)}" cy="${n(headY + 6 * s)}" r="${n(16 * s)}" fill="${skin}" stroke="${INK}" stroke-width="4"/>`;
  const head = `<circle cx="${n(headX)}" cy="${n(headY)}" r="${n(headR)}" fill="${skin}" stroke="${INK}" stroke-width="6"/>`;
  const hat = who === 'lando'
    ? `<path d="M${n(headX - headR)} ${n(headY - 28 * s)} A ${n(headR)} ${n(headR)} 0 0 1 ${n(headX + headR)} ${n(headY - 28 * s)} Z" fill="#fb8c00" stroke="${INK}" stroke-width="6"/>` +
      `<ellipse cx="${n(headX + headR * 0.95)}" cy="${n(headY - 24 * s)}" rx="${n(52 * s)}" ry="${n(13 * s)}" fill="#ef6c00" stroke="${INK}" stroke-width="5"/>` +
      `<circle cx="${n(headX)}" cy="${n(headY - headR - 2 * s)}" r="${n(11 * s)}" fill="#ef6c00" stroke="${INK}" stroke-width="4"/>`
    : `<path d="M${n(headX - 150 * s)} ${n(headY - 42 * s)} L${n(headX)} ${n(headY - 150 * s)} L${n(headX + 150 * s)} ${n(headY - 42 * s)} Q ${n(headX)} ${n(headY - 8 * s)} ${n(headX - 150 * s)} ${n(headY - 42 * s)} Z" fill="#d9b96a" stroke="${INK}" stroke-width="6"/>` +
      `<path d="M${n(headX - 104 * s)} ${n(headY - 74 * s)} Q ${n(headX)} ${n(headY - 46 * s)} ${n(headX + 104 * s)} ${n(headY - 74 * s)} M${n(headX - 58 * s)} ${n(headY - 108 * s)} Q ${n(headX)} ${n(headY - 88 * s)} ${n(headX + 58 * s)} ${n(headY - 108 * s)}" stroke="#b89b4a" stroke-width="${n(5 * s)}" fill="none"/>`;
  const headGroup = `<g transform="rotate(${n(headTilt)} ${n(headX)} ${n(headY + headR * 0.7)})">${ears}${head}${face(headX, headY, headR, expr, t, who, talkAmp)}${hat}</g>`;
  return legs + arms + body + jersey + towel + headGroup;
}

/* --------------------------------------------------------------- camMove
   camMove(name,k) -> opening <g transform="..."> (caller closes </g>).
   k = scene progress 0..1, eased. Always moving except 'static'.
   Safe margins: scale >= 1.03 and pan limited so frame edges stay
   covered (backgrounds are drawn oversized to -400..1120).          */
const phaseSnap = k => {
  const kk = clamp(k == null ? 0 : k, 0, 1);
  return kk < 0.28 ? lerp(1.04, 1.30, ease(seg(kk, 0, 0.28)))
    : lerp(1.30, 1.20, ease(seg(kk, 0.28, 1)));
};
const CAM_MOVES = ['pushIn','pullOut','panLeft','panRight','tiltUp','tiltDown',
  'orbit','orbitSway','arc180','handheld','snapZoom','dollyZoom','whipPan',
  'craneUp','craneDown','tracking','dutchRoll','impactShake','breathing'];
function camMove(name, k) {
  const e = ease(clamp(k == null ? 0 : k, 0, 1));
  let sc = 1.06, px = 0, py = 0, rot = 0;
  switch (name) {
    case 'pushIn': sc = lerp(1.03, 1.20, e); py = lerp(6, -14, e); break;
    case 'pullOut': sc = lerp(1.20, 1.03, e); py = lerp(-14, 6, e); break;
    case 'panLeft': sc = 1.12; px = lerp(38, -38, e); break;
    case 'panRight': sc = 1.12; px = lerp(-38, 38, e); break;
    case 'tiltUp': sc = 1.12; py = lerp(30, -30, e); break;
    case 'tiltDown': sc = 1.12; py = lerp(-30, 30, e); break;
    case 'orbit': /* paikot na camera (owner order 2026-12-18 "Add it"):
       2D orbit arc — camera sweeps left->right around the subject,
       scale breathes in at mid-arc, slight roll. Use for payoff /
       hero reveal / pond scenes; per-scene via opts.cam='orbit'. */
      sc = 1.10 + Math.sin(e * Math.PI) * 0.08;
      px = lerp(-34, 34, e); py = -Math.sin(e * Math.PI) * 18 + 6;
      rot = lerp(-1.8, 1.8, e); break;
    case 'orbitSway': /* gentle full-loop sway, subtler than orbit */
      sc = lerp(1.08, 1.14, e);
      px = Math.sin(e * Math.PI * 2) * 26; py = Math.cos(e * Math.PI * 2) * 12 - 6;
      rot = Math.sin(e * Math.PI * 2) * 1.1; break;
    case 'handheld': {
      const kk = clamp(k == null ? 0 : k, 0, 1);
      sc = lerp(1.07, 1.13, e);
      px = Math.sin(kk * 31) * 7 + Math.sin(kk * 57) * 4;
      py = Math.cos(kk * 27) * 6 + Math.sin(kk * 43) * 3;
      rot = Math.sin(kk * 23) * 0.45; break;
    }
    case 'snapZoom': /* mabilisang zoom sa hook/reveal, tapos settle */
      sc = phaseSnap(k); py = lerp(4, -18, ease(clamp(k == null ? 0 : k, 0, 1))); break;
    case 'dollyZoom': /* simulated: subject lumalaki, frame humihigpit */
      sc = lerp(1.04, 1.28, e); rot = lerp(0, -1.2, e); py = lerp(10, -22, e); break;
    case 'whipPan': { /* mabilis na lipat ng tingin, may overshoot settle */
      const kk = clamp(k == null ? 0 : k, 0, 1);
      sc = 1.14; px = lerp(-52, 44, ease(seg(kk, 0, 0.72))) + Math.sin(seg(kk, 0.72, 1) * Math.PI) * 8;
      rot = Math.sin(kk * Math.PI) * 1.4; break; }
    case 'craneUp': sc = lerp(1.16, 1.05, e); py = lerp(42, -38, e); break;
    case 'craneDown': sc = lerp(1.05, 1.16, e); py = lerp(-38, 42, e); break;
    case 'tracking': /* sumusunod sa galaw, steady pan + breathing zoom */
      sc = 1.11 + Math.sin(e * Math.PI * 2) * 0.025; px = lerp(-42, 42, e); py = Math.sin(e * Math.PI * 3) * 7; break;
    case 'arc180': /* mas malawak na simulated orbit arc, hindi tunay 3D */
      sc = 1.08 + Math.sin(e * Math.PI) * 0.12; px = lerp(-48, 48, e);
      py = -Math.sin(e * Math.PI) * 30 + 8; rot = lerp(-2.8, 2.8, e); break;
    case 'dutchRoll': sc = 1.12; rot = lerp(-3.2, 3.2, e); px = lerp(18, -18, e); break;
    case 'impactShake': { /* maikling shake sa bagsak/reveal, humihina */
      const kk = clamp(k == null ? 0 : k, 0, 1), damp = Math.max(0, 1 - kk * 2.6);
      sc = 1.13; px = Math.sin(kk * 95) * 11 * damp; py = Math.cos(kk * 83) * 8 * damp;
      rot = Math.sin(kk * 71) * 1.1 * damp; break; }
    case 'breathing': sc = 1.08 + Math.sin(e * Math.PI * 2) * 0.035; py = Math.sin(e * Math.PI * 2) * 6; break;
    case 'static': sc = 1.04; break;
    default: sc = lerp(1.03, 1.16, e); px = lerp(24, -24, e); /* gentle push+pan */
  }
  return `<g transform="translate(${n(360 + px)} ${n(640 + py)}) rotate(${n(rot)}) scale(${n(sc)}) translate(-360 -640)">`;
}

/* -------------------------------------------------------------- voteCard
   Moving OO (green) / HINDI (red) pills pulsing alternately, question
   sign above, comment prompt below. Right/centre, clear of the
   subtitle pill (y184-258): question sign starts at y348.            */
function voteCard(t, opts = {}) {
  t = +t || 0;
  const oo = opts.oo || 'OO', hindi = opts.hindi || 'HINDI';
  const question = opts.question || 'Tama ba ito?';
  const cx = opts.x != null ? opts.x : 460;
  const bob = Math.sin(t * 2.6) * 7;
  const pOO = 1 + Math.max(0, Math.sin(t * 4.6)) * 0.10;
  const pHI = 1 + Math.max(0, -Math.sin(t * 4.6)) * 0.10;
  /* question sign, wrapped to <=2 balanced lines, auto-shrunk */
  const words = String(question).split(/\s+/).filter(Boolean);
  let qLines = [words.join(' ')];
  if (words.length > 2) {
    let best = null;
    for (let sp = 1; sp < words.length; sp++) {
      const A = words.slice(0, sp).join(' '), B = words.slice(sp).join(' ');
      const m = Math.max(A.length, B.length);
      if (!best || m < best.m) best = { m, A, B };
    }
    if (best && best.m < qLines[0].length) qLines = [best.A, best.B];
  }
  const qSize = Math.max(24, Math.min(38, Math.floor(330 / (Math.max(...qLines.map(l => l.length)) * 0.62))));
  const signH = qLines.length > 1 ? 118 : 82;
  const signY = 348 + bob * 0.5; /* below subtitle pill (ends 258), stays >280 after cam scale */
  let sign = `<g transform="rotate(${n(Math.sin(t * 2.2) * 1.6)} ${n(cx)} ${n(signY + signH / 2)})">` +
    `<rect x="${n(cx - 185)}" y="${n(signY)}" width="370" height="${signH}" rx="20" fill="#ffffff" opacity="0.97" stroke="${INK}" stroke-width="6"/>` +
    `<circle cx="${n(cx - 185)}" cy="${n(signY)}" r="10" fill="#ffd54f" stroke="${INK}" stroke-width="4"/>` +
    `<circle cx="${n(cx + 185)}" cy="${n(signY)}" r="10" fill="#ffd54f" stroke="${INK}" stroke-width="4"/>`;
  qLines.forEach((l, i) => {
    sign += F(cx, signY + (qLines.length > 1 ? 48 + i * (qSize + 8) : signH / 2 + qSize * 0.36), qSize, l, '#6a1b9a');
  });
  sign += '</g>';
  const pill = (cy, label, col, dark, p, arrow) =>
    `<g transform="translate(${n(cx + Math.sin(t * 3 + cy) * 5)} ${n(cy + bob)}) scale(${n(p)})">` +
    `<rect x="-118" y="-50" width="236" height="100" rx="50" fill="${col}" stroke="#ffffff" stroke-width="8"/>` +
    `<rect x="-118" y="-50" width="236" height="100" rx="50" fill="none" stroke="${dark}" stroke-width="3"/>` +
    F(0, label.length > 3 ? 19 : 23, label.length > 3 ? 52 : 62, label) +
    `<path d="M${arrow} -64 l 16 20 l -32 0 Z" fill="#ffd54f" stroke="${INK}" stroke-width="4" transform="translate(0 ${n(Math.sin(t * 6 + cy) * 5)})"/></g>`;
  const promptY = 852 + Math.sin(t * 3.4) * 5;
  const prompt = `<g transform="rotate(${n(Math.sin(t * 2.8) * 1.4)} ${n(cx)} ${n(promptY)})">` +
    `<rect x="${n(cx - 150)}" y="${n(promptY - 38)}" width="300" height="72" rx="36" fill="#1b5e20" opacity="0.94" stroke="#ffd54f" stroke-width="5"/>` +
    F(cx, promptY + 11, 34, 'I-comment mo!', '#ffd54f') + '</g>';
  return sign + pill(578, oo, '#2e9e44', '#1b5e20', pOO, -70) +
    pill(718, hindi, '#d32f2f', '#8e1414', pHI, 70) + prompt;
}

/* ------------------------------------------------------------- subtitles
   makeChunks(WT) -> [[startIdx,endIdx], ...] inclusive, <=4 words,
   breaking early at clause punctuation (, . : ? !).
   subtitles(t,WT) -> V2 sky pill y184-258, font <=24, highlight <=26,
   balanced lines, auto-shrink, opacity 0.22, text-width only <=480. */
function makeChunks(WT) {
  const chunks = [];
  if (!Array.isArray(WT) || !WT.length) return chunks;
  let start = 0;
  for (let i = 0; i < WT.length; i++) {
    const clauseEnd = /[,.:?!]$/.test(String(WT[i] && WT[i].w || ''));
    if (clauseEnd || i - start >= 3 || i === WT.length - 1) { chunks.push([start, i]); start = i + 1; }
  }
  return chunks;
}
const cwOf = w => [...String(w)].reduce((a, c) =>
  a + (/[iljtf.,:;']/.test(c) ? 0.48 : /[mwMW]/.test(c) ? 1.15 : /[A-Z]/.test(c) ? 0.95 : 0.78), 0);
function subtitles(t, WT) {
  if (!Array.isArray(WT) || !WT.length) return '';
  t = +t || 0;
  const CHUNKS = makeChunks(WT);
  let idx = WT.findIndex(w => t >= w.a && t < w.b), ref = idx;
  if (ref < 0) ref = WT.reduce((acc, w, i) => (t >= w.a ? i : acc), 0);
  const chunk = CHUNKS.find(c => ref >= c[0] && ref <= c[1]) || CHUNKS[CHUNKS.length - 1];
  const ids = [];
  for (let i = chunk[0]; i <= chunk[1]; i++) ids.push(i);
  const lineW = line => line.reduce((a, i) => a + cwOf(WT[i].w), 0) + (line.length - 1) * 0.28;
  let lines = [ids];
  if (ids.length > 2) {
    let best = null;
    for (let sp = 1; sp < ids.length; sp++) {
      const A = ids.slice(0, sp), B = ids.slice(sp), m = Math.max(lineW(A), lineW(B));
      if (!best || m < best.m) best = { m, A, B };
    }
    if (best && best.m < lineW(ids)) lines = [best.A, best.B];
  }
  const maxEm = Math.max(...lines.map(lineW));
  const size = Math.max(17, Math.min(24, Math.floor(400 / Math.max(1, maxEm))));
  const pillW = Math.min(480, Math.max(...lines.map(l => lineW(l) * size)) + 28);
  const pillH = lines.length > 1 ? 74 : 46, pillY = 258 - pillH, pillX = 360 - pillW / 2;
  let s = `<rect x="${n(pillX)}" y="${pillY}" width="${n(pillW)}" height="${pillH}" rx="16" fill="#000000" opacity="0.22"/>`;
  lines.forEach((line, ln) => {
    const total = lineW(line) * size;
    let x = 360 - total / 2;
    const y = lines.length > 1 ? pillY + 32 + ln * 34 : pillY + 31;
    for (const i of line) {
      const cur = i === idx;
      s += `<text x="${n(x)}" y="${n(y)}" font-family="DejaVu Sans" font-size="${cur ? Math.min(26, size + 2) : size}" font-weight="bold" fill="${cur ? '#ffd54f' : '#ffffff'}" stroke="#000" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${esc(WT[i].w)}</text>`;
      x += (cwOf(WT[i].w) + 0.28) * size;
    }
  });
  return s;
}

/* ------------------------------------------------------------------- bg
   bg(kind,t,variant) kinds: field orchard pond riverbank greenhouse
   diagram nightPond. variant: 0 normal, 1 alt, 2 dark (or strings). */
let uid = 0;
function sky(top, bottom) {
  const id = 'sky' + (++uid);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
    `<rect x="-400" y="-200" width="1520" height="1680" fill="url(#${id})"/>`;
}
function clouds(t, dark = false) {
  let s = '';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 230 + t * 14) % 900) - 120, y = 300 + i * 42;
    s += `<g fill="${dark ? '#90a4ae' : '#ffffff'}" opacity="0.8"><ellipse cx="${n(x)}" cy="${n(y)}" rx="75" ry="26"/><ellipse cx="${n(x + 52)}" cy="${n(y + 8)}" rx="55" ry="20"/></g>`;
  }
  return s;
}
const mountains = (col = '#5b8c5a') =>
  `<path d="M-400 640 L-60 430 L140 580 L340 400 L540 570 L760 420 L1120 640 Z" fill="${col}" opacity="0.65"/>`;
function sun(t, x = 600, y = 360) {
  let rays = '';
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + t * 0.25;
    rays += `<line x1="${n(x + Math.cos(a) * 62)}" y1="${n(y + Math.sin(a) * 62)}" x2="${n(x + Math.cos(a) * 86)}" y2="${n(y + Math.sin(a) * 86)}" stroke="#fdd835" stroke-width="9" stroke-linecap="round"/>`;
  }
  return rays + `<circle cx="${x}" cy="${y}" r="52" fill="#fdd835" stroke="#f9a825" stroke-width="6"/>`;
}
function waterRows(t, y0, rows, col = '#b3e5fc', gap = 88) {
  let s = '';
  for (let i = 0; i < rows; i++) {
    const w = Math.sin(t * 2.6 + i * 1.3) * 16;
    s += `<path d="M-200 ${n(y0 + i * gap)} q 90 ${n(w)} 180 0 q 90 ${n(-w)} 180 0 q 90 ${n(w)} 180 0 q 90 ${n(-w)} 180 0 q 90 ${n(w)} 180 0 q 90 ${n(-w)} 180 0" stroke="${col}" stroke-width="7" fill="none" opacity="0.7" stroke-linecap="round"/>`;
  }
  return s;
}
/* moving foreground grass / reeds — never a still frame */
function fg(t, gold = false, reeds = false) {
  let s = '';
  for (let i = 0; i < 26; i++) {
    const x = -30 + i * 30, h = (reeds ? 150 : 105) + ((i * 53) % 115); /* tops >= ~1080: never crop legs/feet */
    const sw = Math.sin(t * 2.2 + i * 0.9) * 20;
    s += `<path d="M${x} 1300 Q ${n(x + sw * 0.4)} ${n(1300 - h * 0.6)} ${n(x + sw)} ${n(1300 - h)}" stroke="${gold ? '#c9971f' : '#2f7a24'}" stroke-width="12" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="${n(x + sw)}" cy="${n(1300 - h)}" rx="12" ry="27" fill="${gold ? '#f2c94c' : '#9ccc65'}" transform="rotate(${n(sw * 0.7)} ${n(x + sw)} ${n(1300 - h)})"/>`;
  }
  return s;
}
function bg(kind, t, variant = 0) {
  t = +t || 0;
  const dark = variant === 2 || variant === 'dark' || variant === 'night';
  const alt = variant === 1 || variant === 'alt';
  switch (kind) {
    case 'orchard': {
      let rows = '';
      for (let i = 0; i < 4; i++)
        rows += `<path d="M${-100 + i * 40} 1280 L${180 + i * 120} 660 L${240 + i * 120} 660 L${160 + i * 40} 1280 Z" fill="#57a639" opacity="0.55"/>`;
      return sky(dark ? '#546e7a' : '#90caf9', dark ? '#cfd8dc' : '#fff8e1') +
        (dark ? clouds(t, true) : sun(t) + clouds(t)) + mountains('#6a9a5b') +
        `<rect x="-400" y="640" width="1520" height="840" fill="${dark ? '#4e7a34' : '#66a83a'}"/>` + rows +
        props.tree(80, 880, 0.72, t) + props.tree(650, 880, 0.72, t + 2) +
        props.tree(150, 760, 0.48, t + 4) + props.tree(580, 760, 0.48, t + 1) + fg(t);
    }
    case 'pond':
      return sky(dark ? '#455a64' : '#90caf9', dark ? '#90a4ae' : '#fff8e1') +
        (dark ? clouds(t, true) : sun(t, 110, 350) + clouds(t)) + mountains('#6a9a7a') +
        `<rect x="-400" y="620" width="1520" height="860" fill="#57a639"/>` +
        `<ellipse cx="360" cy="980" rx="560" ry="330" fill="#1e88a8"/>` +
        `<ellipse cx="360" cy="960" rx="500" ry="285" fill="#29a3c4"/>` +
        waterRows(t, 800, 5) + fg(t, false, true);
    case 'nightPond': {
      let stars = '';
      const r = rng(7);
      for (let i = 0; i < 46; i++) {
        const sx = r() * 900 - 90, sy = 270 + r() * 330, tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
        stars += `<circle cx="${n(sx)}" cy="${n(sy)}" r="${n(2.5 + (i % 3))}" fill="#fff8e1" opacity="${n(tw)}"/>`;
      }
      let flies = '';
      for (let i = 0; i < 9; i++) {
        const fx = 90 + ((i * 83 + Math.sin(t * 0.7 + i * 2) * 60 + 720) % 560);
        const fy = 720 + Math.sin(t * 1.4 + i * 1.7) * 90 + (i % 3) * 70;
        flies += `<circle cx="${n(fx)}" cy="${n(fy)}" r="7" fill="#ffee58" opacity="${n(0.35 + 0.65 * Math.abs(Math.sin(t * 2.6 + i * 2.2)))}"/>`;
      }
      return sky('#1a2a4a', '#37474f') + stars +
        `<circle cx="600" cy="370" r="52" fill="#fff8e1"/><circle cx="578" cy="356" r="46" fill="#1a2a4a"/>` +
        mountains('#263238') +
        `<rect x="-400" y="620" width="1520" height="860" fill="#2e4a2a"/>` +
        `<ellipse cx="360" cy="980" rx="560" ry="330" fill="#14425e"/>` +
        `<ellipse cx="360" cy="960" rx="500" ry="285" fill="#1b5878"/>` +
        `<ellipse cx="${n(600 + Math.sin(t * 2) * 8)}" cy="880" rx="46" ry="14" fill="#fff8e1" opacity="0.35"/>` +
        waterRows(t, 820, 4, '#7fb8d4') + flies + fg(t, false, true);
    }
    case 'riverbank': {
      let rocks = '';
      for (let i = 0; i < 8; i++)
        rocks += `<ellipse cx="${n(-40 + i * 105 + (i % 2) * 30)}" cy="${n(1010 + (i % 3) * 70)}" rx="${n(46 + (i % 3) * 14)}" ry="${n(26 + (i % 2) * 10)}" fill="#90a4ae" stroke="#607d8b" stroke-width="4"/>`;
      return sky(dark ? '#546e7a' : '#90caf9', dark ? '#cfd8dc' : '#fff8e1') +
        (dark ? clouds(t, true) : sun(t) + clouds(t)) + mountains('#5b8c6a') +
        `<rect x="-400" y="600" width="1520" height="880" fill="#57a639"/>` +
        `<path d="M-400 780 Q 120 ${n(700 + Math.sin(t * 1.8) * 14)} 380 830 Q 640 960 1120 860 L1120 1480 L-400 1480 Z" fill="#1e88a8"/>` +
        `<path d="M-400 830 Q 160 760 400 880 Q 660 1000 1120 910" stroke="#b3e5fc" stroke-width="10" fill="none" opacity="0.8"/>` +
        waterRows(t, 930, 4) + rocks + props.tree(70, 800, 0.8, t) + props.tree(660, 790, 0.75, t + 3) + fg(t, false, true);
    }
    case 'greenhouse': {
      let ribs = '', beds = '';
      for (let i = 0; i < 6; i++) {
        const x = -60 + i * 168;
        ribs += `<path d="M${x} 1280 L${x} 620 Q ${x + 84} 380 ${x + 168} 620 L${x + 168} 1280" stroke="#78909c" stroke-width="10" fill="none" opacity="0.75"/>`;
      }
      for (let rI = 0; rI < 3; rI++) {
        const y = 900 + rI * 130;
        beds += `<rect x="-80" y="${y}" width="880" height="52" rx="14" fill="#5d4037"/>`;
        for (let i = 0; i < 7; i++) beds += props.seedling(30 + i * 110 + (rI % 2) * 40, y + 6, 0.42, t + i + rI * 2);
      }
      const drip = ((t * 130) % 260);
      return sky('#b3e5fc', '#e8f5e9') + sun(t, 360, 360) +
        `<rect x="-400" y="600" width="1520" height="880" fill="#a5c98a"/>` +
        `<path d="M-120 1280 L-120 640 Q 360 300 840 640 L840 1280 Z" fill="#e1f5fe" opacity="0.38"/>` +
        ribs + beds +
        `<circle cx="250" cy="${n(560 + drip)}" r="7" fill="#4fc3f7" opacity="0.85"/><circle cx="480" cy="${n(560 + ((drip + 130) % 260))}" r="7" fill="#4fc3f7" opacity="0.85"/>` +
        fg(t);
    }
    case 'diagram': {
      let grid = '';
      for (let x = -360; x <= 1080; x += 72) grid += `<line x1="${x}" y1="-100" x2="${x}" y2="1400" stroke="#cfd8dc" stroke-width="2"/>`;
      for (let y = 180; y <= 1400; y += 72) grid += `<line x1="-400" y1="${y}" x2="1120" y2="${y}" stroke="#cfd8dc" stroke-width="2"/>`;
      const dash = -((t * 60) % 36);
      return `<rect x="-400" y="-200" width="1520" height="1680" fill="#fffdf4"/>` + grid +
        `<rect x="56" y="300" width="608" height="800" rx="28" fill="#ffffff" opacity="0.72" stroke="#90a4ae" stroke-width="5" stroke-dasharray="18 14" stroke-dashoffset="${n(dash)}"/>` +
        `<circle cx="${n(120 + Math.sin(t * 2) * 8)}" cy="360" r="12" fill="#ef6c00"/><circle cx="${n(600 + Math.cos(t * 2) * 8)}" cy="360" r="12" fill="#2e9e44"/>`;
    }
    case 'field':
    default: {
      let rows = '';
      for (let i = 0; i < 7; i++)
        rows += `<path d="M-400 ${n(680 + i * 92)} Q 360 ${n(640 + i * 92)} 1120 ${n(680 + i * 92)}" stroke="${alt ? '#a9822a' : '#3f7d24'}" stroke-width="10" fill="none" opacity="0.5"/>`;
      let crops = '';
      for (let i = 0; i < 6; i++) crops += props.seedling(40 + i * 128, 1010 + (i % 2) * 60, 0.55, t + i * 1.7);
      return sky(dark ? '#546e7a' : '#90caf9', dark ? '#cfd8dc' : '#fff8e1') +
        (dark ? clouds(t, true) : sun(t) + clouds(t)) + mountains('#5b8c5a') +
        `<rect x="-400" y="620" width="1520" height="860" fill="${alt ? '#c9a83a' : dark ? '#4e7a34' : '#66a83a'}"/>` +
        rows + crops + fg(t, alt);
    }
  }
}

/* ----------------------------------------------------------------- props
   props.<name>(x,y,s,t,...) — (x,y) is the prop's ground/anchor point,
   s = scale, t = time. Extra args documented per prop.               */
const props = {
  tree(x, y, s, t, col = '#2e7d32') {
    const sw = Math.sin(t * 1.8 + x) * 6 * s;
    let fruit = '';
    for (let i = 0; i < 7; i++) {
      const fx = x + sw + Math.cos(i * 2.4) * 85 * s, fy = y - 300 * s + Math.sin(i * 1.9) * 70 * s;
      fruit += `<circle cx="${n(fx)}" cy="${n(fy)}" r="${n(15 * s)}" fill="#fb8c00" stroke="${INK}" stroke-width="${n(3.5 * s)}"/>`;
    }
    return `<path d="M${n(x)} ${n(y)} Q ${n(x + sw * 0.3)} ${n(y - 150 * s)} ${n(x + sw)} ${n(y - 260 * s)}" stroke="#6d4c41" stroke-width="${n(30 * s)}" fill="none" stroke-linecap="round"/>` +
      `<g fill="${col}" stroke="${INK}" stroke-width="${n(5 * s)}"><circle cx="${n(x + sw - 80 * s)}" cy="${n(y - 285 * s)}" r="${n(78 * s)}"/><circle cx="${n(x + sw + 80 * s)}" cy="${n(y - 285 * s)}" r="${n(78 * s)}"/><circle cx="${n(x + sw)}" cy="${n(y - 360 * s)}" r="${n(95 * s)}"/><circle cx="${n(x + sw - 35 * s)}" cy="${n(y - 245 * s)}" r="${n(70 * s)}"/><circle cx="${n(x + sw + 40 * s)}" cy="${n(y - 245 * s)}" r="${n(70 * s)}"/></g>` + fruit;
  },
  flower(x, y, s, t, col = '#ec407a') {
    const sw = Math.sin(t * 2.6 + x) * 9 * s;
    let petals = '';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const px = x + sw + Math.cos(a) * 34 * s, py = y + Math.sin(a) * 34 * s;
      petals += `<ellipse cx="${n(px)}" cy="${n(py)}" rx="${n(30 * s)}" ry="${n(19 * s)}" fill="${col}" stroke="${INK}" stroke-width="${n(4 * s)}" transform="rotate(${n(a * 57.3)} ${n(px)} ${n(py)})"/>`;
    }
    return `<path d="M${n(x)} ${n(y + 230 * s)} Q ${n(x + sw * 0.5)} ${n(y + 110 * s)} ${n(x + sw)} ${n(y)}" stroke="#2e7d32" stroke-width="${n(11 * s)}" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="${n(x + sw * 0.5 - 38 * s)}" cy="${n(y + 130 * s)}" rx="${n(42 * s)}" ry="${n(17 * s)}" fill="#43a047" stroke="${INK}" stroke-width="${n(4 * s)}" transform="rotate(-26 ${n(x - 38 * s)} ${n(y + 130 * s)})"/>` +
      petals + `<circle cx="${n(x + sw)}" cy="${n(y)}" r="${n(24 * s)}" fill="#fdd835" stroke="${INK}" stroke-width="${n(5 * s)}"/>`;
  },
  bee(x, y, s, t) {
    const flap = Math.sin(t * 30) * 0.6, bob = Math.sin(t * 4.2) * 13 * s, dx = Math.sin(t * 1.9) * 26 * s;
    return `<g transform="translate(${n(x + dx)} ${n(y + bob)}) scale(${n(s)})">` +
      `<ellipse cx="-18" cy="-58" rx="58" ry="24" fill="#e1f5fe" opacity="0.9" stroke="#4fc3f7" stroke-width="5" transform="rotate(${n(-28 - flap * 24)})"/>` +
      `<ellipse cx="30" cy="-60" rx="52" ry="21" fill="#e1f5fe" opacity="0.8" stroke="#4fc3f7" stroke-width="5" transform="rotate(${n(22 + flap * 24)})"/>` +
      `<ellipse cx="0" cy="0" rx="92" ry="64" fill="#fdd835" stroke="${INK}" stroke-width="7"/>` +
      `<path d="M-46 -56 Q -30 0 -46 56 M4 -64 Q 20 0 4 64 M52 -48 Q 64 0 52 48" stroke="#263238" stroke-width="22" fill="none"/>` +
      `<circle cx="88" cy="-14" r="34" fill="#fdd835" stroke="${INK}" stroke-width="6"/><circle cx="98" cy="-22" r="8" fill="${INK}"/>` +
      `<path d="M92 8 q 14 10 28 0" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
      `<path d="M-92 0 L-128 14 L-90 26 Z" fill="#263238"/><path d="M-30 58 l -18 34 M24 60 l 4 36" stroke="${INK}" stroke-width="8" stroke-linecap="round"/></g>`;
  },
  sparkles(x, y, s, t, count = 7) {
    /* also accepts legacy sparkles(t,cx,cy,n) via props callers using spec order only */
    let out = '';
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + t * 1.4;
      const r = (105 + Math.sin(t * 5 + i) * 15) * s;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.7;
      const sz = (11 + 5 * Math.abs(Math.sin(t * 4 + i * 1.6))) * s;
      out += `<path d="M${n(px)} ${n(py - sz)} L${n(px + sz * 0.33)} ${n(py - sz * 0.33)} L${n(px + sz)} ${n(py)} L${n(px + sz * 0.33)} ${n(py + sz * 0.33)} L${n(px)} ${n(py + sz)} L${n(px - sz * 0.33)} ${n(py + sz * 0.33)} L${n(px - sz)} ${n(py)} L${n(px - sz * 0.33)} ${n(py - sz * 0.33)} Z" fill="#ffd54f" stroke="#f9a825" stroke-width="2"/>`;
    }
    return out;
  },
  rain(x, y, s, t, count = 70) {
    const r = rng(99);
    let out = `<g stroke="#cfe8ff" stroke-width="${n(4 * s)}" stroke-linecap="round" opacity="0.8">`;
    for (let i = 0; i < count; i++) {
      const x0 = x + (r() - 0.5) * 900 * s, y0 = r() * 1400 * s;
      const yy = y + (((y0 + t * 950 * s) % (1400 * s)) - 60 * s);
      const xx = x0 - (yy - y) * 0.18;
      out += `<line x1="${n(xx)}" y1="${n(yy)}" x2="${n(xx - 16 * s)}" y2="${n(yy + 52 * s)}"/>`;
    }
    return out + '</g>';
  },
  signCard(x, y, s, t, label, sub = '', col = '#c62828') {
    /* legacy: signCard(x,y,width,label,sub,col) */
    if (typeof t === 'string') { col = sub || '#c62828'; sub = label || ''; label = t; t = 0; s = s / 520; }
    label = String(label || ''); sub = String(sub || '');
    if (520 * s > 640) s = 640 / 520; /* card never wider than x40..680 */
    const w = 520 * s, bob = Math.sin((+t || 0) * 2.4) * 5 * s;
    x = clamp(x, 40 + w / 2, 680 - w / 2);
    const fs = Math.max(18, Math.min(40 * s, Math.floor((w - 44 * s) / Math.max(1, label.length * 0.70))));
    const subFs = sub ? Math.max(15, Math.min(27 * s, Math.floor((w - 36 * s) / Math.max(1, sub.length * 0.55)))) : 0;
    const h = (sub ? 108 : 78) * s;
    return `<g transform="translate(0 ${n(bob)})"><rect x="${n(x - w / 2)}" y="${n(y - h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(16 * s)}" fill="#ffffff" opacity="0.97" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      F(x, y + (sub ? -6 * s : fs * 0.36), fs, label, col) +
      (sub ? F(x, y + 38 * s, subFs, sub, '#37474f') : '') + '</g>';
  },
  crossMark(x, y, s, t) {
    const p = 1 + Math.sin(t * 5) * 0.05;
    return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(p)})"><circle r="${n(105 * s)}" fill="#ffffff" fill-opacity="0.25" stroke="#d32f2f" stroke-width="${n(16 * s)}"/>` +
      `<line x1="${n(-72 * s)}" y1="${n(72 * s)}" x2="${n(72 * s)}" y2="${n(-72 * s)}" stroke="#d32f2f" stroke-width="${n(16 * s)}" stroke-linecap="round"/></g>`;
  },
  checkMark(x, y, s, t) {
    const p = 1 + Math.sin(t * 5) * 0.05;
    const draw = 0.75 + 0.25 * Math.sin(t * 3);
    return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(p)})"><circle r="${n(105 * s)}" fill="#ffffff" fill-opacity="0.25" stroke="#2e9e44" stroke-width="${n(16 * s)}"/>` +
      `<path d="M${n(-58 * s)} ${n(2 * s)} L${n(-16 * s)} ${n(46 * s)} L${n(64 * s)} ${n(-52 * s)}" stroke="#2e9e44" stroke-width="${n(20 * s)}" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${n(draw)}"/></g>`;
  },
  seedling(x, y, s, t) {
    const sw = Math.sin(t * 3 + x) * 8 * s;
    return `<ellipse cx="${n(x)}" cy="${n(y + 8 * s)}" rx="${n(72 * s)}" ry="${n(18 * s)}" fill="#5d4037"/>` +
      `<path d="M${n(x)} ${n(y)} Q ${n(x + sw * 0.4)} ${n(y - 70 * s)} ${n(x + sw)} ${n(y - 125 * s)}" stroke="#2e7d32" stroke-width="${n(11 * s)}" fill="none" stroke-linecap="round"/>` +
      `<ellipse cx="${n(x + sw - 42 * s)}" cy="${n(y - 118 * s)}" rx="${n(46 * s)}" ry="${n(20 * s)}" fill="#43a047" stroke="${INK}" stroke-width="${n(4 * s)}" transform="rotate(-28 ${n(x + sw - 42 * s)} ${n(y - 118 * s)})"/>` +
      `<ellipse cx="${n(x + sw + 42 * s)}" cy="${n(y - 138 * s)}" rx="${n(46 * s)}" ry="${n(20 * s)}" fill="#66bb3a" stroke="${INK}" stroke-width="${n(4 * s)}" transform="rotate(28 ${n(x + sw + 42 * s)} ${n(y - 138 * s)})"/>` +
      `<circle cx="${n(x + sw)}" cy="${n(y - 132 * s)}" r="${n(13 * s)}" fill="#aed581" stroke="${INK}" stroke-width="${n(3.5 * s)}"/>`;
  },
  /* grafting set ---------------------------------------------------- */
  scionBranch(x, y, s, t, angle = -18) {
    /* scion: short branch, wedge cut at base, buds + leaves. Anchor = wedge tip. */
    const sway = Math.sin(t * 2.4 + x) * 2.5;
    let buds = '';
    for (let i = 0; i < 3; i++) {
      const by = -95 * s - i * 62 * s, side = i % 2 ? 1 : -1;
      buds += `<ellipse cx="${n(side * 30 * s)}" cy="${n(by)}" rx="${n(30 * s)}" ry="${n(14 * s)}" fill="${i % 2 ? '#66bb3a' : '#43a047'}" stroke="${INK}" stroke-width="${n(3.5 * s)}" transform="rotate(${n(side * -32)} ${n(side * 30 * s)} ${n(by)})"/>` +
        `<circle cx="${n(side * 13 * s)}" cy="${n(by + 22 * s)}" r="${n(9 * s)}" fill="#aed581" stroke="${INK}" stroke-width="${n(3 * s)}"/>`;
    }
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle + sway)})">` +
      `<path d="M${n(-17 * s)} ${n(-235 * s)} L${n(17 * s)} ${n(-235 * s)} L${n(13 * s)} ${n(-58 * s)} L0 0 L${n(-13 * s)} ${n(-58 * s)} Z" fill="#8d6e63" stroke="${INK}" stroke-width="${n(5 * s)}"/>` +
      `<path d="M${n(-13 * s)} ${n(-58 * s)} L0 0 L${n(13 * s)} ${n(-58 * s)} L${n(6 * s)} ${n(-58 * s)} L0 ${n(-16 * s)} L${n(-6 * s)} ${n(-58 * s)} Z" fill="#e8dcc0"/>` +
      buds + `</g>`;
  },
  pruningKnife(x, y, s, t, angle = 32) {
    const wob = Math.sin(t * 11) * 3;
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle + wob)}) scale(${n(s)})">` +
      `<path d="M0 0 L118 -16 Q 152 -10 158 6 Q 90 26 8 22 Z" fill="#cfd8dc" stroke="${INK}" stroke-width="6"/>` +
      `<path d="M10 16 Q 84 22 146 4" stroke="#90a4ae" stroke-width="5" fill="none"/>` +
      `<rect x="-104" y="-14" width="108" height="38" rx="17" fill="#ef6c00" stroke="${INK}" stroke-width="6"/>` +
      `<circle cx="-78" cy="5" r="7" fill="#bf360c"/><circle cx="-34" cy="5" r="7" fill="#bf360c"/></g>`;
  },
  tapeWrap(x, y, s, t, progress = 1) {
    /* grafting tape spiralling around a stem centred at (x,y); progress 0..1 */
    const p = clamp(progress, 0, 1);
    const bands = 5, shown = Math.max(0, Math.ceil(p * bands));
    let out = '';
    for (let i = 0; i < shown; i++) {
      const by = y + (i - (bands - 1) / 2) * 30 * s;
      const local = clamp(p * bands - i, 0, 1);
      const wdt = 96 * s * (0.35 + 0.65 * ease(local));
      out += `<path d="M${n(x - wdt / 2)} ${n(by - 13 * s)} Q ${n(x)} ${n(by + 7 * s)} ${n(x + wdt / 2)} ${n(by - 13 * s)} L${n(x + wdt / 2)} ${n(by + 13 * s)} Q ${n(x)} ${n(by + 30 * s)} ${n(x - wdt / 2)} ${n(by + 13 * s)} Z" fill="${i % 2 ? '#a5d6a7' : '#c8e6c9'}" stroke="#2e7d32" stroke-width="${n(4 * s)}"/>`;
    }
    if (p > 0.05 && p < 0.98) { /* loose tape tail being pulled */
      const tailX = x + 58 * s + Math.sin(t * 6) * 10 * s;
      out += `<path d="M${n(x + 40 * s)} ${n(y + 40 * s)} Q ${n(tailX)} ${n(y + 78 * s)} ${n(tailX + 34 * s)} ${n(y + 62 * s)}" stroke="#81c784" stroke-width="${n(15 * s)}" fill="none" stroke-linecap="round"/>` +
        `<circle cx="${n(tailX + 44 * s)}" cy="${n(y + 60 * s)}" r="${n(24 * s)}" fill="#e8f5e9" stroke="#2e7d32" stroke-width="${n(5 * s)}"/><circle cx="${n(tailX + 44 * s)}" cy="${n(y + 60 * s)}" r="${n(10 * s)}" fill="#a5d6a7"/>`;
    }
    return out;
  },
  graftingTree(x, y, s, t, phase = 1) {
    /* rootstock trunk + scion wedge seated in the split + animated tape.
       phase: number 0..1 (tape progress / growth) or {tape,grow,fruit}. */
    let tape = 1, grow = 1, fruit = 0;
    if (typeof phase === 'object' && phase) {
      tape = phase.tape != null ? phase.tape : 1;
      grow = phase.grow != null ? phase.grow : 1;
      fruit = phase.fruit || 0;
    } else { tape = clamp(phase, 0, 1); grow = clamp(phase, 0, 1); }
    const sw = Math.sin(t * 1.9 + x) * 4 * s;
    const joinY = y - 300 * s;
    let roots = '';
    for (let i = -2; i <= 2; i++)
      roots += `<path d="M${n(x)} ${n(y - 24 * s)} Q ${n(x + i * 44 * s)} ${n(y + 4 * s)} ${n(x + i * 62 * s)} ${n(y + 26 * s)}" stroke="#5d4037" stroke-width="${n(13 * s)}" fill="none" stroke-linecap="round"/>`;
    /* rootstock: thick trunk, flat cut top with centre split */
    const rootstock =
      `<ellipse cx="${n(x)}" cy="${n(y + 16 * s)}" rx="${n(150 * s)}" ry="${n(30 * s)}" fill="#5d4037"/>` + roots +
      `<path d="M${n(x - 52 * s)} ${n(y)} Q ${n(x - 44 * s)} ${n(joinY + 60 * s)} ${n(x - 40 * s)} ${n(joinY)} L${n(x - 9 * s)} ${n(joinY)} L${n(x - 9 * s)} ${n(joinY + 64 * s)} L${n(x + 9 * s)} ${n(joinY + 64 * s)} L${n(x + 9 * s)} ${n(joinY)} L${n(x + 40 * s)} ${n(joinY)} Q ${n(x + 44 * s)} ${n(joinY + 60 * s)} ${n(x + 52 * s)} ${n(y)} Z" fill="#6d4c41" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      `<path d="M${n(x - 26 * s)} ${n(y - 30 * s)} Q ${n(x - 20 * s)} ${n(joinY + 90 * s)} ${n(x - 22 * s)} ${n(joinY + 26 * s)} M${n(x + 26 * s)} ${n(y - 30 * s)} Q ${n(x + 20 * s)} ${n(joinY + 90 * s)} ${n(x + 22 * s)} ${n(joinY + 26 * s)}" stroke="#4e342e" stroke-width="${n(6 * s)}" fill="none"/>` +
      `<ellipse cx="${n(x - 24 * s)}" cy="${n(joinY)}" rx="${n(17 * s)}" ry="${n(7 * s)}" fill="#e8dcc0"/><ellipse cx="${n(x + 24 * s)}" cy="${n(joinY)}" rx="${n(17 * s)}" ry="${n(7 * s)}" fill="#e8dcc0"/>`;
    /* scion seated into split, canopy grows with `grow` */
    const scionY = joinY + 58 * s;
    const canopyS = (0.45 + 0.55 * ease(grow)) * s;
    let canopy = '';
    if (grow > 0.25) {
      const cy = scionY - 330 * canopyS;
      canopy = `<g fill="#2e7d32" stroke="${INK}" stroke-width="${n(5 * s)}">` +
        `<circle cx="${n(x + sw - 85 * canopyS)}" cy="${n(cy + 40 * canopyS)}" r="${n(80 * canopyS)}"/>` +
        `<circle cx="${n(x + sw + 85 * canopyS)}" cy="${n(cy + 40 * canopyS)}" r="${n(80 * canopyS)}"/>` +
        `<circle cx="${n(x + sw)}" cy="${n(cy - 30 * canopyS)}" r="${n(98 * canopyS)}"/>` +
        `<circle cx="${n(x + sw - 38 * canopyS)}" cy="${n(cy + 82 * canopyS)}" r="${n(68 * canopyS)}"/>` +
        `<circle cx="${n(x + sw + 42 * canopyS)}" cy="${n(cy + 82 * canopyS)}" r="${n(68 * canopyS)}"/></g>`;
      if (fruit > 0) {
        const nf = Math.round(clamp(fruit, 0, 1) * 8);
        for (let i = 0; i < nf; i++) {
          const fx = x + sw + Math.cos(i * 2.5 + 1) * 95 * canopyS;
          const fy = cy + 20 * canopyS + Math.sin(i * 2.1) * 78 * canopyS;
          canopy += `<circle cx="${n(fx)}" cy="${n(fy)}" r="${n(19 * s)}" fill="#fb8c00" stroke="${INK}" stroke-width="${n(4 * s)}"/><ellipse cx="${n(fx + 10 * s)}" cy="${n(fy - 20 * s)}" rx="${n(15 * s)}" ry="${n(8 * s)}" fill="#43a047" transform="rotate(-28 ${n(fx + 10 * s)} ${n(fy - 20 * s)})"/>`;
        }
      }
    }
    const scion = props.scionBranch(x + sw * 0.4, scionY, s * (0.8 + 0.2 * grow), t, -4);
    const tapeSvg = tape > 0 ? props.tapeWrap(x, joinY + 34 * s, s, t, tape) : '';
    const shoot = grow > 0.05 && grow <= 0.9
      ? `<path d="M${n(x + 30 * s)} ${n(joinY - 30 * s)} q ${n(26 * s)} ${n(-34 * s * grow)} ${n(8 * s)} ${n(-64 * s * grow)}" stroke="#43a047" stroke-width="${n(8 * s)}" fill="none" stroke-linecap="round"/><ellipse cx="${n(x + 40 * s)}" cy="${n(joinY - 30 * s - 66 * s * grow)}" rx="${n(24 * s)}" ry="${n(12 * s)}" fill="#66bb3a" stroke="${INK}" stroke-width="${n(3.5 * s)}" transform="rotate(-30 ${n(x + 40 * s)} ${n(joinY - 96 * s * grow)})"/>` : '';
    return rootstock + canopy + scion + shoot + tapeSvg;
  },
  /* farming set ----------------------------------------------------- */
  mulchPile(x, y, s, t) {
    let bits = '';
    const r = rng(31);
    for (let i = 0; i < 16; i++) {
      const bx = x + (r() - 0.5) * 260 * s, by = y - r() * 95 * s + Math.abs(bx - x) * 0.32;
      const rot = (r() * 70 - 35) + Math.sin(t * 2 + i) * 4;
      bits += `<rect x="${n(bx - 30 * s)}" y="${n(by - 7 * s)}" width="${n(60 * s)}" height="${n(14 * s)}" rx="${n(7 * s)}" fill="${i % 3 ? '#c9971f' : '#8d6e63'}" transform="rotate(${n(rot)} ${n(bx)} ${n(by)})"/>`;
    }
    return `<path d="M${n(x - 170 * s)} ${n(y + 24 * s)} Q ${n(x)} ${n(y - 150 * s)} ${n(x + 170 * s)} ${n(y + 24 * s)} Z" fill="#a9822a" stroke="${INK}" stroke-width="${n(5 * s)}"/>` +
      `<path d="M${n(x - 170 * s)} ${n(y + 24 * s)} Q ${n(x)} ${n(y - 60 * s)} ${n(x + 170 * s)} ${n(y + 24 * s)} Z" fill="#c9971f" opacity="0.7"/>` + bits +
      props.seedling(x, y - 96 * s, 0.62 * s, t);
  },
  coverCrop(x, y, s, t, wdt = 460) {
    /* living mulch carpet: overlapping leaves, gently waving */
    let leaves = '';
    const cols = ['#43a047', '#66bb3a', '#2e7d32', '#81c784'];
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 9; i++) {
        const lx = x - wdt * s / 2 + (i + (row % 2) * 0.5) * (wdt * s / 8.5);
        const ly = y + row * 44 * s + Math.sin(t * 2.6 + i * 1.3 + row) * 5 * s;
        const rot = Math.sin(t * 2.2 + i + row * 2) * 14 + (i % 2 ? -24 : 24);
        leaves += `<ellipse cx="${n(lx)}" cy="${n(ly)}" rx="${n(52 * s)}" ry="${n(26 * s)}" fill="${cols[(i + row) % 4]}" stroke="${INK}" stroke-width="${n(3.5 * s)}" transform="rotate(${n(rot)} ${n(lx)} ${n(ly)})"/>` +
          `<line x1="${n(lx - 38 * s)}" y1="${n(ly)}" x2="${n(lx + 38 * s)}" y2="${n(ly)}" stroke="#1b5e20" stroke-width="${n(3 * s)}" transform="rotate(${n(rot)} ${n(lx)} ${n(ly)})"/>`;
      }
    }
    return `<ellipse cx="${n(x)}" cy="${n(y + 66 * s)}" rx="${n(wdt * s / 2 + 30 * s)}" ry="${n(66 * s)}" fill="#5d4037"/>` + leaves;
  },
  rainDrum(x, y, s, t, level = 0.72) {
    const lv = clamp(level, 0.05, 0.95);
    const wob = Math.sin(t * 3.4) * 4 * s;
    const waterY = y - 250 * s + (1 - lv) * 215 * s;
    let drops = '';
    for (let i = 0; i < 3; i++) {
      const dy = ((t * 220 + i * 90) % 150) * s;
      drops += `<circle cx="${n(x + 108 * s)}" cy="${n(y - 268 * s + dy)}" r="${n(6 * s)}" fill="#4fc3f7"/>`;
    }
    return `<ellipse cx="${n(x)}" cy="${n(y + 14 * s)}" rx="${n(112 * s)}" ry="${n(20 * s)}" fill="#37474f" opacity="0.35"/>` +
      `<path d="M${n(x - 96 * s)} ${n(y - 258 * s)} L${n(x - 84 * s)} ${n(y)} Q ${n(x)} ${n(y + 22 * s)} ${n(x + 84 * s)} ${n(y)} L${n(x + 96 * s)} ${n(y - 258 * s)} Z" fill="#1565c0" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      `<path d="M${n(x - 92 * s)} ${n(waterY)} Q ${n(x)} ${n(waterY + 16 * s + wob)} ${n(x + 92 * s)} ${n(waterY)} L${n(x + 84 * s)} ${n(y)} Q ${n(x)} ${n(y + 22 * s)} ${n(x - 84 * s)} ${n(y)} Z" fill="#29a3c4" opacity="0.88"/>` +
      `<path d="M${n(x - 94 * s)} ${n(y - 176 * s)} Q ${n(x)} ${n(y - 156 * s)} ${n(x + 94 * s)} ${n(y - 176 * s)} M${n(x - 90 * s)} ${n(y - 88 * s)} Q ${n(x)} ${n(y - 68 * s)} ${n(x + 90 * s)} ${n(y - 88 * s)}" stroke="#0d47a1" stroke-width="${n(9 * s)}" fill="none"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - 258 * s)}" rx="${n(96 * s)}" ry="${n(22 * s)}" fill="#0d47a1" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - 260 * s)}" rx="${n(78 * s)}" ry="${n(15 * s)}" fill="#4fc3f7"/>` +
      `<path d="M${n(x + 92 * s)} ${n(y - 250 * s)} q ${n(34 * s)} ${n(-6 * s)} ${n(26 * s)} ${n(26 * s)}" stroke="#37474f" stroke-width="${n(11 * s)}" fill="none" stroke-linecap="round"/>` +
      drops + F(x, y - 118 * s, 30 * s, 'TUBIG-ULAN', '#ffffff');
  },
  recordBook(x, y, s, t, lines = 5) {
    const flip = Math.sin(t * 1.8) * 3;
    let rows = '';
    for (let i = 0; i < lines; i++) {
      const ry = -66 + i * 34, grow = clamp((t * 0.7 + i * 0.35) % 2.4, 0, 1);
      rows += `<line x1="-128" y1="${ry}" x2="${n(-128 + 108 * grow)}" y2="${ry}" stroke="#37474f" stroke-width="6" stroke-linecap="round"/>` +
        `<line x1="18" y1="${ry}" x2="${n(18 + 104 * grow)}" y2="${ry}" stroke="#2e7d32" stroke-width="6" stroke-linecap="round"/>` +
        `<circle cx="-142" cy="${ry - 4}" r="6" fill="#ef6c00"/>`;
    }
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(flip)}) scale(${n(s)})">` +
      `<rect x="-172" y="-128" width="344" height="256" rx="18" fill="#6a1b9a" stroke="${INK}" stroke-width="7"/>` +
      `<rect x="-158" y="-114" width="152" height="228" rx="10" fill="#fffdf4"/>` +
      `<rect x="6" y="-114" width="152" height="228" rx="10" fill="#fff8e1"/>` +
      `<line x1="0" y1="-114" x2="0" y2="114" stroke="#b0bec5" stroke-width="6"/>` + rows +
      `<g transform="rotate(${n(-24 + Math.sin(t * 13) * 7)} 96 66)"><rect x="88" y="6" width="16" height="104" rx="7" fill="#fdd835" stroke="${INK}" stroke-width="4"/><path d="M88 110 L96 136 L104 110 Z" fill="#f2c184" stroke="${INK}" stroke-width="4"/><path d="M93 126 L96 136 L99 126 Z" fill="${INK}"/></g>` +
      F(0, -142, 34, 'TALAAN', '#ffd54f') + `</g>`;
  },
  /* fishing set ----------------------------------------------------- */
  pond(x, y, s, t) {
    let lilies = '';
    for (let i = 0; i < 4; i++) {
      const lx = x + (i - 1.5) * 150 * s + Math.sin(t * 1.6 + i * 2) * 12 * s;
      const ly = y - 30 * s + (i % 2) * 74 * s + Math.cos(t * 2 + i) * 6 * s;
      lilies += `<path d="M${n(lx)} ${n(ly)} L${n(lx + 44 * s)} ${n(ly - 16 * s)} A ${n(48 * s)} ${n(26 * s)} 0 1 0 ${n(lx + 44 * s)} ${n(ly + 16 * s)} Z" fill="#43a047" stroke="${INK}" stroke-width="${n(4 * s)}"/>`;
    }
    const rippleR = ((t * 46) % 130) * s;
    return `<ellipse cx="${n(x)}" cy="${n(y + 30 * s)}" rx="${n(330 * s)}" ry="${n(150 * s)}" fill="#57a639"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y + 18 * s)}" rx="${n(300 * s)}" ry="${n(132 * s)}" fill="#1e88a8"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y + 8 * s)}" rx="${n(268 * s)}" ry="${n(112 * s)}" fill="#29a3c4"/>` +
      `<ellipse cx="${n(x - 80 * s)}" cy="${n(y + 20 * s)}" rx="${n(30 * s + rippleR)}" ry="${n(12 * s + rippleR * 0.42)}" fill="none" stroke="#b3e5fc" stroke-width="${n(5 * s)}" opacity="${n(0.8 - rippleR / (170 * s))}"/>` +
      `<ellipse cx="${n(x + 120 * s)}" cy="${n(y - 14 * s)}" rx="${n(24 * s + ((t * 38 + 60) % 110) * s)}" ry="${n(10 * s + ((t * 38 + 60) % 110) * s * 0.42)}" fill="none" stroke="#b3e5fc" stroke-width="${n(5 * s)}" opacity="0.55"/>` +
      lilies + props.flower(x + 205 * s, y - 58 * s, 0.42 * s, t, '#f48fb1');
  },
  fish(x, y, s, t, col = '#fb8c00') {
    const dx = Math.sin(t * 2.2 + x) * 30 * s, wig = Math.sin(t * 8 + x) * 10;
    return `<g transform="translate(${n(x + dx)} ${n(y + Math.sin(t * 3 + x) * 8 * s)}) scale(${n(s)})">` +
      `<path d="M-70 0 Q 0 -52 78 0 Q 0 52 -70 0 Z" fill="${col}" stroke="${INK}" stroke-width="6"/>` +
      `<path d="M-68 0 L-118 ${n(-38 + wig)} L-112 0 L-118 ${n(38 - wig)} Z" fill="${col}" stroke="${INK}" stroke-width="6"/>` +
      `<path d="M-6 -44 Q 22 -72 44 -40 Q 18 -30 -6 -44 Z" fill="${col}" stroke="${INK}" stroke-width="5"/>` +
      `<circle cx="44" cy="-12" r="9" fill="#fff"/><circle cx="46" cy="-12" r="4.5" fill="${INK}"/>` +
      `<path d="M18 -34 Q 34 0 18 34" stroke="${INK}" stroke-width="5" fill="none"/>` +
      `<circle cx="86" cy="${n(-16 + Math.sin(t * 4 + x) * 5)}" r="7" fill="#e1f5fe" opacity="0.9"/>` +
      `<circle cx="104" cy="${n(-30 + Math.sin(t * 4 + x + 1) * 6)}" r="5" fill="#e1f5fe" opacity="0.8"/></g>`;
  },
  fingerling(x, y, s, t, col = '#4fc3f7') {
    const dx = Math.sin(t * 3.4 + x * 0.7) * 18 * s, wig = Math.sin(t * 12 + x) * 14;
    return `<g transform="translate(${n(x + dx)} ${n(y + Math.sin(t * 4.4 + x) * 6 * s)}) scale(${n(s)})">` +
      `<path d="M-44 0 Q 0 -26 48 0 Q 0 26 -44 0 Z" fill="${col}" stroke="${INK}" stroke-width="5"/>` +
      `<path d="M-42 0 L-72 ${n(-22 + wig)} L-66 0 L-72 ${n(22 - wig)} Z" fill="${col}" stroke="${INK}" stroke-width="5"/>` +
      `<circle cx="28" cy="-7" r="6.5" fill="#fff"/><circle cx="30" cy="-7" r="3.2" fill="${INK}"/>` +
      `<path d="M6 -20 Q 16 0 6 20" stroke="${INK}" stroke-width="4" fill="none"/></g>`;
  },
  bucket(x, y, s, t, tilt = 0) {
    /* tilt: degrees, + tips toward +x (pouring). Anchor = bucket base centre. */
    const pour = clamp(Math.abs(tilt) / 55, 0, 1);
    let stream = '';
    if (pour > 0.25) {
      const sx = x + Math.cos((tilt - 90) * Math.PI / 180) * -150 * s + 96 * s;
      const sy = y - 190 * s;
      stream = `<path d="M${n(sx)} ${n(sy)} Q ${n(sx + 90 * s)} ${n(sy + 60 * s)} ${n(sx + 108 * s)} ${n(sy + 210 * s)}" stroke="#4fc3f7" stroke-width="${n(20 * s * pour)}" fill="none" stroke-linecap="round" opacity="0.85"/>` +
        `<ellipse cx="${n(sx + 112 * s)}" cy="${n(sy + 222 * s)}" rx="${n(44 * s)}" ry="${n(14 * s)}" fill="#b3e5fc" opacity="0.8"/>`;
    }
    let fry = '';
    for (let i = 0; i < 3; i++)
      fry += props.fingerling(x + (i - 1) * 44 * s, y - 196 * s + Math.sin(t * 5 + i * 2) * 5 * s, 0.42 * s, t + i);
    return stream + `<g transform="rotate(${n(tilt)} ${n(x)} ${n(y - 40 * s)})">` +
      `<path d="M${n(x - 104 * s)} ${n(y - 205 * s)} L${n(x - 80 * s)} ${n(y)} Q ${n(x)} ${n(y + 20 * s)} ${n(x + 80 * s)} ${n(y)} L${n(x + 104 * s)} ${n(y - 205 * s)} Z" fill="#ef6c00" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      `<path d="M${n(x - 98 * s)} ${n(y - 128 * s)} Q ${n(x)} ${n(y - 108 * s)} ${n(x + 98 * s)} ${n(y - 128 * s)}" stroke="#bf360c" stroke-width="${n(9 * s)}" fill="none"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - 205 * s)}" rx="${n(104 * s)}" ry="${n(24 * s)}" fill="#bf360c" stroke="${INK}" stroke-width="${n(6 * s)}"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - 207 * s)}" rx="${n(88 * s)}" ry="${n(17 * s)}" fill="#29a3c4"/>` +
      `<path d="M${n(x - 100 * s)} ${n(y - 198 * s)} Q ${n(x)} ${n(y - 300 * s)} ${n(x + 100 * s)} ${n(y - 198 * s)}" stroke="#37474f" stroke-width="${n(9 * s)}" fill="none"/>` +
      fry + F(x, y - 62 * s, 28 * s, 'BALDE', '#ffffff') + `</g>`;
  },
  hapaNet(x, y, s, t) {
    /* floating hapa cage: bamboo frame, net walls in the water, fry inside */
    const bob = Math.sin(t * 2.2) * 7 * s;
    let mesh = '';
    for (let i = 0; i <= 8; i++) {
      const mx = x - 200 * s + i * 50 * s;
      mesh += `<line x1="${n(mx)}" y1="${n(y + bob)}" x2="${n(mx - 22 * s)}" y2="${n(y + 168 * s)}" stroke="#78909c" stroke-width="${n(3 * s)}" opacity="0.8"/>`;
    }
    for (let i = 1; i <= 3; i++)
      mesh += `<path d="M${n(x - 208 * s + i * 6 * s)} ${n(y + bob + i * 42 * s)} Q ${n(x)} ${n(y + bob + i * 42 * s + 18 * s)} ${n(x + 208 * s - i * 6 * s)} ${n(y + bob + i * 42 * s)}" stroke="#78909c" stroke-width="${n(3 * s)}" fill="none" opacity="0.8"/>`;
    let fry = '';
    for (let i = 0; i < 5; i++)
      fry += props.fingerling(x + (i - 2) * 72 * s, y + 78 * s + (i % 2) * 44 * s, 0.5 * s, t + i * 1.3);
    const posts = [-215, 215].map(dx =>
      `<line x1="${n(x + dx * s)}" y1="${n(y - 118 * s + bob)}" x2="${n(x + dx * s)}" y2="${n(y + 150 * s)}" stroke="#8d6e63" stroke-width="${n(15 * s)}" stroke-linecap="round"/>`).join('');
    return `<ellipse cx="${n(x)}" cy="${n(y + 92 * s)}" rx="${n(258 * s)}" ry="${n(104 * s)}" fill="#1e88a8" opacity="0.55"/>` +
      mesh + fry + posts +
      `<rect x="${n(x - 228 * s)}" y="${n(y - 26 * s + bob)}" width="${n(456 * s)}" height="${n(30 * s)}" rx="${n(15 * s)}" fill="#c9a83a" stroke="${INK}" stroke-width="${n(5 * s)}"/>` +
      `<rect x="${n(x - 228 * s)}" y="${n(y - 122 * s + bob)}" width="${n(456 * s)}" height="${n(22 * s)}" rx="${n(11 * s)}" fill="#a9822a" stroke="${INK}" stroke-width="${n(4 * s)}"/>` +
      [-215, -72, 72, 215].map(dx =>
        `<line x1="${n(x + dx * s)}" y1="${n(y - 112 * s + bob)}" x2="${n(x + dx * s)}" y2="${n(y - 8 * s + bob)}" stroke="#8d6e63" stroke-width="${n(10 * s)}"/>`).join('') +
      F(x, y - 132 * s + bob, 30 * s, 'HAPA', '#ffffff');
  },
  screenNet(x, y, s, t, angle = -14) {
    /* fine-mesh screen / scoop net on a handle, swaying */
    const sway = Math.sin(t * 2.8 + x) * 4;
    let mesh = '';
    for (let i = -3; i <= 3; i++) {
      mesh += `<line x1="${n(i * 30)}" y1="-88" x2="${n(i * 30)}" y2="88" stroke="#90a4ae" stroke-width="3.5"/>` +
        `<line x1="-104" y1="${n(i * 27)}" x2="104" y2="${n(i * 27)}" stroke="#90a4ae" stroke-width="3.5"/>`;
    }
    return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle + sway)}) scale(${n(s)})">` +
      `<rect x="-13" y="70" width="26" height="215" rx="12" fill="#8d6e63" stroke="${INK}" stroke-width="5"/>` +
      `<ellipse cx="0" cy="0" rx="118" ry="100" fill="#e1f5fe" opacity="0.45"/>` +
      `<clipPath id="net${++uid}"><ellipse cx="0" cy="0" rx="112" ry="94"/></clipPath>` +
      `<g clip-path="url(#net${uid})">${mesh}</g>` +
      `<ellipse cx="0" cy="0" rx="118" ry="100" fill="none" stroke="#37474f" stroke-width="11"/></g>`;
  },
};

/* ---------------------------------------------------------- sceneTemplate
   sceneTemplate(kind,t,opts) -> full scene inner SVG (no outer <svg>,
   no subtitles — caller adds subtitles(t,WT) on top).
   opts: {title, sign, question, phase 0..1, talkAmp, cam, bgVariant}
   Every scene: camera move + Lando/Pilo + moving foreground.        */
/* ------------------------------------------------- 2D depth + transitions
   Safe overlays (2026-12-18 complete suggestions): parallax edge leaves
   move at a different speed from the scene, speed lines / impact burst
   sell action, emotion icons read on mute, and transitions cover only
   the first/last slice of a scene. All avoid the subtitle pill
   (y184-258, centre) and faces: leaves hug x<86 / x>634.            */
function parallaxFg(t, phase = 0.5, strength = 1) {
  t = +t || 0; const p = clamp(phase, 0, 1), s = clamp(strength, 0, 1.5);
  let out = '';
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1;
    const baseX = side < 0 ? 18 + (i % 3) * 22 : 702 - (i % 3) * 22;
    const y = 360 + i * 118 + Math.sin(t * 1.7 + i * 2.1) * 12;
    const drift = (p - 0.5) * 46 * s * side + Math.sin(t * 2.3 + i) * 7 * s;
    const rot = side * (28 + Math.sin(t * 2 + i * 1.7) * 12);
    out += `<g opacity="${n(0.34 + (i % 3) * 0.10)}" transform="translate(${n(baseX + drift)} ${n(y)}) rotate(${n(rot)}) scale(${n((0.75 + (i % 3) * 0.22) * s)})">` +
      `<path d="M0 -58 Q 34 -18 0 58 Q -34 -18 0 -58 Z" fill="${i % 2 ? '#2e7d32' : '#43a047'}"/>` +
      `<path d="M0 -50 L0 50" stroke="#1b5e20" stroke-width="5" stroke-linecap="round"/></g>`;
  }
  /* near foreground blades, faster than bg fg() = depth cue */
  for (let i = 0; i < 12; i++) {
    const x = i * 66 - 20 + Math.sin(t * 3 + i) * 9 + (p - 0.5) * 30 * s;
    const h = 86 + ((i * 47) % 74);
    out += `<path d="M${n(x)} 1290 Q ${n(x + 14)} ${n(1290 - h * 0.6)} ${n(x + Math.sin(t * 2.8 + i) * 18)} ${n(1290 - h)}" stroke="#1b5e20" stroke-width="15" fill="none" stroke-linecap="round" opacity="0.55"/>`;
  }
  return out;
}
function speedLines(t, cx = 360, cy = 700, strength = 1) {
  t = +t || 0; let out = '';
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2 + Math.sin(t * 2) * 0.05;
    const r0 = 205 + ((i * 37) % 70), r1 = r0 + (58 + ((i * 53) % 70)) * clamp(strength, 0.2, 1.6);
    out += `<line x1="${n(cx + Math.cos(a) * r0)}" y1="${n(cy + Math.sin(a) * r0 * 0.82)}" x2="${n(cx + Math.cos(a) * r1)}" y2="${n(cy + Math.sin(a) * r1 * 0.82)}" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="${n(0.35 + 0.3 * Math.abs(Math.sin(t * 6 + i)))}"/>`;
  }
  return out;
}
function impactBurst(t, cx = 360, cy = 660, phase = 0.5) {
  const p = clamp(phase, 0, 1), sc = 0.65 + ease(p) * 0.55, op = Math.max(0, 1 - p * 0.55);
  let pts = '';
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, r = (i % 2 ? 92 : 158) * sc;
    pts += `${n(cx + Math.cos(a) * r)},${n(cy + Math.sin(a) * r * 0.82)} `;
  }
  return `<polygon points="${pts}" fill="#ffd54f" stroke="${INK}" stroke-width="6" opacity="${n(op)}"/>` +
    F(cx, cy + 18, 54, '!', '#d32f2f');
}
function emotionIcon(kind, x, y, t, s = 1) {
  t = +t || 0; const bob = Math.sin(t * 5 + x) * 7 * s;
  const wrap = inner => `<g transform="translate(${n(x)} ${n(y + bob)}) scale(${n(s)})">${inner}</g>`;
  switch (kind) {
    case 'question': return wrap(`<circle r="42" fill="#ffffff" stroke="${INK}" stroke-width="6"/>` + F(0, 22, 62, '?', '#6a1b9a'));
    case 'exclaim': return wrap(`<circle r="42" fill="#ffd54f" stroke="${INK}" stroke-width="6"/>` + F(0, 22, 62, '!', '#d32f2f'));
    case 'sweat': return wrap(`<path d="M0 -48 Q 34 2 24 30 Q 12 52 -12 46 Q -36 34 -24 2 Q -14 -24 0 -48 Z" fill="#4fc3f7" stroke="${INK}" stroke-width="5"/>`);
    case 'heart': return wrap(`<path d="M0 42 C -58 2 -42 -48 -12 -48 C -2 -48 0 -38 0 -30 C 0 -38 2 -48 12 -48 C 42 -48 58 2 0 42 Z" fill="#e53935" stroke="${INK}" stroke-width="5"/>`);
    case 'idea': return wrap(`<circle cy="-8" r="36" fill="#fff59d" stroke="${INK}" stroke-width="6"/><rect x="-14" y="26" width="28" height="20" rx="5" fill="#90a4ae" stroke="${INK}" stroke-width="5"/>` +
      [-50, 0, 50].map(dx => `<line x1="${dx * 0.8}" y1="-58" x2="${dx}" y2="-78" stroke="#f9a825" stroke-width="8" stroke-linecap="round"/>`).join(''));
    case 'zzz': return wrap(F(0, 10, 44, 'Z z', '#5e35b1'));
    default: return '';
  }
}
function thoughtBubble(x, y, t, txt, s = 1) {
  const bob = Math.sin((+t || 0) * 2.6) * 6;
  const size = Math.max(20, Math.min(34, Math.floor(250 / Math.max(1, String(txt).length * 0.62))));
  return `<g transform="translate(${n(x)} ${n(y + bob)}) scale(${n(s)})">` +
    `<circle cx="-118" cy="58" r="15" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="-82" cy="34" r="24" fill="#fff" stroke="${INK}" stroke-width="5"/>` +
    `<ellipse rx="158" ry="76" fill="#ffffff" stroke="${INK}" stroke-width="6"/>` + F(0, size * 0.36, size, txt, '#37474f') + '</g>';
}
const TRANSITIONS = ['leafWipe','slideLeft','slideRight','iris','fadeDip','speedWipe'];
function transitionOverlay(kind, phase) {
  const p = clamp(phase, 0, 1);
  const edge = Math.min(p, 1 - p);           /* active near scene edges */
  if (!kind || edge > 0.14) return '';
  const k = 1 - edge / 0.14;                  /* 1 at cut, 0 inside scene */
  const e = ease(k);
  switch (kind) {
    case 'fadeDip': return `<rect width="720" height="1280" fill="#10240f" opacity="${n(e * 0.92)}"/>`;
    case 'slideLeft': return `<rect x="${n(-720 + e * 720)}" y="0" width="720" height="1280" fill="#2e7d32" opacity="0.96"/>`;
    case 'slideRight': return `<rect x="${n(720 - e * 720)}" y="0" width="720" height="1280" fill="#2e7d32" opacity="0.96"/>`;
    case 'iris': return `<circle cx="360" cy="680" r="${n(40 + e * 820)}" fill="none" stroke="#10240f" stroke-width="${n(80 + e * 900)}" opacity="${n(0.25 + e * 0.7)}"/>`;
    case 'speedWipe': {
      let lines = '';
      for (let i = 0; i < 9; i++)
        lines += `<rect x="${n(-760 + e * 760 + (i % 3) * 36)}" y="${120 + i * 128}" width="720" height="58" rx="29" fill="${i % 2 ? '#43a047' : '#ffd54f'}" opacity="0.94"/>`;
      return lines; }
    case 'leafWipe': default: {
      let leaves = '';
      for (let i = 0; i < 14; i++) {
        const x = -90 + e * 900 - (i % 4) * 54, y = 150 + i * 82;
        leaves += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(38 + i * 17)}) scale(1.35)"><path d="M0 -72 Q 44 -20 0 72 Q -44 -20 0 -72 Z" fill="${i % 2 ? '#2e7d32' : '#66bb3a'}" stroke="#1b5e20" stroke-width="5"/></g>`;
      }
      return leaves; }
  }
}
function titleCard(title, sub) {
  if (!title) return '';
  title = String(title); sub = String(sub || '');
  /* auto-fit: font shrinks for long titles; card <=520 wide centred at 360
     (x100..620), so even a 1.2x camera push keeps it inside x40..680 */
  const size = Math.max(26, Math.min(54, Math.floor(468 / Math.max(1, title.length * 0.68))));
  const textW = title.length * size * 0.68;
  const w = Math.min(520, Math.max(300, textW + 56));
  const x0 = clamp(360 - w / 2, 40, 680 - w);
  const subSize = sub ? Math.max(20, Math.min(30, Math.floor((w - 44) / Math.max(1, sub.length * 0.58)))) : 0;
  return `<g transform="rotate(-1.5 360 760)"><rect x="${n(x0)}" y="700" width="${n(w)}" height="${sub ? 132 : 96}" rx="24" fill="#1b5e20" opacity="0.92" stroke="#ffd54f" stroke-width="6"/>` +
    F(360, 762, size, title, '#ffd54f') +
    (sub ? F(360, 806, subSize, sub) : '') + '</g>';
}
function sceneTemplateInner(kind, t, opts = {}) {
  t = +t || 0;
  const phase = clamp(opts.phase != null ? opts.phase : 0.5, 0, 1);
  const amp = clamp(opts.talkAmp || 0, 0, 1);
  const talkExpr = amp > 0.02 ? 'talk' : 'grin';
  const sign = opts.sign ? props.signCard(360, 382, 0.78, t, opts.sign, opts.signSub || '', opts.signCol || '#2e7d32') : ''; /* y~340-424: below subtitle pill, above faces */
  const L = (x, y, s, expr, pose, a = 0) => character('lando', x, y, s, expr, t, pose, a);
  const P = (x, y, s, expr, pose, a = 0) => character('pilo', x, y, s, expr, t, pose, a);

  switch (kind) {
    case 'hookGrafting': {
      const drop = ease(seg(phase, 0, 0.35));
      const knifeY = lerp(430, 565, drop) + Math.sin(t * 11) * 6 * seg(phase, 0.35, 0.6);
      return camMove(opts.cam || 'pushIn', phase) + bg('orchard', t, opts.bgVariant) +
        props.graftingTree(400, 1010, 0.92, t, { tape: 0, grow: 0.35 }) +
        props.pruningKnife(560, knifeY, 0.85, t, 24) +
        props.sparkles(400, 560, 0.8, t, 6) +
        L(150, 1070, 0.68, phase < 0.4 ? 'shock' : talkExpr, 'point', amp) +
        P(590, 1070, 0.65, 'worried', 'shrug') +
        titleCard(opts.title || 'PUTULIN ANG PUNO?!', opts.titleSub || '') + sign + fg(t) + '</g>';
    }
    case 'graftingSteps': {
      /* phases: cut 0-.25 | wedge .25-.5 | insert .5-.75 | wrap .75-1 */
      const step = phase < 0.25 ? 0 : phase < 0.5 ? 1 : phase < 0.75 ? 2 : 3;
      const local = clamp(phase * 4 - step, 0, 1);
      const labels = ['1. PUTULIN', '2. GAWING WEDGE', '3. ISINGIT', '4. BALUTIN'];
      const subs = ['malinis na hiwa', 'tulis ang dulo ng scion', 'dikit ang cambium', 'tape, mahigpit'];
      const joinX = 360, joinY = 640;
      let action = '';
      /* rootstock stump (big, centre) — split opens from step 2 */
      const split = step >= 2 ? 16 : step === 1 ? 8 * ease(local) : 0;
      action += `<ellipse cx="${joinX}" cy="1015" rx="190" ry="34" fill="#5d4037"/>` +
        `<path d="M${joinX - 78} 1010 Q ${joinX - 66} 780 ${joinX - 58} ${joinY} L${joinX - split} ${joinY} L${joinX - split} ${joinY + 92} L${joinX + split} ${joinY + 92} L${joinX + split} ${joinY} L${joinX + 58} ${joinY} Q ${joinX + 66} 780 ${joinX + 78} 1010 Z" fill="#6d4c41" stroke="${INK}" stroke-width="7"/>` +
        `<ellipse cx="${joinX - 30}" cy="${joinY}" rx="30" ry="11" fill="#e8dcc0"/><ellipse cx="${joinX + 30}" cy="${joinY}" rx="30" ry="11" fill="#e8dcc0"/>` +
        `<path d="M${joinX - 38} 980 Q ${joinX - 30} 800 ${joinX - 34} ${joinY + 40} M${joinX + 38} 980 Q ${joinX + 30} 800 ${joinX + 34} ${joinY + 40}" stroke="#4e342e" stroke-width="8" fill="none"/>`;
      if (step === 0) { /* cut: knife saws across the top, chips fly */
        const kx = joinX + Math.sin(t * 11) * 52;
        action += props.pruningKnife(kx + 60, joinY - 26, 1.0, t, 8);
        for (let i = 0; i < 5; i++) {
          const cxp = joinX + Math.sin(t * 11 + i * 2) * 70, cyp = joinY - 14 - ((t * 160 + i * 37) % 70);
          action += `<rect x="${n(cxp)}" y="${n(cyp)}" width="20" height="9" rx="4" fill="#e8dcc0" transform="rotate(${n(t * 200 + i * 60)} ${n(cxp)} ${n(cyp)})"/>`;
        }
        action += props.scionBranch(565, 760 + Math.sin(t * 2.4) * 8, 0.72, t, -24);
      } else if (step === 1) { /* wedge: scion held up, knife shapes its tip */
        action += props.scionBranch(430, 625 + Math.sin(t * 2.4) * 7, 0.95, t, -30);
        action += props.pruningKnife(500 + Math.sin(t * 9) * 26, 650, 0.9, t, 128);
        action += props.sparkles(415, 625, 0.55, t, 5);
      } else if (step === 2) { /* insert: scion descends into the split */
        const dropY = lerp(470, joinY + 84, ease(local));
        action += props.scionBranch(joinX, dropY, 0.95, t, -3);
        if (local > 0.8) action += props.sparkles(joinX, joinY + 30, 0.6, t, 6);
        action += `<path d="M${joinX - 92} ${joinY - 120} l 26 34 M${joinX + 92} ${joinY - 120} l -26 34" stroke="#ffd54f" stroke-width="11" stroke-linecap="round" opacity="${n(0.5 + 0.5 * Math.sin(t * 6))}"/>`;
      } else { /* wrap: tape spirals on, progress = local */
        action += props.scionBranch(joinX, joinY + 84, 0.95, t, -3);
        action += props.tapeWrap(joinX, joinY + 44, 1.25, t, ease(local));
        if (local > 0.85) action += props.checkMark(545, 520, 0.62, t) + props.sparkles(joinX, 470, 0.7, t, 7);
      }
      return camMove(opts.cam || 'handheld', phase) + bg(opts.bg || 'diagram', t, opts.bgVariant) +
        action +
        L(140, 1075, 0.65, step === 3 && local > 0.85 ? 'proud' : talkExpr, step === 0 || step === 1 ? 'cut' : 'point', amp) +
        P(592, 1075, 0.62, step === 3 ? 'grin' : 'talk', step === 2 ? 'hold' : 'point', step === 2 ? 0 : amp * 0.6) +
        props.signCard(360, 382, 0.78, t, opts.sign || labels[step], opts.signSub || subs[step], '#2e7d32') +
        (opts.title ? titleCard(opts.title) : '') + fg(t) + '</g>';
    }
    case 'farmingMulch': {
      const spread = ease(seg(phase, 0.1, 0.8));
      return camMove(opts.cam || 'panRight', phase) + bg('field', t, opts.bgVariant) +
        props.coverCrop(360, 880, 0.95, t, 380 + spread * 220) +
        props.mulchPile(185, 1010, 0.85, t) +
        props.seedling(520, 985, 0.95, t) + props.seedling(625, 1030, 0.75, t + 2) +
        props.rain(t > 0 ? 360 : 360, 300, 1, t, Math.round(26 * (1 - phase))) +
        L(140, 1062, 0.66, talkExpr, 'scoop', amp) +
        P(585, 1062, 0.63, 'grin', 'dig') +
        (opts.title ? titleCard(opts.title) : '') + sign + fg(t) + '</g>';
    }
    case 'farmingRecord': {
      return camMove(opts.cam || 'tiltDown', phase) + bg(opts.bg || 'greenhouse', t, opts.bgVariant) +
        props.rainDrum(150, 1010, 0.82, t, 0.35 + phase * 0.55) +
        props.recordBook(430, 640 + Math.sin(t * 2) * 8, 1.05, t, 5) +
        props.seedling(625, 1005, 0.8, t) +
        L(150, 1062, 0.65, 'proud', 'point') +
        P(565, 1062, 0.65, talkExpr, 'write', amp) +
        (opts.title ? titleCard(opts.title) : '') + sign + fg(t) + '</g>';
    }
    case 'fishingAcclimatize': {
      /* bucket floats in pond, tilts gradually; fingerlings arc out late */
      const tilt = lerp(0, 52, ease(seg(phase, 0.25, 0.9)));
      const bucketX = 300, bucketY = 830 + Math.sin(t * 2.2) * 9;
      let fryArc = '';
      const rel = seg(phase, 0.55, 1);
      for (let i = 0; i < 6; i++) {
        const k = clamp(rel * 1.5 - i * 0.09, 0, 1);
        if (k <= 0) continue;
        const fx = lerp(bucketX + 130, 560 + (i % 3) * 46, ease(k));
        const fy = lerp(bucketY - 190, 905 + Math.floor(i / 3) * 52, k) - Math.sin(k * Math.PI) * 95;
        fryArc += props.fingerling(fx, fy, 0.55, t + i * 1.4);
      }
      return camMove(opts.cam || 'orbit', phase) + bg('pond', t, opts.bgVariant) +
        props.pond(430, 920, 1.0, t) +
        props.bucket(bucketX, bucketY, 0.95, t, tilt) + fryArc +
        props.screenNet(615, 700 + Math.sin(t * 2.6) * 10, 0.62, t, -20) +
        L(135, 1062, 0.66, phase < 0.3 ? 'worried' : talkExpr, 'hold', amp) +
        P(600, 1062, 0.63, phase > 0.7 ? 'laugh' : 'grin', 'point') +
        (opts.title ? titleCard(opts.title) : '') + sign + fg(t, false, true) + '</g>';
    }
    case 'fishingHapa': {
      return camMove(opts.cam || 'panLeft', phase) + bg(opts.bg || 'pond', t, opts.bgVariant) +
        props.hapaNet(360, 760, 1.02, t) +
        props.fish(180, 1010, 0.62, t) + props.fish(560, 1045, 0.55, t + 2, '#26a69a') +
        props.bucket(105, 1080, 0.62, t, Math.sin(t * 2) * 4) +
        props.screenNet(628, 640 + Math.sin(t * 2.4) * 12, 0.7, t, 16) +
        L(145, 1062, 0.65, talkExpr, 'cast', amp) +
        P(580, 1062, 0.62, 'grin', 'scoop') +
        (opts.title ? titleCard(opts.title) : '') + sign + fg(t, false, true) + '</g>';
    }
    case 'vote': {
      return camMove(opts.cam || 'handheld', phase) + bg(opts.bg || 'orchard', t, opts.bgVariant) +
        props.graftingTree(165, 1010, 0.78, t, { tape: 1, grow: 0.7 }) +
        L(125, 1070, 0.66, 'shock', 'shrug') +
        P(255, 1070, 0.62, talkExpr, 'point', amp) +
        voteCard(t, { oo: opts.oo, hindi: opts.hindi, question: opts.question || opts.title || 'Tama ba ito?' }) +
        fg(t) + '</g>';
    }
    case 'payoff': {
      const grow = ease(seg(phase, 0, 0.75));
      return camMove(opts.cam || 'orbit', phase) + bg(opts.bg || 'orchard', t, opts.bgVariant) +
        props.graftingTree(360, 1025, 1.0, t, { tape: 1, grow: 0.35 + grow * 0.65, fruit: seg(phase, 0.45, 1) }) +
        props.sparkles(360, 520, 1.0, t, 8) +
        props.bee(575, 470, 0.5, t) + props.flower(105, 880, 0.8, t) + props.flower(625, 895, 0.75, t + 2, '#ab47bc') +
        (phase > 0.55 ? props.checkMark(575, 660, 0.6, t) : '') +
        L(145, 1070, 0.68, 'laugh', 'raise') +
        P(580, 1070, 0.65, 'proud', 'wave') +
        (opts.title ? titleCard(opts.title, opts.titleSub || '') : '') + sign + fg(t) + '</g>';
    }
    case 'endCard': {
      const a = ease(seg(phase, 0.05, 0.4));
      const cardY = lerp(620, 560, a);
      return camMove(opts.cam || 'pullOut', phase) + bg(opts.bg || 'orchard', t, opts.bgVariant) +
        props.graftingTree(360, 1040, 0.82, t, { tape: 1, grow: 1, fruit: 1 }) +
        props.sparkles(360, 600, 1.05, t, 8) +
        L(150, 1070, 0.68, 'grin', 'wave') +
        P(575, 1070, 0.65, 'grin', 'wave') +
        `<g opacity="${n(a)}"><rect x="110" y="${n(cardY)}" width="500" height="176" rx="28" fill="#1b5e20" opacity="0.92" stroke="#ffd54f" stroke-width="6"/>` +
        F(360, cardY + 82, 60, 'Ani at Aral.', '#ffd54f') +
        F(360, cardY + 142, 37, 'Bawat butil, may aral.') + '</g>' +
        fg(t) + '</g>';
    }
    default: { /* safe fallback: field + both characters, always moving */
      return camMove(opts.cam || 'orbit', phase) + bg(opts.bg || 'field', t, opts.bgVariant) +
        props.seedling(360, 960, 1.25, t) + props.sparkles(360, 700, 0.85, t, 7) +
        L(155, 1070, 0.68, talkExpr, 'point', amp) +
        P(565, 1070, 0.65, 'grin', 'wave') +
        (opts.title ? titleCard(opts.title, opts.titleSub || '') : '') + sign + fg(t) + '</g>';
    }
  }
}

/* Wrapper: scene + safe 2D depth overlays. opts: parallax (default on,
   false to disable), parallaxStrength, speedLines, impact, emotion
   {kind,x,y,s}, thought {x,y,txt,s}, transition (TRANSITIONS name). */
function sceneTemplate(kind, t, opts = {}) {
  const phase = clamp(opts.phase != null ? opts.phase : 0.5, 0, 1);
  let out = sceneTemplateInner(kind, t, opts);
  if (opts.speedLines) out += speedLines(t, opts.speedX || 360, opts.speedY || 700, opts.speedStrength || 1);
  if (opts.impact) out += impactBurst(t, opts.impactX || 360, opts.impactY || 660, phase);
  if (opts.emotion) out += emotionIcon(opts.emotion.kind || opts.emotion,
    opts.emotion.x || 590, opts.emotion.y || 500, t, opts.emotion.s || 1);
  if (opts.thought) out += thoughtBubble(opts.thought.x || 420, opts.thought.y || 500,
    t, opts.thought.txt || '...', opts.thought.s || 1);
  if (opts.parallax !== false) out += parallaxFg(t, phase, opts.parallaxStrength || 1);
  if (opts.transition) out += transitionOverlay(opts.transition, phase);
  return out;
}

module.exports = {
  W, H, FPS, INK,
  clamp, lerp, seg, ease, esc, F,
  character, face, camMove, CAM_MOVES, voteCard, subtitles, makeChunks,
  bg, props, sceneTemplate,
  parallaxFg, speedLines, impactBurst, emotionIcon, thoughtBubble,
  transitionOverlay, TRANSITIONS,
};
