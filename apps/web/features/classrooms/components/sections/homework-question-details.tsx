"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { HomeworkQuestionAnalysis } from "@/features/classrooms/model/homework-analysis";
import { cn } from "@/lib/utils";
import { QuestionContent } from "@/shared/components/question-content";

const letter = (index: number) => String.fromCharCode(65 + index);

export function HomeworkQuestionDetails({ item, onView }: { item: HomeworkQuestionAnalysis; onView: (id: string) => void }) {
  const t = useTranslations("classrooms.homework");
  const a = useTranslations("classrooms.homework.analysis");
  const { question, number, groups, count, accuracy, average } = item;
  const [group, setGroup] = useState<keyof typeof groups>(
    groups.incorrect.length ? "incorrect" : groups.unanswered.length ? "unanswered" : "correct",
  );
  const accepted = question.accepted;
  const answerKey = question.kind === "blank"
    ? accepted?.map((values) => values[0]).join("；")
    : accepted?.[0]?.[0] != null ? letter(Number(accepted[0][0])) : "";
  const percent = (value: number) => count ? `${Number((value / count * 100).toFixed(1))}%` : "—";

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Badge variant="outline">{t(`kind.${question.kind}`)}</Badge>
        <span>{a("rate")} <strong className="font-mono text-base font-medium text-primary">{accuracy == null ? "—" : percent(groups.correct.length)}</strong></span>
        <span>{a("meanPoints")} <span className="font-mono text-base">{average?.toFixed(1) ?? "—"} / {question.points ?? "—"}</span></span>
      </div>
      <div className="min-w-0 space-y-4 wrap-anywhere [&_img]:max-h-64 [&_img]:w-auto [&_img]:rounded-lg [&_img]:bg-pure [&_img]:p-2">
        <QuestionContent content={question.prompt} className="font-display text-lg font-normal leading-8" />
        {item.options.length > 0 && (
          <ol className="space-y-2">
            {item.options.map((votes, i) => {
              const correct = accepted?.[0]?.includes(String(i));
              return (
                <li key={letter(i)} className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-md border px-3 py-2.5">
                  <span aria-hidden className={cn("absolute inset-y-0 left-0", correct ? "bg-chart-2/15" : "bg-primary/5")} style={{ width: count ? percent(votes) : 0 }} />
                  <div className="relative flex min-w-0 flex-1 items-start gap-2 sm:gap-3">
                    <span className={cn("shrink-0 font-mono leading-7", correct && "font-semibold text-primary")}>{letter(i)}.</span>
                    <div className="min-w-0">
                      <QuestionContent content={question.kind === "true_false" ? t(i === 0 ? "true" : "false") : question.options[i]} />
                    </div>
                  </div>
                  <span className="relative flex shrink-0 gap-2 font-mono text-sm">
                    <span>{a("people", { count: votes })}</span><span className="w-12 text-right sm:w-16">{percent(votes)}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {item.blanks.length > 0 && (
          <div className="divide-y border-y text-sm">
            {item.blanks.map((blank, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="font-medium">{t("blank", { number: i + 1 })}</span>
                <span className="font-mono text-primary">{a("rate")} {percent(blank.correct)}</span>
                <span>{a("correct")} {blank.correct}</span>
                <span>{a("incorrect")} {count - blank.correct - blank.unanswered}</span>
                <span>{a("unanswered")} {blank.unanswered}</span>
              </div>
            ))}
          </div>
        )}
        {answerKey && <div className="flex flex-wrap items-baseline gap-2 border-l-2 border-primary pl-3">
          <span className="font-medium">{t("answerKey")}</span><QuestionContent content={answerKey} />
        </div>}
        {question.explanation && <details>
          <summary className="cursor-pointer text-sm font-medium text-primary">{a("explanation")}</summary>
          <QuestionContent content={question.explanation} className="mt-2" />
        </details>}
      </div>
      {!count ? <p className="text-sm text-muted-foreground">{a("noResults")}</p> : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={a("roster")}>
            {(["incorrect", "unanswered", "correct"] as const).map((key) => (
              <Button key={key} size="sm" variant={group === key ? "secondary" : "outline"} aria-pressed={group === key}
                className={cn(group === key && "bg-accent text-primary shadow-[inset_2px_0_0_var(--primary)]")}
                disabled={!groups[key].length} onClick={() => setGroup(key)}>
                {a(key)} <span className="font-mono">{groups[key].length}</span>
              </Button>
            ))}
          </div>
          <ul className="divide-y border-y" aria-label={a(group)}>
            {groups[group].map((submission) => {
              const answers = submission.answers[number - 1];
              const result = submission.results.find((row) => row.questionId === question.id);
              return (
                <li key={submission.studentId} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                  <div className="col-span-3 min-w-0 wrap-anywhere sm:col-span-1">
                    <span className="mr-3 font-display text-lg font-normal">{submission.studentName}</span>
                    <span className="font-mono text-muted-foreground">{submission.username}</span>
                  </div>
                  <span className="min-w-0 wrap-anywhere">
                    {group === "unanswered" ? "—" : question.kind === "blank"
                      ? answers.map((entry) => entry.trim() || "—").join("；")
                      : letter(Number(answers[0]))}
                  </span>
                  <span className="font-mono">{result?.score ?? "—"}/{question.points ?? "—"}</span>
                  <Button size="sm" variant="ghost" onClick={() => onView(submission.studentId)}>
                    {t("viewAnswers")}<ArrowRight aria-hidden className="size-4" strokeWidth={1.5} />
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
