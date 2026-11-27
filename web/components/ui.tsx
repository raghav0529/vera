import Link from "next/link";
import clsx from "clsx";
import { ArrowUpRight, ChevronLeft } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { fmtPct, safeHref, tone, toneClass } from "@/lib/format";
import { smoothPath, tintClass } from "./chart";

/** Stagger index for the screen-enter rise. */
export const rise = (d: number) => ({ "--d": d }) as CSSProperties;

/** The VERA mark: forest tile, white V, lime dot. Matches app/icon.svg. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <rect width="512" height="512" rx="128" fill="#0f2b20" />
      <path d="M128 128h72l56 176 56-176h72l-92 256h-72z" fill="#eef6f0" />
      <circle cx="376" cy="352" r="32" fill="#c8f169" />
    </svg>
  );
}

/**
 * Screen head. On a tab's root screen it shows VERA's mark and a quiet context line; on a detail screen a
 * round back pill. `title` is the screen's h1.
 */
export function PageHeader({
  eyebrow,
  title,
  back,
  right,
  children,
}: {
  eyebrow?: ReactNode;
  title?: ReactNode;
  back?: { href: string; label: string };
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="pt-safe px-4">
      <div className="flex min-h-[60px] items-center justify-between gap-3 pt-2">
        {back ? (
          <Link
            href={back.href}
            className="press flex h-11 items-center gap-1 rounded-full bg-card pl-2.5 pr-4 text-[14px] font-bold text-ink shadow-[var(--shadow-card)]"
          >
            <ChevronLeft size={18} aria-hidden /> {back.label}
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <Mark />
            <div className="min-w-0 truncate text-[13px] font-semibold text-ink-2">{eyebrow}</div>
          </div>
        )}
        {right}
      </div>
      {back && eyebrow && <div className="mt-4 text-[13px] font-semibold text-ink-2">{eyebrow}</div>}
      {title && <h1 className={clsx("text-[28px] font-extrabold leading-[1.12] text-ink", back ? "mt-1" : "mt-4")}>{title}</h1>}
      {children}
    </header>
  );
}

/** Section heading: sentence case, bold. Optional quiet note or control on the right. */
export function SectionLabel({ children, right, className, id }: { children: ReactNode; right?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={clsx("flex min-h-[44px] items-end justify-between gap-3 px-5 pb-3 pt-8", className)} id={id}>
      <h2 className="text-[18px] font-extrabold leading-tight text-ink">{children}</h2>
      {right && <div className="shrink-0 text-[13px] font-semibold text-ink-2">{right}</div>}
    </div>
  );
}

export function Pct({ value, digits = 1, className }: { value: number | null | undefined; digits?: number; className?: string }) {
  return <span className={clsx("fig", toneClass(value), className)}>{fmtPct(value, digits)}</span>;
}

/** A signed % in a tinted pill, for the one change that matters on a row. */
export function PctChip({ value, digits = 1, className }: { value: number | null | undefined; digits?: number; className?: string }) {
  const t = tone(value);
  return <span className={clsx("chip fig", t === "up" ? "chip-gain" : t === "down" ? "chip-loss" : "", className)}>{fmtPct(value, digits)}</span>;
}

export function SampleBadge({ label = "Sample data" }: { label?: string }) {
  return (
    <span title="The live data file wasn't available, so VERA is showing bundled sample data." className="chip chip-amber">
      {label}
    </span>
  );
}

export function ExtLink({ href, children, className }: { href: string | null | undefined; children: ReactNode; className?: string }) {
  const safe = safeHref(href);
  if (!safe) return <span className={clsx("inline-flex items-center text-ink-2/70", className)}>{children}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className={clsx("inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink", className)}>
      {children}
      <ArrowUpRight size={14} aria-hidden className="shrink-0" />
    </a>
  );
}

/** Company monogram: two letters of the ticker on a quiet tint. Stands in for logos we don't have. */
export function Monogram({ symbol, size = 40, className }: { symbol: string; size?: number; className?: string }) {
  const letters = symbol.replace(/[^A-Z0-9]/gi, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span className={clsx("mono", tintClass(symbol), className)} style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }} aria-hidden>
      {letters}
    </span>
  );
}

/** Pill segmented control with a sliding indicator. Every option gets an equal cell. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className={clsx("seg", className)}>
      <span className="seg-ind" aria-hidden style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${i * 100}%)` }} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={String(o.value)} role="radio" aria-checked={active} onClick={() => onChange(o.value)} className="press fig px-3">
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} aria-hidden />;
}

export function LoadingBlock() {
  return (
    <div className="space-y-3 px-4 pt-6" aria-busy="true" aria-label="Loading">
      <div className="hero h-[188px] p-5">
        <Skeleton className="h-4 w-1/3 !bg-white/10" />
        <Skeleton className="mt-5 h-12 w-1/2 !bg-white/10" />
        <Skeleton className="mt-4 h-4 w-4/5 !bg-white/10" />
      </div>
      <Skeleton className="h-12 w-full !rounded-full" />
      {[0, 1].map((i) => (
        <div key={i} className="card space-y-3 p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 !rounded-full" />
            <Skeleton className="h-4 w-1/3" />
          </div>
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBlock({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="px-4 pt-16">
      <div className="card p-5">
        <p className="text-[20px] font-extrabold leading-tight">{title}</p>
        {detail && <p className="measure mt-2 text-[15px] text-ink-2">{detail}</p>}
      </div>
    </div>
  );
}

/** Smooth sparkline coloured by the period's direction, with a soft fill and an end dot. */
export function Sparkline({
  values,
  width = 72,
  height = 28,
  className,
  id,
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
  id: string;
}) {
  if (values.length < 2) return <svg width={width} height={height} className={className} aria-hidden />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = (width - 4) / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 4 - ((v - min) / span) * (height - 8)] as const);
  const up = values[values.length - 1] >= values[0];
  const color = up ? "var(--gain)" : "var(--loss)";
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  const gid = `spk-${id.replace(/[^A-Za-z0-9_-]/g, "")}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={clsx("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${last[0].toFixed(1)},${height}L0,${height}Z`} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.6} fill={color} />
    </svg>
  );
}
