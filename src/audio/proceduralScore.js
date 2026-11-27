// An original 30-second instrumental loop, synthesised in JavaScript.
// Every voice is written modulo the buffer length, so note tails wrap around
// to the start: the loop is seamless by construction (no clicks, no gaps).
//
// Palette: low drone, koto-like plucked strings (Karplus–Strong) on the
// Japanese "In" scale, a breathy flute line, and soft taiko hits.

import { mulberry32 } from '../world/rng.js';

const SR = 44100;
const LENGTH_S = 30;
const BPM = 80; // 40 beats = exactly 30 s
const BEAT = 60 / BPM;

// In (miyako-bushi) scale on D: D Eb G A Bb
const SCALE = [0, 1, 5, 7, 8];
const D3 = 146.83;
const note = (degree, octave = 0) => {
  const oct = Math.floor(degree / SCALE.length);
  const idx = ((degree % SCALE.length) + SCALE.length) % SCALE.length;
  return D3 * Math.pow(2, (SCALE[idx] + 12 * (oct + octave)) / 12);
};

function addWrapped(buf, start, samples, gain = 1) {
  const N = buf.length;
  let i0 = ((Math.round(start) % N) + N) % N;
  for (let i = 0; i < samples.length; i++) {
    buf[i0] += samples[i] * gain;
    if (++i0 >= N) i0 = 0;
  }
}

function pluck(freq, dur, rand, brightness = 0.5) {
  const n = Math.floor(dur * SR);
  const period = Math.max(2, Math.round(SR / freq));
  const ring = new Float32Array(period).map(() => rand() * 2 - 1);
  const out = new Float32Array(n);
  let idx = 0;
  const damping = 0.996 - (1 - brightness) * 0.004;
  for (let i = 0; i < n; i++) {
    const next = (idx + 1) % period;
    const v = ring[idx];
    ring[idx] = damping * 0.5 * (v + ring[next]);
    out[i] = v;
    idx = next;
  }
  // Short attack fade to avoid a click; tail fade at the end.
  for (let i = 0; i < Math.min(64, n); i++) out[i] *= i / 64;
  for (let i = 0; i < Math.min(2000, n); i++) out[n - 1 - i] *= i / 2000;
  return out;
}

function taiko(dur, rand, pitch = 58) {
  const n = Math.floor(dur * SR);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = pitch * (1 + 1.6 * Math.exp(-t * 28));
    phase += (2 * Math.PI * f) / SR;
    const body = Math.sin(phase) * Math.exp(-t * 5.5);
    const skin = (rand() * 2 - 1) * Math.exp(-t * 60) * 0.35;
    out[i] = (body + skin) * Math.min(1, i / 40);
  }
  return out;
}

function flute(freq, dur, rand) {
  const n = Math.floor(dur * SR);
  const out = new Float32Array(n);
  let phase = 0;
  let noise = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.6);
    const vib = 1 + 0.006 * Math.sin(2 * Math.PI * 5.2 * t) * Math.min(1, t / 0.8);
    phase += (2 * Math.PI * freq * vib) / SR;
    noise = noise * 0.86 + (rand() * 2 - 1) * 0.14; // breathy, low-passed noise
    out[i] = (Math.sin(phase) * 0.7 + Math.sin(phase * 2) * 0.12 + noise * 0.35) * env;
  }
  return out;
}

