---
name: autoflow-save
description: Read, write, validate or migrate AUTOFLOW's localStorage save (solved levels, options). Use whenever persistence, settings or progression is touched.
---
# AUTOFLOW save

Single key: `autoflow.save.v2`. Shape in `src/core/storage.ts`: `{ v: 2, done: string[], options }`.
`done` holds the ids of solved levels (rows of `src/scenes/flow/levels.ts`); a level is
open when the one before it is solved.

## Rules
- Every storage call is wrapped in try/catch. On any failure, fall back to an in-memory
  save and continue silently. The game must be fully playable with localStorage throwing
  on every call - there is a test for this.
- Validate field by field after parsing. Any missing or wrong-typed field takes the
  default. Never trust stored data.
- All loads route through `migrate(raw)`. A v1 save (the old arcade game) keeps its options
  and loses everything else.
- Write when a level is solved, on toggle change, and on `visibilitychange`. Never per frame.
- Renaming a level id loses that level's progress: do not rename shipped ids.
