# The Endless Castle — an explorable 3D portfolio

A first-person portfolio set inside an impossible, endless Japanese castle. Visitors fall through a vast
vertical interior of shoji-lit rooms, red-lacquered walkways, floating lanterns and rotating architecture,
then land in five chambers that hold the portfolio:

| # | Chamber | Content |
|---|---------|---------|
| I | The Keeper's Hall | About me: hanging scroll, principle banners |
| II | The Hall of Arts | Technical skills on a ring of holographic panels |
| III | The Gallery of Works | Projects on pedestals with illuminated panels |
| IV | The Corridor of Years | Career timeline of stone-lantern posts |
| V | The Last Gate | Contact links and resume behind a sliding gate |

Built with React, Vite, Three.js, React Three Fiber, drei, @react-three/postprocessing, GSAP, Zustand and the Web Audio API.
All geometry, textures and the fallback score are original and generated in code.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview
```

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Look | mouse (click the world to capture; drag also works) | drag on the right half |
| Move / steer | WASD or arrow keys | left joystick |
| Dive / run | Shift | Dive button |
| Slow the fall | Space | Slow button |
| Land near a chamber | E, or steer onto the lantern pier | Land button |
| Return to the castle | Q, Esc (once the cursor is free), the panel button, or walk to the pier's edge + E | Return button |
| Chamber map / fast travel | C | map icon |
| Toggle the room panel | Tab | panel button |
| Mute | M | speaker icon |
| Hide help | H | |

Settings (gear icon) cover look sensitivity, invert Y, reduced motion, graphics quality, volume and
ambience. They are saved in `localStorage`. Reduced motion follows the OS preference by default.
It removes camera roll, sway and head-bob, and replaces flights with fades.

## Make it yours

All visible text comes from **`src/content/portfolio.js`**: profile, skills (with levels), projects, experience,
contact links and chamber names. Both the DOM panels and the in-world 3D labels read from it, so nothing is baked
into textures.

- **Resume:** put your PDF at `public/resume.pdf` (or change `contact.resume`).
- **Project models (optional):** add `model: '/models/your.glb'` (and `modelScale`) to a project to show a GLB
  on its pedestal. If the file is missing or fails to load, the procedural artifact is shown instead.
  See `src/assets/ModelSlot.jsx`.
- **Soundtrack:** `public/audio/castle-theme.mp3` (the file you supplied, about 30 s). Use only music you own or
  have licensed. If the file is missing or can't be decoded, an **original procedural 30-second score**
  plays instead. Add `?score=procedural` to the URL to hear it on purpose.

## How it works

```
src/
  config/constants.js        world size, physics tuning, quality tiers
  content/portfolio.js       all editable portfolio content
  state/store.js             Zustand store (phase machine, settings) + mutable per-frame runtime
  input/InputManager.js      keyboard, pointer lock / drag-look, touch, edge-triggered actions
  audio/                     Web Audio manager + procedural score synthesiser
  architecture/              the procedural kit
    textures.js              canvas-painted wood, shoji, tatami, roof, plaster, lantern (+ normal/roughness)
    materials.js             shader patch: box-projected UVs, per-instance glow, lantern flicker/bob
    ArchBatch.js             records boxes per material → one InstancedMesh per material
    kit.js                   shojiWall, tatamiFloor, woodenBeam, railing, lantern, eaveRoof, japaneseRoom,
                             floatingPlatform, staircase, suspendedRoom, corridor, portalGate, pagodaTower
    components.jsx           React wrappers: <JapaneseRoom/>, <ShojiWall/>, <RotatingStaircase/>, ...
    RotatingCluster.jsx      groups that spin about their own pivot and swing during "castle shifts"
  world/
    chunkGenerator.js        seeded generator for one 72 m stratum of the castle
    treadmill.js             recycles the 6 strata around the camera; wraps every 432 m with no seam
    InfinityHall.jsx         renders strata, clusters, light shafts and chambers
    DistantTowers.jsx        far towers with world-space procedural windows
  rooms/
    roomDefs.js              chamber placement, walkable areas, obstacles, stations, landing poses
    chamberBuilder.js        chamber shell: coffered ceiling, shoji bays, gate, lantern pier, beacons
    PortfolioRoom.jsx        shell + LOD-mounted interior
    interiors/*.jsx          About / Skills / Projects / Experience / Contact set pieces
  player/
    PlayerController.jsx     first-person controller (falling ⇄ grounded), runs first each frame
    motion.js, collision.js  fall physics, air control, soft shaft walls, wall-sliding collision, proximity
  animation/timelines.js     GSAP cinematics: intro fall, landing, return leap, fast travel
  scene/                     Canvas, lighting (pooled lights + shadowed key light), atmosphere, post FX
  ui/                        intro, HUD, room panel, chamber map, settings, touch controls, 2D fallback
```

Highlights:

- **Endless, seamless fall.** Six distinct seeded strata are recycled around the camera. When the camera
  wraps up by one period (432 m) the strata are re-placed in the same frame. Dust, towers and window patterns
  are period-aligned, so there is no visible jump.
- **Cheap but dense architecture.** Every beam, panel, mat and lantern is an instance of one unit box. A shader
  patch projects UVs from each instance's real size, so a 12 m shoji wall tiles its 0.9 × 1.8 m panel. About
  100k instances across six strata render in roughly 150 draw calls.
- **Impossible space.** Faces mix upright, inverted and sideways rooms, continuous engawa walkways, bridges,
  corridors fading into darkness, and staircases. Open corner voids show rotating room clusters. Every
  40–60 s (and on entering or leaving a chamber) the castle *shifts*: clusters swing 90° with a timber groan.
- **Lighting.** A fixed pool of point lights follows the nearest lantern anchors (no shader recompiles), plus
  one shadow-casting key light in the nearest chamber. Lanterns and paper bloom, and a fog-matched sky gives
  the depth haze.
- **Audio.** The soundtrack is decoded, silence-trimmed and given a baked equal-power crossfade, so the loop
  is click-free. Wind follows fall speed, and creaks, booms and chimes are synthesised.

## Quality, accessibility and fallbacks

- Quality tiers: **high** (6 pooled lights, shadows, second facade ring, full post FX) and **low**
  (3 lights, no shadows, sparser facades, lighter FX). Low is auto-selected on touch or low-memory devices.
- The chamber map lets visitors reach every chamber without free movement.
- A **simple version** (text-only, accessible) is one click from the intro and settings. It is shown
  automatically if WebGL is unavailable, rendering fails, or the GPU context is lost.
- The scene component is code-split (`React.lazy`) and vendor code is chunked (`three`, `r3f`, `vendor`).
  The shared state uses three.js math, so the fallback page still downloads the three.js chunk.

## Notes and limits

- **No Blender assets ship with this project.** It was built without Blender, so all architecture is
  procedural geometry. `ModelSlot` is the hook for adding optimised GLBs (Draco/meshopt) later.
- The sample content in `portfolio.js` (companies, projects, links, email) is placeholder text to replace.
- In-world text uses Cormorant Garamond (SIL Open Font License, `public/fonts/OFL.txt`).
- Inspired by the vertical "impossible castle" spaces of Japanese animation; no characters, footage,
  models, textures or music from any existing work are used.
