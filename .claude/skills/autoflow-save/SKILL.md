---
name: autoflow-save
description: Read, write, validate, migrate, export or import AUTOFLOW's save. Use whenever persistence, settings, progression, backups or blueprints are touched.
---
# AUTOFLOW save

One JSON envelope in `localStorage` under `autoflow.save.v2`, plus `autoflow.save.previous`
(fallback) and `autoflow.save.legacy` (the first game's text, untouched). The key's name is
old; `format: "autoflow-save"` and `schemaVersion` say what is inside.

## Rules
- Nothing is trusted. Everything read from storage or a file goes through the decoders in
  `persistence/schema.ts`, which rebuild the value field by field.
- To change the shape: raise `SCHEMA_VERSION`, add the step to `STEPS` in `migrate.ts`, and
  add an old save to `tests/save.test.ts`. A new optional setting only needs `or(...)`.
- Only `Store` touches storage. Call `game.touch()` after an edit (written after a short
  pause) and `game.saveNow()` at moments that matter. `store.gather` puts the live floor into
  the data just before each write.
- A failed write never stops the game: the status says "Not saved" and exporting still works.
- Never overwrite a newer save from another tab. Status `conflict` stops saving until the
  player chooses.
- Import shows what is inside, asks, writes, and only then replaces the running game.
- Rewards are keyed (`first:<id>`, `silver:<id>`, `gold:<id>`), so nothing is paid twice.
- Reset removes the game's own keys, never `localStorage.clear()`.
