import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE, WORLD } from '../config/constants.js';
import { sharedUniforms } from '../architecture/materials.js';

// ─── Sky dome: dark zenith, ember haze at the horizon, a faint glow from the abyss ──
const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const skyFragment = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uAbyss;
uniform vec3 uDeepGlow;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = h > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.75, h)) : mix(uHorizon, uAbyss, smoothstep(0.0, 0.7, -h));
  col += uGlow * exp(-abs(h) * 7.0);
  col += uDeepGlow * smoothstep(0.55, 1.0, -h);
  gl_FragColor = vec4(col, 1.0);
}`;

export function Sky() {
  const ref = useRef();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: true,
        uniforms: {
          uTop: { value: new THREE.Color('#040206') },
          uHorizon: { value: new THREE.Color(PALETTE.fog) },
          uGlow: { value: new THREE.Color('#5a200c') },
          uAbyss: { value: new THREE.Color('#12060a') },
          uDeepGlow: { value: new THREE.Color('#3a0f08') },
        },
      }),
    []
  );
  useFrame(({ camera }) => ref.current && ref.current.position.copy(camera.position));
  return (
    <mesh ref={ref} material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
}

// ─── Endless dust & embers wrapped in a box around the camera ───────────────
const dustVertex = /* glsl */ `
uniform vec3 uCam;
uniform float uBox;
uniform float uTime;
uniform float uSize;
uniform float uRise;
attribute float aSeed;
varying float vAlpha;
varying float vSeed;
void main() {
  vec3 p = position;
  p.y += uTime * uRise * (0.5 + aSeed);
  p.x += sin(uTime * 0.21 + aSeed * 31.0) * 1.4;
  p.z += cos(uTime * 0.17 + aSeed * 17.0) * 1.4;
  vec3 rel = mod(p - uCam + 0.5 * uBox, uBox) - 0.5 * uBox;
  vec3 world = uCam + rel;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = length(rel);
  vAlpha = (1.0 - smoothstep(uBox * 0.28, uBox * 0.5, d)) * smoothstep(0.4, 2.0, -mv.z);
  vSeed = aSeed;
  gl_PointSize = uSize * (0.6 + aSeed) * (300.0 / max(-mv.z, 0.5));
}`;
const dustFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
varying float vAlpha;
varying float vSeed;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  float soft = 1.0 - smoothstep(0.0, 0.5, r);
  float twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + vSeed * 3.0) + vSeed * 50.0);
  float a = soft * soft * vAlpha * uOpacity * twinkle;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

function ParticleField({ count, color, size, opacity, rise, seed }) {
  const box = WORLD.CHUNK_HEIGHT; // divides the world period → seamless wrap
  const { geometry, material } = useMemo(() => {
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rand() * box;
      pos[i * 3 + 1] = rand() * box;
      pos[i * 3 + 2] = rand() * box;
      seeds[i] = rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uCam: { value: new THREE.Vector3() },
        uBox: { value: box },
        uTime: sharedUniforms.uTime,
        uSize: { value: size },
        uRise: { value: rise },
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
      },
    });
    return { geometry: g, material: m };
  }, [count, color, size, opacity, rise, seed, box]);

  useFrame(({ camera }) => material.uniforms.uCam.value.copy(camera.position));
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={6} />;
}

export function Particles({ dust, embers }) {
  return (
    <>
      <ParticleField count={dust} color="#e8c49a" size={0.09} opacity={0.55} rise={0.05} seed={7} />
      <ParticleField count={embers} color="#ff7a2a" size={0.16} opacity={1.4} rise={0.45} seed={13} />
    </>
  );
}
