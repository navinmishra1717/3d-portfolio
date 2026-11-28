import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import { useStore, runtime } from '../state/store.js';
import { PLAYER } from '../config/constants.js';
import { characters, characterById } from '../content/characters.js';
import { ModelSlot } from '../assets/ModelSlot.jsx';

const damp = THREE.MathUtils.damp;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const UP = new THREE.Vector3(0, 1, 0);

// Open-front shell: a cylinder with a gap facing the figure's front (-Z).
const FRONT_GAP = 0.9;
const OPEN_FRONT = [Math.PI + FRONT_GAP / 2, Math.PI * 2 - FRONT_GAP];
// Back half only (a cloak).
const BACK_HALF = [-Math.PI / 2, Math.PI];

function useCharacterMaterials(c) {
  return useMemo(() => {
    const k = c.colors;
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
    return {
      inner: std(k.inner),
      coat: std(k.coat, { side: THREE.DoubleSide }),
      trim: std(k.trim, { roughness: 0.5, metalness: 0.2 }),
      trousers: std(k.trousers, { roughness: 0.9 }),
      sash: std(k.sash, { roughness: 0.5, emissive: k.sash, emissiveIntensity: 0.1 }),
      skin: std(k.skin, { roughness: 0.7 }),
      hair: std(k.hair, { roughness: 0.55 }),
      cloak: std(k.cloak ?? k.coat, { side: THREE.DoubleSide, roughness: 0.75 }),
      wraps: std('#ece5d6', { roughness: 0.95 }),
      straw: std('#b39257', { roughness: 0.95 }),
      dark: std('#120c0a', { roughness: 0.9 }),
      lacquer: std('#16100e', { roughness: 0.3, metalness: 0.1 }),
      gold: std('#b5852f', { roughness: 0.35, metalness: 0.85 }),
      silver: std('#c9ccd2', { roughness: 0.3, metalness: 0.9 }),
      lantern: std('#ffe2b0', { emissive: '#ff9a3c', emissiveIntensity: 3.2, roughness: 0.8 }),
      scarf: k.scarf ? std(k.scarf, { side: THREE.DoubleSide, roughness: 0.6, emissive: k.scarf, emissiveIntensity: 0.08 }) : null,
    };
  }, [c]);
}

/** A small cone (lock of hair) sticking out of the head along `dir`. */
function Lock({ dir, length = 0.12, radius = 0.035, mat, center = [0, 0.74, 0], r = 0.12 }) {
  const { position, quaternion } = useMemo(() => {
    const d = new THREE.Vector3(...dir).normalize();
    const p = new THREE.Vector3(...center).addScaledVector(d, r + length * 0.35);
    return { position: p, quaternion: new THREE.Quaternion().setFromUnitVectors(UP, d) };
  }, [dir, length, center, r]);
  return (
    <mesh position={position} quaternion={quaternion} material={mat} castShadow>
      <coneGeometry args={[radius, length, 6]} />
    </mesh>
  );
}

