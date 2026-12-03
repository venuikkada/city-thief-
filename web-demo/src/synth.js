// v13: sounds made in code - no audio files for the background beds (sea, rain, open air, city hum,
// crickets, birds), the police siren, fire, thunder, the temple bell and the helicopter.
// Each one is built from shaped noise, chirps and tones, tuned band by band to the level and colour of
// the recording it replaced (so the v10.4 mix stays as it was). Loops are exactly seamless.
// Pure maths (no Web Audio here), so it runs anywhere and is the same every time (seeded).
const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Filters: RBJ biquads and one-pole low / high pass. Each returns a function sample -> sample.
function bq(type, f, q, sr) {
  const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const lp1 = (f, sr) => { const k = 1 - Math.exp(-TAU * f / sr); let y = 0; return (x) => (y += k * (x - y)); };
const hp1 = (f, sr) => { const l = lp1(f, sr); return (x) => x - l(x); };
const chain = (src, ...fs) => () => { let v = src(); for (const f of fs) v = f(v); return v; };
const white = (r) => () => r() * 2 - 1;
function pink(r) {   // Paul Kellet's pink noise
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  return () => {
    const w = r() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    const o = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; return o * 0.11;
  };
}
// n samples of a steady texture as a seamless loop: the tail is cross-faded into the start (equal power).
function texture(n, sr, next, fadeS = 0.6) {
  const F = Math.min(Math.floor(fadeS * sr), n >> 2);
  for (let i = 0, w = Math.floor(0.4 * sr); i < w; i++) next();   // let the filters settle
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = next();
  for (let i = 0; i < F; i++) { const t = i / F; out[i] = out[i] * Math.sqrt(t) + next() * Math.sqrt(1 - t); }
  return out;
}
// A smooth wobble that repeats exactly every n samples (sum of a few slow sines).
function wobble(n, r, parts, depth) {
  const out = new Float32Array(n), w = parts.map((k) => [k, r() * TAU, 0.5 + r()]);
  const norm = w.reduce((s, [, , a]) => s + a, 0);
  for (let i = 0; i < n; i++) { let v = 0; for (const [k, ph, a] of w) v += a * Math.sin(TAU * k * i / n + ph); out[i] = 1 + depth * v / norm; }
  return out;
}
// Add a swell (smooth rise, then an exponential fall) into a looping envelope.
function swell(env, sr, t0, rise, fall, a) {
  const n = env.length, s0 = Math.floor(t0 * sr), len = Math.floor((rise + fall * 5) * sr);
  for (let j = 0; j < len; j++) {
    const t = j / sr, k = t < rise ? (t / rise) * (t / rise) * (3 - 2 * t / rise) : Math.exp(-(t - rise) / fall);
    env[(s0 + j) % n] += a * k;
  }
}
// A short tone (or sweep) with a smooth window, added at sample s (wraps round the loop).
function blip(buf, sr, s, dur, f0, f1, a, harm = 0, vib = 0, vibHz = 0) {
  const n = buf.length, len = Math.floor(dur * sr);
  let ph = 0;
  for (let j = 0; j < len; j++) {
    const u = j / len, f = f0 + (f1 - f0) * u + vib * Math.sin(TAU * vibHz * j / sr);
    ph += TAU * f / sr;
    const w = Math.sin(Math.PI * u); const e = w * w * (u < 0.15 ? 1 : 1 - 0.3 * (u - 0.15));
    buf[(s + j) % n] += a * e * (Math.sin(ph) + harm * Math.sin(2 * ph));
  }
}
// a * e^(-j/d) * sin(ph + w*j) added at sample s (wraps), made with a 2-pole resonator: no sin() per sample.
function ring(buf, sr, s, f, d, a, ph, len = Math.floor(d * 5)) {
  const n = buf.length, w = TAU * f / sr, r = Math.exp(-1 / d), c = 2 * r * Math.cos(w), rr = r * r;
  let y1 = a * Math.sin(ph - w) / r, y2 = a * Math.sin(ph - 2 * w) / rr;
  for (let j = 0; j < len; j++) { const y = c * y1 - rr * y2; y2 = y1; y1 = y; buf[(s + j) % n] += y; }
}
function rmsOf(chs) { let s = 0, c = 0; for (const d of chs) for (let i = 0; i < d.length; i++) { s += d[i] * d[i]; c++; } return Math.sqrt(s / c) || 1; }
// Scale to the recording's loudness (RMS in dB), with a soft limit for the rare peak.
function level(chs, db) {
  const g = Math.pow(10, db / 20) / rmsOf(chs);
  for (const d of chs) for (let i = 0; i < d.length; i++) { const v = d[i] * g; d[i] = Math.abs(v) < 0.85 ? v : Math.sign(v) * (0.85 + 0.15 * Math.tanh((Math.abs(v) - 0.85) / 0.15)); }
  return chs;
}

// ---------- the sounds ----------
// Sea on the shore: a wash that swells with each wave, foam hiss at every crest (5 waves per loop).
function sea(sr) {
  const L = 14, n = L * sr, r = rng(11), env = new Float32Array(n), crest = new Float32Array(n), K = 5;
  for (let k = 0; k < K; k++) {
    const t = k * L / K + (r() - 0.5) * 0.7, a = 0.55 + r() * 0.45, rise = 0.75 + r() * 0.4;
    swell(env, sr, t, rise, 0.55 + r() * 0.35, a);
    swell(crest, sr, t + rise * 0.8, 0.1, 0.3 + r() * 0.25, a * a);
  }
  return level([0, 1].map((ch) => {
    const rr = rng(100 + ch);
    const dull = texture(n, sr, chain(pink(rr), bq('hp', 120, 0.6, sr), lp1(1100, sr), lp1(3200, sr)));
    const foam = texture(n, sr, chain(pink(rr), bq('hp', 1600, 0.7, sr), lp1(6500, sr)));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = dull[i] * (0.035 + env[i]) + foam[i] * (0.012 + crest[i]) * 0.75;
    return out;
  }), -22.7);
}
// Steady rain: a soft hiss and many small drops hitting things (each ear different).
function rain(sr) {
  const L = 12, n = L * sr;
  return level([0, 1].map((ch) => {
    const r = rng(200 + ch), base = texture(n, sr, chain(pink(r), bq('hp', 260, 0.5, sr), lp1(5200, sr)));
    const thrum = texture(n, sr, chain(pink(r), bq('hp', 75, 0.7, sr), lp1(260, sr))), gust = wobble(n, r, [1, 2, 3, 5], 0.35);
    const drops = new Float32Array(n);
    for (let k = 0, N = 230 * L; k < N; k++) {
      const s = Math.floor(r() * n), a = (0.15 + -Math.log(1 - r() * 0.999) * 0.3) * 0.5, f = 1400 + r() * 4600, d = (0.003 + r() * 0.01) * sr, ph = r() * TAU;
      ring(drops, sr, s, f, d, a, ph, Math.floor(d * 4));
    }
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = (base[i] + thrum[i] * 0.55) * gust[i] + drops[i] * 0.18;
    return out;
  }), -22.0);
}
// Open air on a quiet street: a low, soft wind with slow gusts.
function calm(sr) {
  const L = 12, n = L * sr;
  return level([0, 1].map((ch) => {
    const r = rng(300 + ch), w = wobble(n, r, [1, 2, 3], 0.3);
    const a = texture(n, sr, chain(pink(r), bq('hp', 115, 0.7, sr), lp1(300, sr), lp1(2400, sr)));
    for (let i = 0; i < n; i++) a[i] *= w[i];
    return a;
  }), -22.4);
}
// The city far away: a low traffic rumble and a mid-band wash (tyres, voices) that rise and fall.
function city(sr) {
  const L = 12, n = L * sr;
  return level([0, 1].map((ch) => {
    const r = rng(400 + ch), wl = wobble(n, r, [1, 2, 3], 0.35), wm = wobble(n, r, [2, 3, 5, 7], 0.8);
    const low = texture(n, sr, chain(pink(r), bq('hp', 105, 0.8, sr), bq('lp', 240, 0.7, sr)));
    const mid = texture(n, sr, chain(pink(r), bq('bp', 1300, 1.1, sr), lp1(4000, sr)));
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = low[i] * wl[i] * 1.5 + mid[i] * wm[i] * 1.15;
    return out;
  }), -20.2);
}
// A night chorus of crickets: pulses every 21 ms, chirps about 4 times a second, ~3.5 kHz.
function crickets(sr) {
  const L = 9, n = L * sr, r = rng(500);
  const chs = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < 13; c++) {
    const fc = 3450 + r() * 420, amp = 0.25 + r() * 0.75, pan = r(), trill = c >= 9;
    const P = L / Math.round(L / (0.23 + r() * 0.06)), pulses = 3 + Math.floor(r() * 3), off = r() * P, pulse = 0.0205 + r() * 0.002;
    for (let t = off; t < L + off; t += trill ? pulse : P) {
      const m = trill ? 1 : pulses;
      for (let q = 0; q < m; q++) {
        const s = Math.floor((t + q * pulse) * sr) % n, a = amp * (trill ? 0.35 : 1) * (0.85 + r() * 0.3);
        blip(chs[0], sr, s, 0.012, fc, fc * 0.995, a * (1 - pan * 0.7), 1.0);
        blip(chs[1], sr, s, 0.012, fc, fc * 0.995, a * (0.3 + pan * 0.7), 1.0);
      }
    }
  }
  return level(chs.map((d, ch) => {
    const floor = texture(n, sr, chain(pink(rng(510 + ch)), lp1(150, sr)));
    for (let i = 0; i < n; i++) d[i] += floor[i] * 1.1;
    return d;
  }), -19.8);
}
// Birds by day: about one call a second at 6-9 kHz - chirps, short trills and whistles - over soft air.
function birds(sr) {
  const L = 12, n = L * sr, r = rng(600), chs = [new Float32Array(n), new Float32Array(n)];
  const at = (t, f) => { const pan = r(), a = 0.3 + r() * 0.7; f(chs[0], a * (1 - pan * 0.7)); f(chs[1], a * (0.3 + pan * 0.7)); };
  for (let k = 0; k < 14; k++) {
    const t = (k + r() * 0.8) * L / 14, s0 = Math.floor(t * sr), kind = r();
    if (kind < 0.5) {   // a chirp, 2-4 times (a third of them lower: sparrows)
      const reps = 2 + Math.floor(r() * 3), f0 = r() < 0.35 ? 3600 + r() * 1600 : 6000 + r() * 1800, f1 = f0 + (r() < 0.5 ? 1 : -1) * (600 + r() * 1200), d = 0.04 + r() * 0.05, gap = 0.07 + r() * 0.06;
      at(t, (buf, a) => { for (let q = 0; q < reps; q++) blip(buf, sr, s0 + Math.floor(q * (d + gap) * sr), d, f0, f1, a, 0.08); });
    } else if (kind < 0.8) {   // a quick trill
      const m = 6 + Math.floor(r() * 7), rate = 25 + r() * 10, f0 = 7800 + r() * 900;
      at(t, (buf, a) => { for (let q = 0; q < m; q++) blip(buf, sr, s0 + Math.floor(q / rate * sr), 0.016, f0, f0 - 700, a * 0.8, 0.05); });
    } else {   // a whistle with a wobble (now and then a low one)
      const f0 = r() < 0.45 ? 2000 + r() * 900 : 6400 + r() * 1100, d = 0.15 + r() * 0.1;
      at(t, (buf, a) => blip(buf, sr, s0, d, f0, f0 + 300, a * 0.7, 0.05, 180, 28));
    }
  }
  for (let k = 0; k < 45; k++) {   // far-away birds all round: soft chirps that fill the gaps
    const s0 = Math.floor(r() * n), f0 = 5200 + r() * 3400, d = 0.03 + r() * 0.05, a = 0.06 + r() * 0.12, pan = r();
    blip(chs[0], sr, s0, d, f0, f0 + (r() - 0.5) * 1600, a * (1 - pan * 0.7), 0.05);
    blip(chs[1], sr, s0, d, f0, f0 + (r() - 0.5) * 1600, a * (0.3 + pan * 0.7), 0.05);
  }
  return level(chs.map((d, ch) => {
    const air = texture(n, sr, chain(pink(rng(610 + ch)), hp1(90, sr), lp1(500, sr)));
    for (let i = 0; i < n; i++) d[i] += air[i] * 0.09;
    return d;
  }), -22.0);
}
// Police siren: a wail - a quick rise to 960 Hz, a slow climb to 1280 Hz, then down to 650 Hz.
function siren(sr) {
  const f = (t) => t < 0.35 ? 610 + 350 * Math.sin((t / 0.35) * Math.PI / 2) : t < 3.25 ? 960 + 320 * (1 - Math.pow(1 - (t - 0.35) / 2.9, 1.6)) : 610 + 670 * (0.5 + 0.5 * Math.cos(Math.PI * (t - 3.25) / 1.4));
  const T = 4.75, max = Math.floor(T * sr + sr * 0.01), out = new Float32Array(max);
  let ph = 0, end = max;
  for (let i = 0; i < max; i++) {
    const fi = f(i / sr), loud = 0.55 + 0.45 * Math.min(1, Math.max(0, (fi - 600) / 600));
    out[i] = loud * (Math.sin(ph) + 0.05 * Math.sin(2 * ph) + 0.022 * Math.sin(3 * ph));
    const nph = ph + TAU * f(i / sr) / sr;
    if (i > T * sr - sr * 0.004 && Math.floor(nph / TAU) > Math.floor(ph / TAU)) { end = i + 1; break; }   // stop on a full turn: seamless
    ph = nph;
  }
  return level([out.slice(0, end)], -13.8);
}
// A fire: a broad roar that flickers, light crackles and a pop now and then.
function fire(sr) {
  const L = 6, n = L * sr, r = rng(700), w = wobble(n, r, [3, 5, 8, 13], 0.35);
  const roar = texture(n, sr, chain(pink(r), hp1(30, sr), lp1(1300, sr)));
  const crack = new Float32Array(n), hp = bq('hp', 1500, 0.7, sr), wn = white(r);
  for (let k = 0; k < 40 * L; k++) {
    const s = Math.floor(r() * n), big = r() < 0.08, a = (big ? 1.6 : 0.25 + r() * 0.5), d = (big ? 0.006 : 0.0015 + r() * 0.003) * sr;
    for (let j = 0, m = Math.floor(d * 5); j < m; j++) crack[(s + j) % n] += a * Math.exp(-j / d) * wn();
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = roar[i] * w[i] + hp(crack[i]) * 0.35;
  return level([out], -20.8);
}
// Thunder: a crack, then the rolling rumble (its loudness follows the recording it replaced).
const THUNDER_ENV = [0.015, 0.109, 0.032, 0.049, 0.079, 0.152, 0.176, 0.122, 0.102, 0.155, 0.125, 0.109, 0.081, 0.095, 0.084, 0.077, 0.053, 0.115, 0.059, 0.034, 0.019, 0.058, 0.032, 0.021, 0.04, 0.035, 0.015, 0.016, 0.06, 0.04, 0.053, 0.025, 0.059, 0.033, 0.029, 0.021, 0.031, 0.015, 0.013, 0.008, 0.01, 0.004, 0.01, 0.008, 0.005, 0.002, 0.001, 0.001];
function thunder(sr) {
  const n = Math.floor(4.9 * sr), r = rng(800), out = new Float32Array(n);
  const rumble = chain(white(r), lp1(260, sr), bq('lp', 750, 0.7, sr), bq('hp', 70, 0.7, sr)), crack = chain(white(r), lp1(2200, sr), hp1(300, sr));
  for (let i = 0; i < n; i++) {
    const p = i / sr / 0.1, k = Math.min(THUNDER_ENV.length - 2, Math.floor(p)), e = THUNDER_ENV[k] + (THUNDER_ENV[k + 1] - THUNDER_ENV[k]) * (p - k);
    const tc = i / sr - 0.1, ce = tc > 0 ? Math.exp(-tc / 0.05) * Math.min(1, tc / 0.004) : 0;
    out[i] = rumble() * e * 14 + crack() * ce * 1.1;
  }
  return level([out], -23.8);
}
// Temple bell: rung five times; bronze partials (measured from the old recording), high ones die first.
const BELL = [[65, 0.35, 2.5], [105, 0.3, 2.2], [560, 0.27, 1.4], [624, 0.14, 1.3], [1435, 0.48, 3.0], [1741, 1.0, 0.75], [1914, 0.98, 2.6], [2396, 0.5, 0.6], [2875, 0.8, 0.6], [2894, 0.3, 0.9], [3378, 0.5, 0.5], [4130, 0.4, 0.45], [5138, 0.5, 0.35], [6890, 0.4, 0.25]];
function bell(sr) {
  const n = Math.floor(4.5 * sr), r = rng(900), out = new Float32Array(n), wn = white(r), hp = bq('hp', 5000, 0.7, sr);
  for (const [t0, s] of [[0.05, 0.3], [0.78, 0.7], [1.2, 1.0], [1.78, 0.95], [2.95, 0.4]]) {
    const i0 = Math.floor(t0 * sr);
    for (const [f, a, tau] of BELL) {
      const ph = r() * TAU, df = (r() - 0.5) * 1.6, len = Math.min(n - i0, Math.floor(tau * 7 * sr));
      ring(out, sr, i0, f, tau * sr, s * a * 0.5, ph, len); ring(out, sr, i0, f + df, tau * sr, s * a * 0.5, ph, len);
    }
    const room = bq('bp', 900, 0.5, sr), room2 = bq('bp', 280, 0.6, sr);
    for (let j = 0, m = Math.floor(0.9 * sr); j < m && i0 + j < n; j++) { const t = j / sr; out[i0 + j] += s * (1.4 * hp(wn()) * Math.exp(-t / 0.01) + 1.6 * room(wn()) * Math.exp(-t / 0.3) + 1.2 * room2(wn()) * Math.exp(-t / 0.35)); }
  }
  for (let i = 0; i < n; i++) out[i] *= Math.min(1, (n - i) / (0.25 * sr));   // ends in silence
  return level([out], -22.4);
}
// Helicopter: rotor thumps 16.7 times a second (blade pass), a turbine whine and air hiss. 70 thumps = one loop.
function heli(sr) {
  const P = 0.06, n = Math.round(70 * P * sr), r = rng(1000), wn = white(r), thump = new Float32Array(n * 2), pe = new Float32Array(n);
  for (let k = 0; k < 140; k++) {
    const s = Math.round(k * P * sr), a = 0.8 + r() * 0.4, d = 0.016 * sr;
    for (let j = 0, m = Math.floor(d * 5); j < m && s + j < 2 * n; j++) { thump[s + j] += a * Math.exp(-j / d) * wn(); if (k < 70) pe[(s + j) % n] += Math.exp(-j / d); }
  }
  const f1 = bq('bp', 200, 0.6, sr), f2 = lp1(1100, sr), body = new Float32Array(n);
  for (let i = 0; i < 2 * n; i++) { const v = f2(f1(thump[i])); if (i >= n) body[i - n] = v; }   // the second turn: filters settled, still seamless
  const hiss = texture(n, sr, chain(pink(r), bq('hp', 1600, 0.7, sr), lp1(9000, sr)));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / sr; out[i] = body[i] * 2.4 + hiss[i] * (0.5 + 0.35 * pe[i]) * 0.55 + 0.05 * Math.sin(TAU * (2567 / 4.2) * t) + 0.015 * Math.sin(TAU * (5134 / 4.2) * t); }
  return level([out], -13.1);
}

// name -> how it is made. sr: its own sample rate (the browser plays it at any rate).
export const SYNTH = {
  amb_sea: { sr: 24000, make: sea }, amb_rain: { sr: 32000, make: rain }, amb_calm: { sr: 22050, make: calm },
  amb_city: { sr: 22050, make: city }, amb_crickets: { sr: 24000, make: crickets }, amb_birds: { sr: 24000, make: birds },
  siren: { sr: 22050, make: siren }, fire: { sr: 22050, make: fire }, thunder: { sr: 22050, make: thunder },
  bell: { sr: 22050, make: bell }, heli: { sr: 22050, make: heli },
};
export function synthesize(name) { const s = SYNTH[name]; return s ? { sr: s.sr, data: s.make(s.sr) } : null; }
