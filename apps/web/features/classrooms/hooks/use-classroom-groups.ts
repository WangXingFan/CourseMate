"use client";

import type { AttendanceSessionResponse, ClassroomGroupPlan, StudentResponse } from "@deeix/api-contract";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import { listAttendance, getAttendanceReport } from "@/shared/api/attendance";
import { listClassroomStudents } from "@/shared/api/classrooms";
import { listGroupPlans, saveGroupPlan } from "@/shared/api/discussions";
import { getEntrySurveyReport } from "@/shared/api/entry-survey";
import { makeGroups, moveMember } from "../model/discussions";

export function useClassroomGroups(token: string, classID: string, temporary: boolean) {
  const t = useTranslations("classrooms.discussion");
  const resolve = useLocalizedErrorMessage();
  const [plans, setPlans] = useState<ClassroomGroupPlan[]>([]);
  const [students, setStudents] = useState<StudentResponse[]>([]);
  const [sessions, setSessions] = useState<AttendanceSessionResponse[]>([]);
  const [groups, setGroups] = useState<string[][]>([]);
  const [name, setName] = useState("");
  const [size, setSize] = useState(5);
  const [session, setSession] = useState("");
  const [scope, setScope] = useState<string[]>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setError("");
    void Promise.all([listClassroomStudents(token, classID, signal), listGroupPlans(token, classID, signal)])
      .then(([roster, saved]) => {
        if (signal.aborted) return;
        setStudents(roster.students);
        setPlans(saved.items);
        const first = saved.items[0];
        if (first) {
          setName(first.name);
          setGroups(first.groups.map((group) => group.filter((id) => roster.students.some((s) => s.id === id))).filter((g) => g.length));
        }
      })
      .catch((cause: unknown) => { if (!signal.aborted) setError(resolve(cause)); })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    if (temporary) {
      void listAttendance(token, classID, signal).then((result) => { if (!signal.aborted) setSessions(result.items); })
        .catch((cause: unknown) => { if (!signal.aborted) toast.error(resolve(cause)); });
    }
    return () => controller.abort();
  }, [token, classID, resolve, revision, temporary]);

  const ids = scope ?? students.map((s) => s.id);
  const assigned = new Set(groups.flat());
  const missing = ids.filter((id) => !assigned.has(id));
  const valid = !!groups.length && !missing.length && assigned.size === ids.length;
  const canGenerate = !!ids.length && Number.isInteger(size) && size >= 2 && size <= 20;
  function select(planName: string) {
    const plan = plans.find((item) => item.name === planName);
    setName(planName);
    setSession("");
    setScope(undefined);
    setGroups(plan?.groups.map((g) => g.filter((id) => students.some((s) => s.id === id))).filter((g) => g.length) ?? []);
  }
  async function attendance(id: string) {
    select("");
    if (!id) return;
    setSession(id);
    setScope([]);
    setBusy(true);
    try {
      const { records } = await getAttendanceReport(token, id);
      const present = new Set(records.filter((r) => r.status === "present" || r.status === "late").map((r) => r.studentId));
      setScope(students.filter((s) => present.has(s.id)).map((s) => s.id));
    } catch (cause) { toast.error(resolve(cause)); }
    finally { setBusy(false); }
  }
  async function generate(smart: boolean) {
    if (!canGenerate) return;
    setBusy(true);
    try {
      const survey = smart ? await getEntrySurveyReport(token, classID) : undefined;
      if (survey) {
        const count = survey.students.filter((s) => s.submission && ids.includes(s.student.id)).length;
        if (!count) { toast.error(t("noSurvey")); return; }
        toast.success(t("surveyUsed", { count, total: ids.length }));
      }
      setGroups(makeGroups(ids, size, survey));
    } catch (cause) { toast.error(resolve(cause)); }
    finally { setBusy(false); }
  }
  async function save() {
    const plan = { name: name.trim(), groups };
    if (!valid || !plan.name) return;
    setBusy(true);
    try {
      await saveGroupPlan(token, classID, plan);
      setName(plan.name);
      setPlans([plan, ...plans.filter((p) => p.name !== plan.name)]);
      toast.success(t("saved"));
    } catch (cause) { toast.error(resolve(cause)); }
    finally { setBusy(false); }
  }
  return {
    groups, plans, students, name, setName, sessions, session, attendance, missing, valid, size, setSize, busy, error, select,
    count: ids.length, canGenerate, generate, save, reload: () => setRevision((v) => v + 1),
    move: (id: string, target: number, leader = false) => setGroups(moveMember(groups, id, target, leader)),
  };
}

export type GroupEditor = ReturnType<typeof useClassroomGroups>;
