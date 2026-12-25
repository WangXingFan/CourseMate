import type { LearningCourseData } from "@/shared/api/learning-types";

type Lesson = LearningCourseData["lessons"][number];

export function courseDirectory(lessons: Lesson[]) {
  const sections = lessons.flatMap((lesson) => {
    const points = lesson.points.filter((point) => point.kind !== "extension");
    return points.length ? [{ ...lesson, points, key: lesson.id }] : [];
  });
  const extensions = lessons.flatMap((lesson) => lesson.points
    .filter((point) => point.kind === "extension")
    .map((point) => ({ ...lesson, key: point.id, number: "", title: point.title, points: [point] })));
  const references = lessons.filter((lesson) => !lesson.points.length)
    .map((lesson) => ({ ...lesson, key: lesson.id, number: "" }));
  return { sections, extensions, references };
}
