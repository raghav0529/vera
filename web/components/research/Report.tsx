"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Clock, Minus, Quote, RotateCw, TrendingDown, TrendingUp, X } from "lucide-react";
import type { Cite as CiteT, Outcome, Promise as PromiseT, ResearchReport, SourceDoc } from "@/lib/types";
import { docHref, fmtDate, numWord, safeHref } from "@/lib/format";
import { ResultsTable } from "../Results";
import { CountUp, Expand, Orb, Sheet, WordFade } from "../motion";
import { Term } from "../Term";
import { PageHeader, rise, SampleBadge, SectionLabel } from "../ui";

/** Each verdict is a chip: colour and icon carry the outcome, the word carries it for everyone. */
export const OUTCOME_META: Record<Outcome, { label: string; chip: string; Icon: typeof Check | null; ink: string }> = {
  delivered: { label: "Kept", chip: "chip-gain", Icon: Check, ink: "text-gain" },
  partial: { label: "Short", chip: "chip-amber", Icon: Minus, ink: "text-amber" },
  missed: { label: "Missed", chip: "chip-loss", Icon: X, ink: "text-loss" },
  pending: { label: "Pending", chip: "", Icon: Clock, ink: "text-ink-2" },
  unverifiable: { label: "No evidence", chip: "chip-dashed text-ink-2", Icon: null, ink: "text-ink-2" },
};
const GRADED: Outcome[] = ["delivered", "partial", "missed"];
const SEG_COLOR: Record<string, string> = { delivered: "var(--gain)", partial: "var(--amber)", missed: "var(--loss)" };

export function StatusChip({ outcome, className }: { outcome: Outcome; className?: string }) {
  const m = OUTCOME_META[outcome] ?? OUTCOME_META.unverifiable;
  return (
    <span className={clsx("chip", m.chip, className)}>
      {m.Icon && <m.Icon size={13} strokeWidth={3} aria-hidden />}
      {m.label}
    </span>
  );
}

/** A verdict chip you can tap to learn what the verdict means. */
export function VerdictChip({ outcome }: { outcome: Outcome }) {
  return (
    <Term k={OUTCOME_META[outcome] ? outcome : "unverifiable"} className="!no-underline">
      <StatusChip outcome={outcome} />
    </Term>
  );
}

/** The scorecard in one plain sentence, said before the donut. */
function scoreSentence(sc: ResearchReport["ledger"]["scorecard"]) {
  const graded = sc.delivered + sc.partial + sc.missed;
  if (graded === 0) return "VERA couldn’t yet check any of management’s promises against what happened.";
  const n = (x: number) => (x === 0 ? "none" : numWord(x));
  const be = (x: number) => (x === 1 ? "was" : "were");
  return `Of the ${numWord(graded)} ${graded === 1 ? "promise" : "promises"} VERA could check, ${n(sc.delivered)} ${be(sc.delivered)} kept, ${n(sc.partial)} fell short and ${n(sc.missed)} ${be(sc.missed)} missed.`;
}

/** "Q3 FY26" -> sortable number; unknown formats sort last but keep their relative order. */
function periodKey(s: string): number {
  const m = /Q([1-4])\s*FY\s*'?(\d{2,4})/i.exec(s);
  if (m) {
    const fy = Number(m[2]) % 100;
    return fy * 10 + Number(m[1]);
  }
  const y = /FY\s*'?(\d{2,4})/i.exec(s);
  if (y) return (Number(y[1]) % 100) * 10 + 5;
  return 9999;
}

function sourceHref(src: SourceDoc | undefined, page?: number | null) {
  if (!src) return undefined;
  return docHref(src.url, page) ?? undefined;
}

