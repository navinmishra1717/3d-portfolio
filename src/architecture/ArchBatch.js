import * as THREE from 'three';
import { getKitGeometries, getKitMaterials } from './materials.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Records architecture as instanced boxes grouped by material kind, with a
 * transform stack so builders compose naturally (a room inside a cluster
 * inside a chunk). `toMeshes()` turns each bucket into one InstancedMesh:
 * a whole stratum of the castle costs ~10 draw calls.
 */
export class ArchBatch {
  constructor() {
    this.buckets = new Map();
    this.stack = [new THREE.Matrix4()];
    this.anchors = []; // world-ish (batch-local) positions of significant lights
  }

  get top() {
    return this.stack[this.stack.length - 1];
  }

  /** Push a local frame. rot = [x, y, z] Euler (XYZ), scale = number | [x,y,z]. */
  push(pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
    _p.set(pos[0], pos[1], pos[2]);
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    if (Array.isArray(scale)) _s.set(scale[0], scale[1], scale[2]);
    else _s.setScalar(scale);
    const local = new THREE.Matrix4().compose(_p, _q, _s);
    this.stack.push(this.top.clone().multiply(local));
    return this;
  }

  pop() {
    if (this.stack.length > 1) this.stack.pop();
    return this;
  }

  /** Run fn inside a pushed frame. */
  within(pos, rot, fn, scale = 1) {
    this.push(pos, rot, scale);
    fn(this);
    this.pop();
    return this;
  }

  bucket(kind) {
    let b = this.buckets.get(kind);
    if (!b) {
      b = { matrices: [], colors: [] };
      this.buckets.set(kind, b);
    }
    return b;
  }

  /**
   * Add a box centred at (cx, cy, cz) with size (sx, sy, sz).
   * color: hex/string/THREE.Color or a number (brightness multiplier).
   * rot: optional local Euler [x, y, z] around the box centre.
   */
  box(kind, cx, cy, cz, sx, sy, sz, color = 1, rot = null) {
    if (sx <= 0 || sy <= 0 || sz <= 0) return this;
    _p.set(cx, cy, cz);
    if (rot) _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    else _q.identity();
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s).premultiply(this.top);
    const b = this.bucket(kind);
    b.matrices.push(..._m.elements);
    if (typeof color === 'number' && color <= 16) _c.setScalar(color);
    else _c.set(color);
    b.colors.push(_c.r, _c.g, _c.b);
    return this;
  }

  /** Box spanning between two points (any orientation), with a square-ish section. */
  span(kind, a, b, w, h, color = 1) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.normalize();
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    // Orient local X along the span.
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    _m.compose(_p.set(mid[0], mid[1], mid[2]), q, _s.set(len, h, w)).premultiply(this.top);
    const bucket = this.bucket(kind);
    bucket.matrices.push(..._m.elements);
    if (typeof color === 'number' && color <= 16) _c.setScalar(color);
    else _c.set(color);
    bucket.colors.push(_c.r, _c.g, _c.b);
    return this;
  }

  /** Register a light anchor (used by the dynamic light pool). */
  anchor(x, y, z, strength = 1, color = '#ff9a45') {
    _p.set(x, y, z).applyMatrix4(this.top);
    this.anchors.push({ x: _p.x, y: _p.y, z: _p.z, strength, color });
    return this;
  }

  get count() {
    let n = 0;
    for (const b of this.buckets.values()) n += b.matrices.length / 16;
    return n;
  }

  toMeshes({ castShadow = false, receiveShadow = false } = {}) {
    const materials = getKitMaterials();
    const geos = getKitGeometries();
    const meshes = [];
    for (const [kind, b] of this.buckets) {
      const count = b.matrices.length / 16;
      if (!count) continue;
      const geometry = geos[kind] ?? geos.box;
      const material = materials[kind] ?? materials.wood;
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.array.set(b.matrices);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.colors), 3);
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox?.();
      mesh.castShadow = castShadow && kind !== 'glow' && kind !== 'paper';
      mesh.receiveShadow = receiveShadow;
      mesh.name = `kit:${kind}`;
      mesh.userData.kind = kind;
      meshes.push(mesh);
    }
    return meshes;
  }
}
