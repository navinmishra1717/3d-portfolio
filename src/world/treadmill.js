import { WORLD } from '../config/constants.js';

const C = WORLD.CHUNK_HEIGHT;
const P = WORLD.PERIOD_CHUNKS;

/**
 * Keeps the six strata arranged around the camera. Each stratum object is
 * rendered at most once; it is moved to whichever unwrapped chunk slot n
 * (n mod 6 = its index) currently falls inside the visible window.
 * Called by the player controller right after it moves, so a wrap-around
 * teleport and the re-placement happen in the same frame (no visible seam).
 */
export const treadmill = {
  groups: new Array(P).fill(null),
  slots: new Array(P).fill(null), // unwrapped n currently used by each variant (or null)
  chunks: new Array(P).fill(null), // generated chunk data (for anchors)
  warmup: 0, // frames to keep everything visible (GPU upload / shader warm-up)

  register(index, group, data) {
    this.groups[index] = group;
    this.chunks[index] = data;
  },

  unregister(index) {
    this.groups[index] = null;
    this.chunks[index] = null;
  },

  update(cameraY) {
    if (this.warmup > 0) {
      this.warmup--;
      this.groups.forEach((g, i) => {
        if (!g) return;
        g.visible = true;
        g.position.y = -i * C;
      });
      return;
    }
    const n0 = Math.floor(-cameraY / C);
    for (let v = 0; v < P; v++) {
      const g = this.groups[v];
      if (!g) continue;
      let slot = null;
      for (let n = n0 - WORLD.CHUNKS_ABOVE; n <= n0 + WORLD.CHUNKS_BELOW; n++) {
        if (((n % P) + P) % P === v) {
          slot = n;
          break;
        }
      }
      this.slots[v] = slot;
      if (slot === null) {
        g.visible = false;
      } else {
        g.visible = true;
        g.position.y = -slot * C;
      }
    }
  },

  /** Light anchors of visible strata, in world space. */
  *visibleAnchors() {
    for (let v = 0; v < P; v++) {
      const slot = this.slots[v];
      const data = this.chunks[v];
      if (slot === null || !data) continue;
      const oy = -slot * C;
      for (let i = 0; i < data.anchors.length; i++) {
        const a = data.anchors[i];
        yield { key: `${v}:${slot}:${i}`, x: a.x, y: a.y + oy, z: a.z, strength: a.strength, color: a.color };
      }
    }
  },
};

// Anchors registered by portfolio chambers (canonical world coordinates).
export const roomAnchors = new Map();