/** A receipt: management's verbatim words in the serif, with a citation chip that opens the source. */
export function Cite({ cite, sources }: { cite: CiteT; sources: Map<string, SourceDoc>; tone?: "neutral" | "said" }) {
  const src = sources.get(cite.sourceId);
  const href = sourceHref(src, cite.page);
  const label = (
    <>
      <span className="fig rounded-full bg-card-2 px-1.5 py-0.5 text-[11px] font-extrabold text-ink">{cite.sourceId}</span>
      <span className="min-w-0 truncate">
        {src?.label ?? cite.sourceId}
        {cite.page && (!href || href.includes("#page=")) ? `, page ${cite.page}` : ""}
      </span>
    </>
  );
  return (
    <figure className="mt-2 rounded-[18px] bg-card-2 px-4 pb-1.5 pt-3.5">
      <blockquote className="said measure text-[18px] leading-[1.38] text-ink">
        <span className="-ml-[0.4em]">“</span>
        {cite.quote}”
      </blockquote>
      <figcaption className="mt-1">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="press inline-flex min-h-[44px] max-w-full items-center">
            <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-card pl-1 pr-2.5 text-[12px] font-bold text-ink-2 shadow-[var(--shadow-card)] hover:text-ink">
              {label}
              <ArrowUpRight size={13} aria-hidden className="shrink-0" />
            </span>
          </a>
        ) : (
          <span className="inline-flex min-h-[44px] max-w-full items-center">
            <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full pl-1 pr-2.5 text-[12px] font-bold text-ink-2">{label}</span>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Fewer graded promises than this and a score would be noise, not signal. */
const MIN_GRADED = 3;

function credibilityWord(s: number) {
  if (s >= 80) return "Does what it says";
  if (s >= 65) return "Mostly delivers";
  if (s >= 45) return "Mixed record";
  return "Over-promises";
}

function list(parts: string[]) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

const int = (n: number) => String(Math.round(n));

/** Donut of the graded promises (kept, short, missed) with the credibility score in the centre. */
function Donut({ sc, score, insufficient }: { sc: ResearchReport["ledger"]["scorecard"]; score: number; insufficient: boolean }) {
  const R = 54;
  const C = 2 * Math.PI * R;
  const graded = sc.delivered + sc.partial + sc.missed;
  const parts = GRADED.map((o) => ({ o, n: sc[o] ?? 0 })).filter((p) => p.n > 0);
  const gap = parts.length > 1 ? 6 : 0;
  let start = 0;
  return (
    <div className="relative h-[136px] w-[136px] shrink-0">
      <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="68" cy="68" r={R} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="12" strokeDasharray={insufficient ? "3 6" : undefined} />
        {!insufficient &&
          graded > 0 &&
          parts.map((p, i) => {
            const len = Math.max(0.5, (p.n / graded) * C - gap);
            const rot = (start / C) * 360;
            start += (p.n / graded) * C;
            return (
              <circle
                key={p.o}
                className="arc"
                cx="68"
                cy="68"
                r={R}
                fill="none"
                stroke={SEG_COLOR[p.o]}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${len} ${C}`}
                transform={`rotate(${rot + (gap ? (gap / 2 / C) * 360 : 0)} 68 68)`}
                style={{ "--len": `${len}px`, "--d": i } as React.CSSProperties}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {insufficient ? (
          <span className="figure-xl text-[44px] text-ink-2">–</span>
        ) : (
          <CountUp value={Math.max(0, Math.min(100, Math.round(score)))} format={int} className="figure-xl text-[44px] text-ink" />
        )}
        <span className="mt-1 text-[11.5px] font-bold text-ink-2">of 100</span>
      </div>
    </div>
  );
}

export function Report({
  report,
  sample,
  elapsedMs,
  onRefresh,
}: {
  report: ResearchReport;
  sample: boolean;
  elapsedMs: number;
  onRefresh?: () => void;
}) {
  const sources = useMemo(() => new Map(report.sources.map((s) => [s.id, s])), [report.sources]);
  const [filter, setFilter] = useState<Outcome | null>(null);
  const { ledger } = report;
  const sc = ledger.scorecard;
  const graded = sc.delivered + sc.partial + sc.missed;
  const insufficient = graded < MIN_GRADED;

  const rows = useMemo(() => {
    const filtered = filter ? ledger.promises.filter((p) => p.outcome === filter) : ledger.promises;
    // Oldest promise first, like a ledger; stable within a period.
    return filtered
      .map((p, i) => ({ p, i }))
      .sort((a, b) => periodKey(a.p.madeIn) - periodKey(b.p.madeIn) || a.i - b.i)
      .map((x) => x.p);
  }, [ledger.promises, filter]);

  const transcriptFor = (period: string) => {
    const k = periodKey(period);
    return report.sources.find((s) => s.kind === "transcript" && periodKey(s.label) === k);
  };

  const tokens = report.cost.inputTokens + report.cost.outputTokens;
  const calls = report.sources.filter((s) => s.kind === "transcript").length;
  const qs = report.financials.quarters.length;
  const read = list([
    ...(calls ? [`${numWord(calls)} earnings ${calls === 1 ? "call" : "calls"}`] : []),
    // the annual report is linked as a source for the reader but not analysed, so it is not claimed as "read"
    ...(qs ? [`${numWord(qs)} ${qs === 1 ? "quarter" : "quarters"} of results`] : []),
  ]);

  const toggle = (o: Outcome) => setFilter((f) => (f === o ? null : o));

  return (
    <article>
      <PageHeader
        back={{ href: "/research", label: "Research" }}
        eyebrow={
          <>
            <span className="fig font-extrabold text-ink">{report.symbol}</span>, report of {fmtDate(report.generatedAt)}
          </>
        }
        right={sample ? <SampleBadge label="Sample report" /> : undefined}
      >
        <h1 className="mt-1 text-[28px] font-extrabold leading-[1.1]">{report.name}</h1>
        {read && <p className="measure mt-1.5 text-[15px] leading-snug text-ink-2">Read {read}.</p>}
      </PageHeader>

      {/* The verdict: credibility donut, the narrative, and the graded totals that filter the ledger. */}
      <section className="hero rise mx-4 mt-5 px-5 pb-5 pt-5" style={rise(0)} aria-label="Credibility">
        <p className="measure text-[17px] font-bold leading-snug text-ink">{scoreSentence(sc)}</p>
        <div className="mt-4 flex items-center gap-4">
          <Donut sc={sc} score={ledger.credibility} insufficient={insufficient} />
          <div className="min-w-0">
            <p className="text-[12.5px] font-bold leading-snug text-ink-2">
              {insufficient ? (
                <>
                  <Term k="credibility">Credibility</Term> needs three checked promises
                </>
              ) : (
                <>
                  <Term k="credibility">Credibility</Term>, out of 100
                </>
              )}
            </p>
            <p className="mt-1 text-[22px] font-extrabold leading-[1.15]">{insufficient ? "Not enough evidence yet" : credibilityWord(ledger.credibility)}</p>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <Orb size={26} className="mt-0.5" />
          <p className="measure text-[15.5px] font-medium leading-[1.5] text-ink">
            <WordFade text={ledger.verdict} />
          </p>
        </div>

        <div className="mt-5" role="group" aria-label="Filter promises by outcome">
          <div className="grid grid-cols-4 gap-2">
            {GRADED.map((o) => (
              <BalanceTile key={o} label={OUTCOME_META[o].label} value={sc[o] ?? 0} ink={OUTCOME_META[o].ink} active={filter === o} onClick={() => toggle(o)} />
            ))}
            <div className="rounded-2xl px-2.5 pb-2.5 pt-2 ring-1 ring-white/10">
              <p className="text-[12px] font-bold text-ink-2">Checked</p>
              <p className="fig mt-1 text-[26px] font-extrabold leading-none">{graded}</p>
            </div>
          </div>
          <p className="mt-4 text-[12.5px] font-bold text-ink-2">
            Not in the score: <Term k="pending">pending</Term> and <Term k="unverifiable">no evidence</Term>
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] font-semibold text-ink-2">
            <FilterChip active={filter === "pending"} disabled={!sc.pending} onClick={() => toggle("pending")}>
              {sc.pending ?? 0} pending
            </FilterChip>
            <FilterChip active={filter === "unverifiable"} disabled={!sc.unverifiable} onClick={() => toggle("unverifiable")}>
              {sc.unverifiable ?? 0} with no evidence
            </FilterChip>
          </p>
        </div>
      </section>

      {/* The promise ledger */}
      <section aria-label="Promise ledger">
        <SectionLabel
          right={
            filter ? (
              <button onClick={() => setFilter(null)} className="press -my-2 flex h-11 items-center gap-1.5 rounded-full bg-card px-3.5 text-[13px] font-bold text-ink shadow-[var(--shadow-card)]">
                <X size={14} aria-hidden /> {OUTCOME_META[filter].label}, show all {ledger.promises.length}
              </button>
            ) : (
              `${ledger.promises.length} ${ledger.promises.length === 1 ? "promise" : "promises"}`
            )
          }
        >
          Promise ledger
        </SectionLabel>
        {ledger.promises.length === 0 ? (
          <p className="card measure mx-4 px-4 py-4 text-[15px] leading-relaxed text-ink-2">
            Management made no specific, checkable commitments in the last four calls. That is itself a signal: they don’t guide.
          </p>
        ) : (
          <ol className="px-4">
            {rows.map((p, i) => {
              const first = i === 0 || rows[i - 1].madeIn !== p.madeIn;
              return <PromiseCard key={p.id} p={p} index={i} sources={sources} period={first ? p.madeIn : null} transcript={first ? transcriptFor(p.madeIn) : undefined} />;
            })}
          </ol>
        )}
      </section>

      {/* Financials */}
      {report.financials.quarters.length > 0 && (
        <section aria-label="Reported numbers">
          <SectionLabel right={report.financials.quarters[0]?.basis}>Reported numbers</SectionLabel>
          <div className="card mx-4 overflow-hidden pt-2">
            <ResultsTable quarters={report.financials.quarters} />
          </div>
          {report.financials.note && <p className="measure px-5 pt-2 text-[12.5px] text-ink-2">{report.financials.note}</p>}
        </section>
      )}

      {/* Business snapshot */}
      <section aria-label="Business">
        <SectionLabel>The business</SectionLabel>
        <div className="card mx-4 px-4 pb-2 pt-4">
          <p className="measure text-[15.5px] font-semibold leading-[1.45] text-ink">{report.business.oneLiner}</p>
          <Segments segments={report.business.segments} />
          {report.business.cite && <Cite cite={report.business.cite} sources={sources} />}
          <div className="h-2" />
        </div>
      </section>

      {/* Guidance */}
      {report.guidance.length > 0 && (
        <section aria-label="Current guidance">
          <SectionLabel>What they’re promising now</SectionLabel>
          <ul className="card mx-4 overflow-hidden">
            {report.guidance.map((g, i) => (
              <Expandable
                key={i}
                head={
                  <>
                    <p className="text-[12.5px] font-bold text-ink-2">{g.topic}</p>
                    <p className="measure mt-0.5 text-[14.5px] font-semibold leading-snug">{g.statement}</p>
                  </>
                }
              >
                <Cite cite={g.cite} sources={sources} />
              </Expandable>
            ))}
          </ul>
        </section>
      )}

      {/* Bull vs bear */}
      {(report.bullBear.bull.length > 0 || report.bullBear.bear.length > 0) && (
        <section aria-label="Bull and bear case">
          <SectionLabel>Bull and bear, in their own words</SectionLabel>
          <div className="space-y-3 px-4">
            {(["bull", "bear"] as const)
              .filter((side) => report.bullBear[side].length > 0)
              .map((side) => (
                <div key={side} className="card px-4 pb-2 pt-4">
                  <span className={clsx("chip", side === "bull" ? "chip-gain" : "chip-loss")}>
                    {side === "bull" ? <TrendingUp size={13} strokeWidth={2.5} aria-hidden /> : <TrendingDown size={13} strokeWidth={2.5} aria-hidden />}
                    {side === "bull" ? "Bull case" : "Bear case"}
                  </span>
                  <ul>
                    {report.bullBear[side].map((b, i) => (
                      <li key={i} className={clsx("pb-2 pt-3", i > 0 && "border-t border-line")}>
                        <p className="measure text-[15px] font-bold leading-snug">{b.point}</p>
                        <Cite cite={b.cite} sources={sources} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Sources + receipt */}
      <section aria-label="Sources">
        <SectionLabel>Sources read</SectionLabel>
        <ul className="card mx-4 overflow-hidden">
          {report.sources.map((s) => (
            <li key={s.id} className="border-b border-line last:border-b-0">
              <SourceRow s={s} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="px-5 pb-6 pt-6 text-[13px] leading-relaxed text-ink-2">
        <p>
          <span className="fig font-bold text-ink">{report.cost.calls}</span> model {report.cost.calls === 1 ? "call" : "calls"},{" "}
          <span className="fig font-bold text-ink">{Math.round(tokens / 1000).toLocaleString("en-IN")}k</span> tokens,{" "}
          {report.cost.cached ? (
            "served from cache"
          ) : (
            <>
              built in <span className="fig font-bold text-ink">{Math.round((report.cost.ms || elapsedMs) / 1000)}</span> s
            </>
          )}
          .
        </p>
        <p className="text-[12.5px]">
          {list(report.cost.models)}, generated {fmtDate(report.generatedAt)}.
        </p>
        {onRefresh && report.cost.cached && (
          <button onClick={onRefresh} className="press mt-2 flex h-11 items-center gap-1.5 text-[13px] font-bold text-ink-2 hover:text-ink">
            <RotateCw size={13} aria-hidden /> Rebuild from latest documents
          </button>
        )}
      </footer>
    </article>
  );
}

function BalanceTile({ label, value, ink, active, onClick }: { label: string; value: number; ink: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={!value}
      aria-pressed={active}
      aria-label={`${label}: ${value}. Show only these`}
      className={clsx(
        "press rounded-2xl px-2.5 pb-2.5 pt-2 text-left",
        active ? "bg-white/[0.16] ring-2 ring-lime" : "bg-white/[0.07] enabled:hover:bg-white/[0.11]",
      )}
    >
      <span className="block text-[12px] font-bold text-ink-2">{label}</span>
      <span className={clsx("fig mt-1 block text-[26px] font-extrabold leading-none", value ? ink : "text-ink-2/60")}>{value}</span>
    </button>
  );
}

function FilterChip({ active, disabled, onClick, children }: { active: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={clsx(
        "press fig inline-flex h-11 items-center rounded-full px-3.5 text-[13px] font-bold disabled:opacity-50",
        active ? "bg-lime text-lime-ink" : "bg-white/[0.07] text-ink enabled:hover:bg-white/[0.12]",
      )}
    >
      {children}
    </button>
  );
}

function SourceRow({ s }: { s: SourceDoc }) {
  const href = safeHref(s.url);
  const body = (
    <>
      <span className="fig flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-card-2 px-2 text-[12px] font-extrabold text-ink">{s.id}</span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{s.label}</span>
      {href && <ArrowUpRight size={17} aria-hidden className="shrink-0 text-ink-2" />}
    </>
  );
  const cls = "flex min-h-[56px] items-center gap-3 px-4 py-2";
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(cls, "press hover:bg-card-2")}>
      {body}
    </a>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Expandable({ head, children }: { head: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="border-b border-line last:border-b-0">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-card-2">
        <div className="min-w-0 flex-1">{head}</div>
        <ChevronDown size={18} className={clsx("mt-1 shrink-0 text-ink-2 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <Expand open={open} className="px-4 pb-3">
        {children}
      </Expand>
    </li>
  );
}

function PromiseCard({
  p,
  index,
  sources,
  period,
  transcript,
}: {
  p: PromiseT;
  index: number;
  sources: Map<string, SourceDoc>;
  period: string | null;
  transcript?: SourceDoc;
}) {
  const [open, setOpen] = useState(false);
  const tHref = transcript ? safeHref(transcript.url) : null;
  const terms = [p.target && `target ${p.target}`, p.dueBy && `by ${p.dueBy}`].filter(Boolean).join(", ");
  const didFallback = p.outcome === "pending" ? "Not due yet." : "Nothing later on the record.";
  const quotes = 1 + p.evidence.length;
  return (
    <li className="rise" style={rise(Math.min(index, 8) + 1)}>
      {period && (
        <div className="flex min-h-[44px] items-center justify-between gap-3 px-1 pb-1 pt-2">
          <p className="fig text-[14px] font-extrabold">
            Promised on the {period} <Term k="earningsCall">call</Term>
          </p>
          {tHref && (
            <a href={tHref} target="_blank" rel="noopener noreferrer" aria-label={`Open ${transcript!.label}`} className="press inline-flex h-11 items-center">
              <span className="chip bg-card shadow-[var(--shadow-card)] hover:text-ink">
                Transcript <ArrowUpRight size={13} aria-hidden />
              </span>
            </a>
          )}
        </div>
      )}
      <div className="card mb-3 px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <span className="pt-1 text-[13px] font-bold text-ink-2">{p.topic}</span>
          <VerdictChip outcome={p.outcome} />
        </div>
        <dl className="mt-2.5 grid grid-cols-[36px_minmax(0,1fr)] gap-x-2.5 gap-y-2">
          <dt className="pt-[3px] text-[12px] font-bold text-ink-2">Said</dt>
          <dd className="text-[15px] font-semibold leading-snug text-ink">
            {p.claim}
            {terms && <span className="mt-0.5 block text-[13px] font-medium text-ink-2">{terms.charAt(0).toUpperCase() + terms.slice(1)}</span>}
          </dd>
          <dt className="pt-[3px] text-[12px] font-bold text-ink-2">Did</dt>
          <dd className={clsx("line-clamp-3 text-[15px] leading-snug", p.actual ? "font-semibold text-ink" : "text-ink-2")}>{p.actual ?? didFallback}</dd>
        </dl>
        <button
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className="press mt-3 flex h-11 w-full items-center justify-between gap-2 rounded-full bg-card-2 pl-4 pr-1.5 text-[13.5px] font-bold text-ink"
        >
          <span className="flex items-center gap-2">
            <Quote size={15} aria-hidden /> Receipts
          </span>
          <span className="chip fig bg-card">
            {quotes} {quotes === 1 ? "quote" : "quotes"}
          </span>
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label={`${p.topic}: receipts`}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-bold text-ink-2">
            {p.topic}, made in <span className="fig">{p.madeIn}</span>
          </span>
          <VerdictChip outcome={p.outcome} />
        </div>
        <h2 className="mt-2 text-[20px] font-extrabold leading-snug">{p.claim}</h2>
        {terms && <p className="mt-1 text-[13.5px] font-semibold text-ink-2">{terms.charAt(0).toUpperCase() + terms.slice(1)}</p>}

        <p className="mt-5 text-[13px] font-extrabold text-ink">Said</p>
        <Cite cite={p.said} sources={sources} />

        <p className="mt-4 text-[13px] font-extrabold text-ink">What happened</p>
        {p.evidence.length > 0 ? (
          p.evidence.map((c, i) => <Cite key={i} cite={c} sources={sources} />)
        ) : (
          <p className="mt-2 rounded-[18px] border-[1.5px] border-dashed border-line px-4 py-3 text-[14.5px] text-ink-2">No later document addresses this.</p>
        )}

        <div className="mt-4 flex gap-3 rounded-[18px] bg-mint/70 px-4 py-3.5">
          <Orb size={22} className="mt-0.5" />
          <p className="measure text-[14.5px] leading-snug text-ink">
            <span className="font-extrabold">Why this verdict: </span>
            {p.assessment}
          </p>
        </div>
      </Sheet>
    </li>
  );
}

function Segments({ segments }: { segments: ResearchReport["business"]["segments"] }) {
  if (segments.length === 0) return null;
  const anyShare = segments.some((s) => s.share != null);
  return (
    <ul className="mt-3">
      {segments.map((s) => (
        <li key={s.name} className="border-t border-line py-2.5">
          <div className="flex items-baseline gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold leading-snug">{s.name}</p>
              {s.note && <p className="text-[13px] text-ink-2">{s.note}</p>}
            </div>
            {anyShare && <span className="fig shrink-0 text-[16px] font-extrabold">{s.share != null ? `${Math.round(s.share)}%` : "—"}</span>}
          </div>
          {s.share != null && (
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-card-2" aria-hidden>
              <div className="h-full rounded-full bg-gain/70" style={{ width: `${Math.min(100, Math.max(0, s.share))}%` }} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
