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
- No asset files. Geometry is parametric (`three/geom.ts`), textures are painted to a
  canvas at runtime (`three/label.ts`), sound is synthesised.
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
