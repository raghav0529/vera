"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { Activity, Archive, Check, ChevronDown, ChevronRight, CircleCheck, X } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { createLocalStore, useHydrated, useLocalStore } from "@/lib/local-store";
import { doneStore, rulesStore, windowStore } from "@/lib/prefs";
import { buildBrief, WINDOWS } from "@/lib/brief";
import { scanMoves, topMovers } from "@/lib/alerts";
import { CATEGORY_LABEL, fmtClock, fmtDate, fmtLongDate, fmtMultiple, fmtPrice, numWord } from "@/lib/format";
import type { Company } from "@/lib/types";
import { FilingCard, FilingRow } from "../FilingCard";
import { Expand } from "../motion";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, Pct, SampleBadge, SectionLabel, Segmented, Sparkline } from "../ui";

const WINDOW_OPTIONS = WINDOWS.map((w) => ({ value: w.hours, label: w.label }));
const WINDOW_WORDS: Record<number, string> = { 24: "24 hours", 72: "3 days", 168: "7 days", 720: "30 days" };
const introStore = createLocalStore<boolean>("vera.intro.hidden", false, (v) => (typeof v === "boolean" ? v : null));

/** Sentence-initial counts are spelled out; elsewhere words below ten, numerals from ten. */
function count(n: number, one: string, many: string, capital = false) {
  return `${numWord(n, capital)} ${n === 1 ? one : many}`;
}

/** First-visit orientation. Renders nothing until hydrated so returning users never see it flash. */
function IntroNote({ portfolioSize }: { portfolioSize: number }) {
  const hydrated = useHydrated();
  const [hidden, setHidden] = useLocalStore(introStore);
  if (!hydrated || hidden) return null;
  return (
    <div className="flex items-start gap-2 px-4 pt-3">
      <p className="measure min-w-0 flex-1 pt-2.5 text-small text-ink-2">
        A research agent for a demo portfolio of {portfolioSize} NSE stocks. Every claim links to its source.
      </p>
      <button onClick={() => setHidden(true)} aria-label="Hide this note" className="press -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-2 hover:text-ink">
        <X size={18} aria-hidden />
      </button>
    </div>
  );
}

