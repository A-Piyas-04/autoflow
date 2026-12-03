---
name: autoflow-game-loop
description: Implement or change AUTOFLOW's fixed-tick game loop, scene switching, input intents or frame timing. Use when touching src/core/ or when movement, tick rate, interpolation or pause/resume behaviour is involved.
---
# AUTOFLOW game loop

## Shape
- requestAnimationFrame drives `frame(now)`.
- Accumulator: `acc += clamp(now - last, 0, 100)`. While `acc >= tickMs`, run
  `update(state)` and `acc -= tickMs`. Then `render(ctx, state, acc / tickMs)`.
- `tickMs` is owned by the active scene and changes per wave. Changing it must not drop or
  double a tick: carry the remaining accumulator across unchanged.
- Max 5 catch-up ticks per frame, then discard the remainder.

## Rules
- `update` is pure with respect to the canvas: no ctx, no DOM, no Date.now(), no
  Math.random() (use `rng.ts`).
- `render` reads state and the interpolation alpha. It mutates nothing.
- Player input applies immediately to state, outside the tick.
- Scenes implement `{ enter(), exit(), update(state), render(ctx, state, alpha), onInput(intent) }`.
- Input handlers translate raw events into named intents (`PLACE`, `ROTATE`, `REMOVE`,
  `FIX`, `SELECT_TRAY`, `RESTART`, `BACK`). Scenes never read raw events.
- On `visibilitychange` to hidden: stop ticking, zero the accumulator. On return: 3-2-1
  count-in, then resume.

## Checklist
- [ ] Backgrounding the tab for a minute does not fast-forward the simulation.
- [ ] Motion is smooth at every wave's tick rate.
- [ ] No setTimeout or setInterval anywhere in gameplay code.
