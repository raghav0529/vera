"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { Activity, Archive, Check, ChevronDown, ChevronRight, CircleCheck } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { doneStore, rulesStore, windowStore } from "@/lib/prefs";
import { buildBrief, WINDOWS } from "@/lib/brief";
import { scanMoves, topMovers } from "@/lib/alerts";
import { CATEGORY_LABEL, fmtClock, fmtDate, fmtLongDate, fmtMultiple, fmtPrice, numWord } from "@/lib/format";
import type { Company } from "@/lib/types";
import { FilingCard, FilingRow } from "../FilingCard";
import { CountUp, Expand } from "../motion";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, Pct, rise, SampleBadge, SectionLabel, Segmented, Sparkline } from "../ui";

const WINDOW_OPTIONS = WINDOWS.map((w) => ({ value: w.hours, label: w.label }));
const WINDOW_WORDS: Record<number, string> = { 24: "24 hours", 72: "3 days", 168: "7 days", 720: "30 days" };
const int = (n: number) => String(Math.round(n));

/** Sentence-initial counts are spelled out; elsewhere words below ten, numerals from ten. */
function count(n: number, one: string, many: string, capital = false) {
  return `${numWord(n, capital)} ${n === 1 ? one : many}`;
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
        <PageHeader eyebrow="Today’s brief" />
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
  let d = 0;

  return (
    <>
      <PageHeader eyebrow={`${fmtLongDate(ready.data.generatedAt)}, as of ${fmtClock(ready.data.generatedAt)} IST`} right={ready.sample ? <SampleBadge /> : undefined} />

      <div className="space-y-3 px-4 pt-3">
        {/* The hero: how much of today's inbox is left. */}
        <section className="hero rise px-5 pb-5 pt-5" style={rise(d++)} aria-label="Today’s brief">
          {nothing || caughtUp ? (
            <>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lime text-lime-ink" aria-hidden>
                <CircleCheck size={26} />
              </span>
              <h1 className="mt-4 text-[30px] font-extrabold leading-[1.1]">{nothing ? "Nothing needs you." : "You’re caught up."}</h1>
            </>
          ) : (
            <h1 className="flex items-end gap-3">
              <CountUp value={remaining.length} format={int} className="figure-xl text-[76px] text-lime" />
              <span className="pb-1.5 text-[22px] font-extrabold leading-[1.15]">
                {remaining.length === 1 ? "filing needs" : "filings need"}
                <br />
                you
              </span>
            </h1>
          )}
          <p className="measure mt-3 text-[15px] leading-snug text-ink-2">{caughtUp ? `All ${numWord(total)} ticked off.${filed}` : `${came}${filed}`}</p>
          {total > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <span className="flex flex-1 gap-1" aria-hidden>
                {brief.worth.map((f) => (
                  <span key={f.id} className={clsx("h-1.5 flex-1 rounded-full transition-colors duration-500", doneSet.has(f.id) ? "bg-lime" : "bg-white/15")} />
                ))}
              </span>
              <span className="shrink-0 text-[13px] font-semibold text-ink-2">
                <span className="fig text-ink">{cleared.length}</span> of <span className="fig text-ink">{total}</span> ticked off
              </span>
            </div>
          )}
          {total > 0 && cleared.length === 0 && (
            <p className="mt-2 text-[12.5px] font-semibold text-ink-2">Tick off each one once you’ve read it. Routine filings are already set aside below.</p>
          )}
        </section>

        <div className="rise" style={rise(d++)}>
          <Segmented label="Window" options={WINDOW_OPTIONS} value={hours} onChange={setHours} />
        </div>

        {showMoves && (
          <Link href="/alerts" className="card press rise flex min-h-[64px] items-center gap-3 px-4 py-3" style={rise(d++)}>
            <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", latestMoves[0].chgPct < 0 ? "bg-loss-soft text-loss" : "bg-gain-soft text-gain")} aria-hidden>
              <Activity size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-extrabold">
                {count(latestMoves.length, "unusual move", "unusual moves", true)} on {fmtDate(latestMoves[0].date)}
              </span>
              <span className="fig block truncate text-[13px] font-semibold text-ink-2">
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
          <div className="card rise px-4 py-4" style={rise(d++)}>
            <p className="measure text-[15px] text-ink-2">
              Nothing important was filed in this window, only routine paperwork. {hours < 168 && "Widen the window, or check how the portfolio closed."}
            </p>
            {hours < 168 && (
              <button onClick={() => setHours(168)} className="press btn btn-ink mt-3">
                Show the last 7 days
              </button>
            )}
          </div>
        )}

        {remaining.length > 0 && (
          <section aria-label="Worth your time" className="space-y-3">
            {remaining.map((f) => (
              <FilingCard key={f.id} filing={f} company={ready.bySymbol.get(f.symbol)} anchor={ready.anchor} onToggleDone={toggle} className="rise" style={rise(d++)} />
            ))}
          </section>
        )}
      </div>

      {(caughtUp || nothing) && <Movers companies={ready.data.companies} asOf={ready.data.companies.find((c) => c.price)?.price?.asOf} />}

      {(cleared.length > 0 || routine > 0) && (
        <div className="mt-6 space-y-3 px-4">
          {cleared.length > 0 && (
            <section className="card overflow-hidden" aria-label="Ticked off">
              <button onClick={() => setShowCleared((s) => !s)} className="press flex min-h-[60px] w-full items-center gap-3 px-4 text-left" aria-expanded={showCleared}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gain-soft text-gain" aria-hidden>
                  <Check size={18} strokeWidth={2.75} />
                </span>
                <span className="flex-1 text-[15px] font-extrabold">
                  Ticked off <span className="fig ml-1 text-ink-2">{cleared.length}</span>
                </span>
                <ChevronDown size={18} className={clsx("text-ink-2 transition-transform duration-300", showCleared && "rotate-180")} aria-hidden />
              </button>
              <Expand open={showCleared} className="space-y-3 bg-card-2 p-3">
                {cleared.map((f) => (
                  <FilingCard key={f.id} filing={f} company={ready.bySymbol.get(f.symbol)} anchor={ready.anchor} done onToggleDone={toggle} />
                ))}
              </Expand>
            </section>
          )}
          {routine > 0 && <Buried groups={brief.routineGroups} count={routine} anchor={ready.anchor} />}
        </div>
      )}

      <p className="measure px-5 pb-6 pt-6 text-[12.5px] leading-relaxed text-ink-2">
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
    <section className="card overflow-hidden" aria-label="Routine filings, filed away">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex min-h-[60px] w-full items-center gap-3 px-4 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card-2 text-ink-2" aria-hidden>
          <Archive size={17} />
        </span>
        <span className="shrink-0 text-[15px] font-extrabold">
          Filed away <span className="fig ml-1 text-ink-2">{n}</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-right text-[12.5px] font-semibold text-ink-2">
          {!open &&
            groups
              .slice(0, 2)
              .map((g) => `${CATEGORY_LABEL[g.category]} ${g.items.length}`)
              .join(", ")}
        </span>
        <ChevronDown size={18} className={clsx("shrink-0 text-ink-2 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <Expand open={open}>
        <ul className="border-t border-line">
          {groups.map((g) => {
            const isOpen = openCat === g.category;
            return (
              <li key={g.category} className="border-b border-line last:border-b-0">
                <button onClick={() => setOpenCat(isOpen ? null : g.category)} aria-expanded={isOpen} className="press flex min-h-[50px] w-full items-center gap-3 px-4 text-left hover:bg-card-2">
                  <span className="flex-1 text-[14.5px] font-semibold">{CATEGORY_LABEL[g.category]}</span>
                  <span className="chip fig">{g.items.length}</span>
                  <ChevronRight size={16} className={clsx("text-ink-2 transition-transform duration-300", isOpen && "rotate-90")} aria-hidden />
                </button>
                <Expand open={isOpen}>
                  <ul className="bg-card-2 py-1">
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
      <ul className="card mx-4 overflow-hidden">
        {movers.map((c) => (
          <li key={c.symbol} className="border-b border-line last:border-b-0">
            <Link href={`/company/${encodeURIComponent(c.symbol)}`} className="press flex min-h-[64px] items-center gap-3 px-4 py-2.5 hover:bg-card-2">
              <Monogram symbol={c.symbol} size={38} />
              <span className="min-w-0 flex-1">
                <span className="fig block text-[14.5px] font-extrabold">{c.symbol}</span>
                <span className="block truncate text-[12.5px] text-ink-2">{c.name}</span>
              </span>
              <Sparkline id={`mv-${c.symbol}`} values={c.price!.spark.slice(-30)} width={52} height={26} />
              <span className="w-[76px] text-right">
                <span className="fig block text-[14.5px] font-bold">{fmtPrice(c.price!.close)}</span>
                <Pct value={c.price!.chgPct} className="block text-[12.5px] font-bold" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/alerts" className="mx-5 mt-2 flex h-11 w-fit items-center gap-1 text-[13px] font-bold text-ink hover:underline">
        Tune what counts as unusual <ChevronRight size={15} aria-hidden />
      </Link>
    </section>
  );
}
