"use client";

import type { LabOralQuestionsResponse, LabOralReviewRequest, LabOralReviewResponse } from "@deeix/api-contract";
import { useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getLabOralQuestions, recordLabOralReview } from "@/shared/api/lab-assessments";

export function useLearningLabOralReview(accessToken: string, assignmentID: string, studentID: string) {
  const resolveError = useLocalizedErrorMessage();
  const [questions, setQuestions] = useState<LabOralQuestionsResponse>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function run<T>(request: () => Promise<T>) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      return await request();
    } catch (cause) {
      setError(resolveError(cause));
    } finally {
      setPending(false);
    }
  }
  return {
    questions, pending, error,
    load: async () => {
      const data = questions ?? await run(() => getLabOralQuestions(accessToken, assignmentID, studentID));
      if (data) setQuestions(data);
      return data;
    },
    save: (body: LabOralReviewRequest): Promise<LabOralReviewResponse | undefined> =>
      run(() => recordLabOralReview(accessToken, assignmentID, studentID, body)),
  };
}
