/** Download a transcript PDF and extract per-page text (page numbers preserved). */
import { extractText, getDocumentProxy } from "unpdf";
import { UA, assertPublicHost, cacheFile, readJson, safeSourceUrl, writeJson } from "./util";

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_PAGES = 150;
const MAX_REDIRECTS = 3;

/** Fetch with manual redirects (each hop SSRF-checked: https + public DNS) and a hard byte cap. Returns null on non-2xx. */
async function downloadCapped(startUrl: string, headers: Record<string, string>): Promise<Uint8Array | null> {
  const first = safeSourceUrl(startUrl);
  if (!first) throw new Error("Blocked source host");
  let u: URL = first;
  const signal = AbortSignal.timeout(30_000);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(u); // re-checked on every hop, so a redirect can't pivot to an internal address
    const res: Response = await fetch(u.href, { headers, signal, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      await res.body?.cancel().catch(() => {});
      const next = loc ? safeSourceUrl(loc, u.href) : null;
      if (!next) throw new Error("Blocked or invalid redirect");
      u = next;
      continue;
    }
    if (!res.ok || !res.body) {
      await res.body?.cancel().catch(() => {});
      return null;
    }
    const cl = Number(res.headers.get("content-length"));
    if (Number.isFinite(cl) && cl > MAX_BYTES) {
      await res.body.cancel().catch(() => {});
      throw new Error("Document too large");
    }
    const chunks: Uint8Array[] = [];
    let n = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > MAX_BYTES) {
        await reader.cancel().catch(() => {});
        throw new Error("Document too large");
      }
      chunks.push(value);
    }
    const out = new Uint8Array(n);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  }
  throw new Error("Too many redirects");
}

export interface Page {
  page: number; // 1-based
  text: string;
}

/** Light, safe cleanup: collapse whitespace, drop page-number/URL-only lines. Quotes are verified
 *  against this same cleaned text, so cleaning can never create phantom matches. */
export function cleanPage(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && !/^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(l) && !/^https?:\/\/\S+$/i.test(l))
    .join(" ");
}

export async function readPdf(url: string): Promise<Page[]> {
  const cf = cacheFile("pdf", url);
  const hit = readJson<Page[]>(cf);
  if (hit?.length) return hit;

  const headers: Record<string, string> = { "User-Agent": UA, Accept: "application/pdf,*/*" };
  if (/bseindia\.com/.test(url)) headers.Referer = "https://www.screener.in/";
  let buf: Uint8Array | null = null;
  for (let i = 0; i < 2 && !buf; i++) {
    try {
      buf = await downloadCapped(url, headers);
    } catch (e) {
      const m = (e as Error).message;
      if (/Blocked|too large|Too many/.test(m)) throw e; // not retryable
    }
    if (!buf && i < 1) await new Promise((r) => setTimeout(r, 1500));
  }
  if (!buf) throw new Error(`Transcript download failed for ${url}`);
  if (buf.length < 1000 || String.fromCharCode(...buf.slice(0, 4)) !== "%PDF") {
    throw new Error(`Not a PDF (got ${buf.length} bytes) from ${url}`);
  }
  const pdf = await getDocumentProxy(buf);
  if (pdf.numPages > MAX_PAGES) throw new Error(`Document too long (${pdf.numPages} pages)`);
  const { text } = await extractText(pdf, { mergePages: false });
  const pages = (text as string[]).map((t, i) => ({ page: i + 1, text: cleanPage(t) })).filter((p) => p.text.length > 0);
  if (!pages.length) throw new Error(`No extractable text (scanned PDF?) in ${url}`);
  writeJson(cf, pages);
  return pages;
}

/** Split pages into chunks of at most `maxChars` (never splitting a page). */
export function chunkPages(pages: Page[], maxChars: number): Page[][] {
  const out: Page[][] = [];
  let cur: Page[] = [];
  let n = 0;
  for (const p of pages) {
    if (cur.length && n + p.text.length > maxChars) {
      out.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(p);
    n += p.text.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

export const renderPages = (pages: Page[]) => pages.map((p) => `=== PAGE ${p.page} ===\n${p.text}`).join("\n\n");
