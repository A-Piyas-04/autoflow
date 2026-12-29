# Engineering architecture and static deployment

## Stack decision
Overview documents TypeScript + Vite + Three.js, not Next.js or Godot. Inspect package.json and lockfile. Prefer retaining existing stack and separation of rules/view/UI. No forced React rewrite: use existing DOM UI or introduce a component layer only if justified. If repository is actually Next.js, keep client-only WebGL in client component with dynamic import as needed; static export if all routes compatible. If actual Godot project, map simulation to pure scripts/resources and persistence to browser-compatible JS bridge with JSON export/import; verify web export constraints and hosting headers before choosing. Do not maintain two engines. No server required for described game.

## Proposed logical modules (adapt to repo)
```text
src/
  core/       graph, simulation, scheduler, rng, grading, economy
  content/    machine definitions, missions, traffic, dialogue
  game/       session controller, commands, progression, modes
  render/     scene, machines, cables, camera, tokens, effects
  ui/         screens, HUD, components, design tokens, accessibility
  audio/      mixer, cues, adaptive score
  persistence/ schema, migrations, storage, backup
  tests/      unit, integration, fixtures, browser tests
public/       local optimized assets
```
Existing files: `src/scenes/flow/levels.ts`, `apps.ts`, `messages.ts`, `grade.ts`, `stars.ts`, `coach.ts`, `docs/DESIGN.md`. Move/replace incrementally. Simulation pure and independent of DOM/WebGL/audio; single session controller publishes events/selectors; UI sends typed commands. Renderer consumes state snapshots and events, never mutates rules. Persist domain state only; derived metrics recomputed. Avoid global mutable cross-layer state, memory leaks and frame-dependent scoring. Use TypeScript strict, runtime validation, stable IDs and data-driven content. Tests may run headless without GPU.

## Vercel deployment (verify current project settings)
For documented Vite stack: install via existing lockfile, run `npm ci` (if npm lockfile), `npm run build`, test production with `npm run preview`. Vercel import Git repo, select Vite preset, set root directory to game if monorepo, build command `npm run build`, output `dist` (confirm config). No environment secrets or database variables. For SPA history routing only, configure rewrite to index.html if deep links need it; do not blanket rewrite assets incorrectly. If no router, no rewrite needed. Ensure asset paths use Vite base correctly and case-sensitive paths work. HTTPS default; browser origin stability matters for saves. Use production URL for normal play, preview deployments for QA. If Next.js static export actually used, inspect `next.config` and output (`out` for export); use suitable Vercel configuration rather than Vite defaults. Backend functions unnecessary.

## Deployment checklist
Build on clean clone with locked dependencies; no missing assets, console errors or network dependency for game rules. Smoke-test production URL, refresh/deep links, backup downloads/import, audio unlock, mobile WebGL, tab pause and storage persistence. Cache hashed assets with long lifetime, HTML with revalidation. Do not promise offline reload without implementing/testing service worker; game should continue after assets loaded when network disconnects. Optional offline PWA later, version-aware cache to prevent stale asset mix. Add README current install/run/build/test/deploy controls and save limitations; remove obsolete arcade descriptions. No telemetry by default; local playtest metrics optional.
