"use client";

import type { LabQuestionRequest } from "@deeix/api-contract";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { usesFieldScoring } from "@/features/learning/model/lab-paper-answers";
import { listLabAssessments, readLabAssessment, mutateLabAssessment, readLabAssessmentQuestion, answerLabAssessmentQuestion, type LabAssessmentResponse, type LabFocusRequest } from "@/shared/api/lab-assessments";
import { ApiError, pathParam } from "@/shared/api/http-client";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";

export function useLearningLabAssessment(accessToken: string, course: string) {
  const t = useTranslations("learning.assessment");
  const resolveError = useLocalizedErrorMessage();
  const [data, setData] = useState<LabAssessmentResponse>();
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  useEffect(() => {
    const controller = new AbortController();
    generation.current++; setData(undefined); setLoading(true); setPending(false); setError("");
    if (!accessToken) { setLoading(false); return () => controller.abort(); }
    if (accessToken) void listLabAssessments(accessToken, undefined, controller.signal).then(async ({ items }) => {
      const item = items.find((item) => item.courseId === course);
      const next = item ? await readLabAssessment(accessToken, item.id, controller.signal) : undefined;
      if (!controller.signal.aborted) { setData(next); setLoading(false); }
    }).catch((cause: unknown) => { if (!controller.signal.aborted) { setError(resolveError(cause)); setLoading(false); } });
    return () => { generation.current++; controller.abort(); };
  }, [accessToken, course, revision, resolveError]);
  const run = async (task: string, action: string, answers?: Record<string, string>, requestID = "", confirmBlank = false) => {
    if (!data || pending) return;
    const stamp = generation.current;
    setPending(true); setError("");
    try {
      const next = await mutateLabAssessment(accessToken, data.assignment.id, task, action, answers ? { answers, requestId: requestID, confirmBlank } : undefined);
      if (stamp === generation.current) {
        setData(next);
        if (answers && action.startsWith("checkpoints/") && usesFieldScoring(next.assignment.version)) {
          const saved = next.tasks.find((item) => item.id === task)?.checkpoints.find((point) => action === `checkpoints/${point.id}`);
          if (saved?.result?.fields.some((field) => field.submitted !== (answers[field.id] ?? "").trim())) {
            toast(t("previousBestKept"));
          }
        }
      }
    } catch (cause) {
      if (stamp === generation.current) {
        setError(cause instanceof ApiError && cause.errorCode?.startsWith("lab.") ? t(`errors.${cause.errorCode.slice(4)}`) : resolveError(cause));
        if (cause instanceof ApiError && (cause.errorCode === "lab.conflict" || cause.errorCode === "lab.limit")) setRevision((value) => value + 1);
      }
    } finally { if (stamp === generation.current) setPending(false); }
  };
  const recordFocus = async (task: string, attempt: string, eventID: string, phase: LabFocusRequest["phase"]) => {
    if (!data) return undefined;
    const stamp = generation.current;
    try {
      const next = await mutateLabAssessment(accessToken, data.assignment.id, task, `attempts/${pathParam(attempt)}/focus`, { eventId: eventID, phase });
      if (stamp === generation.current) { setData(next); setError(""); }
      return next;
    } catch (cause) {
      if (stamp === generation.current) {
        setError(cause instanceof ApiError && cause.errorCode?.startsWith("lab.") ? t(`errors.${cause.errorCode.slice(4)}`) : resolveError(cause));
        if (cause instanceof ApiError && (cause.errorCode === "lab.conflict" || cause.errorCode === "lab.limit")) setRevision((value) => value + 1);
      }
      return undefined;
    }
  };
  return { data, loading, pending, error, refresh: () => setRevision((v) => v + 1),
    start: (task: string) => run(task, "attempts"),
    question: (task: string, attempt: string, index: number) => data ? readLabAssessmentQuestion(accessToken, data.assignment.id, task, attempt, index) : Promise.reject(new Error("assessment is not loaded")),
    answerQuestion: async (task: string, attempt: string, body: LabQuestionRequest) => {
      if (!data || pending) return undefined;
      const stamp = generation.current;
      setPending(true); setError("");
      try {
        const next = await answerLabAssessmentQuestion(accessToken, data.assignment.id, task, attempt, body);
        if (stamp !== generation.current) return undefined;
        setData(next);
        return next;
      } catch (cause) {
        if (stamp === generation.current) {
          setError(cause instanceof ApiError && cause.errorCode?.startsWith("lab.") ? t(`errors.${cause.errorCode.slice(4)}`) : resolveError(cause));
          if (cause instanceof ApiError && (cause.errorCode === "lab.conflict" || cause.errorCode === "lab.limit")) setRevision((value) => value + 1);
        }
        return undefined;
      } finally { if (stamp === generation.current) setPending(false); }
    },
    checkpoint: (task: string, key: string, answers: Record<string, string>) => run(task, `checkpoints/${pathParam(key)}`, answers),
    submit: (task: string, id: string, answers: Record<string, string>, requestID: string, confirmBlank: boolean) => run(task, `attempts/${pathParam(id)}/submit`, answers, requestID, confirmBlank),
    recordFocus,
    explain: (task: string) => run(task, "explanations") };
}
