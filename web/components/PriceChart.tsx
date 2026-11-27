"use client";

import clsx from "clsx";
import { useId, useMemo, useRef, useState } from "react";
import type { PriceBlock } from "@/lib/types";
import { fmtDate, fmtPct, fmtPrice, fmtVolume, toneClass } from "@/lib/format";
import { smoothPath } from "./chart";

const W = 360;
const H = 196;
const PRICE_TOP = 10;
const PRICE_H = 132;
const VOL_TOP = 156;
const PAD_R = 6;

/**
 * Close as a smooth line with a lime area fill, volume underneath, touch/mouse scrubbing. Built for the dark
 * hero card. Days whose volume crossed the alert multiple are lit in lime.
 */
export function PriceChart({ price, volMultiple = 2 }: { price: PriceBlock; volMultiple?: number }) {
  const h = price.history;
  const [idx, setIdx] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const gid = `pc-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;

  const geo = useMemo(() => {
    const closes = h.map((x) => x.c);
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const span = max - min || 1;
    const step = (W - PAD_R) / Math.max(1, h.length - 1);
    const y = (c: number) => PRICE_TOP + (1 - (c - min) / span) * PRICE_H;
    const vmax = Math.max(...h.map((x) => x.v), 1);
    const avg = h.map((_, i) => {
      const prior = h.slice(Math.max(0, i - 20), i).filter((p) => p.v > 0);
      return prior.length >= 5 ? prior.reduce((s, p) => s + p.v, 0) / prior.length : null;
    });
    const line = smoothPath(h.map((x, i) => [i * step, y(x.c)] as const));
    return {
      min,
      max,
      step,
      y,
      line,
      area: `${line}L${((h.length - 1) * step).toFixed(1)},${PRICE_TOP + PRICE_H + 8}L0,${PRICE_TOP + PRICE_H + 8}Z`,
      bars: h.map((x, i) => ({
        x: i * step,
        h: (x.v / vmax) * (H - VOL_TOP - 2),
        spike: avg[i] != null && x.v / avg[i]! >= volMultiple,
      })),
    };
  }, [h, volMultiple]);

  if (h.length < 2) return null;
  const first = h[0].c;
  const lastI = h.length - 1;
  const active = idx != null ? h[idx] : h[lastI];
  const activePrev = idx != null && idx > 0 ? h[idx - 1].c : h.length > 1 ? h[h.length - 2].c : active.c;
  const dayChg = (active.c / activePrev - 1) * 100;
  const periodChg = (h[lastI].c / first - 1) * 100;
  const bw = Math.max(1.5, geo.step * 0.55);
  const cx = (idx ?? lastI) * geo.step;
  const cy = geo.y(active.c);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setIdx(Math.max(0, Math.min(h.length - 1, Math.round(x / geo.step))));
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-3 px-5">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-ink-2">{fmtDate(active.d, true)}</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <span className="fig text-[20px] font-extrabold">{fmtPrice(active.c)}</span>
            <span className={clsx("fig text-[14px] font-bold", toneClass(dayChg))}>{fmtPct(dayChg)}</span>
          </p>
          <p className="text-[12.5px] font-semibold text-ink-2">
            Volume <span className="fig text-ink">{fmtVolume(active.v)}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[12.5px] font-semibold text-ink-2">{h.length} sessions</p>
          <p className={clsx("fig mt-0.5 text-[16px] font-extrabold", toneClass(periodChg))}>{fmtPct(periodChg)}</p>
        </div>
      </div>
      <div className="mt-3 px-3">
        <svg
          ref={ref}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full touch-pan-y select-none overflow-visible"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setIdx(null)}
          role="img"
          aria-label={`Price over ${h.length} sessions: from ${fmtPrice(first)} to ${fmtPrice(h[lastI].c)}`}
        >
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--lime)" stopOpacity="0.32" />
              <stop offset="1" stopColor="var(--lime)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((t) => (
            <line key={t} x1={0} x2={W} y1={PRICE_TOP + t * PRICE_H} y2={PRICE_TOP + t * PRICE_H} stroke="rgb(255 255 255 / 0.08)" strokeDasharray="2 5" strokeWidth={1} />
          ))}
          <line x1={0} x2={W} y1={geo.y(first)} y2={geo.y(first)} stroke="rgb(255 255 255 / 0.3)" strokeDasharray="2 3" strokeWidth={0.75} />
          <text x={W - PAD_R} y={geo.y(geo.max) - 4} textAnchor="end" className="fig fill-on-hero-2 text-[10px] font-semibold">
            {fmtPrice(geo.max)}
          </text>
          <text x={W - PAD_R} y={geo.y(geo.min) + 13} textAnchor="end" className="fig fill-on-hero-2 text-[10px] font-semibold">
            {fmtPrice(geo.min)}
          </text>
          <path d={geo.area} fill={`url(#${gid})`} />
          <path d={geo.line} fill="none" stroke="var(--lime)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {geo.bars.map((b, i) => (
            <rect
              key={i}
              x={b.x - bw / 2}
              y={H - b.h}
              width={bw}
              height={Math.max(0.5, b.h)}
              rx={Math.min(1.5, bw / 2)}
              fill={b.spike ? "var(--lime)" : "rgb(255 255 255 / 0.5)"}
              opacity={b.spike ? (idx == null || idx === i ? 0.95 : 0.6) : idx == null || idx === i ? 0.45 : 0.25}
            />
          ))}
          {idx != null && <line x1={cx} x2={cx} y1={0} y2={H} stroke="rgb(255 255 255 / 0.45)" strokeWidth={0.75} />}
          <circle cx={cx} cy={cy} r={9} fill="var(--lime)" opacity={0.18} />
          <circle cx={cx} cy={cy} r={4} fill="var(--lime)" stroke="var(--hero)" strokeWidth={2} />
        </svg>
      </div>
      <p className="mt-2 flex items-center gap-2 px-5 text-[12px] font-semibold text-ink-2">
        <span className="inline-block h-2.5 w-1.5 rounded-sm bg-lime" aria-hidden />
        Volume at least {volMultiple}× its 20-day average
      </p>
    </div>
  );
}
