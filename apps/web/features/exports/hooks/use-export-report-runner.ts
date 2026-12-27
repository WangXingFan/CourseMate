"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { exportClassroom, type ClassroomExportRequest, type ReportExportProgress } from "@/shared/api/exports";
import { downloadBlob } from "@/shared/lib/export-download";
import { createSecureUUID } from "@/shared/lib/secure-id";

export type ExportReportInput = {
  classroomID: string;
  label: string;
  fileName: string;
  options: ClassroomExportRequest & { kind: "reports" | "homework_reports" };
};

type ExportReportTask = ExportReportInput & {
  startedAt: number;
  progress?: ReportExportProgress;
};

export function useExportReportRunner(accessToken: string) {
  const t = useTranslations("classrooms.exports");
  const resolveError = useLocalizedErrorMessage();
  const [task, setTask] = useState<ExportReportTask | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const start = useCallback(async (input: ExportReportInput) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setTask({ ...input, startedAt: Date.now() });
    try {
      const options = { ...input.options, async: true, progressId: createSecureUUID() };
      const blob = await exportClassroom(accessToken, input.classroomID, options, controller.signal, (progress) => {
        if (!controller.signal.aborted) setTask((current) => current && { ...current, progress });
      });
      if (controller.signal.aborted) return;
      downloadBlob(blob, input.fileName);
      toast.success(input.options.kind === "reports" ? t("reportsDownloaded") : t("downloaded", { name: t("items.homework_reports") }));
    } catch (error) {
      if (controller.signal.aborted) return;
      toast.error(t(input.options.kind === "reports" ? "reportsFailed" : "homeworkFailed"), { description: resolveError(error) });
    } finally {
      if (!controller.signal.aborted) setTask(null);
      active.current = null;
    }
  }, [accessToken, resolveError, t]);

  return { task, start };
}
