"use client";

import type { LabOralReviewRequest, LabOralReviewResponse, LabStudentGradeResponse } from "@deeix/api-contract";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLearningLabOralReview } from "@/features/learning/hooks/use-learning-lab-oral-review";

type Outcome = LabOralReviewRequest["outcome"];
const outcomes: Outcome[] = ["passed", "partial", "failed"];

export function TeacherOralReview({ accessToken, assignmentID, student, onRecorded }: {
  accessToken: string;
  assignmentID: string;
  student: LabStudentGradeResponse;
  onRecorded: (studentID: string, attemptID: string, review: LabOralReviewResponse) => void;
}) {
  const t = useTranslations("learning.oralReview");
  const lab = useTranslations("learning.assessment");
  const locale = useLocale();
  const model = useLearningLabOralReview(accessToken, assignmentID, student.id);
  const [attemptID, setAttemptID] = useState("");
  const [index, setIndex] = useState(0);
  const [outcome, setOutcome] = useState<Outcome>();
  const [saved, setSaved] = useState(false);
  const sources = student.grade.tasks.flatMap((task) => task.attempts.flatMap((attempt) => {
    if (!attempt.submittedAt || !attempt.result || attempt.reset || attempt.disqualified) return [];
    const number = task.attempts.filter((item) => item.cycle === attempt.cycle).findIndex((item) => item.id === attempt.id) + 1;
    const round = lab("attemptCycle", { cycle: attempt.cycle + 1, attempt: number });
    return [{ task, attempt, label: `${task.id} · ${round} · ${task.title}` }];
  }));
  const history = sources.flatMap(({ attempt, label }) => (attempt.oralReviews ?? []).map((review) => ({ review, label })))
    .sort((a, b) => Date.parse(b.review.at) - Date.parse(a.review.at));
  const source = sources.find((item) => item.attempt.id === attemptID);
  const bank = model.questions?.attempts[attemptID] ?? [];
  const question = bank[index];
  const field = source?.attempt.paper.fields.find((item) => item.id === question?.fieldId);
  const answer = field ? source?.attempt.answers[field.id] : undefined;
  const original = field?.options.find((option) => option.id === answer)?.label ?? answer;

  function choose(id: string, nextIndex: number) {
    setAttemptID(id);
    setIndex(nextIndex);
    setOutcome(undefined);
    setSaved(false);
  }
  async function start() {
    const questions = await model.load();
    if (!questions) return;
    const available = sources.filter(({ attempt }) => questions.attempts[attempt.id]?.length);
    const selected = available[Math.floor(Math.random() * available.length)];
    if (selected) choose(selected.attempt.id, Math.floor(Math.random() * questions.attempts[selected.attempt.id].length));
  }
  async function record() {
    if (!source || !question || !outcome) return;
    const review = await model.save({ taskId: source.task.id, attemptId: attemptID, kind: question.kind, outcome });
    if (review) {
      onRecorded(student.id, attemptID, review);
      setSaved(true);
    }
  }
  if (!sources.length) return null;
  return <section aria-label={t("title")} className="mt-5 min-w-0 space-y-4 border-y border-border py-5" data-oral-review>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h4 className="font-display text-xl font-normal">{t("title")}</h4>
      {source
        ? <Button variant="outline" disabled={model.pending} onClick={() => choose("", 0)}>{t("close")}</Button>
        : <Button disabled={model.pending} onClick={() => void start()}>{model.pending ? t("loading") : t("start")}</Button>}
    </div>
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    {model.questions && !Object.keys(model.questions.attempts).length && <p className="text-sm">{t("none")}</p>}
    {source && question && <div className="min-w-0 space-y-5">
      <label className="flex min-w-0 flex-wrap items-center gap-3 text-sm">
        {t("source")}
        <select disabled={model.pending} value={attemptID} onChange={(event) => choose(event.target.value, index)}
          className="h-9 min-w-0 max-w-full rounded-md border border-input bg-background px-3 text-sm">
          {sources.map(({ attempt, label }) => <option key={attempt.id} value={attempt.id} disabled={!model.questions?.attempts[attempt.id]?.length}>{label}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {bank.map((item, i) => <Button key={item.kind} variant={i === index ? "secondary" : "ghost"} aria-pressed={i === index}
            disabled={model.pending} onClick={() => { if (i !== index) choose(attemptID, i); }}>{t(item.kind)}</Button>)}
        </div>
        <Button variant="outline" disabled={model.pending} onClick={() => choose(attemptID, (index + 1) % bank.length)}>
          <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.6} />{t("next")}
        </Button>
      </div>
      <div key={`${attemptID}:${question.kind}`} className="space-y-4">
        <p aria-live="polite" className="border-l-2 border-primary pl-4 font-display text-lg leading-8">{question.prompt}</p>
        <details className="space-y-3 text-sm leading-6">
          <summary className="cursor-pointer font-medium text-primary">{t("reference")}</summary>
          {field && <p>{t("original", { field: field.label, answer: original ? `${original} ${field.unit}`.trim() : t("blank") })}</p>}
          <p>{question.reference}</p>
          <p className="border-l-2 border-border pl-3">{t("criteria", { criteria: question.criteria })}</p>
        </details>
      </div>
      {saved && outcome ? <p role="status" className="text-sm font-medium text-primary">{t("saved", { outcome: t(outcome) })}</p> :
        <div className="flex flex-wrap items-end justify-between gap-4">
          <fieldset className="min-w-0 space-y-3" disabled={model.pending}>
            <legend className="text-sm font-medium">{t("result")}</legend>
            <div className="flex flex-wrap gap-4">{outcomes.map((item) =>
              <label key={item} className="flex items-center gap-2 text-sm">
                <input type="radio" name="oral-review-outcome" className="size-4 accent-primary" checked={outcome === item} onChange={() => setOutcome(item)} />
                {t(item)}
              </label>)}</div>
          </fieldset>
          <Button disabled={model.pending || !outcome} onClick={() => void record()}>{t("save")}</Button>
        </div>}
    </div>}
    {history.length > 0 && <details className="space-y-3 text-sm">
      <summary className="cursor-pointer">{t("history", { count: history.length })} · {t(history[0].review.outcome)}</summary>
      <ol className="divide-y divide-border">{history.map(({ review, label }) =>
        <li key={review.at} className="space-y-2 py-3 leading-6">
          <div className="flex flex-wrap justify-between gap-2"><strong>{t(review.outcome)} · {t(review.question.kind)}</strong>
            <time dateTime={review.at}>{new Date(review.at).toLocaleString(locale)}</time></div>
          <p>{label}</p>
          <p>{review.question.prompt}</p>
          <details><summary className="cursor-pointer text-primary">{t("answer")}</summary>
            <p>{review.question.reference}</p><p>{review.question.criteria}</p>
          </details>
        </li>)}</ol>
    </details>}
  </section>;
}
