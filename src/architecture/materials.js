import * as THREE from 'three';
import { getTextures } from './textures.js';

// Uniforms shared by every kit material (advanced once per frame by <WorldClock/>).
export const sharedUniforms = {
  uTime: { value: 0 },
};

/**
 * Patches a MeshStandardMaterial so that all architecture can be drawn from one
 * instanced unit box while keeping real-world texel density:
 *  - boxUv:   UVs are projected from the instance's scaled local position, so a
 *             12 m shoji wall repeats its 0.9 × 1.8 m panel instead of stretching.
 *  - grain:   UV axes swap so wood grain follows the long axis of each beam/pillar.
 *  - emissiveByColor: instance colour scales emissive, giving lit / unlit rooms.
 *  - flicker: per-instance candle flicker on emissive.
 *  - bob:     gentle vertical float for drifting lanterns.
 */
function patch(material, { boxUv = false, tile = [1, 1], grain = false, emissiveByColor = false, flicker = false, bob = 0 }) {
  const key = `kit:${boxUv}:${tile}:${grain}:${emissiveByColor}:${flicker}:${bob}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTile = { value: new THREE.Vector2(tile[0], tile[1]) };
    shader.uniforms.uTime = sharedUniforms.uTime;
    const defines = [boxUv && '#define BOX_UV', grain && '#define BOX_GRAIN', flicker && '#define FLICKER', bob && `#define BOB ${bob.toFixed(3)}`]
      .filter(Boolean)
      .join('\n');

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `${defines}
#include <common>
uniform vec2 uTile;
uniform float uTime;
varying float vInstSeed;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 instScale = vec3(1.0);
vInstSeed = 0.0;
#ifdef USE_INSTANCING
  instScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vInstSeed = float(gl_InstanceID);
#endif
#ifdef BOB
  transformed.y += sin(uTime * 0.7 + vInstSeed * 1.37) * BOB / max(instScale.y, 0.001);
#endif
#ifdef BOX_UV
{
  vec3 sp = (position + 0.5) * instScale;
  vec3 an = abs(normal);
  vec2 buv;
  vec2 ext;
  if (an.x > 0.5) { buv = sp.zy; ext = instScale.zy; }
  else if (an.y > 0.5) { buv = sp.xz; ext = instScale.xz; }
  else { buv = sp.xy; ext = instScale.xy; }
  #ifdef BOX_GRAIN
  if (ext.y > ext.x) buv = buv.yx;
  #endif
  buv /= uTile;
  #ifdef USE_MAP
  vMapUv = buv;
  #endif
  #ifdef USE_EMISSIVEMAP
  vEmissiveMapUv = buv;
  #endif
  #ifdef USE_NORMALMAP
  vNormalMapUv = buv;
  #endif
  #ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv = buv;
  #endif
}
#endif`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `${defines}
#include <common>
uniform float uTime;
varying float vInstSeed;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
${emissiveByColor ? '#ifdef USE_COLOR\n  totalEmissiveRadiance *= vColor.rgb;\n#endif' : ''}
#ifdef FLICKER
{
  float h = fract(sin(vInstSeed * 12.9898) * 43758.5453);
  float f = sin(uTime * (1.7 + h * 2.3) + h * 40.0) * sin(uTime * (4.1 + h * 3.0) + h * 13.0);
  totalEmissiveRadiance *= 0.86 + 0.14 * f;
}
#endif`
      );
  };
  return material;
}

let cache = null;

export function getKitMaterials() {
  if (cache) return cache;
  const tex = getTextures();

  const wood = patch(
    new THREE.MeshStandardMaterial({
      map: tex.wood.map,
      normalMap: tex.wood.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: tex.wood.roughnessMap,
      roughness: 0.9,
      metalness: 0,
      // Faint lantern bounce so timber reads even far from a light (stylised GI).
      emissiveMap: tex.wood.map,
      emissive: new THREE.Color('#ff8a50'),
      emissiveIntensity: 0.16,
    }),
    { boxUv: true, tile: [2.4, 0.6], grain: true, emissiveByColor: true }
  );

  const lacquer = patch(new THREE.MeshStandardMaterial({ color: '#9a1e12', roughness: 0.34, metalness: 0.05, emissive: new THREE.Color('#5a0a04'), emissiveIntensity: 0.55 }), {
    emissiveByColor: true,
  });

  const paper = patch(
    new THREE.MeshStandardMaterial({
      map: tex.shoji.map,
      emissiveMap: tex.shoji.emissiveMap,
      emissive: new THREE.Color('#ff9442'),
      emissiveIntensity: 1.6,
      roughness: 0.92,
    }),
    { boxUv: true, tile: [0.9, 1.8], emissiveByColor: true }
  );

  const tatami = patch(
    new THREE.MeshStandardMaterial({
      map: tex.tatami.map,
      normalMap: tex.tatami.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.88,
      emissiveMap: tex.tatami.map,
      emissive: new THREE.Color('#ffb070'),
      emissiveIntensity: 0.07,
    }),
    { boxUv: true, tile: [1.82, 0.91], grain: true, emissiveByColor: true }
  );

  const roof = patch(
    new THREE.MeshStandardMaterial({
      map: tex.roof.map,
      normalMap: tex.roof.normalMap,
      roughness: 0.62,
      metalness: 0.15,
    }),
    { boxUv: true, tile: [0.6, 0.6] }
  );

  const plaster = patch(new THREE.MeshStandardMaterial({ map: tex.plaster.map, roughness: 0.95 }), {
    boxUv: true,
    tile: [2, 2],
  });

  const lantern = patch(
    new THREE.MeshStandardMaterial({
      map: tex.lantern.map,
      emissiveMap: tex.lantern.emissiveMap,
      emissive: new THREE.Color('#ff8a2e'),
      emissiveIntensity: 4.2,
      roughness: 0.8,
    }),
    { emissiveByColor: true, flicker: true }
  );

  const floatLantern = patch(
    new THREE.MeshStandardMaterial({
      map: tex.lantern.map,
      emissiveMap: tex.lantern.emissiveMap,
      emissive: new THREE.Color('#ff7a26'),
      emissiveIntensity: 3.4,
      roughness: 0.8,
    }),
    { emissiveByColor: true, flicker: true, bob: 0.35 }
  );

  const gold = new THREE.MeshStandardMaterial({ color: '#b5852f', metalness: 0.85, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: '#140a07', roughness: 1 });
  // Pure glow strips (room accents, light slits). Tinted by instance colour.
  const glow = patch(new THREE.MeshStandardMaterial({ color: '#000000', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 3 }), {
    emissiveByColor: true,
  });

  cache = { wood, lacquer, paper, tatami, roof, plaster, lantern, floatLantern, gold, dark, glow };
  return cache;
}

let geoCache = null;
export function getKitGeometries() {
  if (geoCache) return geoCache;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const lanternGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1);
  // Paper-lantern silhouette: pinch the caps a little.
  const p = lanternGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const k = 1 - Math.abs(y) * 0.35;
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  lanternGeo.computeVertexNormals();
  geoCache = { box, floatLantern: lanternGeo };
  return geoCache;
}
