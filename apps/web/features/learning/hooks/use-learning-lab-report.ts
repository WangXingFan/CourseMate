"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthSession } from "@/shared/auth/auth-session-context";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { createLabReport, readLabReport, type LabReportReviewResponse, type LabReportSnapshot } from "@/shared/api/lab-reports";
import { useLearningLabAssessment } from "./use-learning-lab-assessment";
import { labReportGrade, labStudentProgress } from "../model/teacher-lab-report";

export function useLearningLabReport(course: string, classroomID?: string) {
  const { accessToken, user } = useAuthSession();
  const assessment = useLearningLabAssessment(user?.role === "student" && classroomID ? accessToken : "", course);
  const resolveError = useLocalizedErrorMessage();
  const [report, setReport] = useState<LabReportReviewResponse>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => { setReport(undefined); setError(""); setPending(false); return () => request.current?.abort(); }, [accessToken, user?.id]);
  const generate = useCallback(async (snapshot: LabReportSnapshot) => {
    if (!accessToken || user?.role !== "student") return;
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setPending(true); setError("");
    try {
      let result = await createLabReport(accessToken, snapshot, controller.signal);
      while (result.status === "generating" && !result.teacherEdited && !controller.signal.aborted) {
        await new Promise<void>((resolve) => {
          const done = () => { clearTimeout(timer); controller.signal.removeEventListener("abort", done); resolve(); };
          const timer = setTimeout(done, 2000);
          controller.signal.addEventListener("abort", done, { once: true });
        });
        if (controller.signal.aborted) return;
        if (Date.now() - Date.parse(result.updatedAt) > 120_000) result = await createLabReport(accessToken, snapshot, controller.signal);
        else result = await readLabReport(accessToken, result.id, undefined, controller.signal);
      }
      if (!controller.signal.aborted) setReport(result);
    } catch (cause) { if (!controller.signal.aborted) setError(resolveError(cause)); }
    finally { if (!controller.signal.aborted) setPending(false); }
  }, [accessToken, user?.role, resolveError]);
  return { report, pending, error, generate, student: user?.role === "student", grade: labReportGrade(assessment.data), submittedTasks: assessment.data ? labStudentProgress(assessment.data).submitted : 0, gradeLoading: assessment.loading, gradeError: assessment.error, refreshGrade: assessment.refresh };
}
