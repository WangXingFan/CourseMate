"use client";

import { useEffect, useRef, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { editLabReportComment, listLabReports, readLabReport, type LabReportReviewResponse, type LabReportFilters } from "@/shared/api/lab-reports";

export function useLearningReportReviews(accessToken: string, classroomID: string) {
  const [items, setItems] = useState<LabReportReviewResponse[]>([]);
  const [report, setReport] = useState<LabReportReviewResponse>();
  const [offset, setOffset] = useState(0), [revision, setRevision] = useState(0);
  const [filters, setFilters] = useState<LabReportFilters>({ search: "", courseId: "", unreviewed: false });
  const [loading, setLoading] = useState(true), [pending, setPending] = useState(false), [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  // Preserve review order while saved reports leave the unreviewed filter.
  const queue = useRef<{ ids: string[]; start: number; more: boolean; removed: Set<string> }>({ ids: [], start: 0, more: false, removed: new Set() });
  const resolveError = useLocalizedErrorMessage();
  useEffect(() => { setReport(undefined); return () => request.current?.abort(); }, [accessToken, classroomID]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void listLabReports(accessToken, classroomID, offset, controller.signal, filters).then(({ items }) => {
      if (!controller.signal.aborted) setItems(items);
    }).catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, classroomID, offset, revision, resolveError, filters]);
  async function read(id: string) {
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setPending(true); setError("");
    try { const value = await readLabReport(accessToken, id, classroomID, controller.signal); if (!controller.signal.aborted) setReport(value); }
    catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  }
  async function open(id: string) {
    queue.current = { ids: items.map((item) => item.id), start: offset, more: items.length === 30, removed: new Set() };
    await read(id);
  }
  async function navigate(direction: number) {
    if (!report || pending) return;
    const q = queue.current, index = q.ids.indexOf(report.id);
    let id = q.ids[index + direction];
    if (!id) {
      request.current?.abort(); const controller = new AbortController(); request.current = controller;
      setPending(true); setError("");
      try {
        const nextOffset = direction > 0 ? q.start + q.ids.length - q.removed.size : Math.max(0, q.start - 30);
        const { items } = await listLabReports(accessToken, classroomID, nextOffset, controller.signal, filters);
        if (controller.signal.aborted) return;
        const ids = items.map((item) => item.id).filter((key) => !q.ids.includes(key));
        if (direction > 0) { q.ids.push(...ids); q.more = items.length === 30; id = ids[0]; }
        else { q.ids.unshift(...ids); q.start = nextOffset; id = ids.at(-1) ?? ""; }
      } catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
      finally { if (!controller.signal.aborted) setPending(false); }
    }
    if (id) await read(id);
  }
  async function save(comment: string) {
    if (!report || pending) return false;
    request.current?.abort(); const controller = new AbortController(); request.current = controller;
    setPending(true); setError("");
    try {
      const value = await editLabReportComment(accessToken, classroomID, report.id, { comment, revision: report.revision }, controller.signal);
      if (controller.signal.aborted) return false;
      if (filters.unreviewed && !report.teacherEdited) queue.current.removed.add(report.id);
      setReport(value); return true;
    } catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); return false; }
    finally { if (!controller.signal.aborted) setPending(false); }
  }
  const index = report ? queue.current.ids.indexOf(report.id) : -1;
  return { items, report, error, loading, pending, offset, setOffset, open, save, navigate, filters,
    filter: (value: LabReportFilters) => { setFilters(value); setOffset(0); },
    canPrevious: index > 0 || queue.current.start > 0, canNext: index >= 0 && (index < queue.current.ids.length - 1 || queue.current.more),
    reload: () => report && read(report.id),
    close: () => { request.current?.abort(); setPending(false); setReport(undefined); setOffset(0); setRevision((v) => v + 1); }, refresh: () => setRevision((v) => v + 1) };
}
