// Cinematic camera sequences. While one runs, `runtime.cinematic` is true and
// GSAP owns the camera pose; the controller hands control back on completion.
import gsap from 'gsap';
import * as THREE from 'three';
import { runtime, useStore } from '../state/store.js';
import { PLAYER, WORLD } from '../config/constants.js';
import { PLATFORM } from '../rooms/roomDefs.js';
import { periodicDelta } from '../utils/device.js';
import { audio } from '../audio/AudioManager.js';
import { fadeTo } from './fader.js';
import { worldFrame } from '../world/worldFrame.js';
import { BOOM_GROUND, viewDir, shoulderPoint, lookAngles } from '../player/cameraRig.js';

let active = null;

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Target yaw on the shortest arc from the current yaw. */
const nearYaw = (target) => runtime.yaw + wrapAngle(target - runtime.yaw);

function begin(phase) {
  active?.kill();
  runtime.cinematic = true;
  useStore.getState().setPhase(phase);
}

function end(phase) {
  runtime.cinematic = false;
  active = null;
  useStore.getState().setPhase(phase);
}

const reduced = () => useStore.getState().settings.reducedMotion;

// ─── Intro: the balcony where it begins ─────────────────────────────────────
export const INTRO_POSE = { x: 0, y: -10 + PLAYER.EYE_HEIGHT, z: -15, yaw: Math.PI, pitch: -0.12 };

export function placeAtIntro() {
  runtime.pos.set(INTRO_POSE.x, INTRO_POSE.y, INTRO_POSE.z);
  runtime.vel.set(0, 0, 0);
  runtime.yaw = INTRO_POSE.yaw;
  runtime.pitch = INTRO_POSE.pitch;
  runtime.roll = 0;
  runtime.fov = PLAYER.BASE_FOV;
}

export function playIntroFall() {
  begin('entering');
  const store = useStore.getState();
  if (reduced()) {
    return fadeTo(1, 0.6).then(() => {
      runtime.pos.set(0, -16, -7);
      runtime.vel.set(0, -3, 0);
      runtime.pitch = -0.35;
      runtime.roll = 0;
      end('falling');
      return fadeTo(0, 0.8);
    });
  }
  const p = runtime.pos;
  const tl = gsap.timeline({
    onComplete: () => {
      runtime.vel.set(0, -7.5, 1.2);
      end('falling');
    },
  });
  // Walk to the edge of the balcony, looking down into the abyss.
  tl.to(p, { z: -10.6, duration: 2.8, ease: 'power1.inOut' }, 0);
  tl.to(runtime, { pitch: -0.62, duration: 2.8, ease: 'sine.inOut' }, 0);
  tl.call(() => {
    store.triggerShift();
    audio.playSfx('shift');
  }, null, 1.6);
  // Step off: forward and down, accelerating.
  tl.to(p, { z: -7.2, duration: 1.5, ease: 'power1.out' }, 3.0);
  tl.to(p, { y: p.y - 9, duration: 1.5, ease: 'power2.in' }, 3.0);
  tl.to(runtime, { pitch: -0.45, roll: 0.05, fov: PLAYER.BASE_FOV + 6, duration: 1.5, ease: 'sine.inOut' }, 3.0);
  tl.call(() => audio.playSfx('whoosh'), null, 3.1);
  active = tl;
  return tl;
}

// ─── Landing: fall → pier → through the threshold ──────────────────────────
function walkIn(tl, room, at) {
  const inside = room.toWorld(room.explorePoint.x, PLAYER.EYE_HEIGHT, room.explorePoint.z);
  const p = runtime.pos;
  tl.to(p, { x: inside.x, z: inside.z, duration: 2.0, ease: 'power1.inOut' }, at);
  tl.to(runtime, { pitch: 0.02, duration: 2.0, ease: 'sine.inOut' }, at);
  // Footstep bob while walking in
  if (!reduced()) {
    const bob = { t: 0 };
    tl.to(bob, { t: 1, duration: 2.0, ease: 'none', onUpdate: () => (runtime.bob = Math.sin(bob.t * Math.PI * 6) * 0.025) }, at);
  }
}

