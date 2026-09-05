---
name: FAST EDUCATION
description: A dark timetable board — filled schedule cells, hairline rules and tabular numerals — for an online IELTS / SAT / English school.
colors:
  ink: "#0a0c11"
  ink-2: "#10131b"
  blue: "#2440ff"
  blue-deep: "#1a2fc4"
  lime: "#d8ff3e"
  paper: "#f4f4f1"
  chalk: "#ffffff"
  muted: "#a6adc4"
  muted-blue: "#d5dcff"
  muted-paper: "#55585f"
  rule: "#232838"
  rule-strong: "#39405a"
  rule-paper: "#cfcfc9"
  alert: "#c8102e"
  print-ink: "#000000"
typography:
  display:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(2.1rem, 7vw, 5.25rem)"
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: "-0.035em"
    fontVariation: "'SHRP' 100"
  headline:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(2rem, 5.2vw, 3.75rem)"
    fontWeight: 700
    lineHeight: 0.92
    letterSpacing: "-0.035em"
    fontVariation: "'SHRP' 100"
  price:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "2.125rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.035em"
    fontFeature: "'tnum' 1"
  h2:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.035em"
    fontVariation: "'SHRP' 100"
  h3:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.035em"
    fontVariation: "'SHRP' 100"
  h4:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.035em"
    fontVariation: "'SHRP' 100"
  lead:
    fontFamily: "Golos Text, system-ui, -apple-system, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  body:
    fontFamily: "Golos Text, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  small:
    fontFamily: "Golos Text, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  micro:
    fontFamily: "Golos Text, system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Geologica, Arial Narrow, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.16em"
    fontVariation: "'SHRP' 100"
rounded:
  none: "0"
spacing:
  rail: "76px"
  gutter-sm: "20px"
  gutter-md: "32px"
  gutter-lg: "56px"
  section-y: "56px"
  section-y-lg: "80px"
  slot-90: "108px"
  slot-60: "72px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.chalk}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 24px"
  button-primary-hover:
    backgroundColor: "#3350ff"
  button-primary-active:
    backgroundColor: "{colors.blue-deep}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 24px"
  button-outline-hover:
    backgroundColor: "#161a26"
  button-lime:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "16px 24px"
  button-lime-hover:
    backgroundColor: "#e4ff6b"
  button-on-paper:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "20px 32px"
  button-on-paper-hover:
    backgroundColor: "{colors.blue}"
  input-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "14px 16px"
    width: "100%"
  choice-chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "14px 20px"
  choice-chip-selected:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.paper}"
  lesson-cell-90:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
    height: "{spacing.slot-90}"
  lesson-cell-60:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
    height: "{spacing.slot-60}"
  lesson-cell-foreign:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "12px 16px"
    height: "{spacing.slot-60}"
  nav-link:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 20px"
  nav-link-hover:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.chalk}"
---

# Design System: FAST EDUCATION

## Overview

**Creative North Star: "The Timetable Board"**

The page is a schedule pinned to a dark wall. Not a page decorated with a schedule motif — the timetable is the structural material: an hour column runs down the left edge, weekday headers run across the top, and lessons occupy real cells sized to their real length. Every section below the first screen is another row of that same board, identified by a name set vertically in the hour column rather than by a heading stacked above a heading.

The system is built from three things and refuses everything else: filled fields, 1px hairlines, and tabular numerals. Colour is not applied as an accent on top of a neutral layout; colour *is* the layout. Electric blue and acid lime arrive as whole cells and whole regions, and the paper tone takes over two entire sections when the page needs to feel like a printed report rather than a board. There are no cards, no shadows, no gradients, no glass, and no rounded corners anywhere — a corner radius of zero is not a stylistic preference here, it is what makes a grid read as a grid.

Density is high and legibility is the brand: labels are 11px display type tracked out to 0.16em, body copy is capped at 68 characters, and every number that could make a column shift is set in tabular figures. The one authored motion moment is the board filling itself in; everything else is sub-200ms feedback that a control registered your input.

