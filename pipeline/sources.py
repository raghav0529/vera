"""Thin clients for the three data sources: NSE (filings + results XBRL), Yahoo (EOD), screener.in (documents).

Plumbing only. Everything is cached on disk so re-runs are free and the demo never depends on a live scrape.
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import datetime
from pathlib import Path

import requests
from bs4 import BeautifulSoup

CACHE = Path(__file__).parent / "cache"
CACHE.mkdir(exist_ok=True)
UA = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
}


def _cached(key: str, max_age_s: float, fetch):
    path = CACHE / (hashlib.sha1(key.encode()).hexdigest()[:16] + ".json")
    if path.exists() and time.time() - path.stat().st_mtime < max_age_s:
        return json.loads(path.read_text(encoding="utf-8"))
    data = fetch()
    path.write_text(json.dumps(data), encoding="utf-8")
    return data


class NSE:
    """NSE needs a cookie from the homepage before its JSON APIs answer."""

    def __init__(self):
        self.s = requests.Session()
        self.s.headers.update(UA)
        self._warm = False

    def _get(self, url: str, as_json=True, tries=3):
        for i in range(tries):
            try:
                if not self._warm:
                    self.s.get("https://www.nseindia.com", timeout=15)
                    self._warm = True
                r = self.s.get(url, timeout=30)
                if r.status_code == 200:
                    return r.json() if as_json else r.text
                self._warm = False
            except (requests.RequestException, ValueError):
                self._warm = False
            time.sleep(1.5 * (i + 1))
        raise RuntimeError(f"NSE fetch failed: {url}")

    def announcements(self, symbol: str, frm: datetime, to: datetime, max_age_s=3 * 3600):
        url = (
            "https://www.nseindia.com/api/corporate-announcements?index=equities"
            f"&symbol={symbol}&from_date={frm:%d-%m-%Y}&to_date={to:%d-%m-%Y}"
        )
        return _cached(url, max_age_s, lambda: self._get(url))

    def integrated_results(self, symbol: str, max_age_s=12 * 3600):
        url = (
            "https://www.nseindia.com/api/integrated-filing-results?index=equities"
            f"&symbol={symbol}&type=Integrated%20Filing-%20Financials"
        )
        return _cached(url, max_age_s, lambda: self._get(url).get("data", []))

    def xbrl(self, url: str):
        return _cached(url, 365 * 86400, lambda: self._get(url, as_json=False))


# ---------- results XBRL -> headline numbers ----------

# Tag candidates in priority order. Banks file a different taxonomy, so each line item has fallbacks.
TAGS = {
    "revenue": ["RevenueFromOperations", "InterestEarned", "Income"],
    "finance_cost": ["FinanceCosts"],
    "dep": ["DepreciationDepletionAndAmortisationExpense"],
    "pbt": ["ProfitBeforeTax", "ProfitLossFromOrdinaryActivitiesBeforeTax"],
    "pat": [
        "ProfitLossForPeriod",
        "ProfitLossForThePeriod",
        "NetProfitLossForThePeriod",
        "ProfitLossFromOrdinaryActivitiesAfterTax",
    ],
}


def _tag(xml: str, tag: str):
    m = re.search(rf"<[\w-]+:{tag}\s[^>]*contextRef=\"OneD\"[^>]*>([^<]+)<", xml)
    return float(m.group(1)) if m else None


def parse_results_xbrl(xml: str) -> dict:
    out = {}
    for key, cands in TAGS.items():
        out[key] = next((v for t in cands if (v := _tag(xml, t)) is not None), None)
    is_bank = "INTEGRATED_FILING_BANKING" in xml[:4000] or _tag(xml, "InterestEarned") is not None
    # EBITDA isn't reported; derive it. Not meaningful for lenders, where interest *is* the cost of goods.
    if not is_bank and None not in (out["pbt"], out["finance_cost"], out["dep"]):
        out["ebitda"] = out["pbt"] + out["finance_cost"] + out["dep"]
    else:
        out["ebitda"] = None
    out["is_bank"] = is_bank
    cr = 1e7  # rupees -> crore
    return {k: (round(v / cr, 1) if isinstance(v, float) else v) for k, v in out.items()}


def quarterly_results(nse: NSE, symbol: str, n=5) -> list[dict]:
    rows = nse.integrated_results(symbol)
    by_q: dict[str, dict] = {}
    for r in rows:
        q = r.get("qe_Date")
        if not q or not r.get("xbrl"):
            continue
        # prefer consolidated; keep the latest revision
        prev = by_q.get(q)
        if prev is None or (r["consolidated"] == "Consolidated" and prev["consolidated"] != "Consolidated"):
            by_q[q] = r
    qs = sorted(by_q.values(), key=lambda r: datetime.strptime(r["qe_Date"], "%d-%b-%Y"), reverse=True)[:n]
    out = []
    for r in qs:
        try:
            nums = parse_results_xbrl(nse.xbrl(r["xbrl"]))
        except Exception:
            continue
        out.append({
            "quarter": datetime.strptime(r["qe_Date"], "%d-%b-%Y").strftime("%b %Y"),
            "filed": r.get("broadcast_Date"),
            "basis": r["consolidated"],
            "source": r.get("ixbrl") or r["xbrl"],
            **nums,
        })
    return out


# ---------- screener.in: primary documents ----------

def screener_documents(symbol: str, max_age_s=24 * 3600) -> dict:
    def fetch():
        html = None
        for path in (f"/company/{symbol}/consolidated/", f"/company/{symbol}/"):
            r = requests.get("https://www.screener.in" + path, headers=UA, timeout=30)
            if r.status_code == 200 and 'id="documents"' in r.text:
                html = r.text
                break
        if html is None:
            return {"concalls": [], "annual_reports": []}
        soup = BeautifulSoup(html, "html.parser")
        concalls = []
        for li in soup.select(".documents.concalls li"):
            date = li.select_one(".ink-600, div")
            links = {a.get_text(strip=True): a.get("href") for a in li.select("a")}
            if links.get("Transcript"):
                concalls.append({"period": (date.get_text(strip=True) if date else "")[:12], "transcript": links["Transcript"], "ppt": links.get("PPT")})
        ars = []
        for li in soup.select(".documents.annual-reports li"):
            a = li.select_one("a")
            if a:
                ars.append({"title": " ".join(a.get_text(" ", strip=True).split())[:40], "url": a.get("href")})
        return {"concalls": concalls, "annual_reports": ars}

    return _cached("screener:" + symbol, max_age_s, fetch)
