// Procedural generator for one stratum ("chunk") of the endless castle.
// Chunk-local space: Y runs from 0 (top) to -CHUNK_HEIGHT (bottom). The shaft
// axis is X = Z = 0; four inner faces sit at ±SHAFT_HALF. Everything is seeded,
// so the castle is identical for every visitor and repeats seamlessly.

import * as THREE from 'three';
import { ArchBatch } from '../architecture/ArchBatch.js';
import * as kit from '../architecture/kit.js';
import { WORLD } from '../config/constants.js';
import { createRng } from './rng.js';
import { SIDES, SIDE_NAMES, slotByChunk, rotYInverse } from '../rooms/roomDefs.js';

const S = WORLD.SHAFT_HALF;
const C = WORLD.CHUNK_HEIGHT;
const RING2 = 34; // second (deeper) facade ring
const FACE_HALF = 13.5; // faces stop short of the corners, leaving deep diagonal voids
const HALF_PI = Math.PI / 2;

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

// Paper glow tints (multiply the warm emissive): most rooms amber, some ember-red, a few pale.
const TINTS = [
  [new THREE.Color(1, 0.92, 0.84), 40],
  [new THREE.Color(1, 0.72, 0.48), 28],
  [new THREE.Color(1, 0.5, 0.3), 16],
  [new THREE.Color(1, 0.36, 0.26), 6],
];

// Hard exclusions remove facade cells; soft ones keep cells flush with the face
// (no protrusion, balcony or eave) so stairs can pass in front of them.
function inExclusion(excl, u0, u1, v0, v1) {
  return excl.some((e) => !e.soft && overlaps(u0, u1, e.u0, e.u1) && overlaps(v0, v1, e.v0, e.v1));
}
/** Intervals of [a, b] not covered by hard exclusions overlapping height band [v0, v1]. */
function freeIntervals(excl, a, b, v0, v1) {
  let parts = [[a, b]];
  for (const e of excl) {
    if (e.soft || !overlaps(v0, v1, e.v0, e.v1)) continue;
    parts = parts.flatMap(([p0, p1]) => {
      if (!overlaps(p0, p1, e.u0, e.u1)) return [[p0, p1]];
      const out = [];
      if (e.u0 > p0) out.push([p0, e.u0]);
      if (e.u1 < p1) out.push([e.u1, p1]);
      return out;
    });
  }
  return parts.filter(([p0, p1]) => p1 - p0 > 0.4);
}

function inSoft(excl, u0, u1, v0, v1) {
  return excl.some((e) => e.soft && overlaps(u0, u1, e.u0, e.u1) && overlaps(v0, v1, e.v0, e.v1));
}

/** Enter the local frame of a shaft face (local +Z points at the shaft axis). */
function pushSide(b, sideName, offset = 0) {
  const side = SIDES[sideName];
  const [ox, , oz] = side.origin;
  const len = Math.hypot(ox, oz);
  const k = (len + offset) / len;
  b.push([ox * k, 0, oz * k], [0, side.theta, 0]);
}

// ─── Facade cells ───────────────────────────────────────────────────────────

