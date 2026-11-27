import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore, runtime } from '../state/store.js';
import { PLAYER } from '../config/constants.js';
import { input } from '../input/InputManager.js';
import { roomById } from '../rooms/roomDefs.js';
import { treadmill } from '../world/treadmill.js';
import { sharedUniforms } from '../architecture/materials.js';
import { audio } from '../audio/AudioManager.js';
import { fallingProximity, stepFalling, stepGround } from './motion.js';
import { placeAtIntro, playLanding, playReturn } from '../animation/timelines.js';

const LOOK_SPEED = 0.0022;

/**
 * First-person camera controller. Runs before every other frame callback
 * (priority -1) so the world, sky and particles always see the final pose.
 */
export function PlayerController() {
  const { camera, gl } = useThree();
  const nearRef = useRef(null);
  const shiftTimer = useRef(40);

  useEffect(() => {
    input.attach(gl.domElement);
    placeAtIntro();
    const onLock = () => useStore.getState().setPointerLocked(document.pointerLockElement === gl.domElement);
    document.addEventListener('pointerlockchange', onLock);
    return () => {
      input.detach();
      document.removeEventListener('pointerlockchange', onLock);
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    runtime.time += dt;
    sharedUniforms.uTime.value = runtime.time;
    const store = useStore.getState();
    const { phase, settings } = store;
    const reduced = settings.reducedMotion;

    // ── Look ──
    const look = input.takeLook();
    const canLook = !runtime.cinematic && (phase === 'falling' || phase === 'room');
    if (canLook) {
      const k = LOOK_SPEED * settings.sensitivity;
      runtime.yaw -= look.dx * k;
      runtime.pitch -= look.dy * k * (settings.invertY ? -1 : 1);
      runtime.pitch = THREE.MathUtils.clamp(runtime.pitch, -PLAYER.PITCH_LIMIT, PLAYER.PITCH_LIMIT);
    }

    // ── Movement ──
    const overlayOpen = store.mapOpen || store.settingsOpen;
    const move = overlayOpen ? { x: 0, y: 0 } : input.moveVector();

    if (phase === 'intro' && !runtime.cinematic) {
      // Idle drift on the balcony behind the title screen.
      if (!reduced) {
        runtime.yaw = Math.PI + Math.sin(runtime.time * 0.12) * 0.22;
        runtime.pitch = -0.1 + Math.sin(runtime.time * 0.09) * 0.06;
      }
    } else if (phase === 'falling' && !runtime.cinematic) {
      const { near, land } = fallingProximity(runtime.pos);
      stepFalling(dt, move, {
        brake: input.pressed('brake') || input.touchBrake,
        dive: input.pressed('dive') || input.touchDive,
        reduced,
        nearRoom: !!near,
      });
      if (near?.id !== nearRef.current) {
        nearRef.current = near?.id ?? null;
        store.setNearbyRoom(nearRef.current);
        if (near) audio.playSfx('chime');
      }
      if (land) playLanding(land);
      else if (near && input.consume('interact')) playLanding(near);

      // The castle shifts now and then while you fall.
      shiftTimer.current -= dt;
      if (shiftTimer.current <= 0) {
        shiftTimer.current = 38 + Math.random() * 20;
        store.triggerShift();
        audio.playSfx('shift');
      }
    } else if (phase === 'room' && !runtime.cinematic) {
      const room = roomById[store.activeRoomId];
      if (room) {
        const { station, atEdge } = stepGround(dt, move, room, { run: input.pressed('run'), reduced });
        store.setFocusedStation(station ? { roomId: room.id, id: station.id, label: station.label } : null);
        store.setAtPlatformEdge(atEdge);
        if (input.consume('return') || (atEdge && input.consume('interact'))) playReturn(room);
        else if (input.consume('interact')) store.togglePanel();
      }
    }

    // Actions that weren't consumed this frame don't linger.
    input.consume('interact');
    input.consume('return');

    // ── Apply pose ──
    camera.position.set(runtime.pos.x, runtime.pos.y + runtime.bob, runtime.pos.z);
    camera.rotation.set(runtime.pitch, runtime.yaw, runtime.roll, 'YXZ');
    if (Math.abs(camera.fov - runtime.fov) > 0.01) {
      camera.fov = runtime.fov;
      camera.updateProjectionMatrix();
    }

    treadmill.update(runtime.pos.y);
    audio.setWind(phase === 'falling' || phase === 'entering' || phase === 'returning' ? Math.max(runtime.fallSpeed, phase === 'entering' ? 6 : 0) : 0);
  }, -1);

  return null;
}
