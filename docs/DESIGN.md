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

## Rules the simulation keeps
50 ms ticks, plain JSON state, a seeded generator. The same floor and seed give the same
shift at any speed, across pauses, and after a reload. Nothing vanishes silently: a message
ends at an action, at an exit nobody wired, or in the trace as lost, with a cause.

## Tone
Plain, short, dry. Patch says one thing at a time and never the answer; hints come in three
steps and only when asked.

## Not built
Delay, cache, batch and aggregator machines, a crisis mode, a contract editor and offline
installation. The specification lists them as optional or later.
