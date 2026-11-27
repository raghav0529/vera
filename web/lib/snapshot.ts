"use client";

import { useSyncExternalStore } from "react";
import type { Company, Snapshot } from "./types";

export type SnapshotState =
  | { status: "loading" }
  | { status: "ready"; data: Snapshot; sample: boolean; anchor: number; bySymbol: Map<string, Company> }
  | { status: "error"; message: string };

const LOADING: SnapshotState = { status: "loading" };
let state: SnapshotState = LOADING;
let started = false;
const listeners = new Set<() => void>();

function ready(data: Snapshot, sample: boolean): SnapshotState {
  const anchor = Date.parse(data.generatedAt);
  return {
    status: "ready",
    data,
    sample,
    anchor: Number.isFinite(anchor) ? anchor : Date.now(),
    bySymbol: new Map(data.companies.map((c) => [c.symbol, c])),
  };
}

function isSnapshot(v: unknown): v is Snapshot {
  const s = v as Snapshot;
  return !!s && Array.isArray(s.companies) && Array.isArray(s.filings) && typeof s.generatedAt === "string";
}

async function load() {
  const forceSample = typeof window !== "undefined" && /[?&]sample=1/.test(window.location.search);
  let next: SnapshotState;
  try {
    if (forceSample) throw new Error("sample requested");
    const res = await fetch("/data/snapshot.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json: unknown = await res.json();
    if (!isSnapshot(json)) throw new Error("malformed snapshot");
    next = ready(json, false);
  } catch (err) {
    // The pipeline hasn't produced a snapshot (or it's mid-write): fall back to the bundled sample so the
    // app is always demoable. The UI labels this clearly.
    console.warn("[vera] using sample snapshot:", err);
    const { MOCK_SNAPSHOT } = await import("./mock-snapshot");
    next = ready(MOCK_SNAPSHOT, true);
  }
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    void load();
  }
  return () => listeners.delete(cb);
}

export function useSnapshot(): SnapshotState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
}
