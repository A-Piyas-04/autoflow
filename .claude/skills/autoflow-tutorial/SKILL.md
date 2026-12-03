---
name: autoflow-tutorial
description: Add, reorder or reword a step in AUTOFLOW's guided first run. Use whenever onboarding, teaching a mechanic, the coach card or first-run routing is involved.
---

# Changing the tutorial

The guided run is `src/scenes/line/tutorial.ts`: a table of steps, nothing else. It is
THE LINE with scoring suspended — the same scene class, the same view, the same board.
`LineScene` is constructed with `'tutorial'` as its mode and routes to a real run when
the last step closes.

## The rules it was designed under

1. **The player acts before they read.** Step one is a drag, not a paragraph.
2. **One idea per step**, and the card is at most three sentences.
3. **Teach by consequence.** Step two deliberately sends an unfinished parcel to the dock
   so the player sees what "unfinished" means. It costs nothing: strikes are zeroed while
   teaching, but the buzz, the shake and the red flash all still play.
4. **Point at the thing.** Every step names a board cell (`focus`) that gets a green ring
   and arrow, and may name a tray button (`want`) that pulses.
5. **Nothing arrives while they build.** A step with `flow: false` clears the line when it
   opens, so a parcel can never be sitting on the cell they were told to click.
6. **A finished step holds for a beat** with its tick mark up before the next one opens.

## Adding a step

One row in `STEPS`:

```ts
{
  id: 'gate', cue: 'BUILD', title: 'SORT THE TRAFFIC',
  body: 'One sentence saying what to do, one saying why it matters.',
  flow: false, manual: false,
  focus: midPath,                      // cell to ring, or () => -1
  want: () => 'gate',                  // tray button to pulse, optional
  prepare: (run, t) => { ... },        // grant parts, set the wave, plant a fault
  done: (run) => pathHas(run.grid, 'gate'),
}
```

- `manual: true` means the board cannot prove it; the card grows a GOT IT button.
- `prepare` runs on the frame the step opens, before `done` is first tested — so a step
  may plant the very fault it then asks the player to clear.
- `t.mark` is scratch space for a step that needs to remember a number (the score when it
  opened, say) to compare against later.

## After any change

`npx vitest run tests/tutorial.test.ts` plays the whole thing as a new player would:
drags the belt, closes the manual cards, places each machine, taps out the fault, and
asserts it ends in a real run with `save.seen.tutorial` set. Add your step to that walk.
