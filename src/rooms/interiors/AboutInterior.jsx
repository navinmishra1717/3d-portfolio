import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BatchMesh, useBatch } from '../../architecture/BatchMesh.jsx';
import * as kit from '../../architecture/kit.js';
import { profile } from '../../content/portfolio.js';
import { Label, useEased, useStationActive } from './shared.jsx';

function buildAbout(b, room) {
  const H = room.height;
  // Grand lacquered pillars
  for (const x of [-5.2, 5.2]) {
    for (const z of [-4, -8, -12]) {
      b.box('dark', x, 0.12, z, 0.9, 0.24, 0.9);
      b.box('lacquer', x, H / 2, z, 0.5, H, 0.5, 0.95);
      b.box('gold', x, 1.0, z, 0.54, 0.06, 0.54, 0.7);
      b.box('gold', x, H - 1.2, z, 0.54, 0.06, 0.54, 0.7);
    }
    b.box('wood', x, H - 0.55, -8, 0.36, 0.42, 9.2, 0.7); // tie beam
  }
  // Tokonoma alcove
  b.box('wood', 0, 0.16, -16.8, 6.4, 0.32, 2.4, 0.75);
  b.box('plaster', 0, 3, -17.82, 6.2, 5.6, 0.1, 0.72);
  for (const s of [-1, 1]) b.box('wood', s * 3.2, 2.9, -16.7, 0.28, 5.8, 0.28, 0.45);
  b.box('wood', 0, 5.55, -16.7, 6.7, 0.36, 0.3, 0.6);
  // Low table, cushions and tea set
  b.box('lacquer', 0, 0.36, -9, 2.4, 0.08, 1.3, 0.55);
  for (const [lx, lz] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) b.box('dark', lx, 0.16, -9 + lz, 0.08, 0.32, 0.08);
  for (const [cx, cz] of [[0, -10.2], [0, -7.8], [-1.75, -9], [1.75, -9]]) b.box('lacquer', cx, 0.07, cz, 0.72, 0.12, 0.72, '#5b2330');
  b.box('gold', -0.4, 0.46, -9, 0.14, 0.12, 0.14, 0.8);
  b.box('gold', 0.1, 0.44, -9.2, 0.1, 0.08, 0.1, 0.8);
  b.box('gold', 0.35, 0.44, -8.85, 0.1, 0.08, 0.1, 0.8);
  // Andon along the walls
  for (const s of [-1, 1]) for (const z of [-2.6, -9, -15]) kit.standingLantern(b, { x: s * 6.9, z, anchor: z === -9, strength: 0.8 });
  // Banner rails for principles
  b.box('wood', -7.25, 5.8, -8, 0.12, 0.12, 10, 0.6);
}

function Scroll({ active }) {
  const ref = useRef();
  const eased = useEased(active);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.6) * 0.008;
    ref.current.children[0].material.emissiveIntensity = 0.25 + eased.current * 0.5;
  });
  return (
    <group ref={ref} position={[0, 5.15, -17.7]}>
      <mesh position={[0, -1.95, 0]} receiveShadow>
        <planeGeometry args={[1.7, 3.7]} />
        <meshStandardMaterial color="#efe2c4" emissive="#ffcf95" emissiveIntensity={0.25} roughness={0.95} />
      </mesh>
      <mesh position={[0, -1.95, -0.01]}>
        <planeGeometry args={[2.0, 4.0]} />
        <meshStandardMaterial color="#3a1c16" roughness={0.8} />
      </mesh>
      {[0.06, -3.96].map((y) => (
        <mesh key={y} position={[0, y, 0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 2.25, 10]} />
          <meshStandardMaterial color="#2a120a" roughness={0.6} />
        </mesh>
      ))}
      <Label position={[0, -0.7, 0.01]} size={0.27} color="#1c110b" maxWidth={1.5}>
        {profile.name}
      </Label>
      <Label position={[0, -1.18, 0.01]} size={0.13} color="#7a2a18" letterSpacing={0.18}>
        {profile.role.toUpperCase()}
      </Label>
      <mesh position={[0, -1.45, 0.01]}>
        <planeGeometry args={[0.9, 0.008]} />
        <meshBasicMaterial color="#5a2a18" />
      </mesh>
      <Label position={[0, -2.2, 0.01]} size={0.12} color="#2a1a12" maxWidth={1.35} lineHeight={1.35}>
        {profile.tagline}
      </Label>
      <Label position={[0, -3.3, 0.01]} size={0.09} color="#5a3a2a" letterSpacing={0.14}>
        {profile.location.toUpperCase()}
      </Label>
    </group>
  );
}

function Banner({ z, title, text }) {
  const ref = useRef();
  const seed = z * 1.7;
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.8 + seed) * 0.015;
  });
  return (
    <group ref={ref} position={[-7.2, 5.75, z]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, -1.6, 0]}>
        <planeGeometry args={[1.25, 3.2]} />
        <meshStandardMaterial color="#2b0f12" roughness={0.9} side={2} />
      </mesh>
      <Label position={[0, -0.9, 0.01]} size={0.17} color="#ffcf9a" maxWidth={1.05} lineHeight={1.1}>
        {title}
      </Label>
      <Label position={[0, -2.1, 0.01]} size={0.1} color="#d9b89a" maxWidth={1.0} lineHeight={1.3}>
        {text}
      </Label>
    </group>
  );
}

export function AboutInterior({ room }) {
  const batch = useBatch((b) => buildAbout(b, room), [room.id]);
  const scrollActive = useStationActive('scroll');
  return (
    <group>
      <BatchMesh batch={batch} castShadow receiveShadow />
      <Scroll active={scrollActive} />
      {profile.principles.slice(0, 3).map((p, i) => (
        <Banner key={p.title} z={-4.2 - i * 3.6} title={p.title} text={p.text} />
      ))}
      <Label position={[0, 5.6, -0.6]} rotation={[0, Math.PI, 0]} size={0.32} color="#ffcf9a" glow letterSpacing={0.2}>
        {room.title.toUpperCase()}
      </Label>
    </group>
  );
}