function facadeCell(b, rng, cell) {
  const { cx, y, p, w, h, d, type, lit } = cell;
  const tone = rng.range(0.72, 1.0);
  const tint = rng.weighted(TINTS);
  const rot = type === 'inverted' ? Math.PI : type === 'sideways' ? rng.sign() * HALF_PI : 0;
  // Rotate around the cell centre for impossible orientations.
  b.push([cx, y + h / 2, p - d / 2], [0, 0, rot]);
  b.push([0, -h / 2, d / 2]);

  b.box('wood', 0, -0.16, -d / 2, w + 0.16, 0.32, d, tone * 0.8); // floor slab
  b.box('wood', 0, h - 0.14, -d / 2, w + 0.16, 0.28, d, tone * 0.65); // ceiling slab
  b.box('wood', -w / 2, h / 2, -d / 2, 0.14, h, d, tone * 0.55);
  b.box('wood', w / 2, h / 2, -d / 2, 0.14, h, d, tone * 0.55);
  kit.pillar(b, -w / 2 + 0.05, 0.05, 0, h, 0.26, tone);
  kit.pillar(b, w / 2 - 0.05, 0.05, 0, h, 0.26, tone);
  b.box('wood', 0, h - 0.42, 0.06, w + 0.1, 0.22, 0.26, tone); // nageshi

  const face = type === 'inverted' || type === 'sideways' ? 'shoji' : type;
  if (face === 'shoji') {
    kit.shojiWall(b, { z: -0.04, width: w - 0.24, height: h - 0.56, lit, tint, tone });
  } else if (face === 'open') {
    b.box('dark', 0, h / 2, -d / 2, w - 0.2, h - 0.4, d - 0.4); // interior volume
    b.box('tatami', 0, 0.03, -d / 2 + 0.2, w - 0.3, 0.06, d - 0.5);
    kit.shojiWall(b, { z: -d + 0.35, width: w - 0.4, height: h - 0.6, lit: lit * 1.15, tint, tone });
    for (const s of [-1, 1]) kit.shojiWall(b, { x: s * (w / 2 - 0.2), z: -d / 2, width: d - 0.6, height: h - 0.6, axis: 'z', lit: lit * 0.7, tint, tone });
    kit.standingLantern(b, { x: rng.range(-w / 2 + 0.8, w / 2 - 0.8), z: -d + 1.1, anchor: rng.chance(0.5), strength: 0.5 });
    if (rng.chance(0.6)) kit.railing(b, { from: [-w / 2 + 0.1, 0.15], to: [w / 2 - 0.1, 0.15], height: 0.72, spacing: 1.2 });
  } else if (face === 'plaster') {
    b.box('plaster', 0, h / 2, -0.06, w - 0.24, h - 0.5, 0.1, 0.78);
    b.box('wood', 0, h * 0.35, 0, w - 0.2, 0.14, 0.14, tone);
    kit.shojiWall(b, { y: h * 0.42, z: -0.02, width: w * rng.range(0.4, 0.75), height: 1.3, lit: lit * 0.9, tint, tone, maxRows: 1 });
  }
  b.pop();
  b.pop();
}

function buildFace(b, rng, sideName, { exclusions, density, anchorsEvery }) {
  pushSide(b, sideName);
  let v = -rng.range(0, 1.5);
  let row = 0;
  while (v > -C + 3.2) {
    const h = Math.min(rng.pick([3.6, 4.0, 4.4, 5.2, 6.0]), v + C - 0.4);
    const v0 = v - h;
    const engawa = rng.chance(0.3);
    // Structural floor beam across the face
    for (const [a0, a1] of freeIntervals(exclusions, -FACE_HALF, FACE_HALF, v0 - 0.6, v0)) b.box('wood', (a0 + a1) / 2, v0 - 0.35, 0.15, a1 - a0, 0.5, 0.6, 0.6);
    if (engawa) {
      // Continuous walkway with red railing: the castle's signature line.
      let u = -FACE_HALF + 0.3;
      while (u < FACE_HALF - 0.6) {
        const seg = Math.min(rng.range(5, 12), FACE_HALF - 0.3 - u);
        if (!inExclusion(exclusions, u, u + seg, v0 - 1, v0 + 1.2)) {
          b.box('wood', u + seg / 2, v0 - 0.12, 0.95, seg, 0.24, 1.7, 0.85);
          kit.railing(b, { from: [u, 1.75], to: [u + seg, 1.75], y: v0, height: 0.9, spacing: 1.1 });
          if (rng.chance(0.5)) kit.lantern(b, { x: u + seg / 2, y: v0 + 1.25, z: 1.7, size: 0.26, height: 0.38, anchor: rng.chance(anchorsEvery), strength: 0.6 });
        }
        u += seg + rng.range(0, 3);
      }
    }
    let u = -FACE_HALF;
    while (u < FACE_HALF - 1) {
      const w = Math.min(rng.pick([3.6, 4.5, 5.4, 6.3, 7.2]), FACE_HALF - u);
      const u0 = u;
      u += w;
      if (w < 2.2) continue;
      if (inExclusion(exclusions, u0, u0 + w, v0, v0 + h)) continue;
      if (rng.next() > density) continue;
      const type = rng.weighted([
        ['shoji', 46],
        ['open', 16],
        ['plaster', 12],
        ['void', 12],
        ['inverted', 7],
        ['sideways', Math.abs(w - h) < 1.4 ? 7 : 0],
      ]);
      const flush = engawa || inSoft(exclusions, u0, u0 + w, v0, v0 + h);
      const p = flush ? 0 : rng.pick([0, 0, 0.5, 1.0, 1.8, 2.6]);
      const d = rng.range(4.5, 8);
      const lit = rng.chance(0.18) ? rng.range(0.04, 0.15) : rng.range(0.45, 1.25);
      if (type === 'void') {
        // A dark gap. Sometimes a staircase climbs through it, sometimes lanterns hang.
        if (rng.chance(0.45) && h > 3.5) {
          b.within([u0 + w / 2, v0, -1], [0, rng.sign() * HALF_PI, 0], () => kit.staircase(b, { steps: Math.floor(h / 0.22), width: 1.3, run: Math.min(0.3, (w - 0.6) / Math.floor(h / 0.22)) }));
        } else {
          kit.lantern(b, { x: u0 + w / 2, y: v0 + h * 0.5, z: -1.5, hanging: h * 0.4, anchor: false });
        }
        continue;
      }
      facadeCell(b, rng, { cx: u0 + w / 2, y: v0, p, w, h, d, type, lit });
      if (!flush && type !== 'inverted' && type !== 'sideways') {
        if (rng.chance(0.22)) kit.floatingPlatform(b, { x: u0 + w / 2, y: v0, z: p + 0.8, width: w, depth: 1.6, thickness: 0.28, lanterns: rng.chance(0.5), rails: ['front', 'left', 'right'] });
        if (rng.chance(0.2)) kit.eaveRoof(b, { x: u0 + w / 2, y: v0 + h + 0.05, z: p - d / 2, width: w, depth: d, overhang: 1.0 });
      }
      if (rng.chance(0.12)) kit.lantern(b, { x: u0 + w / 2, y: v0 + h - 0.9, z: p + 0.5, hanging: 0.4, anchor: rng.chance(anchorsEvery), strength: 0.7 });
    }
    v = v0 - rng.range(0.4, 0.9);
    row++;
  }
  b.pop();
}

