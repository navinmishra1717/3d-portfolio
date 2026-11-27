import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { BatchMesh, useBatch } from '../../architecture/BatchMesh.jsx';
import * as kit from '../../architecture/kit.js';
import { contact } from '../../content/portfolio.js';
import { useStore } from '../../state/store.js';
import { audio } from '../../audio/AudioManager.js';
import { Label, useBeamMaterial, useStationActive } from './shared.jsx';

const GATE_Z = -13.6;
const GATE_W = 6.8;
const GATE_H = 6.6;

function buildFrame(b) {
  // Gate frame and dais
  b.box('dark', 0, 0.2, GATE_Z - 0.2, GATE_W + 1.6, 0.4, 2.4);
  for (const s of [-1, 1]) {
    b.box('lacquer', s * (GATE_W / 2 + 0.3), GATE_H / 2 + 0.4, GATE_Z, 0.55, GATE_H, 0.55, 0.85);
    b.box('gold', s * (GATE_W / 2 + 0.3), 1.2, GATE_Z + 0.29, 0.56, 0.06, 0.02, 0.7);
  }
  b.box('lacquer', 0, GATE_H + 0.65, GATE_Z, GATE_W + 2.2, 0.45, 0.6, 0.85);
  b.box('dark', 0, GATE_H + 1.0, GATE_Z, GATE_W + 2.8, 0.24, 0.75);
  b.box('wood', 0, GATE_H + 0.3, GATE_Z + 0.05, GATE_W, 0.16, 0.3, 0.6); // upper track
  b.box('wood', 0, 0.44, GATE_Z + 0.05, GATE_W, 0.08, 0.3, 0.6); // lower track
  // Floor ring of gold tiles
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    b.box('gold', Math.cos(a) * 2.6, 0.03, -7 + Math.sin(a) * 2.6, 0.5, 0.02, 0.12, 0.7, [0, -a, 0]);
  }
  for (const s of [-1, 1]) for (const z of [-3, -10]) kit.standingLantern(b, { x: s * 5.2, z, color: '#ffb0c8', anchor: z === -10, strength: 0.6, lightColor: '#ff8fb0' });
}

function buildDoor(b) {
  const w = GATE_W / 2 - 0.05;
  const h = GATE_H - 0.15;
  kit.shojiWall(b, { y: 0.48, width: w, height: h - 0.2, lit: 1.3, maxRows: 3, topFill: 'wood' });
  b.box('wood', -w / 2, 0.48 + h / 2, 0, 0.12, h, 0.14, 0.5);
  b.box('wood', w / 2, 0.48 + h / 2, 0, 0.12, h, 0.14, 0.5);
}

/** Soft radial glow texture (white core → transparent edge). */
function useGlowTexture() {
  return React.useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 150, 10, 128, 128, 150);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,220,230,0.55)');
    grad.addColorStop(1, 'rgba(255,200,220,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
}

function Gate({ accent }) {
  const glowMap = useGlowTexture();
  const left = useRef();
  const right = useRef();
  const glow = useRef();
  const active = useStationActive('gate');
  const doorBatch = useBatch((b) => buildDoor(b), []);
  const reduced = useStore((s) => s.settings.reducedMotion);

  useEffect(() => {
    if (!left.current || !right.current) return undefined;
    const open = active ? 1 : 0;
    const d = reduced ? 0.01 : 2.4;
    const tl = gsap.timeline();
    tl.to(left.current.position, { x: -GATE_W / 4 - open * (GATE_W / 2 - 0.3), duration: d, ease: 'power3.inOut' }, 0);
    tl.to(right.current.position, { x: GATE_W / 4 + open * (GATE_W / 2 - 0.3), duration: d, ease: 'power3.inOut' }, 0);
    tl.to(glow.current.material, { opacity: open * 0.6, duration: d * 0.9, ease: 'sine.inOut' }, 0);
    if (active) audio.playSfx('slide');
    return () => tl.kill();
  }, [active, reduced]);

  return (
    <group>
      <group ref={left} position={[-GATE_W / 4, 0, GATE_Z + 0.12]}>
        <BatchMesh batch={doorBatch} castShadow />
      </group>
      <group ref={right} position={[GATE_W / 4, 0, GATE_Z - 0.02]}>
        <BatchMesh batch={doorBatch} castShadow />
      </group>
      <mesh ref={glow} position={[0, GATE_H / 2 + 0.45, GATE_Z - 0.4]}>
        <planeGeometry args={[GATE_W, GATE_H]} />
        <meshBasicMaterial map={glowMap} color={new THREE.Color(accent).multiplyScalar(1.15)} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Contact sigils drifting in an arc before the gate, always facing the visitor. */
function Sigils({ accent }) {
  const refs = useRef([]);
  const items = [...contact.links.map((l) => l.label), 'Resume'];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((r, i) => {
      if (r) r.position.y = 2.9 + Math.sin(t * 0.7 + i * 1.3) * 0.12;
    });
  });
  return (
    <group position={[0, 0, GATE_Z + 2.4]}>
      <Label position={[0, 4.0, 0]} size={0.3} color="#f6e3c8" glow letterSpacing={0.06}>
        {contact.email}
      </Label>
      {items.map((label, i) => {
        const t = items.length > 1 ? i / (items.length - 1) : 0.5;
        const a = (t - 0.5) * 1.6;
        return (
          <group key={label} ref={(el) => (refs.current[i] = el)} position={[Math.sin(a) * 2.55, 2.9, -Math.cos(a) * 0.8 + 0.8]} rotation={[0, -a * 0.6, 0]}>
            <Label size={0.2} color={accent} glow letterSpacing={0.14}>
              {label.toUpperCase()}
            </Label>
          </group>
        );
      })}
    </group>
  );
}

export function ContactInterior({ room }) {
  const frame = useBatch((b) => buildFrame(b), []);
  const beam = useBeamMaterial(room.accent, 0.16);
  return (
    <group>
      <BatchMesh batch={frame} castShadow receiveShadow />
      <Gate accent={room.accent} />
      <Sigils accent={room.accent} />
      <mesh position={[0, 4, -7]} material={beam}>
        <cylinderGeometry args={[2.6, 2.6, 8, 48, 1, true]} />
      </mesh>
      <Label position={[0, GATE_H + 1.7, GATE_Z + 0.4]} size={0.5} color="#f6e3c8" glow letterSpacing={0.24}>
        SEND WORD
      </Label>
      <Label position={[0, GATE_H + 1.25, GATE_Z + 0.4]} size={0.15} color={room.accent} glow letterSpacing={0.2}>
        {contact.heading.toUpperCase()}
      </Label>
    </group>
  );
}
