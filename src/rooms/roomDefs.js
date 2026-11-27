import { WORLD } from '../config/constants.js';
import { roomMeta, projects, experience, skills } from '../content/portfolio.js';

const S = WORLD.SHAFT_HALF;
const C = WORLD.CHUNK_HEIGHT;

// Each shaft face has a frame whose local +Z points toward the shaft axis.
export const SIDES = {
  north: { theta: 0, origin: [0, 0, -S] },
  east: { theta: -Math.PI / 2, origin: [S, 0, 0] },
  south: { theta: Math.PI, origin: [0, 0, S] },
  west: { theta: Math.PI / 2, origin: [-S, 0, 0] },
};
export const SIDE_NAMES = Object.keys(SIDES);

export const PLATFORM = { length: 12, width: 6 };
export const DOOR = { width: 4.2, height: 4.4 };

/** Rotate a local (x, z) by theta about Y (same convention as three.js rotation.y). */
export function rotY(x, z, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [x * c + z * s, -x * s + z * c];
}
export function rotYInverse(x, z, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [x * c - z * s, x * s + z * c];
}

// Layout per chamber: which stratum, which face, interior size, and props.
const layouts = {
  about: { chunk: 1, side: 'north', floorY: -40, width: 16, depth: 18, height: 7.5 },
  skills: { chunk: 2, side: 'east', floorY: -38, width: 14, depth: 15, height: 7 },
  projects: { chunk: 3, side: 'south', floorY: -40, width: 11, depth: 27, height: 5.8 },
  experience: { chunk: 4, side: 'west', floorY: -38, width: 9, depth: 30, height: 5.2 },
  contact: { chunk: 5, side: 'north', floorY: -40, width: 13, depth: 15, height: 9.5 },
};

// Interactive stations and obstacles (room-local metres; interior is z < 0).
function interiorFor(id, L) {
  const w2 = L.width / 2;
  switch (id) {
    case 'about':
      return {
        obstacles: [
          { type: 'box', x0: -1.6, x1: 1.6, z0: -10.2, z1: -7.8 }, // low table + cushions
          { type: 'box', x0: -3.2, x1: 3.2, z0: -18, z1: -15.6 }, // tokonoma alcove dais
          ...[-5.2, 5.2].flatMap((x) => [-4, -8, -12].map((z) => ({ type: 'circle', x, z, r: 0.45 }))), // pillars
        ],
        stations: [
          { id: 'scroll', x: 0, z: -14.2, r: 3.2, label: 'The hanging scroll' },
          { id: 'table', x: 0, z: -9, r: 3.0, label: 'The tea table' },
        ],
      };
    case 'skills': {
      const n = skills.length;
      return {
        obstacles: [{ type: 'circle', x: 0, z: -8.6, r: 2.75 }],
        stations: skills.map((s, i) => {
          const a = (i / n) * Math.PI * 2 + Math.PI / 2;
          return { id: s.category, x: Math.cos(a) * 4.1, z: -8.6 + Math.sin(a) * 4.1, r: 1.9, label: s.category, angle: a };
        }),
      };
    }
    case 'projects': {
      const rows = Math.ceil(projects.length / 2);
      return {
        obstacles: projects.map((_, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const z = -4.5 - Math.floor(i / 2) * (20 / Math.max(1, rows - 1 || 1));
          return { type: 'box', x0: side * (w2 - 1.8) - 0.55, x1: side * (w2 - 1.8) + 0.55, z0: z - 0.55, z1: z + 0.55 };
        }),
        stations: projects.map((p, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          const z = -4.5 - Math.floor(i / 2) * (20 / Math.max(1, rows - 1 || 1));
          return { id: p.id, x: side * (w2 - 2.6), z, r: 2.4, label: p.title, side, pedestalX: side * (w2 - 1.8) };
        }),
      };
    }
    case 'experience': {
      const n = experience.length;
      return {
        // Lantern posts alternate along the walls; the visitor walks the centre line.
        obstacles: experience.map((_, i) => ({ type: 'circle', x: i % 2 ? 2.5 : -2.5, z: -6 - i * (21 / Math.max(1, n - 1)), r: 0.55 })),
        stations: experience.map((e, i) => ({ id: e.id, x: 0, z: -6 - i * (21 / Math.max(1, n - 1)), r: 2.7, label: `${e.year} · ${e.role}`, postX: i % 2 ? 2.5 : -2.5 })),
      };
    }
    case 'contact':
      return {
        obstacles: [{ type: 'box', x0: -3.4, x1: 3.4, z0: -15, z1: -12.4 }],
        stations: [{ id: 'gate', x: 0, z: -9.5, r: 4, label: 'The Last Gate' }],
      };
    default:
      return { obstacles: [], stations: [] };
  }
}

export const rooms = roomMeta.map((meta, index) => {
  const L = layouts[meta.id];
  const side = SIDES[L.side];
  const theta = side.theta;
  const chunkTop = -L.chunk * C;
  const floorY = chunkTop + L.floorY; // canonical world Y (period space)
  const origin = { x: side.origin[0], y: floorY, z: side.origin[2] };
  const w2 = L.width / 2;
  const interior = interiorFor(meta.id, L);

  const walkRects = [
    { x0: -w2 + 0.45, x1: w2 - 0.45, z0: -L.depth + 0.45, z1: -0.3 },
    { x0: -DOOR.width / 2 + 0.35, x1: DOOR.width / 2 - 0.35, z0: -0.8, z1: 0.8 },
    { x0: -PLATFORM.width / 2 + 0.4, x1: PLATFORM.width / 2 - 0.4, z0: 0.2, z1: PLATFORM.length - 0.45 },
  ];

  const toWorld = (lx, ly, lz) => {
    const [wx, wz] = rotY(lx, lz, theta);
    return { x: origin.x + wx, y: origin.y + ly, z: origin.z + wz };
  };
  const toLocal = (wx, wy, wz) => {
    const [lx, lz] = rotYInverse(wx - origin.x, wz - origin.z, theta);
    return { x: lx, y: wy - origin.y, z: lz };
  };

  return {
    ...meta,
    index,
    chunk: L.chunk,
    side: L.side,
    theta,
    origin,
    floorY,
    chunkLocalY: L.floorY,
    width: L.width,
    depth: L.depth,
    height: L.height,
    walkRects,
    obstacles: interior.obstacles,
    stations: interior.stations,
    // Exclusion box in face-local coordinates for the facade generator.
    exclusion: { u0: -w2 - 1.4, u1: w2 + 1.4, v0: L.floorY - 2, v1: L.floorY + L.height + 3.4 },
    // Poses (room-local)
    landingPoint: { x: 0, z: 4.5 }, // on the platform after touchdown
    explorePoint: { x: 0, z: -3.2 }, // inside the threshold
    edgePoint: { x: 0, z: PLATFORM.length - 0.9 }, // platform tip
    toWorld,
    toLocal,
    // yaw that faces into the room (local -Z)
    yawInward: theta,
    yawOutward: theta + Math.PI,
  };
});

export const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
export const roomsByChunk = Object.fromEntries(rooms.map((r) => [r.chunk, r]));
