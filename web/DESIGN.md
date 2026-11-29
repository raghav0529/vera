---
name: VERA
description: A research desk on a phone. Graphite ink on flat white sheets over a warm grey desk, hairline rules, one ink-blue accent, and management's own words set apart in a text serif.
colors:
  desk: "#f2f1ee"
  sheet: "#ffffff"
  sheet-inset: "#f6f5f2"
  hairline: "#e4e2dd"
  hairline-strong: "#cdcac3"
  graphite: "#1a1d21"
  ink-secondary: "#545a61"
  ink-meta: "#6b7077"
  ink-blue: "#1f3f99"
  ink-blue-on: "#ffffff"
  ink-blue-wash: "#e9eef9"
  ink-blue-line: "#c5d1ee"
  gain: "#12703f"
  gain-wash: "#e3f2e8"
  loss: "#b3261e"
  loss-wash: "#fbe9e6"
  amber: "#8a5300"
  amber-wash: "#f8eed9"
typography:
  display:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.022em"
    fontFeature: "tnum lnum"
  figure:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.016em"
    fontFeature: "tnum lnum"
  h1:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.016em"
  headline:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.004em"
  body:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.35
  meta:
    fontFamily: "IBM Plex Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.012em"
  said:
    fontFamily: "Source Serif 4, ui-serif, Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
rounded:
  sheet: "10px"
  inner: "6px"
  chip: "4px"
  control: "8px"
  segment: "9px"
  dialog-top: "12px"
spacing:
  gutter: "16px"
  stack: "12px"
  row-y: "14px"
  section-gap: "28px"
  target: "44px"
  tabbar: "60px"
  column: "460px"
  column-wide: "640px"
components:
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.sheet}"
    padding: "16px"
  sheet-inset:
    backgroundColor: "{colors.sheet-inset}"
    rounded: "{rounded.inner}"
    padding: "10px 12px"
  button-primary:
    backgroundColor: "{colors.ink-blue}"
    textColor: "{colors.ink-blue-on}"
    typography: "{typography.small}"
    rounded: "{rounded.control}"
    padding: "6px 16px"
    height: "44px"
  button-line:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
    height: "44px"
  button-soft:
    backgroundColor: "{colors.sheet-inset}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.control}"
    padding: "6px 16px"
    height: "44px"
  chip:
    backgroundColor: "{colors.sheet-inset}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.meta}"
    rounded: "{rounded.chip}"
    padding: "2px 8px"
  chip-gain:
    backgroundColor: "{colors.gain-wash}"
    textColor: "{colors.gain}"
    rounded: "{rounded.chip}"
  chip-loss:
    backgroundColor: "{colors.loss-wash}"
    textColor: "{colors.loss}"
    rounded: "{rounded.chip}"
  chip-amber:
    backgroundColor: "{colors.amber-wash}"
    textColor: "{colors.amber}"
    rounded: "{rounded.chip}"
  segmented-track:
    backgroundColor: "{colors.sheet-inset}"
    rounded: "{rounded.segment}"
    padding: "3px"
  segmented-cell:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.inner}"
    height: "44px"
  tab-bar:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-secondary}"
    height: "60px"
  tab-bar-current:
    textColor: "{colors.ink-blue}"
  citation:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    padding: "4px 8px 4px 4px"
  quote:
    backgroundColor: "{colors.sheet-inset}"
    textColor: "{colors.graphite}"
    typography: "{typography.said}"
    rounded: "{rounded.inner}"
    padding: "12px"
  bottom-sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.dialog-top}"
    padding: "0 20px 24px"
---

# Design System: VERA

## Overview

**Creative North Star: "The Research Desk"**

