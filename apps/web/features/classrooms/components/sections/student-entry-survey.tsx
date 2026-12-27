"use client";

import type { EntrySurveyAnswer, EntrySurveyQuestion } from "@deeix/api-contract";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { StudentSurveyModel } from "@/features/classrooms/hooks/use-classroom-entry-survey";
import { toggleSurveyChoice } from "@/features/classrooms/model/entry-survey";
import { cn } from "@/lib/utils";
import { SurveyPrompt, SurveyReply, SurveyText } from "../shared/survey-question";

export function StudentEntrySurvey({ model }: { model: StudentSurveyModel }) {
  const t = useTranslations("classrooms.survey");
  const { survey, page, answers, expanded, setExpanded, submitting } = model;
  const [missing, setMissing] = useState("");
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    if (expanded && survey) top.current?.scrollIntoView({ block: "start" });
  }, [expanded, survey, page]);

  if (model.error) return <p role="alert" className="mb-4 text-sm text-destructive">{t("loadError")} {model.error}</p>;
  if (!survey) return null;
  const { form, submission, status } = survey;
  const closed = status === "closed" && !submission;
  const section = form.sections[page];
  const questions = form.sections.flatMap((item) => item.questions);
  const required = questions.filter((q) => !q.optional);
  const isMissing = (q: EntrySurveyQuestion) => !q.optional && !answers[q.id]?.choices?.length && !answers[q.id]?.text?.trim();
  const remaining = required.filter(isMissing);
  const last = page === form.sections.length - 1;

  function advance() {
    const first = (last ? remaining : section.questions.filter(isMissing))[0];
    if (first) {
      setMissing(first.id);
      const target = form.sections.findIndex((item) => item.questions.includes(first));
      if (target !== page) model.goTo(target);
      else document.getElementById(`survey-${first.id}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setMissing("");
    if (last) void model.submit();
    else model.goTo(page + 1);
  }

  return (
    <article id="entry-survey" ref={top} className="mb-5 scroll-mt-4 rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-center gap-3 px-4 py-4 md:px-6">
        <h2 className="w-full font-display text-xl font-normal sm:w-auto">{form.title}</h2>
        <Badge variant="secondary" className="mr-auto">{submission ? t("submitted") : closed ? t("closed") : t("ungraded")}</Badge>
        {!closed && (
          <Button variant={expanded || submission ? "outline" : "default"} disabled={submitting} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? t("collapse") : submission ? t("viewMine") : Object.keys(answers).length ? t("resume") : t("start")}
          </Button>
        )}
      </header>
      {expanded && submission && (
        <div className="divide-y divide-border border-t px-4 md:px-6">
          {questions.map((q, i) => (
            <div key={q.id} className="py-5">
              <SurveyPrompt question={q} number={i + 1} />
              <div className="mt-3 border-l-2 border-primary pl-4"><SurveyReply question={q} answer={submission.answers[q.id]} /></div>
            </div>
          ))}
        </div>
      )}
      {expanded && !submission && !closed && (
        <div className="border-t px-4 py-5 md:px-6">
          {page === 0 && <p className="mb-5 leading-7">{form.intro}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-xl font-normal">
              <span className="mr-3 font-mono text-sm text-primary">{page + 1} / {form.sections.length}</span>{section.title}
            </h3>
            <span className="text-sm">{t("progress", { count: required.length - remaining.length, total: required.length })}</span>
          </div>
          <div className="mt-3 flex gap-1" aria-hidden>
            {form.sections.map((part, i) => <span key={part.title} className={cn("h-1 flex-1 rounded-md", i <= page ? "bg-primary" : "bg-muted")} />)}
          </div>
          {section.intro && <p className="mt-4 leading-7">{section.intro}</p>}
          <div className="divide-y divide-border">
            {section.questions.map((q) => (
              <fieldset key={q.id} id={`survey-${q.id}`} disabled={submitting} className="min-w-0 pb-5">
                <legend className="w-full pt-6 pb-3"><SurveyPrompt question={q} number={questions.indexOf(q) + 1} /></legend>
                <AnswerField question={q} answer={answers[q.id]} onChange={(answer) => model.edit(q.id, answer)} />
                {missing === q.id && isMissing(q) && <p className="mt-2 text-sm text-destructive" role="alert">{t("required")}</p>}
              </fieldset>
            ))}
          </div>
          {last && <p className="mb-4 border-l-2 border-primary pl-3 text-sm leading-6">{t("confirm")}</p>}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <span role="status" className="text-sm text-muted-foreground">{model.draftStatus && t(model.draftStatus)}</span>
            <div className="ml-auto flex gap-2">
              {page > 0 && <Button variant="outline" disabled={submitting} onClick={() => { setMissing(""); model.goTo(page - 1); }}>
                <ChevronLeft aria-hidden className="size-4" strokeWidth={1.5} />{t("previous")}
              </Button>}
              <Button disabled={submitting} onClick={advance}>
                {last ? t("submit") : t("next")}{!last && <ChevronRight aria-hidden className="size-4" strokeWidth={1.5} />}
              </Button>
            </div>
          </footer>
        </div>
      )}
    </article>
  );
}

function AnswerField({ question: q, answer, onChange }: {
  question: EntrySurveyQuestion;
  answer?: EntrySurveyAnswer;
  onChange: (answer: EntrySurveyAnswer) => void;
}) {
  if (q.kind === "text") {
    return <Textarea aria-label={q.prompt} maxLength={q.maxLength} value={answer?.text ?? ""} onChange={(e) => onChange({ text: e.target.value })} />;
  }
  const selected = answer?.choices ?? [];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {q.options.map((option, i) => {
        const checked = selected.includes(i);
        const disabled = q.kind === "multiple" && !checked && i !== q.exclusiveIndex && !selected.includes(q.exclusiveIndex ?? -1) && selected.length >= q.maxChoices;
        return (
          <label key={option} className={cn("flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-sm leading-6",
            checked ? "border-primary bg-accent shadow-[inset_2px_0_0_var(--primary)]" : "border-border hover:bg-muted/60",
            disabled && "cursor-default text-muted-foreground")}>
            <input type={q.kind === "single" ? "radio" : "checkbox"} name={q.id} className="size-4 shrink-0 accent-primary"
              checked={checked} disabled={disabled} onChange={() => onChange({ choices: toggleSurveyChoice(q, selected, i) })} />
            <SurveyText text={option} />
          </label>
        );
      })}
    </div>
  );
}