export function BriefView() {
  const snap = useSnapshot();
  const [hours, setHours] = useLocalStore(windowStore);
  const [done, setDone] = useLocalStore(doneStore);
  const [rules] = useLocalStore(rulesStore);
  const [showCleared, setShowCleared] = useState(false);

  const ready = snap.status === "ready" ? snap : null;
  const brief = useMemo(() => (ready ? buildBrief(ready.data.filings, ready.anchor, hours) : null), [ready, hours]);
  const latestMoves = useMemo(() => {
    if (!ready) return [];
    const hits = scanMoves(ready.data.companies, rules);
    const last = hits[0]?.date;
    return last ? hits.filter((h) => h.date === last) : [];
  }, [ready, rules]);

  if (snap.status === "loading") {
    return (
      <>
        <PageHeader title="Brief" />
        <LoadingBlock />
      </>
    );
  }
  if (snap.status === "error" || !ready || !brief) {
    return <ErrorBlock title="Couldn't load today's brief." detail={snap.status === "error" ? snap.message : undefined} />;
  }

  const doneSet = new Set(done);
  const remaining = brief.worth.filter((f) => !doneSet.has(f.id));
  const cleared = brief.worth.filter((f) => doneSet.has(f.id));
  const total = brief.worth.length;
  const portfolioSize = ready.data.companies.length;
  const toggle = (id: string) => setDone((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const caughtUp = total > 0 && remaining.length === 0;
  const nothing = total === 0;
  const routine = brief.routine.length;
  const showMoves = latestMoves.length > 0 && !caughtUp;

  const came = `${count(brief.inWindow.length, "filing", "filings", true)} in the last ${WINDOW_WORDS[hours]}, from ${numWord(brief.companies)} of your ${numWord(portfolioSize)} companies.`;
  const filed = routine > 0 ? ` ${numWord(routine, true)} ${routine === 1 ? "is" : "are"} routine and filed away.` : "";

  return (
    <>
      <PageHeader
        title="Brief"
        eyebrow={`${fmtLongDate(ready.data.generatedAt)}, as of ${fmtClock(ready.data.generatedAt)} IST`}
        right={ready.sample ? <SampleBadge /> : undefined}
      />
      <IntroNote portfolioSize={portfolioSize} />

      <div className="space-y-2 px-4 pt-2">
        {/* Summary: how much of today's inbox is left. */}
        <section className="sheet rise px-4 py-3.5" aria-label="Today’s brief">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            {nothing || caughtUp ? (
              <h2 className="flex items-center gap-3 text-head font-semibold">
                <CircleCheck size={28} className="shrink-0 text-ink-2" aria-hidden />
                {nothing ? "Nothing needs you." : "You’re caught up."}
              </h2>
            ) : (
              <h2 className="flex items-baseline gap-3">
                <span className="fig figure-xl text-display text-ink">{remaining.length}</span>
                <span className="text-title font-semibold">{remaining.length === 1 ? "filing needs you" : "filings need you"}</span>
              </h2>
            )}
            {total > 0 && (
              <span className="shrink-0 text-label text-ink-2">
                <span className="fig text-ink">{cleared.length}</span> of <span className="fig text-ink">{total}</span> ticked off
              </span>
            )}
          </div>
          <p className="measure mt-1.5 text-small text-ink-2">{caughtUp ? `All ${numWord(total)} ticked off.${filed}` : `${came}${filed}`}</p>
          {total > 0 && (
            <span className="mt-3 flex gap-1" aria-hidden>
              {brief.worth.map((f) => (
                <span key={f.id} className={clsx("h-1.5 flex-1 rounded-full transition-colors duration-300", doneSet.has(f.id) ? "bg-accent" : "bg-line")} />
              ))}
            </span>
          )}
        </section>

        <div className="rise">
          <Segmented label="Window" options={WINDOW_OPTIONS} value={hours} onChange={setHours} />
        </div>

        {showMoves && (
          <Link href="/alerts" className="sheet press rise flex min-h-14 items-center gap-3 px-4 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card-2 text-ink-2" aria-hidden>
              <Activity size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold">
                {count(latestMoves.length, "unusual move", "unusual moves", true)} on {fmtDate(latestMoves[0].date)}
              </span>
              <span className="fig block text-label text-ink-2">
                {latestMoves
                  .slice(0, 2)
                  .map((m) => `${m.symbol} ${m.chgPct > 0 ? "+" : "−"}${Math.abs(m.chgPct).toFixed(1)}%${m.volume ? ` on ${fmtMultiple(m.volRatio)} volume` : ""}`)
                  .join(", ")}
                {latestMoves.length > 2 && "…"}
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-2" aria-hidden />
          </Link>
        )}

        {nothing && (
          <div className="sheet rise p-4">
            <p className="measure text-body text-ink-2">
              Nothing important was filed in this window, only routine paperwork. {hours < 168 && "Widen the window, or check how the portfolio closed."}
            </p>
            {hours < 168 && (
              <button onClick={() => setHours(168)} className="press btn btn-primary mt-3">
                Show the last 7 days
              </button>
            )}
          </div>
        )}

        {remaining.length > 0 && (
          <section aria-label="Worth your time" className="sheet rows rise">
            {remaining.map((f) => (
              <FilingCard key={f.id} filing={f} company={ready.bySymbol.get(f.symbol)} anchor={ready.anchor} onToggleDone={toggle} />
            ))}
          </section>
        )}
      </div>

      {(caughtUp || nothing) && <Movers companies={ready.data.companies} asOf={ready.data.companies.find((c) => c.price)?.price?.asOf} />}

      {(cleared.length > 0 || routine > 0) && (
        <div className="mt-4 space-y-3 px-4">
          {cleared.length > 0 && (
            <section className="sheet overflow-hidden" aria-label="Ticked off">
              <button onClick={() => setShowCleared((s) => !s)} className="press flex min-h-14 w-full items-center gap-3 px-4 text-left" aria-expanded={showCleared}>
                <Check size={18} className="shrink-0 text-ink-2" aria-hidden />
                <span className="flex-1 text-body font-semibold">
                  Ticked off <span className="fig ml-1 text-ink-2">{cleared.length}</span>
                </span>
                <ChevronDown size={18} className={clsx("shrink-0 text-ink-2 transition-transform duration-300", showCleared && "rotate-180")} aria-hidden />
              </button>
              <Expand open={showCleared}>
                <div className="rows border-t border-line">
                  {cleared.map((f) => (
                    <FilingCard key={f.id} filing={f} company={ready.bySymbol.get(f.symbol)} anchor={ready.anchor} done onToggleDone={toggle} />
                  ))}
                </div>
              </Expand>
            </section>
          )}
          {routine > 0 && <Buried groups={brief.routineGroups} count={routine} anchor={ready.anchor} />}
        </div>
      )}

      <p className="measure px-5 pb-6 pt-6 text-label text-ink-2">
        Ranked from {ready.data.stats.filings.toLocaleString("en-IN")} NSE filings since {fmtDate(ready.data.window.from)}. Routine disclosures are filed away, not
        deleted.
      </p>
    </>
  );
}

function Buried({ groups, count: n, anchor }: { groups: ReturnType<typeof buildBrief>["routineGroups"]; count: number; anchor: number }) {
  const [open, setOpen] = useState(false);
  const [openCat, setOpenCat] = useState<string | null>(null);
  return (
    <section className="sheet overflow-hidden" aria-label="Routine filings, filed away">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex min-h-14 w-full items-center gap-3 px-4 text-left">
        <Archive size={18} className="shrink-0 text-ink-2" aria-hidden />
        <span className="shrink-0 text-body font-semibold">
          Filed away <span className="fig ml-1 text-ink-2">{n}</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-right text-label text-ink-2">
          {!open &&
            groups
              .slice(0, 2)
              .map((g) => `${CATEGORY_LABEL[g.category]} ${g.items.length}`)
              .join(", ")}
        </span>
        <ChevronDown size={18} className={clsx("shrink-0 text-ink-2 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <Expand open={open}>
        <ul className="rows border-t border-line">
          {groups.map((g) => {
            const isOpen = openCat === g.category;
            return (
              <li key={g.category}>
                <button onClick={() => setOpenCat(isOpen ? null : g.category)} aria-expanded={isOpen} className="press flex min-h-11 w-full items-center gap-3 px-4 text-left hover:bg-card-2">
                  <span className="flex-1 text-small font-medium">{CATEGORY_LABEL[g.category]}</span>
                  <span className="chip fig">{g.items.length}</span>
                  <ChevronRight size={16} className={clsx("text-ink-2 transition-transform duration-300", isOpen && "rotate-90")} aria-hidden />
                </button>
                <Expand open={isOpen}>
                  <ul className="rows border-t border-line bg-card-2">
                    {g.items.map((f) => (
                      <FilingRow key={f.id} filing={f} anchor={anchor} />
                    ))}
                  </ul>
                </Expand>
              </li>
            );
          })}
        </ul>
      </Expand>
    </section>
  );
}

function Movers({ companies, asOf }: { companies: Company[]; asOf?: string }) {
  const movers = topMovers(companies, 4);
  if (movers.length === 0) return null;
  return (
    <section>
      <SectionLabel right={asOf ? `Close, ${fmtDate(asOf)}` : undefined}>Biggest moves</SectionLabel>
      <ul className="sheet rows mx-4 overflow-hidden">
        {movers.map((c) => (
          <li key={c.symbol}>
            <Link href={`/company/${encodeURIComponent(c.symbol)}`} className="press flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-card-2">
              <Monogram symbol={c.symbol} size={32} />
              <span className="min-w-0 flex-1">
                <span className="fig block text-small font-semibold">{c.symbol}</span>
                <span className="block truncate text-label text-ink-2">{c.name}</span>
              </span>
              <Sparkline id={`mv-${c.symbol}`} values={c.price!.spark.slice(-30)} width={52} height={26} />
              <span className="min-w-20 text-right">
                <span className="fig block text-small font-semibold">{fmtPrice(c.price!.close)}</span>
                <Pct value={c.price!.chgPct} className="block text-label font-semibold" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/alerts" className="mx-5 mt-2 flex min-h-11 w-fit items-center gap-1 text-label font-medium text-accent hover:underline">
        Tune what counts as unusual <ChevronRight size={15} aria-hidden />
      </Link>
    </section>
  );
}
