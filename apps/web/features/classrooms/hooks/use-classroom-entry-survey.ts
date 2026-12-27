"use client";

import type { EntrySurveyAnswer, EntrySurveyReportResponse, StudentSurveyView } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getEntrySurveyReport, getStudentEntrySurvey, setEntrySurveyStatus, submitEntrySurvey } from "@/shared/api/entry-survey";
import type { SurveyAnswers } from "../model/entry-survey";
import { useClassroomAnswerDrafts } from "./use-classroom-answer-drafts";

export function useClassroomEntrySurveyReport(accessToken: string, classroomID: string) {
  const resolveError = useLocalizedErrorMessage();
  const [loaded, setLoaded] = useState<{ classroomID: string; report: EntrySurveyReportResponse }>();
  const report = loaded?.classroomID === classroomID ? loaded.report : undefined;
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const refresh = () => setRevision((current) => current + 1);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setError("");
    void getEntrySurveyReport(accessToken, classroomID, signal)
      .then((data) => { if (!signal.aborted) setLoaded({ classroomID, report: data }); })
      .catch((cause: unknown) => { if (!signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [accessToken, classroomID, revision, resolveError]);

  async function toggle() {
    if (!report || busy) return;
    setBusy(true);
    const status = report.status === "open" ? "closed" : "open";
    try {
      await setEntrySurveyStatus(accessToken, classroomID, { surveyId: report.form.id, status });
      setLoaded({ classroomID, report: { ...report, status } });
      refresh();
    } catch (cause) {
      setError(resolveError(cause));
      setBusy(false);
    }
  }
  return { report, busy, error, refresh, toggle };
}

export function useClassroomStudentEntrySurvey(accessToken: string, owner: string, classroomID?: string) {
  const t = useTranslations("classrooms.survey");
  const resolveError = useLocalizedErrorMessage();
  const [survey, setSurvey] = useState<StudentSurveyView>();
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { readDraft, writeDraft, clearDraft, draftStatus } = useClassroomAnswerDrafts(owner, "survey");

  useEffect(() => {
    if (!classroomID) return;
    const controller = new AbortController();
    const { signal } = controller;
    setError("");
    void getStudentEntrySurvey(accessToken, signal).then(({ survey: item }) => {
      if (signal.aborted) return;
      setSurvey(item);
      if (!item) return;
      const key = `${item.classroomId}:${item.form.id}`;
      if (item.submission) clearDraft(key);
      const draft = !item.submission && readDraft(key);
      if (draft && draft.kind === "survey") {
        setAnswers(draft.answers);
        setPage(item.form.sections[draft.page] ? draft.page : 0);
      } else {
        setAnswers({});
        setPage(0);
      }
      if (item.submission || item.status === "closed") setExpanded(false);
      else if (window.location.hash === "#entry-survey") setExpanded(true);
    }).catch((cause: unknown) => {
      if (!signal.aborted) setError(resolveError(cause));
    });
    return () => controller.abort();
  }, [accessToken, classroomID, clearDraft, readDraft, resolveError]);

  const key = `${classroomID}:${survey?.form.id}`;
  function edit(id: string, answer: EntrySurveyAnswer) {
    const next = { ...answers, [id]: answer };
    setAnswers(next);
    writeDraft(key, { kind: "survey", answers: next, page });
  }
  function goTo(next: number) {
    setPage(next);
    writeDraft(key, { kind: "survey", answers, page: next });
  }
  async function submit() {
    if (!survey || submitting || survey.submission || survey.status !== "open") return;
    setSubmitting(true);
    try {
      const submission = await submitEntrySurvey(accessToken, { classroomId: survey.classroomId, surveyId: survey.form.id, answers });
      setSurvey({ ...survey, submission });
      setExpanded(false);
      clearDraft(key);
      toast.success(t("submitted"));
    } catch (cause) {
      toast.error(resolveError(cause));
    } finally {
      setSubmitting(false);
    }
  }
  return { survey: survey?.classroomId === classroomID ? survey : undefined, error, answers, page, draftStatus, expanded, setExpanded, edit, goTo, submitting, submit };
}

export type StudentSurveyModel = ReturnType<typeof useClassroomStudentEntrySurvey>;
