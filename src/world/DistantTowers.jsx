import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORLD } from '../config/constants.js';
import { createRng } from './rng.js';

// Distant castle towers: real 3D boxes whose windows are computed procedurally
// in world space (period-aligned with the castle, so wrap-around is seamless).
const vertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform float uYOffset;
varying vec3 vWorld;
varying vec3 vN;
void main() {
  // Window pattern lives in castle space (instance space + the mesh's vertical follow),
  // so it stays fixed on the facades while the whole castle turns.
  vec4 lp = instanceMatrix * vec4(position, 1.0);
  vWorld = lp.xyz + vec3(0.0, uYOffset, 0.0);
  vN = normalize(mat3(instanceMatrix) * normal);
  vec4 wp = modelMatrix * lp;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const fragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform float uPeriod;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vN;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vN);
  vec3 wall = vec3(0.022, 0.011, 0.008);
  vec3 col = wall;
  if (abs(n.y) < 0.5) {
    float u = abs(n.x) > 0.5 ? vWorld.z : vWorld.x;
    float cellW = 2.6;
    float cellH = 3.6;
    float cy = mod(floor(vWorld.y / cellH), uPeriod / cellH);
    vec2 cell = vec2(floor(u / cellW), cy);
    vec2 f = vec2(fract(u / cellW), fract(vWorld.y / cellH));
    float faceId = abs(n.x) > 0.5 ? sign(n.x) : 2.0 + sign(n.z);
    float h = hash(vec3(cell, faceId));
    float win = step(0.12, f.x) * step(f.x, 0.88) * step(0.18, f.y) * step(f.y, 0.78);
    float mullion = step(0.06, abs(fract(f.x * 3.0) - 0.5) * 2.0);
    float lit = step(0.58, h);
    float warm = 0.55 + 0.9 * hash(vec3(cell + 7.0, faceId));
    vec3 light = mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.66, 0.32), hash(vec3(cell, faceId + 9.0))) * warm * 1.8;
    col = mix(wall, light, win * mullion * lit);
    // Dark horizontal floor bands
    float band = step(0.93, fract(vWorld.y / cellH));
    col *= 1.0 - band * 0.8;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

export function DistantTowers({ count = 44 }) {
  const towersRef = useRef();
  const slabsRef = useRef();
  const SLAB_STEP = 12;
  const { towers, slabs } = useMemo(() => {
    const rng = createRng(4242);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uPeriod: { value: WORLD.PERIOD }, uTime: { value: 0 }, uYOffset: { value: 0 } }]),
    });
    const towerMesh = new THREE.InstancedMesh(box, material, count);
    const slabMat = new THREE.MeshStandardMaterial({ color: '#1a0c08', roughness: 0.9 });
    const levels = 26;
    const slabMesh = new THREE.InstancedMesh(box, slabMat, count * levels);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    let si = 0;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng.range(-0.06, 0.06);
      const r = rng.range(62, 120);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const w = rng.range(9, 22);
      const d = rng.range(9, 22);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.pick([0, Math.PI / 4, Math.PI / 2]) + rng.range(-0.1, 0.1));
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, 900, d));
      towerMesh.setMatrixAt(i, m);
      const phase = rng.int(0, 3);
      for (let l = 0; l < levels; l++) {
        const on = (l + phase) % rng.pick([2, 3, 4]) === 0;
        const y = (l - levels / 2) * SLAB_STEP;
        m.compose(new THREE.Vector3(x, y, z), q, on ? new THREE.Vector3(w + 3.2, 0.7, d + 3.2) : new THREE.Vector3(0.001, 0.001, 0.001));
        slabMesh.setMatrixAt(si++, m);
      }
    }
    towerMesh.frustumCulled = false;
    slabMesh.frustumCulled = false;
    return { towers: towerMesh, slabs: slabMesh };
  }, [count]);

  useFrame(({ camera }) => {
    if (towersRef.current) {
      towersRef.current.position.y = camera.position.y;
      towersRef.current.material.uniforms.uYOffset.value = camera.position.y;
    }
    // Slabs snap to their step so they stay fixed in world space (12 divides the period).
    if (slabsRef.current) slabsRef.current.position.y = Math.round(camera.position.y / SLAB_STEP) * SLAB_STEP;
  });

  return (
    <>
      <primitive ref={towersRef} object={towers} />
      <primitive ref={slabsRef} object={slabs} />
    </>
  );
}
