import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { BatchMesh, useBatch } from '../../architecture/BatchMesh.jsx';
import { experience } from '../../content/portfolio.js';
import { Label, useEased, useStationActive } from './shared.jsx';

function buildCorridor(b, room) {
  const D = room.depth;
  // Lacquered timeline rail along the floor
  b.box('lacquer', 0, 0.075, -D / 2 - 0.5, 0.22, 0.03, D - 2.4, 0.9);
  b.box('gold', 0, 0.092, -D / 2 - 0.5, 0.05, 0.006, D - 2.4, 0.8);
  for (const st of room.stations) {
    const x = st.postX;
    // Tōrō-style lantern post
    b.box('dark', x, 0.12, st.z, 0.7, 0.24, 0.7);
    b.box('wood', x, 0.85, st.z, 0.22, 1.3, 0.22, 0.6);
    b.box('wood', x, 1.52, st.z, 0.66, 0.08, 0.66, 0.5);
    b.box('dark', x, 2.08, st.z, 0.86, 0.1, 0.86);
    b.box('dark', x, 2.18, st.z, 0.5, 0.12, 0.5);
    b.box('gold', x, 2.28, st.z, 0.12, 0.08, 0.12, 0.8);
    // Gold marker on the timeline rail + a lacquered branch to the post
    b.box('gold', 0, 0.1, st.z, 0.42, 0.02, 0.42, 0.8);
    b.box('lacquer', x / 2, 0.08, st.z, Math.abs(x) - 0.2, 0.02, 0.08, 0.9);
  }
}

function YearMarker({ entry, station, accent, index }) {
  const lamp = useRef();
  const group = useRef();
  const active = useStationActive(entry.id);
  const eased = useEased(active, 4);
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.material.emissiveIntensity = 0.9 + eased.current * 1.4 + Math.sin(clock.elapsedTime * 3 + index) * 0.08;
    if (group.current) group.current.position.y = 3.05 + eased.current * 0.12;
  });
  return (
    <group>
      <mesh ref={lamp} position={[station.postX, 1.8, station.z]}>
        <boxGeometry args={[0.46, 0.46, 0.46]} />
        <meshStandardMaterial color="#e9c48c" emissive={accent} emissiveIntensity={0.9} roughness={0.8} />
      </mesh>
      <group ref={group} position={[station.postX * 0.55, 3.05, station.z]}>
        <Billboard lockX lockZ>
        <Label size={0.62} color={accent} glow letterSpacing={0.06}>
          {entry.year}
        </Label>
        <Label position={[0, -0.55, 0]} size={0.17} color="#f6e3c8" glow maxWidth={4.5}>
          {entry.role}
        </Label>
        <Label position={[0, -0.82, 0]} size={0.11} color="#d8b48a" letterSpacing={0.2}>
          {entry.company.toUpperCase()}
        </Label>
        </Billboard>
      </group>
    </group>
  );
}

export function ExperienceInterior({ room }) {
  const batch = useBatch((b) => buildCorridor(b, room), [room.id]);
  return (
    <group>
      <BatchMesh batch={batch} castShadow receiveShadow />
      {experience.map((e, i) => {
        const st = room.stations.find((s) => s.id === e.id);
        return st ? <YearMarker key={e.id} entry={e} station={st} accent={room.accent} index={i} /> : null;
      })}
      <Label position={[0, 3.6, -room.depth + 0.3]} size={0.36} color="#ffcf9a" glow letterSpacing={0.18}>
        THE BEGINNING
      </Label>
    </group>
  );
}
