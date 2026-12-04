**FRONTEND DESIGN / ANTI-PATTERN FIELD GUIDE**

# Recognize the pattern. Avoid the default.

<sub>(This header appears at the top of every one of the 10 pages in the PDF; each page holds two anti-patterns.)</sub>

> **How the examples are shown in this file:** every anti-pattern in the PDF has an illustrative wireframe next to it. Each one is recreated below as a text wireframe inside a code block, followed by a **Visual** note describing what text cannot draw (colour, gradients, glow, opacity). Wireframes and Visual notes describe the PDF images; all other text is copied verbatim from the PDF.

---

## 01 — Excessive rounded corners

Do not apply the same oversized border radius to every component.

**WHAT TO LOOK FOR**
Every surface is a capsule.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  (                                         )  │   <- pill-shaped input
│                                               │
│  (  ( ▒▒▒▒▒▒ )   ════════════════════════  )  │   <- capsule card with
│  (               ════════════════════════  )  │      capsule avatar + text lines
│  (               ════════════════          )  │
│                                               │
│  ( ████████████████ )  ( ░░░░░░░░░░░░░░░░ )   │   <- two pill buttons
│                                               │
└───────────────────────────────────────────────┘
```

**Visual:** input, card, avatar and both buttons all use the same full-pill radius. One button is filled steel-blue, the other light gray.

*ANTI-PATTERN / illustrative wireframe*

---

## 02 — Symmetrical three-column grids

Avoid defaulting to generic, equally sized three-column card grids.

**WHAT TO LOOK FOR**
Identical cards flatten the hierarchy.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Features                                     │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  │
│  │ ▢         │  │ ▢         │  │ ▢         │  │
│  │ ═════════ │  │ ═════════ │  │ ═════════ │  │
│  │ ══════    │  │ ══════    │  │ ══════    │  │
│  └───────────┘  └───────────┘  └───────────┘  │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  │
│  │ ▢         │  │ ▢         │  │ ▢         │  │
│  │ ═════════ │  │ ═════════ │  │ ═════════ │  │
│  │ ══════    │  │ ══════    │  │ ══════    │  │
│  └───────────┘  └───────────┘  └───────────┘  │
└───────────────────────────────────────────────┘
```

**Visual:** six identical cards (icon square + two text lines) in a 2 × 3 grid; nothing stands out.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 01 / 10</sub>

---

## 03 — Em dashes and AI copy

Avoid em dashes and stereotypical AI-generated copywriting.

**WHAT TO LOOK FOR**
Formulaic language replaces useful copy.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Unlock your potential                        │
│  Your journey starts here —                   │
│  seamlessly transforming the                  │
│  way you work — effortlessly.                 │
│                                               │
│  [ Get started today ]                        │
└───────────────────────────────────────────────┘
```

**Visual:** large bold heading, body copy with two em dashes, filled steel-blue button.

*ANTI-PATTERN / illustrative wireframe*

---

## 04 — Accent borders

Avoid decorative thick colored borders along one side of information boxes.

**WHAT TO LOOK FOR**
The colored stripe adds no meaning.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  ┃┌──────────────────────────────────────┐    │
│  ┃│ Welcome                              │    │   <- blue left stripe
│  ┃│ ══════════════════                   │    │
│  ┃└──────────────────────────────────────┘    │
│  ┃┌──────────────────────────────────────┐    │
│  ┃│ Quick tip                            │    │   <- brown/orange left stripe
│  ┃│ ══════════════════                   │    │
│  ┃└──────────────────────────────────────┘    │
│  ┃┌──────────────────────────────────────┐    │
│  ┃│ Did you know?                        │    │   <- purple left stripe
│  ┃│ ══════════════════                   │    │
│  ┃└──────────────────────────────────────┘    │
└───────────────────────────────────────────────┘
```

**Visual:** three bordered boxes, each with a thick coloured stripe on the left edge (blue, brown/orange, purple). The colours carry no meaning.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 02 / 10</sub>

---

## 05 — Neon glassmorphism

Avoid neon glassmorphism, frosted glass and transparent glowing containers.

