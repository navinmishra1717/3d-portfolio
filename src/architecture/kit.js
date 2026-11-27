// Procedural Japanese architecture kit.
// Every builder writes into an ArchBatch in the batch's current local frame.
// Conventions: Y up, metres, the "front" of an element faces +Z (toward the shaft
// or the viewer), rooms extend from z = 0 back to z = -depth, floors sit at y = 0.

const HALF_PI = Math.PI / 2;

// ─── Primitives ──────────────────────────────────────────────────────────────

export function woodenBeam(b, { from, to, width = 0.24, height = 0.3, kind = 'wood', tone = 1 }) {
  b.span(kind, from, to, width, height, tone);
}

export function pillar(b, x, z, y0, y1, size = 0.26, tone = 0.85, kind = 'wood') {
  b.box(kind, x, (y0 + y1) / 2, z, size, y1 - y0, size, tone);
}

/**
 * Shoji wall spanning X, bottom-centre at (x, y, z). Stacks rows of 1.8 m paper
 * panels separated by kamoi rails and fills the leftover height with plaster.
 */
export function shojiWall(b, { x = 0, y = 0, z = 0, width, height, axis = 'x', lit = 1, tint = null, thickness = 0.06, tone = 0.8, postEvery = 1.8, maxRows = 3, topFill = 'plaster' }) {
  b.push([x, y, z], axis === 'z' ? [0, HALF_PI, 0] : [0, 0, 0]);
  const sill = 0.07;
  const rail = 0.11;
  const rows = Math.max(1, Math.min(maxRows, Math.floor((height - sill) / (1.8 + rail))));
  let cy = 0;
  b.box('wood', 0, sill / 2, 0, width, sill, thickness + 0.06, tone * 0.8);
  cy = sill;
  for (let r = 0; r < rows; r++) {
    const ph = Math.min(1.8, height - cy - rail);
    if (ph < 0.3) break;
    // Upper rows glow slightly less: light pools low in a room.
    const k = lit * (r === 0 ? 1 : 0.8);
    b.box('paper', 0, cy + ph / 2, 0, width, ph, thickness, tint ? tint.clone().multiplyScalar(k) : k);
    cy += ph;
    b.box('wood', 0, cy + rail / 2, 0, width, rail, thickness + 0.08, tone);
    cy += rail;
  }
  if (height - cy > 0.05) b.box(topFill, 0, cy + (height - cy) / 2, -0.01, width, height - cy, thickness, topFill === 'plaster' ? 0.75 : tone * 0.7);
  // Posts between panel pairs
  const n = Math.max(1, Math.round(width / postEvery));
  for (let i = 0; i <= n; i++) {
    const px = -width / 2 + (width / n) * i;
    b.box('wood', px, height / 2, 0.01, 0.09, height, thickness + 0.1, tone);
  }
  b.pop();
}

/** Tatami floor. `mats: true` lays individual mats in a traditional alternating pattern. */
export function tatamiFloor(b, { x = 0, y = 0, z = 0, width, depth, mats = false, border = 0.12, tone = 1 }) {
  b.push([x, y, z]);
  b.box('wood', 0, -0.06, 0, width, 0.12, depth, 0.7);
  const iw = width - border * 2;
  const id = depth - border * 2;
  if (!mats) {
    b.box('tatami', 0, 0.02, 0, iw, 0.04, id, tone);
  } else {
    const L = 1.82;
    const S = 0.91;
    const cols = Math.floor(iw / L);
    const bands = Math.floor(id / L);
    const ox = -(cols * L) / 2;
    const oz = -(bands * L) / 2;
    for (let j = 0; j < bands; j++) {
      for (let i = 0; i < cols; i++) {
        const cx = ox + i * L + L / 2;
        const cz = oz + j * L + L / 2;
        if ((i + j) % 2 === 0) {
          b.box('tatami', cx, 0.025, cz - S / 2, L - 0.01, 0.05, S - 0.01, tone);
          b.box('tatami', cx, 0.025, cz + S / 2, L - 0.01, 0.05, S - 0.01, tone * 0.96);
        } else {
          b.box('tatami', cx - S / 2, 0.025, cz, S - 0.01, 0.05, L - 0.01, tone * 0.97);
          b.box('tatami', cx + S / 2, 0.025, cz, S - 0.01, 0.05, L - 0.01, tone);
        }
      }
    }
  }
  b.pop();
}

