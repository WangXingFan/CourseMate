"use client";

import { useEffect, useState } from "react";
import { getReportExportProgress, type ReportExportProgress } from "@/shared/api/exports";
import { ApiError } from "@/shared/api/http-client";

export function useExportReportProgress(accessToken: string, classroomID: string, progressID?: string) {
  const [progress, setProgress] = useState<ReportExportProgress>();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!progressID) return;
    const controller = new AbortController();
    const poll = async () => {
      try {
        const next = await getReportExportProgress(accessToken, classroomID, progressID, controller.signal);
        if (!controller.signal.aborted && next.total > 0) {
          setProgress(next);
          if (next.completed === next.total) return;
        }
      } catch (error) {
        // Progress is optional. A failed poll must not interrupt the ZIP download.
        if (error instanceof ApiError && error.status === 404) return;
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 1500);
    };
    let timer = window.setTimeout(poll, 500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [accessToken, classroomID, progressID]);

  return { progress: progressID ? progress : undefined, elapsed };
}
