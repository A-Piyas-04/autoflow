# AUTOFLOW — Build Specification

> **For:** Cursor agent (implementation document)
> **Project type:** Single-page browser arcade game. No backend. No accounts. No story.
> **Source of truth:** This file. If anything here conflicts with your instincts, follow this file.
> **Status:** v1.0 — complete, buildable scope. Ship all of it, nothing more.

---

## 0. READ THIS FIRST — the one-paragraph brief

Build a **fast, endless, high-score arcade game about wiring up automations**. The player drops machines on a grid, messages ride belts through them, and correctly-processed messages score points. Spawn rate climbs forever until the player makes three mistakes. A run lasts 2–6 minutes. Restart is instant (one key). The whole game is a static web page, state in `localStorage`, all art drawn procedurally on a canvas — **zero image assets**.

The reference feeling is **the Chrome offline dinosaur game and Temple Run**: open it, understand it in five seconds, die, press Space, go again. It is *not* a campaign, *not* a tutorial, *not* a narrative sim. There are **no cutscenes, no dialogue, no characters who talk, no missions, no NPC quest-givers**. The automation subject matter is theme and texture only — the player absorbs the vocabulary (trigger, agent, filter, CRM, API, retry) by handling the objects, never by reading a lesson.

---

## 1. TITLE & IDENTITY

**Title: `AUTOFLOW`**

Chosen because it is one word, readable at a glance, works as a page title and a favicon, suggests both "automation" and "flow state", and carries no story baggage.

Fallbacks if the name is taken for your deployment target: `BELTWORK`, `PIPEWORKS`, `FLOWTOWN`, `STAMP & SEND`.

- **Tagline (shown on title card):** *Wire it up. Keep it flowing.*
- **Window title:** `AUTOFLOW`
- **Favicon:** a 32×32 canvas-drawn amber parcel on a dark slate square (generate at runtime, inject as data-URL; no `.ico` file).

---

## 2. CONTEXT & DESIGN PILLARS

### 2.1 What the game is
An endless arcade builder. One screen. One grid. Messages arrive on the left, must leave on the right having received the right processing stamps in the right order. The player builds and repairs the line *while it runs*. There is no build phase and no pause — pressure comes from the clock, not from the enemy.

### 2.2 Four pillars (every decision answers to these)
1. **Five-second onboarding.** No tutorial screen. First wave is slow enough and visually obvious enough that the mechanic teaches itself. First message needs exactly one machine, and the tray holds exactly that machine.
2. **Instant restart.** Death screen is a score, a best score, and "SPACE to run again". No menus in the loop. Target: dead → playing again in under one second.
3. **Readable at a glance.** Big chunky shapes, high contrast, never more than ~14 moving objects on screen. A player must be able to tell from across the room whether the line is healthy.
4. **Theme by osmosis.** Real automation vocabulary is printed on the machines and nowhere else. One 1.6-second tooltip the first time a machine type appears, ever, then silence. Optional glossary in the menu for the curious; never in the player's way.

### 2.3 Explicit non-goals
Do not build: a story mode, a level editor, an account system, a server, a leaderboard API, sound-asset loading, sprite-sheet loading, real AI/LLM calls, a town you walk around in, dialogue boxes, a skill tree, monetisation, analytics, a settings menu beyond three toggles, or mobile-specific layouts beyond the responsive scaling described in §9.

---

## 3. GAME MODES

Three modes. All endless. All share the renderer, the tick loop, the palette and the save file. **Build them in the order given; Mode A is the game, B and C are the depth.**

| ID | Name | Fantasy | Core verb | Run length |
|----|------|---------|-----------|------------|
| A | **THE LINE** | Build the automation | Place / rotate / route | 2–6 min |
| B | **FRONT DESK** | Triage the inbox | Sort / assign under pressure | 1.5–4 min |
| C | **PATCH SHOP** | Find the broken machine | Inspect / deduce / fix | 1–3 min |

### 3.1 The hub ("Automation Town")
A **static, non-navigable** menu screen. A flat, lightly-isometric row of three small buildings on a muted background, plus a hand-painted sign post. No walking, no camera, no physics.

- Click a building → that mode starts immediately.
- Each building shows its **best score** carved on a small plaque.
- Buildings gain cosmetic detail at score thresholds (§7.4). That is the only progression system in the game.
- Bottom-left: three small toggle icons — sound, reduced motion, colour-blind palette.
- Bottom-right: `GLOSSARY` opens a single scrollable panel of collected terms. That is all it does.

---

## 4. MODE A — "THE LINE" (flagship, build first)

### 4.1 Playfield
- Grid: **9 columns × 5 rows** of 96 px cells (logical units; see §9 scaling).
- Column 0, row 2: fixed **INLET** — a mailbox. Messages emerge here.
- Column 8, row 2: fixed **OUTLET** — a loading dock. Messages leave here.
- The other 43 cells start empty. Empty cells are not walkable by messages; a message on a cell with no belt and no machine **falls through** (counts as a miss).
- Above the grid: a **status bar** — score, wave number, strike pips (3), and the next-message preview queue (3 slots).
- Below the grid: the **tray** — the machines currently available, each with a count. Infinite belts, limited machines.