**WHAT TO LOOK FOR**
Effects compete with the content.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│  dark navy background
│▓▓ (purple orb) ╔══════════════════════════╗▓▓▓│
│▓▓              ║  Glass dashboard         ║▓▓▓│  translucent glowing card
│▓▓              ║  ══════════════════════  ║▓▓▓│  with multiple glowing
│▓▓              ║  ══════════════════════  ║▓▓▓│  outlines
│▓▓              ║  ═══════════════         ║▓▓▓│
│▓▓              ║  ( ████████ )            ║▓▓▓│
│▓▓              ╚══════════════════════════╝▓▓▓│
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ (teal orb) ▓▓▓▓▓▓▓▓│
└───────────────────────────────────────────────┘
```

**Visual:** dark navy page, a large purple circle top-left and a teal circle bottom-right behind a semi-transparent purple "frosted glass" card with stacked glowing borders, light text lines and a violet pill button.

*ANTI-PATTERN / illustrative wireframe*

---

## 06 — Unnecessary gradients

Avoid unnecessary gradients on backgrounds, buttons, headings and icons.

**WHAT TO LOOK FOR**
Gradients are applied indiscriminately.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│ (whole background: lavender → aqua gradient)  │
│  ┌─────────────────────────────────────────┐  │
│  │ Welcome back       (purple → teal)      │  │
│  └─────────────────────────────────────────┘  │
│  ┌─────────────────┐   ┌───────────────────┐  │
│  │ (pink → orange) │   │ (purple → teal)   │  │
│  └─────────────────┘   └───────────────────┘  │
│  ┌─────────────────────────────────────────┐  │
│  │ (blue → purple)                         │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘
```

**Visual:** every surface is a different gradient: page background, the "Welcome back" banner, two blocks and a bar. No surface is flat.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 03 / 10</sub>

---

## 07 — Heading and muted subtext

Avoid large bold headings followed by lengthy, low-opacity gray subtext.

**WHAT TO LOOK FOR**
A simple heading becomes a paragraph.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Manage your files                            │   <- large, bold, dark
│  Discover a seamless way to easily            │   <- very faint gray,
│  organize and access all of your              │      hard to read
│  important documents in one                   │
│  convenient and intuitive place.              │
│                                               │
│  ┌─────────────────────────────────────────┐  │
│  │ Search files                            │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘
```

**Visual:** heading is large and dark; the four-line subtext is pale, low-contrast gray.

*ANTI-PATTERN / illustrative wireframe*

---

## 08 — Card for everything

Avoid wrapping every piece of content inside a bordered card.

**WHAT TO LOOK FOR**
Even ordinary list rows are boxed.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Settings                                     │
│  ┌─────────────────────────────────────────┐  │
│  │ Account                               > │  │
│  └─────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────┐  │
│  │ Notifications                         > │  │
│  └─────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────┐  │
│  │ Privacy                               > │  │
│  └─────────────────────────────────────────┘  │
│  ┌─────────────────────────────────────────┐  │
│  │ Language                              > │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘
```

**Visual:** each simple settings row is its own rounded, bordered card.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 04 / 10</sub>

---

## 09 — Nested cards

Avoid nested cards and unnecessary layers of containers.

**WHAT TO LOOK FOR**
Multiple frames surround one item.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│ ┌───────────────────────────────────────────┐ │
│ │ ┌───────────────────────────────────────┐ │ │
│ │ │ ┌───────────────────────────────────┐ │ │ │
│ │ │ │ ┌───────────────────────────────┐ │ │ │ │
│ │ │ │ │ Account balance               │ │ │ │ │
│ │ │ │ │ $ 240.00                      │ │ │ │ │
│ │ │ │ └───────────────────────────────┘ │ │ │ │
│ │ │ └───────────────────────────────────┘ │ │ │
│ │ └───────────────────────────────────────┘ │ │
│ └───────────────────────────────────────────┘ │
└───────────────────────────────────────────────┘
```

**Visual:** four nested rounded frames (alternating gray and white) around a single value.

*ANTI-PATTERN / illustrative wireframe*

---

## 10 — Decorative icon containers

Avoid placing every icon inside a colored circle or rounded square.

**WHAT TO LOOK FOR**
Icon backgrounds dominate the list.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  [ @ ]  Account          (light blue tile)    │
│  [ # ]  Messages         (pink tile)          │
│  [ + ]  Calendar         (mint green tile)    │
│  [ * ]  Settings         (peach tile)         │
└───────────────────────────────────────────────┘
```

