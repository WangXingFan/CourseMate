"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useLearningReportReviews } from "@/features/learning/hooks/use-learning-report-reviews";
import { createVirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import type { LabReportReviewResponse } from "@/shared/api/lab-reports";
import { NativeLabReportContent } from "./native-lab-report";

function ReviewDetail({ report, pending, onSave, comment, setComment }: { report: LabReportReviewResponse; pending: boolean; onSave: (value: string) => Promise<boolean>; comment: string; setComment: (value: string) => void }) {
  const t = useTranslations("learning.virtualLab.report.review");

  const engine = useMemo(() => { const value = createVirtualLabEngine(); if (report.snapshot?.document) value.records.import(JSON.parse(report.snapshot.document)); return value; }, [report.snapshot]);
  return <div className="space-y-6">
    <form className="space-y-3 border-b border-border pb-6" onSubmit={(event) => { event.preventDefault(); void onSave(comment); }}>
      <label htmlFor="teacher-report-comment" className="block text-sm font-medium">{t("teacher")}</label>
      <div role="group" className="flex flex-wrap gap-2" aria-label={t("snippets")}>{["strength", "evidence", "analysis"].map((key) => <Button key={key} type="button" variant="outline" size="sm" disabled={pending} onClick={() => setComment([comment, t(`snippetsText.${key}`)].filter(Boolean).join("\n").slice(0, 2000))}>{t(`snippetsLabel.${key}`)}</Button>)}</div>
      <Textarea disabled={pending} id="teacher-report-comment" value={comment} maxLength={2000} rows={5} onChange={(event) => setComment(event.target.value)} />
      <div className="flex flex-wrap items-center gap-3"><Button disabled={pending || !comment.trim() || report.teacherEdited && comment === report.comment}>{t("save")}</Button>{report.teacherEdited && <span role="status" className="text-sm">{t("saved")} · {new Date(report.updatedAt).toLocaleString()}</span>}</div>
      {report.aiComment && <details><summary className="cursor-pointer text-sm">{t("original")}</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-7">{report.aiComment}</p></details>}
    </form>
    {report.snapshot?.source === "export" ? <article className="whitespace-pre-wrap text-sm leading-7">{report.snapshot.content}</article> : report.snapshot && <NativeLabReportContent engine={engine} courseID={report.courseId} options={report.snapshot.options} comment={report.comment} teacherEdited={report.teacherEdited} />}
  </div>;
}

export function TeacherLabReportReviews({ accessToken, classroomID }: { accessToken: string; classroomID: string }) {
  const t = useTranslations("learning.virtualLab.report.review");
  const model = useLearningReportReviews(accessToken, classroomID);
  const [search, setSearch] = useState("");
  const [comment, setComment] = useState("");
  const [discardAction, setDiscardAction] = useState<(() => void)>();
  useEffect(() => { setComment(model.report?.comment ?? ""); }, [model.report]);
  const dirty = !!model.report && comment !== model.report.comment;
  function guard(action: () => void) {
    if (model.pending) return;
    if (dirty) setDiscardAction(() => action); else action();
  }
  return <section className="mt-8 space-y-5 border-t border-border pt-8" data-teacher-report-reviews>
    <div className="flex items-center justify-between gap-4"><h2 className="font-display text-2xl font-normal">{t("reports")}</h2><Button variant="ghost" disabled={model.loading} onClick={model.refresh}>{t("refresh")}</Button></div>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); model.filter({ ...model.filters, search }); }}>
      <label className="min-w-48 flex-1 space-y-2"><span className="block text-sm">{t("search")}</span><Input type="search" maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <label className="space-y-2"><span className="block text-sm">{t("course")}</span><select aria-label={t("course")} className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={model.filters.courseId} onChange={(e) => model.filter({ ...model.filters, courseId: e.target.value })}><option value="">{t("allCourses")}</option>{["L1", "L2", "L3"].map((id) => <option key={id} value={id}>{t("courseNumber", { number: id.slice(1) })}</option>)}</select></label>
      <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={model.filters.unreviewed} onChange={(e) => model.filter({ ...model.filters, unreviewed: e.target.checked })} />{t("unreviewed")}</label>
      <Button variant="outline">{t("filter")}</Button>
    </form>
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    {model.loading ? <p role="status" className="text-sm">{t("loading")}</p> : model.items.length ? <div className="divide-y divide-border border-y border-border">{model.items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div><p className="text-base">{item.studentName} · {item.project}</p><p className="mt-2 text-sm text-muted-foreground"><span className="font-mono">{item.studentNumber}</span> · {new Date(item.createdAt).toLocaleString()} · {t(item.teacherEdited ? "teacher" : item.status === "ready" ? "ai" : "noComment")}</p></div>
      <Button variant="outline" disabled={model.pending} onClick={() => void model.open(item.id)}>{t("view")}</Button>
    </div>)}</div> : <p className="py-8 text-sm text-muted-foreground">{t("empty")}</p>}
    {(model.offset > 0 || model.items.length === 30) && <div className="flex justify-end gap-3"><Button variant="outline" disabled={model.offset === 0 || model.loading} onClick={() => model.setOffset((v) => Math.max(0, v - 30))}>{t("previous")}</Button><Button variant="outline" disabled={model.items.length < 30 || model.loading} onClick={() => model.setOffset((v) => v + 30)}>{t("next")}</Button></div>}
    <Dialog open={!!model.report} onOpenChange={(open) => { if (!open) guard(model.close); }}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{model.report?.studentName} · {model.report?.project}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={model.pending || !model.canPrevious} onClick={() => guard(() => void model.navigate(-1))}>{t("previousReport")}</Button><Button variant="outline" disabled={model.pending || !model.canNext} onClick={() => guard(() => void model.navigate(1))}>{t("nextReport")}</Button><Button variant="ghost" disabled={model.pending} onClick={() => guard(model.close)}>{t("close")}</Button></div>
      {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      {model.report && <ReviewDetail key={`${model.report.id}:${model.report.revision}`} report={model.report} pending={model.pending} onSave={model.save} comment={comment} setComment={setComment} />}
      {model.error && <Button variant="outline" disabled={model.pending} onClick={() => guard(() => void model.reload())}>{t("reload")}</Button>}
    </DialogContent></Dialog>
    <Dialog open={!!discardAction} onOpenChange={(open) => { if (!open) setDiscardAction(undefined); }}><DialogContent><DialogHeader><DialogTitle>{t("unsavedTitle")}</DialogTitle><DialogDescription>{t("unsavedHint")}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDiscardAction(undefined)}>{t("keepEditing")}</Button><Button onClick={() => { discardAction?.(); setDiscardAction(undefined); }}>{t("discard")}</Button></DialogFooter></DialogContent></Dialog>
  </section>;
}
