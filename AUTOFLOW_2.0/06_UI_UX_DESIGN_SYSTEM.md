# UI/UX | Mandatory complete redesign

## Art direction applied to interface
Soft Industrial Isometric 3D / tactile miniature factory. Calm, editorial, functional. Avoid SaaS tables as primary interaction, giant headings, glassmorphism everywhere, neon grids, excessive pills, rainbow brand coloring, glowing borders and tiny labels. The world is the hero. Low contrast between adjacent background surfaces is desirable; text and controls must remain accessible (normal text aim 4.5:1, large text and essential UI 3:1). Do not confuse muted colors with unreadability.

## Design tokens
| Token | Hex | Use |
|---|---|---|
| canvas | #171C1E | deep warm charcoal |
| surface | #222A2B | panels |
| raised | #303938 | selected surface |
| border | #414B48 | subtle separation |
| text | #E2E5DF | primary labels |
| secondary | #B1BCB5 | supporting labels |
| accent | #80AFA3 | muted teal selection |
| metal | #949F98 | machine body accents |
| amber | #D1AA72 | warning |
| error | #D59790 | failure |
| success | #9DB995 | success |

Use ~80% neutral surfaces, ~15% desaturated accent/material, ~5% semantic highlight. No pure white panels, rainbow source app colors or persistent bloom. Use icon + label + shape for state. Neon only a brief data pulse or energized port. Validate contrast for actual combinations. Typography: locally bundled licensed Inter or system sans; optional restrained display face for title only. 14–16px body, 12px minimum secondary on desktop, 16px mobile body, 20–24px panel title, 32–48px title screen. Tabular numerals for metrics. Spacing 4/8/12/16/24/32; panel radius 12–16; control radius 8–10; one subtle shadow layer. Minimum touch target 44×44 CSS px. Keep consistent focus outline and disabled reason.

## Desktop gameplay layout (1440×900 reference)
```text
┌ Contract / objective       Budget  Health      Pause  1×  Step  Menu ┐
│ compact objective strip / upcoming event                              │
│                                                        ┌──────────────┤
│               LARGE ISOMETRIC WORKSPACE                │ Operations   │
│     readable machines / cables / packets               │ Queue / Trace│
│     contextual selection + floating tool anchor        │ collapsible  │
│                                                        └──────────────┤
│ Patch hint (dismissible)           Zoom / Frame / Undo / Redo         │
├ Sources | Processing | Routing | Actions | Reliability | Inventory ─┤
│ machine cards with icon, name, cost, availability and short role     │
└───────────────────────────────────────────────────────────────────────┘
```
Top HUD 56–72px; objectives one line with expand; right rail 300–340px, collapsible; bottom tray 100–132px; workspace uses remaining height and at least ~60% viewport area on typical desktop. Avoid fixed pixel world sizes. Show 3–4 core metrics (budget, throughput, queue, objective) not all metrics at once. Right panel defaults to Operations, switches to selected machine or Trace; no overlapping independent sidebars. Keep selection visible when panels resize. Machine labels screen-space stable, avoid dense repeated labels when zoomed out.

## Mobile/tablet
Landscape preferred but portrait fully usable. Top compact contract + run/pause + menu, board fills available area; bottom tray horizontal scroll with categories. Operations/inspector as snap-height bottom sheet (collapsed, half, full); only one sheet at a time, never hide selected machine without pan adjustment. Use safe-area insets, dynamic viewport units, no page scroll behind game. Touch placement and tap-to-wire, explicit cancel, no mandatory precision drag. At 360×800 ensure visible core controls; test 390×844, 768×1024, 1366×768, 1920×1080. Offer rotate suggestion without blocking. Avoid hover-dependent explanations.

## Screen-by-screen
**Loading:** small animated machine emblem, actual asset progress if measurable, retry/fallback if WebGL unavailable. **Title:** cinematic workshop diorama, title left, primary Continue/Start, secondary New Game, Settings, Backup; not a landing-page hero with marketing cards. **Hub:** workshop with visual milestones, contract board, sandbox and blueprints. **Contract selection:** two client groups, short summaries, visible locked reasons, resume badge. **Briefing:** compact client portrait, measurable objective, budget, event forecast; skip/start action. **Build:** persistent tools, selected part ghost, directional ports, categorized tray; selected configuration in right rail. **Run:** top controls stable, event banner with icon and countdown, visible queue growth and throughput, no repeated blocking popups. **Incident:** highlight affected machine and show causal reason; open trace on demand. **Results:** one clear success/failure headline, before/after impact, medal criteria, performance chart, Retry/Optimize/Continue. Failure retains layout. **Sandbox:** generator controls and save workspace. **Settings:** tabs Audio, Display, Controls, Accessibility, Save & Backup. **Pause:** resume, restart test, hub, settings; confirmation for destructive reset. **Backup:** last save/export date, Export Backup, Import Backup, preview/confirm, clear data separately. **Ending:** brief skippable workshop celebration and recap.

## Component behavior
Buttons have default/hover/pressed/focus/disabled/loading states, no layout shifts. Primary actions teal, destructive muted red with text confirmation. Cards use restrained elevation; avoid borders on every element. Tooltip 400ms delay, also focus/tap. Tabs accessible and stable. Modal focus trap, Escape, restore focus. Toasts concise, success nonblocking, persistent actionable save errors. Screen reader announces important changes only, not every packet. Empty/loading/error states for each panel. UI updates batched at 5–10Hz for metrics; simulation not tied to React/DOM renders. Use semantic DOM overlay, keyboard navigation, labels and accessible machine list.

## Motion specifications
Hover 120–160ms; button press 80ms; panel 180–240ms ease-out; modal 200ms opacity/scale 0.98→1; screen transition 250–400ms crossfade; camera damped 200–350ms; no forced long fly-through. Animate transform/opacity primarily, avoid expensive blur. Reduced motion removes camera flights, shake, parallax, large scale movements; preserve state via immediate highlights. Motion must never block placement or input. Use consistent easing, interruptible animations.

## UI acceptance
No clipped labels, horizontal page overflow, unreadable tiny text, empty dominant canvas, overlapping panels or decorative nonfunctional controls. Verify every screen and all interaction states with screenshots at target sizes. Compare with old UI using actual play sessions, not just aesthetic mockups. User should identify objective, budget and Run within five seconds; find error cause within two interactions from alert. Keep large workspace and calm palette throughout. This document is UI-only; physical models follow 07.
