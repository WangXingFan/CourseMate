"use client";

import { useEffect, useState } from "react";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { saveGoalWeights, getClassroomMastery, getStudentMastery, type ClassroomMasteryData, type LearningMasteryData, type MasteryPeriod } from "@/shared/api/learning-mastery";

export function useClassroomMastery(accessToken: string, classroomID: string) {
  const resolveError = useLocalizedErrorMessage();
  const [report, setReport] = useState<ClassroomMasteryData>();
  const [profile, setProfile] = useState<LearningMasteryData>();
  const [studentID, setStudentID] = useState("");
  const [error, setError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedVersion, setSavedVersion] = useState(0);
  const [revision, setRevision] = useState(0);
  const [period, setPeriod] = useState<MasteryPeriod>({});
  useEffect(() => {
    const controller = new AbortController();
    setReport(undefined); setError(""); setSaveError("");
    void getClassroomMastery(accessToken, classroomID, period, controller.signal).then((data) => {
      if (!controller.signal.aborted) setReport(data);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setError(resolveError(error));
    });
    return () => controller.abort();
  }, [accessToken, classroomID, period, revision, resolveError]);
  useEffect(() => {
    const controller = new AbortController();
    setProfile(undefined); setProfileError("");
    if (studentID) void getStudentMastery(accessToken, classroomID, studentID, period, controller.signal).then((data) => {
      if (!controller.signal.aborted) setProfile(data);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setProfileError(resolveError(error));
    });
    return () => controller.abort();
  }, [accessToken, classroomID, studentID, period, revision, resolveError]);
  const selectStudent = (id: string) => { setProfile(undefined); setProfileError(""); setStudentID(id); };
  async function saveWeights(weights: ClassroomMasteryData["weights"]) {
    setSaving(true);
    setSaveError("");
    try {
      const saved = await saveGoalWeights(accessToken, classroomID, weights);
      setSavedVersion(saved.version);
      setRevision((value) => value + 1);
    } catch (error) {
      setSaveError(resolveError(error));
    } finally {
      setSaving(false);
    }
  }
  return { saveWeights, saving, savedVersion, saveError, period, setPeriod, report, profile, studentID, selectStudent, error, profileError, refresh: () => setRevision((value) => value + 1) };
}