/** Railing along a straight line in the XZ plane at height y. */
export function railing(b, { from, to, y = 0, height = 0.95, spacing = 1.2, kind = 'lacquer', caps = true, tone = 1 }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  if (len < 0.1) return;
  const n = Math.max(1, Math.round(len / spacing));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = from[0] + dx * t;
    const pz = from[1] + dz * t;
    b.box(kind, px, y + height / 2, pz, 0.09, height, 0.09, tone);
    if (caps) b.box('gold', px, y + height + 0.05, pz, 0.12, 0.1, 0.12);
  }
  b.span(kind, [from[0], y + height, from[1]], [to[0], y + height, to[1]], 0.1, 0.08, tone);
  b.span(kind, [from[0], y + height * 0.55, from[1]], [to[0], y + height * 0.55, to[1]], 0.06, 0.05, tone);
  b.span(kind, [from[0], y + 0.08, from[1]], [to[0], y + 0.08, to[1]], 0.07, 0.06, tone * 0.8);
}

/** Andon / hanging lantern. Registers a light anchor when `anchor` is set. */
export function lantern(b, { x = 0, y = 0, z = 0, size = 0.36, height = 0.52, color = 1, hanging = 0, anchor = false, strength = 1, lightColor }) {
  b.box('lantern', x, y, z, size, height, size, color);
  b.box('wood', x, y + height / 2 + 0.025, z, size + 0.06, 0.05, size + 0.06, 0.6);
  b.box('wood', x, y - height / 2 - 0.025, z, size + 0.06, 0.05, size + 0.06, 0.6);
  if (hanging > 0) b.box('dark', x, y + height / 2 + hanging / 2, z, 0.025, hanging, 0.025);
  if (anchor) b.anchor(x, y, z, strength, lightColor);
}

/** Floor-standing lantern on legs. */
export function standingLantern(b, { x = 0, y = 0, z = 0, color = 1, anchor = false, strength = 0.7, lightColor }) {
  for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) b.box('wood', x + lx, y + 0.18, z + lz, 0.04, 0.36, 0.04, 0.6);
  lantern(b, { x, y: y + 0.62, z, size: 0.34, height: 0.5, color, anchor, strength, lightColor });
}

/** Sloped eave roof with a gently upturned lower edge, ridge along X. */
export function eaveRoof(b, { x = 0, y = 0, z = 0, width, depth, overhang = 1.1, pitch = 0.45, tone = 1 }) {
  b.push([x, y, z]);
  const W = width + overhang * 2;
  const half = depth / 2;
  const upperLen = half / Math.cos(pitch);
  const rise = Math.tan(pitch) * half;
  const lowPitch = pitch * 0.45;
  const lowLen = overhang / Math.cos(lowPitch);
  for (const s of [1, -1]) {
    // Upper slope from ridge to wall line
    b.box('roof', 0, rise / 2 + 0.06, (s * half) / 2, W, 0.12, upperLen, tone, [s * pitch, 0, 0]);
    // Flatter lower slope for the upturned eave silhouette
    const lz = s * (half + overhang / 2);
    const ly = -Math.tan(lowPitch) * (overhang / 2) + 0.06;
    b.box('roof', 0, ly, lz, W, 0.11, lowLen, tone * 0.9, [s * lowPitch, 0, 0]);
    // Fascia board
    b.box('wood', 0, ly - Math.tan(lowPitch) * (overhang / 2) - 0.02, s * (half + overhang), W, 0.16, 0.07, 0.75);
    // Rafters under the eave
    for (let i = -W / 2 + 0.4; i < W / 2; i += 0.9) b.box('wood', i, -0.12, s * (half + overhang * 0.45), 0.08, 0.1, overhang * 1.1, 0.55);
  }
  b.box('dark', 0, rise + 0.16, 0, W + 0.2, 0.22, 0.32, 1);
  b.pop();
}

