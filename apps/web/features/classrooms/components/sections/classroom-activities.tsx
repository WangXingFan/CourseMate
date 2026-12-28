"use client";

import {
  BarChart3,
  CheckCircle2,
  Clock3,
  Copy,
  Plus,
  RefreshCw,
  Shuffle,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { QuizDraftDialog } from "@/features/classrooms/components/shared/quiz-draft-dialog";
import { CopyTaskDialog } from "@/features/classrooms/components/shared/copy-task-dialog";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeightTransition,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner, SpinnerLabel } from "@/components/ui/spinner";
import {
  type ClassroomActivitiesModel,
  type QuizAction,
  useClassroomActivities,
} from "@/features/classrooms/hooks/use-classroom-activities";
import { QuizComparisonPanel } from "@/features/classrooms/components/sections/quiz-comparison-panel";
import { GoalComparisonPanel } from "@/features/classrooms/components/shared/goal-comparison-panel";
import { relatedGoalPractice } from "@/features/classrooms/model/remediation-questions";
import { cn } from "@/lib/utils";
import { QuestionContent } from "@/shared/components/question-content";
import type { ClassroomQuizDTO, ClassroomQuizQuestionDTO, ClassroomStudentDTO } from "@/shared/api/classroom-types";

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function ClassroomActivitiesSection({
  accessToken,
  classroomID,
  taskID,
}: {
  accessToken: string;
  classroomID: string;
  taskID?: string;
}) {
  const model = useClassroomActivities(accessToken, classroomID, taskID);
  return <ClassroomActivities model={model} />;
}

export function ClassroomActivities({ model }: { model: ClassroomActivitiesModel }) {
  const t = useTranslations("classrooms.activities");
  const locale = useLocale();
  const { list, createDialog, actions } = model;
  const [editing, setEditing] = useState<ClassroomQuizDTO>();
  const [copying, setCopying] = useState<ClassroomQuizDTO>();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/35 px-3 md:px-5">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <BarChart3 className="size-3.5" strokeWidth={1.6} />
          {t("title")}
        </span>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" className="h-9 px-2" onClick={list.refresh}>
            <RefreshCw className="size-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">{t("refresh")}</span>
          </Button>
          <Button type="button" size="sm" className="h-9 px-2" onClick={createDialog.open}>
            <Plus className="size-3.5" strokeWidth={1.6} />
            {t("create")}
          </Button>
        </div>
      </div>

      {list.loading && list.quizzes.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center text-muted-foreground">
          <Spinner className="size-4" />
        </div>
      ) : list.quizzes.length > 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 md:px-5">
          <div className="space-y-2">
            {list.quizzes.map((quiz) => (
              <QuizRow
                key={quiz.id}
                quiz={quiz}
                busyQuizID={actions.busyQuizID}
                followup={list.quizzes.find((item) => item.sourceQuizId === quiz.id)}
                onFollowup={() => { const next = list.quizzes.find((item) => item.sourceQuizId === quiz.id); if (next) void actions.openReport(next); else void actions.createFollowup(quiz); }}
                onAction={(action) => actions.runQuizAction(quiz, action)}
                onReport={() => void actions.openReport(quiz)}
                onCopy={() => setCopying(quiz)}
                onEdit={() => setEditing(quiz)}
                locale={locale}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-md bg-muted/60">
            <BarChart3 className="size-5 text-muted-foreground" strokeWidth={1.5} />
          </div>
          <p className="text-sm font-medium text-foreground">{t("empty")}</p>
          <Button type="button" size="sm" className="mt-1" onClick={createDialog.open}>
            <Plus className="size-3.5" strokeWidth={1.6} />
            {t("create")}
          </Button>
        </div>
      )}

      <QuizEditorDialog model={model} />
      <QuizReportDialog model={model} />
      {editing && <QuizDraftDialog accessToken={model.context.accessToken} quiz={editing} onClose={() => { setEditing(undefined); list.refresh(); }} />}
      {copying && <CopyTaskDialog accessToken={model.context.accessToken} quiz={copying} onClose={() => { setCopying(undefined); list.refresh(); }} />}
    </div>
  );
}

