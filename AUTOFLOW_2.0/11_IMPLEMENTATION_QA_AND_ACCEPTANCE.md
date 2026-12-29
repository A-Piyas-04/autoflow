# Implementation sequence and release verification

## Dependency order
1. Audit existing code and 32 documented tests; run baseline and record actual result. Branch and preserve source/legacy saves. Identify reusable graph, assets and audio.
2. Implement graph commands, deterministic scheduler, queues, action ledger, grading, traffic and core machine types. Unit tests first.
3. Build Morning Rush vertical slice with two valid solutions, simulation controls, trace and basic scoring. Validate play loop before expanding content.
4. Replace visual scene and all UI using documents 06–07; add audio and accessibility. Integrate from beginning of slice, not a final cosmetic pass.
5. Implement full persistence, backup/import/migrations; test checkpoint and rewards before adding campaign economy.
6. Implement remaining seven-mission campaign content (Morning Rush is one of seven), hub, progression, sandbox, ending, replay and saved blueprints.
7. Polish, balance, performance profile, production build, browser tests and deployment guide. Remove obsolete menus, stars, dead controls and stale documentation only after migration/parity.

## Automated test matrix
- Graph: invalid ports, self-edge, duplicate edge, fanout, cycles, move/undo/redo, budget/refunds.
- Scheduler: deterministic seed across 1/2/4×, pause and step, bounded queues, backpressure, fairness, drain, hidden tab.
- Actions: valid/invalid emails, spam suppression, support routing, follow-up correlation, duplicate events and exactly-once effects, transient retry and exhausted retry, no false success.
- Missions: at least two distinct topology/strategy solutions for each post-tutorial mission where feasible; negative case per objective; each required channel has actionable positive fixture; client-specific texts. Test alternate seed held-out scenarios. No solution topology matching.
- Economy: thresholds, no first-run penalty, optional idle capacity, one-time rewards, replay, sandbox isolation, no soft lock.
- Persistence: all cases in 09. UI: keyboard/touch, focus, reduced motion, dialogs, resize, no hover-only controls. Audio: autoplay, mute, layer lifecycle. Render: dispose, context loss recovery, sustained traffic.

## Playtest protocol
Recruit 3–5 developers and 3–5 nontechnical players if available. Observe without coaching first placement, first connection, first successful run, first bottleneck diagnosis, recovery, voluntary optimization and return intent. Ask whether they would play absent educational value. Record completion time, hint use, unsuccessful attempts, idle waiting, control confusion and subjective enjoyment (1–5). Targets, not measured claims: most players complete tutorial unassisted within 3 min; identify bottleneck from UI; at least half choose optional optimization; no recurring severe usability issue. If not met, iterate core loop before more content. Compare prior build if available. Do not fabricate tests or survey results.

## Definition of done
All primary screens real and integrated, seven missions playable, sandbox free build, coherent art and audio, full local save/import, no external runtime service, no placeholder actions, deterministic outcomes, production build succeeds, critical regressions fixed. Manual checks at target viewport sizes and actual mobile device when available. Report commands, pass/fail counts, screenshots, performance measurements, untested environments and explicit deferred scope. Provide change summary and migration instructions. Never state deployed unless actually deployed with authorization.
