---
version: 1
slug: "app"
primary_target: "app"
related_targets: ["components"]
---

## Scope

VERA web app, all routes (Brief, Alerts, Portfolio, Company, Research home, Research report, 404). Mode: **Operate**. Build path: code-led (no image generation available).

## Audience and task

A cold first-time visitor on a phone must grasp within one screen what VERA is (a research agent over a demo portfolio of 18 NSE stocks), see that its claims are checkable, and know where to tap. The repeat investor clears the brief and checks promises fast. Requirements: WCAG AA, 44px targets, layouts that survive 125–150% text size.

## Direction contract

THESIS: A research desk, not a banking app. Hierarchy comes from type, rules and alignment on flat sheets, so the screen holds the work instead of a dark promo card. It refuses the category default of one big dark hero card with a glowing accent and floating pills.

OWN-WORLD: The desk is warm grey (#f2f1ee) with flat white sheets, 1px hairlines (#e4e2dd) and 10px corners. Graphite ink (#1a1d21) is the text, and ink blue (#1f3f99) is the only accent: actions, links and the current tab. Green, red and amber appear only on numbers and verdicts. IBM Plex Sans is used throughout, with tabular figures. Source Serif 4 is used only for management's verbatim words. Lists are hairline rows inside one sheet, chips are 4px-cornered tags, and the tab bar is docked to the bottom with a 2px blue rule on the current tab.

STORY: The visitor reads what VERA is in one line, sees how many filings need them, and clears them. Any filing opens the company's promise ledger, where each verdict carries a quote they can tap to check its source page.

FIRST VIEWPORT (Brief, 390×844): the header row (mark, VERA), then h1 "Brief" with the as-of date under it. A first-visit orientation note of at most two lines follows: "A research agent for a demo portfolio of 18 NSE stocks. Every claim links to its source." It can be dismissed. The summary sheet is at most 200px: "3 filings need you" with a 44px tabular figure, the progress bar and its count. Then the 24h/3d/7d/30d control, and at least two filing rows starting above the docked tab bar.

FORM: Research desk. seed: none (pinned): "B · Research desk". The user picked this from three directions offered after the audit, which pins the world (flat sheets, hairlines, Plex plus Source Serif, graphite with one ink-blue accent). The first-surface experience was not pinned by the user's words. It is the lead's composition, recorded under FIRST VIEWPORT, and the finish review audits it.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Signature interaction and motion

- **Signature: the receipt.** Tapping a verdict's "Receipts" opens the bottom sheet. It shows the claim, then each verbatim quote in the serif, each followed by a citation chip ([T2] Q4 FY26 call, p. 5 ↗) that links to the source page.
- **Motion grammar:** state only. A 160ms fade on screen entry, a 220ms sliding segment and tab rule, a 260ms sheet slide, and a pulsing core on VERA's status mark while it reads live. No staggered entrances, glows or count-up showmanship on stored data. The receipts sheet follows the user-requested apple-design principles: 1:1 drag from the grab point, momentum projection on release, upward rubber-banding, and a reduced-motion cross-fade. The tab bar is a blurred material (92% card, no saturation boost) that falls back to solid under reduced transparency or increased contrast.

## Unresolved

- The desktop layout is the phone column widened to 640px at 768px and up. A two-pane desktop layout is out of scope.
