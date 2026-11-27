import React, { useMemo } from 'react';
import * as THREE from 'three';
import { sharedUniforms } from '../architecture/materials.js';

const vertex = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vPosW;
varying float vAlong;
void main() {
  vAlong = uv.y;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragment = /* glsl */ `
uniform vec3 uColor;
uniform float uIntensity;
uniform float uTime;
varying vec3 vNormalW;
varying vec3 vPosW;
varying float vAlong;
void main() {
  vec3 viewDir = normalize(cameraPosition - vPosW);
  float facing = abs(dot(normalize(vNormalW), viewDir));
  float core = pow(clamp(facing, 0.0, 1.0), 2.2);
  float t = clamp(vAlong, 0.0, 1.0);
  float along = pow(t, 1.4) * smoothstep(0.0, 0.08, 1.02 - t);
  float motes = 0.75 + 0.25 * sin(vPosW.y * 0.9 + uTime * 0.6) * sin(vPosW.x * 1.3 - uTime * 0.4);
  float dist = length(cameraPosition - vPosW);
  float fade = (1.0 - smoothstep(30.0, 140.0, dist)) * smoothstep(1.5, 6.0, dist);
  float a = core * along * motes * fade * uIntensity * 0.22;
  gl_FragColor = vec4(uColor * max(a, 0.0), 1.0);
}`;

/** Fake volumetric light shaft: an additive cone that fades along its length and at grazing angles. */
export function GodRay({ position, dir = [0, -1, 0], length = 36, radius = 4, intensity = 0.7, color = '#ff9a4a' }) {
  const { geometry, quaternion, material } = useMemo(() => {
    const g = new THREE.CylinderGeometry(radius * 0.18, radius, length, 28, 1, true);
    g.translate(0, -length / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...dir).normalize());
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity }, uTime: sharedUniforms.uTime },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    return { geometry: g, quaternion: q, material: m };
  }, [radius, length, dir, intensity, color]);

  return <mesh position={position} quaternion={quaternion} geometry={geometry} material={material} renderOrder={5} frustumCulled />;
}
