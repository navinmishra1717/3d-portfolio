import * as THREE from 'three';
import { mulberry32 } from '../world/rng.js';

// Original procedural textures, painted on canvas at startup.
// Each returns { map, normalMap?, roughnessMap?, emissiveMap? }.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

// Smooth periodic value noise (tileable over [0, period)).
function makeNoise(seed, period) {
  const rand = mulberry32(seed);
  const table = new Float32Array(period * period).map(() => rand());
  const at = (x, y) => table[(((y % period) + period) % period) * period + (((x % period) + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi);
    const b = at(xi + 1, yi);
    const c = at(xi, yi + 1);
    const d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** Builds a tangent-space normal map from a height field (Float32Array, 0..1). */
function normalFromHeight(height, w, h, strength = 2) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const H = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(canvas, { srgb: false });
}

// ─── Wood: dark reddish timber, grain along U ───────────────────────────────
function woodTexture() {
  const w = 1024;
  const h = 256;
  const n1 = makeNoise(11, 64);
  const n2 = makeNoise(29, 64);
  const height = new Float32Array(w * h);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const rough = makeCanvas(w, h);
  const rctx = rough.getContext('2d');
  const rimg = rctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      // Grain: stretched noise warps ring lines running along U.
      const warp = n1(u * 6, v * 10) * 2.2 + n2(u * 24, v * 4) * 0.35;
      const rings = Math.sin((v * 34 + warp) * Math.PI);
      const fine = n2(u * 160, v * 90);
      const grain = Math.pow(Math.abs(rings), 0.45);
      const g = 0.55 + grain * 0.32 + fine * 0.13;
      height[y * w + x] = 1 - grain * 0.6 - fine * 0.25;
      const i = (y * w + x) * 4;
      img.data[i] = 112 * g;
      img.data[i + 1] = 52 * g;
      img.data[i + 2] = 30 * g;
      img.data[i + 3] = 255;
      const r = 150 + (1 - grain) * 70 + fine * 30;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = r;
      rimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return {
    map: toTexture(canvas),
    roughnessMap: toTexture(rough, { srgb: false }),
    normalMap: normalFromHeight(height, w, h, 1.6),
  };
}

// ─── Shoji: kumiko lattice + washi paper. One canvas = one 0.9 × 1.8 m panel ──
function shojiTexture() {
  const w = 256;
  const h = 512;
  const fiber = makeNoise(5, 64);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const emissive = makeCanvas(w, h);
  const ectx = emissive.getContext('2d');
  const img = ctx.createImageData(w, h);
  const eimg = ectx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const f = fiber(x / 9, y / 3) * 0.6 + fiber(x / 2.5, y / 14) * 0.4;
      const glow = 0.82 + f * 0.18;
      const i = (y * w + x) * 4;
      img.data[i] = 238 * glow;
      img.data[i + 1] = 220 * glow;
      img.data[i + 2] = 186 * glow;
      img.data[i + 3] = 255;
      eimg.data[i] = 255 * glow;
      eimg.data[i + 1] = 236 * glow;
      eimg.data[i + 2] = 205 * glow;
      eimg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ectx.putImageData(eimg, 0, 0);

  const kickTop = h * 0.83;
  const drawLattice = (c, wood) => {
    c.fillStyle = wood;
    const frame = 12;
    c.fillRect(0, 0, w, frame);
    c.fillRect(0, 0, frame, h);
    c.fillRect(w - frame, 0, frame, h);
    c.fillRect(0, kickTop, w, h - kickTop); // koshi-ita kick panel
    const bar = 4;
    for (let k = 1; k < 4; k++) c.fillRect((w / 4) * k - bar / 2, 0, bar, kickTop);
    for (let k = 1; k < 8; k++) c.fillRect(0, (kickTop / 8) * k - bar / 2, w, bar);
  };
  drawLattice(ctx, '#3b1d12');
  drawLattice(ectx, '#000000');
  // A little grain on the kick panel
  ctx.globalAlpha = 0.25;
  for (let k = 0; k < 30; k++) {
    ctx.fillStyle = k % 2 ? '#2a130b' : '#57301d';
    ctx.fillRect(0, kickTop + Math.random() * (h - kickTop), w, 1);
  }
  ctx.globalAlpha = 1;
  return { map: toTexture(canvas), emissiveMap: toTexture(emissive) };
}

// ─── Tatami: woven igusa with dark heri border, long axis along U ───────────
function tatamiTexture() {
  const w = 512;
  const h = 256;
  const n = makeNoise(17, 32);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const weave = 0.75 + 0.25 * Math.sin(y * 1.6) * (0.6 + n(x / 40, y / 6) * 0.4);
      const stitch = x % 32 < 2 ? 0.82 : 1;
      const tone = n(x / 60, y / 30) * 0.12;
      const g = weave * stitch * (0.9 + tone);
      height[y * w + x] = weave * stitch;
      const i = (y * w + x) * 4;
      img.data[i] = 150 * g;
      img.data[i + 1] = 136 * g;
      img.data[i + 2] = 78 * g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  // Heri (cloth border) along both long edges
  const heri = 16;
  ctx.fillStyle = '#1c1712';
  ctx.fillRect(0, 0, w, heri);
  ctx.fillRect(0, h - heri, w, heri);
  ctx.fillStyle = 'rgba(140,100,50,0.35)';
  for (let x = 0; x < w; x += 12) {
    ctx.fillRect(x, 5, 6, 2);
    ctx.fillRect(x + 6, h - 8, 6, 2);
  }
  for (let y of [0, 1, heri - 1, h - heri, h - 2, h - 1]) for (let x = 0; x < w; x++) height[y * w + x] = 0.3;
  return { map: toTexture(canvas), normalMap: normalFromHeight(height, w, h, 1.2) };
}

// ─── Roof tiles: rounded rows of dark kawara ───────────────────────────────
function roofTexture() {
  const w = 256;
  const h = 256;
  const n = makeNoise(41, 16);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = Math.sin(((x % 64) / 64) * Math.PI);
      const row = (y % 64) / 64;
      const lip = row > 0.9 ? 0.55 : 1;
      const hgt = col * (0.6 + row * 0.4) * lip;
      height[y * w + x] = hgt;
      const g = (0.35 + hgt * 0.5) * (0.9 + n(x / 20, y / 20) * 0.2);
      const i = (y * w + x) * 4;
      img.data[i] = 70 * g;
      img.data[i + 1] = 62 * g;
      img.data[i + 2] = 60 * g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTexture(canvas), normalMap: normalFromHeight(height, w, h, 3) };
}

// ─── Plaster: warm limewash for walls between timber ───────────────────────
function plasterTexture() {
  const w = 256;
  const h = 256;
  const n = makeNoise(77, 32);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = 0.86 + n(x / 18, y / 18) * 0.1 + n(x / 4, y / 4) * 0.04;
      const i = (y * w + x) * 4;
      img.data[i] = 214 * g;
      img.data[i + 1] = 196 * g;
      img.data[i + 2] = 168 * g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTexture(canvas) };
}

// ─── Lantern paper: andon frame + ribs (uses the box's own 0..1 UVs) ───────
function lanternTexture() {
  const w = 128;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.6);
  grad.addColorStop(0, '#fff6df');
  grad.addColorStop(1, '#f0b878');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2b140b';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillRect(0, 0, 6, h);
  ctx.fillRect(w - 6, 0, 6, h);
  ctx.globalAlpha = 0.25;
  for (let y = 24; y < h - 16; y += 22) ctx.fillRect(6, y, w - 12, 2);
  ctx.globalAlpha = 1;
  return { map: toTexture(canvas, { repeat: false }), emissiveMap: toTexture(canvas, { repeat: false }) };
}

let cache = null;
export function getTextures() {
  if (!cache) {
    cache = {
      wood: woodTexture(),
      shoji: shojiTexture(),
      tatami: tatamiTexture(),
      roof: roofTexture(),
      plaster: plasterTexture(),
      lantern: lanternTexture(),
    };
  }
  return cache;
}
