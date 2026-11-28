import { create } from 'zustand';
import * as THREE from 'three';
import { PLAYER } from '../config/constants.js';
import { detectQuality, prefersReducedMotion, isTouchDevice } from '../utils/device.js';

// ─── Persistent settings ────────────────────────────────────────────────────
const SETTINGS_KEY = 'endless-castle:settings:v1';

const defaultSettings = {
  sensitivity: 1, // multiplier on the base look speed
  invertY: false,
  reducedMotion: prefersReducedMotion(),
  volume: 0.7,
  muted: false,
  ambience: true,
  quality: detectQuality(),
  view: 'first', // 'first' | 'third'
  character: 'ember', // see src/content/characters.js
};

function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch {
    return defaultSettings;
  }
}

function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: settings live for this session only */
  }
}

// ─── Reactive store (UI + phase machine) ────────────────────────────────────
// phase: loading → intro → choosing → entering → falling ⇄ landing → room → returning → falling
export const useStore = create((set, get) => ({
  phase: 'loading',
  ready: false,
  loadingProgress: 0,
  loadingLabel: 'Raising the castle',
  audioSource: null, // 'track' | 'procedural' | null

  activeRoomId: null,
  nearbyRoomId: null,
  focusedStation: null, // { roomId, id }
  atPlatformEdge: false,
  pointerLocked: false,
  panelOpen: true,
  mapOpen: false,
  settingsOpen: false,
  helpVisible: true,
  fallbackMode: false, // simple 2D portfolio (no WebGL / user choice)
  contextLost: false,
  shiftId: 0, // increments on every "castle shift" cinematic
  turnId: 0, // increments on every biwa strike that turns the castle 90°
  layoutVersion: 0, // increments if the chamber layout changes
  isTouch: isTouchDevice(),

  settings: loadSettings(),

  setPhase: (phase) => set({ phase }),
  setReady: () => set({ ready: true, phase: get().phase === 'loading' ? 'intro' : get().phase }),
  setLoading: (loadingProgress, loadingLabel) =>
    set((s) => ({ loadingProgress: Math.max(s.loadingProgress, loadingProgress), loadingLabel: loadingLabel ?? s.loadingLabel })),
  setNearbyRoom: (nearbyRoomId) => get().nearbyRoomId !== nearbyRoomId && set({ nearbyRoomId }),
  setFocusedStation: (station) => {
    const cur = get().focusedStation;
    if (cur?.id === station?.id) return;
    set({ focusedStation: station });
  },
  setAtPlatformEdge: (v) => get().atPlatformEdge !== v && set({ atPlatformEdge: v }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  setActiveRoom: (activeRoomId) => set({ activeRoomId, focusedStation: null, panelOpen: true }),
  togglePanel: () => set((s) => ({ panelOpen: !s.panelOpen })),
  setMapOpen: (mapOpen) => set({ mapOpen, settingsOpen: false }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen, mapOpen: false }),
  setHelpVisible: (helpVisible) => set({ helpVisible }),
  setFallbackMode: (fallbackMode) => set({ fallbackMode }),
  setAudioSource: (audioSource) => set({ audioSource }),
  triggerShift: () => set((s) => ({ shiftId: s.shiftId + 1 })),
  announceTurn: () => set((s) => ({ turnId: s.turnId + 1 })),
  bumpLayout: () => set((s) => ({ layoutVersion: s.layoutVersion + 1 })),
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    saveSettings(settings);
    set({ settings });
  },
}));

// ─── Mutable per-frame runtime (not reactive; read in useFrame and HUD loops) ─
export const runtime = {
  pos: new THREE.Vector3(0, -8, -12),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.25,
  roll: 0,
  fov: PLAYER.BASE_FOV,
  bob: 0,
  bobPhase: 0,
  cinematic: false, // when true GSAP timelines own pos/yaw/pitch/roll/fov
  speed: 0,
  fallSpeed: 0,
  boom: 0, // current third-person camera distance (0 in first person)
  camPose: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, // last applied camera pose
  chooseCam: { active: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, // free camera for the character-select screen
  ignoreRoomId: null, // room just left; suppress its landing prompt until clear
  ignoreUntilY: 0,
  lastShiftTime: 0,
  time: 0,
};
