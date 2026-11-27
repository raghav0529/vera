# VERA design system: forest and lime

VERA is an agent a fundamental investor opens on their phone twice a day: once to clear the few filings that
matter (PUSH), and once to ask whether a management team keeps its word (PULL). The interface should feel like
a premium banking app, not a spreadsheet. It should be calm and tactile, give each screen one confident
number, and show its evidence on every claim.

This replaces "the ledger" (ruled paper, red margin rule, ink stamps). The user found that look gimmicky. The
information architecture, copy, data and features are unchanged. Only the visual and interaction layer moved.

## Tokens (`app/globals.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--canvas` | #EDF2EE mint-grey | #08110D green-black | page |
| `--card` | #FFFFFF | #111C17 | floating cards, sheet, tab bar |
| `--card-2` | #F3F7F4 | #182620 | inset blocks (results, quotes, soft buttons) |
| `--line` | #E0E8E2 | #22332A | hairlines *inside* cards only |
| `--ink` | #0E2A1F forest ink | #E8F1EB | text |
| `--ink-2` | #53635B (5.9:1 on white) | #9DB0A5 | secondary text |
| `--hero` → `--hero-2` | #0F2B20 → #173A2B | #133524 → #0D2419 | the one dark surface per screen |
| `--lime` | #C8F169 | same | highlight, **only on dark surfaces** (hero, active pills in dark mode) |
| `--mint` | #CDEBDC | #17382A | "Why it matters", research call-to-action, verdict reason |
| `--gain` / `--loss` / `--amber` | #0F7A47 / #BD3428 / #925600 | #5FD08F / #FF8476 / #EAB452 | up / down / short; each has a `-soft` tint for chips |

`.hero` redefines `--ink`, `--ink-2`, `--gain`, `--loss`, `--amber`, `--card-2` and `--line` for its subtree,
so any component placed on the dark card adapts without variants. Radii follow hierarchy, not one value for
everything: hero 28, card 22, inset 14–18, pills full. Shadows are layered and tinted forest
(`rgb(14 42 31 / …)`) rather than grey. In dark mode they become an inner hairline plus a deep drop.

Component classes (`.card .hero .feature .btn .chip .seg .mono .qa .expand`) live in `@layer components`, so
Tailwind utilities can still override them.

## Type

- **Manrope** (variable, `next/font`, self-hosted) for everything VERA says. It is wide and confident at
  display sizes, has good tabular figures, and is not one of the defaults. Body is 15/1.5 at weight 500, headings
  are 800 with -0.02em tracking, and labels are sentence-case 12.5–13px semibold. No caps, no tracked eyebrows.
- **Figures**: `.fig` sets tabular lining numerals on every number. `.figure-xl` is the balance-style display
  figure (700, -0.045em): the filings left on Brief (76px, lime), the portfolio day move (56px), the share price
  (44px) and the credibility score (44px in the donut). These figures count up on arrival.
- **Instrument Serif** has one job: management's verbatim words (`.said`, receipts at 18/1.38). The serif marks
  a quotation, so when the reader sees it they are reading the company, not VERA. It is never used to accent a
  word in a headline.

## Layout

A phone column (max 460px, centred on desktop) with a 16px gutter. Each screen opens with a quiet context line
(the VERA mark plus date, or a round back pill), then **one dark hero card** that holds the screen's single most
important fact, then white cards. Bottom padding clears a floating tab bar.

```
Brief                         Research report                 Company
[R] Sat 14 Nov, 13:54 IST     (< Research)                    (< Portfolio)
┌ hero ─────────────────┐     TATAPOWER, report of 14 Nov      (TI) Titan Company
│ 6  filings need you   │     Tata Power Company Ltd           ₹4,844.90  [−1.56%]
│ 22 filings in 3 days… │     ┌ hero ─────────────────────┐    ┌ hero: lime area chart ┐
│ ▬▬▬▬▬▬  0 of 6 ticked │     │ (donut 25)  Over-promises │    └───────────────────────┘
└───────────────────────┘     │ ◉ verdict, word by word   │    [vol 0.7×] [52-wk range]
[ 24h | 3d● | 7d | 30d ]      │ Kept Short Missed Checked │     (o)Results (o)Filings (o)Alert rule
[⚡ One unusual move   >]     │ Not graded: [0 pending]…  │    ┌ mint: Check promises ┐
┌ card ─────────────────┐     └───────────────────────────┘    Results card, Filings card
│(HA) HAL        2d ago │     Made in Q2 FY26  [Earnings call↗]
│[•Critical][Results]   │     ┌ card ─ Capex ──── [✗ Missed]┐
│ title / summary       │     │ Said  …   Did  …            │
│ ✦ Why it matters      │     │ [ ❝ Receipts      3 quotes ]│ → bottom sheet
│ results inset         │     └─────────────────────────────┘
│[Filing↗][✦Promises] [✓Tick off]
└───────────────────────┘
╭ Brief | Alerts | Portfolio ╮ (✦ Research)   ← solid floating pill + raised orb button
```

