"use client";

import type { ClassroomVideoReportResponse } from "@deeix/api-contract";
import { useEffect, useState } from "react";

import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getVideoReport } from "@/shared/api/learning-video";

export function useLearningVideoReport(accessToken: string, classroom: string, lesson: string) {
  const resolveError = useLocalizedErrorMessage();
  const [report, setReport] = useState<ClassroomVideoReportResponse | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!classroom) return;
    const controller = new AbortController();
    setError("");
    setReport(null);
    void getVideoReport(accessToken, classroom, lesson, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setReport(data); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(resolveError(cause)); });
    return () => controller.abort();
  }, [accessToken, classroom, lesson, revision, resolveError]);
  return { report, error, refresh: () => setRevision((n) => n + 1) };
}
