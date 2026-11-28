// Shared camera math for the controller and cinematics.
export const BOOM_FALL = 4.4;
export const BOOM_GROUND = 2.7;

/** View direction for a yaw / pitch pair (YXZ Euler, camera looks down -Z). */
export function viewDir(yaw, pitch, out) {
  const cp = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
}

/** Over-the-shoulder pivot: right of and slightly above the eyes. */
export function shoulderPoint(pos, yaw, bob, out) {
  return out.set(pos.x + Math.cos(yaw) * 0.45, pos.y + bob + 0.3, pos.z - Math.sin(yaw) * 0.45);
}

/** Yaw / pitch that look from `from` toward `to`. */
export function lookAngles(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}
