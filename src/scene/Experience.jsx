import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PALETTE, QUALITY } from '../config/constants.js';
import { useStore } from '../state/store.js';
import { input } from '../input/InputManager.js';
import { PlayerController } from '../player/PlayerController.jsx';
import { InfinityHall, WorldFrame } from '../world/InfinityHall.jsx';
import { PlayerAvatar } from '../player/PlayerAvatar.jsx';
import { DistantTowers } from '../world/DistantTowers.jsx';
import { useWorld } from '../world/useWorld.js';
import { treadmill } from '../world/treadmill.js';
import { Sky, Particles } from './Atmosphere.jsx';
import { Lighting, LightPool } from './Lighting.jsx';
import { PostFX } from './PostFX.jsx';

/**
 * Generates the world, then warms it up before reporting ready. On first load
 * the strata mount one per frame, and the hall stays hidden while its shaders compile in the background
 * (KHR_parallel_shader_compile), so no frame stalls on shader linking and the
 * intro keeps animating. Then a few frames upload the instance buffers.
 */
function World() {
  const chunks = useWorld();
  const { gl, scene, camera } = useThree();
  const hall = useRef();
  const [shown, setShown] = useState(() => useStore.getState().ready);
  // First load mounts one stratum per frame (instancing them in one commit is a long task).
  const [count, setCount] = useState(0);
  const mountedCount = shown ? chunks.length : Math.min(count, chunks.length);
  const mounted = useMemo(() => chunks.slice(0, mountedCount), [chunks, mountedCount]);
  const allMounted = chunks.length > 0 && mountedCount === chunks.length;
  const frames = useRef(-1);

  useEffect(() => {
    if (!allMounted) return;
    let cancelled = false;
    const reveal = () => {
      if (cancelled) return;
      treadmill.warmup = 3;
      setShown(true);
      frames.current = 0;
    };
    if (useStore.getState().ready || !hall.current) {
      reveal(); // quality change mid-visit: never hide the castle
      return;
    }
    useStore.getState().setLoading(0.9, 'Lighting the lanterns');
    let compiled;
    try {
      compiled = gl.compileAsync(hall.current, camera, scene);
    } catch {
      compiled = Promise.resolve(); // compiling ahead is an optimisation only
    }
    const giveUp = new Promise((r) => setTimeout(r, 8000));
    Promise.race([compiled, giveUp]).then(reveal, reveal);
    return () => {
      cancelled = true;
    };
  }, [chunks, allMounted]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(() => {
    if (!shown && count < chunks.length) setCount(count + 1);
    if (frames.current < 0) return;
    frames.current++;
    if (frames.current === 1) useStore.getState().setLoading(0.95, 'Opening the gate');
    if (frames.current === 4) {
      useStore.getState().setLoading(1, 'Ready');
      useStore.getState().setReady();
      frames.current = -1;
    }
  });

  return mounted.length ? (
    <group ref={hall} visible={shown}>
      <InfinityHall chunks={mounted} />
    </group>
  ) : null;
}

export default function Experience() {
  const qualityName = useStore((s) => s.settings.quality);
  const reducedMotion = useStore((s) => s.settings.reducedMotion);
  // Stop rendering entirely while the simple (2D) version is shown.
  const paused = useStore((s) => s.fallbackMode);
  const quality = QUALITY[qualityName] ?? QUALITY.high;

  const onPointerDown = (e) => {
    const { phase, mapOpen, settingsOpen, isTouch } = useStore.getState();
    if (isTouch || e.pointerType === 'touch') return;
    if ((phase === 'falling' || phase === 'room') && !mapOpen && !settingsOpen) input.requestPointerLock();
  };

  return (
    <div className="scene" onPointerDown={onPointerDown}>
      <Canvas
        flat
        frameloop={paused ? 'never' : 'always'}
        dpr={quality.dpr}
        shadows={quality.shadows}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: 70, near: 0.08, far: 900, position: [0, -8.4, -15] }}
        onCreated={(state) => {
          const { gl } = state;
          if (import.meta.env.DEV && window.__castle) window.__castle.three = state;
          gl.setClearColor('#050306');
          gl.domElement.setAttribute('tabindex', '0');
          gl.domElement.setAttribute('aria-label', 'The Infinity Castle, an explorable 3D portfolio. Use W A S D to move and the mouse to look.');
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            useStore.setState({ contextLost: true });
          });
        }}
      >
        <fogExp2 attach="fog" args={[PALETTE.fog, 0.0175]} />
        <PlayerController />
        <Sky />
        <Lighting quality={quality} />
        {/* Everything architectural turns together on each biwa strike. */}
        <WorldFrame>
          <World />
          <DistantTowers count={qualityName === 'high' ? 44 : 28} />
          <LightPool count={quality.poolLights} />
        </WorldFrame>
        <PlayerAvatar />
        <Particles dust={quality.dust} embers={quality.embers} />
        <PostFX mode={quality.postfx} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  );
}