// ─── Assemblies ──────────────────────────────────────────────────────────────

/**
 * JapaneseRoom: floor, posts, walls and ceiling. Bottom-centre at (x, y, z),
 * spanning x ∈ [-w/2, w/2], z ∈ [-depth, 0].
 */
export function japaneseRoom(b, o) {
  const {
    x = 0, y = 0, z = 0, width = 6, depth = 5, height = 3.4,
    front = 'shoji', back = 'shoji', sides = 'wood', lit = 1, floor = 'tatami',
    ceiling = true, lanternInside = false, tone = 0.85, frontRail = false,
  } = o;
  b.push([x, y, z]);
  const w2 = width / 2;
  // Floor slab and surface
  b.box('wood', 0, -0.18, -depth / 2 + 0.05, width + 0.2, 0.36, depth + 0.1, tone * 0.75);
  if (floor === 'tatami' || floor === 'mats') tatamiFloor(b, { y: 0.0, z: -depth / 2, width: width - 0.2, depth: depth - 0.2, mats: floor === 'mats' });
  else b.box('wood', 0, 0.02, -depth / 2, width - 0.2, 0.04, depth - 0.2, tone);
  // Corner + front posts
  const posts = Math.max(1, Math.round(width / 2.7));
  for (let i = 0; i <= posts; i++) pillar(b, -w2 + (width / posts) * i, -0.05, 0, height, 0.24, tone);
  pillar(b, -w2, -depth + 0.1, 0, height, 0.24, tone);
  pillar(b, w2, -depth + 0.1, 0, height, 0.24, tone);
  // Ceiling slab + nageshi beam
  if (ceiling) {
    b.box('wood', 0, height + 0.14, -depth / 2, width + 0.24, 0.28, depth + 0.2, tone * 0.7);
    b.box('wood', 0, height - 0.12, 0, width + 0.3, 0.24, 0.3, tone);
    for (let cz = -0.9; cz > -depth + 0.4; cz -= 1.2) b.box('wood', 0, height - 0.06, cz, width, 0.12, 0.12, tone * 0.6);
  }
  const wallH = height - 0.24;
  // Front
  if (front === 'shoji') shojiWall(b, { z: -0.04, width: width - 0.1, height: wallH, lit });
  else if (front === 'open' && frontRail) railing(b, { from: [-w2, 0.12], to: [w2, 0.12], y: 0, height: 0.7, spacing: 1.4 });
  // Back
  if (back === 'shoji') shojiWall(b, { z: -depth + 0.1, width: width - 0.3, height: wallH, lit: lit * 1.1 });
  else if (back === 'plaster') b.box('plaster', 0, wallH / 2, -depth + 0.08, width - 0.2, wallH, 0.1, 0.8);
  else b.box('dark', 0, wallH / 2, -depth + 0.08, width - 0.2, wallH, 0.1);
  // Sides
  for (const s of [-1, 1]) {
    const sx = s * (w2 - 0.04);
    if (sides === 'shoji') shojiWall(b, { x: sx, z: -depth / 2, width: depth - 0.25, height: wallH, axis: 'z', lit: lit * 0.8 });
    else if (sides === 'plaster') {
      b.box('plaster', sx, wallH / 2, -depth / 2, 0.1, wallH, depth - 0.2, 0.75);
      b.box('wood', sx + s * 0.02, wallH * 0.72, -depth / 2, 0.12, 0.12, depth - 0.2, tone);
    } else b.box('wood', sx, wallH / 2, -depth / 2, 0.12, wallH, depth - 0.2, tone * 0.65);
  }
  if (lanternInside) standingLantern(b, { x: w2 - 0.7, z: -depth + 0.7, anchor: true, strength: 0.6 });
  b.pop();
}

