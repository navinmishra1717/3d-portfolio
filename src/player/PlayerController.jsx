import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore, runtime } from '../state/store.js';
import { PLAYER } from '../config/constants.js';
import { input } from '../input/InputManager.js';
import { roomById, rotY } from '../rooms/roomDefs.js';
import { insideWalkable } from './collision.js';
import { characterById } from '../content/characters.js';
import { worldFrame } from '../world/worldFrame.js';
import { treadmill } from '../world/treadmill.js';
import { sharedUniforms } from '../architecture/materials.js';
import { audio } from '../audio/AudioManager.js';
import { fallingProximity, stepFalling, stepGround } from './motion.js';
import { placeAtIntro, playLanding, playReturn } from '../animation/timelines.js';

const damp = THREE.MathUtils.damp;
const LOOK_SPEED = 0.0022;
import { BOOM_FALL, BOOM_GROUND, viewDir, shoulderPoint } from './cameraRig.js';
const _dir = new THREE.Vector3();
const _shoulder = new THREE.Vector3();
const _cam = new THREE.Vector3();

/** Third-person boom length that keeps the camera inside a chamber's walkable space. */
function boomInRoom(room, maxLen) {
  for (let d = maxLen; d > 0.35; d -= 0.12) {
    _cam.copy(_shoulder).addScaledVector(_dir, -d);
    const l = room.toLocal(_cam.x, _cam.y, _cam.z);
    const underCeiling = l.z > 0.5 || l.y < room.height - 0.3;
    if (insideWalkable(room, l.x, l.z) && underCeiling && l.y > 0.3) return d;
  }
  return 0.35;
}

/**
 * Camera controller (first- or third-person). Runs before every other frame callback
 * (priority -1) so the world, sky and particles always see the final pose.
 */
export function PlayerController() {
  const { camera, gl } = useThree();
  const nearRef = useRef(null);
  const lastAngle = useRef(worldFrame.angle);
  const boom = useRef(BOOM_GROUND);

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

    // ── The castle's turn ──
    // A visitor inside a chamber turns with it; a falling visitor watches the castle sweep around them.
    const dAngle = worldFrame.angle - lastAngle.current;
    lastAngle.current = worldFrame.angle;
    if (dAngle !== 0 && phase === 'room') {
      const [x, z] = rotY(runtime.pos.x, runtime.pos.z, dAngle);
      runtime.pos.x = x;
      runtime.pos.z = z;
      runtime.yaw += dAngle;
    }
    if (worldFrame.group) worldFrame.group.rotation.y = worldFrame.angle;

    if (phase === 'intro' && !runtime.cinematic) {
      // Idle drift on the balcony behind the title screen.
      if (!reduced) {
        runtime.yaw = Math.PI + Math.sin(runtime.time * 0.12) * 0.22;
        runtime.pitch = -0.1 + Math.sin(runtime.time * 0.09) * 0.06;
      }
    } else if (phase === 'falling' && !runtime.cinematic) {
      // While the castle is turning, chambers are in motion: no landing until it settles.
      const { near, land } = worldFrame.turning ? { near: null, land: null } : fallingProximity(runtime.pos);
      stepFalling(dt, move, {
        rise: input.pressed('rise') || input.touchRise,
        dive: input.pressed('dive') || input.touchDive,
        motion: characterById[settings.character]?.motion,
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
    const cc = runtime.chooseCam;
    camera.rotation.set(runtime.pitch, runtime.yaw, runtime.roll, 'YXZ');
    if (cc.active) {
      // Character select: a free camera framing the wanderer on the balcony.
      camera.position.set(cc.x, cc.y, cc.z);
      camera.rotation.set(cc.pitch, cc.yaw, 0, 'YXZ');
      runtime.boom = 2;
    } else if (settings.view === 'third' && phase !== 'loading') {
      // Over-the-shoulder boom behind the avatar.
      viewDir(runtime.yaw, runtime.pitch, _dir);
      shoulderPoint(runtime.pos, runtime.yaw, runtime.bob, _shoulder);
      const airborne = phase === 'falling' || phase === 'entering' || (phase === 'returning' && runtime.pos.y < (roomById[store.activeRoomId]?.floorY ?? -1e9));
      let want = airborne ? BOOM_FALL : BOOM_GROUND;
      const room = roomById[store.activeRoomId];
      if (room && !airborne) {
        const l = room.toLocal(runtime.pos.x, runtime.pos.y, runtime.pos.z);
        if (insideWalkable(room, l.x, l.z)) want = boomInRoom(room, want);
      }
      // Pull in instantly (never through a wall), ease back out.
      boom.current = want < boom.current ? want : damp(boom.current, want, 2.5, dt);
      _cam.copy(_shoulder).addScaledVector(_dir, -boom.current);
      if (phase === 'falling') {
        _cam.x = THREE.MathUtils.clamp(_cam.x, -13.2, 13.2);
        _cam.z = THREE.MathUtils.clamp(_cam.z, -13.2, 13.2);
      }
      camera.position.copy(_cam);
      runtime.boom = boom.current;
    } else {
      camera.position.set(runtime.pos.x, runtime.pos.y + runtime.bob, runtime.pos.z);
      runtime.boom = 0;
    }
    const cp = runtime.camPose;
    cp.x = camera.position.x;
    cp.y = camera.position.y;
    cp.z = camera.position.z;
    cp.yaw = camera.rotation.y;
    cp.pitch = camera.rotation.x;
    if (Math.abs(camera.fov - runtime.fov) > 0.01) {
      camera.fov = runtime.fov;
      camera.updateProjectionMatrix();
    }

    treadmill.update(runtime.pos.y);
    audio.setWind(phase === 'falling' || phase === 'entering' || phase === 'returning' ? Math.max(Math.abs(runtime.fallSpeed), phase === 'entering' ? 6 : 0) : 0);
  }, -1);

  return null;
}
