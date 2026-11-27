import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { useStore } from '../state/store.js';

/**
 * A group of architecture that rotates independently around its own pivot.
 *  - `speed`: continuous slow rotation (rad/s) around `axis`.
 *  - `shiftAngle`: on every castle-shift event the cluster swings by this angle
 *    with a weighty GSAP ease (0 disables). `shiftDelay` staggers clusters.
 * The pivot is the group's origin: place children relative to it.
 */
export function RotatingCluster({ position, rotation, axis = 'y', speed = 0.05, shiftAngle = 0, shiftDelay = 0, shiftDuration = 3.6, children }) {
  const shiftRef = useRef();
  const spinRef = useRef();
  const shiftId = useStore((s) => s.shiftId);
  const reduced = useStore((s) => s.settings.reducedMotion);

  useFrame((_, delta) => {
    if (!spinRef.current || !speed) return;
    spinRef.current.rotation[axis] += speed * Math.min(delta, 0.05) * (reduced ? 0.4 : 1);
  });

  useEffect(() => {
    if (!shiftId || !shiftAngle || !shiftRef.current) return undefined;
    const target = shiftRef.current.rotation;
    const tween = gsap.to(target, {
      [axis]: target[axis] + shiftAngle,
      duration: reduced ? shiftDuration * 1.6 : shiftDuration,
      delay: shiftDelay,
      ease: reduced ? 'sine.inOut' : 'power3.inOut',
    });
    return () => tween.progress(1).kill();
  }, [shiftId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <group position={position} rotation={rotation}>
      <group ref={shiftRef}>
        <group ref={spinRef}>{children}</group>
      </group>
    </group>
  );
}
