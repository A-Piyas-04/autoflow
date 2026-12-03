---
name: autoflow-machine
description: Add or modify an AUTOFLOW machine (belt, agent, cabinet, gate, library, clock, desk, dispatcher, bin) - its behaviour row, routing, stamping and draw function. Use whenever a new machine, stamp, fault or routing rule is requested.
---
# Adding an AUTOFLOW machine

A machine is a **data row plus a draw function**. Never a new switch branch.

## Steps
1. Add a row to the table in `src/scenes/line/machines.ts`:
   `{ id, label, term, holdTicks, stamp, outputs, accepts, trayDefault, glitchable }`.
2. Implement behaviour as a small pure function on that row if it needs more than
   hold-and-stamp (Gate: colour split. Bin: destroy. Dispatcher: resolve).
3. Add `drawXxx(ctx, x, y, size, state)` to `src/art/machines.ts`. Palette tokens only,
   about 40 lines, states limited to idle / holding / glitched.
4. Register the tray glyph and the first-encounter tooltip (max 9 words) in `src/data/terms.ts`.
5. Add the machine to the wave table if it unlocks mid-run.
6. Add tests: routing through it, stamping, blocking while occupied, and its glitch fault
   plus fix.

## Invariants
- One cell, one machine. Input from any side, output to the facing side (Gate excepted).
- An occupied machine blocks; a blocked parcel waits and is never destroyed or duplicated.
- Stamps are applied in order; an out-of-order or extra stamp is a strike, not a silent fail.
- Rotation changes only the output facing, never behaviour.
- Removing a machine refunds it to the tray.
