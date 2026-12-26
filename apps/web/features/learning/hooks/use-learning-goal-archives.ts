"use client";

import type { CreateGoalArchiveRequest, GoalArchiveHeader, GoalArchiveResponse } from "@deeix/api-contract";
import { useEffect, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDTO } from "@/shared/api/classroom-types";
import { listClassrooms } from "@/shared/api/classrooms";
import { createGoalArchive, getGoalArchive, listGoalArchives } from "@/shared/api/learning-mastery";
import type { PointScoreScope } from "./use-learning-point-export";

function useArchive(accessToken: string, classroomID: string, id: string, saved?: GoalArchiveResponse) {
  const resolveError = useLocalizedErrorMessage();
  const [record, setRecord] = useState<GoalArchiveResponse>();
  const [error, setError] = useState("");
  const cached = saved?.header.id === id ? saved : undefined;
  useEffect(() => {
    setError("");
    if (!id || cached) return;
    const controller = new AbortController();
    void getGoalArchive(accessToken, classroomID, id, controller.signal).then((data) => {
      if (!controller.signal.aborted) setRecord(data);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(resolveError(cause));
    });
    return () => controller.abort();
  }, [accessToken, classroomID, id, cached, resolveError]);
  return { data: cached ?? (record?.header.id === id ? record : undefined), error };
}

export function useLearningGoalArchives({ accessToken, classroom, period }: PointScoreScope) {
  const resolveError = useLocalizedErrorMessage();
  const [classes, setClasses] = useState<ClassroomDTO[]>([]);
  const [headers, setHeaders] = useState<GoalArchiveHeader[]>([]);
  const [otherHeaders, setOtherHeaders] = useState<GoalArchiveHeader[]>([]);
  const [otherID, setOtherID] = useState(classroom.id);
  const [id, setID] = useState("");
  const [baseID, setBaseID] = useState("");
  const [saved, setSaved] = useState<GoalArchiveResponse>();
  const [loading, setLoading] = useState(true);
  const [loadingOther, setLoadingOther] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [otherError, setOtherError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [revision, setRevision] = useState(0);
  const current = useArchive(accessToken, classroom.id, id, saved);
  const baseline = useArchive(accessToken, otherID, baseID, saved);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void Promise.all([listClassrooms(accessToken, controller.signal), listGoalArchives(accessToken, classroom.id, controller.signal)])
      .then(([list, history]) => {
        if (controller.signal.aborted) return;
        setClasses(list.classrooms);
        setHeaders(history.archives);
        setID(history.archives[0]?.id ?? "");
      }).catch((cause) => {
        if (!controller.signal.aborted) setError(resolveError(cause));
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, classroom.id, resolveError, revision]);

  useEffect(() => {
    setOtherError("");
    setLoadingOther(false);
    if (otherID === classroom.id) return;
    const controller = new AbortController();
    setLoadingOther(true);
    void listGoalArchives(accessToken, otherID, controller.signal).then((list) => {
      if (!controller.signal.aborted) setOtherHeaders(list.archives);
    }).catch((cause) => {
      if (!controller.signal.aborted) setOtherError(resolveError(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingOther(false);
    });
    return () => controller.abort();
  }, [accessToken, otherID, classroom.id, resolveError, revision]);

  const candidates = (otherID === classroom.id ? headers : otherHeaders).filter((item) => item.id !== id);
  function chooseClass(next: string) {
    setOtherID(next);
    setOtherHeaders([]);
    setBaseID("");
  }
  function chooseArchive(next: string) {
    setID(next);
    if (baseID === next) setBaseID("");
  }
  async function save(input: CreateGoalArchiveRequest) {
    setSaving(true);
    setSaveError("");
    try {
      const record = await createGoalArchive(accessToken, classroom.id, period, input);
      setHeaders((items) => [record.header, ...items]);
      setSaved(record);
      setID(record.header.id);
      setBaseID("");
      return true;
    } catch (cause) {
      setSaveError(resolveError(cause));
      return false;
    } finally {
      setSaving(false);
    }
  }

  return {
    classes, headers, candidates, otherID, chooseClass, id, chooseArchive, baseID, setBaseID, saving, save, loading, loadingOther, saveError,
    error: error || otherError || current.error || baseline.error, current: current.data, baseline: baseline.data,
    retry: () => { chooseClass(classroom.id); setID(""); setRevision((v) => v + 1); },
  };
}