### 4.2 The message (the "parcel")
A rounded card ~64 px wide carrying:
- a **colour** (its kind),
- **1–4 requirement chips** printed on its face, left to right, in required order,
- stamped chips turn solid; unstamped chips stay hollow.

| Kind | Colour | Requirement chips (in order) | Unlocks at wave |
|------|--------|------------------------------|-----------------|
| Order | amber | `EXTRACT` → `RECORD` → `REPLY` | 1 (first wave gives only `EXTRACT`, see §4.6) |
| Inquiry | blue | `EXTRACT` → `LOOKUP` → `REPLY` | 3 |
| Booking | green | `EXTRACT` → `CHECK` → `RECORD` → `REPLY` | 5 |
| Complaint | red | `EXTRACT` → `REVIEW` → `REPLY` | 7 |
| Spam | grey | *(none — must be discarded)* | 9 |

### 4.3 The machines
Each occupies one cell. All are placed from the tray by drag or by click-cell-then-click-tray. `R` rotates the hovered/selected machine. Right-click or `X` removes it (refunds to tray).

| Machine | Real term | Visual | Behaviour | Stamps |
|---------|-----------|--------|-----------|--------|
| **Belt** | — | arrow-grooved strip | Moves a parcel one cell per tick in its facing direction. Rotatable 4 ways. Unlimited supply. | — |
| **Agent** | AI Agent | squat robot with a single eye | Holds a parcel for 1 tick, then passes it on. | `EXTRACT` |
| **Cabinet** | CRM | filing cabinet, drawer slides open | Holds 1 tick. | `RECORD` |
| **Gate** | Filter / Condition | two-way sorting gate with a coloured lamp | Splits: parcels matching the lamp colour exit left-facing output, all others exit right-facing output. Lamp colour cycles with `C` while hovered. | — |
| **Library** | RAG | shelf of three books, one glows | Holds 2 ticks. | `LOOKUP` |
| **Clock** | Delay / Scheduler | round clock, hand sweeps | Holds 3 ticks then releases. Clears the `BACKLOG` flag (§4.7). | `CHECK` |
| **Desk** | Human review | small desk with a lamp | Holds 2 ticks. | `REVIEW` |
| **Dispatcher** | Action / API | satellite dish, pulses on send | Terminal for a parcel: a parcel entering here is *sent*. Equivalent to reaching the OUTLET — use either. | `REPLY` |
| **Bin** | Discard | open-top bin | Destroys the parcel. No penalty, no points. The only correct destination for Spam. | — |

Rules:
- A machine accepts a parcel from any side and outputs to its **facing** side (Gate is the exception: two outputs).
- A machine that is occupied **blocks**. An incoming parcel waits on its belt. Waiting parcels do not die, but the line backs up — that is the pressure.
- If a parcel reaches the INLET belt and that belt is blocked, the inlet **jams**: a red warning flashes, and after 3 ticks of jam a strike lands.

### 4.4 Scoring and strikes
A parcel resolves when it reaches OUTLET or a Dispatcher or a Bin.

```
Correct   = all required chips stamped, in order, nothing extra  → +10 × combo
Spam→Bin  = correct                                             → +10 × combo
Incomplete or out-of-order or extra stamp                       → strike, combo resets to 1
Spam reaching OUTLET or a Dispatcher                            → strike, combo resets to 1
Non-spam into a Bin                                             → strike, combo resets to 1
Parcel falls through an empty cell                              → strike, combo resets to 1
Inlet jammed 3+ consecutive ticks                               → strike (once per jam episode)
```

- **Combo** starts at 1, +1 per consecutive correct resolve, caps at 8, resets to 1 on any strike.
- **Strikes:** 3 and the run ends. Strike pips in the status bar fill red with a short screen shake.
- Score is an integer. Never show decimals, currency or XP.

### 4.5 The tick
- One tick = **600 ms at wave 1**, shrinking per §4.6, floor **220 ms**.
- Everything discrete happens on the tick: movement, stamping, spawning, hold countdowns.
- Rendering interpolates parcel positions between ticks so motion looks smooth (lerp over the tick duration, ease-in-out on the last 20%).
- Player actions (placing, rotating, removing) apply **immediately**, not on tick boundaries. The game never waits for the player and the player never waits for the game.

### 4.6 Difficulty curve
A **wave** is 30 seconds. On each new wave: banner slides in for 1.2 s showing `WAVE n` and any unlock, and the following apply.

| Wave | Tick ms | Spawn every N ticks | New this wave |
|------|---------|---------------------|----------------|
| 1 | 600 | 6 | Order (chips: `EXTRACT` only). Tray: 4 Agent. Belts unlimited. |
| 2 | 560 | 5 | Order gains `RECORD` → `REPLY`. Tray += 3 Cabinet, 2 Dispatcher. |
| 3 | 520 | 5 | Inquiry. Tray += 2 Library. |
| 4 | 480 | 4 | Tray += 2 Gate. First **glitch** event possible (§4.7). |
| 5 | 450 | 4 | Booking. Tray += 2 Clock. |
| 6 | 420 | 4 | Grid pressure: two random empty cells become **blocked tiles** (crates). |
| 7 | 390 | 3 | Complaint. Tray += 2 Desk. |
| 8 | 360 | 3 | Glitch frequency ×1.5. |
| 9 | 330 | 3 | Spam. Tray += 2 Bin. |
| 10 | 300 | 3 | Rush: 20 % chance a spawn emits **two** parcels back to back. |
| 11+ | `max(220, prev − 15)` | `max(2, …)` every 3rd wave | +1 blocked tile every 2 waves (cap 8). Glitch frequency ×1.1 per wave (cap: one every 6 s). |

