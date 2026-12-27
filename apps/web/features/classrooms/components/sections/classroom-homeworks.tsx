"use client";

import { ArrowLeft, ArrowRight, BookOpen, RefreshCw, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GradeAdjustmentDialog } from "@/shared/components/grade-adjustment-dialog";
import { useClassroomHomeworkManagement } from "@/features/classrooms/hooks/use-classroom-homework-management";
import { HomeworkManagement } from "@/features/classrooms/components/shared/homework-management";
import { HomeworkQuestions } from "@/features/classrooms/components/shared/homework-questions";
import { useClassroomHomeworks } from "@/features/classrooms/hooks/use-classroom-homeworks";
import { HomeworkDeadlineDialog, type HomeworkDeadlineTarget } from "./homework-deadline-dialog";
import { HomeworkAnalysisPanel } from "./homework-analysis";
import type { HomeworkPaperResponse } from "@/shared/api/homeworks";

export function ClassroomHomeworks({ accessToken, classroomID, taskID }: { accessToken: string; classroomID: string; taskID?: string }) {
  const t = useTranslations("classrooms.homework");
  const locale = useLocale();
  const model = useClassroomHomeworks(accessToken, classroomID, taskID);
  const [paper, setPaper] = useState<HomeworkPaperResponse>();
  const [startsAt, setStartsAt] = useState("");
  const [deadline, setDeadline] = useState("");
  const [studentID, setStudentID] = useState("");
  const [reportTab, setReportTab] = useState("submissions");
  const [missingOnly, setMissingOnly] = useState(false);
  const [deadlineTarget, setDeadlineTarget] = useState<HomeworkDeadlineTarget>();
  const report = model.report;
  const batch = useClassroomHomeworkManagement(accessToken, model.reportID, model.refresh);
  const byStudent = new Map(report?.submissions.map((item) => [item.studentId, item]));
  const submission = byStudent.get(studentID);
  const date = (value: string) => new Date(value).toLocaleString(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const openPaper = (next: HomeworkPaperResponse) => {
    const current = new Date(); current.setMinutes(current.getMinutes() - current.getTimezoneOffset());
    setStartsAt(current.toISOString().slice(0, 16));
    current.setDate(current.getDate() + 7); setDeadline(current.toISOString().slice(0, 16)); setPaper(next);
  };
  return <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8" data-homework-teacher>
    <div className="mb-5 flex items-center justify-between gap-3"><h3 className="font-display text-2xl font-normal">{t("bank")}</h3><Button variant="ghost" onClick={model.refresh}><RefreshCw className="size-4" strokeWidth={1.6} />{t("refresh")}</Button></div>
    {model.error && <p role="alert" className="mb-4 text-sm text-destructive">{model.error}</p>}
    {model.loading ? <Spinner className="size-5" /> : <>
      <div className="divide-y divide-border border-y border-border">
        {model.papers.map((item, index) => <div key={item.id} className="flex flex-wrap items-center gap-4 py-4">
          <span className="font-mono text-sm text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
          <h4 className="flex-1 font-display text-xl font-normal">{item.title}</h4>
          <span className="text-sm">{t("paperMeta", { count: item.questions.length, total: item.total })}</span>
          <Button variant="outline" onClick={() => openPaper(item)}><BookOpen className="size-4" strokeWidth={1.6} />{t("selectPublish")}</Button>
        </div>)}
      </div>
      <h3 className="mb-4 mt-9 font-display text-2xl font-normal">{t("publishedList")}</h3>
      {model.items.length === 0 ? <p className="py-8 text-sm text-muted-foreground">{t("empty")}</p> : <div className="space-y-3">{model.items.map((item) => <article key={item.id} className="rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-center gap-3"><h4 className="font-display text-xl font-normal">{item.title}</h4><Badge variant="outline">{t(`status.${item.status}`)}</Badge><span className="ml-auto text-sm">{t("submissionCount", { count: item.submissionCount })}</span></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="space-y-1 text-sm"><p>{t("startsAt")}：{date(item.startsAt)}</p><p>{t("deadline")}：{date(item.deadline)}</p>{item.endsAt !== item.deadline && <p>{t("makeupUntil")}：{date(item.endsAt)}</p>}</div><Button variant="ghost" onClick={() => { setStudentID(""); model.selectReport(item.id); }}>{t("report")}<ArrowRight className="size-4" strokeWidth={1.6} /></Button></div>
        <HomeworkManagement accessToken={accessToken} item={item} onSaved={model.refresh} onExtend={() => setDeadlineTarget({ ...item, studentId: "" })} />
      </article>)}</div>}
    </>}
    <Dialog open={!!paper} onOpenChange={(open) => { if (!open && !model.pending) setPaper(undefined); }}>
      <DialogContent aria-describedby={undefined} className="flex max-h-[90dvh] flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader><DialogTitle>{paper?.title} · {t("selectPublish")}</DialogTitle></DialogHeader>
        {paper && <form className="flex min-h-0 flex-col gap-5" onSubmit={(event) => { event.preventDefault(); void model.publish(paper.id, startsAt, deadline).then((ok) => { if (ok) setPaper(undefined); }); }}>
          <div className="grid gap-4 sm:grid-cols-2"><label className="space-y-2 text-sm"><span>{t("startsAt")}</span><Input type="datetime-local" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} disabled={model.pending} /></label><label className="space-y-2 text-sm"><span>{t("deadline")}</span><Input type="datetime-local" required value={deadline} min={startsAt} onChange={(event) => setDeadline(event.target.value)} disabled={model.pending} /></label></div>
          <div className="min-h-0 overflow-y-auto border-y border-border py-4"><HomeworkQuestions showScores questions={paper.questions} disabled showKey /></div>
          <div className="flex shrink-0 justify-end gap-2"><Button type="button" variant="ghost" disabled={model.pending} onClick={() => setPaper(undefined)}>{t("cancel")}</Button><Button type="submit" disabled={model.pending || !startsAt || !deadline}>{model.pending && <Spinner className="size-4" />}{t("publish")}</Button></div>
        </form>}
      </DialogContent>
    </Dialog>
    <Dialog open={!!model.reportID} onOpenChange={(open) => { if (!open) { model.selectReport(""); setReportTab("submissions"); } }}>
      <DialogContent aria-describedby={undefined} className="flex max-h-[92dvh] flex-col overflow-hidden bg-card p-4 sm:max-w-4xl sm:p-6">
        <DialogHeader className="flex-row items-center justify-between gap-2">
          <DialogTitle className="min-w-0 truncate font-display text-xl font-normal leading-8">{report?.homework.title ?? t("report")}</DialogTitle>
          <div className="flex shrink-0 items-center gap-1">
            <Button size="icon" variant="ghost" aria-label={t("refresh")} disabled={model.reportLoading} onClick={model.refresh}>
              <RefreshCw aria-hidden className="size-4" strokeWidth={1.5} />
            </Button>
            <DialogClose asChild><Button size="icon" variant="ghost" aria-label={t("analysis.close")}>
              <X aria-hidden className="size-5" strokeWidth={1.5} />
            </Button></DialogClose>
          </div>
        </DialogHeader>
        {model.reportLoading ? <Spinner className="size-5" /> : report ? <>
          {submission && <div className="min-h-0 overflow-y-auto">
            <Button className="mb-4" variant="ghost" onClick={() => setStudentID("")}><ArrowLeft className="size-4" />{t("back")}</Button>
            <div className="mb-6 flex flex-wrap justify-between gap-3 text-base"><span>{submission.studentName} · {submission.username}</span><span className="font-mono">{t("graded", { score: submission.score ?? "—", total: report.homework.total ?? "—" })}</span></div>
            <HomeworkManagement accessToken={accessToken} item={report.homework} submission={submission} onSaved={model.refresh} />
            <HomeworkQuestions showScores questions={report.homework.questions} answers={submission.answers} submission={submission} disabled showKey />
          </div>}
          <Tabs value={reportTab} onValueChange={setReportTab} className={submission ? "hidden" : "min-h-0 gap-4"}>
            <TabsList className="shrink-0">
              <TabsTrigger value="submissions">{t("report")}</TabsTrigger>
              <TabsTrigger value="analysis">{t("analysis.title")}</TabsTrigger>
            </TabsList>
            <TabsContent value="analysis" className="min-h-0 overflow-y-auto">
              <HomeworkAnalysisPanel report={report} onView={setStudentID} />
            </TabsContent>
            <TabsContent value="submissions" className="min-h-0 divide-y divide-border overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <p className="text-sm">{t("reportCount", { submitted: report.students.filter((student) => byStudent.has(student.id)).length, total: report.students.length })}</p>
                {report.homework.status !== "withdrawn" && <GradeAdjustmentDialog target="homework" maximum={report.homework.total} count={report.submissions.length} pending={batch.pending} error={batch.error} onSave={batch.adjust} />}
              </div>
              <label className="flex items-center gap-3 py-4 text-sm">
                <input type="checkbox" checked={missingOnly} onChange={(event) => setMissingOnly(event.target.checked)} />{t("missingOnly")}
              </label>
              {report.students.map((student) => {
                const sub = byStudent.get(student.id);
                if (sub && missingOnly) return null;
                return (
                  <div key={student.id} className="flex flex-wrap items-center gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-normal">{student.displayName || student.username}</p>
                      <p className="font-mono text-sm text-muted-foreground">{student.username}</p>
                    </div>
                    {sub ? <>
                      {sub.makeup && <Badge variant="outline">{t("makeupSubmitted")}</Badge>}
                      <span className="font-mono text-base">{sub.score}/{report.homework.total}</span>
                      <Button variant="ghost" onClick={() => setStudentID(student.id)}>
                        {t("viewAnswers")}<ArrowRight aria-hidden className="size-4" strokeWidth={1.5} />
                      </Button>
                    </> : <>
                      <Badge variant="outline">{t("notSubmitted")}</Badge>
                      <Button variant="outline" disabled={report.homework.feedbackReleased || report.homework.status === "withdrawn"} onClick={() => setDeadlineTarget({
                        id: report.homework.id, title: report.homework.title,
                        deadline: report.deadlineChanges.filter((change) => change.studentId === student.id)
                          .reduce((end, change) => Date.parse(change.deadline) > Date.parse(end) ? change.deadline : end, report.homework.deadline),
                        studentId: student.id, studentName: student.displayName || student.username,
                      })}>{t("allowMakeup")}</Button>
                    </>}
                  </div>
                );
              })}
              <h4 className="pt-6 font-display text-xl font-normal">{t("changeHistory")}</h4>
              {report.deadlineChanges.map((change, index) => <div key={`${change.createdAt}:${index}`} className="space-y-2 py-4 text-sm">
                <p>{change.studentName || t("wholeClass")} · {date(change.createdAt)}</p>
                <p>{date(change.previousDeadline)} → {date(change.deadline)}</p>
                <p>{change.reason}</p>
              </div>)}
            </TabsContent>
          </Tabs>
        </> : <p role="alert" className="text-sm text-destructive">{model.error}</p>}
      </DialogContent>
    </Dialog>
    {deadlineTarget && <HomeworkDeadlineDialog target={deadlineTarget} pending={model.pending} onClose={() => setDeadlineTarget(undefined)} onSave={model.extend} />}
  </div>;
}
