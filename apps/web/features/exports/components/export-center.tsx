"use client";

import { useState, type ReactNode } from "react";
import { Download, Info, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useExportCenter, type ExportKind } from "@/features/exports/hooks/use-export-center";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { ExportProfile } from "./sections/export-profile";
import { GoalReports } from "./sections/goal-reports";
import { LabAnalysis } from "./sections/lab-analysis";
import { ScoreExports, SummaryExport } from "./sections/score-exports";
import { StudentReports } from "./sections/student-reports";

const sections = ["scores", "summary", "reports", "goals", "analysis", "profile"] as const;

export function ExportCenter() {
  const { user, userStatus, accessToken } = useAuthSession();
  const t = useTranslations("classrooms.exports");
  if (userStatus === "loading") return <div className="m-auto"><Spinner className="size-5" /></div>;
  if (user?.role !== "teacher") return <main className="m-auto p-6 text-sm" role="alert">{t("forbidden")}</main>;
  return <ExportWorkspace key={user.publicID} accessToken={accessToken} />;
}

function ExportPanel({ value, children }: { value: typeof sections[number]; children: ReactNode }) {
  return <TabsContent forceMount value={value} className="min-h-0 overflow-y-auto px-5 py-6 data-[state=inactive]:hidden md:px-8">
    <div className="mx-auto max-w-5xl space-y-8">{children}</div>
  </TabsContent>;
}

function ExportWorkspace({ accessToken }: { accessToken: string }) {
  const t = useTranslations("classrooms.exports");
  const archivedLabel = useTranslations("classrooms.archive");
  const m = useExportCenter(accessToken);
  const [section, setSection] = useState(m.pending === "reports" || m.pending === "homework_reports" ? "reports" : "scores");
  const disabled = m.loading || !!m.pending || m.profile.saving || !m.classroom;
  const downloadButton = (kind: ExportKind, invalid = false) => <Button variant={kind === "summary" ? "default" : "outline"} disabled={disabled || invalid || (kind !== "reports" && kind !== "homework_reports" && !m.profile.ready) || ((kind === "ai_activity" || kind === "summary" && m.selected.ai_activity) && !m.validAIDates) || ((kind === "performance" || kind === "summary" && m.selected.performance) && (m.recordsLoading || !!m.recordsError))} onClick={() => void m.download(kind)}>
    {m.pending === kind ? <Spinner className="size-4" /> : <Download aria-hidden className="size-4" strokeWidth={1.6} />}
    {m.pending === kind ? t("preparing") : t(kind === "reports" || kind === "homework_reports" ? "downloadZip" : "downloadExcel")}
  </Button>;
  const profileNotice = m.classroom && !m.profile.ready && <div className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-primary pl-4 text-sm">
    <p role="status">{m.profile.error || t(`profile.${m.profile.loading ? "loading" : m.profile.saving ? "saving" : m.profile.dirty ? "unsaved" : "incomplete"}`)}</p>
    <Button variant="outline" onClick={() => setSection("profile")}>{t("profile.title")}</Button>
  </div>;

  return <main className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
    <header className="shrink-0 border-b border-border px-5 py-6 pb-8 md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-normal tracking-[-0.015em] md:text-4xl">{t("title")}</h1>
          <div className="flex gap-2">
            <Dialog><DialogTrigger asChild><Button variant="ghost"><Info aria-hidden className="size-4" strokeWidth={1.6} />{t("rules")}</Button></DialogTrigger><DialogContent className="max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{t("rules")}</DialogTitle><DialogDescription>{t("scope")}</DialogDescription></DialogHeader><div className="space-y-4 text-sm leading-relaxed">{["homeworks", "labs", "attendance", "performance", "ai_activity", "summary", "homework_reports", "reports"].map((key) => <p key={key}>{t(`rulesText.${key}`)}</p>)}</div></DialogContent></Dialog>
            <Button variant="outline" disabled={m.loading || !!m.pending || m.profile.saving} onClick={m.refresh} aria-label={t("refresh")}><RefreshCw aria-hidden className="size-4" strokeWidth={1.6} /></Button>
          </div>
        </div>
        <div className="flex items-end gap-5">
          <label className="grid min-w-0 flex-1 gap-2 text-sm"><span>{t("classroom")}</span><select className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3" value={m.classroomID} disabled={m.loading || !!m.pending || m.profile.saving} onChange={(event) => m.setClassroomID(event.target.value)}>
            {!m.classrooms.length && <option value="">{t(m.loading ? "loading" : "noClasses")}</option>}
            {m.classrooms.map((item) => <option key={item.id} value={item.id}>{item.name}{item.archived ? ` · ${archivedLabel("history")}` : ""}</option>)}
          </select></label>
          {m.classroom && <div className="shrink-0 border-l-2 border-primary px-4 py-1"><span className="font-mono text-xl">{m.classroom.studentCount}</span><span className="ml-2 text-sm">{t("students")}</span></div>}
        </div>
        {m.error && <p role="alert" className="text-sm text-destructive">{m.error}</p>}
        {m.done && <p role="status" className="text-sm">{m.done}</p>}
      </div>
    </header>
    <Tabs value={section} onValueChange={setSection} className="min-h-0 flex-1 gap-0">
      <div className="shrink-0 border-b border-border px-5 py-3 md:px-8">
        <TabsList aria-label={t("sections.label")} className="mx-auto grid w-full max-w-5xl grid-cols-3 gap-1 bg-transparent p-0 sm:grid-cols-6">
          {sections.map((value) => <TabsTrigger key={value} value={value} className="min-h-9 min-w-0 whitespace-normal text-center">{t(`sections.${value}`)}</TabsTrigger>)}
        </TabsList>
      </div>
      <ExportPanel value="scores">{profileNotice}<ScoreExports model={m} downloadButton={downloadButton} /></ExportPanel>
      <ExportPanel value="summary">{profileNotice}<SummaryExport accessToken={accessToken} model={m} disabled={disabled} downloadButton={downloadButton} /></ExportPanel>
      <ExportPanel value="reports"><StudentReports model={m} disabled={disabled} downloadButton={downloadButton} /></ExportPanel>
      <ExportPanel value="goals">{m.classroom && <GoalReports key={m.classroom.id} accessToken={accessToken} classroom={m.classroom} disabled={disabled} />}</ExportPanel>
      <ExportPanel value="analysis">{m.classroom && <LabAnalysis key={m.classroom.id} accessToken={accessToken} classroom={m.classroom} disabled={disabled || m.profile.dirty} />}</ExportPanel>
      <ExportPanel value="profile">{m.classroom && <ExportProfile model={m.profile} disabled={disabled} />}</ExportPanel>
    </Tabs>
  </main>;
}
