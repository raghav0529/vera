import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/**
 * SSRF guard, part 1 (sync): an absolute-or-relative link → https URL on the default port with no credentials,
 * not an IP literal and not a local name. Empty/"#" hrefs are rejected (they would otherwise resolve to the base page).
 * Transcripts legitimately live on exchange hosts AND company IR sites (tcs.com, …), so hosts are not allowlisted;
 * part 2 (`assertPublicHost`) checks where the name actually resolves before every request/redirect hop.
 */
export function safeSourceUrl(href: string, base = "https://www.screener.in"): URL | null {
  const raw = (href ?? "").trim();
  if (!raw || raw === "#" || raw.startsWith("javascript:")) return null;
  try {
    const u = new URL(raw, base);
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
    const h = u.hostname.toLowerCase().replace(/\.$/, "");
    if (!h.includes(".") || /^[\d.]+$/.test(h) || h.startsWith("[") || /(^|\.)(localhost|local|internal|intranet)$/.test(h)) return null;
    if (u.pathname === "/" && !u.search) return null; // a site root is never a document
    return u;
  } catch {
    return null;
  }
}

/** True for loopback, private, link-local (incl. cloud metadata 169.254.169.254), CGNAT, multicast and ULA ranges. */
export function isPrivateAddress(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("ff");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19));
}

/** SSRF guard, part 2 (async): every address the host resolves to must be public. */
export async function assertPublicHost(u: URL): Promise<void> {
  const { lookup } = await import("node:dns/promises");
  const addrs = await lookup(u.hostname, { all: true, verbatim: true });
  if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new Error("Blocked source host");
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function sha(s: string): string {
  return createHash("sha1").update(s).digest("hex").slice(0, 16);
}

/** web/ root. Next runs with cwd = web/; scripts are also run from web/. */
export const WEB_ROOT = process.cwd();
export const CACHE_DIR = path.join(WEB_ROOT, ".cache", "research");
export const REPORT_DIR = path.join(WEB_ROOT, "public", "data", "research");

/** Best-effort file cache. Every failure (read-only FS on Vercel, missing file) is swallowed. */
export function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

export function writeJson(file: string, data: unknown): boolean {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function cacheFile(kind: string, key: string): string {
  const f = path.join(CACHE_DIR, `${kind}-${sha(key)}.json`);
  // keep the cache dir self-ignoring so it never lands in git
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const ig = path.join(CACHE_DIR, ".gitignore");
    if (!fs.existsSync(ig)) fs.writeFileSync(ig, "*\n");
  } catch {}
  return f;
}

/** Tiny async semaphore for rate-limit-friendly parallelism. */
export function limiter(max: number) {
  let active = 0;
  const q: (() => void)[] = [];
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    // A finishing task hands its slot straight to the next waiter (active stays constant),
    // so a newcomer can never slip past the queue between a decrement and a re-increment.
    if (active >= max) await new Promise<void>((r) => q.push(r));
    else active++;
    try {
      return await fn();
    } finally {
      const next = q.shift();
      if (next) next();
      else active--;
    }
  };
}

/**
 * A failure that happens before any LLM call (unknown ticker, no transcripts, PDFs unreachable). The route maps it to
 * a 4xx/5xx with this message and refunds the caller's live-run allowance — nothing was spent.
 */
export class PreLlmError extends Error {
  constructor(message: string, readonly status: 404 | 502) {
    super(message);
    this.name = "PreLlmError";
  }
}
