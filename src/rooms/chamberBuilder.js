import * as THREE from 'three';
import * as kit from '../architecture/kit.js';
import { DOOR, PLATFORM, SLOT_FRAME } from './roomDefs.js';

/**
 * Builds the architectural shell of a portfolio chamber in room-local space:
 * origin = threshold centre at floor level, +Z points out to the shaft,
 * the interior spans z ∈ [-depth, 0].
 */
export function buildChamberShell(b, room) {
  const { width: W, depth: D, height: H, accent, id } = room;
  const w2 = W / 2;
  const woodFloor = id === 'projects' || id === 'experience';

  // ── Floor ──
  b.box('wood', 0, -0.3, -D / 2, W + 0.8, 0.6, D + 0.4, 0.6);
  if (woodFloor) {
    for (let x = -w2 + 0.2, i = 0; x < w2 - 0.1; x += 0.42, i++) b.box('wood', x + 0.2, 0.02, -D / 2, 0.41, 0.04, D, 0.62 + (i % 3) * 0.06);
    // Tatami runner down the centre
    b.box('tatami', 0, 0.05, -D / 2 - 0.3, 1.82, 0.03, D - 2.2, 0.9);
  } else {
    kit.tatamiFloor(b, { z: -D / 2, width: W, depth: D, mats: true });
  }

  // ── Side walls: pillars + shoji bays + plaster above ──
  const bays = Math.max(2, Math.round(D / 3));
  const bay = D / bays;
  for (const s of [-1, 1]) {
    const x = s * (w2 - 0.06);
    for (let i = 0; i <= bays; i++) kit.pillar(b, s * (w2 - 0.12), -i * bay, 0, H, 0.32, 0.8);
    for (let i = 0; i < bays; i++) {
      kit.shojiWall(b, { x, z: -(i + 0.5) * bay, width: bay - 0.32, height: H - 0.1, axis: 'z', lit: 0.62 + ((i * 7) % 3) * 0.1, maxRows: 2 });
    }
    b.box('wood', s * (w2 + 0.2), H / 2, -D / 2, 0.3, H + 0.6, D + 0.6, 0.45); // exterior shell
    b.box('wood', s * (w2 - 0.18), 3.95, -D / 2, 0.14, 0.2, D, 0.85); // nageshi
  }

  // ── Back wall ──
  if (id !== 'contact') kit.shojiWall(b, { z: -D + 0.08, width: W - 0.4, height: H - 0.1, lit: 0.8, maxRows: 2 });
  else b.box('dark', 0, H / 2, -D + 0.06, W - 0.2, H, 0.12);
  b.box('wood', 0, H / 2, -D - 0.2, W + 0.6, H + 0.6, 0.3, 0.45);
  for (let i = 0; i <= Math.round(W / 3); i++) kit.pillar(b, -w2 + 0.12 + ((W - 0.24) / Math.round(W / 3)) * i, -D + 0.14, 0, H, 0.32, 0.8);

  // ── Coffered ceiling ──
  b.box('wood', 0, H + 0.2, -D / 2, W + 0.6, 0.4, D + 0.6, 0.35);
  b.box('wood', 0, H - 0.18, -D / 2, W - 0.2, 0.36, 0.3, 0.75);
  for (let z = -1.8; z > -D + 0.6; z -= 1.8) b.box('wood', 0, H - 0.1, z, W - 0.3, 0.2, 0.16, 0.7);
  for (let x = -w2 + 1.8; x < w2 - 0.6; x += 1.8) b.box('wood', x, H - 0.1, -D / 2, 0.16, 0.2, D - 0.3, 0.7);
  // Hanging lanterns along the room's spine (light anchors)
  for (let z = -3.5, i = 0; z > -D + 2; z -= 5.5, i++) {
    kit.lantern(b, { y: H - 1.6, z, size: 0.5, height: 0.72, hanging: 1.2, color: 1, anchor: true, strength: 1.1 });
  }

  // ── Front wall with doorway (interior + exterior faces) ──
  // Fill the facade gap reserved by the slot (sized for the largest chamber).
  const ext = SLOT_FRAME.u1;
  const top = SLOT_FRAME.top;
  const bottom = SLOT_FRAME.bottom;
  const dw = DOOR.width / 2;
  // Left and right wall blocks
  for (const s of [-1, 1]) {
    const x0 = s * dw;
    const x1 = s * ext;
    const cx = (x0 + x1) / 2;
    const ww = Math.abs(x1 - x0);
    b.box('wood', cx, (bottom + top) / 2, -0.15, ww, top - bottom, 0.3, 0.5);
    // Exterior shoji bands
    kit.shojiWall(b, { x: cx, y: 0.6, z: 0.05, width: ww - 0.6, height: 3.9, lit: 0.95, maxRows: 2, topFill: 'wood' });
    kit.shojiWall(b, { x: cx, y: 0.6, z: -0.36, width: ww - 0.6, height: H - 0.8, lit: 0.6, maxRows: 2 });
    kit.pillar(b, s * (ext - 0.25), 0.1, bottom, top, 0.5, 0.7);
  }
  // Lintel block above the door
  b.box('wood', 0, (DOOR.height + top) / 2, -0.15, DOOR.width + 0.1, top - DOOR.height, 0.3, 0.5);
  b.box('plaster', 0, (DOOR.height + 1.2 + H) / 2, 0.02, DOOR.width - 0.2, Math.max(0.2, H - DOOR.height - 1.0), 0.05, 0.7);
  // Under-floor band
  b.box('dark', 0, (bottom - 0.6) / 2, -0.4, ext * 2, Math.abs(bottom) - 0.6, 0.6);
  for (let x = -ext + 1; x < ext; x += 2.2) b.box('wood', x, bottom / 2, 0.1, 0.24, Math.abs(bottom), 0.24, 0.6);
  // Grand exterior eave
  kit.eaveRoof(b, { y: Math.max(H + 0.9, top - 3.2), z: -1.6, width: ext * 2 - 1, depth: 3.2, overhang: 2.2, pitch: 0.38 });

  // ── The portal gate ──
  b.within([0, 0, 0.45], [0, 0, 0], () => kit.portalGate(b, { width: DOOR.width + 0.6, height: DOOR.height, accent }));

  // ── Landing pier ──
  const L = PLATFORM.length;
  const pw = PLATFORM.width / 2;
  kit.floatingPlatform(b, { z: L / 2, width: PLATFORM.width, depth: L, thickness: 0.5, rails: ['left', 'right', 'front'], lanterns: false });
  for (const s of [-1, 1]) {
    // Accent edge glow for wayfinding from above
    b.box('glow', s * (pw - 0.25), 0.03, L / 2, 0.06, 0.02, L - 0.6, accent);
    // Lantern posts
    for (let z = 2.5; z < L; z += 3.2) {
      b.box('lacquer', s * (pw - 0.05), 0.75, z, 0.14, 1.5, 0.14);
      kit.lantern(b, { x: s * (pw - 0.05), y: 1.75, z, size: 0.3, height: 0.42, color: accent });
    }
    // Struts down to the facade
    b.span('wood', [s * (pw - 0.4), -0.6, L * 0.72], [s * (pw - 0.4), bottom + 0.5, 0.2], 0.24, 0.3, 0.55);
    // Beacon: columns of floating accent lanterns above the pier tip, visible from far above
    for (let y = 2.6; y < top + 6; y += 1.5) {
      b.box('floatLantern', s * (pw + 1.7), y, L - 1.2, 0.44, 0.6, 0.44, new THREE.Color(accent).multiplyScalar(0.75));
    }
  }
  b.anchor(0, 2.2, L - 1, 1.3, accent);
  b.anchor(0, 2.4, 3.2, 0.9, '#ffb071');
  b.box('glow', 0, 0.03, L - 0.35, PLATFORM.width - 0.6, 0.02, 0.06, accent);
}