function landingImpl(room) {
  const store = useStore.getState();
  begin('landing');
  store.setNearbyRoom(null);
  store.setActiveRoom(room.id);
  // Bring the camera into the chamber's canonical period copy.
  runtime.pos.y = room.floorY + periodicDelta(runtime.pos.y, room.floorY, WORLD.PERIOD);
  runtime.vel.set(0, 0, 0);
  const target = room.toWorld(room.landingPoint.x, PLAYER.EYE_HEIGHT, room.landingPoint.z);

  if (reduced()) {
    const tl = gsap.timeline({ onComplete: () => end('room') });
    tl.add(() => fadeTo(1, 0.45), 0);
    tl.call(() => {
      const inside = room.toWorld(room.explorePoint.x, PLAYER.EYE_HEIGHT, room.explorePoint.z);
      runtime.pos.set(inside.x, inside.y, inside.z);
      runtime.yaw = room.yawInward;
      runtime.pitch = 0;
      runtime.roll = 0;
      runtime.fov = PLAYER.BASE_FOV;
      runtime.bob = 0;
      fadeTo(0, 0.6);
    }, null, 0.5);
    tl.to({}, { duration: 0.6 });
    active = tl;
    return tl;
  }

  const p0 = runtime.pos.clone();
  const p2 = new THREE.Vector3(target.x, target.y, target.z);
  const p1 = p0.clone().lerp(p2, 0.5);
  p1.y = Math.max(p0.y, p2.y) + 1.2;
  const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
  const dur = THREE.MathUtils.clamp(p0.distanceTo(p2) / 7, 1.3, 2.8);
  const prog = { t: 0 };
  const tl = gsap.timeline({ onComplete: () => end('room') });
  tl.to(prog, { t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => runtime.pos.copy(curve.getPoint(prog.t)) }, 0);
  tl.to(runtime, { yaw: nearYaw(room.yawInward), pitch: -0.12, roll: 0, fov: PLAYER.BASE_FOV, duration: dur, ease: 'sine.inOut' }, 0);
  // Touchdown: a soft knee-bend, never a jolt.
  tl.call(() => audio.playSfx('land'), null, dur - 0.05);
  tl.to(runtime.pos, { y: target.y - 0.16, duration: 0.18, ease: 'power2.out' }, dur);
  tl.to(runtime.pos, { y: target.y, duration: 0.5, ease: 'sine.out' }, dur + 0.18);
  walkIn(tl, room, dur + 0.5);
  active = tl;
  return tl;
}

// ─── Return: out to the pier's edge → leap back into the castle ─────────────
function returnImpl(room) {
  const store = useStore.getState();
  begin('returning');
  runtime.vel.set(0, 0, 0);
  const finish = () => {
    runtime.ignoreRoomId = room.id;
    store.setActiveRoom(null);
    store.setFocusedStation(null);
    store.setAtPlatformEdge(false);
    end('falling');
  };
  const out = room.toWorld(0, PLAYER.EYE_HEIGHT, PLATFORM.length + 2.6);

  if (reduced()) {
    const tl = gsap.timeline({ onComplete: finish });
    tl.add(() => fadeTo(1, 0.45), 0);
    tl.call(() => {
      runtime.pos.set(out.x, out.y - 1.5, out.z);
      runtime.vel.set(0, -2.5, 0);
      runtime.yaw = room.yawOutward;
      runtime.pitch = -0.3;
      runtime.roll = 0;
      fadeTo(0, 0.6);
    }, null, 0.5);
    tl.to({}, { duration: 0.3 });
    active = tl;
    return tl;
  }

  const local = room.toLocal(runtime.pos.x, runtime.pos.y, runtime.pos.z);
  const edge = room.toWorld(0, PLAYER.EYE_HEIGHT, room.edgePoint.z);
  const walk = THREE.MathUtils.clamp(Math.hypot(local.x, local.z - room.edgePoint.z) / 6.5, 0.8, 3.2);
  const tl = gsap.timeline({
    onComplete: () => {
      const o = room.toWorld(0, 0, 0);
      const dir = room.toWorld(0, 0, 1);
      runtime.vel.set((dir.x - o.x) * 2.5, -6, (dir.z - o.z) * 2.5);
      finish();
    },
  });
  tl.to(runtime, { yaw: nearYaw(room.yawOutward), pitch: -0.05, duration: 0.9, ease: 'sine.inOut' }, 0);
  tl.to(runtime.pos, { x: edge.x, z: edge.z, duration: walk, ease: 'power1.inOut' }, 0.3);
  const bob = { t: 0 };
  tl.to(bob, { t: 1, duration: walk, ease: 'none', onUpdate: () => (runtime.bob = Math.sin(bob.t * Math.PI * 2 * walk * 1.6) * 0.025) }, 0.3);
  const leapAt = 0.3 + walk;
  tl.call(() => {
    store.triggerShift();
    audio.playSfx('shift');
    audio.playSfx('whoosh');
  }, null, leapAt);
  tl.to(runtime, { pitch: -0.55, fov: PLAYER.BASE_FOV + 5, duration: 1.1, ease: 'sine.inOut' }, leapAt);
  tl.to(runtime.pos, { x: out.x, z: out.z, duration: 1.1, ease: 'power1.out' }, leapAt);
  tl.to(runtime.pos, { y: out.y + 0.5, duration: 0.35, ease: 'sine.out' }, leapAt);
  tl.to(runtime.pos, { y: out.y - 3.5, duration: 0.75, ease: 'power2.in' }, leapAt + 0.35);
  active = tl;
  return tl;
}

