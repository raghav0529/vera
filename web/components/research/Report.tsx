"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Clock, Minus, Quote, RotateCw, TrendingDown, TrendingUp, X } from "lucide-react";
import type { Cite as CiteT, Outcome, Promise as PromiseT, ResearchReport, SourceDoc } from "@/lib/types";
import { docHref, fmtDate, numWord, safeHref } from "@/lib/format";
import { ResultsTable } from "../Results";
import { Expand, Sheet } from "../motion";
import { Term } from "../Term";
import { PageHeader, SampleBadge, SectionLabel } from "../ui";

/** Each verdict is a chip: colour and icon carry the outcome, the word carries it for everyone. */
export const OUTCOME_META: Record<Outcome, { label: string; chip: string; Icon: typeof Check | null; ink: string }> = {
  delivered: { label: "Kept", chip: "chip-gain", Icon: Check, ink: "text-gain" },
  partial: { label: "Short", chip: "chip-amber", Icon: Minus, ink: "text-amber" },
  missed: { label: "Missed", chip: "chip-loss", Icon: X, ink: "text-loss" },
  pending: { label: "Pending", chip: "", Icon: Clock, ink: "text-ink-2" },
  unverifiable: { label: "No evidence", chip: "chip-dashed text-ink-2", Icon: null, ink: "text-ink-2" },
};
const GRADED: Outcome[] = ["delivered", "partial", "missed"];