/** Simpler, deeper facade seen through gaps: gives the castle its layered depth. */
function buildRing2(b, rng, sideName, exclusions) {
  pushSide(b, sideName, RING2 - S);
  let v = -rng.range(0, 3);
  while (v > -C + 4) {
    const h = rng.pick([4.5, 6, 7.5]);
    const v0 = v - h;
    let u = -RING2;
    while (u < RING2) {
      const w = rng.pick([6, 8, 10]);
      const u0 = u;
      u += w;
      if (inExclusion(exclusions, u0, u0 + w, v0, v0 + h) || rng.chance(0.25)) continue;
      const p = rng.range(-1, 2);
      b.box('wood', u0 + w / 2, v0 - 0.2, p - 3, w, 0.4, 6, 0.55);
      if (rng.chance(0.75)) kit.shojiWall(b, { x: u0 + w / 2, y: v0, z: p, width: w - 0.3, height: h - 0.5, lit: rng.chance(0.3) ? 0.05 : rng.range(0.3, 0.9), tint: rng.weighted(TINTS), maxRows: 3 });
      else b.box('dark', u0 + w / 2, v0 + h / 2, p - 0.2, w - 0.3, h - 0.4, 0.3);
      kit.pillar(b, u0, p + 0.1, v0, v0 + h, 0.34, 0.6);
    }
    v = v0 - 0.6;
  }
  b.pop();
}

// ─── Set pieces ─────────────────────────────────────────────────────────────

function faceU(sideName, wx, wz) {
  const sd = SIDES[sideName];
  return rotYInverse(wx - sd.origin[0], wz - sd.origin[2], sd.theta)[0];
}

function buildBridges(b, rng, slot, exclusionsBySide) {
  const count = rng.int(1, 2);
  const used = [];
  for (let i = 0; i < count; i++) {
    let y;
    let tries = 0;
    do {
      y = -rng.range(6, C - 8);
      tries++;
    } while ((used.some((u) => Math.abs(u - y) < 14) || (slot && Math.abs(y - slot.floorY) < 13)) && tries < 20);
    if (tries >= 20) continue;
    used.push(y);
    const off = rng.sign() * 11.3;
    const alongZ = rng.chance(0.5);
    const covered = rng.chance(0.5);
    const height = covered ? 3 : 2.4;
    b.within(alongZ ? [off, y, S] : [S, y, off], alongZ ? [0, 0, 0] : [0, HALF_PI, 0], () =>
      kit.corridor(b, { length: 2 * S, width: 2.6, height, open: true, fade: false, lanternEvery: 5.4, roof: covered, startLit: 1 })
    );
    // The bridge enters dark doorways in the two faces it connects.
    const ends = alongZ ? [['north', off, -S], ['south', off, S]] : [['east', S, off], ['west', -S, off]];
    for (const [side, wx, wz] of ends) {
      const u = faceU(side, wx, wz);
      exclusionsBySide[side].push({ u0: u - 1.9, u1: u + 1.9, v0: y - 0.7, v1: y + height + 1.6 });
      pushSide(b, side);
      b.box('dark', u, y + height / 2, -1.2, 2.8, height, 2.4);
      b.box('wood', u, y + height + 0.2, 0.1, 3.4, 0.4, 0.5, 0.7);
      b.pop();
    }
    if (!covered) {
      const mid = alongZ ? [off, y, 0] : [0, y, off];
      kit.lantern(b, { x: mid[0], y: y + 1.5, z: mid[2], anchor: true, strength: 1 });
    }
  }
  return used;
}

