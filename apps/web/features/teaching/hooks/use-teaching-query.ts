"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";

export function useTeachingQuery<T>(token: string, key: string, read: (token: string, signal: AbortSignal) => Promise<T>) {
  const [snapshot, setSnapshot] = useState<{ owner: string; data: T }>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const resolveError = useLocalizedErrorMessage();
  const owner = `${token}|${key}`;
  useEffect(() => {
    const controller = new AbortController();
    setError(""); setLoading(true);
    if (!token) { setLoading(false); return () => controller.abort(); }
    void read(token, controller.signal).then((data) => {
      if (!controller.signal.aborted) setSnapshot({ owner, data });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(resolveError(cause));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, owner, revision, read, resolveError]);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  return { data: snapshot?.owner === owner ? snapshot.data : undefined, loading, error, refresh };
}

export function useTeachingAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const resolveError = useLocalizedErrorMessage();
  async function run(action: () => Promise<unknown>, done?: () => void) {
    if (busy) return;
    setBusy(true); setError("");
    try { await action(); done?.(); }
    catch (cause) { setError(resolveError(cause)); }
    finally { setBusy(false); }
  }
  return { busy, error, run };
}
