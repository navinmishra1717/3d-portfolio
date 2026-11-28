// Paints the procedural kit textures off the main thread and sends back raw
// RGBA pixels (transferred, not copied). The main thread wraps them in textures.
import { PAINTERS } from './textureArt.js';

self.onmessage = () => {
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('OffscreenCanvas unavailable');
    const images = [];
    const ids = new Map(); // a canvas used by two slots is sent once
    const groups = {};
    for (const [name, paint] of Object.entries(PAINTERS)) {
      groups[name] = {};
      for (const [slot, { canvas, srgb, repeat }] of Object.entries(paint())) {
        if (!ids.has(canvas)) {
          const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
          ids.set(canvas, images.length);
          images.push({ width: canvas.width, height: canvas.height, buffer: data.buffer });
        }
        groups[name][slot] = { image: ids.get(canvas), srgb, repeat };
      }
    }
    self.postMessage({ groups, images }, images.map((i) => i.buffer));
  } catch (err) {
    self.postMessage({ error: err?.message || String(err) });
  }
};
