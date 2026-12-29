# AUTOFLOW 2.0

Small businesses are drowning in messages. You build them the machines that answer: place
machines on a workshop floor, wire them together, test them for free, then open the doors
and keep the system running through the rush.

A single-player browser game in TypeScript and Three.js. No server, no account, no
telemetry. Models, textures, music and effects are made in code. The narrator is recorded with
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), an open-source voice (Apache 2.0);
`scripts/voice.py` makes the recordings.

## Run, test, build

Node 20 or newer.

```bash
npm ci
npm run dev        # dev server, prints a localhost URL
npm test           # Vitest, a few seconds, no browser needed
npm run build      # typecheck, then a static site in dist/
npm run preview    # serve dist/ locally
npx vite-node tests/tune.ts   # balance table: every reference solution on every contract
```

## Deploy to Vercel

Import the repository; `vercel.json` already sets everything (`npm ci`, `npm run build`,
`dist`, one-year caching for hashed assets, revalidation for the page). There are no
environment variables, functions or rewrites. Any static host works the same way.

Saves belong to one web address: a preview deployment does not see the progress made on
the production address. Move it with a backup file.

## Playing

- Seven levels for two clients, each with several workable designs and three medals. The first
  two teach the game one step at a time.
- Free play, after level 3, with every machine, no budget, and traffic you control.
- Tests are free. A failed shift costs nothing and keeps your floor.

| Input | Action |
|---|---|
| Drag a card onto the floor, or click it and then a tile | Place a machine |
| Drag from an exit to a machine, or click one and then the other | Connect |
| Drag empty floor, scroll | Look around, zoom |
| Two fingers | Move and zoom on touch |
| `1`-`9` | Pick a machine from the shelf |
| Arrow keys, `Enter` | Move the tile cursor; place, choose or connect |
| `C` | Start a wire from the chosen machine; again for its next exit |
| `Space` | Open the shift, pause, resume |
| `T` | Run the test batch |
| `R`, `Delete` | Rotate, remove |
| `Ctrl`/`Cmd` `Z`, with `Shift` | Undo, redo |
| `F`, `+`, `-` | Show the whole floor, zoom |
| Menu button, `P` | Pause menu: resume, start over, levels, main menu, settings |
| `M`, `Esc` | Sound on or off; let go or go back |

The Details panel (from level 3) lists every machine and can connect them from a list, so nothing needs a
pointer.

## Saving

Progress is saved in this browser's `localStorage`, shortly after every change, every 12
seconds during a shift, and when the tab is hidden. A shift comes back paused where it was.

- Clearing the browser's site data deletes the save. Private windows forget it on closing.
- **Settings, Save & backup** exports everything to a `.autoflow.json` file and restores it,
  after showing what is inside. That is also how to move to another device.
- If two tabs are open, the older one stops saving and asks which game to keep.
- A save from the first AUTOFLOW is converted automatically and its original text is kept.


## Layout

```
src/
  core/         the simulation: graph, fixed-tick engine, traffic, grading (pure, no DOM, no three)
  content/      tables: machines, contracts, messages, sandbox, technology
  game/         one floor (play.ts), the whole game (game.ts), rewards, lessons, what is shown when
  persistence/  schema and validation, migration, autosave, backup files
  render/       Three.js: stage, machines, cables, messages, workshop
  audio/        Web Audio mixer, effects, one looping tune in four layers, the narrator
  ui/           DOM interface, keyboard, pointer and touch input
  art/          the palette, the only source of colour
tests/          Vitest suites, reference solutions, balance table
```

`docs/DESIGN.md` says what the game is, `CLAUDE.md` holds the working rules. The Blender
scripts and model in `blender/` belong to the first game and are not used by this one.
