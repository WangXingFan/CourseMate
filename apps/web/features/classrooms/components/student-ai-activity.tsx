"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useClassroomAIActivity } from "@/features/classrooms/hooks/use-classroom-ai-activity";

export function StudentAIActivity({ accessToken }: { accessToken: string }) {
  const t = useTranslations("classrooms.aiActivity");
  const m = useClassroomAIActivity(accessToken);
  if (m.loading) return <div className="mb-6 py-3"><Spinner className="size-4" /></div>;
  if (m.error) return <div className="mb-6 flex flex-wrap items-center gap-3"><p role="alert" className="text-sm text-destructive">{m.error}</p><Button variant="outline" onClick={m.refresh}>{t("refresh")}</Button></div>;
  const student = m.report?.students[0];
  if (!student || !m.report) return null;
  return <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
    <h2 className="font-display text-xl font-normal">{t("usage")}</h2>
    <p className="text-sm">{t("usageCounts", { days: student.activeDays, rounds: student.validRounds })}</p>
  </section>;
}
