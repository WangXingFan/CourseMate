"use client";

import { useEffect, useState } from "react";
import { listAdminKnowledgeBases } from "@/shared/api/knowledge-bases";
import type { KnowledgeBaseDTO } from "@/shared/api/knowledge-bases-types";
import { resolveAccessToken } from "@/shared/auth/resolve-access-token";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";

export function useAdminKnowledgeBasesDefaults() {
  const [items, setItems] = useState<KnowledgeBaseDTO[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const resolveError = useLocalizedErrorMessage();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void resolveAccessToken().then(async (token) => {
      if (!token) return;
      const result = await listAdminKnowledgeBases(token, { query, page, pageSize: 50, enabled: true }, controller.signal);
      if (!controller.signal.aborted) {
        setItems((current) => page === 1 ? result.results : [...current, ...result.results]);
        setTotal(result.total);
      }
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(resolveError(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [query, page, resolveError]);

  return {
    items, query, loading, error, hasMore: items.length < total,
    search: (value: string) => { setQuery(value); setPage(1); },
    loadMore: () => setPage((value) => value + 1),
  };
}
