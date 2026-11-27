"""Build web/public/data/snapshot.json — everything the PUSH side of VERA shows.

    python pipeline/build_snapshot.py [--days 30] [--no-llm]

Stages (cheapest first; each stage only sees what the previous one kept):
  1. Fetch    NSE filings (30 days), NSE results XBRL (5 quarters), Yahoo EOD (1 year)     — free
  2. Triage   rule-based category + importance + tier, collapse duplicate results filings  — free
  3. Numbers  Revenue/EBITDA/PBT/PAT + QoQ/YoY straight from the XBRL                     — free, exact
  4. Enrich   only critical/notable filings: read the PDF, one batched Flash call per 8     — ~5 calls
  5. Bios     Flash + Google Search grounding, only for named management changes          — ~1–5 calls
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).parent))
from classify import TEXT_DECIDES, classify, tier_of  # noqa: E402
from sources import CACHE, NSE, UA, quarterly_results  # noqa: E402
import llm  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "public" / "data" / "snapshot.json"
IST = timezone(timedelta(hours=5, minutes=30))

try:
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env")
    load_dotenv(ROOT / "web" / ".env.local")
except ImportError:
    pass


# ───────────── helpers ─────────────

def pct(a, b):
    if a is None or b in (None, 0):
        return None
    return round((a - b) / abs(b) * 100, 1)


BOILER = re.compile(
    r"^(?:[\w&().,'\- ]+?(?:limited|ltd\.?)\s*(?:\(company\)\s*)?has (?:informed|submitted to) the exchange,?\s*(?:about|regarding|that)?\s*)",
    re.I,
)


def clean_text(t: str) -> str:
    t = re.sub(r"\s+", " ", (t or "")).strip()
    t = t.replace("�", "'")
    return t


def heuristic_title(text: str, label: str) -> str:
    t = BOILER.sub("", clean_text(text)).strip(" .'\"")
    t = re.sub(r"^(a |the )?(copy of )?", "", t, flags=re.I)
    if not t or len(t) < 6:
        t = label
    t = t[0].upper() + t[1:]
    return (t[:87] + "…") if len(t) > 88 else t


def pdf_text(url: str, max_pages=3) -> str:
    """First pages of a filing PDF (cover letters front-load the substance). Cached by URL."""
    path = CACHE / ("pdf_" + hashlib.sha1(f"{url}|{max_pages}".encode()).hexdigest()[:16] + ".txt")
    if path.exists():
        return path.read_text(encoding="utf-8")
    text = ""
    try:
        from pypdf import PdfReader

        r = requests.get(url, headers=UA, timeout=40)
        if r.status_code == 200 and r.content[:4] == b"%PDF":
            reader = PdfReader(io.BytesIO(r.content))
            text = "\n".join((p.extract_text() or "") for p in reader.pages[:max_pages])
    except Exception as e:
        print("  pdf fail", url[-50:], str(e)[:80])
    text = clean_text(text)[: 2000 * max_pages]
    path.write_text(text, encoding="utf-8")
    return text


# ───────────── stages ─────────────

def fetch_prices(symbols: list[str]) -> dict:
    import yfinance as yf

    df = yf.download([s + ".NS" for s in symbols], period="1y", progress=False, auto_adjust=False, group_by="ticker", threads=True)
    out = {}
    for s in symbols:
        try:
            d = df[s + ".NS"][["Close", "Volume"]].dropna()
        except KeyError:
            continue
        if len(d) < 25:
            continue
        closes, vols = d["Close"].tolist(), d["Volume"].tolist()
        dates = [x.strftime("%Y-%m-%d") for x in d.index]
        avg20 = sum(vols[-21:-1]) / 20
        out[s] = {
            "asOf": dates[-1],
            "close": round(closes[-1], 2),
            "chgPct": round((closes[-1] / closes[-2] - 1) * 100, 2),
            "volume": int(vols[-1]),
            "volAvg20": int(avg20),
            "volRatio": round(vols[-1] / avg20, 2) if avg20 else 0,
            "high52": round(max(closes), 2),
            "low52": round(min(closes), 2),
            "spark": [round(c, 2) for c in closes[-60:]],
            "history": [{"d": dt, "c": round(c, 2), "v": int(v)} for dt, c, v in list(zip(dates, closes, vols))[-61:]],
        }
    return out


def results_block(quarters: list[dict]) -> dict | None:
    if not quarters:
        return None
    keys = ("revenue", "ebitda", "pbt", "pat")
    q0 = quarters[0]
    qoq = {k: pct(q0[k], quarters[1][k]) for k in keys} if len(quarters) > 1 else None
    yoy = {k: pct(q0[k], quarters[4][k]) for k in keys} if len(quarters) > 4 else None
    rev = q0["revenue"]
    return {
        "quarters": quarters,
        "qoq": qoq,
        "yoy": yoy,
        "margins": {
            "ebitda": round(q0["ebitda"] / rev * 100, 1) if q0["ebitda"] and rev else None,
            "pat": round(q0["pat"] / rev * 100, 1) if q0["pat"] and rev else None,
        },
    }


def build(days: int, use_llm: bool):
    cfg = json.loads((Path(__file__).parent / "portfolio.json").read_text())
    companies = cfg["portfolio"]
    syms = [c["symbol"] for c in companies]
    now = datetime.now(IST)
    frm = now - timedelta(days=days)
    nse = NSE()

    print("1/5 prices…")
    prices = fetch_prices(syms)

    print("2/5 filings + results…")
    filings, res = [], {}
    for c in companies:
        s = c["symbol"]
        try:
            res[s] = quarterly_results(nse, s)
        except Exception as e:
            print("  results fail", s, e)
            res[s] = []
        try:
            anns = nse.announcements(s, frm, now)
        except Exception as e:
            print("  filings fail", s, e)
            anns = []
        for a in {str(x.get("seq_id")): x for x in anns}.values():  # NSE sometimes lists a filing twice
            raw = clean_text(a.get("attchmntText") or "")
            label = a.get("desc") or "Updates"
            # raw cover-note text first; NSE's AI summary only when the note is too generic to decide
            cat, score = classify(label, raw)
            if label in TEXT_DECIDES and (cat, score) == classify(label, ""):
                cat, score = classify(label, raw + " " + clean_text(a.get("voiceSummary") or ""))
            t = datetime.strptime(a["an_dt"], "%d-%b-%Y %H:%M:%S").replace(tzinfo=IST)
            filings.append({
                "id": str(a.get("seq_id")),
                "symbol": s,
                "time": t.isoformat(),
                "category": cat,
                "nseCategory": label,
                "title": heuristic_title(raw, label),
                "summary": clean_text(a.get("voiceSummary") or raw)[:400],
                "why": None,
                "importance": score,
                "tier": tier_of(score),
                "url": u if (u := (a.get("attchmntFile") or "").strip()).startswith("https://") else "",  # NSE sometimes sends "-"
                "enrich": None,
                "_raw": raw,
            })

    # de-duplicate: one results event per company. Keep the board-meeting outcome (the actual results filing);
    # demote press releases / presentations / ads about the same results to routine.
    filings.sort(key=lambda f: f["time"])
    # one results event per company per quarter: the first real results filing gets the numbers,
    # later press releases / decks / ads about the same quarter are demoted to routine
    seen_results: set[str] = set()
    for f in filings:
        if f["category"] != "results":
            continue
        q = res.get(f["symbol"]) or []
        key = f["symbol"] + (q[0]["quarter"] if q else "")
        is_primary = f["nseCategory"] in ("Outcome of Board Meeting", "Financial Result Updates", "Integrated Filing- Financials") or f["importance"] >= 70
        if key in seen_results or not is_primary:
            f["importance"], f["tier"] = min(f["importance"], 25), "routine"
            continue
        seen_results.add(key)
        if q:
            f["enrich"] = {"type": "results", "quarter": q[0]["quarter"]}
            rb = results_block(q)
            f["title"] = f"{q[0]['quarter']} results"
            if rb and rb["yoy"] and rb["yoy"]["pat"] is not None:
                y, r = rb["yoy"]["pat"], rb["yoy"]["revenue"] or 0
                f["title"] = f"{q[0]['quarter']} results: profit {'+' if y >= 0 else ''}{y:.0f}% YoY on revenue {'+' if r >= 0 else ''}{r:.0f}%"
                # surprise-weighted: big profit swings either way matter more
                f["importance"] = min(98, 75 + int(min(abs(y), 40) / 2))
            f["tier"] = tier_of(f["importance"])

    print("3/5 enrichment…", "(LLM on)" if use_llm and llm.available() else "(LLM off — rules only)")
    if use_llm and llm.available():
        targets = [f for f in filings if f["tier"] != "routine" and (f["enrich"] or {}).get("type") != "results"]
        texts = {}
        for f in targets:
            # appointment filings carry the SEBI-mandated "brief profile" in an annexure → read further
            pages = 6 if f["category"] == "management_change" else 3
            body = pdf_text(f["url"], pages) if f["url"].lower().endswith(".pdf") else ""
            if f["category"] == "management_change":
                # the per-filing prompt budget is ~3.5k chars and the profile often sits past it: lead with it
                m = re.search(r"brief profile|profile \(in case of appointment\)|profile of (mr|ms|mrs|shri|smt|dr)\.?", body, re.I)
                if m:
                    body = f"[Brief profile section] {body[m.start(): m.start() + 1500]}\n[Full text] {body}"
            texts[f["id"]] = f"NSE note: {f['_raw'][:600]}\nFiling text: {body}"
        slim = lambda fs: [{k: f[k] for k in ("id", "symbol", "nseCategory", "category")} for f in fs]
        people = [f for f in targets if f["category"] == "management_change" or "appoint" in f["_raw"].lower()]
        others = [f for f in targets if f not in people]
        # people filings in pairs: the cheap model drops names/profiles when they share a big batch
        tri = {**llm.triage(slim(others), texts), **llm.triage(slim(people), texts, batch=2)}
        for f in targets:
            t = tri.get(f["id"])
            if not t:
                continue
            f["title"] = t["title"][:90] or f["title"]
            f["summary"] = t["summary"] or f["summary"]
            f["why"] = t["why"] or None
            # blend: rules set the floor/ceiling, model nudges within ±20
            f["importance"] = max(0, min(100, round(0.5 * f["importance"] + 0.5 * max(f["importance"] - 20, min(f["importance"] + 20, t["importance"])))))
            f["tier"] = tier_of(f["importance"])
            if f["category"] == "management_change" and t.get("person_name"):
                f["enrich"] = {"type": "person", "name": t["person_name"], "role": t.get("person_role") or "",
                               "change": (t.get("person_change") if t.get("person_change") not in (None, "", "none") else "other"), "bio": (t.get("person_bio") or "").strip() or None,
                               "bioSource": "Brief profile in the company's exchange filing" if (t.get("person_bio") or "").strip() else None}

        print("4/5 bios…")
        names = {c["symbol"]: c["name"] for c in companies}
        for f in filings:
            e = f["enrich"]
            if e and e["type"] == "person" and e["change"] == "appointed" or (e and e["type"] == "person" and f["tier"] == "critical"):
                if not e["bio"]:  # filing had no profile → fall back to search-grounded lookup (quota permitting)
                    e["bio"], e["bioSource"] = llm.person_bio(e["name"], e["role"], names[f["symbol"]])

    print("5/5 write…")
    for f in filings:
        f.pop("_raw", None)
    filings.sort(key=lambda f: f["time"], reverse=True)
    snap = {
        "generatedAt": now.isoformat(),
        "window": {"from": frm.date().isoformat(), "to": now.date().isoformat()},
        "companies": [
            {**c, "price": prices.get(c["symbol"]), "results": results_block(res.get(c["symbol"]) or [])} for c in companies
        ],
        "filings": filings,
        "stats": {
            "filings": len(filings),
            "critical": sum(f["tier"] == "critical" for f in filings),
            "notable": sum(f["tier"] == "notable" for f in filings),
            "routine": sum(f["tier"] == "routine" for f in filings),
            "llmCalls": llm.calls,
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(snap, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} — {snap['stats']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--no-llm", action="store_true")
    a = ap.parse_args()
    build(a.days, not a.no_llm)