function Hair({ style, mats }) {
  const cap = (
    <mesh position={[0, 0.755, 0.012]} rotation={[0.35, 0, 0]} material={mats.hair} castShadow>
      <sphereGeometry args={[style === 'cropped' ? 0.124 : 0.13, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
    </mesh>
  );
  const back = (
    <mesh position={[0, 0.71, 0.06]} material={mats.hair}>
      <sphereGeometry args={[style === 'cropped' ? 0.113 : 0.118, 12, 10]} />
    </mesh>
  );
  switch (style) {
    case 'spiky':
      return (
        <>
          {cap}
          {back}
          {[
            [0, 1, 0.3], [0.5, 0.8, 0.4], [-0.5, 0.8, 0.4], [0.3, 0.7, -0.6], [-0.3, 0.7, -0.6], [0, 0.5, 1], [0.7, 0.4, 0.6], [-0.7, 0.4, 0.6], [0, 0.9, -0.4],
          ].map((d, i) => (
            <Lock key={i} dir={d} mat={mats.hair} length={0.13} radius={0.04} />
          ))}
        </>
      );
    case 'topknot':
      return (
        <>
          {cap}
          {back}
          <mesh position={[0, 0.885, 0.05]} rotation={[-0.5, 0, 0]} material={mats.hair} castShadow>
            <cylinderGeometry args={[0.028, 0.034, 0.12, 8]} />
          </mesh>
          <mesh position={[0, 0.85, 0.035]} rotation={[-0.5, 0, 0]} material={mats.sash}>
            <cylinderGeometry args={[0.036, 0.036, 0.022, 8]} />
          </mesh>
        </>
      );
    case 'short':
      return (
        <>
          {cap}
          {back}
          {[[0.25, 0.6, -0.8], [-0.25, 0.6, -0.8], [0, 0.75, -0.65], [0.6, 0.5, -0.4], [-0.6, 0.5, -0.4]].map((d, i) => (
            <Lock key={i} dir={d} mat={mats.hair} length={0.09} radius={0.03} />
          ))}
        </>
      );
    case 'slick':
      return (
        <>
          {cap}
          <mesh position={[0, 0.69, 0.075]} scale={[1, 1.35, 0.9]} material={mats.hair}>
            <sphereGeometry args={[0.112, 12, 10]} />
          </mesh>
        </>
      );
    case 'cropped':
    default:
      return (
        <>
          {cap}
          {back}
        </>
      );
  }
}

/** Procedural body assembled from the character's outfit, hair and prop. Animated through `refs`. */
function ProceduralBody({ c, mats, refs }) {
  const outfit = c.outfit ?? 'robe';
  const coat = c.coatLength ?? 1;
  const skirtH = 0.52 * coat;
  const gi = outfit === 'martial';
  const frock = outfit === 'tailcoat';
  return (
    <>
      <group ref={refs.body} position={[0, 0.92, 0]}>
        {/* Torso (kimono / gi / shirt and vest) */}
        <mesh position={[0, 0.31, 0]} material={gi ? mats.coat : mats.inner} castShadow>
          <cylinderGeometry args={[0.2, 0.23, 0.62, 14]} />
        </mesh>
        {frock && (
          // Vest over the shirt, with gold buttons
          <>
            <mesh position={[0, 0.22, -0.005]} material={mats.trousers}>
              <cylinderGeometry args={[0.205, 0.232, 0.4, 14]} />
            </mesh>
            {[0.32, 0.22, 0.12].map((y) => (
              <mesh key={y} position={[0, y, -0.222]} material={mats.gold}>
                <sphereGeometry args={[0.014, 8, 6]} />
              </mesh>
            ))}
          </>
        )}
        {/* Open coat / frock coat shell */}
        {!gi && (
          <mesh position={[0, 0.3, 0]} material={mats.coat} castShadow>
            <cylinderGeometry args={[0.218, 0.258, 0.62, 18, 1, true, ...OPEN_FRONT]} />
          </mesh>
        )}
        {/* Waist: obi / belt */}
        {!frock && (
          <mesh position={[0, 0.06, 0]} material={mats.sash} castShadow>
            <cylinderGeometry args={[gi ? 0.236 : 0.262, gi ? 0.236 : 0.262, gi ? 0.07 : 0.11, 14]} />
          </mesh>
        )}
        {/* Lower coat: coat hem / frock-coat tails / martial jacket hem */}
        <mesh ref={refs.skirt} position={[0, -skirtH / 2 + 0.04, 0]} material={mats.coat} castShadow>
          {gi ? (
            <cylinderGeometry args={[0.24, 0.27, skirtH, 16, 1, true]} />
          ) : (
            <cylinderGeometry args={[0.258, 0.33 + 0.04 * coat, skirtH, 18, 1, true, ...OPEN_FRONT]} />
          )}
        </mesh>
        {/* Trim along the coat edges */}
        {!gi && (
          <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.trim}>
            <torusGeometry args={[0.205, 0.016, 6, 20]} />
          </mesh>
        )}
        {/* Collar */}
        {frock ? (
          <>
            <mesh position={[0, 0.63, 0]} material={mats.inner}>
              <cylinderGeometry args={[0.085, 0.1, 0.09, 12, 1, true]} />
            </mesh>
            <mesh position={[0, 0.57, -0.19]} material={mats.trousers}>
              <boxGeometry args={[0.05, 0.12, 0.02]} />
            </mesh>
          </>
        ) : (
          <mesh position={[0, 0.6, 0.02]} rotation={[0.25, 0, 0]} material={gi ? mats.trousers : mats.coat}>
            <torusGeometry args={[0.14, 0.035, 6, 16]} />
          </mesh>
        )}
        {/* Cloak (night lord) */}
        {frock && (
          <group ref={refs.cloak} position={[0, 0.6, 0]}>
            <mesh position={[0, -0.6, 0.02]} material={mats.cloak} castShadow>
              <cylinderGeometry args={[0.27, 0.48, 1.2, 18, 1, true, ...BACK_HALF]} />
            </mesh>
          </group>
        )}
        {/* Head, face, hair */}
        <mesh position={[0, 0.74, 0]} material={mats.skin} castShadow>
          <sphereGeometry args={[0.12, 16, 12]} />
        </mesh>
        {[-0.042, 0.042].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.75, -0.108]} material={mats.dark}>
              <sphereGeometry args={[0.014, 8, 6]} />
            </mesh>
            <mesh position={[x, 0.778, -0.106]} rotation={[0, 0, x > 0 ? 0.18 : -0.18]} material={mats.hair}>
              <boxGeometry args={[0.04, 0.008, 0.01]} />
            </mesh>
          </group>
        ))}
        {c.hat === 'straw-hat' && (
          <mesh position={[0, 0.86, 0]} material={mats.straw} castShadow>
            <coneGeometry args={[0.38, 0.17, 20]} />
          </mesh>
        )}
        {c.hair && <Hair style={c.hair} mats={mats} />}
        {/* Scarf */}
        {mats.scarf && (
          <group ref={refs.scarf} position={[0, 0.6, 0.12]}>
            <mesh position={[0, -0.32, 0.02]} material={mats.scarf}>
              <planeGeometry args={[0.16, 0.66]} />
            </mesh>
          </group>
        )}
        {/* Sheathed sword at the left hip, hilt forward */}
        {c.prop === 'sword' && (
          <group position={[-0.27, 0.05, 0.02]} rotation={[-1.15, 0, 0.12]}>
            <mesh position={[0, -0.42, 0]} material={mats.lacquer} castShadow>
              <cylinderGeometry args={[0.022, 0.026, 0.84, 8]} />
            </mesh>
            <mesh position={[0, 0.01, 0]} material={mats.trim}>
              <cylinderGeometry args={[0.055, 0.055, 0.014, 14]} />
            </mesh>
            <mesh position={[0, 0.15, 0]} material={mats.dark} castShadow>
              <cylinderGeometry args={[0.021, 0.021, 0.25, 8]} />
            </mesh>
          </group>
        )}
        {/* Arms */}
        {[-1, 1].map((s) => (
          <group key={s} ref={s < 0 ? refs.armL : refs.armR} position={[s * 0.25, 0.52, 0]}>
            {gi ? (
              <>
                {/* Short gi sleeve, bare forearm with white wraps */}
                <mesh position={[s * 0.02, -0.1, 0]} material={mats.coat} castShadow>
                  <boxGeometry args={[0.15, 0.2, 0.17]} />
                </mesh>
                <mesh position={[s * 0.02, -0.26, 0]} material={mats.skin} castShadow>
                  <cylinderGeometry args={[0.048, 0.044, 0.16, 8]} />
                </mesh>
                <mesh position={[s * 0.02, -0.38, 0]} material={mats.wraps} castShadow>
                  <cylinderGeometry args={[0.05, 0.047, 0.12, 8]} />
                </mesh>
              </>
            ) : frock ? (
              <mesh position={[s * 0.02, -0.21, 0]} material={mats.coat} castShadow>
                <cylinderGeometry args={[0.058, 0.052, 0.42, 10]} />
              </mesh>
            ) : (
              <mesh position={[s * 0.02, -0.2, 0]} material={mats.coat} castShadow>
                <boxGeometry args={[0.15, 0.42, 0.22]} />
              </mesh>
            )}
            <mesh position={[s * 0.02, -0.46, 0]} material={gi ? mats.wraps : mats.skin}>
              <sphereGeometry args={[gi ? 0.058 : 0.05, 10, 8]} />
            </mesh>
            {s > 0 && c.prop === 'cane' && (
              // Walking cane with a silver knob
              <group ref={refs.prop} position={[0.02, -0.46, -0.03]}>
                <mesh position={[0, -0.36, -0.02]} rotation={[0.08, 0, 0]} material={mats.lacquer} castShadow>
                  <cylinderGeometry args={[0.012, 0.012, 0.8, 6]} />
                </mesh>
                <mesh position={[0, 0.02, 0]} material={mats.silver}>
                  <sphereGeometry args={[0.03, 10, 8]} />
                </mesh>
              </group>
            )}
            {s > 0 && c.prop === 'lantern' && (
              <group ref={refs.prop} position={[0.02, -0.46, -0.04]}>
                <mesh position={[0, -0.07, 0]} material={mats.dark}>
                  <cylinderGeometry args={[0.006, 0.006, 0.14, 4]} />
                </mesh>
                <mesh position={[0, -0.22, 0]} material={mats.lantern}>
                  <cylinderGeometry args={[0.075, 0.075, 0.17, 12]} />
                </mesh>
              </group>
            )}
          </group>
        ))}
      </group>
      {/* Legs: wide trousers, or slim ones under a frock coat */}
      {[[-0.1, refs.legL], [0.1, refs.legR]].map(([x, ref]) => (
        <group key={x} ref={ref} position={[x, 0.9, 0]}>
          <mesh position={[0, -0.43, 0]} material={mats.trousers} castShadow>
            <cylinderGeometry args={frock ? [0.085, 0.075, 0.86, 10] : [0.11, 0.15, 0.86, 10]} />
          </mesh>
          {gi && (
            <mesh position={[0, -0.78, 0]} material={mats.wraps}>
              <cylinderGeometry args={[0.09, 0.09, 0.12, 8]} />
            </mesh>
          )}
          <mesh position={[0, -0.88, -0.05]} material={frock ? mats.lacquer : mats.dark}>
            <boxGeometry args={[0.1, 0.06, 0.22]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/**
 * The visitor's body: shown in third person and on the character-select
 * screen. Velocity is derived from its own motion so it animates correctly
 * during GSAP cinematics as well as free movement.
 */
export function PlayerAvatar() {
  const characterId = useStore((s) => s.settings.character);
  const c = characterById[characterId] ?? characters[0];
  const mats = useCharacterMaterials(c);
  const root = useRef();
  const pop = useRef();
  const refs = {
    body: useRef(),
    legL: useRef(),
    legR: useRef(),
    armL: useRef(),
    armR: useRef(),
    skirt: useRef(),
    scarf: useRef(),
    cloak: useRef(),
    prop: useRef(),
  };
  const state = useRef({ last: new THREE.Vector3(), init: false, facing: Math.PI, phase: 0, fall: 0, walk: 0, lean: 0 });

  // A small flourish when the character changes.
  useEffect(() => {
    if (!pop.current) return undefined;
    const t = gsap.fromTo(pop.current.scale, { x: 0.82, y: 0.82, z: 0.82 }, { x: 1, y: 1, z: 1, duration: 0.6, ease: 'back.out(2.2)' });
    const r = gsap.fromTo(pop.current.rotation, { y: -Math.PI * 0.6 }, { y: 0, duration: 0.7, ease: 'power3.out' });
    return () => {
      t.kill();
      r.kill();
    };
  }, [c.id]);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    const { settings, phase } = useStore.getState();
    const s = state.current;
    const choosing = phase === 'choosing';
    // Shown on the select screen, and in third person unless a wall forces the camera right up against it.
    const visible = choosing || (settings.view === 'third' && phase !== 'loading' && runtime.boom > 1.0);
    g.visible = visible;
    if (!s.init || !visible) {
      s.last.copy(runtime.pos);
      s.init = true;
      if (!visible) return;
    }
    const dt = Math.max(1e-3, Math.min(delta, 0.05));
    const vx = (runtime.pos.x - s.last.x) / dt;
    const vy = (runtime.pos.y - s.last.y) / dt;
    const vz = (runtime.pos.z - s.last.z) / dt;
    s.last.copy(runtime.pos);
    const horiz = Math.min(12, Math.hypot(vx, vz));
    const falling = vy < -2.2;

    // Facing: toward horizontal motion when walking; toward the view while falling; toward the camera on select.
    let targetFacing = s.facing;
    if (choosing) targetFacing = Math.PI;
    else if (horiz > 0.5 && !falling) targetFacing = Math.atan2(-vx, -vz);
    else if (falling || phase === 'falling') targetFacing = runtime.yaw;
    s.facing += wrap(targetFacing - s.facing) * Math.min(1, dt * 7);

    g.position.set(runtime.pos.x, runtime.pos.y - PLAYER.EYE_HEIGHT, runtime.pos.z);
    g.rotation.y = s.facing;

    s.fall = damp(s.fall, falling ? 1 : 0, 4, dt);
    s.rise = damp(s.rise ?? 0, vy > 2.2 ? 1 : 0, 4, dt);
    s.walk = damp(s.walk, falling ? 0 : Math.min(1, horiz / PLAYER.WALK_SPEED), 8, dt);
    s.phase += dt * (2 + horiz * 2.4);
    const t = runtime.time;
    const swing = Math.sin(s.phase) * 0.55 * s.walk;
    const flutter = Math.sin(t * 13) * 0.08 + Math.sin(t * 21) * 0.05;
    const { body, legL, legR, armL, armR, skirt, scarf, cloak, prop } = refs;

    if (legL.current) legL.current.rotation.x = swing * (1 - s.fall) + 0.25 * s.fall + 0.15 * s.rise;
    if (legR.current) legR.current.rotation.x = -swing * (1 - s.fall) - 0.1 * s.fall + 0.3 * s.rise;
    if (armL.current) {
      armL.current.rotation.x = -swing * 0.7 * (1 - s.fall) - 0.3 * s.fall;
      // Rising: arms swept up overhead.
      armL.current.rotation.z = 0.12 + 1.25 * s.fall + flutter * s.fall + 2.5 * s.rise;
    }
    if (armR.current) {
      armR.current.rotation.x = swing * 0.5 * (1 - s.fall) + (c.prop === 'lantern' || c.prop === 'cane' ? 0.32 : 0.05) - 0.2 * s.fall;
      armR.current.rotation.z = -0.12 - 1.25 * s.fall - flutter * s.fall - 2.5 * s.rise;
    }
    s.lean = damp(s.lean, 0.08 * s.walk + 0.55 * s.fall - 0.12 * s.rise, 5, dt);
    if (body.current) {
      body.current.rotation.x = -s.lean;
      body.current.position.y = 0.92 + Math.abs(Math.sin(s.phase)) * 0.03 * s.walk + Math.sin(t * 1.6) * 0.006;
    }
    const wind = Math.min(1, (Math.abs(vy) + horiz) / 10);
    if (skirt.current) skirt.current.scale.set(1 + wind * 0.25 + flutter * wind, 1 - wind * 0.15, 1 + wind * 0.25 - flutter * wind);
    if (scarf.current) {
      scarf.current.rotation.x = 0.3 + wind * 1.1 + Math.sin(t * 9) * 0.15 * (0.3 + wind);
      scarf.current.rotation.z = Math.sin(t * 6.5) * 0.12 * (0.3 + wind);
    }
    if (cloak.current) {
      cloak.current.rotation.x = 0.06 + wind * 0.55 + Math.sin(t * 7) * 0.05 * (0.2 + wind);
      cloak.current.scale.x = 1 + wind * 0.2;
    }
    if (prop.current && c.prop === 'lantern') {
      prop.current.rotation.z = Math.sin(t * 2.2) * 0.25 * (0.4 + s.walk) + flutter;
      prop.current.rotation.x = Math.sin(t * 1.7) * 0.15;
    }
  });

  const procedural = <ProceduralBody c={c} mats={mats} refs={refs} />;
  return (
    <group ref={root} visible={false} name="player-avatar">
      <group ref={pop}>
        {c.model ? (
          <group position={[0, c.modelOffsetY ?? 0, 0]}>
            <ModelSlot url={c.model} scale={c.modelScale ?? 1} fallback={procedural} />
          </group>
        ) : (
          procedural
        )}
      </group>
    </group>
  );
}