Tray grants are additive and persist for the run. Machines are never taken away.

### 4.7 Glitch events (the "debugging" texture)
From wave 4, every 9–14 s one random placed machine glitches. The machine's outline flickers amber, a small `!` floats above it, and it applies one fault until fixed:

| Fault | Effect | Fix |
|-------|--------|-----|
| `DUPLICATE` | emits two copies of each parcel passing through | click the machine twice |
| `STALL` | holds parcels 3 extra ticks | click the machine twice |
| `MISSTAMP` | stamps the wrong chip | click the machine twice |
| `BACKLOG` | stops accepting parcels entirely | route one parcel through any Clock, or click 3 times |

Clicking a glitched machine is a satisfying two-tap "whack"; getting it wrong (clicking a healthy machine) does nothing and costs nothing. Unfixed faults do not time out — they stay until handled, and they are how a run eventually dies.

### 4.8 Controls

| Input | Action |
|-------|--------|
| Left click / tap on tray item | select that machine |
| Left click / tap on empty cell | place selected machine (or belt, if a belt is selected) |
| Drag from tray to cell | place |
| Drag across cells with belt selected | paint a run of belts, auto-facing along the drag |
| `R` / two-finger tap | rotate machine under cursor |
| `C` | cycle a Gate's lamp colour |
| Right click / `X` / long-press | remove machine under cursor (refund) |
| `1`–`9` | select tray slot |
| Click glitched machine ×2 | fix |
| `Space` | start run / restart after death |
| `Esc` | back to hub |
| `M` | mute |

No other inputs. No pause — leaving the tab pauses automatically via `visibilitychange`, and resumes with a 3-2-1 count-in.

---

## 5. MODE B — "FRONT DESK"

A one-screen reaction/sorting arcade. No grid building.

- A **queue** of up to 8 customer cards slides in from the right along a counter.
- Each card shows an icon (phone, envelope, chat bubble, calendar) and a small **patience bar** that drains. Patience starts at 9 s, shrinking to 3.5 s by wave 10.
- Four **destination slots** sit along the bottom: `CABINET` (record it), `CALENDAR` (book it), `AGENT` (auto-reply), `BIN` (spam).
- Drag a card to the correct slot: +10 × combo. Wrong slot or a card whose patience empties: strike. Three strikes, run over.
- From wave 3 a card can carry an `AUTOMATE` badge: drop it on the matching slot and that card **type** auto-resolves for the next 15 s, visibly flying to its slot by itself. Chaining automations is the skill ceiling and the whole point: the player feels the queue get easier because they automated it.
- Spawn rate and patience drain climb on the same 30-second wave cadence.

## 6. MODE C — "PATCH SHOP"

Short, sharp deduction bursts.

- A pre-built 5-machine line runs on screen. It is **broken**. A small ticket card states the human symptom in plain words: *"Customers got the same confirmation twice."* / *"Bookings land on the wrong day."* / *"Replies go out blank."*
- A short **inspect timer** (20 s, down to 9 s by wave 8) runs.
- Click a machine to **inspect**: it shows the last parcel that passed through and its stamps. Inspecting costs 1.5 s of the timer.
- Click the **wrench** then a machine to **accuse**. Right machine: +10 × combo, a new broken line loads, timer resets. Wrong: strike. Three strikes, run over.
- Symptom → fault mapping must be deterministic and solvable by inspection alone. Never require a guess. Keep a table of 12 authored symptom/fault pairs and shuffle.

---

## 7. WORLD & ART DIRECTION

### 7.1 Principles
Low graphical complexity, high artistic care. Nostalgic Windows-era casual aesthetic: chunky, friendly, confidently flat with soft shadows, lightly isometric for machines, orthographic for the grid. **Generous empty space** — if the screen feels busy, remove detail, not scale.

**All art is drawn in code** with Canvas2D paths: rounded rectangles, circles, simple polygons, two-stop linear gradients, one soft shadow. No PNGs, no SVG files, no sprite sheets, no texture loading, no art pipeline. Each machine gets one `draw(ctx, x, y, size, state)` function of no more than ~40 lines. This is a hard constraint — it keeps the repo tiny, the load instant, and the look coherent.

### 7.2 Palette (exact, ship these values)

```
--ink          #1B2430   text, outlines
--slate-900    #202B3A   background base
--slate-800    #2A384A   panel
--slate-700    #38485D   grid cell
--slate-600    #4A5D75   grid line
--cream        #F3EBDD   surfaces, labels
--amber        #F2A43A   ORDER, primary accent, logo
--amber-dark   #C97F1C   amber shadow
--blue         #4D9BE6   INQUIRY
--green        #58B368   BOOKING, success
--red          #E2574C   COMPLAINT, strikes
--grey         #8A94A3   SPAM
--violet       #9B7BD4   glitch highlight
--white        #FFFFFF   specular pips
```

