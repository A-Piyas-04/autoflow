# AUTOFLOW 2.0: project ground rules

AUTOFLOW is a browser game about being an automation engineer: a management simulation in
which the player places machines on an isometric workshop floor, wires them, and keeps a
small business's messages (Gmail, WhatsApp, Telegram, web form) flowing through a shift.

**`AUTOFLOW_2.0/` is the specification; `docs/DESIGN.md` is the short version of what was
built.** `docs/AUTOFLOW_BUILD_SPEC.md` describes the first game: history only. The look is a
muted miniature workshop: matte, warm, about 80% neutral. No neon, no glass, no gradients.
Read `.claude/skills/autoflow-art-tokens` before touching anything visual.

Every contract follows **incident → brief → build → test → shift → report**. Contracts are
rows in `src/content/missions*.ts`, machines are rows in `src/content/machines.ts`.

Skills live in `.claude/skills/`: `autoflow-game-loop`, `autoflow-art-tokens`,
`autoflow-save`. Read the matching SKILL.md before working in that area.

## Hard constraints
- **One runtime dependency: `three`.** No framework, state library, physics or tweening
  library. Dev deps are `typescript`, `vite`, `vitest`, `@types/node`, `@types/three`.
- **No asset files, except the narrator.** Its lines are in `content/narration.json`, its
  recordings in `audio/voice/`, made by `scripts/voice.py`. A changed line needs a new
  recording. Models come from `render/shape.ts`, sound is synthesised, icons are
  paths in `ui/icons.ts`. `blender/` belongs to the first game and is unused.
- **No server.** No backend, account, telemetry or network request. Progress lives in
  `localStorage` and in backup files.
- TypeScript strict. No `any`, no non-null `!`, no `as unknown as` in `src/`.
- Channel apps use their real names with generic icons. Never copy a brand's logo, colours
  or artwork.
- Client briefs are a line or two, not dialogue or cutscenes.
- **It is a game, not a website.** Little text: a bubble is one sentence, a goal is an icon and
  a few words. New controls appear through `game/reveal.ts`, lessons are rows in
  `content/lessons.ts`. Anything longer goes behind a button the player presses.

## Architecture
- `core/` and `content/` are pure: no three, no DOM, no clock, no `Math.random()` (use
  `core/rng.ts`). `game/` may use them, but not `render/`, `ui/` or `audio/`. Only `render/`
  imports three. `tests/rules.test.ts` enforces this.
- Graph edits return a new graph; nothing mutates one. All of them go through `Play.apply`,
  which owns budget, undo and the "restart the shift?" question.
- Simulation state is plain JSON: a shift can be saved between any two ticks.
- Fixed tick (50 ms), interpolated render. No timers in gameplay.
- Music is pre-made layers that loop and fade (`audio/score.ts`). Never schedule notes per frame.
- Interface pieces extend `Part` (`ui/dom.ts`): redrawn when `signature()` changes, live
  numbers bound with `bind` / `follow`.
- **Tables, not branches.** Files around 250 lines, functions under about 40.

## 3D conventions (`src/render/**`)
- Tile positions, exits and cable routes come from `core/layout.ts` and `core/route.ts`.
- Colour comes only from `src/art/palette.ts`: `P.token` in 3D, `var(--token)` in CSS.
- A machine is one merged mesh per finish plus its moving parts, posed by a pure function of
  its state. Do not allocate in `sync()`; never set `material.needsUpdate` in a frame loop.
- Honour the motion setting: `reduced` keeps every state readable without the movement.

## Commands
- `npm run dev`, `npm run build` (typecheck, then `dist/`), `npm test`
- `npx vite-node tests/tune.ts`: balance table. Run it after changing any machine, contract
  or traffic number, and raise the contract's `rev`.
- On the dev server `window.autoflow` exposes the game for browser scripts. It is not in the
  production build.
