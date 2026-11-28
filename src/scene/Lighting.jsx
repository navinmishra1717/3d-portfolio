import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { treadmill, roomAnchors } from '../world/treadmill.js';
import { rooms } from '../rooms/roomDefs.js';
import { useStore, runtime } from '../state/store.js';
import { WORLD } from '../config/constants.js';
import { periodicDelta } from '../utils/device.js';
import { worldToCanonical } from '../world/worldFrame.js';
import { characterById } from '../content/characters.js';

const _fwd = new THREE.Vector3();
const _d = new THREE.Vector3();
const _cam = new THREE.Vector3();
const _accent = new THREE.Color();

/**
 * A fixed pool of point lights that follows the most relevant lantern anchors
 * around the camera. The number of lights never changes (no shader recompiles);
 * lights fade out, jump to a new anchor, and fade back in.
 * Lives inside the castle's turning frame, so anchors and lights are in
 * canonical (castle) space and turn with the architecture.
 */
export function LightPool({ count }) {
  const lightRefs = useRef([]);
  const frame = useRef(0);
  const slots = useMemo(() => Array.from({ length: count }, () => ({ key: null, next: null, intensity: 0, target: 0, color: new THREE.Color('#ff9a45') })), [count]);

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05);
    frame.current++;
    if (frame.current % 6 === 0) {
      camera.getWorldDirection(_fwd);
      const [fx, fz] = worldToCanonical(_fwd.x, _fwd.z);
      _fwd.set(fx, _fwd.y, fz);
      const [cx, cz] = worldToCanonical(camera.position.x, camera.position.z);
      _cam.set(cx, camera.position.y, cz);
      const cand = [];
      const consider = (a) => {
        _d.set(a.x - _cam.x, a.y - _cam.y, a.z - _cam.z);
        const dist = _d.length();
        if (dist > 48) return;
        const facing = _d.dot(_fwd) / Math.max(dist, 0.001);
        const score = (a.strength ?? 1) / (1 + dist * dist * 0.02) * (facing > -0.3 ? 1 : 0.35);
        cand.push({ a, score });
      };
      for (const a of treadmill.visibleAnchors()) consider(a);
      for (const list of roomAnchors.values()) for (const a of list) consider(a);
      cand.sort((p, q) => q.score - p.score);
      const chosen = cand.slice(0, count);
      const chosenKeys = new Set(chosen.map((c) => c.a.key));
      const kept = new Set();
      slots.forEach((s) => {
        if (s.key && chosenKeys.has(s.key)) {
          kept.add(s.key);
          if (s.next === 'fade') s.next = null;
        } else if (s.key) s.next = 'fade';
      });
      const queue = chosen.filter((c) => !kept.has(c.a.key));
      slots.forEach((s) => {
        if ((s.key === null || s.next === 'fade') && queue.length) s.next = queue.shift().a;
      });
    }
    slots.forEach((s, i) => {
      const light = lightRefs.current[i];
      if (!light) return;
      if (s.next) {
        s.intensity = Math.max(0, s.intensity - dt * 6);
        if (s.intensity <= 0.01) {
          if (s.next === 'fade') {
            s.key = null;
            s.target = 0;
          } else {
            const a = s.next;
            s.key = a.key;
            light.position.set(a.x, a.y, a.z);
            s.target = a.strength ?? 1;
            light.color.set(a.color ?? '#ff9a45');
          }
          s.next = null;
        }
      } else {
        s.intensity += (s.target - s.intensity) * Math.min(1, dt * 3);
      }
      light.intensity = s.intensity * 42;
    });
  });

  return (
    <>
      {slots.map((_, i) => (
        <pointLight key={i} ref={(el) => (lightRefs.current[i] = el)} intensity={0} distance={32} decay={2} color="#ff9a45" />
      ))}
    </>
  );
}

/** Shadow-casting key light that hangs from the ceiling of the nearest chamber. */
function ChamberKeyLight({ shadows }) {
  const ref = useRef();
  const target = useMemo(() => new THREE.Object3D(), []);
  const level = useRef(0);
  useFrame((_, delta) => {
    const light = ref.current;
    if (!light) return;
    let best = null;
    let bestD = 70;
    for (const r of rooms) {
      const dy = Math.abs(periodicDelta(runtime.pos.y, r.floorY, WORLD.PERIOD));
      if (dy < bestD) {
        bestD = dy;
        best = r;
      }
    }
    const want = best ? 1 : 0;
    level.current += (want - level.current) * Math.min(1, delta * 2);
    light.intensity = level.current * 90;
    if (best) {
      const p = best.toWorld(0, best.height - 0.5, -best.depth * 0.42);
      const t = best.toWorld(0, 0, -best.depth * 0.55);
      light.position.set(p.x, p.y, p.z);
      target.position.set(t.x, t.y, t.z);
      target.updateMatrixWorld();
    }
  });
  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={ref}
        target={target}
        color="#ffb071"
        angle={1.05}
        penumbra={0.85}
        distance={40}
        decay={2}
        intensity={0}
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
      />
    </>
  );
}

/** A faint warm light carried with the visitor so nearby surfaces always read. */
function CarriedLight() {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current) return;
    const { phase, settings } = useStore.getState();
    const third = settings.view === 'third';
    const cc = runtime.chooseCam;
    if (cc.active) {
      // Character select: a soft key light from the camera side so the figure isn't a silhouette.
      ref.current.position.set(cc.x * 0.6, cc.y + 0.9, (cc.z + runtime.pos.z) / 2 + 0.6);
      ref.current.intensity = 11;
      // Tint the key toward the chosen character's accent.
      const accent = characterById[settings.character]?.accent ?? '#ffb27a';
      ref.current.color.set('#ffb27a').lerp(_accent.set(accent), 0.45);
      return;
    }
    ref.current.color.set('#ffb27a');
    ref.current.position.copy(runtime.pos);
    // First person: just above the eyes. Third person: at the wanderer's lantern (avoids blowing out the hat).
    ref.current.position.y += third ? -0.75 : 0.4;
    ref.current.intensity = (phase === 'room' ? 4 : 9) * (third ? 0.8 : 1);
  });
  return <pointLight ref={ref} color="#ffb27a" intensity={4} distance={12} decay={2} />;
}

export function Lighting({ quality }) {
  return (
    <>
      <hemisphereLight args={['#ff9b5c', '#2a0e1c', 0.5]} />
      <ambientLight color="#4a2420" intensity={0.35} />
      <directionalLight position={[20, 40, 10]} color="#7a5cff" intensity={0.12} />
      <ChamberKeyLight shadows={quality.shadows} />
      <CarriedLight />
    </>
  );
}
