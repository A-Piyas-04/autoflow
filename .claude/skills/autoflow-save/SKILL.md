---
name: autoflow-save
description: Read, write, validate or migrate AUTOFLOW's localStorage save (solved levels, options). Use whenever persistence, settings or progression is touched.
---
# AUTOFLOW save

Single key: `autoflow.save.v2`. Shape in `src/core/storage.ts`:
`{ v: 2, done: string[], stars: Record<string, number>, options }`.
`done` holds the ids of solved levels (rows of `src/scenes/flow/levels.ts`); a level is
open when the one before it is solved. `stars` holds each solved level's best rating,
an integer 1 to 3; `award()` only ever raises it, and New game (`resetProgress()`) clears
it with `done`. Options: `sound`, `reducedMotion`, `cbPalette`, `hints` (guide tips) and
the volumes `volume`, `sfx`, `ambience`, each 0 to 1.

## Rules
- Every storage call is wrapped in try/catch. On any failure, fall back to an in-memory
  save and continue silently. The game must be fully playable with localStorage throwing
  on every call - there is a test for this.
- Validate field by field after parsing. Any missing or wrong-typed field takes the
  default. Never trust stored data: volumes are clamped to 0..1, and `stars` keeps only
  integer ratings 1 to 3, at most 64 entries.
- All loads route through `migrate(raw)`. A v1 save (the old arcade game) keeps its options
  and loses everything else.
- Write when a level is solved, on toggle change, when a slider is let go (its `change`
  event, never `input`), on quit and on `visibilitychange`. Never per frame.
- Renaming a level id loses that level's progress: do not rename shipped ids.
