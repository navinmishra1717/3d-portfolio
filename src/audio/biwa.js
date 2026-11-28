// An original biwa phrase, synthesised in JavaScript.
// The biwa is a Japanese short-necked lute played with a large plectrum (bachi):
// a hard percussive strike, a buzzing "sawari" timbre, and pitch bends made by
// pressing the string behind its tall frets. This phrase is ~4.5 s long:
//   strike "be-ben" (strummed open strings) → two quick notes → a long bent note.

import { mulberry32 } from '../world/rng.js';

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One plucked biwa string. bend: { to: ratio, at: s, over: s } */
function note(out, sr, start, f0, dur, { strength = 1, bend = null, rand }) {
  const n = Math.floor(dur * sr);
  const i0 = Math.floor(start * sr);
  const H = 12;
  const phases = new Float64Array(H);
  const amps = new Float64Array(H);
  const decays = new Float64Array(H);
  const pluckPos = 0.18; // near the bridge → bright, nasal
  for (let h = 1; h <= H; h++) {
    amps[h - 1] = (Math.abs(Math.sin(Math.PI * h * pluckPos)) / Math.pow(h, 0.75)) * (0.9 + rand() * 0.2);
    decays[h - 1] = 1.1 + 0.42 * h;
  }
  let lp = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) {
    const t = i / sr;
    let ratio = 1 + 0.006 * Math.exp(-t * 25); // hard strike pulls the pitch sharp for an instant
    if (bend) ratio *= 1 + (bend.to - 1) * smooth(bend.at, bend.at + bend.over, t);
    let y = 0;
    for (let h = 1; h <= H; h++) {
      const fh = f0 * ratio * h * Math.sqrt(1 + 0.0005 * h * h); // slight inharmonicity
      phases[h - 1] += (2 * Math.PI * fh) / sr;
      y += amps[h - 1] * Math.exp(-decays[h - 1] * t) * Math.sin(phases[h - 1]);
    }
    // Sawari: the string buzzes against the fret while it is loud.
    const buzz = Math.tanh(y * 3.2) * 0.32;
    // Bachi: the plectrum's wooden thwack.
    lp = lp * 0.6 + (rand() * 2 - 1) * 0.4;
    const click = t < 0.03 ? lp * Math.exp(-t * 160) * 1.4 : 0;
    const env = Math.min(1, i / 24) * (i > n - 2000 ? (n - i) / 2000 : 1);
    out[i0 + i] += (y * 0.55 + buzz + click) * strength * env;
  }
}

/** Returns { left, right, sampleRate } for the phrase. */
export function renderBiwaPhrase(sr = 44100) {
  const len = Math.floor(sr * 5.2);
  const dry = new Float32Array(len);
  const rand = mulberry32(908);
  const D2 = 73.42;
  const A2 = 110.0;
  const D3 = 146.83;
  const Eb3 = 155.56;
  const Bb2 = 116.54;
  // "be-" : strummed open strings, low to high
  note(dry, sr, 0.0, D2, 2.6, { strength: 1.0, rand });
  note(dry, sr, 0.028, A2, 2.4, { strength: 0.9, rand });
  note(dry, sr, 0.056, D3, 2.2, { strength: 0.85, rand });
  // "-ben" : the answering strike
  note(dry, sr, 0.34, A2, 1.8, { strength: 0.8, rand });
  note(dry, sr, 0.37, D3, 1.6, { strength: 0.75, rand });
  // Two quick notes
  note(dry, sr, 1.05, Eb3, 0.9, { strength: 0.7, rand });
  note(dry, sr, 1.38, D3, 0.9, { strength: 0.65, rand });
  // The long note, pressed up a semitone behind the fret
  note(dry, sr, 1.9, A2, 3.2, { strength: 0.9, bend: { to: Bb2 / A2, at: 0.45, over: 0.5 }, rand });

  // A small dark hall: a few decaying echoes, slightly different per side.
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = dry[i];
    right[i] = dry[i];
  }
  for (const [buf, taps] of [
    [left, [[0.113, 0.28], [0.241, 0.18], [0.389, 0.1], [0.61, 0.06]]],
    [right, [[0.127, 0.27], [0.263, 0.17], [0.41, 0.1], [0.67, 0.05]]],
  ]) {
    for (const [d, g] of taps) {
      const off = Math.floor(d * sr);
      for (let i = len - 1; i >= off; i--) buf[i] += dry[i - off] * g;
    }
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  const k = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < len; i++) {
    left[i] *= k;
    right[i] *= k;
  }
  // Fade the tail to silence
  const fade = Math.floor(sr * 0.6);
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    left[len - 1 - i] *= g;
    right[len - 1 - i] *= g;
  }
  return { left, right, sampleRate: sr };
}
