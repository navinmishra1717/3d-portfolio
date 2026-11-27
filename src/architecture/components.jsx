// Declarative React wrappers around the procedural kit. Use these for one-off
// placements (portfolio chambers, set pieces). The endless hall batches many
// builders into a few instanced meshes directly for performance.
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BatchMesh, useBatch } from './BatchMesh.jsx';
import * as kit from './kit.js';
import { RotatingCluster } from './RotatingCluster.jsx';

function kitComponent(builder, displayName) {
  function KitComponent({ position, rotation, scale, castShadow, receiveShadow, children, ...opts }) {
    const key = JSON.stringify(opts);
    const batch = useBatch((b) => builder(b, opts), [key]);
    return (
      <group position={position} rotation={rotation} scale={scale}>
        <BatchMesh batch={batch} castShadow={castShadow} receiveShadow={receiveShadow} />
        {children}
      </group>
    );
  }
  KitComponent.displayName = displayName;
  return KitComponent;
}

export const JapaneseRoom = kitComponent(kit.japaneseRoom, 'JapaneseRoom');
export const ShojiWall = kitComponent(kit.shojiWall, 'ShojiWall');
export const TatamiFloor = kitComponent(kit.tatamiFloor, 'TatamiFloor');
export const FloatingPlatform = kitComponent(kit.floatingPlatform, 'FloatingPlatform');
export const SuspendedRoom = kitComponent(kit.suspendedRoom, 'SuspendedRoom');
export const Corridor = kitComponent(kit.corridor, 'Corridor');
export const Staircase = kitComponent(kit.staircase, 'Staircase');
export const PagodaTower = kitComponent(kit.pagodaTower, 'PagodaTower');
export const EaveRoof = kitComponent(kit.eaveRoof, 'EaveRoof');
export const WoodenBeam = kitComponent(kit.woodenBeam, 'WoodenBeam');
export const Lantern = kitComponent(kit.lantern, 'Lantern');
export const ArchitecturalPortal = kitComponent(kit.portalGate, 'ArchitecturalPortal');

/** A staircase that turns slowly about its own pivot and joins castle shifts. */
export function RotatingStaircase({ position, axis = 'y', speed = 0.08, shiftAngle = Math.PI / 2, ...stairOpts }) {
  return (
    <RotatingCluster position={position} axis={axis} speed={speed} shiftAngle={shiftAngle}>
      <Staircase {...stairOpts} />
    </RotatingCluster>
  );
}

/** A lantern that sways on its cord (for hero placements). */
export function SwayingLantern({ position, amplitude = 0.06, ...opts }) {
  const ref = useRef();
  const seed = useRef(Math.random() * 10);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime + seed.current;
    ref.current.rotation.z = Math.sin(t * 0.9) * amplitude;
    ref.current.rotation.x = Math.sin(t * 0.7 + 1) * amplitude * 0.6;
  });
  return (
    <group position={position} ref={ref}>
      <Lantern {...opts} />
    </group>
  );
}
