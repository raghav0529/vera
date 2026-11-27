"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import type { Company } from "@/lib/types";
import { useSnapshot } from "@/lib/snapshot";
import { fmtDate, fmtPct, fmtPrice, numWord, toneClass } from "@/lib/format";
import { patYoY } from "../Results";
import { CountUp } from "../motion";
import { Term } from "../Term";
import { ErrorBlock, LoadingBlock, Monogram, PageHeader, Pct, rise, SampleBadge, Segmented, Sparkline } from "../ui";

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
        <PageHeader eyebrow="Portfolio" />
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
      <PageHeader eyebrow={asOf ? `Portfolio, close of ${fmtDate(asOf, true)}` : "Portfolio"} right={ready.sample ? <SampleBadge /> : undefined} />

      <div className="space-y-3 px-4 pt-3">
        <section className="hero rise px-5 pb-5 pt-5" style={rise(0)} aria-label="Portfolio today">
          <p className="text-[14px] font-bold text-ink-2">
            Your {numWord(n)} holdings, <Term k="equalWeight">equal-weight</Term>
          </p>
          <h1 className="mt-2 flex items-end gap-2.5">
            <CountUp value={avg} format={(v) => fmtPct(v, 2)} className={clsx("figure-xl text-[56px]", avg >= 0 ? "text-lime" : "text-loss")} />
            <span className="pb-1 text-[17px] font-extrabold">on the day</span>
          </h1>
          {priced.length > 0 && (
            <>
              <div className="mt-5 flex h-2 gap-1 overflow-hidden" aria-hidden>
                <span className="rounded-full bg-lime" style={{ flex: up || 0.0001 }} />
                <span className="rounded-full bg-white/20" style={{ flex: down || 0.0001 }} />
              </div>
              <p className="mt-2 flex justify-between text-[13px] font-semibold text-ink-2">
                <span>
                  <span className="fig text-ink">{up}</span> rose
                </span>
                <span>
                  <span className="fig text-ink">{down}</span> fell or held
                </span>
              </p>
            </>
          )}
        </section>

        <div className="rise" style={rise(1)}>
          <Segmented label="Sort" options={SORTS} value={sort} onChange={setSort} />
        </div>

        <ul className="card rise overflow-hidden" style={rise(2)}>
          {rows.map((c) => (
            <Row key={c.symbol} c={c} sort={sort} />
          ))}
        </ul>
      </div>
      <p className="measure px-5 pb-6 pt-4 text-[12.5px] text-ink-2">{priced[0] ? `Sparklines show the last ${priced[0].price!.spark.length} sessions. ` : ""}Profit, under each price, is the latest quarter’s profit after tax against the same quarter a year earlier.</p>
    </>
  );
}

function Row({ c, sort }: { c: Company; sort: Sort }) {
  const p = c.price;
  const yoy = patYoY(c.results);
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/company/${encodeURIComponent(c.symbol)}`} className="press flex min-h-[72px] items-center gap-3 px-4 py-3 hover:bg-card-2">
        <Monogram symbol={c.symbol} size={40} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[14px] font-bold leading-[1.25] text-ink">{c.name}</span>
          <span className="fig mt-0.5 block truncate text-[12px] font-semibold text-ink-2">{c.symbol}</span>
        </span>
        <span className="w-[48px] shrink-0">{p && <Sparkline id={`pf-${c.symbol}`} values={p.spark} width={48} height={28} />}</span>
        <span className="w-[74px] shrink-0 text-right">
          <span className="fig block text-[14.5px] font-extrabold leading-tight">{p ? fmtPrice(p.close) : "—"}</span>
          <span className={clsx("fig mt-0.5 block text-[12.5px] font-bold leading-tight", p ? toneClass(p.chgPct) : "text-ink-2")}>{p ? fmtPct(p.chgPct, 2) : "—"}</span>
          <span className="fig mt-0.5 block whitespace-nowrap text-[11.5px] font-semibold leading-tight text-ink-2" title="PAT, latest quarter vs the same quarter last year">
            Profit <Pct value={yoy} digits={0} className={clsx(sort === "pat" ? "font-extrabold" : "font-semibold")} />
          </span>
        </span>
      </Link>
    </li>
  );
}
