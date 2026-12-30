"use client";

import { useEffect, useRef, useState } from "react";
import { listActiveClassrooms, listClassroomStudents } from "@/shared/api/classrooms";
import { copyClassroomQuizzes, type QuizBatchCopyResponse } from "@/shared/api/remediation";
import type { ClassroomDTO, ClassroomStudentDTO } from "@/shared/api/classroom-types";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { createSecureUUID } from "@/shared/lib/secure-id";

export type CopyTaskTarget = { classroomId: string; title: string; startsAt: string; deadline: string; studentIds: string[] };
export function useClassroomCopyTask(accessToken: string, id: string, remediation: boolean) {
  const resolveError = useLocalizedErrorMessage();
  const [classes, setClasses] = useState<ClassroomDTO[]>([]);
  const [targets, setTargets] = useState<CopyTaskTarget[]>([]);
  const [rosters, setRosters] = useState<Record<string, ClassroomStudentDTO[]>>({});
  const [error, setError] = useState(""), [loading, setLoading] = useState(true), [pending, setPending] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false), [rosterError, setRosterError] = useState("");
  const [revision, setRevision] = useState(0), [result, setResult] = useState<QuizBatchCopyResponse>();
  const busy = useRef(false), attempt = useRef({ key: "", id: "" });
  const selection = targets.map((target) => target.classroomId).sort().join(",");
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    void listActiveClassrooms(accessToken, controller.signal).then((data) => { if (!controller.signal.aborted) setClasses(data.classrooms); })
      .catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, resolveError, revision]);
  useEffect(() => {
    const controller = new AbortController(); setRosterError("");
    if (!remediation || !selection) { setLoadingStudents(false); return () => controller.abort(); }
    setLoadingStudents(true);
    void Promise.all(selection.split(",").map(async (classroomId) => [classroomId, (await listClassroomStudents(accessToken, classroomId, controller.signal)).students] as const))
      .then((entries) => { if (!controller.signal.aborted) setRosters(Object.fromEntries(entries)); })
      .catch((cause) => { if (!controller.signal.aborted) setRosterError(resolveError(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoadingStudents(false); });
    return () => controller.abort();
  }, [accessToken, remediation, selection, revision, resolveError]);
  async function copy() {
    if (busy.current) return;
    busy.current = true; setPending(true); setError("");
    try {
      const body = targets.map((target) => ({ ...target, startsAt: target.startsAt ? new Date(target.startsAt).toISOString() : null, deadline: target.deadline ? new Date(target.deadline).toISOString() : null }));
      const key = JSON.stringify(body);
      if (attempt.current.key !== key) attempt.current = { key, id: createSecureUUID() };
      setResult(await copyClassroomQuizzes(accessToken, id, { requestId: attempt.current.id, targets: body }));
    } catch (cause) { setError(resolveError(cause)); }
    finally { busy.current = false; setPending(false); }
  }
  return { classes, targets, setTargets, rosters, loading, loadingStudents, rosterError, pending, error, result, copy, retry: () => setRevision((v) => v + 1) };
}
