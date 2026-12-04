# AUTOFLOW — project ground rules

AUTOFLOW is a browser game about being an automation engineer. Small businesses are
drowning in messages from Gmail, WhatsApp, Telegram and web forms; the player wires them into
workflows (find the email, check it, sort with AI, send, save to the CRM, alert the team)
on a futuristic workflow canvas, runs real messages through, and debugs what breaks.

**`docs/DESIGN.md` is the source of truth for what the game is.** `docs/AUTOFLOW_BUILD_SPEC.md`
describes the old conveyor-belt arcade game and is superseded in full; keep it only as
history. The owner rejected the old look (toy factory, pastel town, plants): the look is
now a night-time automation console. Read `.claude/skills/autoflow-art-tokens` before
touching anything visual.

Every level follows **problem → task → build → run → result**: the level opens by replaying
the client's broken or missing setup so the player sees the damage, then gives one task.
Levels are rows in `src/scenes/flow/levels.ts`; nodes are rows in `src/scenes/flow/apps.ts`.

Skills live in `.claude/skills/`: `autoflow-game-loop`, `autoflow-art-tokens`,
`autoflow-save`. Read the matching SKILL.md before working in that area.

## Hard constraints
- **One runtime dependency: `three`.** No React, Vue, Svelte, Tailwind, Redux, lodash,
  howler, GSAP, physics engine or post-processing stack. Dev deps are `typescript`,
  `vite`, `vitest`, `@types/node`, `@types/three`.
- **One asset file: `public/models/autoflow.glb`, built by Blender from a script.**
  `blender/build_assets.py` (helpers in `blender/kit.py`) builds one hologram icon per node;
  rebuild with `F:\bbbb\blender.exe --background --factory-startup --python
  blender/build_assets.py [-- preview.png]`. Never hand-edit the `.glb`. Its materials are
  named `token.finish[.glow]` and `three/models.ts` swaps them for palette materials.
  Otherwise no image, audio, video or font files: textures are painted at runtime, sound
  is synthesised.
- TypeScript strict. No `any`, no non-null `!` assertions, no `as unknown as` in `src/`.
- Channel apps use their real names (Gmail, WhatsApp, Telegram) with generic icons
  (envelope, chat bubble, paper plane). Never copy a brand's logo, colours or artwork.
- Client briefs are one-line problems and tasks, not dialogue or cutscenes.

## Architecture
- **Three layers, and they do not reach across.**
  1. *Simulation* (`src/scenes/**`): pure game state. Never imports `three` and never
     touches the DOM. No `Date.now()`, no `Math.random()`: use `src/core/rng.ts`. Message
     batches are seeded per level so a rerun meets the same messages.
  2. *View* (`src/three/**`): owns the scene graph. `sync(run, alpha, reduced)` reads the
     simulation and mutates only Three objects. It rebuilds nodes and wires only when
     `run.rev` changes.
  3. *HUD* (`src/ui/**`): DOM. Reads the scene's `run`, calls the scene's actions.
- Fixed tick (50 ms), interpolated render. No `setTimeout` / `setInterval` in gameplay.
- **Tables, not branches.** Nodes, levels and message templates are data arrays.
- Files under ~250 lines, functions under ~40.

## 3D conventions (`src/three/**`)
- One world unit is one grid unit; the board is centred on the origin, `y` is up, the
  camera looks down the `+z` axis from high in front. Slot positions, ports and wire
  curves come from `scenes/flow/layout.ts`, shared with the simulation.
- Colour comes only from `src/art/palette.ts`, via `col(hex)` in `three/colors.ts` or
  `--token` CSS variables injected by `applyCssPalette()`. No hex literal anywhere else.
- Geometry and materials are cached by key (`three/geom.ts`, `three/materials.ts`).
  `sync()` allocates nothing: pool meshes, reuse vectors.
- Never set `material.needsUpdate` in a frame loop.
- The HUD's 3D parts (tray nodes, Patch the guide, result stars) are a second, transparent
  canvas over the DOM: `three/overlay.ts` draws the `Prop` list (`core/props.ts`) that
  `FlowHud.props()` measures from `data-prop` wells. The HUD never imports `three`.
- Honour `prefers-reduced-motion` and the in-game toggle (see the art skill).

## Commands
- `npm run dev` — dev server
- `npm run build` — typecheck then static build to `dist/`
- `npm test` — Vitest: every level solvable with a reference workflow and its classic
  mistakes caught, save robustness, and a headless pass that plays every level through
  the 3D view without a GPU
