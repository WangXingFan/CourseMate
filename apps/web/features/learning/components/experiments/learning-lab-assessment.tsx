"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { LessonShell } from "@/features/learning/components/shared/lesson-shell";
import { LabAssessmentForm, LabAssessmentPaper, LabAssessmentResult } from "@/features/learning/components/experiments/lab-assessment-paper";
import { LabAssessmentSequence } from "@/features/learning/components/experiments/lab-assessment-sequence";
import { useLearningLabAssessment } from "@/features/learning/hooks/use-learning-lab-assessment";
import { useLearningLabAccess } from "@/features/learning/hooks/use-learning-lab-access";
import { NativeLabClosed } from "./native-lab-closed";
import { LAPLACE_CHECKPOINT_TASKS, usesFieldScoring } from "@/features/learning/model/lab-paper-answers";
import type { LabTaskResponse } from "@/shared/api/lab-assessments";
import { useTeachingMessageRead } from "@/shared/hooks/use-teaching-message-read";
import { createSecureUUID } from "@/shared/lib/secure-id";
import { useAuthSession } from "@/shared/auth/auth-session-context";

const LabAssessmentWorkbench = dynamic(() => import("./lab-assessment-workbench").then((module) => module.LabAssessmentWorkbench), { ssr: false, loading: () => <Spinner /> });

function TaskCompletion({ task, perField }: { task: LabTaskResponse; perField: boolean }) {
  const t = useTranslations("learning.assessment");
  const latest = task.attempts.at(-1);
  if (!latest?.submittedAt || latest.disqualified) return null;

  const missing = ["O1", "O2"].filter((id) => !task.checkpoints.some((point) => point.id === id && (point.passed || perField && point.result)));
  if (missing.length) return <span className="max-w-1/2 shrink-0 text-right text-sm text-balance text-muted-foreground">{t("submittedPending", { checkpoints: missing.join(" / ") })}</span>;
  return <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-success">
    <CheckCircle2 aria-hidden className="size-4" strokeWidth={1.6} />{t("taskComplete")}
  </span>;
}

