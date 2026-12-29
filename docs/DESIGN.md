# AUTOFLOW 2.0: design

The full specification is `AUTOFLOW_2.0/`. This page is the short version of what was
built, for anyone changing it. `AUTOFLOW_BUILD_SPEC.md` describes the first game and is
kept as history only.

## The game in one paragraph
You run a small automation workshop. A client's day goes wrong in front of you, you get a
budget and a goal, you build a machine line on an isometric floor, test it for free, then
open the shift. Real customers arrive in waves. Lines form, services fail, and you watch,
pause and change the floor until the shop runs by itself.

## The loop
incident (watch it fail) → brief → build → free test → shift → report → improve or move on.
A failed shift costs nothing and keeps the floor. Rewards are paid once per contract and
once per medal.

## What makes it a decision
- **Capacity.** Each machine has a service time, workers and a finite line. Full machines
  block the ones before them.
- **One exit, many wires** copies the message. A Load Balancer shares instead.
- **Speed against cost.** Medals weigh the slowest answers (95th percentile), equipment plus
  running cost, and answers given in time. Every contract has at least two designs that pass
  and one that can win gold; `tests/missions.test.ts` checks this.
- **Rules, AI or people.** The filter is fast and literal, the AI Sorter is slow and says when
  it is unsure, the Review Desk is always right and very slow.
- **Failure has kinds.** A refused call is worth retrying, a missing address is not.

## Contracts
| # | Client | Teaches |
|---|---|---|
| 1 | Crumb & Co. | Trigger to action, and capacity in a rush |
| 2 | Crumb & Co. | Finding an address, handling "no" |
| 3 | Crumb & Co. | Three channels, bottlenecks (The Morning Rush) |
| 4 | Pulse Gym | Telling spam from customers without losing real ones |
| 5 | Pulse Gym | Urgent work first |
| 6 | Pulse Gym | Rate limits, retries, remembering who was asked |
| 7 | Pulse Gym | Duplicate copies and duplicate deliveries |

## One thing at a time
The screen is a game table, not a dashboard. The floor fills it; the rest sits in corners:
menu and goals top left, the day top middle, coins top right, Patch bottom left, the shelf
bottom middle, one big button bottom right.

- Levels 1 and 2 are lessons (`content/lessons.ts`): one short instruction, a hand that shows
  the move, and only the machines that step needs.
- Controls join later (`game/reveal.ts`): undo, test and speed on level 2, view and details on
  level 3, single steps on level 5. The shop opens after level 1, free play and blueprints
  after level 3.
- Goals are icons with live counts (`game/goals.ts`), so nobody has to remember the brief.
- Choosing a machine opens a small menu beside it. Longer explanations are behind "Why?",
  "Numbers", "In real life" or the details panel, never in the way.
- The big Menu button, `P` or `Esc` pauses: resume, start over, levels, main menu, settings.

Where this differs from the panel layout in `AUTOFLOW_2.0/`, this page wins.

## Music
One slow tune (`audio/tune.ts`) in four layers. The layers are made once after the first
click, start together and loop without a gap; a busy shift only fades layers in. Nothing is
scheduled while playing, so a slow frame cannot interrupt it.

## Narrator
A voice tells the story of each level, a few lesson steps, the first rush, how a day ended, and
the ending: about twenty lines, a few seconds each (`game/narration.ts` decides when). It never
reads the screen aloud, and nothing is said only by voice that the player must know. A newer
line replaces an older one, and the music steps back meanwhile. The volume is in Settings.

## Rules the simulation keeps
50 ms ticks, plain JSON state, a seeded generator. The same floor and seed give the same
shift at any speed, across pauses, and after a reload. Nothing vanishes silently: a message
ends at an action, at an exit nobody wired, or in the trace as lost, with a cause.

## Tone
Plain, short, dry. If it needs a paragraph, it needs a picture or a number instead. Patch says one thing at a time and never the answer; hints come in three
steps and only when asked.

## Not built
Delay, cache, batch and aggregator machines, a crisis mode, a contract editor and offline
installation. The specification lists them as optional or later.