/** Floating platform: deck, edge beams, joists, railings, optional lanterns and stilts. */
export function floatingPlatform(b, o) {
  const { x = 0, y = 0, z = 0, width = 5, depth = 4, thickness = 0.35, rails = ['front', 'left', 'right'], lanterns = true, stilts = 0, tone = 0.9, railKind = 'lacquer', lanternColor = 1 } = o;
  b.push([x, y, z]);
  const w2 = width / 2;
  const d2 = depth / 2;
  b.box('wood', 0, -thickness / 2, 0, width, thickness, depth, tone);
  b.box('wood', 0, -thickness - 0.12, d2 - 0.15, width, 0.24, 0.3, tone * 0.7);
  b.box('wood', 0, -thickness - 0.12, -d2 + 0.15, width, 0.24, 0.3, tone * 0.7);
  for (let jx = -w2 + 0.3; jx <= w2 - 0.2; jx += 1.2) b.box('wood', jx, -thickness - 0.12, 0, 0.18, 0.24, depth - 0.3, tone * 0.55);
  const railY = 0;
  if (rails.includes('front')) railing(b, { from: [-w2 + 0.05, d2 - 0.05], to: [w2 - 0.05, d2 - 0.05], y: railY, kind: railKind });
  if (rails.includes('back')) railing(b, { from: [-w2 + 0.05, -d2 + 0.05], to: [w2 - 0.05, -d2 + 0.05], y: railY, kind: railKind });
  if (rails.includes('left')) railing(b, { from: [-w2 + 0.05, -d2 + 0.05], to: [-w2 + 0.05, d2 - 0.05], y: railY, kind: railKind });
  if (rails.includes('right')) railing(b, { from: [w2 - 0.05, -d2 + 0.05], to: [w2 - 0.05, d2 - 0.05], y: railY, kind: railKind });
  if (lanterns) {
    lantern(b, { x: -w2 + 0.25, y: 1.25, z: d2 - 0.25, size: 0.26, height: 0.38, color: lanternColor, anchor: true, strength: 0.5 });
    lantern(b, { x: w2 - 0.25, y: 1.25, z: d2 - 0.25, size: 0.26, height: 0.38, color: lanternColor });
  }
  if (stilts > 0) {
    for (const [sx, sz] of [[-w2 + 0.3, -d2 + 0.3], [w2 - 0.3, -d2 + 0.3], [-w2 + 0.3, d2 - 0.3], [w2 - 0.3, d2 - 0.3]]) pillar(b, sx, sz, -thickness - stilts, -thickness, 0.22, tone * 0.7);
    b.span('wood', [-w2 + 0.3, -thickness - stilts * 0.9, d2 - 0.3], [w2 - 0.3, -thickness - 0.3, d2 - 0.3], 0.1, 0.14, tone * 0.6);
    b.span('wood', [-w2 + 0.3, -thickness - 0.3, -d2 + 0.3], [w2 - 0.3, -thickness - stilts * 0.9, -d2 + 0.3], 0.1, 0.14, tone * 0.6);
  }
  b.pop();
}

/** Staircase rising toward -Z from (x, y, z). */
export function staircase(b, o) {
  const { x = 0, y = 0, z = 0, steps = 12, rise = 0.21, run = 0.3, width = 1.5, rails = true, tone = 0.9, railKind = 'lacquer' } = o;
  b.push([x, y, z]);
  const H = steps * rise;
  const L = steps * run;
  for (let i = 0; i < steps; i++) {
    b.box('wood', 0, (i + 1) * rise - 0.03, -(i + 0.5) * run, width, 0.06, run + 0.04, tone);
    b.box('dark', 0, (i + 0.5) * rise, -i * run - 0.01, width - 0.1, rise, 0.03);
  }
  for (const s of [-1, 1]) {
    b.span('wood', [s * (width / 2 + 0.04), -0.05, 0.15], [s * (width / 2 + 0.04), H - 0.05, -L + 0.15], 0.08, 0.34, tone * 0.75);
    if (rails) {
      b.span(railKind, [s * (width / 2 + 0.04), 0.95, 0], [s * (width / 2 + 0.04), H + 0.95, -L], 0.08, 0.07);
      for (let i = 0; i <= steps; i += 3) {
        const py = i * rise;
        b.box(railKind, s * (width / 2 + 0.04), py + 0.48, -i * run, 0.07, 0.95, 0.07);
      }
    }
  }
  b.pop();
  return { height: H, length: L };
}

