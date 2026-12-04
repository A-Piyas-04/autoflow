---
name: autoflow-art-tokens
description: Model, light or restyle any AUTOFLOW visual - nodes, wires, messages, hologram icons, the canvas, HUD. Use whenever colour, shape, material, camera, lighting, motion or visual feedback is involved.
---
# AUTOFLOW art direction

The look is **an automation engineer's console at night**: a deep navy workflow canvas
with a glowing grid, dark glass nodes on neon underglow, light pulses running along the
wires, hologram app icons floating over the nodes. Futuristic and precise. Never a toy
town, a factory or a garden: the owner rejected all three.

## Non-negotiable
- Every colour comes from `src/art/palette.ts`, through `col()` for 3D or the injected
  `--token` CSS variables for the HUD. No hex literal outside the palette.
- Each neon hue means one thing: a channel (Gmail red, WhatsApp green, Telegram cyan,
  web form violet), a node family, or an exit (yes/lead green, no red, support blue, spam grey).
- Colour never carries meaning alone: every exit is also labelled in words on the node.
- Icons are Blender models (`blender/build_assets.py` → `public/models/autoflow.glb`),
  named `icon_<appId>`. Everything else is parametric (`three/geom.ts`) or painted
  (`three/textures.ts`). Textures are painted once and cached.
- Glow is faked with unlit `MeshBasicMaterial` and additive sprites: no post-processing.
- Geometry and materials are cached by key and never built inside `sync()`. Wire tubes are
  built when a wire is made, never per frame.

## Readability
- The player must always be able to answer "what just happened?": every node prints what
  it did above itself, and the feed says what happened to each customer in plain words.
- Board positions come from `scenes/flow/layout.ts`; the view and the simulation share it.
- The camera shot lives in `three/shots.ts`; the right of the screen belongs to the tools
  and the run log.

## Title screen (`three/homeview.ts`, `ui/home.ts`)
The one loud place in the game, on purpose: the owner asked for a real game title screen,
cyberpunk, 3D, animated, with hover effects and sound.
- 3D: the title in machined chrome letters with neon inlays (`logo3d.ts`, the glyphs are
  stroke tables), the automation core (`engine3d.ts`), the app icons streaming messages
  into it and out to actions (`streams3d.ts`), and the city and neon floor (`city3d.ts`).
- Every motion is a function of `Front.tick` (`scenes/flow/front.ts`): the boot sequence,
  glitch bursts and orbits replay identically. Hovering a menu item raises `Front.energy`
  and the machine spins up; Start flies the core into the camera, then the level opens.
- The core is restrained, not a neon sign: the owner found full-strength additive glow
  painful. Keep its additive layers faint (rings, beam, glows under ~0.35 opacity), cool
  sky and muted violet, and let the app colours carry the only saturated hue.
- Smooth and real over busy: a glass orb with a cut gem, steel rings, rounded pillars.
  Streams plug into their own port on the orb, stacked in the apps' order, so no two wires
  cross; two messages per stream at most. No scanline overlay on the title screen.
- DOM: chamfered menu blades with a light sweep and a one-shot RGB jitter on the word
  (no sliced copies sliding up and down: the owner disliked that), typed tagline,
  scanlines, boot log. All of it turns off under reduced motion (`.calm` and the media
  query); the 3D settles into a still frame.
- Sound: hover tick, select, warp on launch, and a low hum while the title is up.

## HUD (`src/ui/**`)
Inside a level the board is the one bold, glowing thing. The DOM around it is a plain instrument panel,
written to avoid the usual generated-UI tells (`docs/frontend_anti_patterns.md`):
- Solid panels docked to the screen edges, separated by 1px `--edge` hairlines. No glass,
  blur, glow, shadows, gradients, background blobs or floating rounded cards. Radius 2px
  on buttons, none on panels.
- Lists are rows divided by hairlines, never a card per item, never nested cards. No
  pills, badges, tags or icon tiles; an app is shown by a 10px colour square and its name.
- Type: DIN (`FONT`) in sentence case. No all-caps labels, eyebrows or tracked-out text.
  `MONO` only for real data (key numbers, text a node printed).
- One action colour: amber marks what to press or what is picked. Green and red mean
  right and wrong only. No accent side borders.
- Copy is plain and specific: buttons say what happens ("Run", "Next request"), no arrows
  or chevrons on buttons, no middle-dot strings, no em dashes, no marketing lines.
- Brief, result and request list dock on the left as sheets so the board stays visible.
- Motion only answers the player or shows the workflow running. No idle pulsing, no
  entrance animations.

## Motion
- Motion shows flow and state: wire pulses show direction, chips travel, nodes flash when
  they work and flicker red when they fail.
- Under `prefers-reduced-motion` or the toggle: drop flashes, bobbing and flicker; keep
  messages moving and keep every state visible without motion.
