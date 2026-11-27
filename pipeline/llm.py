"""Cheap-model enrichment for the push side. Optional: the snapshot is complete without it.

Model routing:
  - FAST model (Flash-class) for the batched triage pass: one call per ~8 filings → headline, why-it-matters,
    importance nudge, and the person named in management changes.
  - Person bios use the same FAST model with Google Search grounding (push-side enrichment is allowed to use
    the web; the pull side is not).
Everything is cached on disk by content hash, so a re-run costs nothing.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path

CACHE = Path(__file__).parent / "cache" / "llm"
CACHE.mkdir(parents=True, exist_ok=True)
FAST = os.environ.get("VERA_MODEL_FAST", "gemini-3.1-flash-lite").split(",")[0]  # bulk triage: cheapest Flash-Lite
BIO = os.environ.get("VERA_MODEL_BIO", "gemini-3.6-flash")  # search-grounded bios need a Flash model

calls = 0


def _client():
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return None
    from google import genai

    return genai.Client(api_key=key)


def available() -> bool:
    return bool(os.environ.get("GEMINI_API_KEY"))


def _cached_call(key_material: str, fn):
    path = CACHE / (hashlib.sha1(key_material.encode()).hexdigest()[:20] + ".json")
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    out = fn()
    if out is not None:
        path.write_text(json.dumps(out), encoding="utf-8")
    return out


# Free-tier daily quotas are per model (20 req/day observed for Flash), so bulk work walks a chain of sibling
# models; a model that reports its daily quota exhausted is skipped for the rest of the run instead of retried.
FAST_CHAIN = [FAST] + [m for m in ("gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.7-flash", "gemini-3.5-flash") if m != FAST]
_exhausted: set[str] = set()
_search_exhausted = False


def _is_quota(e: Exception) -> bool:
    s = str(e)
    return "RESOURCE_EXHAUSTED" in s or "429" in s[:6]


def _generate(contents: str, schema: dict | None = None, search: bool = False, tries=3, model: str | None = None):
    global calls, _search_exhausted
    from google.genai import types

    if search and _search_exhausted:
        return None
    client = _client()
    cfg = {"temperature": 0}  # deterministic extraction
    if schema:
        cfg.update(response_mime_type="application/json", response_schema=schema)
    if search:
        cfg["tools"] = [types.Tool(google_search=types.GoogleSearch())]
    for m in ([model] if model else FAST_CHAIN):
        if m in _exhausted:
            continue
        for i in range(tries):
            try:
                calls += 1
                r = client.models.generate_content(model=m, contents=contents, config=types.GenerateContentConfig(**cfg))
                return r.text
            except Exception as e:
                msg = str(e)
                if "INVALID_ARGUMENT" in msg or "400" in msg[:6]:  # bad request: retrying burns quota
                    print("  LLM failed:", msg[:160])
                    return None
                if _is_quota(e) and ("PerDay" in msg or i == tries - 1):
                    if search:  # grounding quota is shared; stop trying bios for this run
                        _search_exhausted = True
                        print("  search grounding quota exhausted; skipping web bios")
                        return None
                    _exhausted.add(m)
                    print(f"  {m}: quota exhausted, next model")
                    break
                if i == tries - 1:
                    print("  LLM failed:", msg[:160])
                    break
                time.sleep(8 * (i + 1))
    return None


TRIAGE_SCHEMA = {
    "type": "ARRAY",
    "items": {
        "type": "OBJECT",
        "properties": {
            "id": {"type": "STRING"},
            "title": {"type": "STRING", "description": "<= 80 chars, concrete, starts with the fact, no company name"},
            "summary": {"type": "STRING", "description": "1-2 plain sentences with the key numbers/names"},
            "why": {"type": "STRING", "description": "one sentence: why a shareholder should care, or empty if routine"},
            "importance": {"type": "INTEGER", "description": "0-100 materiality to the stock price"},
            "person_name": {"type": "STRING", "description": "for management changes: the person, else empty"},
            "person_role": {"type": "STRING"},
            "person_change": {"type": "STRING", "enum": ["appointed", "resigned", "retired", "other", "none"]},  # Gemini rejects "" in enums
            "person_bio": {"type": "STRING", "description": "2-3 sentence professional background copied/condensed from the filing's brief profile, else empty"},
        },
        "required": ["id", "title", "summary", "why", "importance"],
    },
}

TRIAGE_PROMPT = """You triage Indian stock-exchange filings for a busy fundamental investor who owns these stocks.
For each filing below, using ONLY the text given (do not add outside facts):
- title: the concrete fact in <= 80 chars (e.g. "CFO Rajesh Kumar resigns; interim CFO named", "₹2,140 cr order from NHAI for 4-lane highway"). Never "Company informs exchange…".
- summary: 1–2 sentences with the specific numbers, names, dates.
- why: one sentence on why it matters to a shareholder (impact on earnings, governance, risk, capital). Empty string if it doesn't.
- importance: 0–100. ~85+ results surprises, M&A, CEO/CFO exits, downgrades, large penalties; ~50 meaningful orders, director changes, fund raises; <30 routine.
- person_*: only for management/director changes — the main person, their role, and appointed/resigned/retired.
- If a filing covers several things (e.g. quarterly results AND an appointment), still fill person_* for the appointment.
- person_bio: if the filing contains a "brief profile" / background of that person, condense it to 2–3 factual sentences (prior roles and employers, years of experience, qualifications). Empty if the filing has no profile. Never invent.

Filings:
{items}"""


def triage(filings: list[dict], texts: dict[str, str], batch=8) -> dict[str, dict]:
    """filings: [{id, symbol, nseCategory, category}], texts: id -> extracted PDF/NSE text. Returns id -> fields."""
    out: dict[str, dict] = {}
    if not available():
        return out
    for i in range(0, len(filings), batch):
        chunk = filings[i : i + batch]
        items = "\n\n".join(
            f"### id={f['id']} | {f['symbol']} | NSE label: {f['nseCategory']} | our category: {f['category']}\n{texts.get(f['id'], '')[:3500]}"
            for f in chunk
        )
        prompt = TRIAGE_PROMPT.format(items=items)
        res = _cached_call("triage:" + FAST + prompt, lambda: _generate(prompt, TRIAGE_SCHEMA))
        try:
            for row in json.loads(res) if isinstance(res, str) else (res or []):
                out[row["id"]] = row
        except (ValueError, TypeError):
            pass
    return out


def person_bio(name: str, role: str, company: str) -> tuple[str | None, str | None]:
    if not available() or not name:
        return None, None
    prompt = (
        f"In 2–3 crisp sentences, give the professional background of {name}, {role} at {company} (India): "
        "previous employers and roles, years of experience, education if notable. Plain facts only, no praise. "
        "If you cannot find reliable information about this specific person, reply exactly: UNKNOWN"
    )
    res = _cached_call("bio:" + BIO + prompt, lambda: _generate(prompt, search=True, model=BIO))
    if not res or res.strip().startswith("UNKNOWN"):
        return None, None
    return res.strip(), "Web search (Google) via Gemini grounding"