/** SuspendedRoom: a room hanging in the void with balcony, eave roof, stilts and lanterns. */
export function suspendedRoom(b, o) {
  const { x = 0, y = 0, z = 0, width = 6, depth = 5, height = 3.4, balcony = 1.6, roof = true, stilts = 0, hangingLanterns = true, lit = 1, front = 'shoji', back = 'shoji', sides = 'wood', floor = 'tatami', lanternInside = false } = o;
  b.push([x, y, z]);
  japaneseRoom(b, { width, depth, height, lit, front, back, sides, floor, lanternInside, frontRail: front === 'open' });
  if (balcony > 0) floatingPlatform(b, { z: balcony / 2 + 0.05, width: width + 0.2, depth: balcony, thickness: 0.3, rails: ['front', 'left', 'right'], lanterns: false });
  if (roof) eaveRoof(b, { y: height + 0.3, z: -depth / 2, width, depth, overhang: 0.9 + balcony * 0.5 });
  if (hangingLanterns) {
    const ez = balcony > 0 ? balcony - 0.2 : 0.4;
    lantern(b, { x: -width / 2 + 0.4, y: height - 0.6, z: ez, hanging: 0.5, anchor: true, strength: 0.7 });
    lantern(b, { x: width / 2 - 0.4, y: height - 0.6, z: ez, hanging: 0.5 });
  }
  if (stilts > 0) {
    for (const sx of [-width / 2 + 0.15, width / 2 - 0.15]) {
      pillar(b, sx, -0.2, -stilts, -0.36, 0.26, 0.7);
      pillar(b, sx, -depth + 0.2, -stilts, -0.36, 0.26, 0.7);
    }
    b.span('wood', [-width / 2 + 0.15, -stilts + 0.5, -0.2], [width / 2 - 0.15, -0.6, -0.2], 0.12, 0.16, 0.6);
  }
  b.pop();
}

/**
 * Corridor running from z = 0 toward -length. Lit shoji walls fade toward the
 * far end so it dissolves into darkness. `open` makes it a covered bridge.
 */
export function corridor(b, o) {
  const { x = 0, y = 0, z = 0, length = 24, width = 3, height = 3.2, open = false, lanternEvery = 3.6, fade = true, tone = 0.85, roof = false, startLit = 1 } = o;
  b.push([x, y, z]);
  const w2 = width / 2;
  b.box('wood', 0, -0.15, -length / 2, width + 0.3, 0.3, length, tone * 0.8);
  // Plank floor in strips so grain runs along the corridor
  for (let px = -w2 + 0.25; px < w2; px += 0.5) b.box('wood', px, 0.015, -length / 2, 0.48, 0.03, length, 0.95 + ((px * 7) % 0.1));
  const bay = 1.8;
  const bays = Math.floor(length / bay);
  for (let i = 0; i <= bays; i++) {
    const cz = -i * bay;
    const t = i / Math.max(1, bays);
    const lit = fade ? Math.max(0.03, startLit * Math.pow(1 - t, 1.6)) : startLit;
    for (const s of [-1, 1]) pillar(b, s * w2, cz, 0, height, 0.22, tone);
    b.box('wood', 0, height + 0.1, cz, width + 0.4, 0.2, 0.2, tone * 0.8);
    if (i < bays) {
      if (open) {
        for (const s of [-1, 1]) railing(b, { from: [s * w2, cz], to: [s * w2, cz - bay], height: 0.9, spacing: 0.9, caps: i % 2 === 0 });
      } else {
        for (const s of [-1, 1]) shojiWall(b, { x: s * w2, z: cz - bay / 2, width: bay - 0.2, height: height - 0.1, axis: 'z', lit: i % 3 === 2 ? lit * 0.4 : lit, maxRows: 2 });
      }
    }
    if (lanternEvery && i % Math.max(1, Math.round(lanternEvery / bay)) === 0 && i < bays) {
      lantern(b, { y: height - 0.7, z: cz - bay / 2, hanging: 0.45, color: Math.max(0.08, lit * 1.2), anchor: i === 0, strength: 0.7 });
    }
  }
  b.box('wood', 0, height + 0.32, -length / 2, width + 0.6, 0.24, length, tone * 0.6);
  if (roof) b.within([0, height + 0.45, -length / 2], [0, HALF_PI, 0], () => eaveRoof(b, { width: length, depth: width + 0.6, overhang: 0.7 }));
  b.pop();
}