**Key Characteristics:**
- Zero corner radius on every element, including the focus ring
- 1px hairline rules as the only separator; no shadows, no gradients, no glass
- Colour used as filled fields and whole regions, never as decorative accent
- A left rail of 76px that names each section vertically, in place of kickers
- Tabular numerals on every hour, price, duration and step number
- Eight named type steps, each carrying its own line-height; no arbitrary sizes
- Display face and label face are the same family at two extremes of size and tracking
- One motion moment (the schedule filling), then only state feedback under 200ms

## Colors

A dark board of near-black blues, cut by two saturated fields — electric blue and acid lime — and one warm-neutral paper tone that takes over whole sections.

### Primary
- **Electric Blue** (`{colors.blue}`): The brand colour and the page's primary field. It fills the hero's diagnostic cell, the 90-minute IELTS blocks, the entire final-call section, the primary button, and the selected state of every form chip. As a small form it appears only as a solid square marker (6px bullets, 12px legend chips, the 12px logo mark) or as a 1px underline on links and a 2px underline marking a 60-minute block. It is never a glow, a tint of itself, or a gradient.
- **Pressed Blue** (`{colors.blue-deep}`): The `:active` state of any blue-filled control. It exists for the moment of the press and nowhere else.

### Secondary
- **Acid Lime** (`{colors.lime}`): The second field colour, and it carries one meaning consistently: *foreign teacher / Intensive*. It fills the one General English cell taught by a foreign teacher, the six seat-count marks in the hero, the Intensive marker in the tempo comparison, and the secondary CTA on the plans outro. It is also the site-wide focus ring and the text-selection colour, so the interface's own attention colour matches the board's second field.

### Tertiary
- **Paper** (`{colors.paper}`): Not a card background — a whole-section ground. Two sections are set on paper (the Why section and the lead form / success screen), inverting the page to dark-on-light, and they carry the report-like content: the six numbered gains and the form the visitor fills in.