Rules: outlines are `--ink` at 2 logical px, never pure black. Shadows are `rgba(27,36,48,0.22)`, offset `0,3`, blur `6`. Exactly one accent per screen region. Colour never carries meaning alone — every kind also has a distinct chip glyph, so the colour-blind toggle only needs to swap hues, not re-teach the game.

### 7.3 Type & layout
- One typeface, system stack: `ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif`. If a webfont is wanted, self-host one weight only; the game must look right without it.
- Sizes (logical px): score 40 / wave 20 / chips 13 uppercase letter-spaced / tray labels 12 / banner 34.
- 8 px spacing grid. Cells 96. Corner radius 10 on cards, 6 on chips, 14 on panels.
- Status bar 72 tall, tray 112 tall. Grid centred in what remains.

### 7.4 Town cosmetics (the only meta progression)
Buildings accrete detail at best-score thresholds — purely visual, no gameplay effect, stored as one integer per mode.

| Best score | Addition |
|-----------|----------|
| 100 | window boxes with flowers |
| 300 | hanging sign that sways |
| 600 | rooftop antenna with a blinking light |
| 1000 | a small robot sweeping the pavement outside |
| 2000 | the building gains a second storey |

### 7.5 Motion
Motion communicates, never decorates.
- Belts: groove pattern scrolls at the tick speed, so the belt visibly speeds up as waves climb. This is the single best signal of rising difficulty — do not skip it.
- Stamp: chip scales 1 → 1.25 → 1 over 160 ms with a soft thunk.
- Machine working: cabinet drawer slides, clock hand sweeps, agent eye blinks, dish pulses. 2–3 frames of state, no more.
- Correct resolve: parcel shrinks into the dock, small green burst of 5 particles, score counter rolls.
- Strike: 180 ms screen shake at 4 px amplitude, red vignette pulse, pip fills.
- Glitch: amber outline flicker at 6 Hz plus a floating `!`.
- Wave banner: slides in 1.2 s, eases out.
- Honour `prefers-reduced-motion` and the reduced-motion toggle: kill shake, particles and flicker (replace flicker with a steady outline); keep belts and state changes.

### 7.6 Sound
Synthesised with the **Web Audio API** — no audio files. A tiny helper that plays short envelopes on an oscillator: `click` (placement), `thunk` (stamp), `chime` (correct), `buzz` (strike), `whirr` (glitch appears), `riser` (wave up). Total code under 80 lines. Muted by default on first visit is wrong — start **unmuted at 0.35 gain**, respect the toggle thereafter, and never autoplay before the first user gesture.

---

## 8. TECH STACK

| Concern | Decision | Why |
|---------|----------|-----|
| Language | **TypeScript**, `strict: true` | the tick/entity logic benefits; no `any` |
| Build | **Vite** | instant dev server, single `vite build` to static files |
| Rendering | **Canvas2D**, one canvas, custom loop | grid + ~40 entities; a framework is pure overhead. Do **not** add Phaser, PixiJS, React, or any engine. |
| Framework | **none** | menus are canvas-drawn or plain DOM; no UI library |
| State | plain modules + a single `GameState` object | no Redux, no signals library |
| Persistence | **`localStorage`**, one key | §10 |
| Audio | **Web Audio API**, synthesised | no assets |
| Assets | **none** | all art procedural (§7.1) |
| Deps (runtime) | **zero** | `package.json` dependencies must stay empty |
| Dev deps | `typescript`, `vite`, `vitest`, `@types/node` | that's it |
| Tests | **Vitest** on pure logic | §12 |
| Target | evergreen Chrome/Edge/Safari/Firefox, desktop + tablet | — |
| Deploy | any static host; works from `file://` after build | — |

### 8.1 Repository layout

