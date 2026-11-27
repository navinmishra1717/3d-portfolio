import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import Castle from './Castle.jsx';
import { rooms } from '../data.js';

function CameraRig({ mode, setNearby, selectedRoom, setMode }) {
  const { camera } = useThree();
  const velocity = useRef(new THREE.Vector3(0, -1.35, 0));
  const keys = useRef({});
  const lastNearby = useRef(null);

  useEffect(() => {
    const down = e => { keys.current[e.code] = true; };
    const up = e => { keys.current[e.code] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  useEffect(() => {
    if (mode === 'intro') camera.position.set(0, 2.2, 10);
    if (mode === 'falling') camera.position.set(0, 3, 7);
  }, [mode, camera]);

  useFrame((_, delta) => {
    if (mode !== 'falling' && mode !== 'exploring') return;
    const dt = Math.min(delta, 0.04);
    const speed = mode === 'falling' ? 5.2 : 3.2;
    const forward = keys.current.KeyW || keys.current.ArrowUp;
    const back = keys.current.KeyS || keys.current.ArrowDown;
    const left = keys.current.KeyA || keys.current.ArrowLeft;
    const right = keys.current.KeyD || keys.current.ArrowRight;

    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize();
    const side = new THREE.Vector3().crossVectors(direction, camera.up).normalize();
    if (forward) camera.position.addScaledVector(direction, speed * dt);
    if (back) camera.position.addScaledVector(direction, -speed * dt);
    if (left) camera.position.addScaledVector(side, speed * dt);
    if (right) camera.position.addScaledVector(side, -speed * dt);

    if (mode === 'falling') {
      velocity.current.y = THREE.MathUtils.damp(velocity.current.y, -5.5, 0.7, dt);
      camera.position.y += velocity.current.y * dt;
      // Keep the camera inside the vertical castle shaft.
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -7.5, 7.5);
      let closest = null, closestDistance = Infinity;
      rooms.forEach(room => {
        const target = new THREE.Vector3(...room.position);
        const d = camera.position.distanceTo(target);
        if (d < closestDistance) { closestDistance = d; closest = room; }
      });
      if (closest && closestDistance < 3.0) {
        if (lastNearby.current !== closest.id) {
          lastNearby.current = closest.id;
          setNearby(closest);
        }
      } else {
        lastNearby.current = null;
        setNearby(null);
      }
      if (camera.position.y < -68) {
        camera.position.set(0, 3, 7);
        velocity.current.y = -1.35;
      }
    }
  });
  return null;
}

export default function Experience({ mode, setMode, activeRoom, setActiveRoom, audioRef }) {
  const [nearby, setNearby] = useState(null);
  const [locked, setLocked] = useState(false);
  const approach = useCallback(room => {
    setActiveRoom(room);
    setMode('exploring');
    document.exitPointerLock?.();
    setLocked(false);
  }, [setActiveRoom, setMode]);

  useEffect(() => {
    if (mode === 'falling') {
      setActiveRoom(null);
    }
  }, [mode, setActiveRoom]);

  return <div className="scene">
    <Canvas camera={{ position: [0,2.2,10], fov: 68, near: 0.1, far: 150 }} dpr={[1,1.7]}>
      <Suspense fallback={null}>
        <Castle onApproach={approach} />
        <CameraRig mode={mode} setNearby={setNearby} selectedRoom={activeRoom} setMode={setMode} />
        <PointerLockControls enabled={mode === 'falling'} onLock={()=>setLocked(true)} onUnlock={()=>setLocked(false)} />
      </Suspense>
    </Canvas>
    {mode === 'falling' && nearby && <button className="approach-hint" onClick={()=>approach(nearby)}>
      ENTER {nearby.subtitle} <span>↗</span>
    </button>}
    {mode === 'falling' && <div className="controls-hint">
      {locked ? 'MOUSE TO LOOK · WASD / ARROWS TO MOVE' : 'CLICK THE WORLD TO CAPTURE MOUSE'}
      <span>Move close to a glowing doorway to land</span>
    </div>}
    {mode === 'exploring' && activeRoom && <div className="room-panel">
      <div className="eyebrow">{activeRoom.subtitle}</div>
      <h2>{activeRoom.title}</h2>
      <p>{activeRoom.description}</p>
      <ul>{activeRoom.details.map((item,i)=><li key={i}>{item}</li>)}</ul>
      <button className="primary-button" onClick={()=>{setActiveRoom(null);setMode('falling');}}>RETURN TO THE FALL</button>
    </div>}
  </div>;
}