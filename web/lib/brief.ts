import type { Category, Filing } from "./types";

export const WINDOWS = [
  { hours: 24, label: "24h" },
  { hours: 72, label: "3d" },
  { hours: 168, label: "7d" },
  { hours: 720, label: "30d" },
] as const;

export interface Brief {
  inWindow: Filing[];
  worth: Filing[]; // critical then notable, each by importance
  critical: number;
  routine: Filing[];
  routineGroups: { category: Category; items: Filing[] }[];
  companies: number;
}

const tierRank = { critical: 0, notable: 1, routine: 2 } as const;

export function buildBrief(filings: Filing[], anchor: number, hours: number): Brief {
  const from = anchor - hours * 3600e3;
  const inWindow = filings.filter((f) => {
    const t = Date.parse(f.time);
    return Number.isFinite(t) && t >= from;
  });
  const worth = inWindow
    .filter((f) => f.tier !== "routine")
    .sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || b.importance - a.importance || (a.time < b.time ? 1 : -1));
  const routine = inWindow.filter((f) => f.tier === "routine");
  const groups = new Map<Category, Filing[]>();
  for (const f of routine) {
    const g = groups.get(f.category);
    if (g) g.push(f);
    else groups.set(f.category, [f]);
  }
  const routineGroups = [...groups.entries()]
    .map(([category, items]) => ({ category, items }))
    .sort((a, b) => b.items.length - a.items.length);
  return {
    inWindow,
    worth,
    critical: worth.filter((f) => f.tier === "critical").length,
    routine,
    routineGroups,
    companies: new Set(inWindow.map((f) => f.symbol)).size,
  };
}