## Key components

- **Tab bar**: a solid floating pill for the three inboxes (Brief, Alerts, Portfolio) with an ink indicator
  that slides under the active tab (lime in dark mode). Beside it sits a raised forest circle with a lime
  sparkle for Research. Asking VERA is the one action that is not a list, so it gets its own button rather
  than a fake fifth tab. The Brief badge counts unread filings.
- **Segmented pill** (`Segmented`): white track with a sliding ink indicator, equal cells, 44px tall. Used for
  the window (24h/3d/7d/30d) and the portfolio sort.
- **Chips**: category (neutral), severity (`Critical` with a dot), change (`PctChip`), and verdict
  (`StatusChip`): Kept ✓ green, Short – amber, Missed ✗ red, Pending (clock), No evidence (dashed outline). The
  word always carries the meaning; colour and icon only reinforce it.
- **Monograms** replace avatars and logos: two letters of the ticker on one of five quiet tints, chosen
  deterministically from the symbol.
- **Credibility donut**: the graded promises (kept, short, missed) as arcs, with the score in the centre. With
  fewer than three graded promises, the ring is dashed and the centre shows "–". The donut is never drawn from
  thin evidence.
- **Promise cards**: topic, verdict chip, Said / Did rows, and a Receipts bar that opens a **bottom sheet**.
  The sheet holds the claim, the verbatim quotes in the serif with **citation chips** (source id, document,
  page ↗), and the reason for the verdict on mint beside the orb.
- **Charts**: monotone-cubic smoothing (`components/chart.ts`), which never overshoots a high or low that
  didn't trade. PriceChart sits on the hero with a lime line, a gradient area, volume bars (spikes past the
  alert multiple lit lime), and an end dot with a halo. It supports scrubbing by touch or pointer. Sparklines
  are coloured by the period's direction.
- **Results**: a clean inset table with no column rules. On the five-quarter table the latest quarter is a
  lifted column. QoQ and YoY are coloured by direction.

## Motion (CSS keyframes plus small React state, no dependencies)

- **Screen enter**: cards rise 14px and fade in, 340ms, `cubic-bezier(.2,.8,.2,1)`, staggered by 40ms via `--d`.
  This happens once per mount, with nothing on scroll.
- **Count-up** (`CountUp`) on hero figures: an 800ms ease-out written straight to the text node.
- **Press**: `scale(.97)` on every tappable (`.press`).
- **Sliding indicators** in the tab bar and the segmented pill (transform, 340–380ms).
- **Bottom sheet** (`Sheet`): a native modal `<dialog>`, so focus is trapped and restored, Esc closes, and the
  background is inert. It slides up over a blurred backdrop and slides down before it unmounts.
- **Expansion** (`Expand`): grid rows 0fr → 1fr plus opacity for Ticked off, Filed away and guidance. Collapsed
  content is `inert`.
- **Orb and word-by-word** (`Orb`, `WordFade`): the research verdict streams in word by word. While VERA reads
  live, the orb spins and breathes and each stage message streams in.
- `prefers-reduced-motion` turns off every animation, transition and press scale.

## Principles

1. **One dark card per screen**, and lime only on it. Everything else is white on mint-grey.
2. **One big number per screen**, and it is real: filings left, day move, close, credibility.
3. **Evidence looks like evidence.** Quotes are in the serif with a citation chip linking to the page. Empty
   and "no evidence" states stay honest: a dashed ring, a dashed chip, "No later document addresses this."
