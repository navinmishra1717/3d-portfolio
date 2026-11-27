import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../../state/store.js';
import { sharedUniforms } from '../../architecture/materials.js';

export const FONT = `${import.meta.env.BASE_URL}fonts/CormorantGaramond.ttf`;

/** In-world text (SDF, editable from content files; not baked into textures). */
export function Label({ children, size = 0.2, color = '#f4e6d2', glow = false, ...props }) {
  return (
    <Text font={FONT} fontSize={size} color={color} anchorX="center" anchorY="middle" textAlign="center" lineHeight={1.15} {...props}>
      {children}
      {glow && <meshBasicMaterial attach="material" color={color} toneMapped={false} />}
    </Text>
  );
}

/** True when the visitor stands at this station. */
export function useStationActive(stationId) {
  return useStore((s) => s.focusedStation?.id === stationId);
}

/** A 0..1 value that eases toward `on` every frame (written into ref.current). */
export function useEased(on, speed = 4) {
  const v = useRef(0);
  useFrame((_, dt) => {
    v.current += ((on ? 1 : 0) - v.current) * Math.min(1, dt * speed);
  });
  return v;
}

const holoVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const holoFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uActive;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec2 e = min(vUv, 1.0 - vUv);
  float edge = 1.0 - smoothstep(0.0, 0.025, min(e.x, e.y));
  float corner = step(min(e.x, e.y), 0.012) * step(max(e.x, e.y), 0.12);
  float scan = 0.55 + 0.45 * sin(vUv.y * 220.0 - uTime * 3.0);
  float sweep = smoothstep(0.0, 0.06, 0.06 - abs(fract(vUv.y - uTime * 0.12) - 0.5) * 0.12);
  float fill = 0.035 + 0.025 * scan + sweep * 0.12;
  float flicker = 0.94 + 0.06 * sin(uTime * 23.0 + vUv.y * 4.0);
  float a = (fill + edge * 0.7 + corner * 1.2) * (0.55 + uActive * 0.45) * flicker * uOpacity;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

/** Additive holographic panel material with scanlines and edge glow. */
export function useHoloMaterial(color) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: holoVertex,
        fragmentShader: holoFragment,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: sharedUniforms.uTime, uActive: { value: 0 }, uOpacity: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color]
  );
}

/** Additive glowing column (light pillar) material. */
export function useBeamMaterial(color, strength = 1) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec2 vUv; varying vec3 vN; varying vec3 vP;
          void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position,1.0); vP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor; uniform float uTime; uniform float uStrength;
          varying vec2 vUv; varying vec3 vN; varying vec3 vP;
          void main(){
            float facing = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
            float ends = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
            float flow = 0.7 + 0.3 * sin(vUv.y * 30.0 - uTime * 2.0);
            float a = pow(clamp(facing, 0.0, 1.0), 1.6) * ends * flow * uStrength;
            gl_FragColor = vec4(uColor * a, 1.0);
          }`,
        uniforms: { uColor: { value: new THREE.Color(color) }, uTime: sharedUniforms.uTime, uStrength: { value: strength } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color, strength]
  );
}
