"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { LabClassroom } from "@/features/learning/hooks/use-learning-lab-classroom";
import { labReportDate } from "@/features/learning/model/virtual-lab-report";
import type { LabReportOptions } from "@/features/learning/types/lab-report";
import type { VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";

export function NativeLabReportOptions({ engine, courseID, classroom, open, onOpenChange, onPrint }: {
  engine: VirtualLabEngine; courseID: string; classroom: LabClassroom; open: boolean;
  onOpenChange: (open: boolean) => void; onPrint: (id: string, options: LabReportOptions) => void;
}) {
  const t = useTranslations("learning.virtualLab.report");
  const n = useTranslations("learning.virtualLab.native");
  const course = engine.courses.find((item) => item.id === courseID);
  const [draft, setDraft] = useState({ project: course?.name ?? "", experimentType: t("defaultType"), teacher: "", major: "", location: "", date: "", problems: "", summary: "", appendix: false });
  const value = { ...draft, classroom: classroom.name, teacher: draft.teacher || classroom.teacher || "王兴凡", date: draft.date || labReportDate(engine.courseIds(courseID).flatMap((id) => engine.records.data.tasks[id].trials)) };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent aria-describedby={undefined} className="sm:max-w-2xl">
      <DialogHeader><DialogTitle>{t("settings")}</DialogTitle></DialogHeader>
      <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); onPrint(courseID, value); onOpenChange(false); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2 text-sm sm:col-span-2" htmlFor="report-project">{t("project")}<Input id="report-project" value={draft.project} maxLength={100} required onChange={(event) => setDraft({ ...draft, project: event.target.value })} /></label>
          {(["experimentType", "teacher", "date", "major", "location"] as const).map((field) => <label key={field} className="space-y-2 text-sm" htmlFor={`report-${field}`}>{t(field)}<Input id={`report-${field}`} type={field === "date" ? "date" : "text"} maxLength={field === "location" ? 80 : 60} value={value[field]} required onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} /></label>)}
          <label className="space-y-2 text-sm" htmlFor="report-classroom">{n("classroom")}<Input id="report-classroom" readOnly value={classroom.loading ? t("loadingClassroom") : classroom.name || t("noClassroom")} /></label>
          <label className="space-y-2 text-sm" htmlFor="report-members">{t("members")}<Input id="report-members" readOnly value={t("none")} /></label>
        </div>
        {classroom.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{t("classroomFailed")}<Button type="button" variant="outline" onClick={classroom.retry}>{t("retry")}</Button></div>}
        {(["problems", "summary"] as const).map((field) => <label key={field} className="block space-y-2 text-sm" htmlFor={`report-${field}`}>{t(field)}<Textarea id={`report-${field}`} maxLength={6000} value={draft[field]} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} /></label>)}
        <label className="flex items-start gap-3 text-sm" htmlFor="report-appendix"><input id="report-appendix" className="mt-1 size-4 accent-primary" type="checkbox" checked={draft.appendix} onChange={(event) => setDraft({ ...draft, appendix: event.target.checked })} />{t("includeAppendix")}</label>
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{n("cancel")}</Button><Button type="submit" disabled={classroom.loading || classroom.error}>{t("print")}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
