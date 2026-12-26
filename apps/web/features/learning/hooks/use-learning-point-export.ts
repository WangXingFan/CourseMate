"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDTO } from "@/shared/api/classroom-types";
import { downloadPointScores, type MasteryPeriod } from "@/shared/api/learning-mastery";
import { downloadBlob } from "@/shared/lib/export-download";

export type PointScoreScope = {
  accessToken: string;
  classroom: Pick<ClassroomDTO, "id" | "name">;
  period: MasteryPeriod;
  studentID: string;
  username?: string;
};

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
