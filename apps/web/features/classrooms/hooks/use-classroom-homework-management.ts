"use client";

import { useRef, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { GradeAdjustment } from "@deeix/api-contract";
import { adjustHomeworkGrades, correctHomework, manageHomework } from "@/shared/api/homeworks";

export function useClassroomHomeworkManagement(accessToken: string, id: string, onSaved: () => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const resolveError = useLocalizedErrorMessage();
  async function run(work: () => Promise<unknown>) {
    if (busy.current) return false;
    busy.current = true; setPending(true); setError("");
    try {
      await work();
      onSaved(); return true;
    } catch (cause) { setError(resolveError(cause)); return false; }
    finally { busy.current = false; setPending(false); }
  }
  function save(action: "extend" | "withdraw" | "release" | "correct", reason: string, deadline: string, studentID: string, score: number) {
    return run(() => action === "correct"
      ? correctHomework(accessToken, id, studentID, { score, reason })
      : manageHomework(accessToken, id, { action, reason, deadline: action === "extend" ? new Date(deadline).toISOString() : undefined }));
  }
  const adjust = (change: GradeAdjustment) => run(() => adjustHomeworkGrades(accessToken, id, change));
  return { save, adjust, pending, error };
}
