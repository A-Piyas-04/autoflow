# AUTOFLOW — project ground rules

AUTOFLOW is a zero-dependency TypeScript + Vite + Canvas2D browser arcade game about
wiring up automations. `docs/AUTOFLOW_BUILD_SPEC.md` is the source of truth — read it
before planning. If a request contradicts it, say so and ask.

Skills live in `.claude/skills/` and cover the four areas that drift most:
`autoflow-game-loop`, `autoflow-machine`, `autoflow-art-tokens`, `autoflow-save`.
Read the matching SKILL.md before touching that area.

## Hard constraints
- **No runtime dependencies, ever.** `package.json` `dependencies` stays empty. No Phaser,
  PixiJS, three.js, React, Vue, Svelte, Tailwind, Redux, lodash, howler, GSAP. Dev deps are
  limited to `typescript`, `vite`, `vitest`, `@types/node`.
- **No asset files.** No image, audio, video or font files in the repo. All art is Canvas2D
  paths; all sound is synthesised with the Web Audio API.
- **Bundle under 120 KB gzipped.** Report the size after any build change.
- TypeScript strict. No `any`, no non-null `!` assertions, no `as unknown as`.
- No story, no dialogue, no cutscenes, no tutorial screens, no narrative characters.
  Do not add them.

## Architecture
- **Simulation and rendering are separate.** `update()` mutates state and touches no canvas
  API, no DOM, no `Date.now()`, no `Math.random()` (use `src/core/rng.ts`).
  `render(ctx, alpha)` reads state and mutates nothing. A violation is a bug even if the
  game looks fine.
- Fixed tick, interpolated render. Accumulator pattern, `dt` clamped to 100 ms, max 5
  catch-up ticks per frame. No `setTimeout` / `setInterval` in gameplay code.
- **Tables, not branches.** Machines, parcel kinds, waves and patch-shop cases are data
  arrays. Adding a machine means adding a row plus a draw function — never editing a
  `switch` in five files.
- No global mutable singletons; scenes receive a `SceneCtx` explicitly.
- Files under ~250 lines, functions under ~40.

## Rendering conventions (`src/art/**`, `src/scenes/**`, `src/ui/**`)
- All coordinates are logical px in a 1280×720 space. One `ctx.scale` at frame start;
  never scale individual draws.
- Colours come only from `src/art/palette.ts`. **No hex literals anywhere else**
  (`index.html`'s inline CSS for the glossary overlay is the single documented exception).
- Use `shapes.ts` helpers (`roundRect`, `softShadow`, `panel`, `chip`, `isoBox`). Do not
  re-implement them.
- Always `save()`/`restore()` around any transform or style change.
- No allocations in the render path: pooled particles, hoisted arrays, no per-frame object
  literals in hot loops.
- Static chrome (grid, panels) renders once to an offscreen canvas and is blitted; redrawn
  only on resize or a grid change.
- Outlines `ink` at 2 px, never pure black. One shadow per object. Radii: cards 10, chips 6,
  panels 14. Cells 96. Spacing on an 8 px grid.
- Colour never carries meaning alone — every parcel kind pairs its colour with a glyph.
- Honour `prefers-reduced-motion` and the reduced-motion toggle: drop shake, particles and
  flicker; keep belts and state changes. No information may live in motion alone.

## Commands
- `npm run dev` — dev server
- `npm run build` — typecheck then static build to `dist/`
- `npm test` — Vitest, logic only (no pixel or snapshot tests)