VERA is a research desk, not a banking app. The page is a warm grey desk (#f2f1ee); the work lies on it as flat white sheets with one hairline border and 10px corners. Hierarchy comes from type, rules and alignment, never from floating, glowing or dark promotional cards. A filing list is rows inside one sheet, divided by hairlines; it is not a stack of separate cards.

The voice is calm, exact and plain. Graphite ink carries the text, and a single ink blue marks what you can act on and where you are. Green, red and amber are signal colors and appear only on numbers and verdicts. Two voices are kept visually apart: everything VERA says is in IBM Plex Sans, and management's verbatim words are in Source Serif 4. When the reader sees the serif, they are reading the company, not VERA.

Motion is state, not choreography. Presses answer instantly, indicators slide, sheets follow the finger, and stored data never counts up or staggers in. The app is read on a phone in short sessions, in light or dark, at text sizes up to 150%.

**Key Characteristics:**
- Flat white sheets on a warm grey desk, one hairline each, no resting shadow.
- Lists are hairline-ruled rows inside a single sheet.
- One ink-blue accent for actions, links and the current tab; nothing else is blue.
- Signal colors (gain, loss, amber) only on numbers, verdict chips and the one critical dot.
- Tabular Plex figures everywhere; one display figure per screen.
- Serif reserved for verbatim quotations.
- All type in rem; every target 44px; layouts hold at 125-150% text size.

## Colors

A graphite-and-paper palette with one cold accent. Dark mode keeps the same roles on a cool graphite desk with a lightened accent.

### Primary
- **Ink Blue** (#1f3f99): the only accent. Primary buttons, text links and "Read the rest" actions, the current tab's icon, label and 2px top rule, the tick-off progress segments, the focus ring, the caret, the notification badge. In dark mode it becomes Periwinkle Ink (#a9bff7) with dark-blue text on it (#0f1a3a).
- **Ink Blue Wash** (#e9eef9) and **Ink Blue Line** (#c5d1ee): the selected outcome filter, text selection, the orb's ring. They tint a state; they are not a surface for cards.

### Neutral
- **Warm Desk** (#f2f1ee): the page. Dark mode: Graphite Desk (#121416).
- **White Sheet** (#ffffff): every sheet, the tab bar (92% over blur), the bottom sheet. Dark mode: #1a1d20.
- **Paper Inset** (#f6f5f2): recessed fills inside a sheet: "Why it matters", quote blocks, soft buttons, chips, segmented track, monogram tiles. Dark: #212428.
- **Hairline** (#e4e2dd) and **Strong Hairline** (#cdcac3): row dividers and sheet borders; the stronger one outlines controls, citation chips and the sheet grip. Dark: #2d3136 and #41464d.
- **Graphite** (#1a1d21): text. **Slate** (#545a61, 7.0:1 on white) is secondary text; **Meta Grey** (#6b7077, 4.9:1 on white) is for timestamps and meta only. Dark: #eceef0, #a9aeb5, #8d9299.

### Signal
- **Gain Green** (#12703f, wash #e3f2e8), **Loss Red** (#b3261e, wash #fbe9e6), **Amber** (#8a5300, wash #f8eed9). Gain and loss color percentage changes and the Kept and Missed verdicts; amber colors Short and the sample-data badge. Dark mode lifts them to #63c98f, #ff8f84 and #e6b155 on deep washes.

### Named Rules
**The One Accent Rule.** Ink blue means "you can act here" or "you are here". It never decorates a surface, an icon tile or a heading.

**The Signal Is A Number Rule.** Green, red and amber attach to a figure or a verdict word, never to a card, a border or a background of a sheet. A verdict is always legible as a word; color and icon only reinforce it.

**The No Tint Rule.** Surfaces carry no accent tint and no per-company color. Every monogram is one neutral tile, because a varying tint would imply a meaning it does not carry.

## Typography

**Display and Body Font:** IBM Plex Sans (400, 500, 600, 700; with ui-sans-serif, system-ui)
**Quotation Font:** Source Serif 4 (with ui-serif, Georgia)

**Character:** A plain, slightly engineered sans for everything VERA says, with figures that stay in columns, and a text serif that reads as a typed transcript. The pairing separates VERA's voice from the company's.

### Hierarchy
- **Display** (600, 2.75rem, 1, -0.022em): the one figure per screen: filings left on Brief, the credibility score on a report. Tabular numerals.
- **Figure** (600, 2rem, 1, -0.016em): a secondary figure where a screen needs a second one.
- **H1** (600, 1.625rem, 1.15, -0.016em): the screen title, always with the as-of line beneath it in label size.
- **Headline** (600, 1.25rem, 1.25, -0.01em): section heads (h2), sentence case, 28px above.
- **Title** (600, 1.0625rem, 1.35, -0.004em): row and filing titles.
- **Body** (400, 0.9375rem, 1.5): running copy and the plain-language sentence that leads a block.
- **Small** (400, 0.875rem, 1.45): row summaries, buttons, controls.
- **Label** (500, 0.8125rem, 1.35): captions, timestamps, "Said" and "Did" keys, helper lines.
- **Meta** (500, 0.75rem, 1.35, +0.012em): chip and tab-bar labels, the smallest size used.
- **Said** (Source Serif 4, 400, 1.0625rem, 1.55, 0): a verbatim quotation, inside an inset with a citation chip beneath it.

### Named Rules
**The Size-Specific Tracking Rule.** Tracking tightens as type grows (-0.022em at display, -0.016em at figure and h1, -0.01em at headline, -0.004em at title, 0 at body) and opens slightly at the smallest size (+0.012em at meta). A single tracking value does not apply to every size.

**The Rem Rule.** All type is set in rem through the named scale (`text-meta` to `text-display`), never in px, so the reader's text-size setting scales it.

**The Serif Is A Quotation Rule.** Source Serif 4 appears only on `.said` text: management's verbatim words. It never accents a headline word or sets VERA's own prose.

**The Tabular Rule.** Every number, table and timestamp uses tabular lining numerals so columns and counters do not jitter.

**The Measure Rule.** Reading copy is capped at 34em (about 70-75 Plex characters), because Plex figures are wide.

## Layout

A single phone column, 460px at most and centred, widening to 640px from 768px up; there is no two-pane desktop layout. Screens sit on a 16px gutter. Vertical rhythm is 12px between stacked sheets, 14px above and below a row's content, and 28px above a section head. The document does not scroll: the four tabs are side-by-side pages in a scroll-snap pager, each scrolling on its own, with 5.5rem of bottom padding clearing the docked tab bar.

Every screen opens the same way: the VERA mark and name (or a back link on a detail screen), then the h1 with a quiet as-of line under it, then content. The first viewport of Brief at 390x844 holds the header, a short dismissible orientation note, a summary sheet no taller than 200px, the window control, and at least two filing rows above the tab bar.

```
Brief                              Research report                   Receipts (bottom sheet)
[V] VERA                           (< Research)                      ──── grip ────        [x]
Brief                              Tata Power Company Ltd            Capex, made in Q2 FY26  [Missed]
Sat 14 Nov, as of 13:54 IST        TATAPOWER, report of 14 Nov.      Doubling capacity by FY27
A research agent for a demo...  x  ┌ sheet ───────────────────────┐  Said
┌ sheet ──────────────────────┐    │ 25 /100  Over-promises       │  ┌ inset ───────────────────┐
│ 3  filings need you         │    │ Of the four promises VERA... │  │ "serif quote ..."        │
│ ▬▬ ▬▬ ▬▬        0 of 3 done │    │ 0 Kept 2 Short 2 Missed ...  │  │ [T2] Q4 FY26 call p.5 ↗  │
└─────────────────────────────┘    └──────────────────────────────┘  └──────────────────────────┘
[ 24h | 3d | 7d | 30d ]            Promise ledger          4 promises What happened
┌ sheet, hairline rows ───────┐    Promised on the Q2 FY26 call       ┌ inset ───────────────────┐
│ (HA) HAL              2d ago│    ┌ sheet rows ──────────────────┐   │ No later document ...    │
│ [Needs attention][Results]  │    │ Capex             [Missed]   │   └──────────────────────────┘
│ title / summary             │    │ Said  ...  Did  ...          │   ┌ inset ───────────────────┐
│ ┊ Why it matters (inset)    │    │ [ ❝ Receipts      3 quotes ] │   │ Why VERA graded it Missed│
│ [Filing ↗][Promises][Tick…] │    └──────────────────────────────┘   └──────────────────────────┘
├─────────────────────────────┤
│ next filing row ...         │
└─────────────────────────────┘
━━━━ (blue rule)
 Brief   Alerts   Portfolio   Research      ← docked, blurred, four equal tabs
```

### Plain language layer

The plain layer sits on top of the exact layer and never replaces it.
- **A sentence before the numbers.** Blocks lead with a plain sentence ("Of the four promises VERA could check, none were kept, two fell short and two were missed."), computed from the same figures as the table below it. The exact grid stays visible or one tap away.
- **Tap to explain.** Jargon is a `Term`: dotted underline, inherits surrounding type, 44px invisible hit area. Tapping opens a one- or two-sentence definition in the bottom sheet. The glossary covers the financial terms, "Critical" (shown as "Needs attention"), the credibility score, and each verdict; verdict chips are themselves tappable. A Term is never nested inside another button or link.
- **Friendlier labels, abbreviations secondary.** "vs last quarter" and "vs last year" lead; "Profit (PAT)" keeps its abbreviation in brackets.
- **Honest empty and first-time states.** An empty list says what it means and the next step ("Nothing would have fired. Loosen a threshold above."). A promise with no evidence reads "No later document addresses this." in a dashed box; "No evidence" is a dashed chip; with fewer than three graded promises the score is "–" and says "Not enough evidence yet". Nothing is drawn from thin data.

### Tab pager

Brief, Alerts, Portfolio and Research are four native scroll-snap pages, so a swipe drags real pages 1:1 with the browser's own momentum. Each page scrolls vertically on its own and keeps its place. The URL, title and tab bar follow the page that settles (history.pushState); the blue tab rule tracks the finger through a CSS variable while it moves; tab taps and back/forward glide the pager, and re-tapping the open tab scrolls it up. Off-screen pages are inert. A small touchmove guard cancels only the browser's edge history-swipe.

## Elevation & Depth

Flat. Depth is expressed by tonal layering: the white sheet on the grey desk, the Paper Inset inside the sheet, and one hairline between them. Nothing floats at rest and nothing glows. The only shadows in the build are functional: the raised cell of the segmented control (a 1px hairline ring plus `0 1px 2px` at 8% graphite) and the bottom sheet (`0 -8px 32px -12px` at 25% black) with a 40% scrim that lightens as the sheet is dragged away. The tab bar is the one translucent material: 92% sheet color over a 20px backdrop blur, with no saturation boost, so ink-blue buttons passing under it do not bloom into a glow.

### Named Rules
**The Flat At Rest Rule.** Sheets, chips, buttons and rows have no shadow. A shadow appears only on a control's raised cell and on the modal sheet.

**The Solid Fallback Rule.** Under `prefers-reduced-transparency` or `prefers-contrast: more` the tab bar is solid sheet color with no blur (and a stronger top border under increased contrast), and sheet borders step up to the strong hairline.

## Shapes

Quiet, near-square geometry that reads as paper. Sheets are 10px; inset fills 6px; controls and buttons 8px; the segmented track 9px with 6px cells; chips and citation chips only 4px, so a tag looks like a label and not a pill; the bottom sheet 12px at the top corners. Full-round is reserved for the progress segments, the thin range and share bars, the grip, the status dot and the tab badge. Company monograms are 6px-cornered neutral tiles with an inset hairline, standing in for logos that do not exist. Icons are Lucide line icons at 14-22px, always paired with text for meaning.

## Components

### Buttons
- **Shape:** 8px corners, minimum height 44px, 6px 16px padding, Small type at 600, labels balanced so a long one wraps at large text sizes instead of overflowing.
- **Primary:** Ink Blue fill, white text; hover mixes 12% graphite into the blue. One per row at most (Tick off, Show the last 7 days).
- **Line:** white fill, 1px strong hairline, graphite text; the default secondary action (Filing, Promises).
- **Soft:** Paper Inset fill, no border; hover steps to the hairline color. Used for Receipts.
- **Press and disabled:** every tappable has `.press`, scaling to 0.97 on pointer-down in 100ms, instantly, with colors easing in 150ms. Disabled drops to 50% opacity.

### Chips
- **Style:** 4px corners, Meta type at 500, 24px minimum height, no uppercase. Neutral for category; Gain, Loss, Amber for verdicts and changes; Accent for state; dashed outline for "No evidence".
- **Verdicts:** Kept (check, green), Short (minus, amber), Missed (x, red), Pending (clock, neutral), No evidence (dashed, no icon). A solid verdict chip adds a 1px border at 30% of its color. The word always carries the meaning.
- **Critical:** a loss chip with a 6px red dot and the words "Needs attention". It is the only dot on a row.

### Sheets and rows
- **Sheet:** white, 1px hairline, 10px corners, no shadow. Padding 16px for summary blocks, 0 for row lists.
- **Rows:** direct children of a `.rows` sheet, divided by 1px hairlines, with 16px horizontal and 14px vertical padding. A filing row holds monogram, ticker and name, age and day move, chips, title, clamped summary, an inset "Why it matters", and a footer of Filing, Promises and Tick off.
- **Inset:** Paper Inset fill, 6px corners, no border, for "Why it matters", verdict reasons and quotes.
- **Expand:** collapsed content animates grid rows 0fr to 1fr with a fade over 240ms and stays inert.

### Segmented control
A recessed track (Paper Inset, hairline border, 3px padding) with one white raised cell that slides under the selected option over 220ms. Equal 44px cells; selected label at 600 in graphite. Used for the window (24h / 3d / 7d / 30d) and the portfolio sort.

### Navigation
The tab bar is docked to the bottom of the column: four equal tabs, each a 22px icon over a Meta label, 60px tall plus the safe-area inset. The current tab is Ink Blue with a heavier icon stroke; others are Slate. A 2px Ink Blue rule sits on the top edge of the current tab and slides 220ms (or follows the finger mid-swipe). Brief carries a round blue count badge while filings remain. Detail screens replace the VERA mark with a blue back link (chevron and the parent's name).

### Receipts (signature)
Tapping Receipts on a promise opens the bottom sheet: the promise's topic, period and verdict chip, the claim as an h2, then "Said" and "What happened". Each is an inset holding the verbatim quote in the serif and a **citation chip** beneath it: source id on a paper tile, document label, page number, and an arrow, 4px corners, 32px high (44px on coarse pointers), linking to the source page. A closing inset explains "Why VERA graded it Kept/Short/Missed". A promise without later evidence shows a dashed box saying so.

### Bottom sheet
A native modal dialog, so focus is trapped and restored and Esc closes. It slides up in 260ms; the 48px grip strip and the 44px close button sit at the top. Dragging follows the finger 1:1 from the grab point (from the grip, or from the content when scrolled to its top after 10px of hysteresis); upward pulls rubber-band; on release the finger's velocity is projected, and past half the sheet's height it leaves at that speed (140-320ms), otherwise it settles back in 300ms. Under reduced motion the sheet cross-fades in and out instead of sliding. The scrim lightens as the sheet moves away.

### Inputs
Ticker search is a 48px-high field: white fill, 1px strong hairline, 8px corners, tabular figures, blue caret, Meta Grey placeholder, 2px Ink Blue focus ring with 2px offset (the global focus style for everything).

### Charts and bars
Sparklines are Slate by default, so a row whose day move is already colored does not get a second signal; direction color is only for a chart that stands alone. Smoothing is monotone-cubic, so a line never overshoots a high or low that did not trade. Bars (tick-off progress, share of revenue, range) are 6px high, full-round, on a hairline track.

## Do's and Don'ts

### Do:
- **Do** build a screen from flat white sheets on the warm desk, with lists as hairline rows inside one sheet.
- **Do** give each screen one display figure (2.75rem, tabular) and let type size and weight carry the rest of the hierarchy.
- **Do** use Ink Blue (#1f3f99) only for actions, links, the current place and the focus ring.
- **Do** put green, red and amber only on figures and verdict chips, and always include the verdict word.
- **Do** set management's verbatim words in Source Serif 4 inside an inset, followed by a citation chip that links to the source page.
- **Do** lead a block with a plain sentence and keep the exact figures visible or one tap away; put jargon behind a Term.
- **Do** give every tappable a 44px target (an invisible `hit` area when the visible control is smaller) and the instant 0.97 press.
- **Do** write honest empty states that say what is missing and what to do next.
- **Do** keep every type size in rem from the named scale, and verify at 125-150% text size.
- **Do** provide the solid fallback for the tab bar under reduced transparency and increased contrast, and a cross-fade for the sheet under reduced motion.

### Don't:
- **Don't** use a dark promotional hero card, a glowing accent, floating pills or an accent-tinted surface.
- **Don't** count up, stagger or otherwise animate stored data on arrival: a figure that is already known is shown, not performed. Motion answers a touch or marks a state change.
- **Don't** draw a credibility donut, ring or any chart from fewer than three graded promises; show "–" and say why.
- **Don't** tint company monograms or categories with varying colors; one neutral tile for all.
- **Don't** use the serif for anything but verbatim quotations, or Plex for a quotation.
- **Don't** use uppercase, tracked eyebrow labels or kickers; section heads are sentence case, and a meta line sits under the title, never above it.
- **Don't** add resting shadows, gradients on surfaces, or glass other than the tab bar.
- **Don't** use px for type, glyph or emoji icons, or color alone to carry a verdict.
- **Don't** imply accounts, sign-in or holdings editing; the portfolio is a fixed demo set.
- **Don't** nest a Term inside another button or link.

### Not canonized
The build still carries items that are not design-system rules and should not be copied to new surfaces: the legacy aliases `.hero`, `.feature`, `.btn-lime`, `--lime`, `--mint`, `--on-hero` and the `.tint-0..4` classes (all now resolve to plain sheets, ink blue or one neutral tile); the unused `CountUp` and `WordFade` helpers in `components/motion.tsx` and the ignored `--d` stagger argument of `rise()`; a declared but unused `--shadow-float`; and a one-off `text-[0.6875rem]` size on the tab badge outside the named scale.
