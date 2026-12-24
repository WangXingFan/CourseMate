"use client";

import type { GradeAdjustment, LabOralReviewResponse } from "@deeix/api-contract";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { ApiError } from "@/shared/api/http-client";
import { listLabAssessments, publishLabAssessment, setLabAssessmentOpen, getLabReport, getLabPreview, gradeLabPreview, correctLabGrade, resetLabAttempts, resetAllLabAttempts, adjustLabClassGrades, type LabAssignmentResponse, type LabReportResponse, type LabPreviewResponse, type LabResultResponse } from "@/shared/api/lab-assessments";

export function useLearningTeacherAssessments(accessToken: string, classroomID: string, watchReport: boolean) {
  const t = useTranslations("learning.assessment");
  const resolveError = useLocalizedErrorMessage();
  const [items, setItems] = useState<LabAssignmentResponse[]>([]);
  const [selected, setSelected] = useState("");
  const [report, setReport] = useState<LabReportResponse>();
  const [preview, setPreview] = useState<LabPreviewResponse>();
  const [previewResult, setPreviewResult] = useState<LabResultResponse>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const alive = useRef(true);
  useEffect(() => { const params = new URLSearchParams(window.location.search); if (params.get("classroom") === classroomID) setSelected(params.get("assessment") ?? ""); }, [classroomID]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    void listLabAssessments(accessToken, classroomID, controller.signal).then(({ items }) => { if (!controller.signal.aborted) { setItems(items); setLoading(false); } }).catch((cause: unknown) => { if (!controller.signal.aborted) { setError(resolveError(cause)); setLoading(false); } });
    return () => controller.abort();
  }, [accessToken, classroomID, revision, resolveError]);
  useEffect(() => {
    const controller = new AbortController(); setReport(undefined); setPreview(undefined); setPreviewResult(undefined); setReportLoading(!!selected);
    if (selected) void getLabReport(accessToken, selected, controller.signal).then((data) => { if (!controller.signal.aborted) setReport(data); }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(resolveError(cause)); }).finally(() => { if (!controller.signal.aborted) setReportLoading(false); });
    return () => controller.abort();
  }, [accessToken, selected, revision, resolveError]);
  useEffect(() => {
    if (!watchReport || !report?.assignment.active || report.assignment.id !== selected || pending || reportLoading) return;
    const controller = new AbortController();
    let refreshing = false;
    const timer = window.setInterval(async () => {
      if (document.hidden || refreshing) return;
      refreshing = true;
      try {
        const next = await getLabReport(accessToken, selected, controller.signal);
        if (!controller.signal.aborted) { setReport(next); setError(""); }
      } catch (cause) {
        if (!controller.signal.aborted) setError(resolveError(cause));
      } finally { refreshing = false; }
    }, 30000);
    return () => { window.clearInterval(timer); controller.abort(); };
  }, [accessToken, selected, report?.assignment.active, report?.assignment.id, pending, reportLoading, watchReport, resolveError]);
  const run = async (work: () => Promise<void>) => {
    if (pending) return false; setPending(true); setError("");
    try { await work(); return true; } catch (cause) { if (alive.current) setError(cause instanceof ApiError && cause.errorCode?.startsWith("lab.") ? t(`errors.${cause.errorCode.slice(4)}`) : resolveError(cause)); return false; }
    finally { if (alive.current) setPending(false); }
  };
  return { items, selected, report, preview, previewResult, error, pending, loading, reportLoading,
    appendReview: (studentID: string, attemptID: string, review: LabOralReviewResponse) => {
      setReport((current) => {
        if (!current || current.assignment.id !== selected) return current;
        const students = current.students.map((student) => {
          if (student.id !== studentID) return student;
          const tasks = student.grade.tasks.map((task) => ({
            ...task,
            attempts: task.attempts.map((attempt) => attempt.id === attemptID
              ? { ...attempt, oralReviews: [...(attempt.oralReviews ?? []), review] } : attempt),
          }));
          return { ...student, grade: { ...student.grade, tasks } };
        });
        return { ...current, students };
      });
    },
    select: (id: string) => { setSelected(id); setPreview(undefined); setError(""); },
    closePreview: () => { setPreview(undefined); setPreviewResult(undefined); },
    refresh: () => { setError(""); setRevision((v) => v + 1); },
    publish: (courseId: string, startsAt: string, deadline: string) => run(async () => { const a = await publishLabAssessment(accessToken, classroomID, { courseId, startsAt: startsAt ? new Date(startsAt).toISOString() : new Date().toISOString(), ...(deadline ? { deadline: new Date(deadline).toISOString() } : {}) }); if (alive.current) { setSelected(a.id); setRevision((v) => v + 1); } }),
    setOpen: (id: string, open: boolean) => run(async () => { await setLabAssessmentOpen(accessToken, id, open); if (alive.current) setRevision((v) => v + 1); }),
    showPreview: (id: string, task: string) => run(async () => { const sample = await getLabPreview(accessToken, id, task); if (alive.current) { setPreview(sample); setPreviewResult(undefined); } }),
    submitPreview: async (task: string, answers: Record<string, string>) => { await run(async () => { const result = await gradeLabPreview(accessToken, selected, task, answers); if (alive.current) setPreviewResult(result); }); },
    correct: async (student: string, task: string, score: number, reason: string) => { await run(async () => { await correctLabGrade(accessToken, selected, student, task, score, reason); if (alive.current) setRevision((v) => v + 1); }); },
    resetAttempts: (student: string, task: string) => run(async () => { await resetLabAttempts(accessToken, selected, student, task); if (alive.current) setRevision((v) => v + 1); }),
    resetAllAttempts: (student: string) => run(async () => { await resetAllLabAttempts(accessToken, selected, student); if (alive.current) setRevision((v) => v + 1); }),
    adjustGrades: (change: GradeAdjustment) => run(async () => { await adjustLabClassGrades(accessToken, selected, change); if (alive.current) setRevision((v) => v + 1); }) };
}
