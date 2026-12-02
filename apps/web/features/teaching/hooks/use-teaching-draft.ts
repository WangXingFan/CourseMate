"use client";

import { useEffect, useRef, useState } from "react";
import { isRecord, parseJSON } from "@/shared/lib/type-guards";
import { resolveApiBaseURL } from "@/shared/api/http-client";

export function useTeachingDraft<T>(key: string, initial: T) {
  const storageKey = `teaching:${resolveApiBaseURL()}:${key}`;
  const initialRef = useRef(initial);
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? parseJSON(saved) : undefined;
      if (matchesDraft(parsed, initialRef.current)) setValue(parsed);
    } catch { /* Storage is optional; submission errors remain visible. */ }
    setReady(true);
  }, [storageKey]);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Continue with the in-memory draft. */ }
  }, [storageKey, value, ready]);
  return [value, setValue] as const;
}

// Only restore the fields and array shapes used by this task's draft.
function matchesDraft<T>(value: unknown, sample: T): value is T {
  if (Array.isArray(sample)) return Array.isArray(value) && value.length === sample.length && value.every((v, i) => matchesDraft(v, sample[i]));
  if (isRecord(sample)) return isRecord(value) && Object.entries(sample).every(([key, field]) => matchesDraft(value[key], field));
  return typeof value === typeof sample && (typeof value !== "number" || Number.isFinite(value));
}
