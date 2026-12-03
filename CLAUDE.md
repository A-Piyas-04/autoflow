# AUTOFLOW — project ground rules

AUTOFLOW is a browser arcade game about wiring up automations, rendered in **real 3D with
Three.js** over a **DOM heads-up display**. `docs/AUTOFLOW_BUILD_SPEC.md` holds the game
design (rules, machines, waves, scoring) and is still the source of truth for *behaviour*.

**The spec's technology section is superseded.** It calls for zero dependencies and a
Canvas2D renderer under 120 KB; the owner asked for a "real professional game" look in the
style of glossy 3D casual games, so the renderer is Three.js and the bundle is ~160 KB
gzipped. Do not revert this. Game rules in the spec still apply unless a comment in the
code says otherwise (see `TRAY_GRANTS` in `waves.ts` for the one balance deviation).

Skills live in `.claude/skills/`: `autoflow-game-loop`, `autoflow-machine`,
`autoflow-art-tokens`, `autoflow-save`. Read the matching SKILL.md before working in that
area.

## Hard constraints
- **One runtime dependency: `three`.** Nothing else. No React, Vue, Svelte, Tailwind,
  Redux, lodash, howler, GSAP, no physics engine, no post-processing stack. Dev deps are
  `typescript`, `vite`, `vitest`, `@types/node`, `@types/three`.
- **No asset files, still.** No image, audio, video, model or font files in the repo. Every
  mesh is built from parametric geometry, every texture is painted onto a canvas at
  runtime, every sound is synthesised with the Web Audio API.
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
  camera looks down the `+z` axis. Machines are modelled facing `+z` and rotated by
  `FACE[dir]`.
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
- Honour `prefers-reduced-motion` and the in-game toggle: drop shake, particles and glitch
  flicker; keep belts and state changes. No information may live in motion alone.

## Commands
- `npm run dev` — dev server
- `npm run build` — typecheck then static build to `dist/`
- `npm test` — Vitest: logic, the scene/HUD contract, and a headless pass that builds and
  animates every 3D scene graph without a GPU
