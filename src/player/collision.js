// Grounded collision for chambers: the walkable area is a union of rectangles
// (interior, doorway, landing pier) in room-local space, minus obstacles.

export function insideWalkable(room, x, z) {
  for (const r of room.walkRects) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true;
  return false;
}

export function hitsObstacle(room, x, z, radius) {
  for (const o of room.obstacles) {
    if (o.type === 'circle') {
      if (Math.hypot(x - o.x, z - o.z) < o.r + radius) return true;
    } else if (x > o.x0 - radius && x < o.x1 + radius && z > o.z0 - radius && z < o.z1 + radius) return true;
  }
  return false;
}

export function isFree(room, x, z, radius) {
  return insideWalkable(room, x, z) && !hitsObstacle(room, x, z, radius);
}

/**
 * Axis-separated move with wall sliding. Returns the resolved local position.
 * If the visitor somehow starts outside the walkable area, any move that
 * re-enters it is allowed so they can never get stuck.
 */
export function resolveMove(room, x, z, dx, dz, radius) {
  const startFree = isFree(room, x, z, radius);
  let nx = x;
  let nz = z;
  if (isFree(room, x + dx, z, radius) || !startFree) nx = x + dx;
  if (isFree(room, nx, z + dz, radius) || !startFree) nz = z + dz;
  return { x: nx, z: nz };
}
