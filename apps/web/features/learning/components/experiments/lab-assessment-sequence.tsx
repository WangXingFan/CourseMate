"use client";

import type { LabQuestionRequest } from "@deeix/api-contract";
import { useEffect, useRef, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { LabAssessmentForm } from "@/features/learning/components/experiments/lab-assessment-paper";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { createSecureUUID } from "@/shared/lib/secure-id";
import type { LabAssessmentResponse, LabQuestionResponse } from "@/shared/api/lab-assessments";

export function LabAssessmentSequence({ assignmentID, taskID, attemptID, questionIndex, questionTotal, answers, accountID, disabled, pending, loadQuestion, answerQuestion, submitAttempt }: {
  assignmentID: string;
  taskID: string;
  attemptID: string;
  questionIndex: number;
  questionTotal: number;
  answers: Record<string, string>;
  accountID: number;
  disabled: boolean;
  pending: boolean;
  loadQuestion: (task: string, attempt: string, index: number) => Promise<LabQuestionResponse>;
  answerQuestion: (task: string, attempt: string, body: LabQuestionRequest) => Promise<LabAssessmentResponse | undefined>;
  submitAttempt: (task: string, attempt: string, answers: Record<string, string>, requestID: string, confirmBlank: boolean) => Promise<void>;
}) {
  const t = useTranslations("learning.assessment");
  const resolveError = useLocalizedErrorMessage();
  const [activeIndex, setActiveIndex] = useState(questionIndex);
  const [question, setQuestion] = useState<LabQuestionResponse>();
  const [loadError, setLoadError] = useState("");
  const [confirmBlank, setConfirmBlank] = useState(false);
  const [loadRevision, setLoadRevision] = useState(0);
  const [requestID] = useState(createSecureUUID);
  const loadQuestionRef = useRef(loadQuestion);
  const input = useRef({ count: 0, first: 0, last: 0, untrusted: false });
  loadQuestionRef.current = loadQuestion;
  const draftKey = `lab:${accountID}:${assignmentID}:${attemptID}`;

  useEffect(() => {
    if (activeIndex >= questionTotal) return;
    let current = true;
    setQuestion(undefined);
    setLoadError("");
    void loadQuestionRef.current(taskID, attemptID, activeIndex).then((next) => {
      if (current) {
        input.current = { count: 0, first: 0, last: 0, untrusted: false };
        setQuestion(next);
      }
    }).catch((cause: unknown) => {
      if (current) setLoadError(resolveError(cause));
    });
    return () => { current = false; };
  }, [activeIndex, attemptID, loadRevision, questionTotal, resolveError, taskID]);

  const submit = () => {
    if (Object.values(answers).some((answer) => !answer.trim())) setConfirmBlank(true);
    else void submitAttempt(taskID, attemptID, {}, requestID, false);
  };
  const saveAnswer = async (values: Record<string, string>) => {
    const field = question?.paper.fields[0];
    if (!field) return;
    const { count, first, last, untrusted } = input.current;
    const next = await answerQuestion(taskID, attemptID, {
      index: activeIndex, answer: values[field.id] ?? "",
      interaction: question.answered ? undefined : {
        inputCount: count, inputSpanMs: Math.round(last - first),
        saveDelayMs: count ? Math.round(performance.now() - last) : 0,
        webDriver: navigator.webdriver === true, untrusted,
      },
    });
    if (next) setActiveIndex(activeIndex + 1);
  };

  return <div className="space-y-5" data-lab-assessment-sequence>
    <p role="status" className="font-mono text-sm">{t("savedProgress", { count: questionIndex, total: questionTotal })}</p>
    <ol aria-label={t("questionNavigation")} className="divide-y divide-border border-y border-border">
      {Array.from({ length: questionTotal }, (_, index) => {
        const unlocked = index <= questionIndex;
        const selected = activeIndex === index;
        const currentQuestion = question?.index === index ? question : undefined;
        const panelID = `assessment-question-${attemptID}-${index}`;
        return <li key={index} className={selected ? "py-5" : ""}>
          {unlocked ? <button type="button" aria-expanded={selected} aria-controls={selected ? panelID : undefined} disabled={pending} onClick={() => setActiveIndex(index)} className="flex w-full items-center justify-between gap-3 py-4 text-left text-sm disabled:opacity-50">
            <span className="font-mono">{t("questionNumber", { count: index + 1 })}</span>
            <span>{t(index < questionIndex ? "answered" : "answering")}</span>
          </button> : <div className="flex items-center justify-between gap-3 bg-muted/50 px-4 py-5 text-sm text-muted-foreground">
            <span className="font-mono">{t("questionNumber", { count: index + 1 })}</span>
            <span className="flex items-center gap-2"><LockKeyhole aria-hidden="true" className="size-4" strokeWidth={1.6} />{t("locked")}</span>
          </div>}
          {selected && <div id={panelID} className="space-y-4 pb-2"
            onInputCapture={(event) => {
              if (!(event.target instanceof HTMLElement) || event.target.id !== `${draftKey}:${index}:${currentQuestion?.paper.fields[0]?.id}`) return;
              const sample = input.current;
              sample.last = performance.now();
              if (!sample.count) sample.first = sample.last;
              sample.count++;
              if (!event.isTrusted) sample.untrusted = true;
            }}
            onClickCapture={(event) => {
              if (!event.isTrusted && event.target instanceof Element && event.target.closest('button[type="submit"]')) input.current.untrusted = true;
            }}>
            {loadError ? <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">{loadError}</p>
              <Button type="button" variant="outline" onClick={() => setLoadRevision((revision) => revision + 1)}>{t("reloadQuestion")}</Button>
            </div> : currentQuestion ? <LabAssessmentForm
              key={`${attemptID}:${index}`}
              paper={currentQuestion.paper}
              initial={currentQuestion.answered ? { [currentQuestion.paper.fields[0].id]: currentQuestion.answer } : {}}
              draftKey={`${draftKey}:${index}`}
              legacyDraftKey={draftKey}
              pending={pending}
              disabled={disabled}
              confirmBlankSubmission={false}
              submitLabel={t(index === questionTotal - 1 ? "saveLastQuestion" : "saveNextQuestion")}
              onSubmit={saveAnswer}
            /> : <Spinner />}
          </div>}
        </li>;
      })}
    </ol>
    {activeIndex === questionTotal && <Button disabled={pending || disabled} onClick={submit}>{t(pending ? "saving" : "submit")}</Button>}
    <AlertDialog open={confirmBlank} onOpenChange={setConfirmBlank}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{t("blankTitle")}</AlertDialogTitle><AlertDialogDescription>{t("blankDescription")}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("back")}</AlertDialogCancel>
          <AlertDialogAction onClick={() => { setConfirmBlank(false); void submitAttempt(taskID, attemptID, {}, requestID, true); }}>{t("confirmSubmit")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
