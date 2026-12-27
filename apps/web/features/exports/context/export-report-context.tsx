"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useExportReportRunner } from "../hooks/use-export-report-runner";
import { ReportExportProgress } from "../components/sections/report-export-progress";

const ExportReportContext = createContext<ReturnType<typeof useExportReportRunner> | null>(null);

export function ExportReportProvider({ children }: { children: ReactNode }) {
  const { user, accessToken } = useAuthSession();
  return <ExportReportSession key={user?.publicID ?? ""} accessToken={accessToken}>{children}</ExportReportSession>;
}

function ExportReportSession({ accessToken, children }: { accessToken: string; children: ReactNode }) {
  const value = useExportReportRunner(accessToken);
  return <ExportReportContext.Provider value={value}>{children}</ExportReportContext.Provider>;
}

export function useExportReport() {
  const context = useContext(ExportReportContext);
  if (!context) throw new Error("useExportReport must be used within ExportReportProvider");
  return context;
}

export function ExportReportStatus() {
  const { task } = useExportReport();
  return task && <ReportExportProgress homework={task.options.kind === "homework_reports"} report={task.progress} startedAt={task.startedAt} label={task.label} />;
}