```
autoflow/
├─ index.html                 # single page, canvas + a few DOM overlays
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
├─ AUTOFLOW_BUILD_SPEC.md     # this file
├─ .cursor/
│  ├─ rules/
│  │  ├─ project.mdc
│  │  ├─ canvas-render.mdc
│  │  └─ no-deps.mdc
│  └─ skills/
│     ├─ autoflow-game-loop/SKILL.md
│     ├─ autoflow-machine/SKILL.md
│     ├─ autoflow-art-tokens/SKILL.md
│     └─ autoflow-save/SKILL.md
└─ src/
   ├─ main.ts                 # bootstrap, canvas sizing, scene switch
   ├─ core/
   │  ├─ loop.ts              # rAF loop, fixed tick accumulator, dt clamp
   │  ├─ input.ts             # pointer + keyboard → intents
   │  ├─ scene.ts             # Scene interface { enter, exit, update, render, onInput }
   │  ├─ rng.ts               # seeded mulberry32
   │  ├─ audio.ts             # synthesised sfx
   │  └─ storage.ts           # save/load/migrate
   ├─ art/
   │  ├─ palette.ts           # the §7.2 tokens, single source of truth
   │  ├─ shapes.ts            # roundRect, softShadow, isoBox, chip helpers
   │  ├─ machines.ts          # one draw fn per machine
   │  └─ town.ts              # hub buildings + cosmetic tiers
   ├─ scenes/
   │  ├─ hub.ts
   │  ├─ line/                # Mode A
   │  │  ├─ scene.ts
   │  │  ├─ grid.ts
   │  │  ├─ machines.ts       # behaviour table (data, not switch statements)
   │  │  ├─ parcel.ts
   │  │  ├─ spawner.ts
   │  │  ├─ waves.ts          # the §4.6 table as data
   │  │  ├─ glitch.ts
   │  │  └─ score.ts
   │  ├─ frontdesk/scene.ts   # Mode B
   │  └─ patchshop/
   │     ├─ scene.ts
   │     └─ cases.ts          # 12 authored symptom/fault pairs
   ├─ ui/
   │  ├─ statusbar.ts
   │  ├─ tray.ts
   │  ├─ banner.ts
   │  ├─ gameover.ts
   │  └─ glossary.ts
   └─ data/
      ├─ terms.ts             # glossary copy
      └─ kinds.ts             # the §4.2 table as data
```

### 8.2 Architecture rules
- **Simulation and rendering are separate.** `update(tick)` mutates state and touches no canvas API. `render(ctx, state, alpha)` reads state and mutates nothing. A violation of this is a bug even if the game looks fine.
- **Fixed tick, interpolated render.** Accumulator pattern. Clamp `dt` to 100 ms so a backgrounded tab does not fast-forward the simulation.
- **Tables, not branches.** Machines, kinds, waves and cases live in data arrays. Adding a machine means adding a row plus a draw function — never editing a `switch` in five files.
- **Pure logic is testable.** Grid routing, stamp validation and scoring take state in and return state/results out, with no canvas, no `Date.now()`, no `Math.random()` (use the seeded RNG).
- **No global mutable singletons** besides one `GameState` passed explicitly.
- Files stay under ~250 lines. Functions under ~40.

---

## 9. SCREEN, SCALING, PERFORMANCE

- Design resolution **1280 × 720 logical px**. Everything is authored in those units.
- One canvas scaled to fit the viewport with letterboxing, preserving 16:9. Set `canvas.width = 1280 * dpr` (cap `dpr` at 2) and apply a single `ctx.scale(dpr * fit, dpr * fit)` at frame start. Never scale individual draws.
- Minimum supported: 360 × 640 (portrait phone) — letterboxed, still playable; tray wraps to two rows under 600 px wide. Touch targets never below 44 logical px.
- **Budget:** 60 fps on a 2019 integrated-graphics laptop. Under 3 ms of JS per frame. Zero allocations in the render path (pre-allocate particle and parcel pools). Total shipped bundle under **120 KB** gzipped. First interactive under 1 s on a cold cache.
- Redraw the static grid and panel chrome to an **offscreen canvas** once, blit it per frame, and only redraw it on resize or grid change.

---

## 10. STORAGE (browser `localStorage`)

One key: `autoflow.save.v1`. One JSON object. Write on run end, on toggle change, and on `visibilitychange`; never on every frame.

```ts
type Save = {
  v: 1;
  best:    { line: number; frontdesk: number; patchshop: number };
  runs:    { line: number; frontdesk: number; patchshop: number }; // plays, for cosmetics
  terms:   string[];        // glossary ids seen, so tooltips fire once ever
  seen:    { tooltips: string[] };
  options: { sound: boolean; reducedMotion: boolean; cbPalette: boolean };
  lastPlayed: number;       // epoch ms
};
```

Rules:
- Wrap every read and write in `try/catch`. Private browsing, quota errors and disabled storage must degrade to an in-memory save, silently. **The game must be fully playable with `localStorage` throwing on every call.**
- Validate the parsed object field by field; any missing or wrong-typed field falls back to the default. Never trust what is in storage.
- `v` is a schema version. Write a `migrate(raw)` function now, even though it only handles v1, and route all loads through it.
- Nothing else is persisted. No run history, no replays, no settings beyond the three toggles.

---

## 11. BUILD MILESTONES

Ship these in order. Each milestone must run and be playable (or inspectable) before starting the next. Commit at every milestone.

**M0 — Skeleton (half a day)**
Vite + TS project. `index.html` with one canvas. Fixed-tick loop with an on-screen fps/tick readout. Palette module. `roundRect` + soft shadow helpers. Scene interface with a stub hub.
*Accept:* a dark slate screen, a scrolling test belt, stable 60 fps, `npm run build` produces a working static page.

**M1 — The Line, core verbs (2 days)**
Grid, inlet, outlet, belts with drag-painting, Agent machine, one parcel kind with one chip, movement on tick, stamping, correct/miss resolution, score, strikes, game-over screen, instant restart.
*Accept:* a complete, losable, restartable 60-second game loop with one machine. **This is the real checkpoint — if it is not fun here, fix it here before adding anything.**

