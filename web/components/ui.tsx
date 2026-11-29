import Link from "next/link";
import clsx from "clsx";
import { ArrowUpRight, ChevronLeft } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { fmtPct, safeHref, tone, toneClass } from "@/lib/format";
import { smoothPath, tintClass } from "./chart";

/** Stagger index for the screen-enter rise. */
export const rise = (d: number) => ({ "--d": d }) as CSSProperties;

/** The VERA mark: graphite tile, white V, ink-blue dot. Matches app/icon.svg. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <rect width="512" height="512" rx="96" fill="#1a1d21" />
      <path d="M128 128h72l56 176 56-176h72l-92 256h-72z" fill="#ffffff" />
      <circle cx="376" cy="352" r="32" fill="#7f9cf0" />
    </svg>
  );
}

/**
 * Screen head, one pattern for every screen.
 * Top row: VERA's mark and name on a tab's root screen, or a back link on a detail screen; `right` sits opposite.
 * Then `title` (the screen's h1) and `eyebrow`, rendered as a quiet meta line *under* the title (never above it).
 * Without a title, `eyebrow` sits beside the mark. `children` follow (a lede sentence, a control).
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
      <div className="flex min-h-12 items-center justify-between gap-3 pt-1">
        {back ? (
          <Link href={back.href} className="press -ml-2 flex min-h-11 items-center gap-0.5 rounded-lg pl-1 pr-3 text-small font-medium text-accent hover:bg-card">
            <ChevronLeft size={20} aria-hidden /> {back.label}
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <Mark size={24} />
            <span className="text-small font-semibold tracking-[0.01em] text-ink">VERA</span>
            {!title && eyebrow && <span className="min-w-0 truncate text-label text-ink-2">{eyebrow}</span>}
          </div>
        )}
        {right}
      </div>
      {title && <h1 className="mt-2 text-h1 font-semibold text-ink">{title}</h1>}
      {title && eyebrow && <p className="mt-1 text-label text-ink-2">{eyebrow}</p>}
      {children}
    </header>
  );
}

/** Section heading (h2): sentence case. Optional quiet note or control on the right. */
export function SectionLabel({ children, right, className, id }: { children: ReactNode; right?: ReactNode; className?: string; id?: string }) {
  return (
    <div className={clsx("flex min-h-11 items-end justify-between gap-3 px-4 pb-2 pt-7", className)} id={id}>
      <h2 className="text-head font-semibold text-ink">{children}</h2>
      {right && <div className="shrink-0 text-label text-ink-2">{right}</div>}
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
    <span title="The live data file wasn't available, so VERA is showing bundled sample data." className="chip chip-amber shrink-0">
      {label}
    </span>
  );
}

export function ExtLink({ href, children, className }: { href: string | null | undefined; children: ReactNode; className?: string }) {
  const safe = safeHref(href);
  if (!safe) return <span className={clsx("inline-flex items-center text-ink-2/70", className)}>{children}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className={clsx("inline-flex items-center gap-1 font-medium text-accent hover:underline", className)}>
      {children}
      <ArrowUpRight size={14} aria-hidden className="shrink-0" />
    </a>
  );
}

/** Company monogram: two letters of the ticker on a quiet tint. Stands in for logos we don't have. */
export function Monogram({ symbol, size = 36, className }: { symbol: string; size?: number; className?: string }) {
  const letters = symbol.replace(/[^A-Z0-9]/gi, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span className={clsx("mono", tintClass(symbol), className)} style={{ width: size, height: size, fontSize: `${(size * 0.34) / 16}rem` }} aria-hidden>
      {letters}
    </span>
  );
}

/** Segmented control: recessed track, raised cell that slides. Every option gets an equal 44px cell. */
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
      <span className="seg-ind" aria-hidden style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${i * 100}%)` }} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={String(o.value)} role="radio" aria-checked={active} onClick={() => onChange(o.value)} className="press fig px-2">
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
    <div className="space-y-3 px-4 pt-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-2/5" />
      <div className="sheet space-y-3 p-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <Skeleton className="h-12 w-full" />
      <div className="sheet rows">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2.5 p-4">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A failure that says what went wrong and, when there is one, the way out. */
export function ErrorBlock({ title, detail, action }: { title: string; detail?: string; action?: { href: string; label: string } }) {
  return (
    <div className="px-4 pt-6">
      <div className="sheet p-5" role="alert">
        <p className="text-head font-semibold">{title}</p>
        {detail && <p className="measure mt-2 text-body text-ink-2">{detail}</p>}
        {action && (
          <Link href={action.href} className="press btn btn-line mt-4">
            {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * Smooth sparkline. Neutral by default: on a row whose day move is already coloured, the trend line must not add a
 * second, conflicting red/green signal. `tone="direction"` colours it by the period's change; only for a chart that
 * stands alone.
 */
export function Sparkline({
  values,
  width = 72,
  height = 28,
  className,
  id,
  tone = "neutral",
}: {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
  id: string;
  tone?: "neutral" | "direction";
}) {
  if (values.length < 2) return <svg width={width} height={height} className={className} aria-hidden />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = (width - 4) / (values.length - 1);
  const pts = values.map((v, i) => [i * step, height - 4 - ((v - min) / span) * (height - 8)] as const);
  const up = values[values.length - 1] >= values[0];
  const color = tone === "neutral" ? "var(--ink-2)" : up ? "var(--gain)" : "var(--loss)";
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  const gid = `spk-${id.replace(/[^A-Za-z0-9_-]/g, "")}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={clsx("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.1" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${last[0].toFixed(1)},${height}L0,${height}Z`} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.2} fill={color} />
    </svg>
  );
}
