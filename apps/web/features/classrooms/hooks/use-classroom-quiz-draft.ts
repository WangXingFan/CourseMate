"use client";

import { useRef, useState } from "react";
import { updateClassroomQuizDraft, type QuizDraftRequest } from "@/shared/api/remediation";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";

export function useClassroomQuizDraft(accessToken: string, id: string) {
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const busy = useRef(false);
  const resolveError = useLocalizedErrorMessage();
  async function save(body: QuizDraftRequest) {
    if (busy.current) return false;
    busy.current = true; setPending(true); setError("");
    try { await updateClassroomQuizDraft(accessToken, id, body); return true; }
    catch (cause) { setError(resolveError(cause)); return false; }
    finally { busy.current = false; setPending(false); }
  }
  return { pending, error, save };
}
