import type { Category } from "./types";

const TZ = "Asia/Kolkata";

/** ₹ crore, Indian grouping. 12345.6 -> "₹12,346 cr"; small values keep one decimal. */
export function fmtCr(n: number | null | undefined, opts: { unit?: boolean } = {}): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const s = n.toLocaleString("en-IN", {
    maximumFractionDigits: abs < 100 ? 1 : 0,
    minimumFractionDigits: 0,
  });
  return opts.unit === false ? s : `₹${s} cr`;
}

export function fmtNum(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtPrice(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
}

/** Signed percent: +4.2%, −1.0%. Uses a true minus sign. */
export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const v = Math.abs(n).toFixed(digits);
  if (Number(v) === 0) return `${v}%`;
  return `${n > 0 ? "+" : "−"}${v}%`;
}

export function fmtMultiple(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${n.toFixed(1)}×`;
}

/** Share volume in Indian units: 12.4L, 1.3Cr. */
export function fmtVolume(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n >= 1e7) return `${(n / 1e7).toFixed(2)}Cr`;
  if (n >= 1e5) return `${(n / 1e5).toFixed(1)}L`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

export function tone(n: number | null | undefined): "up" | "down" | "flat" {
  if (n == null || !Number.isFinite(n) || Math.abs(n) < 0.05) return "flat";
  return n > 0 ? "up" : "down";
}

export function toneClass(n: number | null | undefined): string {
  const t = tone(n);
  return t === "up" ? "text-up" : t === "down" ? "text-down" : "text-muted";
}

/** "3h ago", "2d ago" measured against an anchor (the snapshot time, not the wall clock). */
export function relTime(iso: string, anchorMs: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const mins = Math.max(0, Math.round((anchorMs - t) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return fmtDate(iso);
}

export function fmtDate(iso: string, withWeekday = false): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    ...(withWeekday ? { weekday: "short" } : {}),
  });
}

export function fmtLongDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
}

export function fmtClock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
}

/** "Sep 2026" -> "Q2 FY27". Returns the input if it doesn't parse. */
export function fiscalQuarter(label: string): string {
  const m = /^([A-Za-z]{3})[a-z]*\s+(\d{4})$/.exec(label.trim());
  if (!m) return label;
  const mon = m[1].toLowerCase();
  const yr = Number(m[2]);
  const map: Record<string, [number, number]> = { jun: [1, 1], sep: [2, 1], dec: [3, 1], mar: [4, 0] };
  const q = map[mon];
  if (!q) return label;
  return `Q${q[0]} FY${String((yr + q[1]) % 100).padStart(2, "0")}`;
}

/** Short quarter label for table headers: "Sep 2026" -> "Sep 26". */
export function shortQuarter(label: string): string {
  const m = /^([A-Za-z]{3})[a-z]*\s+(\d{4})$/.exec(label.trim());
  return m ? `${m[1]} ’${m[2].slice(2)}` : label;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  results: "Results",
  "M&A": "M&A",
  fund_raise: "Fund raise",
  management_change: "Management change",
  litigation: "Litigation",
  insider_trading: "Insider trading",
  earnings_call: "Earnings call",
  investor_meetings: "Investor meetings",
  credit_rating: "Credit rating",
  dividend: "Dividend",
  bonus_split: "Bonus / split",
  capex: "Capex / orders",
  press_release: "Press release",
  postal_ballot: "Postal ballot",
  agm_egm: "AGM / EGM",
  pledging: "Pledging",
  unclassified: "Other",
};

export const ALL_CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export function initials(name: string): string {
  const parts = name
    .replace(/^(Mr|Ms|Mrs|Dr|Shri|Smt)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function normaliseSymbol(s: string): string {
  return s.trim().toUpperCase().replace(/\s+/g, "");
}

/** plural(1, "filing") -> "1 filing"; plural(3, "filing") -> "3 filings"; irregulars via `many`. */
export function plural(n: number, word: string, many?: string): string {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? word : (many ?? `${word}s`)}`;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** Small counts read as words in prose ("four"), ten and above as numerals ("18"). */
export function numWord(n: number, capital = false): string {
  const s = n >= 0 && n < 10 && Number.isInteger(n) ? WORDS[n] : n.toLocaleString("en-IN");
  return capital ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Returns the URL only if it is a real https link that points somewhere (not a bare site root). */
export function safeHref(href: string | null | undefined): string | null {
  if (!href) return null;
  try {
    const u = new URL(href);
    if (u.protocol !== "https:") return null;
    if (u.pathname === "/" || u.pathname === "") return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Page anchors only make sense on documents, never on HTML pages or site roots. */
export function docHref(href: string | null | undefined, page?: number | null): string | null {
  const h = safeHref(href);
  if (!h) return null;
  if (!page) return h;
  const u = new URL(h);
  const isDoc = /\.pdf$/i.test(u.pathname) || /AnnPdfOpen/i.test(u.pathname) || /[?&]Pname=/i.test(u.search);
  return isDoc && !u.hash ? `${h}#page=${page}` : h;
}