**Visual:** every icon sits on its own pastel rounded-square tile, each a different colour.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 05 / 10</sub>

---

## 11 — Pills and badges

Avoid excessive pill-shaped buttons, badges, labels and tags.

**WHAT TO LOOK FOR**
Everything becomes a chip.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Explore                                      │
│  ( All      )  ( Popular  )  ( New      )     │
│  ( Featured )  ( Trending )  ( Top      )     │
│  ( Food     )  ( Healthy  )  ( Local    )     │
│  ( Quick    )  ( Easy     )  ( Fresh    )     │
└───────────────────────────────────────────────┘
```

**Visual:** twelve identical gray pill chips in a 4 × 3 grid.

*ANTI-PATTERN / illustrative wireframe*

---

## 12 — Decorative background blobs

Avoid decorative background blobs, floating orbs and abstract gradient shapes.

**WHAT TO LOOK FOR**
Decoration distracts from the task.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│ (big lavender                    (pink orb)   │
│  circle)                                      │
│              Your workspace                   │
│              [ ████████ ]                     │
│                                  (big pale-   │
│   (peach orb)                     blue circle)│
└───────────────────────────────────────────────┘
```

**Visual:** soft pastel circles (lavender, pink, pale blue, peach) floating behind a centred heading and button; the large ones are cropped by the frame edges.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 06 / 10</sub>

---

## 13 — Excessive whitespace and padding

Avoid excessive whitespace, padding and oversized components that reduce information density.

**WHAT TO LOOK FOR**
One small action occupies an entire panel.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────┐  │
│  │ ┆ Empty padding                       ┆ │  │
│  │ ┆                                     ┆ │  │
│  │ ┆              Add item               ┆ │  │
│  │ ┆             [ Add + ]               ┆ │  │
│  │ ┆                                     ┆ │  │
│  │ ┆                                     ┆ │  │
│  └─────────────────────────────────────────┘  │
└───────────────────────────────────────────────┘
```

**Visual:** a large panel holding only a small heading and button; red dashed lines and the red "Empty padding" label mark the wasted space.

*ANTI-PATTERN / illustrative wireframe*

---

## 14 — Generic hero sections

Avoid default centered headlines, subtitles and two CTA buttons.

**WHAT TO LOOK FOR**
The familiar template ignores the product.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│                   WELCOME                     │
│            Build something great              │
│        Everything you need to succeed         │
│            in one powerful place.             │
│                                               │
│      [ Get started ]    [ Learn more ]        │
└───────────────────────────────────────────────┘
```

**Visual:** everything centred; eyebrow label, huge bold headline, gray subtitle, one filled steel-blue button and one outlined button.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 07 / 10</sub>

---

## 15 — Repetitive feature blocks

Avoid repetitive icon-heading-description layouts across multiple sections.

**WHAT TO LOOK FOR**
Every feature uses the same composition.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  [+]  Fast performance                        │
│       ══════════════════════════════          │
│       ════════════════════                    │
│                                               │
│  [+]  Easy integration                        │
│       ══════════════════════════════          │
│       ════════════════════                    │
│                                               │
│  [+]  Secure by design                        │
│       ══════════════════════════════          │
│       ════════════════════                    │
└───────────────────────────────────────────────┘
```

**Visual:** three identical rows of icon tile + bold heading + two description lines.

*ANTI-PATTERN / illustrative wireframe*

---

## 16 — Glow and artificial elevation

Avoid unnecessary glow effects, drop shadows and artificial elevation.

**WHAT TO LOOK FOR**
Shadows overpower the controls.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│                                               │
│          ░░░░░░░░░░░░░░░░░░░░░░░░             │
│          ░░ ┌──────────────────┐ ░░           │
│          ░░ │     Continue     │ ░░   <- glow │
│          ░░ └──────────────────┘ ░░           │
│          ░░░░░░░░░░░░░░░░░░░░░░░░             │
│                                               │
└───────────────────────────────────────────────┘
```