function buildOutwardCorridors(b, rng, exclusionsBySide) {
  const count = rng.int(1, 2);
  for (let i = 0; i < count; i++) {
    const side = rng.pick(SIDE_NAMES);
    const u = rng.range(-10, 10);
    const v = -rng.range(8, C - 8);
    const excl = exclusionsBySide[side];
    if (inExclusion(excl, u - 3, u + 3, v - 1, v + 4)) continue;
    pushSide(b, side);
    kit.corridor(b, { x: u, y: v, z: 2.2, length: 40, width: 3, height: 3.4, lanternEvery: 3.6, startLit: 1.1 });
    kit.floatingPlatform(b, { x: u, y: v, z: 3.4, width: 4.2, depth: 2.4, rails: ['front', 'left', 'right'], lanterns: true });
    b.pop();
    // Keep the facade from filling the corridor mouth.
    excl.push({ u0: u - 2.6, u1: u + 2.6, v0: v - 0.6, v1: v + 4 });
  }
}

function buildFacadeStairs(b, rng, exclusionsBySide) {
  const count = rng.int(1, 3);
  for (let i = 0; i < count; i++) {
    const side = rng.pick(SIDE_NAMES);
    const steps = rng.int(14, 24);
    const H = steps * 0.21;
    const v = -rng.range(H + 4, C - 4);
    const dir = rng.sign();
    const u = rng.range(-12, 12 - steps * 0.3);
    if (inExclusion(exclusionsBySide[side], u - 1, u + steps * 0.3 + 1, v - 1, v + H + 1)) continue;
    pushSide(b, side);
    b.within([dir > 0 ? u : u + steps * 0.3, v, 4.1], [0, dir * -HALF_PI, 0], () => kit.staircase(b, { steps, width: 1.4 }));
    kit.floatingPlatform(b, { x: dir > 0 ? u - 1.2 : u + steps * 0.3 + 1.2, y: v, z: 4.1, width: 2.4, depth: 2.2, rails: ['front'], lanterns: true });
    b.pop();
    exclusionsBySide[side].push({ soft: true, u0: u - 2.6, u1: u + steps * 0.3 + 2.6, v0: v - 1, v1: v + H + 2 });
  }
}

function buildCornerPillars(b, rng) {
  for (const [x, z] of [[S, S], [S, -S], [-S, S], [-S, -S]]) {
    b.box('wood', x, -C / 2, z, 1.3, C, 1.3, 0.55);
    for (let y = -6; y > -C; y -= 18) {
      b.box('lacquer', x, y, z, 1.5, 0.5, 1.5, 0.8);
      b.box('gold', x, y + 0.3, z, 1.55, 0.06, 1.55, 0.5);
    }
  }
  // Lantern chains hanging down the corner voids, catching the eye diagonally.
  for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (!rng.chance(0.6)) continue;
    const x = cx * rng.range(15, 16.5);
    const z = cz * rng.range(15, 16.5);
    const top = -rng.range(2, 20);
    const n = rng.int(4, 9);
    for (let i = 0; i < n; i++) kit.lantern(b, { x, y: top - i * 1.6, z, size: 0.3, height: 0.44, hanging: i === 0 ? 2 : 1.15, anchor: i === 2, strength: 0.6 });
  }
}

function buildCornerTower(b, rng, [cx, cz]) {
  const base = -C + rng.range(4, 20);
  const levels = rng.int(3, 5);
  b.within([cx * 25.5, base, cz * 25.5], [0, rng.pick([0, HALF_PI, Math.PI, -HALF_PI]) + Math.PI / 4, 0], () =>
    kit.pagodaTower(b, { levels, baseWidth: rng.range(6.5, 8), levelHeight: rng.range(4, 5), rng })
  );
}