**M2 — Full machine set & kinds (2 days)**
All nine machines as data rows plus draw functions. All five parcel kinds. Gate routing. Bin. Dispatcher. Tray with counts, selection, rotation, removal/refund.
*Accept:* a hand-built line can correctly process every kind; every incorrect route produces the right strike.

**M3 — Curve & chaos (1 day)**
Wave table, banners, tick-speed and spawn-rate ramp, tray grants, blocked tiles, glitch events and their fixes, combo multiplier.
*Accept:* a skilled run reaches wave 10; an unskilled run dies by wave 4; difficulty reads as *faster and messier*, never as *more confusing*.

**M4 — Feel (1 day)**
Interpolated motion, stamp pop, particles, shake, vignette, belt-speed signal, synthesised audio, wave riser, score roll, count-in on refocus.
*Accept:* with sound off the game still reads clearly; with sound on it feels tactile. Reduced-motion mode loses no information.

**M5 — Hub, storage, glossary (1 day)**
Town screen, three buildings, plaques, cosmetic tiers, toggles, glossary panel, first-encounter tooltips, save schema with migration and a storage-fails fallback path.
*Accept:* best scores survive a reload; the game is fully playable with `localStorage` stubbed to throw.

**M6 — Modes B and C (2 days)**
Front Desk, then Patch Shop with its 12 authored cases.
*Accept:* each mode is independently losable and restartable, shares the palette and renderer, and needs no new dependency.

**M7 — Polish & ship (1 day)**
Responsive/letterbox pass down to 360 px, touch controls, favicon generation, meta tags, Lighthouse pass, bundle-size check, README with run/build instructions.
*Accept:* bundle under 120 KB gzipped, zero runtime dependencies, 60 fps on the target machine, no console warnings.

---

## 12. TESTING

Vitest, logic only — do not chase pixel tests.

Required cases:
1. **Routing:** a parcel on a straight belt run arrives at the outlet in exactly N ticks.
2. **Gate:** matching colour takes the left output, non-matching the right; both for every kind.
3. **Blocking:** a parcel entering an occupied machine waits and does not lose a stamp or duplicate.
4. **Validation:** every kind × (complete / incomplete / out-of-order / extra stamp) returns the right verdict. Table-driven.
5. **Spam:** Bin = correct; outlet or Dispatcher = strike.
6. **Scoring:** combo climbs, caps at 8, resets on strike; three strikes ends the run.
7. **Waves:** `waveConfig(n)` is monotonic in difficulty and never returns a tick below 220 ms or a spawn interval below 2.
8. **Glitches:** each fault applies its documented effect, and its documented fix clears it.
9. **Save:** round-trip; corrupt JSON, missing fields and wrong types all fall back to defaults; a throwing storage shim keeps the game running.
10. **Determinism:** the same seed plus the same input script yields the same final score.

Target: the whole suite under 2 seconds. No snapshot tests of rendered output.

---

## 13. COPY

The game contains almost no prose. The complete text, in full:

- Title card: `AUTOFLOW` / *Wire it up. Keep it flowing.* / `SPACE TO START`
- Status bar: `SCORE`, `WAVE`, `BEST`
- Banner: `WAVE 4`, and on an unlock a second line like `NEW · GATE`
- Game over: `LINE DOWN` / `SCORE 740` / `BEST 1120` / `SPACE TO RUN AGAIN` / `ESC FOR TOWN`
- Tooltips (first encounter only, 1.6 s, max 9 words each):
  - Agent — *Reads the message and pulls out what matters.*
  - Cabinet — *Remembers the customer. This is a CRM.*
  - Gate — *Sorts by condition. One way or the other.*
  - Library — *Looks things up in the business documents.*
  - Clock — *Waits, then releases. A scheduler.*
  - Desk — *A person checks the uncertain ones.*
  - Dispatcher — *Sends it out. This is an API call.*
  - Bin — *Throw it away. Nothing to automate here.*
- Patch Shop symptoms are human, never technical: *"The same confirmation went out twice."*

Tone: plain, warm, short. No exclamation marks except on the wave riser. No second-person lecturing, no "Great job!", no explaining the metaphor. Never use the words *learn*, *lesson*, *tutorial* or *course* anywhere in the UI.

---

## 14. DEFINITION OF DONE

- [ ] `npm install && npm run dev` works from a clean clone; `npm run build` emits a static folder that runs when opened directly.
- [ ] `package.json` `dependencies` is empty.
- [ ] Zero image, audio or font files in the repo.
- [ ] All three modes playable, losable, instantly restartable.
- [ ] Best scores persist; the game survives `localStorage` throwing.
- [ ] 60 fps at 1280×720 on integrated graphics; bundle under 120 KB gzipped.
- [ ] Playable at 360 px wide with touch only.
- [ ] `prefers-reduced-motion` respected.
- [ ] No console errors or warnings in a 5-minute session.
- [ ] Vitest suite green.
- [ ] A new player, given no instructions, survives past wave 2 on their first run.

---

# APPENDIX A — CURSOR SKILLS & RULES

Cursor loads **skills** from `.cursor/skills/<name>/SKILL.md` (and, for compatibility, from `.claude/skills/`, `.agents/skills/` and `.codex/skills/`), walking the directory recursively; the skill's name comes from the folder holding `SKILL.md`. Cursor also has a built-in `/create-skill` command. **Rules** are different: they live in `.cursor/rules/` and must be `.mdc` files with frontmatter (`description`, `globs`, `alwaysApply`) — a plain `.md` file there is ignored.