// ─── Fast travel (chamber map / accessibility) ─────────────────────────────
function fastTravelImpl(room) {
  const store = useStore.getState();
  begin('landing');
  store.setActiveRoom(room.id);
  store.setNearbyRoom(null);
  const tl = gsap.timeline({ onComplete: () => end('room') });
  tl.add(() => fadeTo(1, 0.5), 0);
  tl.call(() => {
    const land = room.toWorld(room.landingPoint.x, PLAYER.EYE_HEIGHT, room.landingPoint.z);
    runtime.pos.set(land.x, land.y, land.z);
    runtime.vel.set(0, 0, 0);
    runtime.yaw = room.yawInward;
    runtime.pitch = -0.05;
    runtime.roll = 0;
    runtime.fov = PLAYER.BASE_FOV;
    fadeTo(0, 0.7);
  }, null, 0.55);
  if (reduced()) {
    tl.call(() => {
      const inside = room.toWorld(room.explorePoint.x, PLAYER.EYE_HEIGHT, room.explorePoint.z);
      runtime.pos.set(inside.x, inside.y, inside.z);
    }, null, 0.56);
    tl.to({}, { duration: 0.4 });
  } else {
    walkIn(tl, room, 0.9);
  }
  active = tl;
  return tl;
}

export function isCinematicActive() {
  return !!active;
}

// Camera targets are computed in world space, so a cinematic waits for an
// in-progress castle turn to finish (at most a few seconds) before starting.
let waiting = false;
function afterTurn(fn) {
  return (room) => {
    if (!worldFrame.turning) return fn(room);
    if (waiting) return null;
    waiting = true;
    const retry = () => {
      if (worldFrame.turning) gsap.delayedCall(0.15, retry);
      else {
        waiting = false;
        fn(room);
      }
    };
    gsap.delayedCall(0.15, retry);
    return null;
  };
}

export const playLanding = afterTurn(landingImpl);
export const playReturn = afterTurn(returnImpl);
export const playFastTravel = afterTurn(fastTravelImpl);

// ─── Character select: face the wanderer on the balcony, then step into their view ─
const PORTRAIT = {
  // Camera stands out on the balcony looking back at the wanderer (who faces the shaft).
  cam: { x: 0.5, y: -9.05, z: -11.4 },
  // Aim below the figure's feet so it stands in the upper frame, above the selection cards.
  target: { x: 0, y: -10.25, z: -15 },
};

export function playChooseIn() {
  const store = useStore.getState();
  placeAtIntro();
  store.setPhase('choosing');
  const cc = runtime.chooseCam;
  const from = runtime.camPose;
  const { yaw, pitch } = lookAngles(PORTRAIT.cam, PORTRAIT.target);
  Object.assign(cc, { active: true, x: from.x, y: from.y, z: from.z, yaw: from.yaw, pitch: from.pitch });
  active?.kill();
  if (reduced()) {
    Object.assign(cc, { ...PORTRAIT.cam, yaw, pitch });
    return null;
  }
  const targetYaw = cc.yaw + Math.atan2(Math.sin(yaw - cc.yaw), Math.cos(yaw - cc.yaw));
  active = gsap.to(cc, { ...PORTRAIT.cam, yaw: targetYaw, pitch, duration: 2.2, ease: 'power2.inOut', onComplete: () => (active = null) });
  return active;
}

/** Fly from the portrait into the chosen view (first / third person), then fall. */
export function playChooseOut() {
  const { settings } = useStore.getState();
  placeAtIntro();
  const cc = runtime.chooseCam;
  const target = new THREE.Vector3();
  if (settings.view === 'third') {
    const dir = viewDir(runtime.yaw, runtime.pitch, new THREE.Vector3());
    shoulderPoint(runtime.pos, runtime.yaw, 0, target).addScaledVector(dir, -BOOM_GROUND);
  } else {
    target.copy(runtime.pos);
  }
  const done = () => {
    cc.active = false;
    playIntroFall();
  };
  active?.kill();
  if (reduced()) {
    done();
    return null;
  }
  const targetYaw = cc.yaw + Math.atan2(Math.sin(runtime.yaw - cc.yaw), Math.cos(runtime.yaw - cc.yaw));
  active = gsap.to(cc, { x: target.x, y: target.y, z: target.z, yaw: targetYaw, pitch: runtime.pitch, duration: 1.5, ease: 'power2.inOut', onComplete: done });
  return active;
}
