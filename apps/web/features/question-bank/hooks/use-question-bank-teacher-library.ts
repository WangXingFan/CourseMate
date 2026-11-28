"use client";

import { useEffect, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getTeacherLibrary, saveTeacherQuestion, saveTeacherPaper, deleteTeacherMaterial, type TeacherQuestionRequest, type TeacherPaperRequest } from "@/shared/api/homework-authoring";
import type { HomeworkQuestionResponse, HomeworkPaperResponse } from "@/shared/api/homeworks";

export function useQuestionBankTeacherLibrary(accessToken: string) {
  const [questions, setQuestions] = useState<HomeworkQuestionResponse[]>([]);
  const [papers, setPapers] = useState<HomeworkPaperResponse[]>([]);
  const [loading, setLoading] = useState(true), [pending, setPending] = useState(false), [error, setError] = useState("");
  const resolveError = useLocalizedErrorMessage();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void getTeacherLibrary(accessToken, controller.signal).then((data) => {
      if (!controller.signal.aborted) { setQuestions(data.questions); setPapers(data.papers); }
    }).catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, revision, resolveError]);
  async function mutate(action: () => Promise<unknown>) {
    if (pending) return false;
    setPending(true); setError("");
    try { await action(); setRevision((v) => v + 1); return true; }
    catch (cause) { setError(resolveError(cause)); return false; }
    finally { setPending(false); }
  }
  return { questions, papers, loading, pending, error, refresh: () => setRevision((v) => v + 1),
    saveQuestion: (id: string, body: TeacherQuestionRequest) => mutate(() => saveTeacherQuestion(accessToken, id, body)),
    savePaper: (id: string, body: TeacherPaperRequest) => mutate(() => saveTeacherPaper(accessToken, id, body)),
    remove: (id: string, paper: boolean) => mutate(() => deleteTeacherMaterial(accessToken, id, paper)) };
}
