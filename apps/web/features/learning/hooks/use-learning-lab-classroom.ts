"use client";

import { useCallback, useEffect, useState } from "react";
import { listStudentQuizzes } from "@/shared/api/classrooms";
import { ApiError } from "@/shared/api/http-client";
import { useAuthSession } from "@/shared/auth/auth-session-context";

export function useLearningLabClassroom() {
  const { user, accessToken } = useAuthSession();
  const key = `${user?.id}:${accessToken}`;
  const [state, setState] = useState<{ key: string; id: string; name: string; teacher: string; error: boolean } | null>(null);
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision((value) => value + 1), []);
  const student = user?.role === "student";
  useEffect(() => {
    if (!accessToken || !student) return;
    const controller = new AbortController();
    setState(null);
    void listStudentQuizzes(accessToken, controller.signal).then(({ classroom }) => {
      if (!controller.signal.aborted) setState({ key, id: classroom.id, name: classroom.name, teacher: classroom.teacherName, error: false });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ key, id: "", name: "", teacher: "", error: !(error instanceof ApiError && (error.errorCode === "classroom.not_joined" || error.errorCode === "classroom.course_ended")) });
    });
    return () => controller.abort();
  }, [accessToken, key, student, revision]);
  const current = state?.key === key ? state : null;
  return { id: current?.id ?? "", name: current?.name ?? "", teacher: current?.teacher ?? "", loading: student && !current, error: current?.error ?? false, retry };
}

export type LabClassroom = ReturnType<typeof useLearningLabClassroom>;
