"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { goals, grade, percent, percentage, groupGoals } from "@/features/learning";
import { useLocalizedErrorMessage } from "@/i18n/use-localized-error";
import type { ClassroomDTO, ClassroomStudentDTO } from "@/shared/api/classroom-types";
import { listClassroomStudents } from "@/shared/api/classrooms";
import { getTeacherLibrary } from "@/shared/api/homework-authoring";
import { getLearningCourse } from "@/shared/api/learning";
import { getClassroomMastery, type MasteryPeriod } from "@/shared/api/learning-mastery";
import { getQuestionBank } from "@/shared/api/question-bank";
import { downloadBlob } from "@/shared/lib/export-download";
import { type CsvRow, goalCSV } from "../model/goal-csv";

export const reportKinds = ["classReport", "objectiveReport", "evidenceReport", "mapReport"] as const;

export function useExportGoalReports(accessToken: string, classroom: ClassroomDTO) {
  const t = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const m = useTranslations("learning.mastery");
  const categories = useTranslations("learningLabs.questionBank.categories");
  const locale = useLocale();
  const resolveError = useLocalizedErrorMessage();
  const [students, setStudents] = useState<ClassroomStudentDTO[]>([]);
  const [studentID, setStudentID] = useState("");
  const [period, setPeriod] = useState<MasteryPeriod>({});
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void listClassroomStudents(accessToken, classroom.id, controller.signal).then((data) => {
      if (!controller.signal.aborted) setStudents(data.students);
    }).catch((cause) => { if (!controller.signal.aborted) setError(resolveError(cause)); });
    return () => { controller.abort(); active.current?.abort(); };
  }, [accessToken, classroom.id, resolveError]);

  async function download(kind: typeof reportKinds[number]) {
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setProgress(0);
    setError("");
    setDone(false);
    const rows: CsvRow[] = [];
    try {
      let scope = t("all");
      if (kind === "mapReport") {
        rows.push([t("item"), t("category"), t("detail"), t("point"), t("objective"), t("level"), t("review")]);
        const library = await getTeacherLibrary(accessToken, signal);
        for (const question of library.questions) {
          const a = question.alignment;
          rows.push([question.id, categories("homework"), question.prompt, a.title || g("unlinked"), a.goal ? g(a.goal) : "", a.difficulty ? g(a.difficulty) : "", a.href]);
        }
        let total = 1;
        for (let page = 1; (page - 1) * 100 < total; page++) {
          const data = await getQuestionBank(accessToken, { page, pageSize: 100, category: "", query: "", locale }, signal);
          total = data.total;
          for (const question of data.questions) {
            for (const part of question.parts) {
              const a = part.alignment;
              rows.push([question.id, categories(question.category), [question.prompt, part.label].filter(Boolean).join(" · "), a.title, g(a.goal), g(a.difficulty), a.href]);
            }
          }
          setProgress(Math.min(100, Math.floor(page * 10000 / total)));
        }
      } else {
        const report = await getClassroomMastery(accessToken, classroom.id, period, signal);
        const { weights } = report;
        const selected = report.students.filter((item) => !studentID || item.id === studentID);
        if (studentID && !selected.length) throw new Error(t("pending"));
        if (studentID) scope = selected[0].username;
        setProgress(60);
        const concepts = report.concepts.map((item) => item.concept);
        const titles = new Map(concepts.map((item) => [item.id, item.title]));
        const summary: Pick<typeof selected[number], "name" | "username" | "attainment" | "statuses" | "goalEvidence"> = { name: t("summary"), username: "", attainment: report.attainment, statuses: [], goalEvidence: selected.flatMap((item) => item.goalEvidence) };
        const people = studentID ? selected : [summary, ...selected];
        const who = [t("user"), t("name")];
        if (kind === "classReport") {
          rows.push([...who, ...goals.flatMap((key) => [t("weight"), t("score"), t("possible"), t("rate"), t("count")].map((label) => `${g(key)} · ${label}`)), t("overall"), t("grade"), t("count")]);
          for (const { username, name, attainment } of people) {
            const { scores, overall, covered, total } = attainment;
            rows.push([username, name, ...goals.flatMap((key, i) => [`${weights[key]}%`, scores[i].earned, scores[i].possible, percent(percentage(scores[i])), scores[i].covered]), percent(overall, t("pending")), overall == null ? t("pending") : t(grade(overall)), `${covered} / ${total}`]);
          }
        } else if (kind === "objectiveReport") {
          const course = await getLearningCourse(accessToken, signal);
          const points = new Map(course.lessons.flatMap((lesson) => lesson.points.map((point) => [point.id, point] as const)));
          rows.push([...who, t("chapter"), t("section"), t("point"), t("status"), t("category"), t("objective"), t("weight"), t("score"), t("possible"), t("rate"), t("overall"), t("review")]);
          for (const person of people) {
            const grouped = groupGoals("point", concepts, person.goalEvidence, weights);
            grouped.forEach((point, i) => {
              const concept = concepts[i];
              const status = person.statuses[i];
              point.scores.forEach((item, j) => {
                rows.push([person.username, person.name, concept.chapter, point.key.slice(6).split(".").slice(0, 2).join("."), point.name,
                  status ? m(`status.${status}`) : "", g(item.goal), points.get(point.key)?.objectives[j] ?? "", `${weights[item.goal]}%`,
                  item.earned, item.possible, percent(percentage(item)), percent(point.overall, t("pending")), concept.reviewHref]);
              });
            });
          }
        } else {
          rows.push([...who, t("stage"), t("item"), t("point"), t("objective"), t("detail"), t("date"), t("score"), t("possible"), t("missing")]);
          for (const student of selected) for (const row of student.goalEvidence) {
            rows.push([student.username, student.name, t(row.stage), row.questionId, titles.get(row.pointId) ?? row.pointId, g(row.goal), row.label, row.at, row.earned, row.possible, row.missing ? t("missing") : ""]);
          }
        }
      }
      if (signal.aborted) return;
      downloadBlob(new Blob([goalCSV(rows)], { type: "text/csv;charset=utf-8" }), `${classroom.name}_${scope}_${t(kind)}.csv`);
      setDone(true);
    } catch (cause) {
      if (!signal.aborted) setError(resolveError(cause));
    } finally {
      setProgress(undefined);
    }
  }
  return { students, studentID, setStudentID, period, setPeriod, progress, error, done, download };
}
