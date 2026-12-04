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
  scanlines, boot log. The entrance plays once per visit: a redraw the player caused
  (opening Settings, the New game question) sets `.booted` and skips it. All of it turns off under reduced motion (`.calm` and the media
  query); the 3D settles into a still frame.
- Sound: hover tick, select, warp on launch, and a low hum while the title is up.

## HUD (`src/ui/**`)
Inside a level the board is the bold, glowing thing; the DOM around it is a game's
instrument panel, not a web page. The owner rejected the first HUD because it "looks like
a website of instructions". Keep clear of the generated-UI tells in
`docs/frontend_anti_patterns.md` all the same:
- **Machined plates.** Panels, slots, buttons and cards are solid plates with chamfered
  corners. The chamfer is two stacked pseudo-elements clipped to one polygon: `::before`
  is the edge colour at inset 0, `::after` the face at inset 1px, both `z-index: -1`
  under an `isolation: isolate` parent. Never clip the element itself: it would cut off
  its tooltips. No glass, blur, glow, drop shadows or background blobs.
- **3D parts in the HUD.** Tray slots, the brief's new parts, the unlock banner, Patch and
  the result stars are real models, drawn by the props canvas (`three/overlay.ts`, a
  transparent WebGL canvas over the DOM, `pointer-events: none`). The DOM leaves an empty
  well marked `data-prop="tool:<app>"`, `part:<app>`, `guide`, `guide:brief` or
  `star:<k>`; `FlowHud.props()` measures the wells each frame and `three/props3d.ts`
  puts the model there. Nothing is drawn over a front screen or the pause menu.
- **Patch speaks in a speech bubble**: a plate with a tail, its name in amber, one line
  that types itself out with a soft blip. Clicking finishes the line, then tucks it away.
  One line at a time; briefs and tips are never dialogue.
- Lists are rows divided by hairlines, never a card per item. In the log a customer is a
  hexagon chip in their channel's colour with their initial.
- Type: DIN (`FONT`) in sentence case. No all-caps labels, eyebrows or tracked-out text.
  `MONO` only for real data (key numbers, text a node printed, a part's real name).
- One action colour: amber marks what to press, what is picked and what Patch points at
  (the beckon ring, a beckoning slot, the Run button). Green and red mean right and wrong.
- Copy is plain and specific: buttons say what happens ("Run", "Next request", "Fix the
  workflow"), no arrows or chevrons on buttons, no middle-dot strings, no em dashes.
- The brief and the win sit centred over a darkened board, above Patch and the tray; the
  debrief after a failed run docks top-left so the board and the log stay in view. On
  short screens (`max-height: 760px`) the cards tighten instead of scrolling.
- Pause menu and settings: blades like the title's; whatever a blade opens appears beside
  it, never below it, so the menu never moves.
- Motion answers the player: a card arriving, a part lifting when hovered or picked, a
  star landing, a count-up. No idle pulsing on panels.

## Motion
- Motion shows flow and state: wire pulses show direction, chips travel, nodes flash when
  they work and flicker red when they fail.
- Under `prefers-reduced-motion` or the toggle: drop flashes, bobbing and flicker; keep
  messages moving and keep every state visible without motion.
