"""Rule-based triage of NSE filings. Free, instant, deterministic — the LLM only sees what survives this.

Every filing gets a category (a fixed investor-facing taxonomy), an importance score 0–100, and a tier:
  critical  (>= 70) interrupt me
  notable   (>= 40) show me in the digest
  routine   (<  40) bury it, but keep it one tap away
"""
from __future__ import annotations

import re

CRITICAL, NOTABLE = 70, 40

# NSE's own filing label → (category, base importance). Text rules below can override.
NSE_LABEL = {
    "Outcome of Board Meeting": ("unclassified", 30),  # decided by text: results / dividend / fund raise…
    "Financial Result Updates": ("results", 80),
    "Integrated Filing- Financials": ("results", 80),
    "Investor Presentation": ("results", 30),
    "Analysts/Institutional Investor Meet/Con. Call Updates": ("investor_meetings", 10),
    "Press Release": ("press_release", 35),
    "Bagging/Receiving of orders/contracts": ("press_release", 50),
    "Change in Management": ("management_change", 55),
    "Change in Director(s)": ("management_change", 45),
    "Appointment": ("management_change", 45),
    "Resignation": ("management_change", 55),
    "Retirement": ("management_change", 45),
    "Cessation": ("management_change", 45),
    "Credit Rating": ("credit_rating", 25),
    "Credit Rating- Others": ("credit_rating", 25),
    "Action(s) taken or orders passed": ("litigation", 45),
    "Litigation": ("litigation", 55),
    "Corporate Insolvency Resolution Process": ("litigation", 55),
    "Acquisition": ("M&A", 45),  # text decides: real deals hit the 68 rule, shell-subsidiary incorporations stay low
    "Amalgamation/Merger": ("M&A", 75),
    "Sale or disposal": ("M&A", 70),
    "Scheme of Arrangement": ("M&A", 70),
    "Other Restructuring": ("M&A", 60),
    "Joint Venture": ("M&A", 60),
    "Issue of Securities": ("fund_raise", 55),
    "Allotment of Securities": ("fund_raise", 45),
    "Buyback": ("fund_raise", 65),
    "Rights Issue": ("fund_raise", 65),
    "Qualified Institutional Placement": ("fund_raise", 60),
    "ESOP/ESOS/ESPS": ("unclassified", 5),
    "Dividend": ("dividend", 45),
    "Record Date": ("dividend", 25),
    "Bonus": ("bonus_split", 60),
    "Sub-division/Split": ("bonus_split", 60),
    "Shareholders meeting": ("agm_egm", 15),
    "Postal Ballot": ("postal_ballot", 15),
    "Annual General Meeting": ("agm_egm", 15),
    "Extra-Ordinary General Meeting": ("agm_egm", 20),
    "Pledge": ("pledging", 70),
    "Disclosure of Encumbrance": ("pledging", 65),
    "Insider Trading / SAST": ("insider_trading", 45),
    "News Verification": ("press_release", 55),
    "Rumour Verification - Regulation 30(11)": ("press_release", 55),
    "Change in Auditors": ("unclassified", 40),  # mid-year auditor change is a governance flag
    # pure compliance paperwork
    "Copy of Newspaper Publication": ("unclassified", 3),
    "Certificate under SEBI (Depositories and Participants) Regulations, 2018": ("unclassified", 2),
    "Monitoring Agency Report": ("unclassified", 8),
    "Statement of deviation(s) or variation(s) under Reg. 32": ("unclassified", 8),
    "Committee Meeting Updates": ("unclassified", 15),
    "Trading Window": ("unclassified", 2),
    "Loss of Share Certificates": ("unclassified", 1),
    "Duplicate Share Certificate": ("unclassified", 1),
    "General Updates": ("unclassified", 15),
    "Updates": ("unclassified", 15),
}

