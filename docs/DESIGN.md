# AUTOFLOW: design (v2)

**This file replaces `AUTOFLOW_BUILD_SPEC.md` as the source of truth for what the game is.**
The old spec described a conveyor-belt factory; the owner, an automation engineer, found
that it looked like "a juice factory" and taught nothing. v2 is the job itself.

## The one-sentence pitch
You are the automation engineer for small businesses that are drowning in messages: wire
their Gmail, WhatsApp, Telegram and web form into workflows that answer, file and route every
message, then watch real messages flow through what you built, and fix it when it breaks.

## The title screen
The game opens in the machine room: the AUTOFLOW title in 3D chrome and neon, and beside
it the automation core with Gmail, WhatsApp and Telegram feeding it messages and Send
Email, CRM and Alert taking them out. It shows what the job is before a word is read.
The menu (Continue, New game, Requests, Settings) hangs under the title; Start flies into
the core and the level opens. Settings open as a panel beside the menu, and the request
list opens over the same scene with each solved request's best stars.

## What the player sees
The screen is a **workflow canvas**, like the node editors automation engineers use
every day: app nodes on a dark dotted board, wires between them, and messages travelling
along the wires as little chips. Every node prints what it just did above itself
("@ found sara@mail.com", "✉ welcome email sent", "✗ no email address"). A feed on the
right shows each customer and what happened to them, in plain words.

## Every level is problem → task → build → run → result
1. **Problem (watched, not read).** The level opens by running the client's current setup:
   messages pile up unanswered and customers leave, or the broken workflow misfires. The
   player sees the pain before anyone explains it.
2. **Task.** One card: the client, the problem in one line with a number ("3 customers
   gave up waiting"), the task in one line spoken by Patch, and any new part as its 3D
   node with one line on what it does.
3. **Build.** Pick a node from the palette, drop it on the board, drag from one node to
   another to wire it. A wire means "whatever comes out here goes in there next".
   Wiring must feel like a screw seating: the dragged wire is caught by a magnet near any
   node it can join and jumps to the socket; either direction works (dragging Send Email
   onto Gmail wires Gmail into Send Email); a connection plays a latch, a low seat and a
   ting while a spark runs down the new wire and the socket flashes. A placed node drops
   into its slot with a thud. Long press removes only on touch; a mouse uses right-click.
   Clicking a placed node opens its menu: what it does, its exits, its wires, Disconnect
   and Back to parts.
4. **Run.** Press RUN. A fixed batch of messages (seeded, so a rerun is fair) flows
   through. The workflow can be edited while it runs, as in real life.
5. **Result.** Every message must end correctly: before/after numbers for the client.
   One mistake fails the run; the player reads the feed, fixes, and runs again. A solved
   request earns up to three stars (`scenes/flow/stars.ts`): solved, solved on the first
   run, and every part placed did work. The best is saved.

## The game around the puzzle
What makes it a game and not a page of instructions. Every piece is pure state in the
simulation and a DOM or 3D view on top.
- **Loading screen** while the 3D scene and its shaders warm up, so the first frame is ready.
- **Patch, the guide.** A small 3D robot in the bottom-left corner speaks in a speech
  bubble that types itself out. It never says more than one line: the tutorial steps on
  request 1 (pick, place, wire, run), the level hint, what to watch during a run, and on
  a failed run, which customer it broke for. Its eyes are its mood: sky talking, green
  pleased, red at a failure, amber thinking. What it says is a rule table
  (`scenes/flow/coach.ts`); "Guide tips" in Settings turns off the coaching rows only.
- **Parts tray.** Each part is its 3D node in a machined slot with a number key and a
  count; hovering shows what it does. A new part beckons in amber, and a part unlocked
  mid-run arrives with a banner.
- **Pause menu** from the ⋮ button, Esc or P (and on its own when the tab is hidden):
  Resume, Restart request, Requests, Settings, Controls, Main menu, Quit game. Leaving or
  restarting asks first only when the board was changed. Quit saves, stops the machine
  and shows a goodbye screen, since a browser may refuse to close the tab.
- **Settings**, the same in both places: master volume, effects, machine hum, sound on or
  off, guide tips, motion, colour-blind colours.
- **Keys**: Space runs or stops, Enter continues, Esc steps back one layer (node menu,
  then held part, then pause), 1–9 pick parts, M mutes.

The 3D pieces in the heads-up display (tray nodes, Patch, stars) are drawn by a second,
transparent WebGL canvas over the DOM (`three/overlay.ts`, `three/props3d.ts`): the DOM
marks where each sits with `data-prop`, and the props view places a model there each frame.

## The nodes (real automation concepts, plain names)
| Node | Real thing | What it does in the game |
|---|---|---|
| Gmail / WhatsApp / Telegram / Web form | Triggers | Where messages arrive. Gmail and forms carry the sender's address. |
| Find Email | Extract / regex | Looks through the text for an email address. |
| Has Email? | IF node | Two exits: yes / no. |
| AI Sorter | LLM text classifier | Reads the message; three exits: lead / support / spam. |
| Send Email | Email action | Sends the welcome email. Fails with no address. |
| Save to CRM | CRM upsert | Saves the contact. Fails with no address. |
| Alert Team | Team chat notify | Posts the message to the team channel. |
| Auto-Reply | Reply on channel | Answers on the channel it came from. |

Many wires may leave one exit (the message is copied to each), and many may enter one node
(a funnel). Unwired exits simply end the run for that copy.

Channel apps carry their real names (Gmail, WhatsApp, Telegram) because that is what the
player works with, but their icons are generic (envelope, chat bubble, paper plane): no
logo is copied.

## Where the excitement comes from
- **Watching it work:** the run is the reward: chips racing along wires, nodes popping
  what they did, customers turning happy in the feed.
- **Discovery through failure:** levels are built so the obvious first attempt fails in
  a way real workflows fail (no recipient, spam in the CRM, duplicate emails), and the
  feed shows the exact message that broke it.
- **Fix-it levels:** some levels open with a pre-built workflow that misbehaves. It is a
  mystery: read the feed, find the bad wire or missing check.

## Clients and levels
Table-driven in `src/scenes/flow/levels.ts`: each level is a row (client, problem, task,
channels, palette, message mix, expected outcome per message, optional pre-built
workflow, optional node unlocked by the first error).

## Rules kept from v1
Three.js 3D view over a DOM heads-up display; one runtime dependency; simulation never
imports `three`; seeded RNG; fixed tick; tables, not branches; palette tokens only.
