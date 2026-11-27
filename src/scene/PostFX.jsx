import React from 'react';
import { EffectComposer, Bloom, Vignette, Noise, ToneMapping, ChromaticAberration } from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';

const CA_OFFSET = new THREE.Vector2(0.0006, 0.0004);

/** Bloom for lanterns and paper, filmic tone mapping, vignette and a whisper of grain. */
export function PostFX({ mode = 'full', reducedMotion = false }) {
  const full = mode === 'full';
  return (
    <EffectComposer multisampling={full ? 4 : 0} frameBufferType={THREE.HalfFloatType}>
      <Bloom mipmapBlur intensity={full ? 1.05 : 0.8} luminanceThreshold={0.85} luminanceSmoothing={0.25} radius={0.78} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      {full && !reducedMotion ? <ChromaticAberration offset={CA_OFFSET} radialModulation modulationOffset={0.35} /> : null}
      <Vignette offset={0.22} darkness={0.78} />
      {full ? <Noise opacity={0.05} premultiply blendFunction={BlendFunction.SOFT_LIGHT} /> : null}
    </EffectComposer>
  );
}
