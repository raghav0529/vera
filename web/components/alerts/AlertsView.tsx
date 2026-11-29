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
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, Pct, SampleBadge, SectionLabel } from "../ui";

/** A fill-in blank in the rule sentence: a bordered group with − / + either side of the value. */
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
  const btn = "press inline-flex h-11 w-11 items-center justify-center text-ink-2 hover:text-ink disabled:opacity-30";
  return (
    <span className="mx-1 inline-flex items-center whitespace-nowrap rounded-lg border border-line-strong align-middle" role="group" aria-label={label}>
      <button onClick={() => set(value - step)} disabled={value <= min} className={btn} aria-label={`Decrease ${label}`}>
        <Minus size={16} aria-hidden />
      </button>
      <span className="fig min-w-12 text-center text-title font-semibold leading-none text-accent" aria-live="polite">
        {format(value)}
      </span>
      <button onClick={() => set(value + step)} disabled={value >= max} className={btn} aria-label={`Increase ${label}`}>
        <Plus size={16} aria-hidden />
      </button>
    </span>
  );
}

type Item = { kind: "move"; date: string; hit: MoveHit } | { kind: "filing"; date: string; filing: Filing };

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
        <PageHeader title="Alerts" />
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
      <PageHeader title="Alerts" right={ready.sample ? <SampleBadge /> : undefined}>
        <p className="mt-1 text-body text-ink-2">Interrupt me only when it matters.</p>
      </PageHeader>

      <div className="space-y-3 px-4 pt-3">
        <section className="sheet rise p-4" aria-label="Alert rule">
          <p className="text-label text-ink-2">Your rule. Tap any value to change it.</p>
          <p className="mt-2 text-title font-normal leading-[3rem] text-ink">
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
            {rules.categories.length === 0 && <span className="text-ink-2">nothing in particular </span>}
            {rules.categories.map((c) => (
              <span key={c} className="chip chip-accent mr-2 pr-1 align-middle">
                {CATEGORY_LABEL[c]}
                <button onClick={() => toggleCat(c)} className="hit press inline-flex h-6 w-6 items-center justify-center rounded-[4px]" aria-label={`Remove ${CATEGORY_LABEL[c]}`}>
                  <X size={14} aria-hidden />
                </button>
              </span>
            ))}
            <button onClick={() => setEditingCats((e) => !e)} className="press btn btn-line gap-1 px-3 align-middle" aria-expanded={editingCats}>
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
          </p>

          <Expand open={editingCats}>
            <p className="pb-2 pt-3 text-label font-semibold text-ink-2">Filing types to alert on</p>
            <div className="flex flex-wrap gap-2 pb-1">
              {ALL_CATEGORIES.filter((c) => c !== "unclassified").map((c) => {
                const on = rules.categories.includes(c);
                return (
                  <button
                    key={c}
                    onClick={() => toggleCat(c)}
                    aria-pressed={on}
                    className={clsx("press btn gap-1.5 px-3 font-medium", on ? "border border-accent-line bg-accent-soft text-accent" : "btn-line text-ink-2")}
                  >
                    {on && <Check size={14} strokeWidth={2.5} aria-hidden />}
                    {CATEGORY_LABEL[c]}
                  </button>
                );
              })}
            </div>
          </Expand>
        </section>

        <section className="sheet rise p-4" aria-label="How often it would fire">
          <div className="flex items-center justify-between gap-3">
            <span className={clsx("chip", level.chip)}>{level.word}</span>
            {!isDefault && (
              <button onClick={() => setRules(DEFAULT_RULES)} className="press -mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-label font-semibold text-ink-2 hover:text-ink">
                <RotateCw size={13} aria-hidden /> Reset to defaults
              </button>
            )}
          </div>
          <p className="measure mt-2 text-small text-ink-2">
            This rule would have fired <span className="fig text-body font-semibold text-ink">{cal.moveHits}</span> {cal.moveHits === 1 ? "time" : "times"} on price or
            volume across your portfolio in the last <span className="fig font-semibold text-ink">{cal.sessions.length}</span> sessions
            {cal.moveHits > 0 && (
              <>
                {" "}
                (about <span className="fig font-semibold text-ink">{cal.perWeek < 1 ? cal.perWeek.toFixed(1) : Math.round(cal.perWeek)}</span> a week)
              </>
            )}
            , plus <span className="fig text-body font-semibold text-ink">{cal.filingHits}</span> {cal.filingHits === 1 ? "filing" : "filings"} in {cal.filingDays}{" "}
            {cal.filingDays === 1 ? "day" : "days"}.
          </p>
          <div className="mt-4 flex h-14 items-end gap-[3px]" role="img" aria-label={`Alerts per session over ${cal.sessions.length} sessions`}>
            {cal.perSession.map((n, i) => (
              <span
                key={cal.sessions[i]}
                title={`${fmtDate(cal.sessions[i])}: ${n}`}
                className={clsx("flex-1 rounded-t-[3px] transition-[height] duration-300", n === 0 ? "bg-line" : n === maxBar ? "bg-ink" : "bg-ink-2/60")}
                style={{ height: n ? `${Math.max(14, (n / maxBar) * 100)}%` : "4px" }}
              />
            ))}
          </div>
          <div className="fig mt-1.5 flex justify-between text-meta text-ink-2">
            <span>{cal.sessions[0] ? fmtDate(cal.sessions[0]) : ""}</span>
            <span>{cal.sessions.length ? fmtDate(cal.sessions[cal.sessions.length - 1]) : ""}</span>
          </div>
          <p className="mt-3 text-small">
            <span className="font-semibold text-ink">{level.note}</span>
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
      <p className="measure -mt-1 px-4 pb-2 text-label text-ink-2">Every alert your rule would have sent, replayed over past prices and filings, so you can judge it before relying on it.</p>
      {shown.length === 0 && <p className="sheet mx-4 px-4 py-4 text-body text-ink-2">Nothing would have fired. Loosen a threshold above.</p>}
      <div className="space-y-4 px-4">
        {shown.map(([date, items]) => (
          <section key={date} aria-label={fmtDate(date, true)}>
            <h3 className="pb-1.5 text-label font-semibold text-ink-2">
              {fmtDate(date, true)}, {numWord(items.length)} {items.length === 1 ? "alert" : "alerts"}
            </h3>
            <ul className="sheet rows overflow-hidden">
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
      <p className="measure px-5 pb-6 pt-6 text-label text-ink-2">
        Price and volume are end-of-day. “Usual volume” is the average of the previous 20 sessions. Rules live on this device only.
      </p>
    </>
  );
}

function MoveRow({ hit }: { hit: MoveHit }) {
  return (
    <li>
      <Link href={`/company/${encodeURIComponent(hit.symbol)}`} className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-card-2">
        <Monogram symbol={hit.symbol} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block text-small">
            <span className="fig font-semibold">{hit.symbol}</span> <span className="text-ink-2">{hit.price && hit.volume ? "price and volume" : hit.price ? "price move" : "volume spike"}</span>
          </span>
          <span className="block text-label text-ink-2">
            {hit.name}, closed at <span className="fig">{fmtPrice(hit.close)}</span>
          </span>
        </span>
        <span className="shrink-0 text-right">
          <Pct value={hit.chgPct} className={clsx("block text-small", hit.price ? "font-semibold" : "font-medium")} />
          <span className={clsx("fig block text-label", hit.volume ? "font-semibold text-ink" : "text-ink-2")}>{fmtMultiple(hit.volRatio)} usual vol</span>
        </span>
      </Link>
    </li>
  );
}

function FilingAlertRow({ f }: { f: Filing }) {
  const href = safeHref(f.url);
  return (
    <li className="flex min-h-14 items-center gap-1 pl-4 pr-1">
      <Link href={`/company/${encodeURIComponent(f.symbol)}`} className="press flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2">
        <Monogram symbol={f.symbol} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block text-label text-ink-2">
            <span className="fig font-semibold text-ink">{f.symbol}</span>, {CATEGORY_LABEL[f.category]}
          </span>
          <span className="block text-small font-medium text-ink">{f.title}</span>
        </span>
      </Link>
      {href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-2 hover:text-ink">
          <ArrowUpRight size={18} aria-hidden />
          <span className="sr-only">Open filing</span>
        </a>
      )}
    </li>
  );
}
