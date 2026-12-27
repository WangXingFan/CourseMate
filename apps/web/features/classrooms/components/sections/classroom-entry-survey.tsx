"use client";

import type { EntrySurveyForm, EntrySurveyReportResponse, EntrySurveySubmission } from "@deeix/api-contract";
import { RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClassroomEntrySurveyReport } from "@/features/classrooms/hooks/use-classroom-entry-survey";
import { surveyCounts, surveyOutcome } from "@/features/classrooms/model/entry-survey";
import { SurveyPrompt, SurveyReply, SurveyText } from "../shared/survey-question";
import { SurveyOutcomes } from "./survey-outcomes";

export function ClassroomEntrySurvey({ accessToken, classroomID }: { accessToken: string; classroomID: string }) {
  const t = useTranslations("classrooms.survey");
  const { report, error, refresh, busy, toggle } = useClassroomEntrySurveyReport(accessToken, classroomID);
  const submitted = report?.students.flatMap((row) => row.submission ? [row.submission] : []) ?? [];
  const total = report?.students.length ?? 0;
  return (
    <section className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center gap-3 border-b pb-5">
          <h2 className="w-full font-display text-2xl font-normal sm:w-auto">{report?.form.title ?? t("title")}</h2>
          {report && <Badge className="mr-auto" variant="secondary">{t(report.status)}</Badge>}
          <div className="flex items-center gap-2">
            <Button variant="ghost" disabled={busy} onClick={refresh}>
              {busy ? <Spinner className="size-4" /> : <RefreshCw aria-hidden className="size-4" strokeWidth={1.5} />}{t("refresh")}
            </Button>
            {report && <Button variant={report.status === "open" ? "outline" : "default"} disabled={busy} onClick={toggle}>
              {t(report.status === "draft" ? "publish" : report.status === "open" ? "close" : "reopen")}
            </Button>}
          </div>
        </header>
        {error && <p className="my-4 text-sm text-destructive" role="alert">{error}</p>}
        {report && (report.status === "draft" ? (
          <div className="mt-5">
            <p className="mb-5 leading-7">{report.form.intro}</p>
            <SurveyQuestions form={report.form} />
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-3 gap-3 py-6">
              {(["received", "pending", "rate"] as const).map((key) => (
                <div key={key} className="border-l-2 border-primary pl-3">
                  <dt className="text-sm text-muted-foreground">{t(key)}</dt>
                  <dd className="mt-1 font-mono text-xl">{key === "received" ? submitted.length : key === "pending" ? total - submitted.length : total ? `${Math.round(submitted.length / total * 100)}%` : "—"}</dd>
                </div>
              ))}
            </dl>
            <Tabs defaultValue="statistics">
              <TabsList>
                <TabsTrigger value="statistics">{t("statistics")}</TabsTrigger>
                <TabsTrigger value="students">{t("individual")}</TabsTrigger>
                <TabsTrigger value="outcomes">{t("outcomes")}</TabsTrigger>
              </TabsList>
              <TabsContent value="statistics">
                <Diagnostics report={report} submissions={submitted} />
                <h3 className="mb-3 font-display text-xl font-normal">{t("distribution")}</h3>
                <SurveyQuestions form={report.form} submissions={submitted} />
              </TabsContent>
              <TabsContent value="students"><SurveyRoster report={report} /></TabsContent>
              <TabsContent value="outcomes"><SurveyOutcomes key={classroomID} token={accessToken} classID={classroomID} survey={report} /></TabsContent>
            </Tabs>
          </>
        ))}
      </div>
    </section>
  );
}

