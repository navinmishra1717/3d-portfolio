import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { ArchBatch } from '../architecture/ArchBatch.js';
import { BatchMesh } from '../architecture/BatchMesh.jsx';
import { buildChamberShell } from './chamberBuilder.js';
import { roomAnchors } from '../world/treadmill.js';
import { useStore, runtime } from '../state/store.js';
import { QUALITY, WORLD } from '../config/constants.js';
import { periodicDelta } from '../utils/device.js';
import { DOOR, SLOT_FRAME } from './roomDefs.js';
import { Label } from './interiors/shared.jsx';
import { SilentBoundary } from '../ui/ErrorBoundary.jsx';
import { AboutInterior } from './interiors/AboutInterior.jsx';
import { SkillsInterior } from './interiors/SkillsInterior.jsx';
import { ProjectsInterior } from './interiors/ProjectsInterior.jsx';
import { ExperienceInterior } from './interiors/ExperienceInterior.jsx';
import { ContactInterior } from './interiors/ContactInterior.jsx';

const INTERIORS = {
  about: AboutInterior,
  skills: SkillsInterior,
  projects: ProjectsInterior,
  experience: ExperienceInterior,
  contact: ContactInterior,
};

/** LOD: mount the detailed interior only when the visitor is near this chamber. */
function useNear(room, range = 75) {
  const [near, setNear] = useState(false);
  const frame = useRef(0);
  useFrame(() => {
    if (frame.current++ % 15) return;
    const state = useStore.getState();
    const isActive = state.activeRoomId === room.id;
    const dy = Math.abs(periodicDelta(runtime.pos.y, room.floorY, WORLD.PERIOD));
    const n = isActive || dy < range;
    if (n !== near) setNear(n);
  });
  return near;
}

/**
 * A portfolio chamber: architectural shell (instanced, shadowed), the gate
 * plaque and floating location sign, and the room's interactive interior.
 * Positioned in its stratum's local space.
 */
// Shells depend only on the chamber's size, so they are built once and cached.
const shellCache = new Map();
function getShell(room) {
  if (!shellCache.has(room.id)) {
    const b = new ArchBatch();
    buildChamberShell(b, room);
    shellCache.set(room.id, b);
  }
  return shellCache.get(room.id);
}

export function PortfolioRoom({ room, slotIndex }) {
  const shadows = useStore((s) => (QUALITY[s.settings.quality] ?? QUALITY.high).shadows);
  const batch = useMemo(() => getShell(room), [room]);

  // Light anchors in castle (canonical) space: the light pool turns with the castle.
  useEffect(() => {
    roomAnchors.set(
      room.id,
      batch.anchors.map((a, i) => ({ ...room.toCanonical(a.x, a.y, a.z), strength: a.strength, color: a.color, key: `room:${room.id}:${slotIndex}:${i}` }))
    );
    return () => roomAnchors.delete(room.id);
  }, [batch, room, slotIndex]);

  const near = useNear(room);
  const Interior = INTERIORS[room.id];

  return (
    <group position={[room.origin.x, room.chunkLocalY, room.origin.z]} rotation={[0, room.theta, 0]} name={`chamber-${room.id}`}>
      <BatchMesh batch={batch} castShadow={shadows} receiveShadow={shadows} />
      <SilentBoundary>
        <Suspense fallback={null}>
          {/* Gate plaque */}
          <Label position={[0, DOOR.height - 0.05, 0.62]} size={0.3} color={room.accent} glow letterSpacing={0.08}>
            {room.numeral}
          </Label>
          {/* Floating location sign, readable from the shaft */}
          <Label position={[0, SLOT_FRAME.top + 1.4, 5.6]} size={0.95} color="#f6e3c8" glow letterSpacing={0.06}>
            {room.subtitle.toUpperCase()}
          </Label>
          <Label position={[0, SLOT_FRAME.top + 0.45, 5.6]} size={0.34} color={room.accent} glow letterSpacing={0.18}>
            {`${room.numeral} · ${room.title}`}
          </Label>
          {near && Interior && <Interior room={room} />}
        </Suspense>
      </SilentBoundary>
    </group>
  );
}
