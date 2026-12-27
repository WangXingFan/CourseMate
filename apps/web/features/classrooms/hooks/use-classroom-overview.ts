"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { getAttendanceReport, listAttendance } from "@/shared/api/attendance";
import { getClassroomQuizReport, listClassroomQuizzes } from "@/shared/api/classrooms";
import { listDiscussions } from "@/shared/api/discussions";
import { listHomeworks } from "@/shared/api/homeworks";
import { listAssignedPractice } from "@/shared/api/practice-assignments";
import { getLabReport, listLabAssessments } from "@/shared/api/lab-assessments";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDetailTab } from "@/features/classrooms/types/classrooms";

type OverviewItem = { id: string; title: string; tab?: ClassroomDetailTab; href?: string; deadline?: string; submitted?: number; expected?: number; state: "active" | "scheduled" | "draft" };
type OverviewSection = { kind: string; items: OverviewItem[]; error: string; loading: boolean };

export function useClassroomOverview(accessToken: string, classroomID: string, visible: boolean) {
  const t = useTranslations("classrooms.overview");
  const resolveError = useLocalizedErrorMessage();
  const [sections, setSections] = useState<OverviewSection[]>([]);
  const [revision, setRevision] = useState(0);
  const [now, setNow] = useState(Date.now);
  const container = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  const scrollKey = `coursemate.overview.scroll:${classroomID}`;
  const loading = !sections.length || sections.some((s) => s.loading);
  useEffect(() => {
    if (loading || restored.current || !container.current) return;
    restored.current = true;
    try { container.current.scrollTop = Number(sessionStorage.getItem(scrollKey)) || 0; } catch { /* Navigation works without session storage. */ }
  }, [loading, scrollKey]);
  const rememberPosition = () => {
    if (!restored.current || !container.current || container.current.clientHeight === 0) return;
    try { sessionStorage.setItem(scrollKey, String(container.current.scrollTop)); } catch { /* Navigation works without session storage. */ }
  };
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") { setRevision((v) => v + 1); setNow(Date.now()); } };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    const signal = controller.signal;
    const requests: Record<string, () => Promise<OverviewItem[]>> = {
      attendance: async () => Promise.all((await listAttendance(accessToken, classroomID, signal)).items.filter((i) => i.open).map(async (i): Promise<OverviewItem> => {
        const report = await getAttendanceReport(accessToken, i.id, signal);
        return { id: i.id, title: i.title, tab: "attendance", deadline: i.endsAt, submitted: report.records.filter((r) => r.status === "present" || r.status === "late").length, expected: report.records.length, state: "active" };
      })),
      activities: async () => Promise.all((await listClassroomQuizzes(accessToken, classroomID, signal)).quizzes.filter((i) => i.status !== "closed").map(async (i): Promise<OverviewItem> => {
        const report = await getClassroomQuizReport(accessToken, i.id, signal);
        return { id: i.id, title: i.title, tab: "activities", submitted: report.submissions.length, expected: report.students.length, state: i.status === "draft" ? "draft" : "active" };
      })),
      discussions: async () => (await listDiscussions(accessToken, classroomID, signal)).items.filter((d) => d.open).map((d) => ({ id: d.id, title: d.title, tab: "discussions", deadline: d.deadline, state: "active" })),
      homeworks: async () => (await listHomeworks(accessToken, classroomID, signal)).items.filter((i) => i.status !== "withdrawn" && Date.parse(i.endsAt) > Date.now()).map((i) => ({ id: i.id, title: i.title, tab: "homeworks", deadline: i.endsAt, submitted: i.submissionCount, expected: i.expectedCount, state: i.status === "scheduled" ? "scheduled" : "active" })),
      practice: async () => (await listAssignedPractice(accessToken, classroomID, signal)).items.filter((i) => i.open).map((i) => ({ id: i.id, title: i.title, tab: "practice", deadline: i.deadline, submitted: i.students.filter((s) => s.submission).length, expected: i.students.length, state: "active" })),
      labs: async () => Promise.all((await listLabAssessments(accessToken, classroomID, signal)).items.filter((i) => i.active).map(async (i): Promise<OverviewItem> => {
        const report = await getLabReport(accessToken, i.id, signal);
        const completed = report.students.filter((student) => student.grade.tasks.length === 4 && student.grade.tasks.every((task) => task.attempts.some((attempt) => attempt.submittedAt && attempt.result))).length;
        return { id: i.id, title: t("lab", { number: i.courseId.slice(1) }), href: `/learn/experiments?classroom=${encodeURIComponent(classroomID)}&assessment=${encodeURIComponent(i.id)}`, deadline: i.deadline ?? undefined, submitted: completed, expected: report.students.length, state: "active" };
      })),
    };
    setSections((current) => Object.keys(requests).map((kind) => ({ kind, items: current.find((section) => section.kind === kind)?.items ?? [], error: "", loading: true })));
    for (const [kind, request] of Object.entries(requests)) {
      void request().then((items) => { if (!signal.aborted) setSections((current) => current.map((s) => s.kind === kind ? { kind, items, error: "", loading: false } : s)); })
        .catch((cause) => { if (!signal.aborted) setSections((current) => current.map((s) => s.kind === kind ? { kind, items: [], error: resolveError(cause), loading: false } : s)); });
    }
    return () => controller.abort();
  }, [accessToken, classroomID, revision, resolveError, t, visible]);
  const items = sections.flatMap((s) => s.items.map((item) => ({ ...item, kind: s.kind }))).sort((a, b) => (Date.parse(a.deadline ?? "") || Infinity) - (Date.parse(b.deadline ?? "") || Infinity));
  return { items, container, rememberPosition, errors: sections.filter((s) => s.error), loading, now, refresh: () => { setRevision((v) => v + 1); setNow(Date.now()); } };
}
