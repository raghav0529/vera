"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Tiny localStorage-backed store usable with useSyncExternalStore.
 * Server render and first client render both see `fallback`, so hydration never mismatches.
 * Every storage access is wrapped: private mode / blocked storage just degrades to in-memory.
 */
export interface LocalStore<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(cb: () => void): () => void;
  fallback: T;
}

export function createLocalStore<T>(key: string, fallback: T, validate?: (v: unknown) => T | null): LocalStore<T> {
  const listeners = new Set<() => void>();
  let cacheRaw: string | null | undefined;
  let cacheVal: T = fallback;
  let memory: T | undefined;

  function read(): T {
    if (memory !== undefined) return memory;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      return cacheVal;
    }
    if (raw === cacheRaw) return cacheVal;
    cacheRaw = raw;
    if (raw == null) {
      cacheVal = fallback;
    } else {
      try {
        const parsed: unknown = JSON.parse(raw);
        cacheVal = validate ? (validate(parsed) ?? fallback) : (parsed as T);
      } catch {
        cacheVal = fallback;
      }
    }
    return cacheVal;
  }

  function emit() {
    listeners.forEach((l) => l());
  }

  return {
    fallback,
    get: read,
    set(next) {
      const value = typeof next === "function" ? (next as (p: T) => T)(read()) : next;
      try {
        const raw = JSON.stringify(value);
        window.localStorage.setItem(key, raw);
        cacheRaw = raw;
        cacheVal = value;
        memory = undefined;
      } catch {
        memory = value;
      }
      emit();
    },
    subscribe(cb) {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) cb();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}

export function useLocalStore<T>(store: LocalStore<T>): [T, (next: T | ((prev: T) => T)) => void] {
  const value = useSyncExternalStore(store.subscribe, store.get, () => store.fallback);
  const set = useCallback((next: T | ((prev: T) => T)) => store.set(next), [store]);
  return [value, set];
}

/** True after hydration; lets components avoid flashing defaults that localStorage will override. */
const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