Create the four project skills below verbatim. They are what keep the agent from drifting into an engine, an asset pipeline or a framework halfway through.

### A.1 `.cursor/rules/project.mdc`

```mdc
---
description: AUTOFLOW project ground rules
alwaysApply: true
---
- AUTOFLOW is a zero-dependency TypeScript + Vite + Canvas2D browser arcade game.
- AUTOFLOW_BUILD_SPEC.md is the source of truth. Read it before planning. If a request
  contradicts it, say so and ask.
- Never add a runtime dependency. No Phaser, PixiJS, three.js, React, Vue, Svelte,
  Tailwind, Redux, lodash, howler, GSAP. Dev deps are limited to typescript, vite,
  vitest, @types/node.
- Never add image, audio, video or font files. All art is Canvas2D paths; all sound is
  synthesised with the Web Audio API.
- TypeScript strict. No `any`, no non-null `!` assertions, no `as unknown as`.
- Simulation never touches canvas APIs; rendering never mutates state.
- Keep files under ~250 lines and functions under ~40. Prefer data tables to switch
  statements.
- This game has no story, no dialogue, no cutscenes, no tutorial screens and no
  narrative characters. Do not add them.
```

### A.2 `.cursor/rules/canvas-render.mdc`

```mdc
---
description: Canvas2D rendering conventions
globs: src/art/**,src/scenes/**,src/ui/**
alwaysApply: false
---
- All coordinates are logical px in a 1280x720 space. One ctx.scale at frame start; never
  scale individual draws.
- Colours come only from src/art/palette.ts. No hex literals anywhere else.
- Use shapes.ts helpers (roundRect, softShadow, chip, isoBox). Do not re-implement them.
- Always save()/restore() around any transform or style change.
- No allocations in the render path: reuse pooled objects, hoist arrays, no per-frame
  object literals or string concatenation in hot loops.
- Static chrome (grid, panels) renders once to an offscreen canvas and is blitted; it is
  only redrawn on resize or a grid change.
- Each machine gets one draw(ctx, x, y, size, state) function of about 40 lines or fewer.
```

### A.3 `.cursor/rules/no-deps.mdc`

```mdc
---
description: Guard the dependency budget
globs: package.json,vite.config.ts
alwaysApply: false
---
- `dependencies` must stay empty. If a task seems to need a library, implement the ~30
  lines yourself (rng, easing, pooling, audio envelopes) or ask first.
- Shipped bundle must stay under 120 KB gzipped. Report the size after any build change.
```

### A.4 `.cursor/skills/autoflow-game-loop/SKILL.md`

```md
---
name: autoflow-game-loop
description: Implement or change AUTOFLOW's fixed-tick game loop, scene switching, input intents or frame timing. Use when touching src/core/ or when movement, tick rate, interpolation or pause/resume behaviour is involved.
---
# AUTOFLOW game loop

## Shape
- requestAnimationFrame drives `frame(now)`.
- Accumulator: `acc += clamp(now - last, 0, 100)`. While `acc >= tickMs`, run
  `update(state)` and `acc -= tickMs`. Then `render(ctx, state, acc / tickMs)`.
- `tickMs` is owned by the active scene and changes per wave. Changing it must not drop or
  double a tick: carry the remaining accumulator across unchanged.
- Max 5 catch-up ticks per frame, then discard the remainder.

## Rules
- `update` is pure with respect to the canvas: no ctx, no DOM, no Date.now(), no
  Math.random() (use `rng.ts`).
- `render` reads state and the interpolation alpha. It mutates nothing.
- Player input applies immediately to state, outside the tick.
- Scenes implement `{ enter(), exit(), update(state), render(ctx, state, alpha), onInput(intent) }`.
- Input handlers translate raw events into named intents (`PLACE`, `ROTATE`, `REMOVE`,
  `FIX`, `SELECT_TRAY`, `RESTART`, `BACK`). Scenes never read raw events.
- On `visibilitychange` to hidden: stop ticking, zero the accumulator. On return: 3-2-1
  count-in, then resume.

## Checklist
- [ ] Backgrounding the tab for a minute does not fast-forward the simulation.
- [ ] Motion is smooth at every wave's tick rate.
- [ ] No setTimeout or setInterval anywhere in gameplay code.
```

### A.5 `.cursor/skills/autoflow-machine/SKILL.md`

