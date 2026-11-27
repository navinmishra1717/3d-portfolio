import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BatchMesh, useBatch } from '../../architecture/BatchMesh.jsx';
import { projects } from '../../content/portfolio.js';
import { Label, useEased, useStationActive } from './shared.jsx';
import { ModelSlot } from '../../assets/ModelSlot.jsx';

function buildGallery(b, room) {
  const w2 = room.width / 2;
  for (const st of room.stations) {
    const px = st.pedestalX;
    // Pedestal
    b.box('lacquer', px, 0.5, st.z, 1.0, 1.0, 1.0, 0.7);
    b.box('dark', px, 0.04, st.z, 1.2, 0.08, 1.2);
    b.box('gold', px, 1.02, st.z, 1.06, 0.04, 1.06, 0.8);
    // Frame around the wall panel
    const fx = st.side * (w2 - 0.42);
    b.box('wood', fx, 0.75, st.z, 0.16, 0.12, 2.9, 0.5);
    b.box('wood', fx, 3.85, st.z, 0.16, 0.14, 2.9, 0.5);
    b.box('wood', fx, 2.3, st.z - 1.42, 0.16, 3.2, 0.12, 0.5);
    b.box('wood', fx, 2.3, st.z + 1.42, 0.16, 3.2, 0.12, 0.5);
  }
}

const SHAPES = [
  () => new THREE.IcosahedronGeometry(0.34, 0),
  () => new THREE.TorusKnotGeometry(0.22, 0.07, 96, 10),
  () => new THREE.OctahedronGeometry(0.38, 0),
  () => new THREE.TorusGeometry(0.28, 0.08, 12, 40),
  () => new THREE.DodecahedronGeometry(0.33, 0),
  () => new THREE.ConeGeometry(0.3, 0.62, 6),
];

function Exhibit({ project, station, index, accent }) {
  const artifact = useRef();
  const artifactMat = useRef();
  const panelMat = useRef();
  const active = useStationActive(project.id);
  const eased = useEased(active, 4);
  const geometry = useMemo(() => SHAPES[index % SHAPES.length](), [index]);
  useFrame(({ clock }, dt) => {
    if (artifact.current) {
      artifact.current.rotation.y += dt * (0.4 + eased.current * 1.2);
      artifact.current.rotation.x = Math.sin(clock.elapsedTime * 0.5 + index) * 0.3;
      artifact.current.position.y = 1.65 + Math.sin(clock.elapsedTime * 1.1 + index) * 0.06 + eased.current * 0.15;
    }
    if (artifactMat.current) artifactMat.current.emissiveIntensity = 0.35 + eased.current * 1.6;
    if (panelMat.current) panelMat.current.emissiveIntensity = 0.55 + eased.current * 0.6;
  });
  const wallX = station.side * (Math.abs(station.pedestalX) + 1.32);
  const ry = station.side > 0 ? -Math.PI / 2 : Math.PI / 2;
  return (
    <group>
      <group ref={artifact} position={[station.pedestalX, 1.65, station.z]}>
        {/* Optional GLB per project (content: `model`), procedural artifact otherwise. */}
        <ModelSlot
          url={project.model}
          scale={project.modelScale ?? 1}
          fallback={
            <mesh geometry={geometry} castShadow>
              <meshStandardMaterial ref={artifactMat} color="#c4923a" metalness={0.85} roughness={0.28} emissive={accent} emissiveIntensity={0.35} />
            </mesh>
          }
        />
      </group>
      <group position={[wallX, 2.3, station.z]} rotation={[0, ry, 0]}>
        <mesh receiveShadow>
          <planeGeometry args={[2.7, 3.0]} />
          <meshStandardMaterial ref={panelMat} color="#efe0c2" emissive="#ffb36b" emissiveIntensity={0.55} roughness={0.95} />
        </mesh>
        <Label position={[0, 1.05, 0.01]} size={0.1} color="#8a2a18" letterSpacing={0.2}>
          {`${project.year} · ${project.kind.toUpperCase()}`}
        </Label>
        <Label position={[0, 0.62, 0.01]} size={0.27} color="#1c110b" maxWidth={2.3}>
          {project.title}
        </Label>
        <mesh position={[0, 0.3, 0.01]}>
          <planeGeometry args={[1.2, 0.008]} />
          <meshBasicMaterial color="#6a2a18" />
        </mesh>
        <Label position={[0, -0.35, 0.01]} size={0.105} color="#2c1c14" maxWidth={2.2} lineHeight={1.4}>
          {project.summary}
        </Label>
        <Label position={[0, -1.18, 0.01]} size={0.09} color="#7a3a22" maxWidth={2.3} letterSpacing={0.08}>
          {project.stack.join('  ·  ')}
        </Label>
      </group>
    </group>
  );
}

export function ProjectsInterior({ room }) {
  const batch = useBatch((b) => buildGallery(b, room), [room.id]);
  return (
    <group>
      <BatchMesh batch={batch} castShadow receiveShadow />
      {projects.map((p, i) => {
        const station = room.stations.find((s) => s.id === p.id);
        return station ? <Exhibit key={p.id} project={p} station={station} index={i} accent={room.accent} /> : null;
      })}
      <Label position={[0, 4.6, -room.depth + 0.3]} size={0.42} color="#ffcf9a" glow letterSpacing={0.18}>
        {room.title.toUpperCase()}
      </Label>
    </group>
  );
}
