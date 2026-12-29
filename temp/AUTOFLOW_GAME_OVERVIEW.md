# AUTOFLOW: what is implemented so far

State of the game on 29 December 2026 (commit `383aa02`). This was written from the source code and from playing all seven levels in a real browser. The screenshots come from that session.

**Contents**

1. [The game in short](#1-the-game-in-short)
2. [Screens and menus](#2-screens-and-menus)
3. [How a level plays](#3-how-a-level-plays)
4. [The parts (nodes)](#4-the-parts-nodes)
5. [Game mechanics](#5-game-mechanics)
6. [The seven levels](#6-the-seven-levels)
7. [Patch, the guide](#7-patch-the-guide)
8. [Controls](#8-controls)
9. [Settings, saving and accessibility](#9-settings-saving-and-accessibility)
10. [Look and sound](#10-look-and-sound)
11. [How it is built](#11-how-it-is-built)
12. [Not implemented, and known gaps](#12-not-implemented-and-known-gaps)

---

## 1. The game in short

AUTOFLOW is a single-player browser puzzle game about being an automation engineer. Small businesses are drowning in messages from Gmail, WhatsApp and Telegram. The player connects apps and actions into a workflow, runs real-looking messages through it, and fixes whatever breaks.

It works like the node editors used for real automation: boxes on a board, wires between them, and messages travelling along the wires.

| | |
|---|---|
| Genre | Logic puzzle, 3D view, mouse or touch |
| Content | 7 levels (called "requests") for 2 clients |
| Level types | 5 "build" levels, 2 "bug hunt" levels |
| Parts | 11 node types, 10 of them used in levels |
| Rating | Up to 3 stars per level, 21 in total |
| Ways to lose | None that end the game: a failed run can always be fixed and run again |

### Design ideas behind it

- **The job itself is the game.** Every part matches a real automation concept, with a plain name.
- **Show the damage first.** Each level opens by playing out the client's broken setup, so the player sees the problem before reading about it.
- **Learn by failing.** The obvious first attempt often fails the way real workflows fail: no recipient address, spam in the customer list, duplicate emails.
- **Watching it work is the reward.** Messages race along the wires, nodes print what they did, and the log fills with happy customers.

---

## 2. Screens and menus

![Title screen, settings, request list and pause menu](01-title-menus-pause.png)

**Loading screen.** Shows while the 3D models load and the graphics warm up.

**Title screen.** A 3D "machine room" at night. Gmail, WhatsApp and Telegram feed messages into a glowing core, and Send Email, CRM and Alert take them out. The machine speeds up when the pointer is over a menu item. The menu has:

| Item | What it does |
|---|---|
| Start / Continue | Flies into the machine and opens the first unsolved request |
| New game | Clears solved requests and stars, keeps settings, starts at request 1. Asks first if there is progress to lose |
| Requests | Opens the level list |
| Settings | Opens a panel beside the menu |

**Request list.** All levels grouped by client, each marked Build or Bug hunt, with its best stars, "Open" or "Locked". Solving a level unlocks the next. Solved levels can be replayed.

**Level screen.**

- Top bar: client, level title, task, progress count, Run/Stop button, and the ⋮ menu button.
- Centre: the board.
- Right: the message log, showing each customer, their message and what happened to them.
- Bottom left: Patch, the guide robot.
- Bottom right: the parts tray.

**Pause menu.** Resume, Restart request, Requests, Settings, Controls, Main menu, Quit game. Restarting or leaving asks for confirmation only if the board was changed. The game also pauses by itself when the browser tab is hidden.

**Quit screen.** "Shift over", with the number of requests solved and a button back to the title. It appears because browsers often refuse to close a tab on request.

---

## 3. How a level plays

![Level 1: replay, brief, wiring, result](02-level-1-full-loop.png)

1. **Problem.** The client's current setup runs. Messages go unanswered, or the existing workflow misbehaves. This can be skipped with Enter.
2. **Task.** A brief card shows the problem, the damage in numbers ("6 of 6 customers got no answer"), the task, and any new parts.
3. **Build.** The player places parts and wires them together. There is no time limit.
4. **Run.** The level's batch of messages flows through the workflow, one after another. The workflow can still be edited while it runs.
5. **Result.**
   - **Every message handled correctly:** the level is solved, stars are awarded, and a before/after count is shown.
   - **Even one mistake:** the run fails. A card lists what went wrong, and the player goes back to the board with the workflow intact.

---

## 4. The parts (nodes)

### Triggers: where messages arrive

These are the client's own apps. They are already on the board and cannot be removed.

| Node | Gives the sender's address? | Colour |
|---|---|---|
| Gmail | Yes | Red |
| WhatsApp | No, text only | Green |
| Telegram | No, text only | Cyan |
| Web form | Yes | Violet. **Built, but no level uses it yet** |

### Steps: read or sort a message

| Node | Real-world name | What it does | Exits |
|---|---|---|---|
| Find Email | Extract (regex) | Pulls an email address out of the message text; keeps the sender's address if the text has none | one |
| Has Email? | IF condition | Splits messages by whether an address is known | yes, no |
| AI Sorter | AI text classifier | Labels the message. In the game it is always right | lead, support, spam |

### Actions: do something in the world

| Node | Real-world name | What it does | Can fail? |
|---|---|---|---|
| Send Email | Email action | Sends the welcome email | Yes, if no address is known |
| Save to CRM | Create contact | Adds the person to the customer list (CRM) | Yes, if no address is known |
| Alert Team | Team chat message | Posts the message to the team | No |
| Auto-Reply | Reply on channel | Answers on the same app: "Thanks! What is your email?" | No |

Actions also have an exit, so they can be chained: Send Email can lead on to Save to CRM.

### When each part first appears

| Level | New part |
|---|---|
| 1 | Send Email |
| 2 | Find Email, then Has Email? (unlocked by the first error) |
| 3 | Save to CRM |
| 4 | AI Sorter |
| 5 | Alert Team |
| 6 | Auto-Reply |
| 7 | None. The tray is empty: "The bug is in the wiring" |

---

## 5. Game mechanics

### Board and parts

- The board has 24 slots: 6 columns by 4 rows, one node per slot.
- Each level gives a limited stock, currently one of each part it offers. Removing a placed part returns it to the tray.
- Clicking a placed node opens its menu: what it does, its exits, its wire count, **Disconnect** and **Back to parts**.

### Wiring

- Drag from one node to another. A magnet catches the wire when it comes near a node it can join.
- Wires can be drawn in either direction. Dragging from Send Email back to Gmail still makes Gmail feed Send Email.
- On a node with several exits, the wire starts from the exit closest to where the drag began.
- One exit can feed several nodes; each gets a copy of the message. Several wires can enter one node.
- Nothing can be wired into a trigger, into itself, or twice along the same path.
- An exit with no wire simply ends the message there. That is how spam is dropped.

### Messages

- There are three kinds: **lead** (a potential customer), **support** (a complaint) and **spam**.
- Gmail always carries an address. On WhatsApp and Telegram, an address exists only if the person typed it.
- Each level has a fixed batch in a fixed order, so every rerun is the same test.
- During a run a new message arrives every 1.7 seconds. In the opening replay it is every 1.2 seconds.
- A message that goes round in a loop is stopped after 24 steps and counts as an error.

### Grading

A message is graded once all its copies have finished. It counts as handled only if exactly the right things happened to it. These all count as mistakes:

| Mistake | What the log says |
|---|---|
| Something needed did not happen | "never heard back, gave up", "complaint never reached the team" |
| Something happened that should not have | "a spammer got your welcome email", "team pinged for nothing" |
| Something happened twice | "got the welcome email twice", "saved twice, duplicate contact" |
| A node failed | "failed: no recipient address" |

### Stars

| Star | How to earn it |
|---|---|
| Every message handled | Solve the level |
| Right on the first run | Solve it with no failed run on this visit |
| No idle parts | Every placed part handled at least one message |

The best result is kept, and reopening a level gives a fresh chance at the first-run star.

---

## 6. The seven levels

"Went wrong at the start" is the number of messages the client's own setup gets wrong in the opening replay. The workflows below are the ones used to solve each level for this document. Others can work too.

| # | Client | Title | Type | Messages | Went wrong at the start |
|---|---|---|---|---|---|
| 1 | Crumb & Co. (bakery) | Nobody answers the mail | Build | 6 | 6 |
| 2 | Crumb & Co. | Leads hiding in WhatsApp | Build | 7 | 4 |
| 3 | Crumb & Co. | One funnel for everything | Build | 9 | 8 |
| 4 | Pulse Gym (gym) | The spam flood | Bug hunt | 9 | 4 |
| 5 | Pulse Gym | Complaints into the void | Build | 10 | 6 |
| 6 | Pulse Gym | Silence loses leads | Build | 10 | 9 |
| 7 | Pulse Gym | The double welcome | Bug hunt | 7 | 3 |

### Level 1: Nobody answers the mail

- **Problem:** Cake orders arrive in Gmail. Nobody has time to reply, so customers order elsewhere.
- **Task:** Send the welcome email to everyone who writes in Gmail.
- **On the board:** Gmail. **In the tray:** Send Email.
- **Teaches:** Placing a part, drawing a wire, pressing Run. Patch walks the player through each step.

```
Gmail → Send Email
```

### Level 2: Leads hiding in WhatsApp

![Level 2: error, failed run, node menu, fixed workflow](03-level-2-fail-and-fix.png)

- **Problem:** Customers also write on WhatsApp. Some type their email in the message, and nobody follows up.
- **Task:** When a WhatsApp message contains an email, send that person the welcome email.
- **On the board:** WhatsApp. **In the tray:** Find Email, Send Email.
- **Messages:** 4 contain an address, 3 do not.
- **The trap:** Find Email straight into Send Email fails for the 3 messages with no address. That first error unlocks **Has Email?**, which is the fix.
- **Teaches:** Extracting data, and checking it exists before using it.

```
WhatsApp → Find Email → Has Email? ─yes→ Send Email
```

### Level 3: One funnel for everything

![Levels 3 and 4](04-levels-3-and-4.png)

- **Problem:** Gmail, WhatsApp and Telegram are three separate piles. The owner copies addresses into the CRM by hand at midnight.
- **Task:** From all three apps, everyone with an address gets the welcome email and is saved to the CRM.
- **On the board:** Gmail, WhatsApp, Telegram. **In the tray:** Find Email, Has Email?, Send Email, Save to CRM.
- **Messages:** 8 have an address to act on, 1 does not.
- **Teaches:** Many wires into one node, and one exit feeding two nodes.

```
Gmail ────┐
WhatsApp ─┼→ Find Email → Has Email? ─yes→ Send Email
Telegram ─┘                          └yes→ Save to CRM
```

### Level 4: The spam flood (bug hunt)

- **Problem:** Their workflow welcomes everyone. Spammers get welcome emails and fill the CRM with junk.
- **Task:** Keep spam out. Real leads must still get the email and the CRM entry.
- **On the board:** A finished workflow: Gmail and WhatsApp into the level 3 funnel. **In the tray:** AI Sorter.
- **Messages:** 5 leads, 4 spam.
- **The fix:** Cut the two wires into Find Email, put the AI Sorter in between, and connect only its "lead" exit.
- **Teaches:** Changing an existing workflow, and filtering before acting.

```
Gmail ────┐
WhatsApp ─┴→ AI Sorter ─lead→ Find Email → Has Email? ─yes→ Send Email
                                                      └yes→ Save to CRM
```

### Level 5: Complaints into the void

![Levels 5 and 6](05-levels-5-and-6.png)

- **Problem:** Members write about broken lockers and double charges. The team never sees the messages.
- **Task:** Support messages go to the team. Leads with an address get the email and a CRM entry. Spam goes nowhere.
- **On the board:** Gmail, WhatsApp, Telegram. **In the tray:** all parts except Auto-Reply.
- **Messages:** 3 leads with an address, 2 leads without, 3 support, 2 spam.
- **Teaches:** Sending each kind of message somewhere different, and leaving an exit unwired on purpose.

```
Gmail ────┐
WhatsApp ─┼→ AI Sorter ─lead────→ Find Email → Has Email? ─yes→ Send Email
Telegram ─┘            │                                  └yes→ Save to CRM
                       └support→ Alert Team
```

### Level 6: Silence loses leads

- **Problem:** Half the WhatsApp leads never leave an email, so they hear nothing back and buy elsewhere.
- **Task:** Leads without an email get an Auto-Reply asking for it. Everything else as before.
- **On the board:** Gmail, WhatsApp, Telegram. **In the tray:** all seven parts.
- **Messages:** 4 leads with an address, 3 leads without, 2 support, 1 spam.
- **Teaches:** Handling the "no" case instead of ignoring it. This is the largest workflow in the game.

```
Gmail ────┐
WhatsApp ─┼→ AI Sorter ─lead────→ Find Email → Has Email? ─yes→ Send Email
Telegram ─┘            │                                  ├yes→ Save to CRM
                       │                                  └no─→ Auto-Reply
                       └support→ Alert Team
```

### Level 7: The double welcome (bug hunt)

![Level 7 and the finished request list](06-level-7-and-finish.png)

- **Problem:** Members got the welcome email twice, and the CRM has duplicates. Nobody knows why.
- **Task:** Find the bug. Every lead gets exactly one email and one CRM entry.
- **On the board:** The level 4 starting workflow with one extra wire. **In the tray:** nothing.
- **Messages:** 5 leads with an address, 2 without. The 3 that go wrong all come from Gmail.
- **The bug:** A stray wire runs from Gmail straight to Has Email?, next to the normal route through Find Email. Gmail messages are copied and handled twice.
- **The fix:** Cut that one wire.
- **Teaches:** Debugging by reading the log and following the wires.

After level 7 the button reads "See all requests" and returns to the list. There is no ending scene.

---

## 7. Patch, the guide

Patch is a small 3D robot who speaks one short line at a time in a speech bubble. Its eyes show its mood: blue when talking, green when pleased, red after a failure, amber when thinking.

- **Level 1:** a step-by-step tutorial (pick, place, wire, run) that also highlights what to click.
- **Other levels:** one hint, until the player has connected something.
- **During a run:** says where to look.
- **After a failed run:** names a customer it failed and why, for example "Diego's message failed: no recipient address."
- Clicking the bubble finishes the line, then hides it. Clicking Patch repeats it.

Tutorial steps and hints can be turned off in Settings. The replay, failure and success lines always show.

---

## 8. Controls

| Input | Action |
|---|---|
| Click a part, then an empty slot | Place it |
| Drag from one node to another | Wire them, in either direction |
| Click a node | Open its menu |
| Right-click, or long press on touch | Remove a node or cut a wire |
| `1` to `9` | Pick a part from the tray |
| `Space` | Run or stop the workflow; also moves on from cards |
| `Enter` | Skip the replay, start building, next request |
| `Esc` | Step back one layer: node menu, picked part, then pause |
| `P` | Pause or resume |
| `M` | Mute |
| `X` | Remove what is under the pointer (works, but is not listed in the game) |

---

## 9. Settings, saving and accessibility

| Setting | Options | Default |
|---|---|---|
| Master volume | 0 to 100% | 80% |
| Effects | 0 to 100% | 80% |
| Machine hum (title screen) | 0 to 100% | 60% |
| Sound | On / Off | On |
| Guide tips while building | On / Off | On |
| Motion | Full / Reduced | Full |
| Colour-blind colours | On / Off (reloads the game) | Off |

**Saving.** Solved levels, best stars and settings are saved automatically in the browser on that device. There are no accounts and no cloud save. A half-built workflow is not saved. If browser storage is blocked or damaged, the game still runs.

**Accessibility.** Exits are labelled in words as well as colour. The game follows the system's reduced-motion setting. Long press replaces right-click on touch screens.

---

## 10. Look and sound

**Look.** An automation console at night: a dark navy board with a glowing grid, dark glass nodes with neon edges, and a 3D icon floating over each node. Each colour has a set meaning, such as green for "yes" and "lead", red for "no", blue for "support" and grey for "spam". The app names are real, but the icons are generic, so no brand logos are copied.

**Feedback.** Nodes flash when they work and turn red when they fail. A placed part drops into its slot with a thud. A new wire latches with a spark. Stars land one by one with rising chimes.

**Sound.** All effects are generated in code. There is a low hum on the title screen, and no music.

---

## 11. How it is built

- TypeScript and Vite, with Three.js as the only runtime library. It runs as a static web page and needs WebGL.
- Three separate layers: the game rules, the 3D view, and the on-screen interface.
- Levels, parts and messages are rows in data tables. A new level is a new row in `levels.ts`. A new part is a row in `apps.ts` plus a 3D icon.
- The 3D models live in one file, generated by a Blender script. There are no image, audio or font files.
- 32 automated tests, all passing on the date above. They check that every level can be solved, that the main mistakes are caught, and that saving, wiring, stars and menus work.

| Topic | File |
|---|---|
| Design document | `docs/DESIGN.md` |
| Levels | `src/scenes/flow/levels.ts` |
| Parts | `src/scenes/flow/apps.ts` |
| Message texts | `src/scenes/flow/messages.ts` |
| Grading and stars | `src/scenes/flow/grade.ts`, `stars.ts` |
| Patch's lines | `src/scenes/flow/coach.ts` |

---

## 12. Not implemented, and known gaps

**There is no written roadmap.** The design document describes the current game, not future levels. The gaps below come from comparing the design, the code and the running game.

**Not in the game**

- More than 7 levels or 2 clients.
- Any level that uses the Web form trigger, although the part itself is finished.
- A sandbox or free-build mode, a level editor, score or money, leaderboards, multiplayer.
- Music, a story, or an ending after level 7.

**Gaps found while playing and checking**

- **Level 3 never sends a Telegram message.** The task says "all three apps", but the level can be solved with Telegram left unconnected.
- **Level 5 can be solved with WhatsApp left unconnected.** Its only WhatsApp message needs no action.
- **Message texts are shared between clients,** so gym customers ask about birthday cakes and squashed orders.
- **`README.md` is out of date.** It still describes the earlier conveyor-belt arcade game with three modes. The description in `package.json` ("endless arcade game") is out of date too.
- **A few leftovers from the old game remain in the code,** such as rotate and cycle keys (`R`, `C`) that do nothing.