```md
---
name: autoflow-machine
description: Add or modify an AUTOFLOW machine (belt, agent, cabinet, gate, library, clock, desk, dispatcher, bin) — its behaviour row, routing, stamping and draw function. Use whenever a new machine, stamp, fault or routing rule is requested.
---
# Adding an AUTOFLOW machine

A machine is a **data row plus a draw function**. Never a new switch branch.

## Steps
1. Add a row to the table in `src/scenes/line/machines.ts`:
   `{ id, label, term, holdTicks, stamp, outputs, accepts, trayDefault, glitchable }`.
2. Implement behaviour as a small pure function on that row if it needs more than
   hold-and-stamp (Gate: colour split. Bin: destroy. Dispatcher: resolve).
3. Add `drawXxx(ctx, x, y, size, state)` to `src/art/machines.ts`. Palette tokens only,
   about 40 lines, states limited to idle / holding / glitched.
4. Register the tray glyph and the first-encounter tooltip (max 9 words) in `src/data/terms.ts`.
5. Add the machine to the wave table if it unlocks mid-run.
6. Add tests: routing through it, stamping, blocking while occupied, and its glitch fault
   plus fix.

## Invariants
- One cell, one machine. Input from any side, output to the facing side (Gate excepted).
- An occupied machine blocks; a blocked parcel waits and is never destroyed or duplicated.
- Stamps are applied in order; an out-of-order or extra stamp is a strike, not a silent fail.
- Rotation changes only the output facing, never behaviour.
- Removing a machine refunds it to the tray.
```

### A.6 `.cursor/skills/autoflow-art-tokens/SKILL.md`

```md
---
name: autoflow-art-tokens
description: Draw or restyle any AUTOFLOW visual — machines, parcels, chips, panels, town buildings, particles, UI. Use whenever colour, shape, spacing, motion or visual feedback is involved.
---
# AUTOFLOW art tokens

## Non-negotiable
- Every colour comes from `src/art/palette.ts`. No hex literals outside that file.
- Outlines: `--ink`, 2 logical px. Never pure black.
- Shadow: `rgba(27,36,48,0.22)`, offset 0/3, blur 6. One shadow per object, no stacking.
- Radii: cards 10, chips 6, panels 14. Spacing on an 8 px grid. Cells 96.
- No images, no SVG files, no fonts. Canvas2D paths and gradients only.
- Colour never carries meaning alone — pair every kind with a distinct chip glyph.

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
```

### A.7 `.cursor/skills/autoflow-save/SKILL.md`

```md
---
name: autoflow-save
description: Read, write, validate or migrate AUTOFLOW's localStorage save (best scores, options, glossary terms). Use whenever persistence, settings or progression is touched.
---
# AUTOFLOW save

Single key: `autoflow.save.v1`. Schema in AUTOFLOW_BUILD_SPEC.md §10.

## Rules
- Every storage call is wrapped in try/catch. On any failure, fall back to an in-memory
  save and continue silently. The game must be fully playable with localStorage throwing
  on every call — there is a test for this.
- Validate field by field after parsing. Any missing or wrong-typed field takes the
  default. Never trust stored data.
- All loads route through `migrate(raw)`, which exists even though only v1 is handled.
- Write on run end, on toggle change, and on `visibilitychange`. Never per frame.
- Persist only what the schema lists. No run history, no replays, no telemetry.
```

### A.8 Prompts to drive the build in Cursor

Run these one at a time, in order, in Cursor's agent, with `AUTOFLOW_BUILD_SPEC.md` in context:

1. `Read AUTOFLOW_BUILD_SPEC.md. Create the .cursor/rules and .cursor/skills files from Appendix A exactly as written, then scaffold milestone M0 only. Stop and show me the running page.`
2. `Milestone M1 only, per §11. One machine, one parcel kind, full losable loop. Do not start M2.`
3. `Milestone M2. Use the autoflow-machine skill for every machine. Tables, not switches.`
4. …and so on through M7, one milestone per prompt.

Keeping each prompt to a single milestone is what prevents the agent from building a half-finished version of everything.

### A.9 Existing third-party skills and rules worth a look

You do not need any of these — AUTOFLOW is deliberately engine-free — but if you later switch to a framework or want reference material:

- **`awesome-cursor-skills`** (github.com/spencerpauly/awesome-cursor-skills) — curated, copy-paste `SKILL.md` files for general engineering workflows; the `building-skills-from-patterns` one is useful for turning your own repeated steps into skills.
- **Pixi.js rules** on cursor.directory (`cursor.directory/plugins/pixijs`) — a TypeScript + Pixi.js web-game performance rule set.
- **Phaser skills** — community `phaser-gamedev` SKILL.md files exist (scene architecture, Scale Manager, physics), and Phaser ships a Cursor-configured editor starter template (`phaserjs/editor-starter-template-cursor-javascript`) with its own `.cursor/rules` and an MCP server.
- **Cursor's own `/create-skill` and `/create-rule`** commands — the fastest way to add a project skill once you notice yourself repeating an instruction.
- **Cursor skills docs** — cursor.com/docs/skills for the full frontmatter schema and the `paths`/`globs` scoping field.

Note that `.cursor/skills/skills-cursor/` style paths under `~/.cursor/skills-cursor/` are reserved for Cursor's built-ins — author yours under `.cursor/skills/` in the project so they are version-controlled and your future self gets them on clone.

---

## FINAL NOTE TO THE AGENT

The hardest part of this project is restraint. The spec is small on purpose. A conveyor, nine machines, three strikes and a clock that keeps speeding up is enough — the depth comes from the player's routing decisions under pressure, not from more features. If you find yourself about to add a mechanic, a dependency, an asset or a story beat that is not in this document, stop and ask instead.
