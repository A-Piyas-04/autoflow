# AUTOFLOW — project ground rules

AUTOFLOW is a browser arcade game about wiring up automations, rendered in **real 3D with
Three.js** over a **DOM heads-up display**. `docs/AUTOFLOW_BUILD_SPEC.md` holds the game
design (rules, machines, waves, scoring) and is still the source of truth for *behaviour*.

**The spec's technology section is superseded.** It calls for zero dependencies and a
Canvas2D renderer under 120 KB; the owner asked for a "real professional game" look in the
style of glossy 3D casual games, so the renderer is Three.js and the bundle is ~160 KB
gzipped. Do not revert this. Game rules in the spec still apply unless a comment in the
code says otherwise (see `TRAY_GRANTS` in `waves.ts` for the one balance deviation).

New players get a guided first run before they ever see a score: `scenes/line/tutorial.ts`
is a table of steps, each with the board state it sets up, the thing it points at and the
condition that proves the player did it. It is THE LINE with scoring suspended, not a
separate mode. Keep it a table; keep it hands-on.

Skills live in `.claude/skills/`: `autoflow-game-loop`, `autoflow-machine`,
`autoflow-art-tokens`, `autoflow-save`, `autoflow-tutorial`. Read the matching SKILL.md before working in that
area.

## Hard constraints
- **One runtime dependency: `three`.** Nothing else. No React, Vue, Svelte, Tailwind,
  Redux, lodash, howler, GSAP, no physics engine, no post-processing stack. Dev deps are
  `typescript`, `vite`, `vitest`, `@types/node`, `@types/three`.
- **One asset file: `public/models/autoflow.glb`, built by Blender from a script.** The
  owner asked for Blender-made models. `blender/build_assets.py` (helpers in
  `blender/kit.py`) builds every machine, the mailbox, the van, the crate and the envelope;
  rebuild with `F:bbblender.exe --background --factory-startup --python
  blender/build_assets.py [-- preview.png]`. Never hand-edit the `.glb`: change the script
  and re-export. Materials in it are named `token.finish[.glow]` and `three/models.ts`
  swaps them for palette materials, so colour still comes only from `palette.ts`. Named
  parts (`agent_eyeL`) are what `machines3d.ts` animates. Everything else stays
  procedural: no image, audio, video or font files, textures painted at runtime, sound
  synthesised.
- TypeScript strict. No `any`, no non-null `!` assertions, no `as unknown as` in `src/`.
- No story, no dialogue, no cutscenes, no tutorial screens, no narrative characters.

## Architecture
- **Three layers, and they do not reach across.**
  1. *Simulation* (`src/scenes/**`): pure game state. Never imports `three` and never
     touches the DOM. No `Date.now()` outside save bookkeeping, no `Math.random()` — use
     `src/core/rng.ts`.
  2. *View* (`src/three/**`): owns the scene graph. `sync(model, alpha, reduced)` reads the
     simulation and mutates only Three objects.
  3. *HUD* (`src/ui/**`): DOM. Reads the `HudModel` a scene fills in `hud()`.
- Scenes receive their view through the `View<T>` interface in `src/core/views.ts`, so the
  logic tests run against `nullView()` with no WebGL.
- Fixed tick, interpolated render. Accumulator, `dt` clamped to 100 ms, max 5 catch-up
  ticks. No `setTimeout` / `setInterval` in gameplay code.
- **Tables, not branches.** Machines, parcel kinds, waves and patch-shop cases are data
  arrays. A new machine is a row plus a builder function.
- Files under ~250 lines, functions under ~40.

## 3D conventions (`src/three/**`)
- **One world unit is one grid cell.** The board is centred on the origin, `y` is up, the
  camera looks down the `+z` axis. Machines are modelled facing `+z` (in Blender: `-Y`) and rotated by
  `FACE[dir]`; each base carries a white arrow showing where work leaves.
- **Everything stands on the floor.** `LAYOUT.floorY` is the one floor height. Furniture
  legs are sized from it, props are positioned at it, and nothing hovers or sinks.
- **Cameras are solved, not guessed.** A mode declares a `Shot` in `three/shots.ts` — a
  direction, a target and the half-extents that must stay on screen — and `Stage` works
  out the distance per aspect ratio. `tests/framing.test.ts` proves no set is cropped on
  any screen shape, and that each still fills the frame. Change a set, re-run it.
- Give every object that touches a surface a `contactShadow()`. The key light casts a real
  shadow, but on a pale table a toy needs the dark pool underneath or it reads as floating.
- Colour comes only from `src/art/palette.ts`, via `col(hex)` in `three/colors.ts` or
  `--token` CSS variables injected by `applyCssPalette()`. No hex literal anywhere else.
- Geometry and materials are **cached by key** (`three/geom.ts`, `three/materials.ts`).
  Never build a geometry or material inside `sync()`.
- `sync()` allocates nothing: pool meshes, reuse vectors, swap `material.map` rather than
  making materials.
- Six finishes only (`plastic`, `gloss`, `matte`, `rubber`, `glass`, `metal`). The look is
  moulded toy plastic under studio light: generous corner radii, saturated candy hues,
  soft contact shadows, one clearcoat highlight.
- Textures are painted with the Canvas2D helpers in `src/art/shapes.ts` and cached in
  `three/label.ts`. A texture is created once per distinct visual state, never per frame.
- **Never set `material.needsUpdate` in a frame loop.** Swap `map` and flag it only when
  the texture actually changed, or three re-validates the shader program every frame.
- Honour `prefers-reduced-motion` and the in-game toggle: drop shake, particles and glitch
  flicker; keep belts and state changes. No information may live in motion alone.

## Commands
- `npm run dev` — dev server
- `npm run build` — typecheck then static build to `dist/`
- `npm test` — Vitest: logic, the scene/HUD contract, and a headless pass that builds and
  animates every 3D scene graph without a GPU
