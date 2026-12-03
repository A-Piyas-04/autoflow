# AUTOFLOW

**Wire it up. Keep it flowing.**

An endless browser arcade game about building automations. Messages arrive on the left,
ride belts through the machines you drop on the grid, and have to leave on the right
carrying the right processing stamps in the right order. You build and repair the line
*while it runs*. Three mistakes and the run is over.

Rendered in real 3D with Three.js over a DOM heads-up display, in a glossy "toy plastic"
style: moulded candy-coloured machines on a tabletop board under studio lighting.

**Zero asset files.** Every mesh is built from parametric geometry at runtime, every
texture is painted onto a canvas in code, every sound is synthesised with the Web Audio
API. The repo contains no image, model, font or audio file.

## Run it

```bash
npm install
npm run dev        # dev server, prints a localhost URL
```

## Build it

```bash
npm run build      # typechecks, then emits ./dist
npm run preview    # serves ./dist
```

`dist/` is a static folder. It works from a web host or opened directly from disk
(`file://`), and weighs about 160 KB gzipped — roughly 140 KB of that is Three.js.
WebGL is required; if the browser cannot open a 3D canvas the page says so plainly.

## Test it

```bash
npm test           # Vitest, logic only, runs in about a second
```

The suite covers routing, gate splits, blocking, stamp validation for every parcel kind,
spam handling, scoring and strikes, the wave curve, every glitch fault and its fix, the
save file (including a `localStorage` that throws on every call), determinism under a
fixed seed, the scene/HUD contract for all three modes, the difficulty curve, and a
headless pass that builds and animates every 3D scene graph without a GPU.

## The three modes

| Mode | What you do |
|------|-------------|
| **THE LINE** | Place, rotate and route machines so each kind of message collects its own chain of stamps. |
| **FRONT DESK** | Triage an inbox against draining patience bars, and automate the card types you can. |
| **PATCH SHOP** | Read a complaint in plain words, inspect a broken five-machine line, accuse the culprit. |

Best scores per mode are the only progression; they are carved on the buildings in the hub
and unlock purely cosmetic detail at 100 / 300 / 600 / 1000 / 2000 points.

## Controls

| Input | Action |
|-------|--------|
| Click a tray slot, or `1`–`9` | select a machine |
| Click a cell | place the selected machine (belts can be dropped over, machines cannot) |
| Drag with the belt selected | paint a run of belts, auto-facing along the drag |
| `R` / two-finger tap | rotate the machine under the cursor |
| `C` | cycle a Gate's lamp colour |
| Right-click / `X` / long-press | remove the machine under the cursor (refunded to the tray) |
| `W` | arm the wrench in Patch Shop, then click the machine you accuse |
| Click a glitched machine twice | fix it (a `BACKLOG` wants three taps, or one parcel through any Clock) |
| `Space` | start a run, or restart after a run ends |
| `Esc` | back to the hub |
| `M` | mute |

Leaving the tab pauses the game; coming back resumes it with a 3-2-1 count-in.

## Layout

```
src/
  core/     fixed-tick loop, input intents, scene + view contracts, seeded rng, audio, save
  art/      palette (the one source of colour) and the canvas helpers textures are painted with
  scenes/   pure simulation: hub, line (mode A), frontdesk (mode B), patchshop (mode C)
  three/    the renderer: stage and lighting, geometry/material caches, machine models,
            procedural textures, one view per mode
  ui/       DOM heads-up display, title menu, glossary
  data/     parcel kinds, glossary copy
tests/      Vitest suites, a headless run harness, and a GPU-free scene-graph pass
```

Simulation never imports `three` and never touches the DOM; views only read the
simulation; the HUD only reads the model a scene fills in. That split is what lets the
whole game be tested without a browser.

`docs/AUTOFLOW_BUILD_SPEC.md` is the design source of truth for *behaviour*; its
technology section (zero dependencies, Canvas2D, 120 KB) was deliberately superseded by
the move to 3D. `CLAUDE.md` and `.claude/skills/` hold the current working rules.

## Accessibility

- Colour never carries meaning alone: every parcel kind pairs its colour with a glyph, and
  a colour-blind palette toggle swaps hues only (it reloads the page to re-mould the
  materials).
- `prefers-reduced-motion` and the in-game motion toggle drop screen shake, particles and
  glitch flicker while keeping every state change readable.
- Playable down to 360 px wide with touch only; the camera pulls back on narrow screens,
  the HUD reflows, and touch targets stay at or above 44 px.
