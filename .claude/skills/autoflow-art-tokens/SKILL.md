---
name: autoflow-art-tokens
description: Draw or restyle any AUTOFLOW visual - machines, parcels, chips, panels, town buildings, particles, UI. Use whenever colour, shape, spacing, motion or visual feedback is involved.
---
# AUTOFLOW art tokens

## Non-negotiable
- Every colour comes from `src/art/palette.ts`. No hex literals outside that file.
- Outlines: `--ink`, 2 logical px. Never pure black.
- Shadow: `rgba(27,36,48,0.22)`, offset 0/3, blur 6. One shadow per object, no stacking.
- Radii: cards 10, chips 6, panels 14. Spacing on an 8 px grid. Cells 96.
- No images, no SVG files, no fonts. Canvas2D paths and gradients only.
- Colour never carries meaning alone - pair every kind with a distinct chip glyph.

## Motion
- Motion communicates state, never decorates. Belt groove scroll speed tracks tick speed;
  that is the primary difficulty signal.
- Stamp pop 160 ms, strike shake 180 ms at 4 px, wave banner 1.2 s.
- Under `prefers-reduced-motion` or the reduced-motion toggle: drop shake, particles and
  flicker; keep belts and state changes. No information may live in motion alone.

## Checklist
- [ ] Readable from across the room.
- [ ] No more than ~14 moving objects on screen.
- [ ] Colour-blind palette toggle changes hues only, not layout or glyphs.
