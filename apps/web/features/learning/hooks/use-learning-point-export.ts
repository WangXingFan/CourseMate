"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { PointScoreReport } from "@deeix/api-contract";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDTO } from "@/shared/api/classroom-types";
import { downloadPointScores, getPointScores, type MasteryPeriod } from "@/shared/api/learning-mastery";
import { downloadBlob } from "@/shared/lib/export-download";

export type PointScoreScope = {
  accessToken: string;
  classroom: Pick<ClassroomDTO, "id" | "name">;
  period: MasteryPeriod;
  studentID: string;
  username?: string;
};

export function useLearningPointScores({ accessToken, classroom, period, studentID }: PointScoreScope) {
  const resolveError = useLocalizedErrorMessage();
  const [data, setData] = useState<PointScoreReport>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setData(undefined);
    void getPointScores(accessToken, classroom.id, period, studentID, controller.signal).then((report) => {
      if (!controller.signal.aborted) setData(report);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(resolveError(cause));
    });
    return () => controller.abort();
  }, [accessToken, classroom.id, period, studentID, resolveError, attempt]);
  return { data, error, retry: () => setAttempt((v) => v + 1) };
}

export function useLearningPointExport({ accessToken, classroom, period, studentID, username }: PointScoreScope) {
  const t = useTranslations("learning.attainment");
  const resolveError = useLocalizedErrorMessage();
  const active = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => active.current?.abort(), []);

  async function download() {
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    setError("");
    try {
      const file = await downloadPointScores(accessToken, classroom.id, period, studentID, controller.signal);
      if (controller.signal.aborted) return;
      const scope = studentID ? username || studentID : t("all");
      downloadBlob(file, `${classroom.name}_${scope}_${t("pointScores")}.xlsx`);
    } catch (cause) {
      if (!controller.signal.aborted) setError(resolveError(cause));
    } finally {
      setPending(false);
    }
  }

  return { download, pending, error };
}
