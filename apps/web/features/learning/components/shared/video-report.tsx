"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useLearningTeacherClassrooms } from "@/features/learning/hooks/use-learning-teacher-classrooms";
import { useLearningVideoReport } from "@/features/learning/hooks/use-learning-video-report";
import { videoTime } from "@/features/learning/model/course-videos";

export function VideoReport({ accessToken, lessonId }: { accessToken: string; lessonId: string }) {
  const t = useTranslations("learning.preview");
  const classes = useLearningTeacherClassrooms(accessToken);
  return <section className="mt-6 space-y-4 border-t border-border pt-5" aria-label={t("report")}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-display text-xl">{t("report")}</h3>
      {classes.items.length > 0 && <select aria-label={t("classroom")} className="h-9 max-w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm" value={classes.selectedID} onChange={(event) => classes.select(event.target.value)}>
        {classes.items.map((item) => <option value={item.id} key={item.id}>{[item.academicTerm, item.courseName, item.name].filter(Boolean).join(" · ")}</option>)}
      </select>}
    </div>
    {classes.error ? <p role="alert" className="text-destructive">{classes.error} <Button variant="outline" onClick={classes.refresh}>{t("retry")}</Button></p>
      : classes.loading ? <p role="status">{t("loading")}</p>
      : classes.selectedID ? <StudentProgress key={classes.selectedID} accessToken={accessToken} lesson={lessonId} classroom={classes.selectedID} />
      : <p>{t("emptyClasses")}</p>}
  </section>;
}

function StudentProgress({ accessToken, lesson, classroom }: { accessToken: string; lesson: string; classroom: string }) {
  const t = useTranslations("learning.preview");
  const { report, error, refresh } = useLearningVideoReport(accessToken, classroom, lesson);
  const [incompleteOnly, setIncompleteOnly] = useState(false);
  if (error) return <p role="alert" className="text-destructive">{error} <Button variant="outline" onClick={refresh}>{t("retry")}</Button></p>;
  if (!report) return <p role="status">{t("loading")}</p>;
  const count = report.students.filter((s) => s.completed).length;
  const total = report.students.length;
  const students = report.students.filter((s) => !incompleteOnly || !s.completed);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="border-l-2 border-primary pl-3 text-sm">{t("completionRate", { count, total, percent: total ? Math.round(100 * count / total) : 0 })}</span>
      <div className="flex flex-wrap gap-1">
        <Button variant={incompleteOnly ? "secondary" : "ghost"} aria-pressed={incompleteOnly} onClick={() => setIncompleteOnly(!incompleteOnly)}>{t("incompleteOnly", { count: total - count })}</Button>
        <Button variant="outline" onClick={refresh}><RefreshCw className="size-4" />{t("refresh")}</Button>
      </div>
    </div>
    {students.length === 0 ? <p>{t(total ? "allDone" : "emptyRoster")}</p> :
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-border text-muted-foreground"><tr>
          <th className="h-10 font-medium">{t("student")}</th>
          <th className="w-1/4 text-right font-medium">{t("watched")}</th>
          <th className="w-1/3 text-right font-medium">{t("status")}</th>
        </tr></thead>
        <tbody className="divide-y divide-border">{students.map((s) => <tr key={s.id}>
          <td className="py-3 wrap-anywhere">{s.name}{s.name !== s.username && <span className="block text-muted-foreground">{s.username}</span>}</td>
          <td className="py-3 text-right font-mono tabular-nums">{videoTime(s.watchedMs)}</td>
          <td className="py-3 text-right">{s.completed ? <span className="text-primary">{t("completed")}</span> : s.watchedMs ? t("progress", { percent: Math.floor(100 * s.watchedMs / report.durationMs) }) : t("notStarted")}</td>
        </tr>)}</tbody>
      </table>}
  </>;
}
