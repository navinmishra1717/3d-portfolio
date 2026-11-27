// Deterministic seeded randomness so every visitor sees the same castle.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed) {
  const r = mulberry32(seed);
  const rng = {
    next: r,
    range: (min, max) => min + (max - min) * r(),
    int: (min, max) => Math.floor(min + (max - min + 1) * r()),
    chance: (p) => r() < p,
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    sign: () => (r() < 0.5 ? -1 : 1),
    weighted: (entries) => {
      // entries: [[value, weight], ...]
      const total = entries.reduce((s, e) => s + e[1], 0);
      let x = r() * total;
      for (const [value, weight] of entries) {
        if ((x -= weight) <= 0) return value;
      }
      return entries[entries.length - 1][0];
    },
  };
  return rng;
}