function QuizRow({
  quiz,
  busyQuizID,
  onAction,
  onReport,
  onCopy,
  onEdit,
  onFollowup,
  followup,
  locale,
}: {
  quiz: ClassroomQuizDTO;
  busyQuizID: string;
  onAction: (action: QuizAction) => Promise<boolean>;
  onReport: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onFollowup: () => void;
  followup?: ClassroomQuizDTO;
  locale: string;
}) {
  const t = useTranslations("classrooms.activities");
  const c = useTranslations("classrooms.continuity");
  const b = useTranslations("classrooms.batchCopy");
  const busy = !!busyQuizID;
  const [confirming, setConfirming] = useState<"withdraw" | "delete">();

  return (
    <div data-classroom-quiz={quiz.id} className="rounded-lg border border-border/50 bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 grow basis-60">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-medium text-foreground">{quiz.title}</p>
            {busyQuizID === quiz.id && !confirming && <Spinner className="size-4" />}
            <Badge variant="outline" className="h-5 rounded-md px-1.5 text-xs font-normal">
              {quiz.purpose === "remediation" ? c("remediationLabel") : t(quiz.sourceQuizId ? "followupLabel" : `phase.${quiz.phase}`)}
            </Badge>
            <Badge
              variant={quiz.status === "open" ? "default" : "secondary"}
              className="h-5 rounded-md px-1.5 text-xs font-normal"
            >
              {quiz.status === "open" && quiz.startsAt ? b("published") : t(`status.${quiz.status}`)}
            </Badge>
          </div>
          {quiz.startsAt && quiz.deadline && <p className="mt-3 text-sm">{b("window")}：{formatDate(quiz.startsAt, locale)} — {formatDate(quiz.deadline, locale)}</p>}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{t("questionCount", { count: quiz.questions.length })}</span>
            <span className="flex items-center gap-1">
              <Users className="size-4" strokeWidth={1.6} />
              {t("submissionCount", { count: quiz.submissionCount })}
            </span>
            <span className="flex items-center gap-1">
              <Clock3 className="size-4" strokeWidth={1.6} />
              {t("createdAt", { date: formatDate(quiz.createdAt, locale) })}
            </span>
          </div>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1 max-sm:w-full">
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onCopy} aria-label={b("heading")}>
            <Copy className="size-4 sm:hidden" strokeWidth={1.6} aria-hidden />
            <span className="hidden sm:inline">{b("heading")}</span>
          </Button>
          {quiz.status === "draft" && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onEdit}>{b("editDraft")}</Button>}
          {(quiz.status === "draft" || quiz.status === "closed") && !followup ? (
            <Button type="button" size="sm" className="h-9 px-2" disabled={busy} onClick={() => void onAction("open")}>
              {t("open")}
            </Button>
          ) : quiz.status === "open" ? (
            <Button type="button" size="sm" variant="outline" className="h-9 px-2" disabled={busy} onClick={() => void onAction("close")}>
              {t("close")}
            </Button>
          ) : null}
          {!quiz.sourceQuizId && quiz.phase !== "after_class" && quiz.status === "closed" && (
            <Button type="button" variant="outline" size="sm" className="h-9 px-2" disabled={busy} onClick={onFollowup}>
              {followup ? t("viewFollowup") : (
                <>
                  <span className="sm:hidden">{t("createFollowupShort")}</span>
                  <span className="hidden sm:inline">{t("createFollowup")}</span>
                </>
              )}
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="h-9 px-2" aria-label={t("report")} disabled={busy} onClick={onReport}>
            <BarChart3 className="size-4" strokeWidth={1.6} aria-hidden />
            <span className="hidden sm:inline">{t("report")}</span>
          </Button>
          <div className="ml-auto flex items-center gap-1">
            {quiz.status !== "draft" && (
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming("withdraw")}>
                {t("withdraw")}
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" className="text-destructive" disabled={busy} onClick={() => setConfirming("delete")}>
              {t("delete")}
            </Button>
          </div>
        </div>
      </div>
      {confirming && (
        <AlertDialog open onOpenChange={(open) => { if (!open && !busy) setConfirming(undefined); }}>
          <AlertDialogContent size="compact">
            <AlertDialogHeader className="min-w-0 wrap-anywhere">
              <AlertDialogTitle>{t(`${confirming}Title`, { title: quiz.title })}</AlertDialogTitle>
              <AlertDialogDescription className="text-sm">
                {followup ? t("linkedFollowup", { title: followup.title }) : t(`${confirming}Effect`)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>{t(followup ? "reportDialog.close" : "createDialog.cancel")}</AlertDialogCancel>
              {!followup && (
                <AlertDialogAction
                  variant={confirming === "delete" ? "destructive" : "default"}
                  disabled={busy}
                  onClick={async (event) => {
                    event.preventDefault();
                    if (await onAction(confirming)) setConfirming(undefined);
                  }}
                >
                  {busy && <Spinner className="size-4" />}
                  {t(confirming)}
                </AlertDialogAction>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

function QuizEditorDialog({ model }: { model: ClassroomActivitiesModel }) {
  const t = useTranslations("classrooms.activities");
  const {
    draft, saving, close, change, save, maxQuestions, lessons: available, lessonsLoading,
    lessonsError, lessonSearch, searchLessons, reloadLessons, toggleLesson,
  } = model.createDialog;
  const g = useTranslations("learning.goals");
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState("");
  const lessons = available.filter((item) => (!goal || item.goal === goal) && (!level || item.difficulty === level));
  const selectedCount = draft?.lessonIds.length ?? 0;

  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && !saving && close()}>
      <DialogContent aria-describedby={undefined} className="w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 sm:max-w-[640px]">
        <DialogHeightTransition contentClassName="max-h-[min(88vh,760px)]">
          <DialogHeader className="shrink-0 px-4 py-4">
            <DialogTitle>{t("createDialog.title")}</DialogTitle>
          </DialogHeader>
          <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-2">
              <div className="space-y-1">
                <label className="text-sm text-muted-foreground" htmlFor="quiz-title">{t("createDialog.quizTitle")}</label>
                <Input id="quiz-title" maxLength={120} value={draft?.title ?? ""} placeholder={t("createDialog.quizTitlePlaceholder")} disabled={saving} onChange={(event) => draft && change({ ...draft, title: event.target.value })} />
              </div>
              <fieldset disabled={saving} className="space-y-2"><legend className="mb-2 text-sm">{t("createDialog.phase")}</legend><div className="flex flex-wrap gap-2">{(["pre_class", "in_class", "after_class"] as const).map((phase) => <label key={phase} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"><input type="radio" name="quiz-phase" checked={draft?.phase === phase} onChange={() => { setGoal(""); setLevel(""); if (draft) change({ ...draft, phase, lessonIds: [] }); }} className="accent-primary" />{t(`phase.${phase}`)}</label>)}</div></fieldset>
              <fieldset className="space-y-3" disabled={saving}>
                <legend className="text-xs font-medium">{t("createDialog.lessons")}</legend>
                <div className="flex items-center justify-between gap-3">
                  <label className="sr-only" htmlFor="quiz-lesson-search">{g("search")}</label>
                  <Input id="quiz-lesson-search" value={lessonSearch} placeholder={g("search")} onChange={(event) => searchLessons(event.target.value)} />
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground" role="status">{t("createDialog.selected", { count: selectedCount, max: maxQuestions })}</span>
                </div>
                <div className="flex gap-2">
                  <select className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm" aria-label={g("allGoals")} value={goal} onChange={(event) => setGoal(event.target.value)}>
                    <option value="">{g("allGoals")}</option>
                    {["knowledge", "skill", "quality"].map((key) => <option key={key} value={key}>{g(key)}</option>)}
                  </select>
                  <select className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-sm" aria-label={g("allLevels")} value={level} onChange={(event) => setLevel(event.target.value)}>
                    <option value="">{g("allLevels")}</option>
                    {["easy", "medium", "applied"].map((key) => <option key={key} value={key}>{g(key)}</option>)}
                  </select>
                </div>
                {lessonsLoading ? <div role="status" className="py-8 text-center text-xs text-muted-foreground"><SpinnerLabel>{t("createDialog.loading")}</SpinnerLabel></div> : lessonsError ? (
                  <div role="alert" className="rounded-lg border border-destructive/25 p-3 text-xs">
                    <p>{t("createDialog.loadFailed")}</p><p className="mt-1 text-muted-foreground">{lessonsError}</p>
                    <Button type="button" variant="outline" size="sm" className="mt-2" onClick={reloadLessons}>{t("refresh")}</Button>
                  </div>
                ) : lessons.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{t("createDialog.noLessons")}</p> : (
                  <div className="space-y-2">
                    {lessons.map((lesson) => {
                      const selected = draft?.lessonIds.includes(lesson.id) ?? false;
                      const inputID = `quiz-lesson-${lesson.id}`;
                      return (
                        <div key={lesson.id} className={cn("rounded-lg border p-3 transition-colors", selected ? "border-primary/45 bg-primary/5" : "border-border/60")}>
                          <label htmlFor={inputID} className="flex cursor-pointer items-start gap-2.5 text-sm">
                            <input id={inputID} type="checkbox" checked={selected} disabled={saving || (!selected && selectedCount >= maxQuestions)} onChange={() => toggleLesson(lesson.id)} className="mt-0.5 accent-primary" />
                            <span className="min-w-0"><span className="block font-medium">{lesson.number} {lesson.title}</span><span className="mt-1 block text-xs text-muted-foreground">{lesson.chapter} · {g(lesson.goal)} · {g(lesson.difficulty)}</span><span className="mt-2 block text-sm leading-6">{lesson.prompt}</span></span>
                          </label>
                          {selected && <div className="mt-3 space-y-3 border-t border-border pt-3" lang="zh-CN"><QuizQuestionPreview question={lesson} />{lesson.followup && <details className="rounded-md bg-muted/50 p-3"><summary className="cursor-pointer text-sm font-medium">{t("pairedPreview")}</summary><div className="mt-3"><QuizQuestionPreview question={lesson.followup} /></div></details>}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            </div>
            <DialogFooter className="shrink-0 px-4 py-3">
              <Button type="button" variant="ghost" disabled={saving} onClick={close}>{t("createDialog.cancel")}</Button>
              <Button type="submit" disabled={!draft?.title.trim() || selectedCount === 0 || lessonsLoading || !!lessonsError || saving}>{saving ? <SpinnerLabel>{t("createDialog.saving")}</SpinnerLabel> : t("createDialog.save")}</Button>
            </DialogFooter>
          </form>
        </DialogHeightTransition>
      </DialogContent>
    </Dialog>
  );
}

function QuizReportDialog({ model }: { model: ClassroomActivitiesModel }) {
  const t = useTranslations("classrooms.activities");
  const locale = useLocale();
  const { report, loading, picked, close, pick } = model.reportDialog;
  const related = report ? relatedGoalPractice(report, model.list.quizzes) : [];
  const total = report?.quiz.questions.reduce((sum, q) => sum + Math.max(1, q.fields.length), 0) ?? 0;

  return (
    <Dialog open={report !== null || loading} onOpenChange={(open) => !open && close()}>
      <DialogContent aria-describedby={undefined} className="w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 sm:max-w-[760px]">
        <DialogHeightTransition contentClassName="max-h-[min(88vh,780px)]">
          <DialogHeader className="shrink-0 px-4 py-4">
            <DialogTitle>{t("reportDialog.title")}</DialogTitle>
          </DialogHeader>
          {loading || !report ? (
            <div className="flex h-40 items-center justify-center text-muted-foreground">
              <Spinner className="size-4" />
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-2">
              <p className="text-sm font-semibold">{report.quiz.title}</p>
              <div className="grid grid-cols-3 gap-2">
                <ReportStat label={t("reportDialog.submitted")} value={`${report.statistics.submissionCount}/${report.statistics.studentCount}`} />
                <ReportStat label={t("reportDialog.missing")} value={String(report.missing.length)} />
                <ReportStat
                  label={t("reportDialog.average")}
                  value={t("reportDialog.scoreUnit", { score: report.statistics.averageScore.toFixed(1), total })}
                />
              </div>

              {report.comparison && <QuizComparisonPanel comparison={report.comparison} />}
              {related.length > 0 && <section className="space-y-2">
                <h3 className="font-display text-xl">{t("goalComparison.related")}</h3>
                {related.map((quiz) => <button key={quiz.id} type="button" onClick={() => void model.actions.openReport(quiz)}
                  className="flex min-h-9 w-full flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-left text-sm hover:bg-muted">
                  <span className="break-words text-primary underline-offset-4 hover:underline">{quiz.title}</span>
                  <span>{formatDate(quiz.createdAt, locale)} · {t(`status.${quiz.status}`)} · {t("submissionCount", { count: quiz.submissionCount })}</span>
                </button>)}
              </section>}
              {report.goalComparison && <GoalComparisonPanel comparison={report.goalComparison} closed={report.quiz.status === "closed"} />}
              <div className="rounded-lg border border-border/50 p-3">
                <p className="text-sm font-medium text-foreground">{t("reportDialog.distribution")}</p>
                <div className="mt-2 space-y-3">
                  {report.statistics.questions.map((question, questionIndex) => (
                    <div key={question.id} className="space-y-1.5">
                      <p className="text-sm text-muted-foreground">{t("createDialog.question", { index: questionIndex + 1 })}{question.conceptTitle ? ` · ${question.conceptTitle}` : ""}</p>
                      <div className="text-sm" lang="zh-CN"><QuestionContent content={question.prompt} />{question.formula && <QuestionContent content={`$$\n${question.formula}\n$$`} />}</div>
                      <QuizNumericKey question={question} /><p className="text-sm font-medium text-primary">{question.options.length > 0 && `${t("answerKey", { answer: OPTION_LETTERS[question.answer] })} · `}{t("accuracy", { correct: question.correctCount, total: report.statistics.submissionCount })}</p>
                      <div className="space-y-1">
                        {question.options.map((option, optionIndex) => {
                          const count = question.optionCounts[optionIndex] ?? 0;
                          const max = Math.max(1, ...question.optionCounts);
                          const percent = Math.round((count / max) * 100);
                          const correct = optionIndex === question.answer;
                          return (
                            <div key={optionIndex} className="flex items-center gap-2">
                              <span className="w-4 shrink-0 text-xs font-medium text-muted-foreground">
                                {OPTION_LETTERS[optionIndex]}
                              </span>
                              <div className="min-w-0 flex-[2] text-xs" lang="zh-CN"><QuestionContent content={option} /></div>
                              <div className="h-4 min-w-10 flex-1 overflow-hidden rounded-sm bg-muted/60">
                                <div
                                  className={cn("h-full rounded-sm transition-[width]", correct ? "bg-primary" : "bg-muted-foreground/35")}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                                {count}
                              </span>
                              {correct ? (
                                <CheckCircle2 className="size-4 shrink-0 text-primary" strokeWidth={1.6} />
                              ) : (
                                <span className="size-4 shrink-0" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {question.explanation && <div className="rounded-md bg-muted/30 px-3 py-2 text-xs leading-5 text-muted-foreground" lang="zh-CN"><QuestionContent content={question.explanation} /></div>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-foreground">{t("reportDialog.random")}</p>
                  <Button type="button" size="sm" variant="outline" className="h-9" onClick={pick}>
                    <Shuffle className="size-3.5" strokeWidth={1.6} />
                    {picked ? t("reportDialog.pickAgain") : t("reportDialog.random")}
                  </Button>
                </div>
                {picked ? (
                  <p className="mt-2 text-sm font-medium text-foreground">
                    {t("reportDialog.picked", { name: studentName(picked, t("reportDialog.anonymous")) })}
                  </p>
                ) : null}
              </div>

              <div className="rounded-lg border border-border/50 p-3">
                <p className="text-sm font-medium text-foreground">{t("reportDialog.missingTitle")}</p>
                {report.missing.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {report.missing.map((student) => (
                      <Badge key={student.id} variant="outline" className="rounded-md text-xs font-normal">
                        {studentName(student, t("reportDialog.anonymous"))}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">{t("reportDialog.missingEmpty")}</p>
                )}
              </div>

              <div className="rounded-lg border border-border/50 p-3">
                <p className="text-sm font-medium text-foreground">{t("reportDialog.submissionsTitle")}</p>
                {report.submissions.length > 0 ? (
                  <div className="mt-2 space-y-1">
                    {report.submissions.map((submission) => (
                      <div key={submission.studentId} className="flex items-center gap-2 rounded-md px-1 py-1 text-xs">
                        <span className="min-w-0 flex-1 truncate text-foreground">{submission.studentName || submission.username}</span>
                        <Badge variant="secondary" className="rounded-md font-mono text-xs font-normal tabular-nums">
                          {t("reportDialog.scoreUnit", { score: submission.score, total })}
                        </Badge>
                        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                          {formatDateTime(submission.submittedAt, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">{t("reportDialog.noSubmissions")}</p>
                )}
              </div>
            </div>
          )}
          <DialogFooter className="shrink-0 flex-wrap px-4 py-3">
            {report && <Button type="button" variant="outline" disabled={loading} onClick={() => void model.actions.openReport(report.quiz)}>{t("refresh")}</Button>}
            {report?.quiz.status === "draft" && <Button type="button" disabled={!!model.actions.busyQuizID} onClick={() => { void model.actions.runQuizAction(report.quiz, "open"); close(); }}>{t("open")}</Button>}
            {report && !report.quiz.sourceQuizId && report.quiz.phase !== "after_class" && report.quiz.status === "closed" && !report.comparison && <Button type="button" disabled={!!model.actions.busyQuizID} onClick={() => void model.actions.createFollowup(report.quiz)}>{t("createFollowup")}</Button>}
            <Button type="button" variant="ghost" onClick={close}>
              {t("reportDialog.close")}
            </Button>
          </DialogFooter>
        </DialogHeightTransition>
      </DialogContent>
    </Dialog>
  );
}

type PreviewQuestion = Pick<ClassroomQuizQuestionDTO, "prompt" | "formula" | "fields" | "options" | "answer" | "explanation">;

function QuizNumericKey({ question }: { question: Pick<PreviewQuestion, "fields"> }) {
  return question.fields.length > 0 && <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{question.fields.map((field) => <div key={field.id}><dt className="text-muted-foreground">{field.label}{field.unit && ` (${field.unit})`}</dt><dd className="font-mono">{field.expected}</dd></div>)}</dl>;
}

function QuizQuestionPreview({ question }: { question: PreviewQuestion }) {
  const t = useTranslations("classrooms.activities");
  return <div className="space-y-3 text-sm"><QuestionContent content={question.prompt} />{question.formula && <QuestionContent content={`$$\n${question.formula}\n$$`} />}<ol className="space-y-2">{question.options.map((option, index) => <li key={option} className="flex gap-2"><span className="font-mono">{OPTION_LETTERS[index]}.</span><QuestionContent content={option} /></li>)}</ol>{question.options.length > 0 && <p className="font-medium text-primary">{t("answerKey", { answer: OPTION_LETTERS[question.answer] })}</p>}<QuizNumericKey question={question} /><QuestionContent content={question.explanation} /></div>;
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l-2 border-border px-3 py-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-medium tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function studentName(student: ClassroomStudentDTO, fallback: string): string {
  return student.displayName.trim() || student.username.trim() || fallback;
}

function formatDate(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit" }).format(date);
}

function formatDateTime(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