# (regex on lowercased text, category, importance) — first match wins. Order matters: specific before generic.
TEXT_RULES = [
    (r"newspaper (advertisement|clipping|publication)|published in (the )?newspaper", "unclassified", 3),
    (r"trading in .{0,80}shares.{0,40}commence|initial public offer", "M&A", 70),
    (r"intimation of (the )?board meeting|board meeting .{0,40}(will be held|is scheduled|to be held)|(is |are )?scheduled (to be held )?on .{0,80}to consider|to consider and approve|meeting .{0,60}to consider .{0,40}results|in continuation of our (earlier )?letter dated .{0,40}(intimat|schedul)", "earnings_call", 15),
    (r"pursuant to (esop|esps|employee)|esop/esps", "unclassified", 5),
    (r"earnings call transcript|(filed|submitted|attach\w*|enclos\w*|copy of) (the |its )?(earnings call )?transcript|transcript of (the |its )?(discussion|call|earnings|conference|analyst)|transcript of the (unaudited )?financial results", "earnings_call", 30),
    (r"audio (recording|link)|recording of (the )?(earnings|conference)", "earnings_call", 10),
    (r"(intimation|schedule).{0,40}(earnings|conference) call|(announce[sd]?|schedule[sd]?|intimat\w*|host\w*) (an |the |its )?(earnings |investor |analyst )?(conference )?call|schedule of (the )?meet|to announce .{0,30}results on", "earnings_call", 15),
    (r"analyst\(s\)/investor\(s\) meet|investor (conference|meet)", "investor_meetings", 10),
    (r"half[- ]yearly report|interim condensed|unaudited interim .{0,40}financial statements", "results", 25),
    (r"(financial )?results? for the (quarter|period|half year)|financial results|unaudited .{0,40}results|audited .{0,40}results", "results", 82),
    (r"\b(orders?|directs?|directed)\b.{0,60}\b(halt|suspend|ban|stop|shut|cease)", "litigation", 72),
    (r"\bpledg|encumbrance", "pledging", 70),
    (r"buy-?back", "fund_raise", 65),
    (r"qualified institutions? placement|\bqip\b|preferential (issue|allotment)|\bpi \d{4}\b|rights issue", "fund_raise", 62),
    (r"commercial paper|non[- ]convertible (securities|debentures)|\bncds?\b", "fund_raise", 25),
    (r"giving of guarantees|\bsurety\b|indemnity", "fund_raise", 40),
    (r"bonus (issue|shares)|sub-?division|stock split", "bonus_split", 60),
    (r"strike ?off|struck off", "unclassified", 10),
    (r"incorporat.{0,60}(wholly[- ]owned|subsidiary)|(wholly[- ]owned|subsidiary).{0,40}incorporat", "M&A", 35),
    (r"amalgamat|merger|demerger|scheme of arrangement|divest|acqui(re|sition)|binding term sheet|share purchase agreement|business transfer agreement", "M&A", 68),
    (r"re-?appointment|continuation of .{0,40}(director|chairman)", "management_change", 45),
    (r"(vice[- ]chairman|chairman)(?!.{0,20}non-executive).{0,60}(appoint|resign|retir|cessation)|(appoint|resign|retir|cessation).{0,60}(vice[- ]chairman|chairman)", "management_change", 70),
    (r"(chief executive|chief financial|managing director|\bceo\b|\bcfo\b|\bcoo\b|whole[- ]time director|key managerial)", "management_change", 72),
    (r"independent director|non-executive director|appointment of .{0,30}director|resign|retire", "management_change", 45),
    (r"downgrad", "credit_rating", 80),
    (r"upgrad", "credit_rating", 55),
    (r"reaffirm|withdraw", "credit_rating", 15),
    (r"approved in the u\.?s\.?|(us)?fda approv|approval .{0,30}(usfda|us fda|fda)", "press_release", 55),
    (r"penalt|show cause|demand order|tax demand|\bgst\b.{0,30}order|nclt|nclat|insolvency|court|tribunal|regulatory order|warning letter|usfda|form 483|import alert", "litigation", 55),
    (r"(clarification|verification).{0,60}(news|rumou?r)|news item|rumou?r", "press_release", 55),
    (r"capacity expansion|new (plant|facility|factory)|greenfield|brownfield|capex|capital expenditure|expansion of .{0,40}(cent(er|re)|plant|facility)", "capex", 55),
    (r"interim dividend|final dividend|special dividend|record date .{0,30}dividend|dividend", "dividend", 45),
    (r"order(s)? (worth|valued|win)|bagged|secured .{0,30}order|contract (worth|valued)|significant order|large order", "press_release", 52),
    (r"postal ballot|scrutini[sz]er", "postal_ballot", 12),
    (r"annual general meeting|\bagm\b|extra-?ordinary general meeting|\begm\b", "agm_egm", 15),
    (r"\besop|employee stock option|allotment of .{0,20}shares.{0,40}(esop|employee)", "unclassified", 5),
    (r"statutory auditor|change in auditors|auditor rotation", "unclassified", 20),
    (r"registrar|share transfer agent|\brta\b|corporate office address", "unclassified", 2),
    (r"award|prize|recogni[sz]ed|study:|survey|foundation", "press_release", 12),
    (r"press release|media statement|launch|partner|collaborat|strategic", "press_release", 30),
]
TEXT_RULES = [(re.compile(p), c, s) for p, c, s in TEXT_RULES]

# Generic labels where the text is the only signal
TEXT_DECIDES = {"Outcome of Board Meeting", "General Updates", "Updates", "Press Release", "Change in Management",
                "Change in Director(s)", "Credit Rating", "Credit Rating- Others", "Action(s) taken or orders passed",
                "Allotment of Securities", "Record Date", "Committee Meeting Updates", "Analysts/Institutional Investor Meet/Con. Call Updates",
                "Acquisition", "Other Restructuring", "Sale or disposal", "News Verification", "Rumour Verification - Regulation 30(11)"}


def classify(nse_label: str, text: str) -> tuple[str, int]:
    label_cat, label_score = NSE_LABEL.get(nse_label, ("unclassified", 15))
    t = (text or "").lower()
    if nse_label in TEXT_DECIDES or nse_label not in NSE_LABEL:
        for rx, cat, score in TEXT_RULES:
            if rx.search(t):
                # a label-specific category beats a generic text match of a different family
                if nse_label in NSE_LABEL and label_cat != "unclassified" and cat == "press_release" and label_score > score:
                    return label_cat, label_score
                # same family as a specific label (e.g. 'Acquisition' + acquisition text) → keep the label's floor;
                # a generic label ('Updates') never props up a routine text match
                return cat, max(score, label_score) if cat == label_cat and label_cat != "unclassified" else score
    else:
        # label is specific; text can still refine credit ratings and management seniority
        if label_cat == "credit_rating":
            for rx, cat, score in TEXT_RULES:
                if cat == "credit_rating" and rx.search(t):
                    return cat, score
        if label_cat == "management_change" and re.search(r"(chief executive|chief financial|managing director|\bceo\b|\bcfo\b|chairman)", t):
            return label_cat, 75
    return label_cat, label_score


def tier_of(score: int) -> str:
    return "critical" if score >= CRITICAL else "notable" if score >= NOTABLE else "routine"
