"use client";

import { GradeAdjustmentDialog } from "@/shared/components/grade-adjustment-dialog";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LabAssessmentForm, LabAssessmentPaper, LabAssessmentResult } from "@/features/learning/components/experiments/lab-assessment-paper";
import { TeacherLabReportOverview } from "@/features/learning/components/experiments/teacher-lab-report-overview";
import { TeacherLabActivity, LabAttemptActivity } from "./teacher-lab-activity";
import { TeacherOralReview } from "./teacher-oral-review";
import { attemptMs, formatLabTime, summarizeLabActivity } from "@/features/learning/model/lab-activity";
import { useLearningTeacherAssessments } from "@/features/learning/hooks/use-learning-teacher-assessments";
import { usesFieldScoring } from "@/features/learning/model/lab-paper-answers";
import { formatLabScore } from "@/features/learning/model/teacher-lab-report";

export function TeacherLabAssessments({ accessToken, classroomID }: { accessToken: string; classroomID: string }) {
  const t = useTranslations("learning.assessment");
  const managementT = useTranslations("learning.teacherExperiments");
  const activityT = useTranslations("learning.labActivity");
  const [studentID, setStudentID] = useState("");
  const [showActivity, setShowActivity] = useState(false);
  const model = useLearningTeacherAssessments(accessToken, classroomID, showActivity && !studentID);
  const activity = useMemo(() => model.report && summarizeLabActivity(model.report), [model.report]);
  const [resetTaskID, setResetTaskID] = useState("");
  const [resetAllOpen, setResetAllOpen] = useState(false);
  const [course, setCourse] = useState("L1");
  const [start, setStart] = useState("");
  const [deadline, setDeadline] = useState("");
  const exists = model.items.some((item) => item.courseId === course);
  const preview = model.preview;
  const perField = usesFieldScoring(model.report?.assignment.version);
  return <section className="min-w-0 border-t border-border pt-8" data-lab-teacher>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl font-normal">{t("teacherTitle")}</h2><div className="flex flex-wrap gap-2"><Dialog><DialogTrigger asChild><Button variant="outline">{managementT("rules")}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{managementT("rules")}</DialogTitle><DialogDescription>{t("teacherRules")}</DialogDescription></DialogHeader><p className="text-sm leading-relaxed">{managementT("averageRules")}</p></DialogContent></Dialog><Button variant="ghost" onClick={model.refresh} disabled={model.pending || model.loading}>{t("refresh")}</Button></div></div>
    {model.error && <p role="alert" className="mb-5 text-sm text-destructive">{model.error}</p>}
    {model.loading ? <Spinner /> : <>
      <form className="mb-8 space-y-4 border-y border-border py-5" onSubmit={(e) => { e.preventDefault(); void model.publish(course, start, deadline); }}>
        <h3 className="font-display text-xl font-normal">{t("publishTitle")}</h3>
        <p className="text-sm leading-6 text-muted-foreground">{t("checkpointRules")}</p>
        <div className="grid gap-4 lg:grid-cols-3"><label className="space-y-2 text-sm"><span className="block">{t("course")}</span><select aria-label={t("course")} value={course} onChange={(e) => setCourse(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">{["L1", "L2", "L3"].map((id) => <option key={id} value={id}>{t(id)}</option>)}</select></label>
          <label className="space-y-2 text-sm"><span className="block">{t("startOptional")}</span><Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label className="space-y-2 text-sm"><span className="block">{t("deadlineOptional")}</span><Input type="datetime-local" value={deadline} min={start || undefined} onChange={(e) => setDeadline(e.target.value)} /></label></div>
        <Button type="submit" disabled={model.pending || exists}>{t(exists ? "published" : "publish")}</Button>
      </form>
      <div className="divide-y divide-border">{model.items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="text-base">{t(item.courseId)} · {t(item.open ? "open" : "closed")}</p><p className="mt-2 text-sm text-muted-foreground">{t("deadline")} {item.deadline ? new Date(item.deadline).toLocaleString() : t("noDeadline")}</p></div><div className="flex gap-2"><Button variant="outline" disabled={model.pending} onClick={() => void model.setOpen(item.id, !item.open)}>{t(item.open ? "closeAction" : "openAction")}</Button><Button variant={model.selected === item.id ? "default" : "outline"} disabled={model.pending} onClick={() => { setStudentID(""); model.select(item.id); }}>{t("viewReport")}</Button></div></div>)}</div>
      {model.reportLoading && <div role="status" aria-label={managementT("loadingReport")} className="flex justify-center py-12"><Spinner /></div>}
      {model.report && <div className="mt-8 space-y-6">
        <p className="text-sm leading-6 text-muted-foreground">{t(perField ? "perFieldRule" : "groupRule")}</p>
        <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-2xl font-normal">{t(model.report.assignment.courseId)} · {t("report")}</h3><GradeAdjustmentDialog target="lab" count={model.report.students.length} pending={model.pending} error={model.error} onSave={model.adjustGrades} /></div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant={showActivity ? "ghost" : "default"} aria-pressed={!showActivity} onClick={() => setShowActivity(false)}>{activityT("scores")}</Button>
          <Button variant={showActivity ? "default" : "ghost"} aria-pressed={showActivity} onClick={() => setShowActivity(true)}>
            {activityT("title")}{!!activity?.reviewCount && <span className="font-mono">{activity.reviewCount}</span>}
          </Button>
          {showActivity && model.report.assignment.active && <span className="ml-auto text-sm text-muted-foreground">{activityT("live")}</span>}
        </div>
        {showActivity && activity
          ? <TeacherLabActivity key={model.report.assignment.id} summary={activity} onSelectStudent={setStudentID} />
          : <TeacherLabReportOverview key={model.report.assignment.id} report={model.report} onSelectStudent={setStudentID} />}
        <div className="space-y-3"><div className="flex flex-wrap gap-2">{[1, 2, 3, 4].map((n) => <Button key={n} variant="outline" disabled={model.pending} onClick={() => void model.showPreview(model.selected, `${model.report?.assignment.courseId}-${n}`)}>{t("previewTask", { count: n })}</Button>)}</div></div>
        {preview && <section key={`${model.selected}:${preview.paper.taskId}`} className="space-y-5 rounded-lg border border-border p-5" data-teacher-assessment-preview>
          <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-display text-xl font-normal">{t("tryAssessment")} · {preview.paper.title}</h4><Button variant="ghost" disabled={model.pending} onClick={model.closePreview}>{t("closePreview")}</Button></div>
          <LabAssessmentForm showScores paper={preview.paper} initial={{}} draftKey={`lab-teacher-preview:${classroomID}:${model.selected}:${preview.paper.taskId}`} pending={model.pending} disabled={false} practice onSubmit={(answers) => model.submitPreview(preview.paper.taskId, answers)} />
          {model.previewResult && <div className="space-y-4" data-teacher-preview-result><p className="font-mono text-lg">{t("tryScore", { score: model.previewResult.score ?? "—" })}</p><LabAssessmentResult showScores paper={preview.paper} result={model.previewResult} /></div>}
          <details><summary className="cursor-pointer text-sm">{t("referenceAnswer")}</summary><LabAssessmentResult showScores paper={preview.paper} result={preview.result} referenceOnly /></details>
        </section>}
        {model.report.students.length === 0 && <p className="text-sm">{t("noStudents")}</p>}
        <Dialog open={!!studentID} onOpenChange={(open) => { if (!open) { setStudentID(""); setResetAllOpen(false); } }}><DialogContent className="max-h-[90vh] grid-cols-1 overflow-y-auto lg:max-w-4xl"><DialogHeader><DialogTitle>{managementT("studentAnswerSheet")}</DialogTitle><DialogDescription>{model.report.students.find((student) => student.id === studentID)?.username}</DialogDescription></DialogHeader>
        {model.report.students.filter((student) => student.id === studentID).map((student) => <details open key={student.id} className="rounded-lg border border-border p-4 sm:p-5"><summary className="cursor-pointer text-base">{student.name || student.username} <span className="ml-3 font-mono">{formatLabScore(student.grade.total)}/100</span></summary>
          {student.grade.focusExceeded && <p className="mt-4 border-l-2 border-seal pl-4 text-sm leading-6">{t("focusExceededTeacher", { count: student.grade.focusLeaves })}</p>}
          <TeacherOralReview accessToken={accessToken} assignmentID={model.selected} student={student} onRecorded={model.appendReview} />
          <div className="mt-4 flex justify-end"><Button variant="outline" disabled={model.pending} onClick={() => setResetAllOpen(true)}>{t("resetAllAttempts")}</Button></div><div className="mt-5 divide-y divide-border">
          {student.grade.adjustments?.map((adjustment, index) => <p key={`${adjustment.at}:${index}`} className="py-3 text-sm">{t("adjustmentRecord", { delta: adjustment.factor ? `×${adjustment.factor}` : adjustment.delta > 0 ? `+${adjustment.delta}` : String(adjustment.delta), reason: adjustment.reason, at: new Date(adjustment.at).toLocaleString() })}</p>)}
          {student.grade.tasks.map((task) => <div key={task.id} className="space-y-4 py-5"><div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-display text-xl font-normal">{task.id} · {task.title} <span className="font-mono text-base">{formatLabScore(task.total)}/25</span></h4><Button variant="outline" disabled={model.pending || student.grade.focusExceeded} onClick={() => setResetTaskID(task.id)}>{t("resetAttempts")}</Button></div><p className="text-sm text-muted-foreground">{t(`status.${task.status}`)}</p><p className="text-sm text-muted-foreground">{t("operationScore")} {formatLabScore(task.operations)}/5 · {t("independent")} {task.independent}/15 · {t("concepts")} {task.concepts}/5</p>
            {task.checkpoints.map((point) => {
              if (!point.result) return null;
              const score = point.passed ? point.maximum : perField ? point.result.score : 0;
              const paper = point.resultPaper ?? point.paper;
              return <details key={point.id} className="min-w-0">
                <summary className="cursor-pointer text-sm leading-6">{point.id} · <span className="font-mono">{formatLabScore(score)}/{point.maximum}</span></summary>
                <div className="mt-4 space-y-4">
                  <LabAssessmentPaper paper={paper} />
                  <LabAssessmentResult paper={paper} result={point.result} showScores={perField} />
                </div>
              </details>;
            })}
            {task.attemptResets?.map((reset, resetIndex) => <p key={`${reset.at}:${resetIndex}`} className="text-sm text-muted-foreground">{t("attemptResetRecord", { cycle: reset.cycle + 1, at: new Date(reset.at).toLocaleString() })}</p>)}
            {task.attempts.map((attempt) => {
              const cycleAttempt = task.attempts.filter((item) => item.cycle === attempt.cycle).findIndex((item) => item.id === attempt.id) + 1;
              const duration = attemptMs(attempt);
              return <details key={attempt.id} className="min-w-0">
              <summary className="cursor-pointer text-sm">{t("attemptCycle", { cycle: attempt.cycle + 1, attempt: cycleAttempt })} · {attempt.result ? `${attempt.result.score}/20` : t(attempt.reset ? "resetAttempt" : "inProgress")}
                {duration !== null && <span className="ml-3 font-mono">{activityT("elapsed", { time: formatLabTime(duration) })}</span>}
              </summary>
              <div className="mt-4 min-w-0 space-y-4">
                <LabAttemptActivity attempt={attempt} />
                {attempt.disqualified && <p className="border-l-2 border-seal pl-4 text-sm leading-7">{t("focusTerminated")}</p>}{(attempt.focusCount ?? 0) > 0 && <div className="space-y-2 border-l-2 border-border pl-4"><p className="text-sm">{t("focusSummary", { count: attempt.focusCount ?? 0, seconds: attempt.focusSeconds ?? 0 })}</p>{attempt.focusEvents?.map((event, eventIndex) => <p key={`${event.leftAt}:${eventIndex}`} className="text-sm text-muted-foreground">{t("focusEvent", { leftAt: new Date(event.leftAt).toLocaleString(), returnedAt: event.returnedAt ? new Date(event.returnedAt).toLocaleString() : t("focusNotReturned"), seconds: event.durationSeconds })}</p>)}</div>}
                <LabAssessmentPaper paper={attempt.paper} />{attempt.result && <LabAssessmentResult showScores paper={attempt.paper} result={attempt.result} />}
              </div>
            </details>; })}
            {task.corrections?.map((item) => <p key={item.at} className="text-sm">{t("correction", { score: item.score, reason: item.reason })}</p>)}
            <details><summary className="cursor-pointer text-sm text-muted-foreground">{t("correctGrade")}</summary><CorrectionForm key={task.corrections?.length} score={task.total ?? 0} pending={model.pending} onSave={(score, reason) => model.correct(student.id, task.id, score, reason)} /></details>
          </div>)}
        </div></details>)}
        </DialogContent></Dialog>
        <AlertDialog open={!!resetTaskID} onOpenChange={(open) => { if (!open) setResetTaskID(""); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("resetAttemptsTitle")}</AlertDialogTitle><AlertDialogDescription>{t("resetAttemptsDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("back")}</AlertDialogCancel><AlertDialogAction disabled={model.pending} onClick={() => { const task = resetTaskID; setResetTaskID(""); void model.resetAttempts(studentID, task); }}>{t("confirmResetAttempts")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
        <AlertDialog open={resetAllOpen} onOpenChange={setResetAllOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("resetAllAttemptsTitle")}</AlertDialogTitle><AlertDialogDescription>{t("resetAllAttemptsDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("back")}</AlertDialogCancel><AlertDialogAction disabled={model.pending} onClick={() => { setResetAllOpen(false); void model.resetAllAttempts(studentID); }}>{t("confirmResetAllAttempts")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      </div>}
    </>}
  </section>;
}
function CorrectionForm({ score, pending, onSave }: { score: number; pending: boolean; onSave: (score: number, reason: string) => Promise<void> }) {
  const t = useTranslations("learning.assessment");
  const [value, setValue] = useState(formatLabScore(score)); const [reason, setReason] = useState("");
  return <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void onSave(Number(value), reason); }}><label className="space-y-2 text-sm"><span className="block">{t("correctedScore")}</span><Input required type="number" min="0" max="25" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} /></label><label className="space-y-2 text-sm"><span className="block">{t("reason")}</span><Input required value={reason} maxLength={600} onChange={(e) => setReason(e.target.value)} /></label><Button type="submit" className="justify-self-start" disabled={pending || !reason.trim()}>{t("saveCorrection")}</Button></form>;
}
