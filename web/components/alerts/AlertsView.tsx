"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Minus, Plus, RotateCw, X } from "lucide-react";
import type { Category, Filing } from "@/lib/types";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { DEFAULT_RULES, rulesStore } from "@/lib/prefs";
import { calibrate, matchFilings, scanMoves, type MoveHit } from "@/lib/alerts";
import { ALL_CATEGORIES, CATEGORY_LABEL, fmtDate, fmtMultiple, fmtPrice, numWord, safeHref } from "@/lib/format";
import { Expand } from "../motion";
import { Term } from "../Term";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, Pct, rise, SampleBadge, SectionLabel } from "../ui";

/** A fill-in blank in the rule sentence: a pill with − / + either side of the value. */
function Stepper({
  value,
  onChange,
  min,
  max,
  step,
  format,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  label: string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  const btn = "press inline-flex h-11 w-9 items-center justify-center rounded-full text-ink-2 hover:text-ink disabled:opacity-30";
  return (
    <span className="mx-1 inline-flex items-center whitespace-nowrap rounded-full bg-white/[0.08] align-middle" role="group" aria-label={label}>
      <button onClick={() => set(value - step)} disabled={value <= min} className={btn} aria-label={`Decrease ${label}`}>
        <Minus size={16} aria-hidden />
      </button>
      <span className="fig min-w-[48px] text-center text-[19px] font-extrabold leading-none text-lime" aria-live="polite">
        {format(value)}
      </span>
      <button onClick={() => set(value + step)} disabled={value >= max} className={btn} aria-label={`Increase ${label}`}>
        <Plus size={16} aria-hidden />
      </button>
    </span>
  );
}

type Item = { kind: "move"; date: string; hit: MoveHit } | { kind: "filing"; date: string; filing: Filing };

function catWord(c: Category) {
  const l = CATEGORY_LABEL[c];
  return l === "M&A" || l === "AGM / EGM" ? l : l.toLowerCase();
}

export function AlertsView() {
  const snap = useSnapshot();
  const [rules, setRules] = useLocalStore(rulesStore);
  const [editingCats, setEditingCats] = useState(false);
  const [days, setDays] = useState(7);

  const ready = snap.status === "ready" ? snap : null;
  const windowDays = useMemo(() => {
    if (!ready) return 30;
    const from = Date.parse(ready.data.window.from);
    return Number.isFinite(from) ? Math.max(1, Math.round((ready.anchor - from) / 86400e3)) : 30;
  }, [ready]);
  const cal = useMemo(() => (ready ? calibrate(ready.data.companies, ready.data.filings, rules, windowDays) : null), [ready, rules, windowDays]);
  const groups = useMemo(() => {
    if (!ready) return [];
    const items: Item[] = [
      ...scanMoves(ready.data.companies, rules).map((hit) => ({ kind: "move" as const, date: hit.date, hit })),
      ...matchFilings(ready.data.filings, rules).map((filing) => ({ kind: "filing" as const, date: filing.time.slice(0, 10), filing })),
    ];
    const byDate = new Map<string, Item[]>();
    for (const it of items) {
      const g = byDate.get(it.date);
      if (g) g.push(it);
      else byDate.set(it.date, [it]);
    }
    return [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [ready, rules]);

  if (snap.status === "loading") {
    return (
      <>
        <PageHeader eyebrow="Alerts" />
        <LoadingBlock />
      </>
    );
  }
  if (!ready || !cal) return <ErrorBlock title="Couldn't load market data." />;

  const toggleCat = (c: Category) =>
    setRules((r) => ({ ...r, categories: r.categories.includes(c) ? r.categories.filter((x) => x !== c) : [...r.categories, c] }));
  const isDefault =
    rules.priceMovePct === DEFAULT_RULES.priceMovePct &&
    rules.volumeMultiple === DEFAULT_RULES.volumeMultiple &&
    rules.categories.length === DEFAULT_RULES.categories.length &&
    DEFAULT_RULES.categories.every((c) => rules.categories.includes(c));
  const maxBar = Math.max(1, ...cal.perSession);
  const shown = groups.slice(0, days);
  const level = {
    quiet: { word: "Quiet", note: "You'll read every one.", chip: "chip-gain" },
    balanced: { word: "Balanced", note: "Enough to matter, not enough to ignore.", chip: "chip-gain" },
    noisy: { word: "Noisy", note: "At this rate you'll start ignoring them.", chip: "chip-amber" },
  }[cal.level];

  return (
    <>
      <PageHeader eyebrow="Alerts" title="Interrupt me only when it matters." right={ready.sample ? <SampleBadge /> : undefined} />

      <div className="space-y-3 px-4 pt-5">
        <section className="hero rise px-5 pb-5 pt-5" style={rise(0)} aria-label="Alert rule">
          <p className="text-[13px] font-bold text-ink-2">Your rule. Tap any value to change it.</p>
          <p className="mt-2 text-[20px] font-bold leading-[2.05] text-ink">
            Tell me when a stock moves more than
            <Stepper
              label="price move threshold"
              value={rules.priceMovePct}
              min={1}
              max={15}
              step={0.5}
              format={(v) => `${v % 1 ? v.toFixed(1) : v}%`}
              onChange={(v) => setRules((r) => ({ ...r, priceMovePct: v }))}
            />
            in a day, or trades
            <Stepper
              label="volume multiple"
              value={rules.volumeMultiple}
              min={1.5}
              max={8}
              step={0.5}
              format={(v) => `${v % 1 ? v.toFixed(1) : v}×`}
              onChange={(v) => setRules((r) => ({ ...r, volumeMultiple: v }))}
            />
            its <Term k="unusual">usual volume</Term>, or files{" "}
            {rules.categories.length === 0 && <span className="text-ink-2">nothing in particular</span>}
            {rules.categories.map((c, i) => (
              <span key={c}>
                <button
                  onClick={() => toggleCat(c)}
                  className="group inline py-2 text-left text-lime underline decoration-lime/50 decoration-2 underline-offset-[6px] hover:decoration-lime"
                  aria-label={`Remove ${CATEGORY_LABEL[c]}`}
                >
                  {catWord(c).split(" ").slice(0, -1).map((w) => `${w} `)}
                  {/* Keep the last word, the remove mark and the comma together so punctuation never orphans. */}
                  <span className="whitespace-nowrap">
                    {catWord(c).split(" ").slice(-1)[0]}
                    <X size={14} aria-hidden className="ml-0.5 inline align-baseline text-ink-2 group-hover:text-loss" />
                    {i < rules.categories.length - 1 && <span className="inline-block text-ink">,</span>}
                  </span>
                </button>{" "}
              </span>
            ))}
            <span className="whitespace-nowrap">
              <button
                onClick={() => setEditingCats((e) => !e)}
                className="press mx-0.5 inline-flex h-11 items-center gap-1 rounded-full border border-dashed border-white/40 px-3 align-middle text-[14px] font-bold text-ink hover:border-lime"
                aria-expanded={editingCats}
              >
                {editingCats ? (
                  <>
                    <Check size={14} aria-hidden /> done
                  </>
                ) : (
                  <>
                    <Plus size={14} aria-hidden /> add a type
                  </>
                )}
              </button>
              .
            </span>
          </p>

          <Expand open={editingCats}>
            <p className="pb-2 pt-4 text-[13px] font-bold text-ink-2">Filing types to alert on</p>
            <div className="flex flex-wrap gap-2 pb-1">
              {ALL_CATEGORIES.filter((c) => c !== "unclassified").map((c) => {
                const on = rules.categories.includes(c);
                return (
                  <button
                    key={c}
                    onClick={() => toggleCat(c)}
                    aria-pressed={on}
                    className={clsx(
                      "press inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold",
                      on ? "bg-lime text-lime-ink" : "bg-white/[0.07] text-ink-2 hover:text-ink",
                    )}
                  >
                    {on && <Check size={14} strokeWidth={3} aria-hidden />}
                    {CATEGORY_LABEL[c]}
                  </button>
                );
              })}
            </div>
          </Expand>
        </section>

        <section className="card rise px-4 pb-4 pt-4" style={rise(1)} aria-label="How often it would fire">
          <div className="flex items-center justify-between gap-3">
            <span className={clsx("chip", level.chip)}>{level.word}</span>
            {!isDefault && (
              <button onClick={() => setRules(DEFAULT_RULES)} className="press -mr-2 flex h-11 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold text-ink-2 hover:text-ink">
                <RotateCw size={13} aria-hidden /> Reset to defaults
              </button>
            )}
          </div>
          <p className="measure mt-2.5 text-[14.5px] leading-snug text-ink-2">
            This rule would have fired <span className="fig text-[17px] font-extrabold text-ink">{cal.moveHits}</span> {cal.moveHits === 1 ? "time" : "times"} on price or
            volume across your portfolio in the last <span className="fig font-bold text-ink">{cal.sessions.length}</span> sessions
            {cal.moveHits > 0 && (
              <>
                {" "}
                (about <span className="fig font-bold text-ink">{cal.perWeek < 1 ? cal.perWeek.toFixed(1) : Math.round(cal.perWeek)}</span> a week)
              </>
            )}
            , plus <span className="fig text-[17px] font-extrabold text-ink">{cal.filingHits}</span> {cal.filingHits === 1 ? "filing" : "filings"} in {cal.filingDays}{" "}
            {cal.filingDays === 1 ? "day" : "days"}.
          </p>
          <div className="mt-4 flex h-14 items-end gap-[3px]" role="img" aria-label={`Alerts per session over ${cal.sessions.length} sessions`}>
            {cal.perSession.map((n, i) => (
              <span
                key={cal.sessions[i]}
                title={`${fmtDate(cal.sessions[i])}: ${n}`}
                className={clsx("flex-1 rounded-t-[3px] rounded-b-[1px] transition-[height] duration-300", n ? "bg-ink" : "bg-card-2")}
                style={{ height: n ? `${Math.max(14, (n / maxBar) * 100)}%` : "4px" }}
              />
            ))}
          </div>
          <div className="fig mt-1.5 flex justify-between text-[12px] font-semibold text-ink-2">
            <span>{cal.sessions[0] ? fmtDate(cal.sessions[0]) : ""}</span>
            <span>{cal.sessions.length ? fmtDate(cal.sessions[cal.sessions.length - 1]) : ""}</span>
          </div>
          <p className="mt-3 text-[14.5px] leading-snug">
            <span className="font-bold text-ink">{level.note}</span>
            {cal.loudest && cal.moveHits >= 4 && cal.loudest.count / cal.moveHits >= 0.25 && (
              <span className="text-ink-2">
                {" "}
                {cal.loudest.symbol} alone is {cal.loudest.count} of them.
              </span>
            )}
          </p>
        </section>
      </div>

      <SectionLabel right="Latest first">Would have fired</SectionLabel>
      <p className="measure -mt-1 px-5 pb-3 text-[13px] text-ink-2">Every alert your rule would have sent, replayed over past prices and filings, so you can judge it before relying on it.</p>
      {shown.length === 0 && <p className="card mx-4 px-4 py-4 text-[15px] text-ink-2">Nothing would have fired. Loosen a threshold above.</p>}
      <div className="space-y-1 px-4">
        {shown.map(([date, items]) => (
          <section key={date} aria-label={fmtDate(date, true)}>
            <h3 className="sticky top-0 z-10 -mx-4 bg-canvas/85 px-5 pb-2 pt-3 text-[13px] font-semibold text-ink-2 backdrop-blur-md">
              <span className="font-extrabold text-ink">{fmtDate(date, true)}</span>, {numWord(items.length)} {items.length === 1 ? "alert" : "alerts"}
            </h3>
            <ul className="card overflow-hidden">
              {items.map((it) => (it.kind === "move" ? <MoveRow key={`m-${it.hit.symbol}`} hit={it.hit} /> : <FilingAlertRow key={`f-${it.filing.id}`} f={it.filing} />))}
            </ul>
          </section>
        ))}
      </div>
      {groups.length > days && (
        <div className="px-4 pt-4">
          <button onClick={() => setDays((d) => d + 10)} className="press btn btn-line w-full">
            Show older days ({groups.length - days} more)
          </button>
        </div>
      )}
      <p className="measure px-5 pb-6 pt-6 text-[12.5px] leading-relaxed text-ink-2">
        Price and volume are end-of-day. “Usual volume” is the average of the previous 20 sessions. Rules live on this device only.
      </p>
    </>
  );
}

function MoveRow({ hit }: { hit: MoveHit }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/company/${encodeURIComponent(hit.symbol)}`} className="press flex min-h-[64px] items-center gap-3 px-4 py-2.5 hover:bg-card-2">
        <Monogram symbol={hit.symbol} size={38} />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-extrabold">
            <span className="fig">{hit.symbol}</span> <span className="font-semibold text-ink-2">{hit.price && hit.volume ? "price and volume" : hit.price ? "price move" : "volume spike"}</span>
          </span>
          <span className="block truncate text-[12.5px] text-ink-2">
            {hit.name}, closed at <span className="fig">{fmtPrice(hit.close)}</span>
          </span>
        </span>
        <span className="w-[86px] shrink-0 text-right">
          <Pct value={hit.chgPct} className={clsx("block text-[14.5px]", hit.price ? "font-extrabold" : "font-semibold opacity-80")} />
          <span className={clsx("fig block text-[12.5px]", hit.volume ? "font-extrabold text-ink" : "font-semibold text-ink-2")}>{fmtMultiple(hit.volRatio)} usual vol</span>
        </span>
      </Link>
    </li>
  );
}

function FilingAlertRow({ f }: { f: Filing }) {
  const href = safeHref(f.url);
  return (
    <li className="flex min-h-[64px] items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
      <Link href={`/company/${encodeURIComponent(f.symbol)}`} className="press flex min-h-[48px] min-w-0 flex-1 items-center gap-3">
        <Monogram symbol={f.symbol} size={38} />
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold text-ink-2">
            <span className="fig font-extrabold text-ink">{f.symbol}</span>, {CATEGORY_LABEL[f.category]}
          </span>
          <span className="block truncate text-[14px] font-bold text-ink">{f.title}</span>
        </span>
      </Link>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card-2 text-ink-2 hover:text-ink">
          <ArrowUpRight size={18} aria-hidden />
          <span className="sr-only">Open filing</span>
        </a>
      )}
    </li>
  );
}
