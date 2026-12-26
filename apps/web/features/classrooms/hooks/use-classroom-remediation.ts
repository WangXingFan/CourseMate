"use client";

import { useEffect, useRef, useState } from "react";
import type { QuizQuestionResponse, RemediationRequest } from "@deeix/api-contract";
import { createRemediation, getRemediationBank } from "@/shared/api/remediation";
import { getClassroomQuizReport, openClassroomQuiz } from "@/shared/api/classrooms";
import type { ClassroomQuizReportDTO } from "@/shared/api/classroom-types";
import type { MasteryPeriod } from "@/shared/api/learning-mastery";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { rankRemediationQuestions } from "../model/remediation-questions";

export type GoalDraft = { goal: NonNullable<RemediationRequest["goal"]>; period: MasteryPeriod; title: string; answered: string[] };

export function useClassroomRemediation(accessToken: string, classroomID: string, conceptID: string, draft?: GoalDraft) {
  const resolveError = useLocalizedErrorMessage();
  const [questions, setQuestions] = useState<QuizQuestionResponse[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [repeats, setRepeats] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState("");
  const [report, setReport] = useState<ClassroomQuizReportDTO>();
  const [revision, setRevision] = useState(0);
  const created = useRef("");
  const busy = useRef(false);
  useEffect(() => {
    const controller = new AbortController(); setError(""); setLoading(true);
    void getRemediationBank(accessToken, classroomID, conceptID, draft?.goal, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      if (draft) {
        const aligned = data.questions.filter((q) => q.alignment?.pointId === conceptID && q.alignment.goal === draft.goal);
        const ranked = rankRemediationQuestions(aligned, draft.answered);
        setQuestions(ranked.questions);
        setSelected(ranked.selected);
        setRepeats(ranked.repeats);
      } else {
        setQuestions(data.questions);
        setSelected(data.questions.slice(0, 3).map((q) => q.id));
      }
    }).catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, classroomID, conceptID, draft, resolveError, revision]);
  async function save(title: string, students: string[], publish: boolean) {
    if (busy.current) return;
    busy.current = true; setPending(true); setError("");
    try {
      if (!created.current) {
        const { quiz } = await createRemediation(accessToken, classroomID, {
          title, conceptId: conceptID, goal: draft?.goal, ...draft?.period, questionIds: selected, studentIds: students,
        });
        created.current = quiz.id;
      }
      if (!publish) { setSaved(created.current); return; }
      await openClassroomQuiz(accessToken, created.current); setPublished(created.current);
    } catch (cause) { setError(resolveError(cause)); }
    finally { busy.current = false; setPending(false); }
  }
  async function refreshReport() {
    if (!published) return;
    setPending(true); setError("");
    try { setReport(await getClassroomQuizReport(accessToken, published)); }
    catch (cause) { setError(resolveError(cause)); }
    finally { setPending(false); }
  }
  return { questions, selected, setSelected, repeats, loading, pending, error, save, saved, published, report, refreshReport, locked: pending || !!created.current, retry: () => setRevision((v) => v+1) };
}
