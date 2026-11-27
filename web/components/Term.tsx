"use client";

import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Sheet } from "./motion";

/**
 * Plain-language glossary. Each entry is one or two sentences, written for someone new to Indian equities.
 * The definitions of credibility and the five verdicts mirror lib/research/reconcile.ts (scoreLedger and the
 * outcome rules); "Critical" mirrors pipeline/classify.py (score >= 70); "unusual" mirrors lib/alerts.ts.
 */
export const GLOSSARY = {
  revenue: {
    title: "Revenue (sales)",
    body: "The money a company brought in from selling its products and services in the period, before any costs are taken off.",
  },
  ebitda: {
    title: "EBITDA",
    body: "Earnings before interest, tax, depreciation and amortisation: profit from day-to-day operations before paying lenders, paying tax or charging for wear and tear on assets. It isn’t meaningful for banks and lenders, so VERA leaves it out for them.",
  },
  pbt: {
    title: "PBT (profit before tax)",
    body: "What is left after every cost, including interest and depreciation, but before income tax.",
  },
  pat: {
    title: "PAT (profit)",
    body: "Profit after tax, also called net profit: what is left for shareholders after every cost and tax. When VERA says “profit”, it means PAT.",
  },
  margin: {
    title: "Margin",
    body: "A profit figure as a share of revenue. A 25% PAT margin means ₹25 of profit for every ₹100 of sales.",
  },
  qoq: {
    title: "vs last quarter (QoQ)",
    body: "Quarter on quarter: this quarter compared with the three months just before it. Seasonal businesses can swing a lot on this measure.",
  },
  yoy: {
    title: "vs last year (YoY)",
    body: "Year on year: this quarter compared with the same quarter a year earlier. It cancels out seasonal patterns, so it is usually the fairer comparison.",
  },
  consolidated: {
    title: "Consolidated or standalone",
    body: "Consolidated figures combine the company with the subsidiaries it controls; standalone figures cover the parent company alone. VERA uses consolidated figures whenever the company files them.",
  },
  crore: {
    title: "₹ crore",
    body: "An Indian unit: ₹1 crore is ₹10 million (₹1,00,00,000). So ₹7,613 crore is about ₹76 billion.",
  },
  volume: {
    title: "Volume",
    body: "The number of shares that changed hands in a day. “L” is lakh (100,000) and “Cr” is crore (10 million), so 6.2L means 620,000 shares.",
  },
  unusual: {
    title: "Unusual move",
    body: "A day when the share price moved more than your alert threshold, or trading volume was a multiple of its usual level. “3.3× volume” means 3.3 times the average of the previous 20 trading days.",
  },
  range52: {
    title: "52-week range",
    body: "The lowest and highest share price over the past year. The dot shows where the latest close sits between them.",
  },
  equalWeight: {
    title: "Equal-weight",
    body: "Every holding counts the same, so the day’s move is the simple average of each stock’s move. VERA doesn’t know how much of each you own.",
  },
  critical: {
    title: "Critical: needs your attention",
    body: "VERA scores every filing from 0 to 100 by its type and wording. Filings scoring 70 or more are marked Critical: they are the ones most likely to change how you see the company.",
  },
  filing: {
    title: "Filing",
    body: "An official disclosure a listed company must send to the stock exchange (NSE), such as quarterly results, a deal, a management change or a credit rating.",
  },
  earningsCall: {
    title: "Earnings call",
    body: "A call the company holds with analysts and investors after its quarterly results, where management explains the numbers and its plans. VERA reads the transcripts of these calls.",
  },
  credibility: {
    title: "Credibility score",
    body: "How reliably management does what it says, out of 100. Each checked promise scores 1 if Kept, ½ if Short and 0 if Missed, and the score is the average times 100; Pending and No-evidence promises are left out, and VERA shows no score until at least three promises are checked.",
  },
  delivered: {
    title: "Kept",
    body: "The target was met or beaten, or it isn’t due yet but the company is clearly on pace to hit it.",
  },
  partial: {
    title: "Short",
    body: "Right direction but not all the way: late, smaller than promised, behind the pace needed, or only part of it done.",
  },
  missed: {
    title: "Missed",
    body: "Clearly not achieved, dropped, cut or reversed, including when management itself admits the shortfall.",
  },
  pending: {
    title: "Pending",
    body: "The deadline hasn’t arrived and there is no evidence either way yet. It doesn’t count towards the score.",
  },
  unverifiable: {
    title: "No evidence",
    body: "Nothing in the later calls or reported results addresses this promise. It isn’t scored, but a promise that quietly disappears is worth noticing.",
  },
} as const;

export type TermKey = keyof typeof GLOSSARY;

/**
 * A jargon word with a dotted underline. Tapping it opens a short plain definition in a bottom sheet.
 * Never place inside another button or link.
 */
export function Term({ k, children, className }: { k: TermKey; children?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const g = GLOSSARY[k];
  return (
    <>
      <button
        type="button"
        className={clsx("term", className)}
        aria-haspopup="dialog"
        aria-label={`${typeof children === "string" ? children : g.title}: what it means`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {children ?? g.title}
      </button>
      {mounted &&
        createPortal(
          <Sheet open={open} onClose={() => setOpen(false)} label={g.title}>
            <p className="text-[12.5px] font-bold text-ink-2">What it means</p>
            <h2 className="mt-1 text-[21px] font-extrabold leading-snug">{g.title}</h2>
            <p className="measure mt-2 pb-2 text-[16px] font-medium leading-[1.55] text-ink">{g.body}</p>
          </Sheet>,
          document.body,
        )}
    </>
  );
}
