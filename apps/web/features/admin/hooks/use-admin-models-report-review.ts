"use client";

import { useEffect, useRef, useState } from "react";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { listAdminSettingsByNamespace, patchAdminSettings } from "@/features/admin/api/settings";
import { listAdminLLMModels } from "@/features/admin/api/llm";
import type { AdminLLMModelDTO } from "@/features/admin/api/llm-types";

export function useAdminModelsReportReview() {
  const { accessToken } = useAuthSession();
  const resolveError = useLocalizedErrorMessage();
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState<string>();
  const [didSave, setDidSave] = useState(false);
  const [query, setQuery] = useState("");
  const [models, setModels] = useState<AdminLLMModelDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const owner = useRef(accessToken); owner.current = accessToken;
  useEffect(() => {
    let active = true;
    if (!accessToken) return;
    setLoading(true); setError("");
    void listAdminSettingsByNamespace(accessToken, "chat").then((items) => {
      if (active) { const current = items.find((item) => item.key === "lab_report_review_model")?.value ?? ""; setValue(current); setSaved(current); }
    }).catch((cause) => { if (active) setError(resolveError(cause)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, resolveError]);
  useEffect(() => {
    let active = true;
    if (!accessToken) return;
    const timer = setTimeout(() => {
      void listAdminLLMModels(accessToken, { onlyActive: true, query, pageSize: 100 }).then(({ results }) => { if (active) setModels(results); }).catch((cause) => { if (active) setError(resolveError(cause)); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [accessToken, query, resolveError]);
  async function save() {
    if (!accessToken || pending) return;
    const token = accessToken; setPending(true); setError("");
    try {
      await patchAdminSettings(token, { items: [{ namespace: "chat", key: "lab_report_review_model", value }] });
      if (owner.current === token) { setSaved(value); setDidSave(true); }
    } catch (cause) { if (owner.current === token) setError(resolveError(cause)); }
    finally { if (owner.current === token) setPending(false); }
  }
  return { value, setValue, query, setQuery, models, loading, pending, error, saved, didSave, save };
}