**Visual:** an indigo "Continue" button surrounded by a thick, wide light-blue glow/shadow halo that is bigger than the button itself.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 08 / 10</sub>

---

## 17 — Gradient and highlighted text

Avoid gradient-colored text and randomly highlighted words within headings.

**WHAT TO LOOK FOR**
Decorative emphasis interrupts the message.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  Make your                                    │
│  ideas come alive      <- purple→blue→teal    │
│  ▐Beautifully.▌        <- highlighted chip    │
│                                               │
│  ════════════════════════════════════         │
│  ════════════════════════════════════         │
│  ══════════════════════════                   │
└───────────────────────────────────────────────┘
```

**Visual:** "Make your" is dark; "ideas come alive" is gradient-coloured (purple, blue, teal); "Beautifully." is purple text on a lavender highlight box.

*ANTI-PATTERN / illustrative wireframe*

---

## 18 — Generic marketing and micro-labels

Avoid generic marketing phrases, unnecessary micro-labels and explanations of self-explanatory features.

**WHAT TO LOOK FOR**
Labels and slogans bury the actual action.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│  YOUR JOURNEY STARTS HERE                     │
│  Empower your day                             │
│  Unlock a seamless experience.                │
│                                               │
│  ACTION CENTER                                │
│  Create account                               │
│  Create an account to get started.            │
│  [ Create account ]                           │
└───────────────────────────────────────────────┘
```

**Visual:** small blue uppercase micro-labels, a slogan heading and filler subtitle stacked above the single real action, whose label is repeated three times.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 09 / 10</sub>

---

## 19 — Excessive animation

Avoid excessive entrance animations, hover scaling and decorative motion.

**WHAT TO LOOK FOR**
Multiple elements move without purpose.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│                   ┌───────┐                   │
│  ┌───────┐        │ ═════ │        ┌───────┐  │
│  │ ═════ │        │ ═════ │        │ ═════ │  │
│  │ ═════ │        └───────┘        │ ═════ │  │
│  └───────┘        ┆   ^   ┆        └───────┘  │
│  ┆   ^   ┆        └┄┄┄┄┄┄┄┘        ┆   ^   ┆  │
│  └┄┄┄┄┄┄┄┘                         └┄┄┄┄┄┄┄┘  │
│                                               │
│  Slide in       Scale up       Bounce         │
└───────────────────────────────────────────────┘
```

**Visual:** three cards, each offset from a dashed "start position" outline with a red ^ arrow showing upward movement; red labels name the animations.

*ANTI-PATTERN / illustrative wireframe*

---

## 20 — Uniform page templates

Avoid defaulting to identical typography, spacing, components and layouts across every page.

**WHAT TO LOOK FOR**
Different tasks receive identical layouts.

```
┌───────────────────────────────────────────────┐
│ ● ● ●                                         │
├───────────────────────────────────────────────┤
│ ┌───────────┐   ┌───────────┐   ┌───────────┐ │
│ │ Home      │   │ Settings  │   │ Reports   │ │
│ │ ═════════ │   │ ═════════ │   │ ═════════ │ │
│ │ ══════    │   │ ══════    │   │ ══════    │ │
│ │ ┌───────┐ │   │ ┌───────┐ │   │ ┌───────┐ │ │
│ │ └───────┘ │   │ └───────┘ │   │ └───────┘ │ │
│ │ ┌───────┐ │   │ ┌───────┐ │   │ ┌───────┐ │ │
│ │ └───────┘ │   │ └───────┘ │   │ └───────┘ │ │
│ │ ┌───────┐ │   │ ┌───────┐ │   │ ┌───────┐ │ │
│ │ └───────┘ │   │ └───────┘ │   │ └───────┘ │ │
│ │ [███████] │   │ [███████] │   │ [███████] │ │
│ └───────────┘   └───────────┘   └───────────┘ │
└───────────────────────────────────────────────┘
```

**Visual:** three pages (Home, Settings, Reports) with exactly the same structure: title, two text lines, three gray boxes, one steel-blue button.

*ANTI-PATTERN / illustrative wireframe*

<sub>Use these rules with judgment; examples intentionally exaggerate the issue. — 10 / 10</sub>
