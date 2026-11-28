"use client";

import { useEffect, useRef, useState } from "react";
import type { TeachingMessageResponse, TeachingMessagesResponse } from "@deeix/api-contract";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { listTeachingMessages, readTeachingMessage } from "@/shared/api/teaching-messages";
import { readLabReport, type LabReportReviewResponse } from "@/shared/api/lab-reports";

export function useClassroomFeedback(accessToken: string, refreshVersion: number) {
  const resolveError = useLocalizedErrorMessage();
  const [data, setData] = useState<TeachingMessagesResponse>();
  const [unread, setUnread] = useState(true);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [report, setReport] = useState<LabReportReviewResponse>();
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [accessToken]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    void listTeachingMessages(accessToken, unread, offset, controller.signal)
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, unread, offset, revision, refreshVersion, resolveError]);

  async function openReport(message: TeachingMessageResponse) {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setPending(true); setError(""); setReport(undefined);
    try {
      const value = await readLabReport(accessToken, message.targetId, undefined, controller.signal);
      if (controller.signal.aborted) return;
      setReport(value);
      await readTeachingMessage(accessToken, message.id, controller.signal);
      if (!controller.signal.aborted) setRevision((v) => v + 1);
    } catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  }
  return { data, unread, offset, loading, error, report, pending, openReport,
    filter: (value: boolean) => { setUnread(value); setOffset(0); },
    setOffset, close: () => { request.current?.abort(); setReport(undefined); setPending(false); } };
}
