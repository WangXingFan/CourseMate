"use client";

import { useEffect, useRef, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { editLabReportComment, listLabReports, readLabReport, type LabReportReviewResponse } from "@/shared/api/lab-reports";

export function useLearningReportReviews(accessToken: string, classroomID: string) {
  const [items, setItems] = useState<LabReportReviewResponse[]>([]);
  const [report, setReport] = useState<LabReportReviewResponse>();
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const resolveError = useLocalizedErrorMessage();
  useEffect(() => { setReport(undefined); return () => request.current?.abort(); }, [accessToken, classroomID]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void listLabReports(accessToken, classroomID, offset, controller.signal).then(({ items }) => {
      if (!controller.signal.aborted) setItems(items);
    }).catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, classroomID, offset, revision, resolveError]);
  async function open(id: string) {
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setPending(true); setError(""); setReport(undefined);
    try { const value = await readLabReport(accessToken, id, classroomID, controller.signal); if (!controller.signal.aborted) setReport(value); }
    catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  }
  async function save(comment: string) {
    if (!report || pending) return;
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setPending(true); setError("");
    try {
      const value = await editLabReportComment(accessToken, classroomID, report.id, { comment, revision: report.revision }, controller.signal);
      if (!controller.signal.aborted) { setReport(value); setRevision((v) => v + 1); }
    } catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  }
  return { items, report, error, loading, pending, offset, setOffset, open, save,
    close: () => { request.current?.abort(); setPending(false); setReport(undefined); }, refresh: () => setRevision((v) => v + 1) };
}
