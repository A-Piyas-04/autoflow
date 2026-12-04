---
name: autoflow-art-tokens
description: Model, light or restyle any AUTOFLOW visual - machines, parcels, the board, town buildings, particles, HUD. Use whenever colour, shape, material, camera, lighting, motion or visual feedback is involved.
---
# AUTOFLOW art direction

The look is **moulded toy plastic under studio light**: chunky rounded forms, saturated
candy hues, glossy clearcoat highlights, soft contact shadows, a warm room behind. Think
a boxed desk toy photographed on a tabletop, not a flat vector diagram.

## Non-negotiable
- Every colour comes from `src/art/palette.ts`, through `col()` for 3D or the injected
  `--token` CSS variables for the HUD. No hex literal outside the palette.
- Machines, fixtures and parcels are Blender models from `blender/build_assets.py`
  (exported to `public/models/autoflow.glb`); set dressing is parametric (`three/geom.ts`).
  Textures are painted to a canvas at runtime (`three/label.ts`), sound is synthesised.
- Every machine is a real object you can name on sight (robot, filing cabinet, bookshelf,
  alarm clock, desk with stamp, paper-plane launcher, bin, mailbox, delivery van).
- Six finishes only: `plastic`, `gloss`, `matte`, `rubber`, `glass`, `metal`.
- Corner radii are generous — nothing in this world has a sharp edge.
- One world unit is one grid cell. Machines model facing `+z`, base at `y = 0`, and stay
  under ~0.9 units tall so parcels on the belt stay visible.
- Geometry and materials are cached by key and never built inside `sync()`.
- Colour never carries meaning alone: every parcel kind pairs its colour with a glyph.

## Lighting and camera
- The stage owns one key light (shadow-casting), one sky fill, one warm rim, a hemisphere
  bounce and a procedural room environment. Do not add lights per object; emissive
  materials are how something "glows".
- Each mode sets a fixed camera in `CAMERAS` in `main.ts`. Cameras do not move during
  play, so billboarded labels can use a fixed tilt instead of tracking.

## Motion
- Motion communicates state, never decorates. Belt scroll speed tracks tick speed; that is
  the primary difficulty signal.
- Machines animate 2-3 states only: idle, working, faulty. Working animation reads from
  across the room (a drawer slides, a dish pulses, a lamp lights).
- Stamp pop 160 ms, strike shake 180 ms, wave banner 1.2 s.
- Under `prefers-reduced-motion` or the toggle: drop shake, particles and flicker; keep
  belts and state changes.

## Checklist
- [ ] Readable from across the room at a glance.
- [ ] Nothing new allocates per frame in `sync()`.
- [ ] `npm test` still builds every scene graph with no NaN transforms.


## Framing and the floor

`LAYOUT.floorY` in `src/art/palette.ts` is the floor. Every table leg, counter front and
prop is positioned from it, so nothing floats and nothing sinks.

Cameras are not hand-placed. Each mode has a `Shot` in `src/three/shots.ts`:

```ts
line: { dir: [0, 0.82, 1], target: [0, 0.1, 0], halfW: 6.0, halfH: 3.5 },
```

`dir` is the direction from the target to the camera, `target` is what sits in the middle
of the screen, and `halfW`/`halfH` are the world half-extents that must stay visible.
`Stage.setShot` solves the distance for the current aspect ratio, so an ultrawide monitor
and a portrait phone both frame the whole set.

**After changing any set's size, run `npx vitest run tests/framing.test.ts`.** It projects
the must-see points of every mode at seven aspect ratios and fails if any leaves the safe
area the heads-up display leaves clear, or if the set shrinks to less than half the frame.

## Two rules that are easy to break

- Anything resting on a surface gets `contactShadow()` from `three/kit.ts`. The real
  shadow from the key light is not enough on a pale table.
- Never assign `material.needsUpdate` inside `sync()`. Cache the last texture and set it
  only when the picture actually changes.