export function StatusChip({ outcome, className }: { outcome: Outcome; className?: string }) {
  const known = !!OUTCOME_META[outcome];
  const m = OUTCOME_META[outcome] ?? OUTCOME_META.unverifiable;
  const solid = known && outcome !== "unverifiable";
  return (
    <span className={clsx("chip", m.chip, className)} style={solid ? { border: "1px solid color-mix(in oklab, currentColor 30%, transparent)" } : undefined}>
      {m.Icon && <m.Icon size={12} strokeWidth={2.5} aria-hidden />}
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
export function Cite({ cite, sources, className }: { cite: CiteT; sources: Map<string, SourceDoc>; className?: string }) {
  const src = sources.get(cite.sourceId);
  const href = sourceHref(src, cite.page);
  const showPage = cite.page && (!href || href.includes("#page=")) ? cite.page : null;
  const chipCls = "inline-flex min-h-8 max-w-full items-center gap-2 rounded-[4px] border border-line-strong bg-card py-1 pl-1 pr-2 text-label text-ink-2 pointer-coarse:min-h-11";
  const body = (
    <>
      <span className="fig shrink-0 rounded-[3px] bg-card-2 px-1.5 py-0.5 text-meta font-semibold text-ink">{cite.sourceId}</span>
      <span className="min-w-0 break-words">{src?.label ?? cite.sourceId}</span>
      {showPage && <span className="fig shrink-0">p. {showPage}</span>}
      {href && <ArrowUpRight size={14} aria-hidden className="shrink-0" />}
    </>
  );
  return (
    <figure className={clsx("inset p-3", className)}>
      <blockquote className="said measure text-ink">“{cite.quote}”</blockquote>
      <figcaption className="mt-1.5">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(chipCls, "press hover:text-ink")}>
            {body}
          </a>
        ) : (
          <span className={chipCls}>{body}</span>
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

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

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
  const [more, setMore] = useState(false);
  const { ledger } = report;
  const sc = ledger.scorecard;
  const graded = sc.delivered + sc.partial + sc.missed;
  const insufficient = graded < MIN_GRADED;

  const groups = useMemo(() => {
    const filtered = filter ? ledger.promises.filter((p) => p.outcome === filter) : ledger.promises;
    // Oldest promise first, like a ledger; stable within a period.
    const rows = filtered
      .map((p, i) => ({ p, i }))
      .sort((a, b) => periodKey(a.p.madeIn) - periodKey(b.p.madeIn) || a.i - b.i)
      .map((x) => x.p);
    const out: { period: string; items: PromiseT[] }[] = [];
    for (const p of rows) {
      const g = out[out.length - 1];
      if (g && g.period === p.madeIn) g.items.push(p);
      else out.push({ period: p.madeIn, items: [p] });
    }
    return out;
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
  const segs = report.business.segments;
  const anyShare = segs.some((s) => s.share != null);

  return (
    <article>
      <PageHeader
        back={{ href: "/research", label: "Research" }}
        title={report.name}
        eyebrow={`${report.symbol}, report of ${fmtDate(report.generatedAt)}.${read ? ` ${cap(read)} read.` : ""}`}
        right={sample ? <SampleBadge label="Sample report" /> : undefined}
      />

      {/* The verdict: the score set as a plain figure, the plain sentence, and one ruled row of outcome tags that
          filter the ledger. */}
      <section className="sheet rise mx-4 mt-4 p-4" aria-label="Credibility">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <p className="fig figure-xl text-display text-ink">
            {insufficient ? "–" : Math.max(0, Math.min(100, Math.round(ledger.credibility)))}
            {!insufficient && <span className="ml-1 text-small font-medium tracking-normal text-ink-2">/100</span>}
          </p>
          <div className="min-w-0 pb-0.5">
            <p className="text-head font-semibold text-ink">{insufficient ? "Not enough evidence yet" : credibilityWord(ledger.credibility)}</p>
            <p className="text-label text-ink-2">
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
          </div>
        </div>

        <p className="measure mt-3 text-body text-ink">{scoreSentence(sc)}</p>

        {/* Two ruled rows of outcome tags that filter the ledger: what the score counts, and what it leaves out. */}
        <div role="group" aria-label="Filter promises by outcome" className="mt-3 divide-y divide-line border-y border-line">
          {[
            { label: "In the score", outcomes: GRADED },
            { label: "Not scored", outcomes: ["pending", "unverifiable"] as Outcome[] },
          ].map((row) => (
            <div key={row.label} className="flex flex-wrap items-center gap-x-0.5">
              <span className="w-[5.75rem] shrink-0 text-meta text-ink-3">{row.label}</span>
              {row.outcomes.map((o) => (
                <FilterTag key={o} outcome={o} value={sc[o] ?? 0} active={filter === o} onClick={() => toggle(o)} />
              ))}
            </div>
          ))}
        </div>

        <div className="mt-3 border-t border-line pt-3">
          <p className={clsx("measure text-small text-ink", !more && "line-clamp-3")} id="vera-summary">
            {ledger.verdict}
          </p>
          <button
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            aria-controls="vera-summary"
            className="press -ml-1 flex min-h-11 items-center rounded-lg px-1 text-label font-medium text-accent hover:underline"
          >
            {more ? "Show less" : "Read VERA’s summary"}
          </button>
        </div>
      </section>

      {/* The promise ledger */}
      <section aria-label="Promise ledger">
        <SectionLabel
          right={
            filter ? (
              <button onClick={() => setFilter(null)} className="press btn btn-line text-label font-medium">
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
          <p className="sheet measure mx-4 p-4 text-body text-ink-2">
            Management made no specific, checkable commitments in the last four calls. That is itself a signal: they don’t guide.
          </p>
        ) : (
          <div className="px-4">
            {groups.map((g, gi) => {
              const transcript = transcriptFor(g.period);
              const tHref = transcript ? safeHref(transcript.url) : null;
              return (
                <div key={g.period} className={gi > 0 ? "mt-4" : undefined}>
                  <div className="flex min-h-11 items-center justify-between gap-3 px-1">
                    <h3 className="fig text-small font-semibold text-ink">
                      Promised on the {g.period} <Term k="earningsCall">call</Term>
                    </h3>
                    {tHref && (
                      <a
                        href={tHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${transcript!.label}`}
                        className="press -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-label font-medium text-accent hover:underline"
                      >
                        Transcript <ArrowUpRight size={14} aria-hidden />
                      </a>
                    )}
                  </div>
                  <ol className="sheet rows">
                    {g.items.map((p) => (
                      <PromiseRow key={p.id} p={p} sources={sources} />
                    ))}
                  </ol>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Financials */}
      {report.financials.quarters.length > 0 && (
        <section aria-label="Reported numbers">
          <SectionLabel right={report.financials.quarters[0]?.basis}>Reported numbers</SectionLabel>
          <div className="sheet mx-4 overflow-hidden pt-2">
            <ResultsTable quarters={report.financials.quarters} />
          </div>
          {report.financials.note && <p className="measure px-5 pt-2 text-label text-ink-2">{report.financials.note}</p>}
        </section>
      )}

      {/* Business snapshot */}
      <section aria-label="Business">
        <SectionLabel>The business</SectionLabel>
        <div className="sheet rows mx-4">
          <p className="measure p-4 text-body text-ink">{report.business.oneLiner}</p>
          {segs.map((s) => (
            <SegmentRow key={s.name} s={s} anyShare={anyShare} />
          ))}
          {report.business.cite && (
            <div className="p-4">
              <Cite cite={report.business.cite} sources={sources} />
            </div>
          )}
        </div>
      </section>

      {/* Guidance */}
      {report.guidance.length > 0 && (
        <section aria-label="Current guidance">
          <SectionLabel>What they’re promising now</SectionLabel>
          <ul className="sheet rows mx-4">
            {report.guidance.map((g, i) => (
              <Expandable
                key={i}
                head={
                  <>
                    <p className="text-meta text-ink-2">{g.topic}</p>
                    <p className="measure text-small font-medium text-ink">{g.statement}</p>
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
                <div key={side} className="sheet rows">
                  <div className="p-4 pb-3">
                    <span className={clsx("chip", side === "bull" ? "chip-gain" : "chip-loss")}>
                      {side === "bull" ? <TrendingUp size={12} strokeWidth={2.5} aria-hidden /> : <TrendingDown size={12} strokeWidth={2.5} aria-hidden />}
                      {side === "bull" ? "Bull case" : "Bear case"}
                    </span>
                  </div>
                  {report.bullBear[side].map((b, i) => (
                    <div key={i} className="p-4">
                      <h3 className="measure text-small font-semibold text-ink">{b.point}</h3>
                      <Cite cite={b.cite} sources={sources} className="mt-2" />
                    </div>
                  ))}
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Sources + receipt */}
      <section aria-label="Sources">
        <SectionLabel>Sources read</SectionLabel>
        <ul className="sheet rows mx-4">
          {report.sources.map((s) => (
            <li key={s.id}>
              <SourceRow s={s} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="px-5 pb-6 pt-6 text-label text-ink-2">
        <p>
          <span className="fig font-medium text-ink">{report.cost.calls}</span> model {report.cost.calls === 1 ? "call" : "calls"},{" "}
          <span className="fig font-medium text-ink">{Math.round(tokens / 1000).toLocaleString("en-IN")}k</span> tokens,{" "}
          {report.cost.cached ? (
            "served from cache"
          ) : (
            <>
              built in <span className="fig font-medium text-ink">{Math.round((report.cost.ms || elapsedMs) / 1000)}</span> s
            </>
          )}
          .
        </p>
        <p>
          {cap(list(report.cost.models))}, generated {fmtDate(report.generatedAt)}.
        </p>
        {onRefresh && report.cost.cached && (
          <button onClick={onRefresh} className="press btn btn-line mt-3 text-label font-medium">
            <RotateCw size={14} aria-hidden /> Rebuild from latest documents
          </button>
        )}
      </footer>
    </article>
  );
}

/** One outcome in the ruled tag row: its count (in the verdict's colour when graded) and its word. Filters the ledger. */
function FilterTag({ outcome, value, active, onClick }: { outcome: Outcome; value: number; active: boolean; onClick: () => void }) {
  const m = OUTCOME_META[outcome];
  return (
    <button
      onClick={onClick}
      disabled={!value}
      aria-pressed={active}
      aria-label={`${m.label}: ${value}. Show only these`}
      className={clsx(
        "press inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-label",
        active ? "bg-accent-soft text-accent" : "text-ink-2 enabled:hover:bg-card-2",
        "disabled:cursor-default",
      )}
    >
      <span className={clsx("fig font-semibold", active ? "text-accent" : value && GRADED.includes(outcome) ? m.ink : "text-ink")}>{value}</span>
      {m.label}
    </button>
  );
}

function SourceRow({ s }: { s: SourceDoc }) {
  const href = safeHref(s.url);
  const body = (
    <>
      <span className="fig flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-card-2 px-1.5 text-meta font-semibold text-ink">{s.id}</span>
      <span className="min-w-0 flex-1 text-small">{s.label}</span>
      {href && <ArrowUpRight size={16} aria-hidden className="shrink-0 text-ink-2" />}
    </>
  );
  const cls = "flex min-h-11 items-center gap-3 px-4 py-2";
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
    <li>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left hover:bg-card-2">
        <div className="min-w-0 flex-1">{head}</div>
        <ChevronDown size={18} className={clsx("mt-1 shrink-0 text-ink-2 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <Expand open={open} className="px-4 pb-4">
        {children}
      </Expand>
    </li>
  );
}

function PromiseRow({ p, sources }: { p: PromiseT; sources: Map<string, SourceDoc> }) {
  const [open, setOpen] = useState(false);
  const terms = [p.target && `target ${p.target}`, p.dueBy && `by ${p.dueBy}`].filter(Boolean).join(", ");
  const didFallback = p.outcome === "pending" ? "Not due yet." : "Nothing later on the record.";
  const quotes = 1 + p.evidence.length;
  const graded = OUTCOME_META[p.outcome]?.label ?? "No evidence";
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <span className="pt-0.5 text-label text-ink-2">{p.topic}</span>
        <VerdictChip outcome={p.outcome} />
      </div>
      <dl className="mt-3 grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 gap-y-2">
        <dt className="pt-0.5 text-label text-ink-3">Said</dt>
        <dd className="text-small text-ink">
          {p.claim}
          {terms && <span className="mt-0.5 block text-label text-ink-2">{cap(terms)}</span>}
        </dd>
        <dt className="pt-0.5 text-label text-ink-3">Did</dt>
        <dd className={clsx("line-clamp-3 text-small", p.actual ? "text-ink" : "text-ink-2")}>{p.actual ?? didFallback}</dd>
      </dl>
      <button onClick={() => setOpen(true)} aria-expanded={open} aria-haspopup="dialog" className="press btn btn-soft mt-3 w-full justify-between">
        <span className="flex items-center gap-2">
          <Quote size={15} aria-hidden /> Receipts
        </span>
        <span className="fig text-label font-normal text-ink-2">
          {quotes} {quotes === 1 ? "quote" : "quotes"}
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={`${p.topic}: receipts`}>
        <div className="flex items-start justify-between gap-3">
          <span className="text-label text-ink-2">
            {p.topic}, made in <span className="fig">{p.madeIn}</span>
          </span>
          <VerdictChip outcome={p.outcome} />
        </div>
        <h2 className="mt-2 text-head font-semibold text-ink">{p.claim}</h2>
        {terms && <p className="mt-1 text-small text-ink-2">{cap(terms)}</p>}

        <h3 className="mt-5 text-label font-semibold text-ink-2">Said</h3>
        <Cite cite={p.said} sources={sources} className="mt-2" />

        <h3 className="mt-5 text-label font-semibold text-ink-2">What happened</h3>
        {p.evidence.length > 0 ? (
          <div className="space-y-2 pt-2">
            {p.evidence.map((c, i) => (
              <Cite key={i} cite={c} sources={sources} />
            ))}
          </div>
        ) : (
          <p className="mt-2 rounded-[6px] border border-dashed border-line-strong px-3 py-3 text-small text-ink-2">No later document addresses this.</p>
        )}

        <div className="inset mt-5 p-3">
          <p className="text-label font-semibold text-ink">Why VERA graded it {graded}</p>
          <p className="measure mt-1 text-small text-ink">{p.assessment}</p>
        </div>
      </Sheet>
    </li>
  );
}

function SegmentRow({ s, anyShare }: { s: ResearchReport["business"]["segments"][number]; anyShare: boolean }) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-small font-semibold text-ink">{s.name}</p>
          {s.note && <p className="text-label text-ink-2">{s.note}</p>}
        </div>
        {anyShare && <span className="fig shrink-0 text-small font-semibold text-ink">{s.share != null ? `${Math.round(s.share)}%` : "—"}</span>}
      </div>
      {s.share != null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-ink-3" style={{ width: `${Math.min(100, Math.max(0, s.share))}%` }} />
        </div>
      )}
    </div>
  );
}