4. **Plain verbs that stay the same through the flow**: Tick off / Ticked off, Check promises, Receipts.
5. **Tactile, not decorative.** Motion answers a tap (press, slide, sheet) or marks arrival once.

## Review against generic tells

- *Near-black with an acid-green accent* (tell 2): the brief asks for lime on dark. It is held to the hero
  surfaces and to active pills in dark mode. The canvas is a tinted mint-grey in light mode and green-black
  (not #0B0B0B) in dark mode, and the dark heroes are forest gradients with a faint dot grid, not flat black.
- *SaaS card kit* (tell 4): radii vary by hierarchy (28/22/14), shadows are green-tinted and layered, the hero
  differs from the cards in kind, and lists are grouped rows inside one card rather than a stack of identical
  cards.
- *Serif accent on one headline word*: rejected. The serif is reserved for quotations, where it carries meaning.
- Removed from the old system: ledger rules, the red margin rule, tick boxes and the ±1.2° stamps. No tracked
  caps, no middle-dot meta, no "→" on links, no monospace.
- No fake data: the breadth bar, donut, sparklines and volume bars are all drawn from the snapshot or the
  report. Monograms stand in for logos we don't have.

## Plain language

VERA is built for fundamental investors but should also read clearly to someone new to Indian equities. The
rule is to **add a plain layer on top and never take the exact layer away**.

- **A sentence before the numbers.** A results filing leads with "Profit up 16% on last year, sales up 15%."
  (`ResultsHeadline`, computed from the same year-on-year figures as the table). The full Revenue/EBITDA/PBT/PAT
  grid sits behind "Show the numbers" on filing cards, and stays visible but secondary on Company and Research.
  The credibility card opens with "Of the four promises VERA could check, none were kept, two fell short and two
  were missed." before the donut.
- **Tap to explain** (`components/Term.tsx`). Jargon carries a dotted underline. Tapping it opens a one- or
  two-sentence definition in the bottom sheet. The glossary (`GLOSSARY`) covers revenue, EBITDA, PBT, PAT,
  margin, QoQ, YoY, consolidated/standalone, crore, volume, unusual move, 52-week range, equal-weight, Critical,
  filing, earnings call, the credibility score (its formula mirrors `scoreLedger` in `lib/research/reconcile.ts`)
  and each verdict (Kept, Short, Missed, Pending, No evidence, mirroring the outcome rules). Verdict chips on
  promise cards are themselves tappable. Terms are never nested inside another button or link.
- **Friendlier labels, with abbreviations kept as secondary.** Table columns read "vs last quarter" and "vs last
  year", and the PAT row reads "Profit (PAT)". "Critical" shows as "Needs attention" and explains the 0–100 score
  behind it. Portfolio sorts by "Today" and "Profit". Stat cards add words to figures ("Quieter than usual",
  "Near the year's high").
- **Less per card.** A filing card shows at most two chips (attention and category) and one primary action
  (Tick off). The day's share move moved into the header next to the time, and the summary clamps shorter when
  a "Why it matters" note follows.
- **Helper sentences on first-time and empty states**: how ticking off works on Brief, what "Would have fired"
  replays on Alerts, and a full "How to read the result" key on Research.

## Fixed in this pass

- Company names no longer truncate on Portfolio. Names wrap to two lines, the ticker moves to its own line,
  and PAT YoY moves under the price.

## Tab pager (swipe between tabs)
Brief, Alerts, Portfolio and Research sit side by side in one native scroll-snap pager (`components/TabPager.tsx`), so a swipe drags real pages 1:1 with the browser's own momentum: mid-swipe you see half of each. Each page scrolls vertically on its own and keeps its place. The URL, title and tab bar follow the page that settles (`history.pushState`, which Next syncs into `usePathname`); the tab indicator tracks the finger through `--pager-pos`; tab taps and browser back/forward glide the pager instead of loading a route, and re-tapping the open tab scrolls it to the top. Off-screen pages are `inert`. Chrome turns a sideways drag past the first or last page into history back/forward and no `overscroll-behavior` value stops it on a nested scroller, so a small touchmove guard cancels only that case. Verified by `scripts/qa/swipecheck.mjs` (13 gestures, including a frame held mid-swipe).