function Diagnostics({ report, submissions }: { report: EntrySurveyReportResponse; submissions: EntrySurveySubmission[] }) {
  const t = useTranslations("classrooms.survey");
  const questions = report.form.sections.flatMap((section) => section.questions);
  return (
    <section className="my-6">
      <h3 className="mb-3 font-display text-xl font-normal">{t("diagnostics")}</h3>
      <div className="divide-y rounded-lg border bg-card px-4">
        {report.diagnostics.map((d) => {
          const outcomes = submissions.map((item) => surveyOutcome(d, item.answers));
          const question = questions.find((q) => q.id === d.questionId);
          return (
            <details key={d.questionId} className="py-4">
              <summary className="cursor-pointer">
                <span className="font-medium">{d.topic}</span>
                <span className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm sm:float-right sm:mt-0">
                  {(["correct", "incorrect", "unsure"] as const).map((key) => (
                    <span key={key}>{t(key)} <span className="font-mono text-base text-primary">{outcomes.filter((value) => value === key).length}</span></span>
                  ))}
                </span>
              </summary>
              <div className="mt-4 space-y-3 border-l-2 border-primary pl-4">
                {question && <SurveyText text={question.prompt} />}
                <SurveyText text={d.explanation} />
                <p className="leading-7">{d.teachingTip}</p>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function SurveyQuestions({ form, submissions }: { form: EntrySurveyForm; submissions?: EntrySurveySubmission[] }) {
  const t = useTranslations("classrooms.survey");
  const questions = form.sections.flatMap((section) => section.questions);
  return (
    <div className="divide-y border-y">
      {form.sections.map((section, i) => (
        <details key={section.title} open={i === 0} className="py-4">
          <summary className="cursor-pointer font-display text-lg font-normal">{section.title}</summary>
          {section.intro && <p className="mt-4 leading-7">{section.intro}</p>}
          {section.questions.map((q) => {
            const counts = surveyCounts(q, submissions ?? []);
            return (
              <div key={q.id} className="my-5">
                <SurveyPrompt question={q} number={questions.indexOf(q) + 1} />
                {q.kind === "text" && submissions && (
                  <p className="ml-7 mt-2 text-sm">{t("textCount", { count: submissions.filter((s) => s.answers[q.id]?.text?.trim()).length })}</p>
                )}
                <ul className="mt-3 ml-7 space-y-2">
                  {q.options.map((option, index) => (
                    <li key={option} className="relative flex items-center justify-between gap-3 px-2 py-1.5 text-sm">
                      {!!submissions?.length && <span aria-hidden className="absolute inset-y-0 left-0 rounded-md bg-primary/10" style={{ width: `${100 * counts[index] / submissions.length}%` }} />}
                      <div className="relative"><SurveyText text={option} /></div>
                      {submissions && <span className="relative font-mono">{counts[index]}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </details>
      ))}
    </div>
  );
}

function SurveyRoster({ report }: { report: EntrySurveyReportResponse }) {
  const t = useTranslations("classrooms.survey");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const rows = report.students.filter(({ student, submission }) =>
    (!pendingOnly || !submission) && `${student.displayName} ${student.username}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <section className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Input type="search" className="w-full sm:max-w-xs" aria-label={t("search")} placeholder={t("search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />{t("pendingOnly")}
        </label>
      </div>
      {!rows.length && <p className="py-6 text-center text-sm">{t("noMatches")}</p>}
      <ul className="divide-y border-y">
        {rows.map(({ student, submission }) => (
          <li key={student.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0 wrap-anywhere">
              <span className="mr-3 font-display text-lg font-normal">{student.displayName}</span>
              <span className="font-mono text-sm text-muted-foreground">{student.username}</span>
            </div>
            {submission ? (
              <Dialog>
                <DialogTrigger asChild><Button variant="outline">{t("view")}</Button></DialogTrigger>
                <DialogContent aria-describedby={undefined} className="sm:max-w-3xl">
                  <DialogHeader className="flex-row items-center justify-between gap-3">
                    <DialogTitle className="wrap-anywhere">{student.displayName} · {student.username}</DialogTitle>
                    <DialogClose asChild><Button variant="outline">{t("back")}</Button></DialogClose>
                  </DialogHeader>
                  <p className="text-sm text-muted-foreground">{t("submittedAt", { time: new Date(submission.submittedAt).toLocaleString(locale) })}</p>
                  <SurveyProfile report={report} submission={submission} />
                </DialogContent>
              </Dialog>
            ) : <span className="text-sm text-muted-foreground">{t("pending")}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SurveyProfile({ report, submission }: { report: EntrySurveyReportResponse; submission: EntrySurveySubmission }) {
  const t = useTranslations("classrooms.survey");
  const questions = report.form.sections.flatMap((section) => section.questions);
  const comment = questions.find((q) => q.id === "comment");
  const { answers } = submission;
  return (
    <div className="min-w-0 divide-y">
      {report.dimensions.map((dimension) => (
        <section key={dimension.title} className="space-y-4 py-5">
          <h3 className="font-display text-xl font-normal text-primary">{dimension.title}</h3>
          {dimension.questionIds.map((id) => {
            const q = questions.find((item) => item.id === id);
            if (!q) return null;
            const diagnostic = report.diagnostics.find((item) => item.questionId === id);
            const self = questions.find((item) => item.id === diagnostic?.selfAssessmentId);
            return (
              <div key={id}>
                <SurveyPrompt question={q} number={questions.indexOf(q) + 1} />
                <div className="mt-2 ml-7 space-y-2 border-l-2 border-primary pl-3">
                  <SurveyReply question={q} answer={answers[id]} />
                  {diagnostic && self && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant="secondary">{t(surveyOutcome(diagnostic, answers))}</Badge>
                      <span>{t("self")}</span><SurveyReply question={self} answer={answers[self.id]} />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ))}
      {comment && <section className="space-y-3 py-5">
        <h3 className="font-display text-xl font-normal text-primary">{t("comment")}</h3>
        <SurveyReply question={comment} answer={answers[comment.id]} />
      </section>}
    </div>
  );
}