/** Returns { left, right } Float32Arrays of exactly 30 s at 44.1 kHz. */
export function renderScore() {
  const N = SR * LENGTH_S;
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const rand = mulberry32(2024);

  // Drone: frequencies chosen with whole cycles per 30 s so the loop point is continuous.
  const snap = (f) => Math.round(f * LENGTH_S) / LENGTH_S;
  const drones = [
    [snap(73.4), 0.11],
    [snap(110.0), 0.06],
    [snap(146.8), 0.035],
  ];
  const lfo = (2 * Math.PI) / LENGTH_S; // one breath per loop
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let s = 0;
    for (const [f, g] of drones) {
      const ph = 2 * Math.PI * f * t;
      s += g * (Math.sin(ph) + 0.3 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph));
    }
    const swell = 0.75 + 0.25 * Math.sin(lfo * t * 2);
    L[i] += s * swell;
    R[i] += s * swell * (0.92 + 0.08 * Math.sin(lfo * t * 4));
  }

  // Koto-like plucked melody: a deterministic phrase over 40 beats.
  const phrase = [
    [0, 4, 1.5], [2, 6, 1], [3.5, 5, 0.5], [4, 7, 2], [6, 4, 1], [8, 8, 1.5], [9.5, 7, 0.5], [10, 5, 2],
    [12, 4, 1], [13, 3, 1], [14, 2, 2], [16, 4, 1.5], [17.5, 6, 0.5], [18, 7, 2], [20, 9, 1], [21, 8, 1],
    [22, 7, 2], [24, 5, 1.5], [25.5, 4, 0.5], [26, 2, 2], [28, 4, 1], [29, 5, 1], [30, 7, 3], [33, 6, 1],
    [34, 4, 2], [36, 2, 1], [37, 1, 1], [38, 0, 2],
  ];
  for (const [beat, degree] of phrase) {
    const f = note(degree, 1);
    const s = pluck(f, 3.2, rand, 0.65);
    const pan = 0.5 + Math.sin(beat * 0.9) * 0.3;
    addWrapped(L, beat * BEAT * SR, s, 0.22 * (1 - pan * 0.5));
    addWrapped(R, beat * BEAT * SR + 180, s, 0.22 * (0.5 + pan * 0.5)); // tiny delay = width
    // Echo
    addWrapped(L, (beat + 0.75) * BEAT * SR, s, 0.07);
    addWrapped(R, (beat + 1.0) * BEAT * SR, s, 0.07);
  }
  // Low strings: root movement every 8 beats
  for (const [beat, degree] of [[0, 0], [8, -2], [16, 0], [24, -3], [32, -1]]) {
    const s = pluck(note(degree, 0), 4.5, rand, 0.3);
    addWrapped(L, beat * BEAT * SR, s, 0.16);
    addWrapped(R, beat * BEAT * SR + 90, s, 0.16);
  }
  // Flute: long breaths in the second half of each 20-beat phrase
  for (const [beat, degree, len] of [[10, 7, 5], [15.5, 8, 4], [30, 9, 4.5], [35, 7, 4.5]]) {
    const s = flute(note(degree, 1), len * BEAT, rand);
    addWrapped(L, beat * BEAT * SR, s, 0.08);
    addWrapped(R, beat * BEAT * SR + 300, s, 0.1);
  }
  // Taiko: sparse, heavy
  for (const [beat, g, p] of [[0, 0.5, 56], [3, 0.25, 64], [8, 0.4, 56], [16, 0.5, 52], [19, 0.25, 64], [24, 0.45, 56], [32, 0.5, 52], [35, 0.2, 66], [36.5, 0.3, 60]]) {
    const s = taiko(2.2, rand, p);
    addWrapped(L, beat * BEAT * SR, s, g);
    addWrapped(R, beat * BEAT * SR, s, g);
  }

  // Simple wrapped feedback-delay "hall" (also modulo, so it stays seamless).
  for (const [buf, d1, d2] of [[L, 0.137, 0.291], [R, 0.149, 0.313]]) {
    const copy = buf.slice();
    for (const [delay, g] of [[d1, 0.22], [d2, 0.15], [d1 + d2, 0.09], [0.61, 0.06]]) {
      const off = Math.floor(delay * SR);
      for (let i = 0; i < N; i++) buf[(i + off) % N] += copy[i] * g;
    }
  }

  // Normalise gently
  let peak = 0;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const k = peak > 0 ? 0.85 / peak : 1;
  for (let i = 0; i < N; i++) {
    L[i] *= k;
    R[i] *= k;
  }
  return { left: L, right: R, sampleRate: SR };
}