function buildFloatingLanterns(b, rng, count) {
  for (let i = 0; i < count; i++) {
    const x = rng.range(-10.5, 10.5);
    const z = rng.range(-10.5, 10.5);
    const y = -rng.range(0, C);
    const s = rng.range(0.4, 0.7);
    const warm = rng.range(0.7, 1.25);
    b.box('floatLantern', x, y, z, s, s * 1.35, s, warm);
    if (i % 9 === 0) b.anchor(x, y, z, 0.5);
  }
}

// ─── Rotating clusters (each becomes its own group with a pivot) ────────────

function clusterTumbler(rng) {
  const b = new ArchBatch();
  kit.suspendedRoom(b, { x: 0, y: -1.8, z: 2, width: 5, depth: 4, height: 3.2, balcony: 1.2, lit: rng.range(0.6, 1.2), front: rng.pick(['shoji', 'open']), lanternInside: true });
  b.within([2.9, -1.8, -0.5], [0, HALF_PI, 0], () => kit.staircase(b, { steps: 12, width: 1.2 }));
  return { batch: b, axis: rng.pick(['x', 'z']), speed: rng.sign() * rng.range(0.03, 0.06) };
}

function clusterWheel(rng) {
  const b = new ArchBatch();
  b.box('wood', 0, 0, 0, 0.9, 7, 0.9, 0.6);
  const arms = rng.int(3, 4);
  for (let i = 0; i < arms; i++) {
    b.within([0, -2.6 + i * 1.6, 0], [0, (i / arms) * Math.PI * 2, 0], () => {
      kit.staircase(b, { x: 0, z: -0.6, steps: 14, width: 1.2 });
      kit.lantern(b, { x: 0, y: 3.6, z: -4.8, size: 0.28, height: 0.4, anchor: i === 0 });
    });
  }
  return { batch: b, axis: 'y', speed: rng.sign() * rng.range(0.06, 0.12) };
}

function clusterInvertedPavilion(rng) {
  const b = new ArchBatch();
  b.within([0, 0, 0], [0, 0, Math.PI], () => {
    kit.japaneseRoom(b, { y: -1.8, z: 2.5, width: 5.4, depth: 5, height: 3.4, front: 'open', back: 'shoji', sides: 'shoji', lit: rng.range(0.8, 1.3), floor: 'mats', lanternInside: true });
    kit.eaveRoof(b, { y: 1.9, z: 0, width: 5.4, depth: 5, overhang: 1.2 });
  });
  return { batch: b, axis: 'y', speed: rng.sign() * rng.range(0.04, 0.08) };
}

function clusterCross(rng) {
  const b = new ArchBatch();
  for (const r of [0, HALF_PI]) {
    b.within([0, 0, 0], [0, r, 0], () => kit.corridor(b, { z: 5.5, length: 11, width: 2.4, height: 2.8, open: rng.chance(0.5), fade: false, lanternEvery: 3.6, roof: true }));
  }
  return { batch: b, axis: rng.pick(['y', 'x']), speed: rng.sign() * rng.range(0.03, 0.05) };
}

function clusterFacadeStair(rng) {
  // A staircase turning like a clock hand on a shaft face.
  const b = new ArchBatch();
  b.within([-2.85, -1.6, 0], [0, -HALF_PI, 0], () => kit.staircase(b, { steps: 15, width: 1.3, rise: 0.21, run: 0.38 }));
  b.box('gold', 0, 0, 0, 0.5, 0.5, 0.5, 0.8);
  return { batch: b, axis: 'x', speed: rng.sign() * rng.range(0.05, 0.1) };
}

function buildClusters(rng, slot, corners, bridgeYs, exclusionsBySide) {
  const clusters = [];
  const makers = [clusterTumbler, clusterWheel, clusterInvertedPavilion, clusterCross];
  const n = rng.int(2, 3);
  for (let i = 0; i < n; i++) {
    const [cx, cz] = corners[i];
    const maker = rng.pick(makers);
    const c = maker(rng);
    const y = -rng.range(10, C - 10);
    clusters.push({ ...c, position: [cx * 22, y, cz * 22], shiftAngle: rng.sign() * HALF_PI, shiftDelay: i * 0.35 });
  }
  // Facade "clock-hand" staircase: rotates about the face normal.
  const side = rng.pick(SIDE_NAMES.filter((s) => !slot || s !== slot.side));
  const sd = SIDES[side];
  const u = rng.range(-9, 9);
  let v = -rng.range(10, C - 10);
  for (let t = 0; t < 12 && bridgeYs.some((y) => Math.abs(y - v) < 7); t++) v = -rng.range(10, C - 10);
  if (bridgeYs.some((y) => Math.abs(y - v) < 7)) return clusters;
  const c = clusterFacadeStair(rng);
  // Face-local (u, v, 5.2) → world.
  const [lx, lz] = [u, 5.2];
  const cth = Math.cos(sd.theta);
  const sth = Math.sin(sd.theta);
  const pos = [sd.origin[0] + lx * cth + lz * sth, v, sd.origin[2] - lx * sth + lz * cth];
  clusters.push({ ...c, axis: 'z', position: pos, rotation: [0, sd.theta, 0], shiftAngle: Math.PI, shiftDelay: 0.6 });
  exclusionsBySide[side].push({ soft: true, u0: u - 4, u1: u + 4, v0: v - 4, v1: v + 4 });
  return clusters;
}

