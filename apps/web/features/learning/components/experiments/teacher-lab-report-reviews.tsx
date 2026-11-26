"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLearningReportReviews } from "@/features/learning/hooks/use-learning-report-reviews";
import { createVirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import type { LabReportReviewResponse } from "@/shared/api/lab-reports";
import { NativeLabReportContent } from "./native-lab-report";

function ReviewDetail({ report, pending, onSave }: { report: LabReportReviewResponse; pending: boolean; onSave: (value: string) => Promise<void> }) {
  const t = useTranslations("learning.virtualLab.report.review");
  const [comment, setComment] = useState(report.comment);
  const engine = useMemo(() => { const value = createVirtualLabEngine(); if (report.snapshot?.document) value.records.import(JSON.parse(report.snapshot.document)); return value; }, [report.snapshot]);
  return <div className="space-y-6">
    <form className="space-y-3 border-b border-border pb-6" onSubmit={(event) => { event.preventDefault(); void onSave(comment); }}>
      <label htmlFor="teacher-report-comment" className="block text-sm font-medium">{t("teacher")}</label>
      <Textarea id="teacher-report-comment" value={comment} maxLength={2000} rows={5} onChange={(event) => setComment(event.target.value)} />
      <div className="flex flex-wrap items-center gap-3"><Button disabled={pending || !comment.trim() || report.teacherEdited && comment === report.comment}>{t("save")}</Button>{report.teacherEdited && <span role="status" className="text-sm">{t("saved")} · {new Date(report.updatedAt).toLocaleString()}</span>}</div>
      {report.aiComment && <details><summary className="cursor-pointer text-sm">{t("original")}</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-7">{report.aiComment}</p></details>}
    </form>
    {report.snapshot?.source === "export" ? <article className="whitespace-pre-wrap text-sm leading-7">{report.snapshot.content}</article> : report.snapshot && <NativeLabReportContent engine={engine} courseID={report.courseId} options={report.snapshot.options} comment={report.comment} teacherEdited={report.teacherEdited} />}
  </div>;
}

export function TeacherLabReportReviews({ accessToken, classroomID }: { accessToken: string; classroomID: string }) {
  const t = useTranslations("learning.virtualLab.report.review");
  const model = useLearningReportReviews(accessToken, classroomID);
  return <section className="mt-8 space-y-5 border-t border-border pt-8" data-teacher-report-reviews>
    <div className="flex items-center justify-between gap-4"><h2 className="font-display text-2xl font-normal">{t("reports")}</h2><Button variant="ghost" disabled={model.loading} onClick={model.refresh}>{t("refresh")}</Button></div>
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    {model.loading ? <p role="status" className="text-sm">{t("loading")}</p> : model.items.length ? <div className="divide-y divide-border border-y border-border">{model.items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div><p className="text-base">{item.studentName} · {item.project}</p><p className="mt-2 text-sm text-muted-foreground"><span className="font-mono">{item.studentNumber}</span> · {new Date(item.createdAt).toLocaleString()} · {t(item.teacherEdited ? "teacher" : item.status === "ready" ? "ai" : "noComment")}</p></div>
      <Button variant="outline" disabled={model.pending} onClick={() => void model.open(item.id)}>{t("view")}</Button>
    </div>)}</div> : <p className="py-8 text-sm text-muted-foreground">{t("empty")}</p>}
    {(model.offset > 0 || model.items.length === 30) && <div className="flex justify-end gap-3"><Button variant="outline" disabled={model.offset === 0 || model.loading} onClick={() => model.setOffset((v) => Math.max(0, v - 30))}>{t("previous")}</Button><Button variant="outline" disabled={model.items.length < 30 || model.loading} onClick={() => model.setOffset((v) => v + 30)}>{t("next")}</Button></div>}
    <Dialog open={!!model.report} onOpenChange={(open) => { if (!open) model.close(); }}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{model.report?.studentName} · {model.report?.project}</DialogTitle></DialogHeader>
      <Button variant="ghost" className="justify-self-end" onClick={model.close}>{t("close")}</Button>
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {model.report && <ReviewDetail key={`${model.report.id}:${model.report.revision}`} report={model.report} pending={model.pending} onSave={model.save} />}
    </DialogContent></Dialog>
  </section>;
}
