"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import type { Company } from "@/lib/types";
import { useSnapshot } from "@/lib/snapshot";
import { fmtDate, fmtPct, fmtPrice, toneClass } from "@/lib/format";
import { patYoY } from "../Results";
import { Term } from "../Term";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, SampleBadge, Segmented, Sparkline } from "../ui";

type Sort = "book" | "day" | "pat";
const SORTS = [
  { value: "book" as const, label: "A–Z" },
  { value: "day" as const, label: "Today" },
  { value: "pat" as const, label: "Profit" },
];

export function PortfolioView() {
  const snap = useSnapshot();
  const [sort, setSort] = useState<Sort>("day");
  const ready = snap.status === "ready" ? snap : null;

  const rows = useMemo(() => {
    if (!ready) return [];
    const list = [...ready.data.companies];
    if (sort === "book") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "day") list.sort((a, b) => (b.price?.chgPct ?? -999) - (a.price?.chgPct ?? -999));
    if (sort === "pat") list.sort((a, b) => (patYoY(b.results) ?? -999) - (patYoY(a.results) ?? -999));
    return list;
  }, [ready, sort]);

  if (snap.status === "loading") {
    return (
      <>
        <PageHeader title="Portfolio" />
        <LoadingBlock />
      </>
    );
  }
  if (!ready) return <ErrorBlock title="Couldn't load the portfolio." />;

  const priced = ready.data.companies.filter((c) => c.price);
  const up = priced.filter((c) => c.price!.chgPct > 0).length;
  const down = priced.length - up;
  const avg = priced.length ? priced.reduce((s, c) => s + c.price!.chgPct, 0) / priced.length : 0;
  const asOf = priced[0]?.price?.asOf;
  const n = ready.data.companies.length;

  return (
    <>
      <PageHeader
        title="Portfolio"
        right={ready.sample ? <SampleBadge /> : undefined}
        eyebrow={
          <>
            Demo portfolio, {n} NSE stocks, <Term k="equalWeight">equal-weight</Term>
            {asOf ? `. Close of ${fmtDate(asOf, true)}` : ""}
          </>
        }
      />

      <div className="space-y-3 px-4 pt-4">
        <section className="sheet rise px-4 py-4" aria-label="Portfolio today">
          <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className={clsx("fig figure-xl text-display", avg >= 0 ? "text-gain" : "text-loss")}>{fmtPct(avg, 2)}</span>
            <span className="text-title text-ink-2">on the day</span>
          </p>
          {priced.length > 0 && (
            <>
              <div className="mt-4 flex h-1.5 gap-1 overflow-hidden" aria-hidden>
                <span className="rounded-full bg-gain" style={{ flex: up || 0.0001 }} />
                <span className="rounded-full bg-line-strong" style={{ flex: down || 0.0001 }} />
              </div>
              <p className="mt-2 flex justify-between text-label text-ink-2">
                <span>
                  <span className="fig font-semibold text-ink">{up}</span> rose
                </span>
                <span>
                  <span className="fig font-semibold text-ink">{down}</span> fell or held
                </span>
              </p>
            </>
          )}
        </section>

        <div className="rise">
          <Segmented label="Sort" options={SORTS} value={sort} onChange={setSort} />
        </div>

        <ul className="sheet rows rise overflow-hidden">
          {rows.map((c) => (
            <Row key={c.symbol} c={c} />
          ))}
        </ul>
      </div>
      <p className="measure px-5 pb-6 pt-4 text-label text-ink-2">{priced[0] ? `Sparklines show the last ${priced[0].price!.spark.length} sessions. ` : ""}Profit, under each price, is the latest quarter’s profit after tax against the same quarter a year earlier.</p>
    </>
  );
}

function Row({ c }: { c: Company }) {
  const p = c.price;
  const yoy = patYoY(c.results);
  return (
    <li>
      <Link href={`/company/${encodeURIComponent(c.symbol)}`} className="press flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-card-2">
        <Monogram symbol={c.symbol} size={32} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block text-small font-semibold text-ink">{c.name}</span>
          <span className="fig block text-meta text-ink-3">{c.symbol}</span>
        </span>
        <span className="w-14 shrink-0">{p && <Sparkline id={`pf-${c.symbol}`} values={p.spark} width={56} height={24} />}</span>
        <span className="w-[5.5rem] shrink-0 text-right">
          <span className="fig block text-small font-semibold text-ink">{p ? fmtPrice(p.close) : "—"}</span>
          <span className={clsx("fig block text-label", p ? toneClass(p.chgPct) : "text-ink-2")}>{p ? fmtPct(p.chgPct, 2) : "—"}</span>
          <span className="fig block whitespace-nowrap text-meta text-ink-2" title="PAT, latest quarter vs the same quarter last year">
            Profit {fmtPct(yoy, 0)}
          </span>
        </span>
      </Link>
    </li>
  );
}
