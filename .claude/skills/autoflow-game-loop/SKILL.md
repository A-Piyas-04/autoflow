---
name: autoflow-game-loop
description: Implement or change AUTOFLOW's simulation, fixed-tick loop, play session, frame timing or input. Use when touching src/core/, src/game/play.ts or src/main.ts, or when tick rate, interpolation, speed or pause behaviour is involved.
---
# AUTOFLOW loop and simulation

`main.ts` runs one `requestAnimationFrame` loop: `play.advance(dt)` → view `sync(alpha)` →
resolution scaling → render → slow work (interface at 8 Hz, autosave, music mood).
Resolution must change before the render: resizing empties the canvas, and doing it after
shows a black frame.

## Rules
- `Sim.step()` is 50 ms of simulated time and the only thing that changes `SimState`.
  Speed changes how many steps a frame takes, never the size of a step.
- `SimState` is plain JSON with its generator state inside. New fields need a decoder in
  `persistence/schema.ts`, or saved shifts will be refused.
- Order inside a step matters: arrivals, landings, work, exits. A packet on a wire has a
  reserved place in the next line, so lines never overflow.
- The simulation reports through `sim.events`; view, sound and interface react. It never
  reads anything back from them.
- Ground truth (`Msg.intent`) is for the grader and the Review Desk only. Machines work from
  text, sender and label.
- Every way a message can end needs a reason in the trace and a cause in `core/judge.ts`.

## Player edits during a shift
All edits go through `Play.apply`. A harmless edit pauses the shift and applies at once. One
that would remove something with messages in it asks first, then restarts the shift.

## After changing numbers
Run `npx vite-node tests/tune.ts`, then `npm test`: every contract needs two passing designs,
a reachable gold, and its naive builds must still fail. Raise the contract's `rev`.
