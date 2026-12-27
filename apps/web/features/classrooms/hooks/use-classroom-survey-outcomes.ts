"use client";

import type { GoalArchiveHeader } from "@deeix/api-contract";
import { useEffect, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { getClassroomMastery, getGoalArchive, listGoalArchives } from "@/shared/api/learning-mastery";
import { archivedSurveyOutcomes, liveSurveyOutcomes, type SurveyOutcomeSource } from "../model/survey-outcomes";

export function useClassroomSurveyOutcomes(token: string, classID: string) {
  const resolve = useLocalizedErrorMessage();
  const [headers, setHeaders] = useState<GoalArchiveHeader[]>([]);
  const [id, setID] = useState("live");
  const [source, setSource] = useState<SurveyOutcomeSource>();
  const [error, setError] = useState("");
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setListError("");
    void listGoalArchives(token, classID, controller.signal).then((list) => {
      if (!controller.signal.aborted) setHeaders(list.archives);
    }).catch((cause) => { if (!controller.signal.aborted) setListError(resolve(cause)); });
    return () => controller.abort();
  }, [token, classID, revision, resolve]);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    setSource(undefined);
    const request = id === "live"
      ? getClassroomMastery(token, classID, {}, signal).then(liveSurveyOutcomes)
      : getGoalArchive(token, classID, id, signal).then(archivedSurveyOutcomes);
    void request.then((data) => { if (!signal.aborted) setSource(data); })
      .catch((cause) => { if (!signal.aborted) setError(resolve(cause)); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, classID, id, revision, resolve]);
  return { headers, id, setID, source: source?.id === id ? source : undefined, loading, error: error || listError, refresh: () => setRevision((v) => v + 1) };
}
