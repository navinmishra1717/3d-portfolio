# Infinity Castle Portfolio — prototype

A first-person, falling-through-the-castle portfolio prototype built with React, Vite, React Three Fiber, Three.js, Drei and GSAP.

## Run locally

Requirements: Node.js 18+

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Add your 30-second soundtrack

Put an original or properly licensed instrumental audio file at:

`public/audio/castle-theme.mp3`

The audio element loops continuously after the visitor presses **Enter the Castle**. For a true 30-second loop, make the audio file itself exactly 30 seconds long and edit its loop points so there is no audible click or gap.

## Controls

- Click **Enter the Castle** to start the experience and audio.
- Click the 3D scene to capture the mouse.
- Mouse: look around.
- W / A / S / D or arrow keys: move.
- Move close to a glowing portal or click it to open that room.
- Choose **Return to the Fall** to resume the descent.
- Sound On/Off is available in the top-right.

## Customize your portfolio

Edit `src/data.js` to replace the sample room copy with your own profile, skills, projects, work history and contact links.

## Prototype notes / next steps

This is a functional visual prototype, not a finished Infinity Castle recreation. The environment is procedurally assembled from simple geometry so it can run without external 3D assets. The current landing trigger uses distance to a room portal; the next iteration should add a proper room threshold, collision volumes, camera easing, and a dedicated grounded exploration controller.

For production:
1. Replace procedural architecture with optimized original Blender models exported as `.glb`.
2. Add a dedicated falling timeline and transition camera using GSAP.
3. Add a room-interior scene and focus camera on landing.
4. Add mobile joystick/touch controls and a reduced-motion fallback.
5. Profile on mid-range mobile hardware; use instancing, compressed textures and Draco/KTX2 assets.
6. Use only original or licensed music and sound effects. Do not copy Demon Slayer character designs, soundtrack, or exact set assets.
