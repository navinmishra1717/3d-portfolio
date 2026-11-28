// The castle's global orientation. Everything architectural lives inside one
// group rotated about the shaft axis by `angle`; each biwa strike turns it 90°.
// "Canonical" coordinates are inside that group, "world" coordinates are after it.
export const worldFrame = {
  angle: 0,
  turning: false,
  group: null, // THREE.Group set by <WorldFrame/>
};

/** Canonical (castle) → world. Same convention as three.js rotation.y. */
export function canonicalToWorld(x, z) {
  const c = Math.cos(worldFrame.angle);
  const s = Math.sin(worldFrame.angle);
  return [x * c + z * s, -x * s + z * c];
}

/** World → canonical (castle). */
export function worldToCanonical(x, z) {
  const c = Math.cos(worldFrame.angle);
  const s = Math.sin(worldFrame.angle);
  return [x * c - z * s, x * s + z * c];
}
