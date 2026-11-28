import * as THREE from 'three';
import { PAINTERS } from './textureArt.js';

// Kit textures (see textureArt.js for the painting). They are painted in a
// Web Worker so the intro stays smooth; browsers without OffscreenCanvas paint
// on the main thread, one texture per task.
// getTextures() returns { wood: { map, normalMap, roughnessMap }, shoji: …, … }.

function toTexture(source, { srgb = true, repeat = true } = {}) {
  // Plain Texture (not DataTexture) so ImageData uploads exactly like the old
  // CanvasTexture did, including flipY.
  const t = new THREE.Texture(source);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

function wrapPainted(painted) {
  const out = {};
  for (const [slot, { canvas, srgb, repeat }] of Object.entries(painted)) out[slot] = toTexture(canvas, { srgb, repeat });
  return out;
}

function paintInWorker() {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./textures.worker.js', import.meta.url), { type: 'module' });
    const done = (fn, value) => {
      worker.terminate();
      fn(value);
    };
    worker.onmessage = ({ data }) => {
      if (data.error) return done(reject, new Error(data.error));
      const images = data.images.map(({ width, height, buffer }) => new ImageData(new Uint8ClampedArray(buffer), width, height));
      const result = {};
      for (const [name, slots] of Object.entries(data.groups)) {
        result[name] = {};
        for (const [slot, { image, srgb, repeat }] of Object.entries(slots)) result[name][slot] = toTexture(images[image], { srgb, repeat });
      }
      done(resolve, result);
    };
    worker.onerror = (e) => {
      e.preventDefault?.();
      done(reject, new Error(e.message || 'texture worker failed'));
    };
    worker.postMessage('paint');
  });
}

async function paintOnMainThread() {
  const result = {};
  for (const [name, paint] of Object.entries(PAINTERS)) {
    await new Promise((r) => setTimeout(r, 0));
    result[name] = wrapPainted(paint());
  }
  return result;
}

let cache = null;
let loading = null;

/** Starts painting (once) and resolves when every texture is ready. */
export function loadTextures() {
  if (!loading) {
    loading = paintInWorker()
      .catch((err) => {
        console.info('[castle] painting textures on the main thread:', err.message);
        return paintOnMainThread();
      })
      .then((t) => (cache = t));
  }
  return loading;
}

export function getTextures() {
  if (!cache) {
    // Safety net only: normally loadTextures() has finished before the scene mounts.
    cache = {};
    for (const [name, paint] of Object.entries(PAINTERS)) cache[name] = wrapPainted(paint());
  }
  return cache;
}
