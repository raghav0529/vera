"use client";

import type { AlertRules, Category } from "./types";
import { ALL_CATEGORIES } from "./format";
import { createLocalStore } from "./local-store";

export const DEFAULT_RULES: AlertRules = {
  volumeMultiple: 2,
  priceMovePct: 4,
  categories: ["results", "M&A", "management_change", "litigation", "fund_raise", "credit_rating", "pledging"],
};

function validateRules(v: unknown): AlertRules | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Partial<AlertRules>;
  const vm = Number(r.volumeMultiple);
  const pm = Number(r.priceMovePct);
  if (!Number.isFinite(vm) || !Number.isFinite(pm)) return null;
  const cats = Array.isArray(r.categories)
    ? (r.categories.filter((c) => ALL_CATEGORIES.includes(c as Category)) as Category[])
    : DEFAULT_RULES.categories;
  return { volumeMultiple: vm, priceMovePct: pm, categories: cats };
}

function validateStringArray(v: unknown): string[] | null {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
}

export const rulesStore = createLocalStore<AlertRules>("vera.rules.v1", DEFAULT_RULES, validateRules);

/** Filing ids the user has marked done in the Brief. */
export const doneStore = createLocalStore<string[]>("vera.done.v1", [], validateStringArray);

/** Brief window in hours. */
export const windowStore = createLocalStore<number>("vera.window.v1", 24, (v) =>
  typeof v === "number" && [24, 72, 168, 720].includes(v) ? v : null,
);

export const recentResearchStore = createLocalStore<string[]>("vera.recent.v1", [], validateStringArray);