function godRays(rng) {
  const rays = [];
  const n = rng.int(1, 3);
  for (let i = 0; i < n; i++) {
    const side = rng.pick(SIDE_NAMES);
    const sd = SIDES[side];
    const u = rng.range(-12, 12);
    const v = -rng.range(4, C - 20);
    const [ox, oz] = [sd.origin[0], sd.origin[2]];
    const nx = -Math.sign(ox) || 0;
    const nz = -Math.sign(oz) || 0;
    const pos = [ox + nx * 1.5 + (nz !== 0 ? u : 0), v, oz + nz * 1.5 + (nx !== 0 ? u : 0)];
    rays.push({ position: pos, dir: [nx * 0.55, -1, nz * 0.55], length: rng.range(28, 46), radius: rng.range(2.5, 4.5), intensity: rng.range(0.5, 0.9) });
  }
  return rays;
}

// ─── Entry point ────────────────────────────────────────────────────────────

/** The balcony where the visitor first stands (chunk 0, north face). */
function buildIntroBalcony(b) {
  pushSide(b, 'north');
  const y = -10;
  kit.japaneseRoom(b, { y, z: 0, width: 10, depth: 7, height: 4.6, front: 'none', back: 'shoji', sides: 'shoji', lit: 1.1, floor: 'mats', lanternInside: true });
  kit.floatingPlatform(b, { y, z: 4, width: 10, depth: 8, thickness: 0.4, rails: ['left', 'right'], lanterns: true, stilts: 6 });
  kit.eaveRoof(b, { y: y + 4.9, z: -3.5, width: 10, depth: 7, overhang: 1.6 });
  kit.portalGate(b, { width: 6, height: 4.6, accent: '#ffb35c' });
  b.pop();
}

export function generateChunk(index, quality) {
  const rng = createRng(1009 + index * 7919);
  // A chamber slot (any chamber may occupy it; they reshuffle as the castle turns).
  const slot = slotByChunk[index] ?? null;
  const exclusionsBySide = Object.fromEntries(SIDE_NAMES.map((s) => [s, []]));
  if (slot) exclusionsBySide[slot.side].push(slot.exclusion);
  if (index === 0) exclusionsBySide.north.push({ u0: -7, u1: 7, v0: -18, v1: -2 });

  const b = new ArchBatch();
  const density = quality.facadeDensity ?? 1;

  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].sort(() => rng.next() - 0.5);
  buildCornerPillars(b, rng);
  const bridgeYs = buildBridges(b, rng, slot, exclusionsBySide);
  const clusters = buildClusters(rng, slot, corners, bridgeYs, exclusionsBySide);
  buildOutwardCorridors(b, rng, exclusionsBySide);
  buildFacadeStairs(b, rng, exclusionsBySide);
  for (const side of SIDE_NAMES) buildFace(b, rng, side, { exclusions: exclusionsBySide[side], density, anchorsEvery: 0.35 });
  if (quality.secondRing) {
    for (const side of SIDE_NAMES) {
      // The second ring is pushed back by (RING2 - S); shift exclusions accordingly is not
      // needed in u/v, they share the face's u/v axes.
      buildRing2(b, rng, side, exclusionsBySide[side]);
    }
  }
  if (rng.chance(0.75)) buildCornerTower(b, rng, corners[3]);
  buildFloatingLanterns(b, rng, quality.secondRing ? 34 : 20);
  if (index === 0) buildIntroBalcony(b);

  const anchors = [...b.anchors];
  for (const c of clusters) {
    for (const a of c.batch.anchors.slice(0, 1)) anchors.push({ ...a, x: c.position[0], y: c.position[1], z: c.position[2] });
  }

  return {
    index,
    staticBatch: b,
    clusters,
    anchors,
    rays: godRays(rng),
    slot,
  };
}