/** Grand entrance gate for a portfolio chamber. Origin at threshold centre. */
export function portalGate(b, { width = 5, height = 4.4, accent = '#ffb35c' }) {
  const w2 = width / 2;
  for (const s of [-1, 1]) {
    b.box('lacquer', s * w2, height / 2, 0, 0.46, height, 0.46, 0.95);
    b.box('dark', s * w2, 0.15, 0, 0.62, 0.3, 0.62);
    b.box('gold', s * w2, height * 0.55, 0.24, 0.5, 0.08, 0.04);
  }
  b.box('lacquer', 0, height + 0.25, 0, width + 1.6, 0.36, 0.5, 0.9);
  b.box('dark', 0, height + 0.56, 0, width + 2.2, 0.22, 0.62);
  b.box('lacquer', 0, height - 0.55, 0, width, 0.24, 0.32, 0.9);
  // Plaque backing between the lintels
  b.box('dark', 0, height - 0.05, 0.05, 1.8, 0.62, 0.08);
  b.box('gold', 0, height - 0.05, 0.1, 1.9, 0.68, 0.02, 0.6);
  // Threshold glow strip
  b.box('glow', 0, 0.02, 0.0, width - 0.6, 0.03, 0.12, accent);
  lantern(b, { x: -w2 - 0.75, y: height - 1.1, z: 0.4, size: 0.42, height: 0.62, hanging: 0.6, color: accent });
  lantern(b, { x: w2 + 0.75, y: height - 1.1, z: 0.4, size: 0.42, height: 0.62, hanging: 0.6, color: accent });
  b.anchor(0, height - 1.2, 1.2, 1.4, accent);
}

/** Stacked pagoda-like tower: rooms shrinking upward with eaves at each level. */
export function pagodaTower(b, { x = 0, y = 0, z = 0, levels = 4, baseWidth = 8, levelHeight = 4, lit = 1, rng }) {
  b.push([x, y, z]);
  let w = baseWidth;
  let cy = 0;
  for (let i = 0; i < levels; i++) {
    const l = rng ? lit * rng.range(0.3, 1.2) : lit;
    b.push([0, cy, w / 2]);
    japaneseRoom(b, { width: w, depth: w, height: levelHeight - 0.6, lit: l, sides: 'shoji', back: 'shoji', ceiling: true });
    b.pop();
    railing(b, { from: [-w / 2 - 0.5, w / 2 + 0.5], to: [w / 2 + 0.5, w / 2 + 0.5], y: cy, height: 0.85 });
    b.box('wood', 0, cy - 0.15, 0, w + 1.1, 0.3, w + 1.1, 0.75);
    eaveRoof(b, { y: cy + levelHeight - 0.45, width: w, depth: w, overhang: 1.2, pitch: 0.35 });
    lantern(b, { x: -w / 2 - 0.6, y: cy + levelHeight - 1.3, z: w / 2 + 0.6, hanging: 0.4, anchor: i === 0 });
    lantern(b, { x: w / 2 + 0.6, y: cy + levelHeight - 1.3, z: w / 2 + 0.6, hanging: 0.4 });
    cy += levelHeight;
    w *= 0.82;
  }
  b.pop();
  return cy;
}
