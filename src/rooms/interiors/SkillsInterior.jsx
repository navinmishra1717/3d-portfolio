import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BatchMesh, useBatch } from '../../architecture/BatchMesh.jsx';
import * as kit from '../../architecture/kit.js';
import { skills } from '../../content/portfolio.js';
import { Label, useBeamMaterial, useEased, useHoloMaterial, useStationActive } from './shared.jsx';

const CENTER_Z = -8.6;
const PANEL_R = 2.35;

function buildSkills(b, room) {
  // Octagonal dais
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.within([0, 0, CENTER_Z], [0, a, 0], () => {
      b.box('lacquer', 0, 0.12, 2.0, 1.75, 0.24, 1.1, 0.4);
      b.box('gold', 0, 0.245, 2.52, 1.75, 0.02, 0.05, 0.6);
    });
  }
  b.box('dark', 0, 0.2, CENTER_Z, 2.2, 0.4, 2.2);
  b.box('gold', 0, 0.42, CENTER_Z, 1.5, 0.04, 1.5, 0.7);
  b.box('wood', 0, room.height - 0.3, CENTER_Z, 2.4, 0.3, 2.4, 0.5);
  for (const s of [-1, 1]) for (const z of [-2.8, -13.2]) kit.standingLantern(b, { x: s * 5.9, z, color: '#c9b4ff', anchor: true, strength: 0.6, lightColor: '#a98bff' });
}

function SkillPanel({ group, index, count, accent }) {
  const ref = useRef();
  const mat = useHoloMaterial(accent);
  const active = useStationActive(group.category);
  const eased = useEased(active, 5);
  const a = (index / count) * Math.PI * 2 + Math.PI / 2;
  const x = Math.cos(a) * PANEL_R;
  const z = CENTER_Z + Math.sin(a) * PANEL_R;
  const ry = Math.atan2(Math.cos(a), Math.sin(a));
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.position.y = 1.75 + Math.sin(t * 0.8 + index) * 0.05 + eased.current * 0.1;
    const s = 1 + eased.current * 0.05;
    ref.current.scale.setScalar(s);
    mat.uniforms.uActive.value = eased.current;
  });
  return (
    <group ref={ref} position={[x, 2.05, z]} rotation={[0, ry, 0]}>
      <mesh material={mat}>
        <planeGeometry args={[1.85, 2.3]} />
      </mesh>
      <Label position={[0, 0.9, 0.01]} size={0.17} color="#ffffff" glow letterSpacing={0.14}>
        {group.category.toUpperCase()}
      </Label>
      <mesh position={[0, 0.74, 0.01]}>
        <planeGeometry args={[1.4, 0.006]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {group.items.map((item, i) => {
        const y = 0.42 - i * 0.4;
        return (
          <group key={item.name} position={[0, y, 0.012]}>
            <Label position={[-0.7, 0.07, 0]} anchorX="left" size={0.115} color="#efe6ff">
              {item.name}
            </Label>
            <mesh position={[0, -0.09, 0]}>
              <planeGeometry args={[1.4, 0.022]} />
              <meshBasicMaterial color="#3a2f5a" transparent opacity={0.6} />
            </mesh>
            <mesh position={[-0.7 + (1.4 * item.level) / 2, -0.09, 0.001]}>
              <planeGeometry args={[1.4 * item.level, 0.022]} />
              <meshBasicMaterial color={new THREE.Color(accent).multiplyScalar(1.25)} toneMapped={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Rings({ accent }) {
  const refs = useRef([]);
  useFrame((_, dt) => {
    refs.current.forEach((r, i) => {
      if (!r) return;
      r.rotation.z += dt * (0.12 + i * 0.05) * (i % 2 ? -1 : 1);
    });
  });
  return (
    <group position={[0, 0, CENTER_Z]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} position={[0, 3.9 + i * 0.7, 0]} rotation={[Math.PI / 2 + (i - 1) * 0.18, 0, 0]}>
          <torusGeometry args={[1.3 + i * 0.35, 0.012, 6, 96]} />
          <meshBasicMaterial color={new THREE.Color(accent).multiplyScalar(1.8)} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

export function SkillsInterior({ room }) {
  const batch = useBatch((b) => buildSkills(b, room), [room.id]);
  const beam = useBeamMaterial(room.accent, 0.9);
  return (
    <group>
      <BatchMesh batch={batch} castShadow receiveShadow />
      <mesh position={[0, room.height / 2, CENTER_Z]} material={beam}>
        <cylinderGeometry args={[0.55, 0.55, room.height - 0.4, 24, 1, true]} />
      </mesh>
      <Rings accent={room.accent} />
      {skills.map((g, i) => (
        <SkillPanel key={g.category} group={g} index={i} count={skills.length} accent={room.accent} />
      ))}
    </group>
  );
}