### Neutral
- **Board Ink** (`{colors.ink}`): The page ground, the browser theme colour, and the colour of the shutter that retracts off the schedule cells.
- **Adjacent Ink** (`{colors.ink-2}`): One step up from the ground, used to alternate section rows so consecutive sections read as separate cells, and as the fill of the 60-minute lesson blocks and the modal panel.
- **Chalk** (`{colors.chalk}`): Headlines and primary text on any dark ground.
- **Blue-Tinted Muted** (`{colors.muted}`): Secondary text on the ink ground (8.8:1).
- **Pale Blue Muted** (`{colors.muted-blue}`): Secondary text on a blue field (4.8:1).
- **Paper Muted** (`{colors.muted-paper}`): Secondary text and input placeholders on paper (6.6:1).
- **Hairline** (`{colors.rule}`): The default 1px rule between every cell, row and list item on dark grounds.
- **Strong Hairline** (`{colors.rule-strong}`): The 1px rule where a boundary must be found rather than merely felt — outlined buttons, the modal frame, registration marks, the scrolled header edge, the scrollbar thumb.
- **Paper Hairline** (`{colors.rule-paper}`): The same rule on paper grounds, including input borders at rest.
- **Alert** (`{colors.alert}`): Field errors and the required-field asterisk on paper (5.3:1). It is a text and 1px-border colour only; it never fills anything.
- **Print Ink** (`{colors.print-ink}`): Print only. Under `@media print` the board inverts to a white ground (chalk's own value) with pure black text, so the schedule prints as what it depicts — a paper timetable. Black exists nowhere else: on screen the darkest value in the system is board ink, which is a blue, not a black.

### Named Rules

**The Filled Field Rule.** Blue and lime are grounds, not accents. They fill whole cells, whole sections and whole controls. Where they appear small, they appear as a solid square or a hairline of the system's own weight — never as a glow, a soft tint, or a gradient of themselves.

**The Blue Is Not Small Text Rule.** Electric blue on the ink ground measures 3:1. That is enough for a filled field and for large display type, and not enough for anything smaller. Small text on ink is chalk or the muted tint; blue as text appears only on paper, where it measures 5.8:1 and is also the focus-ring colour.

**The Tinted Muted Rule.** Secondary text is never neutral grey. Each ground has exactly one secondary tone, tinted toward that ground's own hue: `muted` on ink, `muted-blue` on blue, `muted-paper` on paper. Pick by ground, not by taste.

**The Lime Means One Thing Rule.** Acid lime marks the foreign teacher and the Intensive tier, and it marks the interface's own focus and selection. It is never used to decorate a heading or brighten a section that means neither.

**The No Black Rule.** On screen the darkest value in the system is board ink (`{colors.ink}`), a near-black blue. Pure black appears exactly once, inside `@media print`, where the board becomes a printed sheet. Never reach for `#000` on a screen surface.

## Typography

**Display Font:** Geologica (with Arial Narrow, system-ui)
**Body Font:** Golos Text (with system-ui, -apple-system)
**Label Font:** Geologica at 11px, tracked to 0.16em, uppercase

**Character:** Two Cyrillic-native families. Geologica is run at its sharpest optical setting (`SHRP` 100) and negative tracking (-0.035em) so the display type reads as cut rather than drawn; Golos Text underneath is plain, even, and unremarkable on purpose — it is the handwriting on the board, not the board.

The type system has two tiers, and every piece of text on the page belongs to one of them: a **fixed ramp of eight named steps** declared in `@theme`, each carrying its own line-height, and a **fluid display tier** above the ramp for the handful of headings that must scale with the viewport. There is no third tier — no arbitrary sizes, anywhere.

### Hierarchy

**The fluid display tier** (`u-display`, 700, `SHRP 100`, -0.035em, line-height 0.92, `text-wrap: balance`). Six headings scale with the viewport, each clamped to its own ground and its own line length. They are the only sizes in the system expressed as `clamp()`:
- **Display** (`clamp(2.1rem, 7vw, 5.25rem)`, `clamp(2.5rem, 6vw, 5.25rem)` above `lg`): The single `h1`, set across the schedule as if taped over it. One per page, closed on large screens by a solid blue square on the baseline.
- **Headline** (`clamp(2rem, 5.2vw, 3.75rem)`): The `H2` helper — every section heading. The final-call section widens to `clamp(2.2rem, 6.5vw, 4.75rem)`, the lead form narrows to `clamp(1.9rem, 4vw, 2.75rem)`, the success screen to `clamp(1.9rem, 5vw, 3rem)`, and the modal's own heading to `clamp(1.8rem, 5vw, 2.6rem)`.

**The fixed ramp** — eight steps, `--text-micro` through `--text-price`, applied as `text-micro` … `text-price`. Line-height is part of the step, not a decision made at the call site:
- **Price** (2.125rem / 1, tabular): Prices in the plans table. The largest fixed step and the only one that is always tabular.
- **H2** (2rem / 1.05): The largest fixed heading step — used where a heading must not scale, as in the Standard / Intensive comparison columns.
- **H3** (1.5rem / 1.15): Programme names, direction names, sub-headings inside a section, the hero's diagnostic-cell display line.
- **H4** (1.25rem / 1.25): Small sub-headings — diagnostic steps, study-flow steps, teacher names — and the final-call section's opening paragraph.
- **Lead** (1.0625rem / 1.6): The opening paragraph of a section, direction summaries, FAQ questions. The step that says "start here".
- **Body** (1rem / 1.6): Running copy, FAQ answers, input text, list rows on paper.
- **Small** (0.875rem / 1.55): The workhorse — ruled list rows, table cells, board-cell captions, notes, footer links. Used more than twice as often as any other step.
- **Micro** (0.8125rem / 1.5): Field errors, consent text, legal strip, chips and badges, placeholder notes.

**Label** (`u-label`, 500, 11px, 0.16em, uppercase) sits outside the ramp with its own fixed size, because it is a fitting rather than a text size: nav items, rail markers, buttons, form labels, day headers, hour markers, legend text, chips. It is the display face reduced and tracked out, not a separate typeface.

The ramp is family-agnostic. Steps `h2`–`h4` and `price` are set in the display face and `lead`–`micro` in the body face by convention, not by rule — the final-call section sets its opening paragraph at `text-h4` in the body face.

### Named Rules

**The Eight Steps Rule.** Every fixed size on the page is one of the eight named ramp steps, and every step brings its own line-height. An arbitrary `text-[…rem]` is a defect, not a decision. The only sizes outside the ramp are the six fluid `clamp()` display headings and the fixed 11px label.

**The Ramp Wins Rule.** `.u-body` sets its font-size through a zero-specificity `:where(.u-body)` rule and keeps only its line-height and 68ch measure on the class itself. That is what lets a ramp utility override the body class on the same element — so `u-body text-lead` reads as written, and the measure survives.

**The No Kicker Rule.** Nothing sits above a heading. No eyebrow, no kicker, no small caps label introducing an `h2`. A section's identity lives in the vertical rail to its left; the heading carries itself.

**The Tabular Rule.** Every figure that shares a column with another figure is tabular: `time`, `th`, `td`, `[data-price]`, and anything marked `.tnum`. Hours, minutes, prices, lesson counts, step numbers, ages.

**The One Headline Rule.** The page has exactly one `h1`, and it lives in the schedule grid rather than in a hero band above it.

## Layout

The page is one 1440px-max board, centred, with a hairline running down its left edge on large screens. Two grid systems compose it.

**The section row.** Every section below the hero is a schedule row: a `76px` rail on the left holding the section's name in vertical writing mode (`writing-mode: vertical-rl`), a 1px rule dividing it from the content, and the content in the remaining column. Below the `md` breakpoint the rail is removed entirely rather than being demoted into a heading. Section grounds alternate ink / adjacent-ink / paper / blue so that consecutive rows read as consecutive cells.

**The board.** The hero is a `76px + 6 equal columns` grid: hour rail, six weekday columns, three hour rows. The headline, lede, primary action and seat-count cell all occupy real cells of that grid — the primary action is *inside* a filled blue cell, never floating over the grid. Below `lg` the same DOM reflows into a single stack via `lg:contents` on the row wrappers; there is one markup for both, never two copies.

**Duration as height.** A grid row is one 90-minute slot at `108px`. A 60-minute lesson fills two thirds of it at `72px`, leaving visible ink below. Lesson length is legible as size before it is legible as a caption.

**Rhythm.** Horizontal gutters step `20px → 32px → 56px` (`px-5 / sm:px-8 / lg:px-14`); section vertical padding steps `56px → 80px`. Inside the board, cells run tighter (`16px` horizontal, `12px` vertical) because a cell is not a card. Breakpoints are the Tailwind defaults actually used: `sm` 640px, `md` 768px (rail appears), `lg` 1024px (board becomes a matrix, nav becomes horizontal). The header is sticky at `z-80`, 88px of scroll padding is reserved for it, and its bottom rule steps from `rule` to `rule-strong` once the page has scrolled 8px.

### Named Rules

**The One Board Rule.** The desktop matrix and the mobile stack are the same DOM reflowed with `lg:contents`. Never ship a second copy of the schedule for small screens.

**The Rail Names It Rule.** A section's identity is set vertically in the 76px rail. If the rail is not available (below `md`), the identity is dropped, not relocated above the heading.

**The Duration Is Size Rule.** On the board, time is height. A 90-minute block is 108px; a 60-minute block is 72px. Never equalise the blocks and label the difference instead.

## Elevation & Depth

There are no shadows in this system — not one `box-shadow`, not one `drop-shadow`, not one gradient. Depth is made by exactly two devices: a 1px hairline, and a change of ground colour. A section feels forward because its ground stepped from `#0a0c11` to `#10131b`, or because it inverted to paper; a cell feels filled because it *is* filled. The modal is the only thing that stacks, and it stacks by covering: a flat 85%-opacity ink veil, then a panel on the adjacent-ink ground framed by a single strong hairline and four registration crosshairs. No blur behind it, no lift under it.

### Named Rules

**The Flat Board Rule.** Surfaces never lift. If an element needs to separate from its neighbour, change its ground or draw a hairline — those are the only two moves available.

**The No Glass Rule.** No frosted panels, no translucent materials, no backdrop blur as a surface treatment. Overlays are flat opacity over the ink ground.

## Shapes

**Zero radius, everywhere.** Buttons, inputs, chips, the modal, the veil, the focus ring: `border-radius: 0` without exception. Nothing in this world is rounded, and the focus ring explicitly resets its own radius so no browser default sneaks a curve in.

**Hairlines only.** Borders are 1px. Two strokes are heavier, and both are meaningful rather than decorative: the 2px lime focus ring at 2px offset, and the 2px blue underline that marks a 60-minute block along the bottom of its cell.

**Registration marks.** An 11px crosshair (two 1px strokes crossing) sits at each corner of the framed paper plates, the success plate, and the modal panel — printer's furniture, the same fitting a printed sheet carries. They are decorative only in the sense that a crop mark is: they say "this is a plate", and they appear only on framed plates.

**Squares as markers.** Every marker in the system is a rectangle: 6px bullet squares in lists, 8px outlined squares in the audience list, 10px squares in the tempo comparison, 12px legend chips and logo mark, 20×10px bars for the six seats, and a 0.62em blue square closing the headline. There is no circle, no dot, no chevron-as-bullet anywhere.

**Two drawn icons.** An arrow and a plus/minus, both 14px, both `stroke-width: 1.5`, both drawn from the same 16px box. The select's chevron is drawn in the same hand rather than left to the browser. No icon library, no glyph fonts.

## Components

### Buttons
- **Shape:** Rectangular, zero radius (`0`), with `inline-flex` centring and a 12px gap to the trailing arrow.
- **Primary:** Blue field, chalk text, 11px label type, `16px 24px` padding. Hover lifts the field to `#3350ff`; active drops it to pressed blue.
- **Outline:** Transparent on a strong hairline, chalk text. Hover brightens the border to chalk and washes the ground to `#161a26`; active settles to adjacent ink.
- **Lime:** Lime field, ink text, for the second-choice action beside a primary one.
- **On paper:** Ink field, paper text at `20px 32px` — the form's submit button. Hover flips the field to blue. Disabled drops to 50% opacity and removes pointer events, and the label changes to say what is happening ("Отправляем…").
- **Focus:** The site-wide 2px lime ring at 2px offset — except inside a lime field, where the ring inverts to ink, and on paper, where it inverts to blue.
- **Transitions:** Colour only, 150ms, on the sharp `ease-out` curve. Buttons never scale, translate, or shadow. The only movement is the trailing arrow sliding 4px right on the hero's diagnostic cell.

### Chips
- **Style:** 11px label type, `14px 20px`, 1px paper hairline, transparent ground. Used for the form's direction and channel choices, for programme tier badges, and for the direction module list.
- **State:** Selected fills blue with paper text and a blue border. Unselected hover darkens the border to ink. The real radio input is stretched invisibly across the label so the whole chip is the hit target, and `has-[:focus-visible]` puts the blue ring on the chip itself.

### Cards / Containers
This system has no cards. Content sits directly on section grounds, divided by hairlines. Where a boundary is genuinely needed, the build uses a **plate**: a 1px frame (`rule-strong` on dark, ink on paper), zero radius, no shadow, registration crosshairs at the corners, and `28px–48px` of internal padding. Plates appear three times — the six-gains block, the plans outro, the success screen — and never as the page's structure.

### Inputs / Fields
- **Style:** Transparent ground on a 1px paper hairline, ink text at the `body` step, `14px 16px` padding, zero radius. Placeholders run at full opacity in paper-muted (a 70%-opacity placeholder measured 3.2:1 and was rejected).
- **Focus:** The border shifts to blue and the blue focus ring appears outside it. No glow, no ground change.
- **Error:** Border and message both in alert red; the message is `role="alert"` at the `micro` step directly under the field, and submitting an invalid form moves focus to the first offending field.
- **Selects:** `appearance: none` with a hand-drawn 12px chevron at the right edge, so no system widget enters the world.

### Navigation
- **Header:** Sticky, full-width, ink at 95%, one hairline at the bottom that strengthens after 8px of scroll. Items are 11px labels in muted, divided by vertical hairlines, filling the header's full height — hover washes the item to adjacent ink and the text to chalk. The last item is the primary blue button, occupying its own cell at the right edge.
- **Mobile:** The nav collapses to a word — "Меню" / "Закрыть" — beside a three-line mark whose bars rotate into an X over 200ms. The open panel is a full-width stack of hairline-divided rows on the ink ground, ending in a full-width primary button. Body scroll locks while it is open; Escape closes it.
- **Footer:** The same nav as hairline-divided rows, links underlined by the 1px blue rule that thickens to 2px on hover.

### Modal
Bottom-aligned on phones, centred above `sm`. Flat 85% ink veil, a panel on adjacent ink framed by a strong hairline with registration crosshairs, and a 48×48 close square notched into its top-right corner with two hairlines on its inner edges (hover fills it blue). It enters by rising 12px and scaling from 0.985 over 240ms and leaves the same way in 180ms. Focus is trapped inside it, Escape closes it, and focus returns to the trigger.

### The Timetable Board
The signature component and the page's first screen. A `76px + 6` grid: hour rail down the left, weekday labels across the top, and lesson blocks in real cells. A block's ground states its kind — blue for IELTS, lime for the foreign-teacher lesson, adjacent ink with a 2px blue underline for the 60-minute SAT and General blocks — and its height states its length (108px for 90 minutes, 72px for 60). Each block carries a label, a section name, and its duration in tabular figures.

**The One Moment Rule.** The board has exactly one authored animation: each coloured cell is *already filled*, and a shutter in the ground colour covers it and then retracts, `scaleX(1) → 0` from `right center`, 460ms on the sharp curve, staggered 45ms per cell across the grid. The cell's text is legible from the very first frame — the shutter only uncovers, it never draws content in. Under `prefers-reduced-motion` the shutter is removed from the layout entirely (`display: none`), never frozen mid-cover, so the board simply arrives full. Every other transition on the page is colour or transform feedback at 150–200ms.

### Browser Surfaces
The system themes what the browser would otherwise theme itself. Text selection is lime on ink. The caret is lime. Scrollbars are 10px, ink track, strong-hairline thumb inset 3px, turning blue on hover, with `scrollbar-color` set for Firefox. Links carry a 1px blue rule drawn as a background gradient that grows to 2px on hover — never `text-decoration`. Under print, the board becomes white paper with black ink.

## Do's and Don'ts

### Do:
- **Do** treat blue and lime as grounds: fill a cell, a section, or a control with them.
- **Do** give every section a vertical name in the 76px rail and let the `h2` stand alone.
- **Do** set every hour, price, duration and index in tabular figures.
- **Do** size text with one of the eight ramp steps (`text-micro` … `text-price`) and let the step supply the line-height.
- **Do** reach for `clamp()` only for a display-scale heading that must respond to the viewport, and clamp it to its own ground and measure.
- **Do** separate things with a 1px hairline and a change of ground colour — those are the two depth tools.
- **Do** pick the secondary text tone from the ground: `muted` on ink, `muted-blue` on blue, `muted-paper` on paper.
- **Do** encode a duration as a height on the board (108px per 90-minute slot, 72px for 60).
- **Do** draw any new icon at 14px in a 16px box with `stroke-width: 1.5`, in the same single-weight hand as the arrow.
- **Do** invert the focus ring on coloured grounds: ink inside `.on-lime`, blue inside `.on-paper`.
- **Do** keep new motion to colour or 4px transform feedback under 200ms.

### Don't:
- **Don't** round a corner. Zero radius applies to buttons, inputs, chips, modals, plates and the focus ring alike.
- **Don't** add a shadow, a gradient, a glow, or a backdrop blur. There are none in this system.
- **Don't** build page structure out of cards. Content sits on grounds and is divided by rules.
- **Don't** put a kicker, eyebrow, or small-caps label above a heading.
- **Don't** write an arbitrary font size (`text-[0.94rem]` and its kind). If a size is missing from the ramp, add a named step to `@theme`, with its line-height.
- **Don't** use `#000` on a screen surface; board ink is this system's black.
- **Don't** set small text in blue on the ink ground — 3:1 is a field ratio, not a text ratio.
- **Don't** use neutral grey for secondary text; the muted tones are tinted to their ground on purpose.
- **Don't** give lime a second meaning. It marks the foreign teacher, the Intensive tier, and interface focus.
- **Don't** duplicate the schedule markup for mobile; reflow the one DOM with `lg:contents`.
- **Don't** animate content into existence. Any reveal uncovers already-rendered, already-legible text, and disappears under `prefers-reduced-motion`.
- **Don't** ship a browser default into the world: no system select chevron, no untinted scrollbar, no `text-decoration` underline.
