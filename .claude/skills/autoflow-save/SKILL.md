---
name: autoflow-save
description: Read, write, validate or migrate AUTOFLOW's localStorage save (best scores, options, glossary terms). Use whenever persistence, settings or progression is touched.
---
# AUTOFLOW save

Single key: `autoflow.save.v1`. Schema in AUTOFLOW_BUILD_SPEC.md section 10.

## Rules
- Every storage call is wrapped in try/catch. On any failure, fall back to an in-memory
  save and continue silently. The game must be fully playable with localStorage throwing
  on every call - there is a test for this.
- Validate field by field after parsing. Any missing or wrong-typed field takes the
  default. Never trust stored data.
- All loads route through `migrate(raw)`, which exists even though only v1 is handled.
- Write on run end, on toggle change, and on `visibilitychange`. Never per frame.
- Persist only what the schema lists. No run history, no replays, no telemetry.
