import * as THREE from 'three';
import { PLAYER, WORLD } from '../config/constants.js';
import { runtime } from '../state/store.js';
import { rooms, PLATFORM, rotYInverse } from '../rooms/roomDefs.js';
import { periodicDelta } from '../utils/device.js';
import { resolveMove } from './collision.js';

const damp = THREE.MathUtils.damp;

export function forwardRight(yaw) {
  return {
    fx: -Math.sin(yaw),
    fz: -Math.cos(yaw),
    rx: Math.cos(yaw),
    rz: -Math.sin(yaw),
  };
}

/** Room proximity while falling. Returns { near, land }. */
export function fallingProximity(pos) {
  let near = null;
  let land = null;
  let best = Infinity;
  for (const room of rooms) {
    const dy = periodicDelta(pos.y, room.floorY, WORLD.PERIOD);
    if (room.id === runtime.ignoreRoomId) {
      if (dy > -6) continue;
      runtime.ignoreRoomId = null;
    }
    if (dy < -1 || dy > 34) continue;
    const { x: lx, z: lz } = room.toLocal(pos.x, pos.y, pos.z);
    if (Math.abs(lx) < 10 && lz > -2 && lz < 22) {
      if (dy < best) {
        best = dy;
        near = room;
      }
      const overPier = Math.abs(lx) < PLATFORM.width / 2 - 0.2 && lz > 0.3 && lz < PLATFORM.length - 0.1;
      if (overPier && dy <= PLAYER.EYE_HEIGHT + 0.1) land = room;
    }
  }
  return { near, land };
}

/** Free fall through the shaft with air control and soft walls. */
const DEFAULT_MOTION = { rise: 7, fall: PLAYER.TERMINAL, dive: PLAYER.TERMINAL_DIVE, agility: PLAYER.AIR_SPEED };

/**
 * Flight through the shaft: fall by default, rise (Space) or dive (Shift) at
 * the chosen character's speeds, with air control and soft walls.
 */
export function stepFalling(dt, move, { rise, dive, reduced, nearRoom, motion = DEFAULT_MOTION }) {
  const p = runtime.pos;
  const v = runtime.vel;
  // Reduced motion caps every speed so nothing rushes past.
  const cap = (x) => (reduced ? Math.min(x, PLAYER.TERMINAL_REDUCED) : x);
  let targetVy;
  let response = PLAYER.FALL_RESPONSE;
  if (rise && !dive) {
    targetVy = cap(motion.rise);
    response = 1.6;
  } else if (dive) {
    targetVy = -cap(motion.dive);
  } else {
    targetVy = -cap(nearRoom ? Math.min(motion.fall, PLAYER.TERMINAL_NEAR_ROOM) : motion.fall);
  }
  v.y = damp(v.y, targetVy, response, dt);

  const { fx, fz, rx, rz } = forwardRight(runtime.yaw);
  const agility = motion.agility ?? PLAYER.AIR_SPEED;
  const tx = (fx * move.y + rx * move.x) * agility;
  const tz = (fz * move.y + rz * move.x) * agility;
  v.x = damp(v.x, tx, PLAYER.AIR_ACCEL, dt);
  v.z = damp(v.z, tz, PLAYER.AIR_ACCEL, dt);

  p.addScaledVector(v, dt);

  // Soft shaft walls: spring back inside the clear zone.
  const L = WORLD.CLEAR_HALF;
  for (const axis of ['x', 'z']) {
    const over = Math.abs(p[axis]) - L;
    if (over > 0) {
      const s = Math.sign(p[axis]);
      p[axis] -= s * over * Math.min(1, dt * 6);
      if (Math.sign(v[axis]) === s) v[axis] *= Math.max(0, 1 - dt * 8);
      p[axis] = THREE.MathUtils.clamp(p[axis], -L - 0.9, L + 0.9);
    }
  }

  // Seamless wrap both ways: the castle repeats every PERIOD metres.
  if (p.y < WORLD.WRAP_Y) p.y += WORLD.PERIOD;
  else if (v.y > 0 && p.y > WORLD.WRAP_Y + WORLD.PERIOD) p.y -= WORLD.PERIOD;

  runtime.fallSpeed = -v.y;
  runtime.speed = v.length();

  // Gentle bank into lateral motion + slow drift. Never shakes.
  const lateral = v.x * rx + v.z * rz;
  const drift = reduced ? 0 : Math.sin(runtime.time * 0.37) * 0.022 + Math.sin(runtime.time * 0.13) * 0.015;
  const targetRoll = reduced ? 0 : THREE.MathUtils.clamp(-lateral * 0.012, -0.07, 0.07) + drift;
  runtime.roll = damp(runtime.roll, targetRoll, 2.2, dt);
  const targetFov = reduced ? PLAYER.BASE_FOV : PLAYER.BASE_FOV + THREE.MathUtils.clamp((Math.abs(v.y) - 8) * 0.55, -2, 10);
  runtime.fov = damp(runtime.fov, targetFov, 2, dt);
  runtime.bob = damp(runtime.bob, 0, 6, dt);
}

/** Walking inside a chamber. Returns { station, atEdge }. */
export function stepGround(dt, move, room, { run, reduced }) {
  const v = runtime.vel;
  const { fx, fz, rx, rz } = forwardRight(runtime.yaw);
  const speed = run ? PLAYER.RUN_SPEED : PLAYER.WALK_SPEED;
  const tx = (fx * move.y + rx * move.x) * speed;
  const tz = (fz * move.y + rz * move.x) * speed;
  v.x = damp(v.x, tx, PLAYER.GROUND_ACCEL, dt);
  v.z = damp(v.z, tz, PLAYER.GROUND_ACCEL, dt);
  v.y = 0;

  const local = room.toLocal(runtime.pos.x, runtime.pos.y, runtime.pos.z);
  const [ldx, ldz] = rotYInverse(v.x * dt, v.z * dt, room.worldTheta);
  const r = resolveMove(room, local.x, local.z, ldx, ldz, PLAYER.RADIUS);
  const w = room.toWorld(r.x, PLAYER.EYE_HEIGHT, r.z);
  // Real displacement → velocity (so sliding along walls feels right).
  if (dt > 0) {
    v.x = (w.x - runtime.pos.x) / dt;
    v.z = (w.z - runtime.pos.z) / dt;
  }
  runtime.pos.set(w.x, w.y, w.z);
  runtime.speed = Math.hypot(v.x, v.z);
  runtime.fallSpeed = 0;

  // Head bob (subtle; disabled in reduced motion)
  if (!reduced && runtime.speed > 0.2) {
    runtime.bobPhase += dt * runtime.speed * 2.4;
    runtime.bob = Math.sin(runtime.bobPhase) * 0.028 * Math.min(1, runtime.speed / PLAYER.WALK_SPEED);
  } else {
    runtime.bob = damp(runtime.bob, 0, 8, dt);
  }
  runtime.roll = damp(runtime.roll, 0, 6, dt);
  runtime.fov = damp(runtime.fov, PLAYER.BASE_FOV, 3, dt);

  let station = null;
  let bestD = Infinity;
  for (const s of room.stations) {
    const d = Math.hypot(r.x - s.x, r.z - s.z);
    if (d < s.r && d < bestD) {
      bestD = d;
      station = s;
    }
  }
  return { station, atEdge: r.z > PLATFORM.length - 2.6 };
}
