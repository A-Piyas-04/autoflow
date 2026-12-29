---
name: autoflow-art-tokens
description: Model, light or restyle any AUTOFLOW visual - machines, cables, messages, the workshop, icons, HUD. Use whenever colour, shape, material, camera, lighting, motion or visual feedback is involved.
---
# AUTOFLOW art direction

A **miniature workshop under soft light**: matte painted machines on plinths, warm charcoal
surroundings, a few dusty accents that carry meaning. About 80% neutral, 15% accent, 5%
signal. Never neon, glass, gradients, chrome or glow.

## Non-negotiable
- Every colour comes from `src/art/palette.ts`. 3D uses `P.token`, CSS uses `var(--token)`.
  `index.html` repeats three values for the boot screen; nothing else may.
- Colour never carries meaning alone: exits are named, medals differ in notches, states use a
  shape or a word. The colour-blind setting swaps only the signal colours.
- Machines are built with `render/shape.ts` (rounded blocks, turned profiles) and merged per
  finish. Keep each under 12,000 triangles; `tests/render.test.ts` checks.
- A machine's movement is a pure function of its pose (`render/machines/pose.ts`): working,
  waiting, just finished, just failed. It must look like the job it does.
- Port side, tile and cable positions come from `core/layout.ts` and `core/route.ts`.

## Camera and light
- One orthographic camera (`render/stage.ts`), 35 degrees down, 45 degrees round. It centres
  on the part of the window the panels leave free (`App.free()`).
- One warm key light with soft shadows, a sky/ground fill and a faint environment map. The
  environment map must be rebuilt after a lost graphics context (`Stage.reflections`).

## Interface
- The floor stands on a wooden desk and fills the window. Interface pieces sit in the corners;
  keep the middle clear.
- One amber `.btn.go` per view: the next thing to do. Other buttons are `.chunky` with a solid
  lower edge that presses down. Speech and goals are on `--paper`, titles use `--display`.
- Prefer an icon, a picture or a count to a sentence.
- Flat `--surface` panels, `--raised` controls, `--accent` for the one primary action,
  `--error` only for destructive or failed things. Radius 16 / 12 / 9.
- Body 14-15 px, nothing under 12 px. Numbers that change use tabular figures.
- Touch targets are 44 px under 900 px wide. Check 360, 390, 768, 1366, 1440 and 1920.
- Movement 80-280 ms, and `[data-motion="reduced"]` turns it off.
