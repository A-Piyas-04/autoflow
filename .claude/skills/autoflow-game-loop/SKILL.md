---
name: autoflow-game-loop
description: Implement or change AUTOFLOW's fixed-tick game loop, scene switching, input intents or frame timing. Use when touching src/core/ or when movement, tick rate, interpolation or pause/resume behaviour is involved.
---
# AUTOFLOW game loop

## Shape
- requestAnimationFrame drives `frame(now)`.
- Accumulator: `acc += clamp(now - last, 0, 100)`. While `acc >= tickMs`, run
  `update(state)` and `acc -= tickMs`. Then `render(ctx, state, acc / tickMs)`.
- `tickMs` is owned by the scene (50 ms in the flow). Changing it must not drop or double a
  tick: carry the remaining accumulator across unchanged.
- Max 5 catch-up ticks per frame, then discard the remainder.

## Rules
- `update` is pure with respect to the canvas: no ctx, no DOM, no Date.now(), no
  Math.random() (use `rng.ts`).
- `render(alpha)` reads state and the interpolation alpha and mutates only the view's
  Three objects. The simulation never imports `three` and never touches the DOM.
- Player input applies immediately to state, outside the tick.
- Scenes implement `{ tickMs, pickY, enter(), exit(), update(), render(alpha), onInput(intent) }`.
  The DOM heads-up display (`ui/flowhud.ts`) reads the scene's `run` and calls its action
  methods (`play`, `stop`, `openLevel`...); the scene never touches the DOM.
- Pointer intents carry **world coordinates** on the scene's `pickY` plane, not pixels;
  `main.ts` raycasts before the intent is emitted.
- Input handlers translate raw events into named intents (`POINTER_*`, `REMOVE`,
  `SELECT_TRAY`, `ACTION`, `RESTART`, `BACK`, `PAUSE`, `MUTE`). Scenes never read raw events.
  Space is `ACTION` (run or stop, continue a card), Enter is `RESTART` (continue), Esc is
  `BACK`, P is `PAUSE`.
- The flow scene splits input three ways: `board.ts` takes pointer, remove and tray
  intents while building or running; `keys.ts` maps every other intent to an action by
  phase. A press and release on one node with no wire drawn is a click: it opens that
  node's menu (`run.inspect`).
- **Pause** is `scene.paused`: `update()` returns at once, and `onInput` drops everything
  but `BACK`, `PAUSE` and `MUTE`. `BACK` steps back one layer at a time: node menu, then
  held part, then pause; on a paused game it resumes. Opening a level, the map or the
  title unpauses.
- On `visibilitychange` to hidden: stop ticking, zero the accumulator, and pause the
  scene, so the player returns to the pause menu, not to a run that went on without them.

## Checklist
- [ ] Backgrounding the tab for a minute does not fast-forward the simulation.
- [ ] Motion is smooth at every wave's tick rate.
- [ ] No setTimeout or setInterval anywhere in gameplay code.
- [ ] Paused: the run, the result count-up and the stars all hold still; Esc resumes.