export function LearningLabAssessment() {
  const { accessToken, user } = useAuthSession();
  const t = useTranslations("learning.assessment");
  if (user?.role === "teacher") return <LessonShell title={t("title")}><p className="mb-5 text-sm">{t("teacherNotice")}</p><Button asChild><Link href="/learn/experiments">{t("teacherManagement")}</Link></Button></LessonShell>;
  return <AssessmentWorkspace key={user?.id} accessToken={accessToken} accountID={user?.id ?? 0} />;
}
function AssessmentWorkspace({ accessToken, accountID }: { accessToken: string; accountID: number }) {
  const t = useTranslations("learning.assessment");
  const d = useTranslations("learning.virtualLab.responseDiagnosis");
  const e = useTranslations("learning.virtualLab.ecg");
  const b = useTranslations("learning.virtualLab.blackBox");
  const [taskID, setTaskID] = useState("L1-1");
  const [explain, setExplain] = useState(false);
  useEffect(() => {
    const sync = () => { const id = window.location.hash.slice(1); if (/^L[123]-[1-4]$/.test(id)) setTaskID(id); };
    sync(); window.addEventListener("hashchange", sync); return () => window.removeEventListener("hashchange", sync);
  }, []);
  const course = taskID.slice(0, 2);
  const model = useLearningLabAssessment(accessToken, course);
  const perField = usesFieldScoring(model.data?.assignment.version);
  const access = useLearningLabAccess();
  const canOperate = access.courses?.[course];
  const task = model.data?.tasks.find((item) => item.id === taskID);
  const guided = LAPLACE_CHECKPOINT_TASKS.includes(taskID);
  const [expandedCheckpoint, setExpandedCheckpoint] = useState("");
  const nextCheckpoint = task?.checkpoints.find((point) => !point.passed);
  useTeachingMessageRead(accessToken, model.loading ? undefined : task?.id);
  const active = !!model.data?.assignment.active;
  const canAnswer = active && !model.data?.focusExceeded;
  const focusMessage = model.data && (model.data.focusExceeded
    ? t("focusExceeded", { count: model.data.focusLeaves })
    : t("focusWarning", { count: model.data.focusLeaves, limit: model.data.focusLimit, next: model.data.focusLimit + 1 }));
  const scheduled = !!model.data?.assignment.open && Date.parse(model.data.assignment.startsAt) > Date.now();
  const latest = task?.attempts.at(-1);
  const unfinished = latest && !latest.submittedAt;
  const [focusAway, setFocusAway] = useState<{ taskID: string; attemptID: string } | null>(null);
  const monitoredTaskID = focusAway?.taskID ?? taskID;
  const focusAttemptID = focusAway?.attemptID ?? (canAnswer && unfinished && !task?.explained ? latest.id : "");
  const focusRecorder = useRef(model.recordFocus);
  focusRecorder.current = model.recordFocus;
  const focusQueue = useRef<Promise<void>>(Promise.resolve());
  const [focusNotice, setFocusNotice] = useState<"warning" | "terminated" | null>(null);
  useEffect(() => {
    if (!active || !focusAttemptID) return;
    let away = false;
    let eventID = "";
    const enqueue = (phase: "leave" | "return", id: string) => {
      const request = focusQueue.current.then(() => focusRecorder.current(monitoredTaskID, focusAttemptID, id, phase));
      focusQueue.current = request.then(() => undefined, () => undefined);
      void request.then((next) => {
        if (phase === "leave" && next?.focusExceeded) setFocusNotice("terminated");
      });
    };
    const leave = () => {
      if (away) return;
      away = true;
      eventID = createSecureUUID();
      setFocusAway({ taskID: monitoredTaskID, attemptID: focusAttemptID });
      setFocusNotice("warning");
      enqueue("leave", eventID);
    };
    const returnToPage = () => {
      if (!away) return;
      const returnedEventID = eventID;
      away = false;
      eventID = "";
      enqueue("return", returnedEventID);
      setFocusAway(null);
    };
    const syncFocus = () => {
      if (document.visibilityState === "hidden" || !document.hasFocus()) leave();
      else returnToPage();
    };
    document.addEventListener("visibilitychange", syncFocus);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", syncFocus);
    return () => {
      document.removeEventListener("visibilitychange", syncFocus);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", syncFocus);
    };
  }, [active, focusAttemptID, monitoredTaskID]);
  return <LessonShell title={t("title")}>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <nav className="flex flex-wrap gap-2" aria-label={t("course")}>{["L1", "L2", "L3"].map((id) => <Button asChild key={id} variant={course === id ? "default" : "outline"}><a href={`#${id}-1`}>{t(id)}</a></Button>)}</nav>
      <Button variant="ghost" onClick={model.refresh} disabled={model.pending}>{t("refresh")}</Button>
    </div>
    {model.error && <p role="alert" className="mb-5 text-sm text-destructive">{model.error}</p>}
    {model.loading ? <Spinner /> : !model.data ? <p className="text-sm">{t("unpublished")}</p> : <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-y border-border py-5">
        <div className="space-y-1 text-sm text-muted-foreground"><p>{t(scheduled ? "scheduled" : active ? "open" : "closed")}</p><p>{t("startsAt")} {new Date(model.data.assignment.startsAt).toLocaleString()}</p><p>{t("deadline")} {model.data.assignment.deadline ? new Date(model.data.assignment.deadline).toLocaleString() : t("noDeadline")}</p></div>
      </div>
      {(active || model.data.focusExceeded) && <p role={model.data.focusExceeded ? "alert" : undefined} className="mb-5 border-l-2 border-seal pl-4 text-sm leading-6">{focusMessage}</p>}
      <nav className="mb-7 grid gap-2 sm:grid-cols-2" aria-label={t("task")}>
        {model.data.tasks.map((item) => <a key={item.id} href={`#${item.id}`} aria-current={taskID === item.id ? "page" : undefined} className={`flex items-center justify-between gap-3 border-b border-border px-3 py-4 text-sm ${taskID === item.id ? "bg-accent shadow-[inset_2px_0_0_var(--primary)]" : "hover:bg-accent/50"}`}>
          <span>{item.id} · {item.title}</span>
          <TaskCompletion task={item} perField={perField} />
        </a>)}
      </nav>
      {task && <section key={`${model.data.assignment.id}:${taskID}`} className="space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl font-normal">{task.title}</h2><span className="text-sm text-muted-foreground">{t(task.status === "missing" ? "notSubmitted" : `status.${task.status}`)}</span></div>
        <div className="space-y-3"><h3 className="font-display text-xl font-normal">{t("operationTitle")}</h3><p className="text-sm leading-7">{taskID === "L1-2" ? b("operationInstruction") : taskID === "L1-3" ? d("operationInstruction") : taskID === "L1-4" ? e("operationInstruction") : t(guided ? "laplace.instructions" : "operationHint")}</p>
          <p className="text-sm leading-6 text-muted-foreground">{t(perField ? "perFieldRule" : "groupRule")}</p>
          {canAnswer && !canOperate && <NativeLabClosed loading={!access.courses && !access.error} error={access.error} refresh={access.refresh} />}
          {canAnswer && canOperate && !guided && !["L1-2", "L1-3", "L1-4"].includes(taskID) && <LabAssessmentWorkbench taskID={taskID} />}
          {task.checkpoints.map((point) => <details key={point.id} className="rounded-lg border border-border p-4 sm:p-5"
            name={guided ? "laplace-checkpoint" : undefined} open={guided && canAnswer && nextCheckpoint?.id === point.id}
            onToggle={guided ? (event) => {
              if (event.currentTarget.open) setExpandedCheckpoint(point.id);
              else setExpandedCheckpoint((current) => current === point.id ? "" : current);
            } : undefined}>
            <summary className="cursor-pointer text-sm leading-6">{point.id} · {guided && <>{t(`laplace.${taskID}.${point.id}`)} · </>}
              {perField && !point.passed
                ? point.result ? t("recordedFields", { correct: point.result.fields.filter((field) => field.correct).length, total: point.result.fields.length }) : t("notSubmitted")
                : t(point.passed ? "passed" : "notPassed")}
            </summary><div className="mt-5 space-y-5">
            <LabAssessmentForm key={`${point.id}:${point.passed}`} paper={point.paper} initial={point.answers} draftKey={`lab:${accountID}:${model.data?.assignment.id}:${taskID}:${point.id}`} checkpoint perField={perField} pending={model.pending} disabled={!canAnswer || !canOperate || point.passed} onSubmit={(answers) => model.checkpoint(taskID, point.id, answers)}
              renderWorkbench={guided && canAnswer && canOperate && expandedCheckpoint === point.id
                ? (answers) => <LabAssessmentWorkbench taskID={taskID} checkpoint={point.id} answers={answers} />
                : undefined} />
            {point.result && <div className="space-y-3">
              {perField && <p role="status" className="text-sm font-medium">{t("bestCheckpoint", { correct: point.result.fields.filter((field) => field.correct).length, total: point.result.fields.length })}</p>}
              {point.resultPaper && <><h4 className="text-base font-medium">{t("previousCheckpoint")}</h4><LabAssessmentPaper paper={point.resultPaper} /></>}
              <LabAssessmentResult paper={point.resultPaper ?? point.paper} result={point.result} conditionsOnly />
            </div>}
          </div></details>)}
        </div>
        <section className="space-y-5 border-t border-border pt-6"><h3 className="font-display text-xl font-normal">{t("formalTitle")}</h3>
          <p className="text-sm text-muted-foreground">{t("attemptRule", { count: task.remaining })}</p>
          {canAnswer && !task.explained && !unfinished && task.remaining > 0 && <p className="text-sm leading-6">{t("activityNotice")}</p>}
          {!model.data.focusExceeded && latest?.disqualified && <p role="alert" className="border-l-2 border-seal pl-4 text-sm leading-7">{t("focusTerminated")}</p>}
          {unfinished && (canAnswer || task.explained) ? <div key={latest.id} className="space-y-5">
            <p className="font-mono text-sm">{t("attempt", { count: task.attempts.length })}</p>
            {task.explained ? <LabAssessmentForm paper={latest.paper} initial={latest.answers} draftKey={`lab:${accountID}:${model.data.assignment.id}:${latest.id}`} pending={false} disabled onSubmit={async () => {}} /> : <LabAssessmentSequence
              assignmentID={model.data.assignment.id}
              taskID={taskID}
              attemptID={latest.id}
              questionIndex={latest.questionIndex}
              questionTotal={latest.questionTotal}
              answers={latest.answers}
              accountID={accountID}
              disabled={!canAnswer}
              pending={model.pending}
              loadQuestion={model.question}
              answerQuestion={model.answerQuestion}
              submitAttempt={model.submit}
            />}
          </div> : <div className="flex flex-wrap gap-3">
            <Button disabled={!canAnswer || model.pending || task.remaining === 0} onClick={() => void model.start(taskID)}>{t(latest ? "retry" : "start")}</Button>
            {task.attempts.some((attempt) => attempt.result) && !task.explained && <Button variant="outline" disabled={model.pending} onClick={() => setExplain(true)}>{t("explain")}</Button>}
          </div>}
          {task.explained && <p className="text-sm text-muted-foreground">{t("explanationOpen")}</p>}
          {task.attempts.filter((a) => a.result).map((a, index) => <details key={a.id} open={a.id === latest?.id} className="rounded-lg border border-border p-4 sm:p-5"><summary className="cursor-pointer text-sm">{t("attempt", { count: index + 1 })}{a.disqualified ? ` · ${t("disqualified")}` : ""}</summary>{a.result && <LabAssessmentResult paper={a.paper} result={a.result} />}</details>)}
        </section>
      </section>}
    </>}
    <AlertDialog open={focusNotice !== null} onOpenChange={(open) => { if (!open) setFocusNotice(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t(focusNotice === "terminated" ? "focusTerminatedTitle" : "focusWarningTitle")}</AlertDialogTitle><AlertDialogDescription>{focusMessage}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogAction onClick={() => setFocusNotice(null)}>{t("back")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={explain} onOpenChange={setExplain}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("explainTitle")}</AlertDialogTitle><AlertDialogDescription>{t("explainDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("back")}</AlertDialogCancel><AlertDialogAction onClick={() => { setExplain(false); void model.explain(taskID); }}>{t("confirmExplain")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </LessonShell>;
}
